import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopBridge } from '@openrunable/contracts/desktop';

// Expose named, audited methods rather than forwarding ipcRenderer or arbitrary channels.
const desktopBridge: DesktopBridge = {
  getAppInfo: () => ipcRenderer.invoke('app:getInfo'),
  listProviderCatalog: () => ipcRenderer.invoke('providers:catalog'),
  listProviderProfiles: () => ipcRenderer.invoke('providers:list'),
  saveProviderProfile: (input) => ipcRenderer.invoke('providers:save', input),
  deleteProviderProfile: (id) => ipcRenderer.invoke('providers:delete', id),
  setDefaultProviderProfile: (id) => ipcRenderer.invoke('providers:setDefault', id),
  refreshProviderModels: (id) => ipcRenderer.invoke('providers:models', id),
  selectProviderModel: (id, modelId) => ipcRenderer.invoke('providers:setModel', id, modelId),
  testLanguageProvider: (id) => ipcRenderer.invoke('providers:testLanguage', id),
  testTranscriptionProvider: (id, audio) => ipcRenderer.invoke('providers:testTranscription', id, audio),
  getFlowSetup: () => ipcRenderer.invoke('flow:getSetup'),
  requestFlowAccessibility: () =>
    ipcRenderer.invoke('flow:requestAccessibility'),
  requestFlowMicrophone: () => ipcRenderer.invoke('flow:requestMicrophone'),
  beginFlowWindowsMicrophoneCheck: () =>
    ipcRenderer.invoke('flow:beginWindowsMicrophoneCheck'),
  finishFlowWindowsMicrophoneCheck: (granted) =>
    ipcRenderer.invoke('flow:finishWindowsMicrophoneCheck', granted),
  openFlowPrivacySettings: (pane) => ipcRenderer.invoke('flow:openPrivacySettings', pane),
  dismissFlowOnboarding: () => ipcRenderer.invoke('flow:dismissOnboarding'),
};

contextBridge.exposeInMainWorld('openrunable', desktopBridge);
