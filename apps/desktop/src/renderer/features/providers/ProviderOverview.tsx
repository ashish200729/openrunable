import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronRight, CircleAlert, CircleCheck, LockKeyhole, Plus } from 'lucide-react';
import type {
  ProviderCapability,
  ProviderCatalogItem,
  ProviderProfile,
} from '@openrunable/contracts/providers';
import { Badge } from '@openrunable/ui/badge';
import { cn } from '@openrunable/ui/lib/utils';
import { Notice } from '@openrunable/ui/notice';
import { CapabilityTabs, capabilityPanelId, capabilityTabId } from './CapabilityTabs';
import { ProviderLogo } from './ProviderLogo';
import { scrollToTop } from './scroll';
import { ActionButton, type ActionResult } from './SettingsCard';

export const rowId = {
  connected: (profileId: string) => `provider-connection-${profileId}`,
  available: (preset: string) => `provider-available-${preset}`,
};

type OpenProvider = (provider: ProviderCatalogItem, profile?: ProviderProfile) => void;

interface ProviderOverviewProps {
  capability: ProviderCapability;
  onCapabilityChange: (capability: ProviderCapability) => void;
  data: { catalog: ProviderCatalogItem[]; profiles: ProviderProfile[] } | null;
  failed: boolean;
  /** What happened to a connection whose page is no longer open. */
  notice: ActionResult | null;
  returnTo: string[];
  onRetry: () => Promise<unknown>;
  onOpen: OpenProvider;
}

export function ProviderOverview({
  capability,
  onCapabilityChange,
  data,
  failed,
  notice,
  returnTo,
  onRetry,
  onOpen,
}: ProviderOverviewProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [initialFocus] = useState(returnTo);

  useEffect(() => {
    if (!initialFocus.length) return;
    scrollToTop(pageRef.current);
    const row = initialFocus.map((id) => document.getElementById(id)).find((element) => element);
    (row ?? titleRef.current)?.focus();
  }, [initialFocus]);

  async function retry() {
    // The retry button goes away once it works, so hand its focus to the page.
    if (await onRetry()) titleRef.current?.focus();
  }

  return (
    <div ref={pageRef} className="mx-auto w-full max-w-[880px] px-8 pb-16 pt-6 text-foreground">
      <h1
        ref={titleRef}
        tabIndex={-1}
        className="text-[28px] font-semibold leading-9 tracking-[-0.025em] outline-none"
      >
        Providers
      </h1>
      <p className="mt-1 flex items-center gap-1.5 text-xs leading-5 text-muted-foreground">
        <LockKeyhole className="size-3.5" aria-hidden="true" />
        API keys are encrypted on this computer and sent only to their provider.
      </p>

      <div className="mt-6">
        <CapabilityTabs
          selected={capability}
          counts={data && {
            language: countConnected(data.profiles, 'language'),
            transcription: countConnected(data.profiles, 'transcription'),
          }}
          onSelect={onCapabilityChange}
        />
      </div>

      <div id={capabilityPanelId} role="tabpanel" aria-labelledby={capabilityTabId(capability)}>
        {failed && <LoadFailure hasData={data !== null} onRetry={retry} />}
        {notice && <Notice tone={notice.tone} className="mt-6">{notice.message}</Notice>}
        {data
          ? <ProviderLists capability={capability} onOpen={onOpen} {...data} />
          : !failed && <OverviewSkeleton />}
      </div>
    </div>
  );
}

function countConnected(profiles: ProviderProfile[], capability: ProviderCapability): number {
  return profiles.filter((profile) => profile.capability === capability).length;
}

function LoadFailure({ hasData, onRetry }: { hasData: boolean; onRetry: () => Promise<void> }) {
  const [retrying, setRetrying] = useState(false);
  return (
    <Notice tone="error" className="mt-6 [&>svg]:mt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>
          {hasData
            ? 'Provider settings could not be refreshed. This list may be out of date.'
            : 'Provider settings could not be loaded.'}
        </span>
        <ActionButton
          variant="outline"
          size="sm"
          pending={retrying}
          pendingLabel="Retrying…"
          onClick={() => {
            setRetrying(true);
            void onRetry().finally(() => setRetrying(false));
          }}
        >
          Retry
        </ActionButton>
      </div>
    </Notice>
  );
}

interface ProviderListsProps {
  capability: ProviderCapability;
  catalog: ProviderCatalogItem[];
  profiles: ProviderProfile[];
  onOpen: OpenProvider;
}

