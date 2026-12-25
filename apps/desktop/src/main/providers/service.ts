import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  AudioTestInput,
  ProviderCapability,
  ProviderCatalogItem,
  ProviderModel,
  ProviderPreset,
  ProviderProfile,
  ProviderTestResult,
  SaveProviderProfileInput,
} from '@openrunable/contracts/providers';
import { definitionFor, providerCatalog } from './catalog';
import { ProviderError, ProviderNetwork } from './network';

export interface SecretCipher {
  isAsyncEncryptionAvailable(): Promise<boolean>;
  encryptStringAsync(value: string): Promise<Buffer>;
  decryptStringAsync(value: Buffer): Promise<{ result: string; shouldReEncrypt: boolean }>;
  getSelectedStorageBackend?(): string;
}

interface ProfileRow {
  id: string;
  preset: ProviderPreset;
  capability: ProviderCapability;
  name: string;
  base_url: string;
  auth_mode: ProviderProfile['authMode'];
  selected_model: string | null;
  models_json: string;
  is_default: number;
  last_checked_at: number | null;
  verified_at: number | null;
  has_key: number;
}

/** Browsers report no type for some audio files and `video/webm` for WebM audio, so the extension decides. */
const audioTypes = new Map([
  ['wav', 'audio/wav'],
  ['mp3', 'audio/mpeg'],
  ['m4a', 'audio/mp4'],
  ['ogg', 'audio/ogg'],
  ['webm', 'audio/webm'],
  ['flac', 'audio/flac'],
]);

function modelValue(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || value.length > 200 || /[\r\n\0]/.test(value))
    throw new Error('Invalid model ID');
  return value.trim() || null;
}

function validId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/.test(value);
}

export function normalizeCustomBaseUrl(value: unknown): string {
  if (typeof value !== 'string' || value.length > 500) throw new Error('Enter a valid provider base URL');
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('Enter a valid provider base URL'); }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
      url.username || url.password || url.search || url.hash || url.pathname.includes('..')) {
    throw new Error('Use HTTPS for remote providers, or HTTP on this computer');
  }
  return url.toString().replace(/\/$/, '');
}

function toProfile(row: ProfileRow): ProviderProfile {
  const parsed: unknown = JSON.parse(row.models_json);
  const models = Array.isArray(parsed) ? parsed as ProviderModel[] : [];
  return {
    id: row.id,
    preset: row.preset,
    capability: row.capability,
    name: row.name,
    // Built-in endpoints belong to the catalog, so a provider that moves keeps its saved connections.
    baseUrl: definitionFor(row.preset)?.baseUrl ?? row.base_url,
    authMode: row.auth_mode,
    selectedModel: row.selected_model,
    models,
    hasKey: Boolean(row.has_key),
    isDefault: Boolean(row.is_default),
    lastCheckedAt: row.last_checked_at,
    verifiedAt: row.verified_at,
  };
}

export class ProviderService {
  constructor(
    private readonly database: DatabaseSync,
    private readonly cipher: SecretCipher,
    private readonly network = new ProviderNetwork(),
  ) {}

  catalog(): ProviderCatalogItem[] {
    return providerCatalog;
  }

  list(): ProviderProfile[] {
    const rows = this.database.prepare(`
      SELECT p.*, (c.ciphertext IS NOT NULL) AS has_key
      FROM provider_profiles p LEFT JOIN provider_credentials c ON c.profile_id = p.id
      ORDER BY p.capability, p.is_default DESC, p.created_at, p.name
    `).all() as unknown as ProfileRow[];
    return rows.map(toProfile);
  }

  private find(id: string): ProviderProfile {
    if (!validId(id)) throw new Error('Invalid provider ID');
    const row = this.database.prepare(`
      SELECT p.*, (c.ciphertext IS NOT NULL) AS has_key
      FROM provider_profiles p LEFT JOIN provider_credentials c ON c.profile_id = p.id
      WHERE p.id = ?
    `).get(id) as ProfileRow | undefined;
    if (!row) throw new Error('Provider configuration was not found');
    return toProfile(row);
  }

