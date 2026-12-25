import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { ProviderCapability, ProviderCatalogItem, ProviderProfile } from '@openrunable/contracts/providers';
import { ProviderDetail, type Settled } from './ProviderDetail';
import { ProviderOverview, rowId } from './ProviderOverview';
import type { ActionResult } from './SettingsCard';
import type { Providers } from './useProviders';

interface Page {
  /** Distinguishes one visit from the next, including two visits to the same provider. */
  visit: number;
  provider: ProviderCatalogItem;
  capability: ProviderCapability;
  profileId: string | null;
}

export interface ProviderScreenHandle {
  /** Leaves any open connection. Without a capability, the current tab stays. */
  showOverview: (capability?: ProviderCapability) => void;
}

interface ProviderScreenProps {
  ref?: Ref<ProviderScreenHandle>;
  providers: Providers;
}

/**
 * The shell keeps this screen mounted while another one is shown, so work in progress and unsaved edits survive.
 * A connection page that is left while an action runs also stays mounted, hidden, until the action settles.
 */
export function ProviderScreen({ ref, providers }: ProviderScreenProps) {
  const { data, failed, reload, store, forget } = providers;
  const [capability, setCapability] = useState<ProviderCapability>('language');
  const [pages, setPages] = useState<Page[]>([]);
  const [openVisit, setOpenVisit] = useState<number | null>(null);
  // An action settles long after the render that started it, so it reads the current page from here.
  const shownVisit = useRef<number | null>(null);
  const [notice, setNotice] = useState<ActionResult | null>(null);
  // Rows that can take focus when the overview returns, in order of preference.
  const [returnTo, setReturnTo] = useState<string[]>([]);
  const visits = useRef(0);
  const running = useRef(new Set<number>());
  const openPage = pages.find((page) => page.visit === openVisit);

  function show(visit: number | null) {
    shownVisit.current = visit;
    setOpenVisit(visit);
  }

  function open(provider: ProviderCatalogItem, profile?: ProviderProfile) {
    const profileId = profile?.id ?? null;
    const alive = pages.find((page) => (
      page.provider.id === provider.id && page.capability === capability && page.profileId === profileId
    ));
    setNotice(null);
    if (alive) return show(alive.visit);
    visits.current += 1;
    setPages([...pages, { visit: visits.current, provider, capability, profileId }]);
    show(visits.current);
  }

  function discard(page: Page) {
    setPages((current) => current.filter((item) => item.visit !== page.visit));
  }

  function close(page: Page) {
    setReturnTo([
      ...(page.profileId ? [rowId.connected(page.profileId)] : []),
      rowId.available(page.provider.id),
    ]);
    show(null);
    if (!running.current.has(page.visit)) discard(page);
    void reload();
  }

  function settle(page: Page, { name, result, needsAttention }: Settled) {
    running.current.delete(page.visit);
    if (page.visit === shownVisit.current) return;
    discard(page);
    if (result && needsAttention) setNotice({ tone: result.tone, message: `${name}: ${result.message}` });
  }

  async function removed(page: Page, profile: ProviderProfile) {
    forget(profile.id);
    discard(page);
    setReturnTo([rowId.available(page.provider.id)]);
    if (shownVisit.current === page.visit) show(null);
    setNotice({ tone: 'success', message: `${profile.name} was removed.` });
    if (!profile.isDefault) return void reload();
    const next = (await reload())?.find((item) => item.capability === profile.capability && item.isDefault);
    if (next) setNotice({ tone: 'success', message: `${profile.name} was removed. ${next.name} is now the default.` });
  }

  useImperativeHandle(ref, () => ({
    showOverview(next) {
      if (openPage) close(openPage);
      if (next) setCapability(next);
      setNotice(null);
    },
  }));

  return (
    <>
      {pages.map((page) => (
        <div key={page.visit} hidden={page.visit !== openVisit}>
          <ProviderDetail
            shown={page.visit === openVisit}
            capability={page.capability}
            provider={page.provider}
            profile={data?.profiles.find((profile) => profile.id === page.profileId)}
            reload={reload}
            onBack={() => close(page)}
            onStarted={() => running.current.add(page.visit)}
            onSettled={(settled) => settle(page, settled)}
            onStored={(saved) => {
              store(saved);
              setPages((current) => current.map((item) => (
                item.visit === page.visit ? { ...item, profileId: saved.id } : item
              )));
            }}
            onRemoved={(profile) => { void removed(page, profile); }}
          />
        </div>
      ))}
      {!openPage && (
        <ProviderOverview
          capability={capability}
          onCapabilityChange={(next) => {
            setCapability(next);
            setNotice(null);
          }}
          data={data}
          failed={failed}
          notice={notice}
          returnTo={returnTo}
          onRetry={reload}
          onOpen={open}
        />
      )}
    </>
  );
}
