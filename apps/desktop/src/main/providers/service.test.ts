import { afterEach, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openLocalDatabase } from '../storage';
import { ProviderService, type SecretCipher } from './service';
import { ProviderNetwork } from './network';

const directories: string[] = [];
function database() {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'openrunable-provider-'));
  directories.push(directory);
  return { directory, connection: openLocalDatabase(directory) };
}
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

const cipher: SecretCipher = {
  isAsyncEncryptionAvailable: async () => true,
  encryptStringAsync: async (value) => Buffer.from(`encrypted:${Buffer.from(value).toString('base64')}`),
  decryptStringAsync: async (value) => ({ result: Buffer.from(value.toString().slice(10), 'base64').toString(), shouldReEncrypt: false }),
};

it('stores only ciphertext and never sends an old key to a changed custom endpoint', async () => {
  const { connection } = database();
  const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    expect(String(url)).toMatch(/^http:\/\/127\.0\.0\.1:410[12]\/v1\/models$/);
    expect(new Headers(init?.headers).get('authorization')).toBe(String(url).includes(':4101/') ? 'Bearer test-secret-123' : null);
    return Response.json({ data: [{ id: 'text-model', name: 'Text model' }] });
  });
  const service = new ProviderService(connection, cipher, new ProviderNetwork(fetcher as typeof fetch));
  const profile = await service.save({ preset: 'custom', capability: 'language', name: 'Local test', baseUrl: 'http://127.0.0.1:4101/v1', apiKey: 'test-secret-123' });
  expect(profile.hasKey).toBe(true);
  expect(profile.isDefault).toBe(false);
  expect(() => service.setDefault(profile.id)).toThrow('Choose a model');
  expect(JSON.stringify(service.list())).not.toContain('test-secret-123');
  const stored = connection.prepare('SELECT ciphertext FROM provider_credentials WHERE profile_id = ?')
    .get(profile.id) as { ciphertext: Uint8Array };
  expect(Buffer.from(stored.ciphertext).includes('test-secret-123')).toBe(false);
  expect(profile.models).toEqual([{ id: 'text-model', name: 'Text model' }]);

  await expect(service.save({ id: profile.id, preset: 'custom', capability: 'language', name: 'Local test', baseUrl: 'http://127.0.0.1:4102/v1' })).rejects.toThrow('API key is required');
  const changed = await service.save({ id: profile.id, preset: 'custom', capability: 'language', name: 'Local test', baseUrl: 'http://127.0.0.1:4102/v1', authMode: 'none' });
  expect(changed.hasKey).toBe(false);
  expect(changed.models).toEqual([{ id: 'text-model', name: 'Text model' }]);
  connection.close();
});

it('discovers models and tests a selected text model with a bounded request', async () => {
  const { connection } = database();
  const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).endsWith('/models')) return Response.json({ data: [{ id: 'model-a' }] });
    expect(String(url)).toBe('http://127.0.0.1:4103/v1/chat/completions');
    expect(JSON.parse(String(init?.body))).toMatchObject({ model: 'model-a', max_tokens: 24, stream: false });
    return Response.json({ choices: [{ message: { content: 'OK' } }] });
  });
  const service = new ProviderService(connection, cipher, new ProviderNetwork(fetcher as typeof fetch));
  const profile = await service.save({ preset: 'custom', capability: 'language', name: 'Local', baseUrl: 'http://127.0.0.1:4103/v1', authMode: 'none' });
  expect(profile.models).toEqual([{ id: 'model-a', name: 'model-a' }]);
  service.selectModel(profile.id, 'model-a');
  expect(service.list()[0]?.isDefault).toBe(true);
  expect(await service.testLanguage(profile.id)).toEqual({ message: 'Model responded successfully', output: 'OK' });
  connection.close();
});