  private transaction<Result>(work: () => Result): Result {
    this.database.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.database.exec('COMMIT');
      return result;
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  /** Keeps one usable default per capability whenever any verified connection has a model. */
  private settleDefault(capability: ProviderCapability): void {
    this.database.prepare(`UPDATE provider_profiles SET is_default = 0
      WHERE capability = ? AND is_default = 1 AND (selected_model IS NULL OR verified_at IS NULL)`)
      .run(capability);
    this.database.prepare(`UPDATE provider_profiles SET is_default = 1 WHERE id = (
        SELECT id FROM provider_profiles
        WHERE capability = ? AND selected_model IS NOT NULL AND verified_at IS NOT NULL
        ORDER BY created_at, name LIMIT 1
      ) AND NOT EXISTS (SELECT 1 FROM provider_profiles WHERE capability = ? AND is_default = 1)`)
      .run(capability, capability);
  }

  /** Network checks take seconds, so the row they were made for may have been edited or removed. */
  private findUnchanged(checked: ProviderProfile): ProviderProfile {
    const exists = this.database.prepare('SELECT 1 FROM provider_profiles WHERE id = ?').get(checked.id);
    if (!exists) throw new Error('This connection was removed while it was being checked');
    const current = this.find(checked.id);
    if (current.baseUrl !== checked.baseUrl || current.authMode !== checked.authMode)
      throw new Error('This connection changed while it was being checked. Try again');
    return current;
  }

  /** A key the provider no longer accepts must not keep showing as verified, or stay the default. */
  private async withKeyCheck<Result>(profile: ProviderProfile, request: Promise<Result>): Promise<Result> {
    try {
      return await request;
    } catch (error) {
      if (error instanceof ProviderError && error.status === 401) {
        this.transaction(() => {
          this.database.prepare('UPDATE provider_profiles SET verified_at = NULL WHERE id = ? AND verified_at = ?')
            .run(profile.id, profile.verifiedAt);
          this.settleDefault(profile.capability);
        });
      }
      throw error;
    }
  }

  private async encryptKey(key: string): Promise<Buffer> {
    if (!(await this.cipher.isAsyncEncryptionAvailable()) || this.cipher.getSelectedStorageBackend?.() === 'basic_text')
      throw new Error('Secure system key storage is unavailable. The API key was not saved');
    const ciphertext = await this.cipher.encryptStringAsync(key);
    // With no working keyring, Chromium on Linux silently uses a published constant key and marks it v10.
    if (process.platform === 'linux' && ciphertext.subarray(0, 3).toString() === 'v10')
      throw new Error('Secure system key storage is unavailable. The API key was not saved');
    return ciphertext;
  }

  private async keyFor(profile: ProviderProfile): Promise<string | null> {
    const definition = definitionFor(profile.preset);
    if (!definition) throw new Error('Unknown provider');
    const row = this.database.prepare('SELECT ciphertext FROM provider_credentials WHERE profile_id = ?')
      .get(profile.id) as { ciphertext: Uint8Array } | undefined;
    if (!row) {
      if (definition.requiresKey || (profile.preset === 'custom' && profile.authMode !== 'none'))
        throw new Error('Add an API key to this provider first');
      return null;
    }
    if (!(await this.cipher.isAsyncEncryptionAvailable()) || this.cipher.getSelectedStorageBackend?.() === 'basic_text')
      throw new Error('Secure system key storage is unavailable');
    let decrypted: { result: string; shouldReEncrypt: boolean };
    try {
      decrypted = await this.cipher.decryptStringAsync(Buffer.from(row.ciphertext));
    } catch (error) {
      if (error instanceof Error && /temporarily unavailable/i.test(error.message))
        throw new Error('The system key store is locked. Unlock it, then try again');
      throw new Error('The saved key could not be unlocked by this computer. Replace the key');
    }
    if (decrypted.shouldReEncrypt) {
      try {
        const ciphertext = await this.encryptKey(decrypted.result);
        // Matching the old ciphertext keeps this from overwriting a key replaced in the meantime.
        this.database.prepare('UPDATE provider_credentials SET ciphertext = ? WHERE profile_id = ? AND ciphertext = ?')
          .run(ciphertext, profile.id, row.ciphertext);
      } catch (error) {
        // The key still works; rotation is retried on its next use.
        console.error('Saved provider key could not be re-encrypted', error);
      }
    }
    return decrypted.result;
  }

  async save(input: SaveProviderProfileInput): Promise<ProviderProfile> {
    if (typeof input !== 'object' || input === null) throw new Error('Invalid provider configuration');
    const definition = definitionFor(input.preset);
    if (!definition || !definition.capabilities.includes(input.capability)) throw new Error('Unsupported provider capability');
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name || name.length > 60) throw new Error('Provider name must be between 1 and 60 characters');
    const baseUrl = definition.id === 'custom'
      ? normalizeCustomBaseUrl(input.baseUrl)
      : definition.baseUrl;
    if (!baseUrl) throw new Error('Provider base URL is required');
    if (definition.id !== 'custom' && input.baseUrl && input.baseUrl !== baseUrl)
      throw new Error('Built-in provider URLs cannot be changed');
    const authMode = definition.id === 'custom' ? input.authMode ?? 'bearer' : 'bearer';
    if (!['bearer', 'x-api-key', 'none'].includes(authMode)) throw new Error('Invalid authentication method');
    const id = input.id === undefined ? randomUUID() : input.id;
    if (!validId(id)) throw new Error('Invalid provider ID');
    const previous = input.id ? this.find(id) : null;
    if (previous && (previous.preset !== input.preset || previous.capability !== input.capability))
      throw new Error('Provider type cannot be changed');
    const requestedModel = input.selectedModel === undefined ? undefined : modelValue(input.selectedModel);
    if (input.apiKey !== undefined && typeof input.apiKey !== 'string') throw new Error('Invalid API key');
    const key = input.apiKey === undefined ? undefined : input.apiKey.trim();
    if (key !== undefined && (key.length > 4096 || (key !== '' && !/^[\x21-\x7e]+$/.test(key))))
      throw new Error('Invalid API key');
    if (authMode === 'none' && key) throw new Error('Remove the API key when using no authentication');
    const changedEndpoint = Boolean(previous && (previous.baseUrl !== baseUrl || previous.authMode !== authMode));
    const credential = key || (previous?.hasKey && !changedEndpoint && key !== '' ? await this.keyFor(previous) : null);
    const hasKey = Boolean(credential);
    if ((definition.requiresKey || (definition.id === 'custom' && authMode !== 'none')) && !hasKey)
      throw new Error('An API key is required. Choose No key for an unauthenticated local endpoint');
    const candidate: ProviderProfile = {
      id, preset: input.preset, capability: input.capability, name, baseUrl, authMode,
      selectedModel: requestedModel ?? null, models: [], hasKey, isDefault: false,
      lastCheckedAt: null, verifiedAt: null,
    };
    // Network validation runs before encryption and before any database write.
    const models = await this.network.validate(candidate, credential);
    const encrypted = key ? await this.encryptKey(key) : null;

    return this.transaction(() => {
      if (previous) {
        const current = this.findUnchanged(previous);
        const nextModel = requestedModel !== undefined ? requestedModel
          : changedEndpoint ? null : current.selectedModel;
        this.database.prepare(`UPDATE provider_profiles SET name = ?, base_url = ?, auth_mode = ?,
          selected_model = ?, models_json = ?, last_checked_at = unixepoch(),
          verified_at = unixepoch(), updated_at = unixepoch()
          WHERE id = ?`).run(name, baseUrl, authMode, nextModel, JSON.stringify(models), id);
      } else {
        this.database.prepare(`INSERT INTO provider_profiles
          (id, preset, capability, name, base_url, auth_mode, selected_model, models_json,
           last_checked_at, verified_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, unixepoch(), unixepoch())`)
          .run(id, input.preset, input.capability, name, baseUrl, authMode, requestedModel ?? null,
            JSON.stringify(models));
      }
      if (encrypted) {
        this.database.prepare(`INSERT INTO provider_credentials (profile_id, ciphertext) VALUES (?, ?)
          ON CONFLICT(profile_id) DO UPDATE SET ciphertext = excluded.ciphertext`).run(id, encrypted);
      } else if (changedEndpoint || key === '') {
        this.database.prepare('DELETE FROM provider_credentials WHERE profile_id = ?').run(id);
      }
      this.settleDefault(input.capability);
      return this.find(id);
    });
  }

