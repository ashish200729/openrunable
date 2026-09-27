import type { ProviderCatalogItem, ProviderPreset } from '@openrunable/contracts/providers';

interface ProviderDefinition extends ProviderCatalogItem {
  protocol: 'openai' | 'anthropic' | 'gemini' | 'deepgram';
}

export const providerCatalog: ProviderDefinition[] = [
  { id: 'openai', name: 'OpenAI', capabilities: ['language', 'transcription'], requiresKey: true, baseUrl: 'https://api.openai.com/v1', protocol: 'openai' },
  { id: 'anthropic', name: 'Anthropic', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.anthropic.com/v1', protocol: 'anthropic' },
  { id: 'gemini', name: 'Google Gemini', capabilities: ['language'], requiresKey: true, baseUrl: 'https://generativelanguage.googleapis.com/v1beta', protocol: 'gemini' },
  { id: 'openrouter', name: 'OpenRouter', capabilities: ['language'], requiresKey: true, baseUrl: 'https://openrouter.ai/api/v1', protocol: 'openai' },
  { id: 'groq', name: 'Groq', capabilities: ['language', 'transcription'], requiresKey: true, baseUrl: 'https://api.groq.com/openai/v1', protocol: 'openai' },
  { id: 'mistral', name: 'Mistral AI', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.mistral.ai/v1', protocol: 'openai' },
  { id: 'deepseek', name: 'DeepSeek', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.deepseek.com/v1', protocol: 'openai' },
  { id: 'xai', name: 'xAI', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.x.ai/v1', protocol: 'openai' },
  { id: 'together', name: 'Together AI', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.together.xyz/v1', protocol: 'openai' },
  { id: 'fireworks', name: 'Fireworks AI', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.fireworks.ai/inference/v1', protocol: 'openai' },
  { id: 'cerebras', name: 'Cerebras', capabilities: ['language'], requiresKey: true, baseUrl: 'https://api.cerebras.ai/v1', protocol: 'openai' },
  { id: 'ollama', name: 'Ollama', capabilities: ['language'], requiresKey: false, baseUrl: 'http://127.0.0.1:11434/v1', protocol: 'openai' },
  { id: 'deepgram', name: 'Deepgram', capabilities: ['transcription'], requiresKey: true, baseUrl: 'https://api.deepgram.com/v1', protocol: 'deepgram' },
  { id: 'custom', name: 'Custom endpoint', capabilities: ['language', 'transcription'], requiresKey: false, baseUrl: null, protocol: 'openai' },
];

export function definitionFor(preset: ProviderPreset): ProviderDefinition | undefined {
  return providerCatalog.find((item) => item.id === preset);
}
