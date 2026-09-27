import type { ProviderModel, ProviderProfile } from '@openrunable/contracts/providers';
import { definitionFor } from './catalog';

type JsonObject = Record<string, unknown>;

function object(value: unknown): JsonObject {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('Provider returned an unexpected response');
  return value as JsonObject;
}

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function endpoint(baseUrl: string, suffix: string): string {
  return `${baseUrl.replace(/\/$/, '')}/${suffix.replace(/^\//, '')}`;
}

function credentials(profile: ProviderProfile, key: string | null): Headers {
  const headers = new Headers({ accept: 'application/json' });
  if (!key) return headers;
  if (!/^[\x21-\x7e]+$/.test(key)) throw new Error('The saved API key is invalid. Replace it');
  if (profile.preset === 'anthropic') {
    headers.set('x-api-key', key);
    headers.set('anthropic-version', '2023-06-01');
  } else if (profile.preset === 'gemini') {
    headers.set('x-goog-api-key', key);
  } else if (profile.preset === 'deepgram') {
    headers.set('authorization', `Token ${key}`);
  } else if (profile.authMode === 'x-api-key') {
    headers.set('x-api-key', key);
  } else if (profile.authMode === 'bearer') {
    headers.set('authorization', `Bearer ${key}`);
  }
  return headers;
}

function httpError(status: number): Error {
  if (status === 401 || status === 403) return new Error('The provider rejected this API key or account permissions');
  if (status === 404) return new Error('The model or endpoint was not found. Check the base URL and model ID');
  if (status === 429) return new Error('The provider rate limit was reached. Try again later');
  if (status >= 500) return new Error('The provider service is unavailable');
  return new Error(`The provider rejected the request (HTTP ${status})`);
}

async function readLimited(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Provider returned an empty response');
  const parts: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 2_000_000) {
      await reader.cancel();
      throw new Error('Provider response was too large');
    }
    parts.push(value);
  }
  try {
    return JSON.parse(new TextDecoder().decode(Buffer.concat(parts)));
  } catch {
    throw new Error('Provider returned invalid JSON');
  }
}

