import { app, BrowserWindow, dialog, ipcMain, safeStorage, session } from 'electron';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { DesktopAppInfo } from '@openrunable/contracts/desktop';
import { openLocalDatabase } from './storage';
import { ProviderService } from './providers/service';
import type { AudioTestInput, SaveProviderProfileInput } from '@openrunable/contracts/providers';
import {
  dismissFlowOnboarding,
  finishFlowWindowsMicrophoneCheck,
  getFlowSetup,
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

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 960,
    minHeight: 680,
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
    },
  });

  mainWindow = window;
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void window.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  window.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  try {
    localDatabase = openLocalDatabase(app.getPath('userData'));
    providerService = new ProviderService(localDatabase, safeStorage);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown storage error';
    dialog.showErrorBox(
      'OpenRunable could not open local data',
      `Check that your application data folder is writable. Your existing data was not removed.\n\n${message}`,
    );
    app.quit();
    return;
  }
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

  ipcMain.handle('app:getInfo', (event): DesktopAppInfo => {
    trustedFrame(event);
    return { name: app.getName(), version: app.getVersion(), stage: 'starter' };
  });

  ipcMain.handle('providers:catalog', (event) => {
    trustedFrame(event);
    return providers().catalog();
  });
  ipcMain.handle('providers:list', (event) => {
    trustedFrame(event);
    return providers().list();
  });
  ipcMain.handle('providers:save', (event, input: SaveProviderProfileInput) => {
    trustedFrame(event);
    return providers().save(input);
  });
  ipcMain.handle('providers:delete', (event, id: string) => {
    trustedFrame(event);
    providers().delete(id);
  });
  ipcMain.handle('providers:setDefault', (event, id: string) => {
    trustedFrame(event);
    providers().setDefault(id);
  });
  ipcMain.handle('providers:models', (event, id: string) => {
    trustedFrame(event);
    return providers().refreshModels(id);
  });
  ipcMain.handle('providers:setModel', (event, id: string, modelId: string) => {
    trustedFrame(event);
    return providers().selectModel(id, modelId);
  });
  ipcMain.handle('providers:testLanguage', (event, id: string) => {
    trustedFrame(event);
    return providers().testLanguage(id);
  });
  ipcMain.handle('providers:testTranscription', (event, id: string, audio: AudioTestInput) => {
    trustedFrame(event);
    return providers().testTranscription(id, audio);
  });

  ipcMain.handle('flow:getSetup', (event) => {
    trustedFrame(event);
    return getFlowSetup();
  });
  ipcMain.handle('flow:requestAccessibility', (event) => {
    trustedFrame(event);
    return requestFlowAccessibility();
  });
  ipcMain.handle('flow:requestMicrophone', (event) => {
    trustedFrame(event);
    return requestFlowMicrophone();
  });
  ipcMain.handle('flow:beginWindowsMicrophoneCheck', (event) => {
    trustedFrame(event);
    if (process.platform !== 'win32')
      throw new Error(
        'Windows microphone check is unavailable on this platform',
      );
    microphoneCheckExpiresAt = Date.now() + 120_000;
  });
  ipcMain.handle(
    'flow:finishWindowsMicrophoneCheck',
    (event, granted: unknown) => {
      trustedFrame(event);
      const checkWasActive = Date.now() < microphoneCheckExpiresAt;
      microphoneCheckExpiresAt = 0;
      if (typeof granted !== 'boolean')
        throw new Error('Invalid microphone result');
      if (!checkWasActive) throw new Error('Microphone check expired');
      return finishFlowWindowsMicrophoneCheck(granted);
    },
  );
  ipcMain.handle('flow:dismissOnboarding', (event) => {
    trustedFrame(event);
    return dismissFlowOnboarding();
  });

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('will-quit', () => {
  providerService = null;
  localDatabase?.close();
  localDatabase = null;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
