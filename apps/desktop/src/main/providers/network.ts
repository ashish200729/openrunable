import type { ProviderModel, ProviderProfile } from '@openrunable/contracts/providers';
import { definitionFor } from './catalog';
import { usableModels } from './model-filter';

type JsonObject = Record<string, unknown>;

/** Only these messages are written for users; everything else is replaced before it leaves main. */
export class ProviderError extends Error {
  /** The HTTP status, with every wrong-key response reported as 401 whatever the provider sent. */
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

export interface Completion {
  text: string;
  /** The model stopped because it used up the token limit, usually on hidden reasoning. */
  reachedLimit: boolean;
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  headers: Headers;
  body?: BodyInit;
  timeout?: number;
}

/** Reasoning tokens count toward this limit, so a smaller one can end a test before any text. */
const testTokenLimit = 1024;
const maximumModels = 2_000;
const maximumResponseBytes = 10_000_000;
const maximumErrorBytes = 64_000;

function object(value: unknown): JsonObject {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new ProviderError('The provider returned an unexpected response');
  return value as JsonObject;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Entries that are not objects are skipped, so one bad item cannot hide a whole model list. */
function objects(value: unknown): JsonObject[] {
  return list(value).filter((item): item is JsonObject =>
    typeof item === 'object' && item !== null && !Array.isArray(item));
}

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/** Some APIs return a plain string, others typed parts that can include private reasoning. */
function visibleText(content: unknown): string {
  if (typeof content === 'string') return content;
  return objects(content).flatMap((part) => {
    if (part.thought === true || part.type === 'thinking') return [];
    return text(part.text) ?? [];
  }).join('\n');
}

function endpoint(baseUrl: string, suffix: string): string {
  return `${baseUrl.replace(/\/$/, '')}/${suffix}`;
}

function isLoopback(url: string): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
}

function credentials(profile: ProviderProfile, key: string | null): Headers {
  const headers = new Headers({ accept: 'application/json' });
  if (profile.preset === 'anthropic') headers.set('anthropic-version', '2023-06-01');
  if (!key) return headers;
  if (!/^[\x21-\x7e]+$/.test(key)) throw new ProviderError('The saved API key is invalid. Replace it');
  if (profile.preset === 'anthropic' || profile.authMode === 'x-api-key') headers.set('x-api-key', key);
  else if (profile.preset === 'gemini') headers.set('x-goog-api-key', key);
  else if (profile.preset === 'deepgram') headers.set('authorization', `Token ${key}`);
  else if (profile.authMode === 'bearer') headers.set('authorization', `Bearer ${key}`);
  return headers;
}

/** The body is used only to tell failures apart. It can contain account details, so it is never shown. */
function httpError(status: number, body = ''): ProviderError {
  const error = (message: string) => new ProviderError(message, status);
  if (status === 401 || body.includes('API_KEY_INVALID'))
    return new ProviderError('The provider rejected this API key or account permissions', 401);
  if (status === 402 || status === 412 || body.includes('insufficient_quota'))
    return error('This provider account is out of credit or needs billing set up');
  if (body.includes('FAILED_PRECONDITION'))
    return error('The provider does not allow this account here. Check its region and billing settings');
  if (status === 403) return error('The provider rejected this API key or account permissions');
  if (status === 404) return error('The model or endpoint was not found. Check the base URL and model ID');
  if (status === 407) return error('Your network proxy requires a sign-in before it allows this connection');
  if (status === 413) return error('The provider said this file is too large');
  if (status === 429) return error('The provider rate limit was reached. Try again later');
  if (status >= 500) return error('The provider service is unavailable. Try again later');
  return error(`The provider rejected the request (HTTP ${status})`);
}

async function readLimited(response: Response, limit: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const parts: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      throw new ProviderError('The provider response was too large');
    }
    parts.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(parts));
}

function toModels(profile: ProviderProfile, entries: (JsonObject & ProviderModel)[]): ProviderModel[] {
  const unique = new Map<string, ProviderModel>();
  for (const { id, name } of usableModels(profile.preset, profile.capability, entries)) {
    if (id.length > 200 || /[\r\n\0]/.test(id)) continue;
    unique.set(id, { id, name: name.slice(0, 200).replace(/[\r\n\0]/g, ' ') });
  }
  return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).slice(0, maximumModels);
}

