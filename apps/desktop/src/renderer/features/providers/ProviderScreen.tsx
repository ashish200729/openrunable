import { useRef, useState } from 'react';
import type { ProviderCapability, ProviderCatalogItem, ProviderProfile } from '@openrunable/contracts/providers';
import { ProviderDetail } from './ProviderDetail';
import { ProviderOverview, rowId } from './ProviderOverview';
import { useProviders } from './useProviders';

interface Page {
  /** Distinguishes one visit from the next, including two visits to the same provider. */
  visit: number;
  provider: ProviderCatalogItem;
  capability: ProviderCapability;
  profileId: string | null;
}

interface ProviderScreenProps {
  initialCapability?: ProviderCapability;
}

export function ProviderScreen({ initialCapability = 'language' }: ProviderScreenProps) {
  const { data, failed, reload, store, forget } = useProviders();
  const [capability, setCapability] = useState(initialCapability);
  const [page, setPage] = useState<Page | null>(null);
  const [removedName, setRemovedName] = useState<string | null>(null);
  // Rows that can take focus when the overview returns, in order of preference.
  const [returnTo, setReturnTo] = useState<string[]>([]);
  const visits = useRef(0);

  function open(provider: ProviderCatalogItem, profile?: ProviderProfile) {
    visits.current += 1;
    setRemovedName(null);
    setPage({ visit: visits.current, provider, capability, profileId: profile?.id ?? null });
  }

  function close(from: Page) {
    setReturnTo([
      ...(from.profileId ? [rowId.connected(from.profileId)] : []),
      rowId.available(from.provider.id),
    ]);
    setPage((current) => (current?.visit === from.visit ? null : current));
    void reload();
  }

  if (page) {
    return (
      <ProviderDetail
        key={page.visit}
        capability={page.capability}
        provider={page.provider}
        profile={data?.profiles.find((profile) => profile.id === page.profileId)}
        reload={reload}
        onBack={() => close(page)}
        onStored={(saved) => {
          store(saved);
          // A save can finish after the user left this visit. It must not reopen or repoint a page.
          setPage((current) => (
            current?.visit === page.visit ? { ...current, profileId: saved.id } : current
          ));
        }}
        onRemoved={(removed) => {
          forget(removed.id);
          setRemovedName(removed.name);
          close(page);
        }}
      />
    );
  }

  return (
    <ProviderOverview
      capability={capability}
      onCapabilityChange={(next) => {
        setCapability(next);
        setRemovedName(null);
      }}
      data={data}
      failed={failed}
      removedName={removedName}
      returnTo={returnTo}
      onRetry={reload}
      onOpen={open}
    />
  );
}
