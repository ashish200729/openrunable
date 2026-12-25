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
    expect(JSON.parse(String(init?.body))).toMatchObject({ model: 'model-a', stream: false });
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
  await expect(service.testTranscription(profile.id, { name: 'x.txt', mimeType: 'audio/wav', bytes: new Uint8Array([1]) })).rejects.toThrow('audio file');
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

/** Two verified local connections, with a gate that holds the next network check open. */
async function gatedService() {
  const { connection } = database();
  let gate: Promise<void> = Promise.resolve();
  const service = new ProviderService(connection, cipher, new ProviderNetwork((async () => {
    await gate;
    return Response.json({ data: [{ id: 'model-a' }, { id: 'model-b' }] });
  }) as typeof fetch));
  const add = (name: string, port: number) => service.save({
    preset: 'custom', capability: 'language', name, baseUrl: `http://127.0.0.1:${port}/v1`, authMode: 'none', selectedModel: 'model-a',
  });
  const first = await add('First', 4105);
  const second = await add('Second', 4106);
  const hold = () => {
    let release = () => {};
    gate = new Promise((resolve) => { release = resolve; });
    return release;
  };
  const defaults = () => service.list().filter((item) => item.isDefault).map((item) => item.name);
  return { connection, service, first, second, hold, defaults };
}

it('does not bring back a connection that was removed while it was being checked', async () => {
  const { connection, service, first, hold } = await gatedService();
  for (const check of [
    () => service.refreshModels(first.id),
    () => service.save({ id: first.id, preset: 'custom', capability: 'language', name: 'Renamed', baseUrl: first.baseUrl, authMode: 'none' }),
  ]) {
    const release = hold();
    const pending = check();
    if (service.list().some((item) => item.id === first.id)) service.delete(first.id);
    release();
    await expect(pending).rejects.toThrow(/removed while it was being checked/);
    expect(service.list().map((item) => item.name)).toEqual(['Second']);
    connection.prepare(`INSERT INTO provider_profiles (id, preset, capability, name, base_url, auth_mode, created_at)
      VALUES (?, 'custom', 'language', 'First', ?, 'none', 0)`).run(first.id, first.baseUrl);
  }
  connection.close();
});

it('keeps a model chosen while the connection was being saved', async () => {
  const { connection, service, first, hold } = await gatedService();
  const release = hold();
  const pending = service.save({ id: first.id, preset: 'custom', capability: 'language', name: 'Renamed', baseUrl: first.baseUrl, authMode: 'none' });
  service.selectModel(first.id, 'model-b');
  release();
  expect(await pending).toMatchObject({ name: 'Renamed', selectedModel: 'model-b', isDefault: true });
  connection.close();
});

it('always leaves exactly one usable default', async () => {
  const { connection, service, first, second, defaults } = await gatedService();
  expect(defaults()).toEqual(['First']);
  service.setDefault(second.id);
  expect(defaults()).toEqual(['Second']);
  // Changing the endpoint clears the model, so this connection can no longer be the default.
  await service.save({ id: second.id, preset: 'custom', capability: 'language', name: 'Second', baseUrl: 'http://127.0.0.1:4107/v1', authMode: 'none' });
  expect(defaults()).toEqual(['First']);
  service.delete(first.id);
  expect(defaults()).toEqual([]);
  service.selectModel(second.id, 'model-b');
  expect(defaults()).toEqual(['Second']);
  connection.close();
});