  delete(id: string): void {
    const profile = this.find(id);
    this.transaction(() => {
      this.database.prepare('DELETE FROM provider_profiles WHERE id = ?').run(id);
      this.settleDefault(profile.capability);
    });
  }

  setDefault(id: string): void {
    const profile = this.find(id);
    if (!profile.verifiedAt) throw new Error('Verify this connection before making it the default');
    if (!profile.selectedModel) throw new Error('Choose a model before making this provider the default');
    this.transaction(() => {
      this.database.prepare('UPDATE provider_profiles SET is_default = 0 WHERE capability = ?').run(profile.capability);
      this.database.prepare('UPDATE provider_profiles SET is_default = 1 WHERE id = ?').run(id);
    });
  }

  async refreshModels(id: string): Promise<ProviderModel[]> {
    const profile = this.find(id);
    const models = await this.withKeyCheck(profile, this.network.validate(profile, await this.keyFor(profile)));
    this.transaction(() => {
      this.findUnchanged(profile);
      this.database.prepare('UPDATE provider_profiles SET models_json = ?, last_checked_at = unixepoch(), verified_at = unixepoch() WHERE id = ?')
        .run(JSON.stringify(models), id);
      this.settleDefault(profile.capability);
    });
    return models;
  }

  selectModel(id: string, modelId: string): ProviderProfile {
    const profile = this.find(id);
    if (!profile.verifiedAt) throw new Error('Verify this connection before selecting a model');
    const selected = modelValue(modelId);
    if (!selected) throw new Error('Enter a model ID');
    return this.transaction(() => {
      this.database.prepare('UPDATE provider_profiles SET selected_model = ?, updated_at = unixepoch() WHERE id = ?')
        .run(selected, id);
      this.settleDefault(profile.capability);
      return this.find(id);
    });
  }

