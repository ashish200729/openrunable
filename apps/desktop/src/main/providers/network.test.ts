import { expect, it, vi } from 'vitest';
import type { ProviderProfile } from '@openrunable/contracts/providers';
import { ProviderNetwork } from './network';

function profile(changes: Partial<ProviderProfile>): ProviderProfile {
  return {
    id: 'test', preset: 'custom', capability: 'language', name: 'Test',
    baseUrl: 'https://example.test/v1', authMode: 'bearer', selectedModel: null,
    models: [], hasKey: true, isDefault: false, lastCheckedAt: null, verifiedAt: null, ...changes,
  };
}

it('reads native Gemini and Deepgram model catalogs by capability', async () => {
  const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    expect(init?.redirect).toBe('error');
    if (String(url).includes('generativelanguage')) {
      expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('gemini-key');
      return Response.json({ models: [
        { name: 'models/gemini-test', displayName: 'Gemini Test', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/embed-test', supportedGenerationMethods: ['embedContent'] },
      ] });
    }
    expect(new Headers(init?.headers).get('authorization')).toBe('Token deepgram-key');
    return Response.json({ stt: [{ name: 'nova-test', canonical_name: 'Nova Test' }], tts: [{ name: 'voice-test' }] });
  });
  const network = new ProviderNetwork(fetcher as typeof fetch);
  expect(await network.discover(profile({ preset: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' }), 'gemini-key'))
    .toEqual([{ id: 'gemini-test', name: 'Gemini Test' }]);
  expect(await network.discover(profile({ preset: 'deepgram', capability: 'transcription', baseUrl: 'https://api.deepgram.com/v1' }), 'deepgram-key'))
    .toEqual([{ id: 'nova-test', name: 'Nova Test' }]);
});

it('parses native Anthropic messages and hides upstream authentication details', async () => {
  const fetcher = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
    expect(new Headers(init?.headers).get('anthropic-version')).toBe('2023-06-01');
    return Response.json({ content: [{ type: 'text', text: 'OK' }] });
  });
  const network = new ProviderNetwork(fetcher as typeof fetch);
  expect(await network.complete(profile({ preset: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', selectedModel: 'claude-test' }), 'anthropic-key', 'Reply OK'))
    .toBe('OK');
  const failed = new ProviderNetwork(vi.fn(async () => Response.json({ error: 'secret: anthropic-key' }, { status: 401 })) as typeof fetch);
  await expect(failed.discover(profile({ preset: 'anthropic', baseUrl: 'https://api.anthropic.com/v1' }), 'anthropic-key'))
    .rejects.toThrow('rejected this API key');
});

it('checks authenticated endpoints before trusting public model catalogs', async () => {
  const fetcher = vi.fn(async (url: string | URL | Request) => {
    if (String(url).endsWith('/models')) return Response.json({ data: [{ id: 'public-model' }] });
    return Response.json({ error: 'invalid key' }, { status: 401 });
  });
  const network = new ProviderNetwork(fetcher as typeof fetch);
  await expect(network.validate(profile({ preset: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1' }), 'wrong-key'))
    .rejects.toThrow('rejected this API key');
  expect(fetcher).toHaveBeenCalledOnce();
  expect(String(fetcher.mock.calls[0]?.[0])).toBe('https://openrouter.ai/api/v1/key');
});
