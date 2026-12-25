import { describe, expect, it, vi } from 'vitest';
import type { ProviderProfile } from '@openrunable/contracts/providers';
import { definitionFor } from './catalog';
import { ProviderNetwork } from './network';

function profile(changes: Partial<ProviderProfile>): ProviderProfile {
  return {
    id: 'test', preset: 'custom', capability: 'language', name: 'Test',
    baseUrl: definitionFor(changes.preset ?? 'custom')?.baseUrl ?? 'https://example.test/v1',
    authMode: 'bearer', selectedModel: null, models: [], hasKey: true, isDefault: false,
    lastCheckedAt: null, verifiedAt: null, ...changes,
  };
}

type Reply = Response | ((url: string, init: RequestInit) => Response);

function network(...replies: Reply[]) {
  const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const reply = replies[Math.min(fetcher.mock.calls.length, replies.length) - 1]!;
    return typeof reply === 'function' ? reply(String(input), init ?? {}) : reply.clone();
  });
  return { fetcher, client: new ProviderNetwork(fetcher as typeof fetch) };
}

const header = (init: RequestInit, name: string) => new Headers(init.headers).get(name);
const ids = async (models: Promise<{ id: string }[]>) => (await models).map((model) => model.id);

describe('model lists', () => {
  it('reads Gemini names without the models/ prefix and drops non-chat models', async () => {
    const { client } = network((_url, init) => {
      expect(header(init, 'x-goog-api-key')).toBe('gemini-key');
      expect(init.redirect).toBe('error');
      return Response.json({ models: [
        { name: 'models/gemini-test', displayName: 'Gemini Test', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-test-tts', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/embed-test', supportedGenerationMethods: ['embedContent'] },
      ] });
    });
    expect(await client.validate(profile({ preset: 'gemini' }), 'gemini-key'))
      .toEqual([{ id: 'gemini-test', name: 'Gemini Test' }]);
  });

  it('uses Deepgram canonical names, which stay distinct across families', async () => {
    const { client, fetcher } = network(
      (_url, init) => {
        expect(header(init, 'authorization')).toBe('Token deepgram-key');
        return Response.json({});
      },
      Response.json({
        stt: [
          { name: 'general', canonical_name: 'nova-3-general' },
          { name: 'general', canonical_name: 'nova-2-general' },
          { name: 'flux-general-en', canonical_name: 'flux-general-en' },
        ],
        tts: [{ name: 'voice-test' }],
      }),
    );
    expect(await ids(client.validate(profile({ preset: 'deepgram', capability: 'transcription' }), 'deepgram-key')))
      .toEqual(['nova-2-general', 'nova-3-general']);
    expect(String(fetcher.mock.calls[0]?.[0])).toBe('https://api.deepgram.com/v1/auth/token');
  });

  it('accepts the bare array Together returns and keeps chat models', async () => {
    const { client } = network(Response.json([
      { id: 'org/chat-instruct', display_name: 'Chat', type: 'chat' },
      { id: 'org/picture', type: 'image' },
    ]));
    expect(await client.validate(profile({ preset: 'together' }), 'key')).toEqual([{ id: 'org/chat-instruct', name: 'Chat' }]);
  });

  it.each([
    ['openai', 'language', ['ft:gpt-4o-mini:acme-voice::abc', 'gpt-test'], ['text-embedding-3-small', 'whisper-1', 'tts-1', 'gpt-image-1', 'gpt-realtime', 'omni-moderation-latest']],
    ['openai', 'transcription', ['gpt-4o-transcribe', 'whisper-1'], ['gpt-test', 'gpt-live-transcribe', 'gpt-realtime-whisper']],
    ['groq', 'language', ['llama-3.3-70b-versatile', 'moonshotai/kimi-k2-instruct'], ['whisper-large-v3', 'playai-tts']],
    ['custom', 'language', ['my-embed-finetune', 'whisper-chat'], []],
  ] as const)('%s %s lists only usable models', async (preset, capability, usable, unusable) => {
    const { client } = network(Response.json({ data: [...unusable, ...usable].map((id) => ({ id })) }));
    expect(await ids(client.validate(profile({ preset, capability }), 'key'))).toEqual([...usable].sort());
  });

  it('skips malformed entries instead of rejecting the provider', async () => {
    const { client } = network(Response.json({ data: [null, 'x', { id: 7 }, { id: 'good' }] }));
    expect(await ids(client.validate(profile({}), 'key'))).toEqual(['good']);
  });

  it('shows the full list when name filtering would leave a working account empty', async () => {
    const { client } = network(Response.json({ data: [{ id: 'gpt-audio-special' }] }));
    expect(await ids(client.validate(profile({ preset: 'openai' }), 'key'))).toEqual(['gpt-audio-special']);
  });
});

