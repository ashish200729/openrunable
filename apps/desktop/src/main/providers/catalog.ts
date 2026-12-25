import type { ProviderCatalogItem, ProviderPreset } from '@openrunable/contracts/providers';

export const providerCatalog: ProviderCatalogItem[] = [
  { id: 'openai', name: 'OpenAI', capabilities: ['language', 'transcription'], requiresKey: true, baseUrl: 'https://api.openai.com/v1' },
  { id: 'anthropic', name: 'Anthropic', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.anthropic.com/v1' },
  { id: 'gemini', name: 'Google Gemini', capabilities: ['language'], requiresKey: true, baseUrl: 'https://generativelanguage.googleapis.com/v1beta' },
  { id: 'openrouter', name: 'OpenRouter', capabilities: ['language'], requiresKey: true, baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'groq', name: 'Groq', capabilities: ['language', 'transcription'], requiresKey: true, baseUrl: 'https://api.groq.com/openai/v1' },
  { id: 'mistral', name: 'Mistral AI', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.mistral.ai/v1' },
  { id: 'deepseek', name: 'DeepSeek', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.deepseek.com/v1' },
  { id: 'xai', name: 'xAI', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.x.ai/v1' },
  { id: 'together', name: 'Together AI', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.together.ai/v1' },
  { id: 'fireworks', name: 'Fireworks AI', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.fireworks.ai/inference/v1' },
  { id: 'cerebras', name: 'Cerebras', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.cerebras.ai/v1' },
  { id: 'ollama', name: 'Ollama', capabilities: ['language'], requiresKey: false, baseUrl: 'http://127.0.0.1:11434/v1' },
  { id: 'deepgram', name: 'Deepgram', capabilities: ['transcription'], requiresKey: true, baseUrl: 'https://api.deepgram.com/v1' },
  { id: 'custom', name: 'Custom endpoint', capabilities: ['language', 'transcription'], requiresKey: false, baseUrl: null },
];

export function definitionFor(preset: ProviderPreset): ProviderCatalogItem | undefined {
  return providerCatalog.find((item) => item.id === preset);
}
