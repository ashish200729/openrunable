import type {
  ProviderCapability,
  ProviderCatalogItem,
  ProviderProfile,
  SaveProviderProfileInput,
} from '@openrunable/contracts/providers';

export interface ConnectionDraft {
  name: string;
  baseUrl: string;
  authMode: ProviderProfile['authMode'];
  apiKey: string;
}

export type DraftErrors = Partial<Record<'name' | 'baseUrl' | 'apiKey', string>>;

/** What the form needs to know about a draft compared with the saved connection. */
export interface DraftState {
  /** There is an edit that has not been saved. */
  dirty: boolean;
  /** The edit changes how the provider is reached, so results from the saved details no longer apply. */
  accessChanged: boolean;
  usesKey: boolean;
  /** The stored key, if any, cannot be reused for these details. */
  needsKey: boolean;
  /** The main process drops the chosen model when the endpoint changes. */
  clearsModel: boolean;
}

export function draftFor(provider: ProviderCatalogItem, profile?: ProviderProfile): ConnectionDraft {
  return {
    name: profile?.name ?? (provider.id === 'custom' ? '' : provider.name),
    // A built-in endpoint always comes from the catalog, which the main process enforces on save.
    baseUrl: provider.baseUrl ?? profile?.baseUrl ?? '',
    authMode: profile?.authMode ?? 'bearer',
    apiKey: '',
  };
}

/** Mirrors how the main process normalizes a base URL, so a trailing slash alone is not a change. */
function normalizedUrl(value: string): string {
  try {
    return new URL(value.trim()).toString().replace(/\/$/, '');
  } catch {
    return value.trim();
  }
}

export function inspectDraft(
  draft: ConnectionDraft,
  provider: ProviderCatalogItem,
  profile?: ProviderProfile,
): DraftState {
  const saved = draftFor(provider, profile);
  const endpointChanged =
    normalizedUrl(draft.baseUrl) !== normalizedUrl(profile?.baseUrl ?? saved.baseUrl) ||
    draft.authMode !== saved.authMode;
  const usesKey = provider.id === 'custom' ? draft.authMode !== 'none' : provider.requiresKey;
  const accessChanged = endpointChanged || (usesKey && draft.apiKey.trim() !== '');
  return {
    dirty: accessChanged || draft.name.trim() !== saved.name,
    accessChanged,
    usesKey,
    needsKey: usesKey && (!profile?.hasKey || endpointChanged),
    clearsModel: endpointChanged && Boolean(profile?.selectedModel),
  };
}

function baseUrlError(value: string): string | undefined {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return 'Enter a full URL, such as https://provider.example/v1.';
  }
  const onThisComputer = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && onThisComputer)) {
    return 'Use HTTPS. Plain HTTP only works for an address on this computer.';
  }
  if (url.username || url.password || url.search || url.hash) {
    return 'Remove the credentials, query, or fragment from the URL.';
  }
  return undefined;
}

export function validateDraft(
  draft: ConnectionDraft,
  provider: ProviderCatalogItem,
  profile?: ProviderProfile,
): DraftErrors {
  const errors: DraftErrors = {};
  const { usesKey, needsKey } = inspectDraft(draft, provider, profile);
  const key = draft.apiKey.trim();
  if (!draft.name.trim()) errors.name = 'Enter a name for this connection.';
  if (provider.id === 'custom') {
    const problem = baseUrlError(draft.baseUrl);
    if (problem) errors.baseUrl = problem;
  }
  if (needsKey && !key) {
    errors.apiKey = 'Enter an API key.';
  } else if (usesKey && key && !/^[\x21-\x7e]+$/.test(key)) {
    errors.apiKey = 'This key contains spaces or unsupported characters. Copy it again.';
  }
  return errors;
}

export function saveInput(
  draft: ConnectionDraft,
  provider: ProviderCatalogItem,
  capability: ProviderCapability,
  profile?: ProviderProfile,
): SaveProviderProfileInput {
  const { usesKey } = inspectDraft(draft, provider, profile);
  const key = draft.apiKey.trim();
  return {
    ...(profile ? { id: profile.id } : {}),
    preset: provider.id,
    capability,
    name: draft.name.trim(),
    baseUrl: draft.baseUrl.trim(),
    authMode: draft.authMode,
    ...(usesKey && key ? { apiKey: key } : {}),
  };
}
