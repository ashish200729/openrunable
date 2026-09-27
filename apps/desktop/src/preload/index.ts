import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopBridge } from '@openrunable/contracts/desktop';

// Expose one audited method, rather than forwarding ipcRenderer or arbitrary channels.
const desktopBridge: DesktopBridge = {
  getAppInfo: () => ipcRenderer.invoke('app:getInfo')
};

contextBridge.exposeInMainWorld('openrunable', desktopBridge);