function normalizeModels(values: ProviderModel[]): ProviderModel[] {
  const unique = new Map<string, ProviderModel>();
  for (const value of values) {
    if (value.id && value.id.length <= 200 && !/[\r\n\0]/.test(value.id)) {
      unique.set(value.id, { id: value.id, name: value.name.slice(0, 200).replace(/[\r\n\0]/g, ' ') });
    }
    if (unique.size >= 500) break;
  }
  return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export class ProviderNetwork {
  constructor(private readonly fetcher: typeof fetch = fetch) {}

  private async request(url: string, init: RequestInit = {}, timeout = 10_000): Promise<unknown> {
    try {
      const response = await this.fetcher(url, {
        ...init,
        redirect: 'error',
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) throw httpError(response.status);
      return await readLimited(response);
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError')
        throw new Error('The provider timed out');
      if (error instanceof Error && /provider|endpoint|model|rate limit/i.test(error.message))
        throw error;
      throw new Error('Could not reach the provider. Check the URL and network connection');
    }
  }

  async discover(profile: ProviderProfile, key: string | null): Promise<ProviderModel[]> {
    const definition = definitionFor(profile.preset);
    if (!definition) throw new Error('Unknown provider');
    const headers = credentials(profile, key);
    if (profile.preset === 'anthropic') headers.set('anthropic-version', '2023-06-01');

    if (definition.protocol === 'gemini') {
      const data = object(await this.request(endpoint(profile.baseUrl, 'models?pageSize=1000'), { headers }));
      if (!Array.isArray(data.models)) throw new Error('Provider did not return a model list');
      const models = data.models;
      return normalizeModels(models.flatMap((item) => {
        const model = object(item);
        if (!Array.isArray(model.supportedGenerationMethods) || !model.supportedGenerationMethods.includes('generateContent')) return [];
        const id = text(model.name)?.replace(/^models\//, '');
        return id ? [{ id, name: text(model.displayName) ?? id }] : [];
      }));
    }
    if (definition.protocol === 'deepgram') {
      const data = object(await this.request(endpoint(profile.baseUrl, 'models'), { headers }));
      if (!Array.isArray(data.stt)) throw new Error('Provider did not return transcription models');
      const models = data.stt;
      return normalizeModels(models.flatMap((item) => {
        const model = object(item);
        const id = text(model.name);
        return id ? [{ id, name: text(model.canonical_name) ?? id }] : [];
      }));
    }
    const data = object(await this.request(endpoint(profile.baseUrl, profile.preset === 'anthropic' ? 'models?limit=500' : 'models'), { headers }));
    if (!Array.isArray(data.data)) throw new Error('Provider did not return a model list');
    const models = data.data;
    const normalized = models.flatMap((item) => {
      const model = object(item);
      const id = text(model.id);
      return id ? [{ id, name: text(model.display_name) ?? text(model.name) ?? id }] : [];
    });
    if (profile.capability === 'transcription' && profile.preset !== 'custom') {
      return normalizeModels(normalized.filter((item) => /transcrib|whisper|speech.to.text/i.test(item.id)));
    }
    return normalizeModels(normalized);
  }

  async validate(profile: ProviderProfile, key: string | null): Promise<ProviderModel[]> {
    const headers = credentials(profile, key);
    if (profile.preset === 'openrouter') {
      const response = object(await this.request(endpoint(profile.baseUrl, 'key'), { headers }));
      object(response.data);
    } else if (profile.preset === 'deepgram') {
      const response = object(await this.request(endpoint(profile.baseUrl, 'projects'), { headers }));
      if (!Array.isArray(response.projects)) throw new Error('Provider did not confirm the API key');
    }
    const models = await this.discover(profile, key);
    if (!models.length) throw new Error('Provider returned no compatible models for this connection');
    return models;
  }

  async complete(profile: ProviderProfile, key: string | null, prompt: string): Promise<string> {
    if (profile.capability !== 'language' || !profile.selectedModel)
      throw new Error('Choose a language model before testing');
    const definition = definitionFor(profile.preset);
    if (!definition) throw new Error('Unknown provider');
    const headers = credentials(profile, key);
    headers.set('content-type', 'application/json');
    let url: string;
    let body: unknown;
    if (profile.preset === 'openai') {
      url = endpoint(profile.baseUrl, 'responses');
      body = { model: profile.selectedModel, input: prompt, max_output_tokens: 24, store: false };
    } else if (definition.protocol === 'anthropic') {
      url = endpoint(profile.baseUrl, 'messages');
      body = { model: profile.selectedModel, max_tokens: 24, messages: [{ role: 'user', content: prompt }] };
    } else if (definition.protocol === 'gemini') {
      url = endpoint(profile.baseUrl, `models/${encodeURIComponent(profile.selectedModel.replace(/^models\//, ''))}:generateContent`);
      body = { contents: [{ parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 24 } };
    } else {
      url = endpoint(profile.baseUrl, 'chat/completions');
      body = { model: profile.selectedModel, messages: [{ role: 'user', content: prompt }], max_tokens: 24, stream: false };
    }
    const data = object(await this.request(url, { method: 'POST', headers, body: JSON.stringify(body) }, 30_000));
    if (profile.preset === 'openai') {
      const output = Array.isArray(data.output) ? data.output : [];
      return output.flatMap((item) => Array.isArray(object(item).content) ? object(item).content as unknown[] : [])
        .map((part) => text(object(part).text)).filter((part): part is string => Boolean(part)).join('\n').slice(0, 500);
    }
    if (definition.protocol === 'anthropic') {
      const content = Array.isArray(data.content) ? data.content : [];
      return content.map((part) => text(object(part).text)).filter((part): part is string => Boolean(part)).join('\n').slice(0, 500);
    }
    if (definition.protocol === 'gemini') {
      const first = Array.isArray(data.candidates) ? data.candidates[0] : null;
      const content = first ? object(first).content : null;
      const parts = content && Array.isArray(object(content).parts) ? object(content).parts as unknown[] : [];
      return parts.map((part) => text(object(part).text)).filter((part): part is string => Boolean(part)).join('\n').slice(0, 500);
    }
    const first = Array.isArray(data.choices) ? data.choices[0] : null;
    return first ? (text(object(object(first).message).content) ?? '').slice(0, 500) : '';
  }

  async transcribe(profile: ProviderProfile, key: string | null, audio: { name: string; mimeType: string; bytes: Uint8Array }): Promise<string> {
    if (profile.capability !== 'transcription' || !profile.selectedModel)
      throw new Error('Choose a transcription model before testing');
    const headers = credentials(profile, key);
    let url: string;
    let body: BodyInit;
    if (profile.preset === 'deepgram') {
      url = endpoint(profile.baseUrl, `listen?model=${encodeURIComponent(profile.selectedModel)}`);
      headers.set('content-type', audio.mimeType);
      body = new Uint8Array(audio.bytes);
    } else {
      url = endpoint(profile.baseUrl, 'audio/transcriptions');
      const form = new FormData();
      form.set('model', profile.selectedModel);
      form.set('file', new Blob([new Uint8Array(audio.bytes)], { type: audio.mimeType }), audio.name);
      body = form;
    }
    const data = object(await this.request(url, { method: 'POST', headers, body }, 60_000));
    if (profile.preset === 'deepgram') {
      const results = object(data.results);
      const channel = Array.isArray(results.channels) ? results.channels[0] : null;
      const alternatives = channel && Array.isArray(object(channel).alternatives) ? object(channel).alternatives as unknown[] : [];
      return alternatives[0] ? text(object(alternatives[0]).transcript) ?? '' : '';
    }
    return text(data.text) ?? '';
  }
}
