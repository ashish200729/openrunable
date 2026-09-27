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
import { ProviderNetwork } from './network';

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
    baseUrl: row.base_url,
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
    return providerCatalog.map(({ id, name, capabilities, requiresKey, baseUrl }) =>
      ({ id, name, capabilities, requiresKey, baseUrl }));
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

  private async encryptKey(key: string): Promise<Buffer> {
    if (!(await this.cipher.isAsyncEncryptionAvailable()) || this.cipher.getSelectedStorageBackend?.() === 'basic_text')
      throw new Error('Secure system key storage is unavailable. The API key was not saved');
    return this.cipher.encryptStringAsync(key);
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
    try {
      const decrypted = await this.cipher.decryptStringAsync(Buffer.from(row.ciphertext));
      if (decrypted.shouldReEncrypt) {
        const ciphertext = await this.encryptKey(decrypted.result);
        this.database.prepare('UPDATE provider_credentials SET ciphertext = ? WHERE profile_id = ?')
          .run(ciphertext, profile.id);
      }
      return decrypted.result;
    } catch {
      throw new Error('The saved key could not be unlocked by this computer. Replace the key');
    }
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
    const selectedModel = input.selectedModel === undefined ? previous?.selectedModel ?? null : modelValue(input.selectedModel);
    if (input.apiKey !== undefined && typeof input.apiKey !== 'string') throw new Error('Invalid API key');
    const key = input.apiKey === undefined ? undefined : input.apiKey.trim();
    if (key !== undefined && (key.length > 4096 || (key !== '' && !/^[\x21-\x7e]+$/.test(key))))
      throw new Error('Invalid API key');
    if (authMode === 'none' && key) throw new Error('Remove the API key when using no authentication');
    const changedEndpoint = Boolean(previous && (previous.baseUrl !== baseUrl || previous.authMode !== authMode));
    const nextModel = changedEndpoint ? modelValue(input.selectedModel) : selectedModel;
    const credential = key || (previous?.hasKey && !changedEndpoint && key !== '' ? await this.keyFor(previous) : null);
    const hasKey = Boolean(credential);
    if ((definition.requiresKey || (definition.id === 'custom' && authMode !== 'none')) && !hasKey)
      throw new Error('An API key is required. Choose No key for an unauthenticated local endpoint');
    const candidate: ProviderProfile = {
      id, preset: input.preset, capability: input.capability, name, baseUrl, authMode,
      selectedModel: nextModel, models: [], hasKey, isDefault: false,
      lastCheckedAt: null, verifiedAt: null,
    };
    // Network validation runs before encryption and before any database write.
    const models = await this.network.validate(candidate, credential);
    const encrypted = key ? await this.encryptKey(key) : null;

    this.database.exec('BEGIN IMMEDIATE');
    try {
      if (previous) {
        this.database.prepare(`UPDATE provider_profiles SET name = ?, base_url = ?, auth_mode = ?,
          selected_model = ?, models_json = ?, last_checked_at = unixepoch(),
          verified_at = unixepoch(), updated_at = unixepoch()
          WHERE id = ?`).run(name, baseUrl, authMode, nextModel, JSON.stringify(models), id);
        if (previous.isDefault && !nextModel) {
          this.database.prepare('UPDATE provider_profiles SET is_default = 0 WHERE id = ?').run(id);
          const fallback = this.database.prepare('SELECT id FROM provider_profiles WHERE capability = ? AND id != ? AND selected_model IS NOT NULL AND verified_at IS NOT NULL ORDER BY created_at, name LIMIT 1')
            .get(input.capability, id) as { id: string } | undefined;
          if (fallback) this.database.prepare('UPDATE provider_profiles SET is_default = 1 WHERE id = ?').run(fallback.id);
        } else if (!previous.isDefault && nextModel &&
            !this.database.prepare('SELECT 1 FROM provider_profiles WHERE capability = ? AND is_default = 1').get(input.capability)) {
          this.database.prepare('UPDATE provider_profiles SET is_default = 1 WHERE id = ?').run(id);
        }
      } else {
        const hasDefault = this.database.prepare('SELECT 1 FROM provider_profiles WHERE capability = ? AND is_default = 1').get(input.capability);
        this.database.prepare(`INSERT INTO provider_profiles
          (id, preset, capability, name, base_url, auth_mode, selected_model, models_json,
           last_checked_at, verified_at, is_default)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, unixepoch(), unixepoch(), ?)`)
          .run(id, input.preset, input.capability, name, baseUrl, authMode, selectedModel,
            JSON.stringify(models), !hasDefault && selectedModel ? 1 : 0);
      }
      if (encrypted) {
        this.database.prepare(`INSERT INTO provider_credentials (profile_id, ciphertext) VALUES (?, ?)
          ON CONFLICT(profile_id) DO UPDATE SET ciphertext = excluded.ciphertext`).run(id, encrypted);
      } else if (changedEndpoint || key === '') {
        this.database.prepare('DELETE FROM provider_credentials WHERE profile_id = ?').run(id);
      }
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
    return this.find(id);
  }

  delete(id: string): void {
    const profile = this.find(id);
    this.database.exec('BEGIN IMMEDIATE');
    try {
      this.database.prepare('DELETE FROM provider_profiles WHERE id = ?').run(id);
      if (profile.isDefault) {
        const next = this.database.prepare('SELECT id FROM provider_profiles WHERE capability = ? AND selected_model IS NOT NULL AND verified_at IS NOT NULL ORDER BY created_at, name LIMIT 1')
          .get(profile.capability) as { id: string } | undefined;
        if (next) this.database.prepare('UPDATE provider_profiles SET is_default = 1 WHERE id = ?').run(next.id);
      }
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  setDefault(id: string): void {
    const profile = this.find(id);
    if (!profile.verifiedAt) throw new Error('Verify this connection before making it the default');
    if (!profile.selectedModel) throw new Error('Choose a model before making this provider the default');
    this.database.exec('BEGIN IMMEDIATE');
    try {
      this.database.prepare('UPDATE provider_profiles SET is_default = 0 WHERE capability = ?').run(profile.capability);
      this.database.prepare('UPDATE provider_profiles SET is_default = 1 WHERE id = ?').run(id);
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  async refreshModels(id: string): Promise<ProviderModel[]> {
    const profile = this.find(id);
    const models = await this.network.validate(profile, await this.keyFor(profile));
    this.database.prepare('UPDATE provider_profiles SET models_json = ?, last_checked_at = unixepoch(), verified_at = unixepoch() WHERE id = ?')
      .run(JSON.stringify(models), id);
    return models;
  }

  selectModel(id: string, modelId: string): ProviderProfile {
    const profile = this.find(id);
    if (!profile.verifiedAt) throw new Error('Verify this connection before selecting a model');
    const selected = modelValue(modelId);
    if (!selected) throw new Error('Enter a model ID');
    this.database.exec('BEGIN IMMEDIATE');
    try {
      this.database.prepare('UPDATE provider_profiles SET selected_model = ?, updated_at = unixepoch() WHERE id = ?')
        .run(selected, id);
      if (!profile.isDefault &&
          !this.database.prepare('SELECT 1 FROM provider_profiles WHERE capability = ? AND is_default = 1').get(profile.capability)) {
        this.database.prepare('UPDATE provider_profiles SET is_default = 1 WHERE id = ?').run(id);
      }
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
    return this.find(id);
  }

  async testLanguage(id: string): Promise<ProviderTestResult> {
    const profile = this.find(id);
    if (!profile.verifiedAt) throw new Error('Verify this connection before testing a model');
    const output = await this.network.complete(profile, await this.keyFor(profile), 'Reply with the word OK.');
    return { message: 'Model responded successfully', output: output || 'The model returned no text.' };
  }

  async testTranscription(id: string, audio: AudioTestInput): Promise<ProviderTestResult> {
    const profile = this.find(id);
    if (!profile.verifiedAt) throw new Error('Verify this connection before testing transcription');
    if (profile.capability !== 'transcription') throw new Error('Choose a transcription provider');
    const inferredMime = typeof audio?.name === 'string' && audio.name.toLowerCase().endsWith('.m4a')
      ? 'audio/mp4' : audio?.mimeType;
    if (!audio || typeof audio.name !== 'string' || typeof audio.mimeType !== 'string' ||
        !(audio.bytes instanceof Uint8Array) || audio.bytes.byteLength < 1 || audio.bytes.byteLength > 10_000_000 ||
        !['audio/wav', 'audio/x-wav', 'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/webm', 'audio/flac'].includes(inferredMime)) {
      throw new Error('Choose an audio file up to 10 MB in WAV, MP3, M4A, OGG, WebM, or FLAC format');
    }
    const output = await this.network.transcribe(profile, await this.keyFor(profile), {
      name: audio.name.slice(0, 100).replace(/[^a-zA-Z0-9._-]/g, '_'),
      mimeType: inferredMime,
      bytes: audio.bytes,
    });
    return { message: 'Transcription request succeeded', output: output.slice(0, 2_000) || 'No speech was detected in this file.' };
  }
}
