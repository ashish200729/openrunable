export type ProviderCapability = 'language' | 'transcription';

export type ProviderPreset =
  | 'openai' | 'anthropic' | 'gemini' | 'openrouter' | 'groq'
  | 'mistral' | 'deepseek' | 'xai' | 'together' | 'fireworks'
  | 'cerebras' | 'ollama' | 'deepgram' | 'custom';

export interface ProviderCatalogItem {
  id: ProviderPreset;
  name: string;
  capabilities: ProviderCapability[];
  requiresKey: boolean;
  baseUrl: string | null;
}

export interface ProviderModel {
  id: string;
  name: string;
}

export interface ProviderProfile {
  id: string;
  preset: ProviderPreset;
  capability: ProviderCapability;
  name: string;
  baseUrl: string;
  authMode: 'bearer' | 'x-api-key' | 'none';
  selectedModel: string | null;
  models: ProviderModel[];
  hasKey: boolean;
  isDefault: boolean;
  lastCheckedAt: number | null;
  verifiedAt: number | null;
}

export interface SaveProviderProfileInput {
  id?: string;
  preset: ProviderPreset;
  capability: ProviderCapability;
  name: string;
  baseUrl?: string;
  authMode?: 'bearer' | 'x-api-key' | 'none';
  apiKey?: string;
  selectedModel?: string | null;
}

export interface AudioTestInput {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface ProviderTestResult {
  message: string;
  output: string;
}