/** One text-generation API style: how to ask, and how to read the answer. */
interface Dialect {
  path(model: string): string;
  body(model: string, prompt: string): JsonObject;
  read(data: JsonObject): Completion;
}

const openAiResponses: Dialect = {
  path: () => 'responses',
  body: (model, prompt) => ({ model, input: prompt, max_output_tokens: testTokenLimit, store: false }),
  read: (data) => ({
    text: objects(data.output).map((item) => visibleText(item.content)).filter(Boolean).join('\n'),
    reachedLimit: data.status === 'incomplete',
  }),
};

const chatCompletions: Dialect = {
  path: () => 'chat/completions',
  body: (model, prompt) =>
    ({ model, messages: [{ role: 'user', content: prompt }], max_tokens: testTokenLimit, stream: false }),
  read: (data) => {
    const choice = object(list(data.choices)[0] ?? {});
    return { text: visibleText(object(choice.message ?? {}).content), reachedLimit: choice.finish_reason === 'length' };
  },
};

const anthropicMessages: Dialect = {
  path: () => 'messages',
  body: (model, prompt) =>
    ({ model, max_tokens: testTokenLimit, messages: [{ role: 'user', content: prompt }] }),
  read: (data) => ({ text: visibleText(data.content), reachedLimit: data.stop_reason === 'max_tokens' }),
};

const geminiGenerate: Dialect = {
  path: (model) => `models/${encodeURIComponent(model.replace(/^models\//, ''))}:generateContent`,
  body: (_model, prompt) =>
    ({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: testTokenLimit } }),
  read: (data) => {
    const candidate = object(list(data.candidates)[0] ?? {});
    return {
      text: visibleText(object(candidate.content ?? {}).parts),
      reachedLimit: candidate.finishReason === 'MAX_TOKENS',
    };
  },
};

function dialectFor(profile: ProviderProfile): Dialect {
  if (profile.preset === 'openai') return openAiResponses;
  if (profile.preset === 'anthropic') return anthropicMessages;
  if (profile.preset === 'gemini') return geminiGenerate;
  return chatCompletions;
}

export class ProviderNetwork {
  constructor(private readonly fetcher: typeof fetch = fetch) {}

  private async request(url: string, { timeout = 15_000, ...init }: RequestOptions): Promise<unknown> {
    const signal = AbortSignal.timeout(timeout);
    let body: string;
    try {
      const response = await this.fetcher(url, {
        ...init,
        // A redirect could forward the key to another host.
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
        signal,
      });
      if (!response.ok) {
        const details = await readLimited(response, maximumErrorBytes).catch(() => '');
        throw httpError(response.status, details);
      }
      body = await readLimited(response, maximumResponseBytes);
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (signal.aborted) throw new ProviderError('The provider took too long to respond. Try again');
      throw new ProviderError(isLoopback(url)
        ? 'Could not connect to this address. Check the URL and that the local server is running'
        : 'Could not reach the provider. Check the URL and network connection');
    }
    try {
      return JSON.parse(body) as unknown;
    } catch {
      throw new ProviderError('The provider returned an unexpected response. Check the base URL');
    }
  }

