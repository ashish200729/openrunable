import type { ProviderCapability, ProviderPreset } from '@openrunable/contracts/providers';

type ListedModel = Record<string, unknown> & { id: string };

/**
 * These catalogs mix chat models with embeddings, speech, and images and publish no usable
 * type field. The other presets either label their models or list only text models.
 */
const mixedCatalogs = new Set<ProviderPreset>(['openai', 'gemini', 'groq', 'mistral', 'xai', 'deepseek', 'cerebras']);
const notChat = new RegExp([
  'embed', 'moderation', 'rerank', 'prompt-guard', '\\bocr\\b', '\\baqa\\b',
  'whisper', 'transcrib', '\\basr\\b', '\\btts\\b', 'speech', 'realtime', '\\blive\\b', 'audio', 'voice', 'orpheus',
  'image', 'imagine', 'dall-e', 'sora', '\\bveo\\b', 'lyria', 'nano-banana',
  'babbage', 'davinci', 'turbo-instruct', 'multi-agent',
].join('|'), 'i');

function canChat(preset: ProviderPreset, model: ListedModel): boolean {
  if (preset === 'together') return model.type === 'chat';
  if (preset === 'fireworks') return model.supports_chat !== false;
  if (preset === 'mistral') {
    const capabilities = model.capabilities as { completion_chat?: unknown } | undefined;
    if (typeof capabilities?.completion_chat === 'boolean') return capabilities.completion_chat;
  }
  // The rest of a fine-tune's ID is a name the user chose.
  const baseModel = model.id.startsWith('ft:') ? model.id.split(':')[1] ?? '' : model.id;
  return !mixedCatalogs.has(preset) || !notChat.test(baseModel);
}

function canTranscribeFiles(preset: ProviderPreset, model: ListedModel): boolean {
  if (preset === 'custom') return true;
  // Flux and realtime models only accept live streams.
  if (preset === 'deepgram') return !/^flux/i.test(model.id);
  return /transcrib|whisper|speech.to.text/i.test(model.id) && !/realtime|\blive\b/i.test(model.id);
}

export function usableModels<Model extends ListedModel>(
  preset: ProviderPreset,
  capability: ProviderCapability,
  models: Model[],
): Model[] {
  if (capability === 'transcription') return models.filter((model) => canTranscribeFiles(preset, model));
  const usable = models.filter((model) => canChat(preset, model));
  // Name-based filtering is a convenience, so it must never make a working account look empty.
  return usable.length ? usable : models;
}