describe('failures', () => {
  it('checks an authenticated endpoint before trusting a public model list', async () => {
    const { client, fetcher } = network(Response.json({ error: 'invalid key' }, { status: 401 }));
    await expect(client.validate(profile({ preset: 'openrouter' }), 'wrong-key')).rejects.toThrow('rejected this API key');
    expect(fetcher).toHaveBeenCalledOnce();
    expect(String(fetcher.mock.calls[0]?.[0])).toBe('https://openrouter.ai/api/v1/key');
  });

  it.each([
    ['anthropic', 401, { error: 'secret: sent-key' }, 'rejected this API key'],
    ['gemini', 400, { error: { details: [{ reason: 'API_KEY_INVALID' }] } }, 'rejected this API key'],
    ['gemini', 400, { error: { status: 'FAILED_PRECONDITION' } }, 'region and billing'],
    ['xai', 400, { error: 'Incorrect API key provided: sent-key' }, 'rejected this API key'],
    ['deepseek', 402, {}, 'out of credit'],
    ['openai', 429, { error: { code: 'insufficient_quota' } }, 'out of credit'],
    ['openai', 429, { error: { code: 'rate_limit_exceeded' } }, 'rate limit'],
    ['mistral', 503, {}, 'unavailable'],
    ['groq', 407, {}, 'proxy requires a sign-in'],
  ] as const)('explains %s HTTP %i without repeating the response', async (preset, status, body, message) => {
    const { client } = network(Response.json(body, { status }));
    const failure = await client.validate(profile({ preset }), 'sent-key').catch((error: Error) => error);
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toContain(message);
    expect((failure as Error).message).not.toContain('sent-key');
  });

  it('replaces low-level errors, which can contain request details', async () => {
    const { client } = network(() => { throw new Error('provider endpoint model sent-key'); });
    await expect(client.validate(profile({}), 'sent-key')).rejects.toThrow(/^Could not reach the provider/);
    await expect(client.validate(profile({ baseUrl: 'http://127.0.0.1:1/v1' }), 'sent-key')).rejects.toThrow('local server');
  });

  it('explains a web page answering in place of an API', async () => {
    const { client } = network(new Response('<!doctype html>'));
    await expect(client.validate(profile({}), 'key')).rejects.toThrow('Check the base URL');
  });
});

describe('test completions', () => {
  const complete = (preset: ProviderProfile['preset'], ...replies: Reply[]) => {
    const { client, fetcher } = network(...replies);
    return { result: client.complete(profile({ preset, selectedModel: 'model' }), 'key', 'Reply OK'), fetcher };
  };

  it.each([
    ['openai', { status: 'completed', output: [{ type: 'reasoning', summary: [] }, { content: [{ type: 'output_text', text: 'OK' }] }] }],
    ['anthropic', { content: [{ type: 'thinking', thinking: 'hmm' }, { type: 'text', text: 'OK' }] }],
    ['gemini', { candidates: [{ content: { parts: [{ text: 'hmm', thought: true }, { text: 'OK' }] } }] }],
    ['groq', { choices: [{ message: { content: 'OK' }, finish_reason: 'stop' }] }],
    ['mistral', { choices: [{ message: { content: [{ type: 'thinking', thinking: [] }, { type: 'text', text: 'OK' }] } }] }],
  ] as const)('reads only the visible answer from %s', async (preset, body) => {
    expect(await complete(preset, Response.json(body)).result).toEqual({ text: 'OK', reachedLimit: false });
  });

  it.each([
    ['openai', { status: 'incomplete', output: [] }],
    ['anthropic', { content: [], stop_reason: 'max_tokens' }],
    ['gemini', { candidates: [{ finishReason: 'MAX_TOKENS', content: {} }] }],
    ['deepseek', { choices: [{ message: { content: '' }, finish_reason: 'length' }] }],
  ] as const)('notices when %s spent the limit on reasoning', async (preset, body) => {
    expect(await complete(preset, Response.json(body)).result).toEqual({ text: '', reachedLimit: true });
  });

  it('does not treat an error inside a successful response as an answer', async () => {
    await expect(complete('openrouter', Response.json({ error: { code: 402, message: 'x' } })).result).rejects.toThrow('out of credit');
    await expect(complete('openrouter', Response.json({ error: { message: 'x' } })).result).rejects.toThrow('could not run this model');
    await expect(complete('custom', Response.json({ error: 'model not loaded' })).result).rejects.toThrow('could not run this model');
  });

  it('retries a custom endpoint once with the newer token parameter', async () => {
    const { result, fetcher } = complete('custom',
      Response.json({ error: 'unsupported parameter' }, { status: 400 }),
      Response.json({ choices: [{ message: { content: 'OK' } }] }));
    expect((await result).text).toBe('OK');
    const retried = JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body)) as Record<string, unknown>;
    expect(retried).toHaveProperty('max_completion_tokens');
    expect(retried).not.toHaveProperty('max_tokens');
  });
});
