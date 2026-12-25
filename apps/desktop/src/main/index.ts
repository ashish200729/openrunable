import { app, BrowserWindow, dialog, ipcMain, net, safeStorage, screen, session } from 'electron';
import squirrelStartup from 'electron-squirrel-startup';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { DesktopAppInfo } from '@openrunable/contracts/desktop';
import { openLocalDatabase } from './storage';
import { SettingsStore } from './storage/settings';
import { installApplicationMenu, installContextMenu } from './menu';
import { minimumWindow, restorableState, type WindowState } from './window-state';
import { ProviderNetwork } from './providers/network';
import { ProviderService } from './providers/service';
import type { AudioTestInput, SaveProviderProfileInput } from '@openrunable/contracts/providers';
import {
  dismissFlowOnboarding,
  finishFlowWindowsMicrophoneCheck,
  getFlowSetup,
  openFlowPrivacySettings,
  requestFlowAccessibility,
  requestFlowMicrophone,
} from './flow-setup';

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string | undefined;
declare const MAIN_WINDOW_VITE_NAME: string;

let mainWindow: BrowserWindow | null = null;
let localDatabase: DatabaseSync | null = null;
let providerService: ProviderService | null = null;
let microphoneCheckExpiresAt = 0;

function trustedFrame(event: Electron.IpcMainInvokeEvent): void {
  if (!mainWindow || event.senderFrame !== mainWindow.webContents.mainFrame)
    throw new Error('Untrusted desktop frame');
}

function providers(): ProviderService {
  if (!providerService) throw new Error('Local provider storage is unavailable');
  return providerService;
}

function allowedMicrophoneCheck(
  webContents: Electron.WebContents | null,
  url: string,
  mediaType: string | undefined,
  mainFrame: boolean,
): boolean {
  return (
    process.platform === 'win32' &&
    Date.now() < microphoneCheckExpiresAt &&
    !!mainWindow &&
    webContents === mainWindow.webContents &&
    mainFrame &&
    url === mainWindow.webContents.getURL() &&
    mediaType === 'audio'
  );
}

function savedWindowState(): WindowState | null {
  try {
    if (!localDatabase) return null;
    return restorableState(
      new SettingsStore(localDatabase).get('window', 'main'),
      screen.getAllDisplays().map((display) => display.workArea),
    );
  } catch (error) {
    console.error('Window state could not be read', error);
    return null;
  }
}

function saveWindowState(window: BrowserWindow): void {
  try {
    if (!localDatabase) return;
    const state: WindowState = { bounds: window.getNormalBounds(), maximized: window.isMaximized() };
    new SettingsStore(localDatabase).put('window', 'main', state);
  } catch (error) {
    // Losing a window position must never block closing the app.
    console.error('Window state could not be saved', error);
  }
}

