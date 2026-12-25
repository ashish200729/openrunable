import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProviderCatalogItem, ProviderProfile } from '@openrunable/contracts/providers';

interface ProviderData {
  catalog: ProviderCatalogItem[];
  profiles: ProviderProfile[];
}

interface ProviderState {
  /** Null until the first successful load. Kept when a later load fails. */
  data: ProviderData | null;
  failed: boolean;
}

/** The saved connections as the main process last reported them. */
export function useProviders() {
  const [state, setState] = useState<ProviderState>({ data: null, failed: false });
  // Every read and local change takes a number. A read that finishes after a newer change is dropped.
  const issued = useRef(0);
  const applied = useRef(0);

  /** Resolves to the saved connections, or null when they could not be read. */
  const reload = useCallback(async (): Promise<ProviderProfile[] | null> => {
    const request = ++issued.current;
    try {
      const [catalog, profiles] = await Promise.all([
        window.openrunable.listProviderCatalog(),
        window.openrunable.listProviderProfiles(),
      ]);
      if (request > applied.current) {
        applied.current = request;
        setState({ data: { catalog, profiles }, failed: false });
      }
      return profiles;
    } catch {
      if (request > applied.current) setState((current) => ({ ...current, failed: true }));
      return null;
    }
  }, []);

  const change = useCallback((update: (profiles: ProviderProfile[]) => ProviderProfile[]) => {
    applied.current = ++issued.current;
    setState((current) => current.data
      ? { ...current, data: { ...current.data, profiles: update(current.data.profiles) } }
      : current);
  }, []);

  /** Shows a connection the main process just returned, before or even without the next reload. */
  const store = useCallback((saved: ProviderProfile) => {
    change((profiles) => {
      const others = profiles.map((profile) => (
        saved.isDefault && profile.capability === saved.capability
          ? { ...profile, isDefault: false }
          : profile
      ));
      return others.some((profile) => profile.id === saved.id)
        ? others.map((profile) => (profile.id === saved.id ? saved : profile))
        : [...others, saved];
    });
  }, [change]);

  const forget = useCallback((id: string) => {
    change((profiles) => profiles.filter((profile) => profile.id !== id));
  }, [change]);

  useEffect(() => { void reload(); }, [reload]);

  return { ...state, reload, store, forget };
}

export type Providers = ReturnType<typeof useProviders>;
