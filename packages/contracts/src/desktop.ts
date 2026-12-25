/** Typed methods exposed by Electron preload to the renderer. */
import type {
  AudioTestInput,
  ProviderCatalogItem,
  ProviderModel,
  ProviderProfile,
  ProviderTestResult,
  SaveProviderProfileInput,
} from './providers';

export interface DesktopAppInfo {
  name: string;
  version: string;
  stage: 'starter';
}

export type FlowPermission =
  | 'granted'
  | 'not-determined'
  | 'denied'
  | 'restricted'
  | 'unknown'
  | 'not-required';

export interface FlowSetupState {
  platform: 'darwin' | 'win32' | 'unsupported';
  accessibility: FlowPermission;
  microphone: FlowPermission;
  onboardingDismissed: boolean;
  plan: 'free';
}

export type FlowPrivacyPane = 'accessibility' | 'microphone';

/** Keep this surface narrow: future privileged actions need explicit methods and validation. */
export interface DesktopBridge {
  getAppInfo(): Promise<DesktopAppInfo>;
  listProviderCatalog(): Promise<ProviderCatalogItem[]>;
  listProviderProfiles(): Promise<ProviderProfile[]>;
  saveProviderProfile(input: SaveProviderProfileInput): Promise<ProviderProfile>;
  deleteProviderProfile(id: string): Promise<void>;
  setDefaultProviderProfile(id: string): Promise<void>;
  refreshProviderModels(id: string): Promise<ProviderModel[]>;
  selectProviderModel(id: string, modelId: string): Promise<ProviderProfile>;
  testLanguageProvider(id: string): Promise<ProviderTestResult>;
  testTranscriptionProvider(id: string, audio: AudioTestInput): Promise<ProviderTestResult>;
  getFlowSetup(): Promise<FlowSetupState>;
  requestFlowAccessibility(): Promise<FlowSetupState>;
  requestFlowMicrophone(): Promise<FlowSetupState>;
  beginFlowWindowsMicrophoneCheck(): Promise<void>;
  finishFlowWindowsMicrophoneCheck(granted: boolean): Promise<FlowSetupState>;
  /** Opens the operating system's own privacy pane; needed once a permission has been denied. */
  openFlowPrivacySettings(pane: FlowPrivacyPane): Promise<void>;
  dismissFlowOnboarding(): Promise<FlowSetupState>;
}