function createWindow(): void {
  const saved = savedWindowState();
  const window = new BrowserWindow({
    ...(saved?.bounds ?? { width: 1280, height: 840 }),
    minWidth: minimumWindow.width,
    minHeight: minimumWindow.height,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#f7f6f2',
    title: 'OpenRunable',
    // Keep native traffic lights on macOS while letting the workspace own its top edge.
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  });
  window.once('ready-to-show', () => {
    // Maximizing also shows the window, so it has to wait for the first paint too.
    if (saved?.maximized) window.maximize();
    else window.show();
  });
  window.on('close', () => saveWindowState(window));
  installContextMenu(window);

  mainWindow = window;
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());

  const load = (): void => {
    const loaded = MAIN_WINDOW_VITE_DEV_SERVER_URL
      ? window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
      : window.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`));
    loaded.catch((error: unknown) => console.error('Workspace could not be loaded', error));
  };
  window.webContents.on('render-process-gone', (_event, { reason }) => {
    if (reason === 'clean-exit' || window.isDestroyed()) return;
    void dialog.showMessageBox(window, {
      type: 'error',
      message: 'The workspace stopped unexpectedly',
      detail: 'Your saved connections are not affected.',
      buttons: ['Reload', 'Quit'],
      defaultId: 0,
      cancelId: 0,
    }).then(({ response }) => {
      if (response === 1) app.quit();
      else if (!window.isDestroyed()) load();
    });
  });
  load();

  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null;
  });
}

function focusMainWindow(): void {
  if (!mainWindow) {
    // A second launch can arrive before startup finishes; startup opens the window itself.
    if (localDatabase) createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

/** Every privileged call is answered only for the app's own main frame. */
function handle<Arguments extends unknown[], Result>(
  channel: string,
  listener: (...args: Arguments) => Result,
): void {
  ipcMain.handle(channel, (event, ...args) => {
    trustedFrame(event);
    return listener(...(args as Arguments));
  });
}

function start(): void {
  try {
    localDatabase = openLocalDatabase(app.getPath('userData'));
    // Electron's fetch follows the system proxy and certificate store; Node's does not.
    const network = new ProviderNetwork((input, init) =>
      net.fetch(input instanceof URL ? input.href : input, init));
    providerService = new ProviderService(localDatabase, safeStorage, network);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown storage error';
    dialog.showErrorBox(
      'OpenRunable could not open local data',
      `Check that your application data folder is writable. Your existing data was not removed.\n\n${message}`,
    );
    app.quit();
    return;
  }
  // Chromium downloads a dictionary from Google for each listed language, even with spellcheck off.
  // macOS uses the system spellchecker and has no list to clear.
  if (process.platform !== 'darwin') session.defaultSession.setSpellCheckerLanguages([]);
  // A short-lived, user-initiated Windows microphone probe is the only web permission.
  session.defaultSession.setPermissionCheckHandler(
    (webContents, permission, _origin, details) =>
      permission === 'media' &&
      allowedMicrophoneCheck(
        webContents,
        details.requestingUrl ?? '',
        details.mediaType,
        details.isMainFrame,
      ),
  );
  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback, details) => {
      const mediaTypes =
        'mediaTypes' in details ? details.mediaTypes : undefined;
      callback(
        permission === 'media' &&
          mediaTypes?.length === 1 &&
          mediaTypes[0] === 'audio' &&
          allowedMicrophoneCheck(
            webContents,
            details.requestingUrl,
            'audio',
            details.isMainFrame,
          ),
      );
    },
  );

  handle('app:getInfo', (): DesktopAppInfo =>
    ({ name: app.getName(), version: app.getVersion(), stage: 'starter' }));

  handle('providers:catalog', () => providers().catalog());
  handle('providers:list', () => providers().list());
  handle('providers:save', (input: SaveProviderProfileInput) => providers().save(input));
  handle('providers:delete', (id: string) => providers().delete(id));
  handle('providers:setDefault', (id: string) => providers().setDefault(id));
  handle('providers:models', (id: string) => providers().refreshModels(id));
  handle('providers:setModel', (id: string, modelId: string) => providers().selectModel(id, modelId));
  handle('providers:testLanguage', (id: string) => providers().testLanguage(id));
  handle('providers:testTranscription', (id: string, audio: AudioTestInput) =>
    providers().testTranscription(id, audio));

  handle('flow:getSetup', getFlowSetup);
  handle('flow:requestAccessibility', requestFlowAccessibility);
  handle('flow:requestMicrophone', requestFlowMicrophone);
  handle('flow:openPrivacySettings', openFlowPrivacySettings);
  handle('flow:beginWindowsMicrophoneCheck', () => {
    if (process.platform !== 'win32')
      throw new Error('Windows microphone check is unavailable on this platform');
    microphoneCheckExpiresAt = Date.now() + 120_000;
  });
  handle('flow:finishWindowsMicrophoneCheck', (granted: unknown) => {
    const checkWasActive = Date.now() < microphoneCheckExpiresAt;
    microphoneCheckExpiresAt = 0;
    if (typeof granted !== 'boolean') throw new Error('Invalid microphone result');
    if (!checkWasActive) throw new Error('Microphone check expired');
    return finishFlowWindowsMicrophoneCheck(granted);
  });
  handle('flow:dismissOnboarding', dismissFlowOnboarding);

  installApplicationMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}

app.on('will-quit', () => {
  providerService = null;
  localDatabase?.close();
  localDatabase = null;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// The Windows installer launches the app to create or remove shortcuts, then expects it to exit.
// A second copy would otherwise share this copy's database and settings file.
if (squirrelStartup || !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', focusMainWindow);
  void app.whenReady().then(start);
}