it('tests a transcription endpoint only with user-supplied bounded audio', async () => {
  const { connection } = database();
  const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).endsWith('/models')) return Response.json({ data: [{ id: 'speech-model' }] });
    expect(String(url)).toBe('http://127.0.0.1:4104/v1/audio/transcriptions');
    expect(init?.body).toBeInstanceOf(FormData);
    return Response.json({ text: 'Hello from the test audio' });
  });
  const service = new ProviderService(connection, cipher, new ProviderNetwork(fetcher as typeof fetch));
  const profile = await service.save({ preset: 'custom', capability: 'transcription', name: 'Speech', baseUrl: 'http://127.0.0.1:4104/v1', authMode: 'none', selectedModel: 'speech-model' });
  expect(await service.testTranscription(profile.id, { name: 'sample.wav', mimeType: 'audio/wav', bytes: new Uint8Array([1, 2, 3]) }))
    .toEqual({ message: 'Transcription request succeeded', output: 'Hello from the test audio' });
  await expect(service.testTranscription(profile.id, { name: 'x', mimeType: 'text/plain', bytes: new Uint8Array([1]) })).rejects.toThrow('audio file');
  connection.close();
});

it('rejects insecure remote URLs and refuses plaintext key storage', async () => {
  const { connection } = database();
  const fetcher = vi.fn(async () => Response.json({ data: [{ id: 'test-model' }] }));
  const service = new ProviderService(connection, { ...cipher, isAsyncEncryptionAvailable: async () => false }, new ProviderNetwork(fetcher as typeof fetch));
  await expect(service.save({ preset: 'custom', capability: 'language', name: 'Remote', baseUrl: 'http://example.com/v1' })).rejects.toThrow('HTTPS');
  await expect(service.save({ preset: 'openai', capability: 'language', name: 'OpenAI', baseUrl: 'https://evil.example/v1', apiKey: 'test' })).rejects.toThrow('cannot be changed');
  await expect(service.save({ preset: 'openai', capability: 'language', name: 'OpenAI', apiKey: 'test' })).rejects.toThrow('Secure system key storage');
  await expect(service.save({ preset: 'openai', capability: 'language', name: 'OpenAI', apiKey: 'non-ascii-🔑' })).rejects.toThrow('Invalid API key');
  expect(service.list()).toEqual([]);
  connection.close();
});

it('never saves an invalid new key or replaces a valid key when revalidation fails', async () => {
  const { connection } = database();
  const fetcher = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
    const key = new Headers(init?.headers).get('authorization');
    return key === 'Bearer good-key'
      ? Response.json({ data: [{ id: 'valid-model' }] })
      : Response.json({ error: 'invalid key' }, { status: 401 });
  });
  const service = new ProviderService(connection, cipher, new ProviderNetwork(fetcher as typeof fetch));
  await expect(service.save({ preset: 'openai', capability: 'language', name: 'OpenAI', apiKey: 'wrong-key' }))
    .rejects.toThrow('rejected this API key');
  expect(service.list()).toEqual([]);
  expect(connection.prepare('SELECT COUNT(*) AS count FROM provider_credentials').get()).toMatchObject({ count: 0 });

  const valid = await service.save({ preset: 'openai', capability: 'language', name: 'Working', apiKey: 'good-key' });
  expect(valid.verifiedAt).not.toBeNull();
  expect(valid.models).toEqual([{ id: 'valid-model', name: 'valid-model' }]);
  const before = connection.prepare('SELECT ciphertext FROM provider_credentials WHERE profile_id = ?')
    .get(valid.id) as { ciphertext: Uint8Array };
  await expect(service.save({ id: valid.id, preset: 'openai', capability: 'language', name: 'Broken edit', apiKey: 'wrong-key' }))
    .rejects.toThrow('rejected this API key');
  const after = service.list()[0];
  const stored = connection.prepare('SELECT ciphertext FROM provider_credentials WHERE profile_id = ?')
    .get(valid.id) as { ciphertext: Uint8Array };
  expect(after).toMatchObject({ name: 'Working', verifiedAt: valid.verifiedAt, models: valid.models });
  expect(Buffer.from(stored.ciphertext)).toEqual(Buffer.from(before.ciphertext));
  connection.close();
});