  async testLanguage(id: string): Promise<ProviderTestResult> {
    const profile = this.find(id);
    if (!profile.verifiedAt) throw new Error('Verify this connection before testing a model');
    const { text, reachedLimit } = await this.withKeyCheck(profile,
      this.network.complete(profile, await this.keyFor(profile), 'Reply with the word OK.'));
    if (text) return { message: 'Model responded successfully', output: text };
    if (reachedLimit)
      return { message: 'The model is reachable, but used the whole test limit on reasoning', output: '' };
    throw new Error('The model returned no text. Choose a different model');
  }

  async testTranscription(id: string, audio: AudioTestInput): Promise<ProviderTestResult> {
    const profile = this.find(id);
    if (!profile.verifiedAt) throw new Error('Verify this connection before testing transcription');
    if (profile.capability !== 'transcription') throw new Error('Choose a transcription provider');
    if (!audio || typeof audio.name !== 'string' || !(audio.bytes instanceof Uint8Array))
      throw new Error('Choose an audio file');
    const extension = /\.([a-z0-9]+)$/i.exec(audio.name)?.[1]?.toLowerCase() ?? '';
    const mimeType = audioTypes.get(extension);
    if (!mimeType || audio.bytes.byteLength < 1 || audio.bytes.byteLength > 10_000_000)
      throw new Error('Choose an audio file up to 10 MB in WAV, MP3, M4A, OGG, WebM, or FLAC format');
    const stem = audio.name.slice(0, -(extension.length + 1)).slice(0, 80).replace(/[^a-zA-Z0-9._-]/g, '_');
    const output = await this.withKeyCheck(profile, this.network.transcribe(profile, await this.keyFor(profile), {
      // Providers read the format from the extension, so it must survive shortening.
      name: `${stem || 'audio'}.${extension}`,
      mimeType,
      bytes: audio.bytes,
    }));
    if (output.length > 2_000)
      return { message: 'Transcription request succeeded. Only the start of the transcript is shown', output: `${output.slice(0, 2_000)}…` };
    return { message: 'Transcription request succeeded', output: output || 'No speech was detected in this file.' };
  }
}