it('sends audio with a type and name the provider can recognise', async () => {
  const { connection } = database();
  let sent: File | null = null;
  const service = new ProviderService(connection, cipher, new ProviderNetwork((async (url: string, init?: RequestInit) => {
    if (url.endsWith('/models')) return Response.json({ data: [{ id: 'speech' }] });
    sent = (init?.body as FormData).get('file') as File;
    return Response.json({ text: 'Hi' });
  }) as typeof fetch));
  const { id } = await service.save({ preset: 'custom', capability: 'transcription', name: 'Speech', baseUrl: 'http://127.0.0.1:4108/v1', authMode: 'none', selectedModel: 'speech' });
  const send = async (name: string, mimeType: string) => {
    await service.testTranscription(id, { name, mimeType, bytes: new Uint8Array([1]) });
    return sent!;
  };
  expect((await send('memo.webm', 'video/webm')).type).toBe('audio/webm');
  expect((await send('memo.FLAC', '')).type).toBe('audio/flac');
  expect((await send(`${'long '.repeat(40)}.m4a`, '')).name).toMatch(/^.{1,90}\.m4a$/);
  connection.close();
});

it('explains a locked key store without telling the user to replace a good key', async () => {
  const { connection } = database();
  let failure = 'decryption is temporarily unavailable. Please try again.';
  const locked: SecretCipher = { ...cipher, decryptStringAsync: async () => { throw new Error(failure); } };
  const service = new ProviderService(connection, locked, new ProviderNetwork((async () =>
    Response.json({ data: [{ id: 'model-a' }] })) as typeof fetch));
  const { id } = await service.save({ preset: 'groq', capability: 'language', name: 'Groq', apiKey: 'key' });
  await expect(service.refreshModels(id)).rejects.toThrow('Unlock it');
  failure = 'bad ciphertext';
  await expect(service.refreshModels(id)).rejects.toThrow('Replace the key');
  connection.close();
});

it('stops treating a connection as verified once its key is rejected', async () => {
  const { connection } = database();
  let status = 200;
  const service = new ProviderService(connection, cipher, new ProviderNetwork((async () =>
    Response.json({ data: [{ id: 'model-a' }] }, { status })) as typeof fetch));
  const { id } = await service.save({ preset: 'groq', capability: 'language', name: 'Groq', apiKey: 'key', selectedModel: 'model-a' });
  status = 503;
  await expect(service.refreshModels(id)).rejects.toThrow('unavailable');
  expect(service.list()[0]).toMatchObject({ isDefault: true, verifiedAt: expect.any(Number) as number });
  status = 401;
  await expect(service.testLanguage(id)).rejects.toThrow('rejected this API key');
  expect(service.list()[0]).toMatchObject({ isDefault: false, verifiedAt: null, hasKey: true, selectedModel: 'model-a' });
  status = 200;
  await service.refreshModels(id);
  expect(service.list()[0]).toMatchObject({ isDefault: true, verifiedAt: expect.any(Number) as number });
  connection.close();
});

it('refuses the constant fallback key that Linux uses without a keyring', async () => {
  const { connection } = database();
  vi.spyOn(process, 'platform', 'get').mockReturnValue('linux');
  const service = new ProviderService(connection, { ...cipher, encryptStringAsync: async () => Buffer.from('v10ciphertext') },
    new ProviderNetwork((async () => Response.json({ data: [{ id: 'model-a' }] })) as typeof fetch));
  await expect(service.save({ preset: 'groq', capability: 'language', name: 'Groq', apiKey: 'key' })).rejects.toThrow('was not saved');
  expect(service.list()).toEqual([]);
  vi.restoreAllMocks();
  connection.close();
});

it('keeps the key, model, and default when a built-in provider moves to a new address', async () => {
  const { connection } = database();
  const service = new ProviderService(connection, cipher, new ProviderNetwork((async () =>
    Response.json([{ id: 'org/chat', type: 'chat' }])) as typeof fetch));
  const { id } = await service.save({ preset: 'together', capability: 'language', name: 'Together', apiKey: 'key', selectedModel: 'org/chat' });
  connection.prepare('UPDATE provider_profiles SET base_url = ?').run('https://api.together.xyz/v1');
  expect(await service.save({ id, preset: 'together', capability: 'language', name: 'Renamed' })).toMatchObject({
    name: 'Renamed', baseUrl: 'https://api.together.ai/v1', hasKey: true, selectedModel: 'org/chat', isDefault: true,
  });
  connection.close();
});
