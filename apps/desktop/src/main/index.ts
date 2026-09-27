import { app, BrowserWindow, ipcMain, session } from 'electron';
import path from 'node:path';
import type { DesktopAppInfo } from '@openrunable/contracts/desktop';

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string | undefined;
declare const MAIN_WINDOW_VITE_NAME: string;

let mainWindow: BrowserWindow | null = null;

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
      webSecurity: true
    }
  });

  mainWindow = window;
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void window.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`));
  }

  window.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  // The starter needs no OS permissions. Future audio flows must replace this
  // blanket denial with narrow, user-visible permission handling.
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));

  ipcMain.handle('app:getInfo', (event): DesktopAppInfo => {
    // Never trust a frame just because it can send IPC.
    if (!mainWindow || event.senderFrame !== mainWindow.webContents.mainFrame) {
      throw new Error('Untrusted desktop frame');
    }
    return { name: app.getName(), version: app.getVersion(), stage: 'starter' };
  });

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