  private async discover(profile: ProviderProfile, headers: Headers): Promise<ProviderModel[]> {
    if (profile.preset === 'gemini') {
      const data = object(await this.request(endpoint(profile.baseUrl, 'models?pageSize=1000'), { headers }));
      return toModels(profile, objects(data.models).flatMap((model) => {
        const id = text(model.name)?.replace(/^models\//, '');
        return id && list(model.supportedGenerationMethods).includes('generateContent')
          ? [{ ...model, id, name: text(model.displayName) ?? id }] : [];
      }));
    }
    if (profile.preset === 'deepgram') {
      const data = object(await this.request(endpoint(profile.baseUrl, 'models'), { headers }));
      return toModels(profile, objects(data.stt).flatMap((model) => {
        // `name` repeats across model families ("general"); requests need the canonical one.
        const id = text(model.canonical_name) ?? text(model.name);
        return id ? [{ ...model, id, name: id }] : [];
      }));
    }
    const path = profile.preset === 'anthropic' ? 'models?limit=1000' : 'models';
    const data = await this.request(endpoint(profile.baseUrl, path), { headers });
    // Together returns the list itself rather than an object that contains it.
    const entries = Array.isArray(data) ? data : object(data).data;
    if (!Array.isArray(entries)) throw new ProviderError('The provider did not return a model list. Check the base URL');
    return toModels(profile, objects(entries).flatMap((model) => {
      const id = text(model.id);
      return id ? [{ ...model, id, name: text(model.display_name) ?? text(model.name) ?? id }] : [];
    }));
  }

  /** Confirms the key and returns the models it can use for this capability. */
  async validate(profile: ProviderProfile, key: string | null): Promise<ProviderModel[]> {
    const headers = credentials(profile, key);
    let models: ProviderModel[];
    try {
      // These two publish their model lists, so the list alone would accept any key.
      if (profile.preset === 'openrouter') {
        const { data } = object(await this.request(endpoint(profile.baseUrl, 'key'), { headers }));
        if (object(data).is_management_key === true)
          throw new ProviderError('This is an OpenRouter management key. Create a standard API key instead');
      } else if (profile.preset === 'deepgram') {
        await this.request(endpoint(profile.baseUrl, 'auth/token'), { headers });
      }
      models = await this.discover(profile, headers);
    } catch (error) {
      // xAI answers a wrong key with a plain 400, and these requests have nothing else to get wrong.
      if (profile.preset === 'xai' && error instanceof ProviderError && error.status === 400) throw httpError(401);
      throw error;
    }
    if (!models.length) throw new ProviderError('The provider returned no compatible models for this connection');
    return models;
  }

  async complete(profile: ProviderProfile, key: string | null, prompt: string): Promise<Completion> {
    if (profile.capability !== 'language' || !profile.selectedModel)
      throw new ProviderError('Choose a language model before testing');
    if (!definitionFor(profile.preset)) throw new ProviderError('Unknown provider');
    const dialect = dialectFor(profile);
    const url = endpoint(profile.baseUrl, dialect.path(profile.selectedModel));
    const headers = credentials(profile, key);
    headers.set('content-type', 'application/json');
    // A local server may have to load the model into memory first.
    const timeout = isLoopback(profile.baseUrl) ? 180_000 : 60_000;
    const send = async (body: JsonObject) =>
      object(await this.request(url, { method: 'POST', headers, body: JSON.stringify(body), timeout }));

    const body = dialect.body(profile.selectedModel, prompt);
    let data: JsonObject;
    try {
      data = await send(body);
    } catch (error) {
      if (profile.preset !== 'custom' || !(error instanceof ProviderError) || error.status !== 400) throw error;
      // Endpoints that serve OpenAI reasoning models reject the older parameter name.
      const { max_tokens: limit, ...rest } = body;
      data = await send({ ...rest, max_completion_tokens: limit });
    }
    // Some gateways report upstream failures inside a successful response.
    if (data.error) {
      const code = typeof data.error === 'object' ? (data.error as JsonObject).code : undefined;
      throw typeof code === 'number' && code >= 400
        ? httpError(code) : new ProviderError('The provider could not run this model. Try another one');
    }
    const completion = dialect.read(data);
    return { ...completion, text: completion.text.trim().slice(0, 500) };
  }

  async transcribe(
    profile: ProviderProfile,
    key: string | null,
    audio: { name: string; mimeType: string; bytes: Uint8Array },
  ): Promise<string> {
    if (profile.capability !== 'transcription' || !profile.selectedModel)
      throw new ProviderError('Choose a transcription model before testing');
    const headers = credentials(profile, key);
    const bytes = new Uint8Array(audio.bytes);
    const timeout = isLoopback(profile.baseUrl) ? 180_000 : 90_000;
    if (profile.preset === 'deepgram') {
      headers.set('content-type', audio.mimeType);
      const url = endpoint(profile.baseUrl, `listen?model=${encodeURIComponent(profile.selectedModel)}`);
      const data = object(await this.request(url, { method: 'POST', headers, body: bytes, timeout }));
      const channel = object(list(object(data.results).channels)[0] ?? {});
      return text(object(list(channel.alternatives)[0] ?? {}).transcript) ?? '';
    }
    const form = new FormData();
    form.set('model', profile.selectedModel);
    // OpenAI's speaker-labelling models refuse longer audio without this.
    if (profile.preset === 'openai' && profile.selectedModel.includes('diarize')) form.set('chunking_strategy', 'auto');
    form.set('file', new Blob([bytes], { type: audio.mimeType }), audio.name);
    const url = endpoint(profile.baseUrl, 'audio/transcriptions');
    const data = object(await this.request(url, { method: 'POST', headers, body: form, timeout }));
    return text(data.text) ?? '';
  }
}