function ProviderLists({ capability, catalog, profiles, onOpen }: ProviderListsProps) {
  const connected = profiles.flatMap((profile) => {
    const provider = catalog.find((item) => item.id === profile.preset);
    return provider && profile.capability === capability ? [{ provider, profile }] : [];
  });
  const supported = catalog.filter((item) => item.capabilities.includes(capability));
  const available = supported.filter((item) => (
    item.id !== 'custom' && !connected.some(({ provider }) => provider.id === item.id)
  ));
  const custom = supported.find((item) => item.id === 'custom');

  return (
    <>
      <ListSection id="connected" title="Connected">
        {connected.length ? (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
            {connected.map(({ provider, profile }) => (
              <li key={profile.id}>
                <ConnectedRow
                  provider={provider}
                  profile={profile}
                  onOpen={() => onOpen(provider, profile)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] leading-5 text-muted-foreground">
            {capability === 'language'
              ? 'No language provider yet. Connect one below.'
              : 'No transcription provider yet. Connect one below.'}
          </p>
        )}
      </ListSection>

      <ListSection id="available" title="Available">
        <ul className="grid gap-2 min-[720px]:grid-cols-2">
          {available.map((provider) => (
            <li key={provider.id}>
              <AvailableRow provider={provider} onOpen={() => onOpen(provider)} />
            </li>
          ))}
          {custom && (
            <li className="min-[720px]:col-span-2">
              <AvailableRow provider={custom} onOpen={() => onOpen(custom)} />
            </li>
          )}
        </ul>
      </ListSection>
    </>
  );
}

function ListSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const titleId = `provider-${id}-title`;
  return (
    <section aria-labelledby={titleId} className="mt-7">
      <h2 id={titleId} className="mb-2.5 text-[15px] font-semibold leading-6">{title}</h2>
      {children}
    </section>
  );
}

interface ConnectedRowProps {
  provider: ProviderCatalogItem;
  profile: ProviderProfile;
  onOpen: () => void;
}

function ConnectedRow({ provider, profile, onOpen }: ConnectedRowProps) {
  const model = profile.models.find((item) => item.id === profile.selectedModel);
  return (
    <button
      id={rowId.connected(profile.id)}
      type="button"
      onClick={onOpen}
      className="group flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-secondary/60 focus-visible:-outline-offset-2"
    >
      <ProviderLogo preset={provider.id} />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-sm font-semibold leading-5">{profile.name}</span>
          {profile.name !== provider.name && (
            <span className="shrink-0 text-xs max-[719px]:hidden text-muted-foreground">{provider.name}</span>
          )}
        </span>
        <span className="block truncate text-xs leading-5 text-muted-foreground">
          {model?.name ?? profile.selectedModel ?? 'Choose a model'}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1 min-[720px]:flex-row min-[720px]:items-center min-[720px]:gap-3">
        {profile.isDefault && <Badge>Default</Badge>}
        <ConnectionStatus verified={profile.verifiedAt !== null} />
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
      />
    </button>
  );
}

function ConnectionStatus({ verified }: { verified: boolean }) {
  const Icon = verified ? CircleCheck : CircleAlert;
  return (
    <span
      className={cn(
        'flex shrink-0 items-center gap-1.5 text-xs font-medium',
        verified ? 'text-success' : 'text-foreground',
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      <span className="max-[719px]:sr-only">{verified ? 'Verified' : 'Needs verification'}</span>
    </span>
  );
}

interface AvailableRowProps {
  provider: ProviderCatalogItem;
  onOpen: () => void;
}

function AvailableRow({ provider, onOpen }: AvailableRowProps) {
  const custom = provider.id === 'custom';
  return (
    <button
      id={rowId.available(provider.id)}
      type="button"
      onClick={onOpen}
      className={cn(
        'group flex min-h-14 w-full items-center gap-3 rounded-lg border px-3.5 py-2 text-left transition-colors hover:border-foreground/35',
        custom ? 'border-dashed border-foreground/20' : 'border-border bg-card',
      )}
    >
      <ProviderLogo preset={provider.id} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium leading-5">{provider.name}</span>
        {custom && (
          <span className="block truncate text-xs leading-5 text-muted-foreground">
            Any OpenAI-compatible API
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground">
        {custom && <Plus className="size-3.5" aria-hidden="true" />}
        {custom ? 'Add endpoint' : 'Connect'}
      </span>
    </button>
  );
}

/** Matches the final layout: one connected row and the available grid. */
function OverviewSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading providers</span>
      <div aria-hidden="true" className="animate-pulse">
        <SkeletonHeading />
        <div className="rounded-lg border border-border bg-card">
          <SkeletonRow className="h-[60px] px-4" />
        </div>
        <SkeletonHeading />
        <div className="grid gap-2 min-[720px]:grid-cols-2">
          {Array.from({ length: 12 }, (_, index) => (
            <SkeletonRow key={index} className="h-14 rounded-lg border border-border bg-card px-3.5" />
          ))}
        </div>
      </div>
    </div>
  );
}

function SkeletonHeading() {
  return <div className="mb-3.5 mt-8 h-4 w-24 rounded-sm bg-secondary" />;
}

function SkeletonRow({ className }: { className: string }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className="size-9 rounded-md bg-secondary" />
      <div className="h-3 w-32 rounded-sm bg-secondary" />
    </div>
  );
}
