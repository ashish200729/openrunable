import { useEffect, useState } from 'react';
import { ArrowRight, LockKeyhole, SlidersHorizontal } from 'lucide-react';
import type { ProviderCapability, ProviderCatalogItem, ProviderProfile } from '@openrunable/contracts/providers';
import { ProviderLogo } from './ProviderLogo';
import { ProviderDetail } from './ProviderDetail';

type Page = { capability: ProviderCapability; provider: ProviderCatalogItem } | null;

function providerStatus(item: ProviderCatalogItem, capability: ProviderCapability, profiles: ProviderProfile[]): string {
  const matching = profiles.filter((profile) => profile.preset === item.id && profile.capability === capability);
  if (!matching.length) return item.id === 'custom' ? 'Add an endpoint' : 'Set up';
  const verified = matching.filter((profile) => profile.verifiedAt !== null);
  if (!verified.length) return 'Needs verification';
  if (matching.length > 1) return `${verified.length} verified`;
  return verified[0]?.selectedModel ? 'Model selected' : 'Choose a model';
}

function ProviderGroup({ title, description, capability, catalog, profiles, open }: {
  title: string;
  description: string;
  capability: ProviderCapability;
  catalog: ProviderCatalogItem[];
  profiles: ProviderProfile[];
  open: (provider: ProviderCatalogItem, capability: ProviderCapability) => void;
}) {
  return <section className="mt-10" aria-labelledby={`${capability}-providers-title`}>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 id={`${capability}-providers-title`} className="text-lg font-semibold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>
      <span className="text-xs text-muted-foreground">{profiles.filter((profile) => profile.capability === capability && profile.verifiedAt !== null).length} configured</span>
    </div>
    <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
      {catalog.filter((item) => item.capabilities.includes(capability)).map((item) => {
        const configured = profiles.some((profile) => profile.preset === item.id && profile.capability === capability && profile.verifiedAt !== null);
        return <button key={item.id} type="button" onClick={() => open(item, capability)} className="group flex min-h-[108px] flex-col justify-between rounded-xl border border-border bg-white p-3.5 text-left transition-colors hover:border-[#bbb8b1] hover:bg-[#fcfbf9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <span className="flex w-full items-start justify-between gap-3"><ProviderLogo preset={item.id} name={item.name} /><ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" /></span>
          <span className="mt-4 flex w-full items-end justify-between gap-2"><span className="truncate text-sm font-semibold">{item.name}</span><span className={`shrink-0 text-[11px] ${configured ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>{providerStatus(item, capability, profiles)}</span></span>
        </button>;
      })}
    </div>
  </section>;
}

export function ProviderScreen() {
  const [catalog, setCatalog] = useState<ProviderCatalogItem[]>([]);
  const [profiles, setProfiles] = useState<ProviderProfile[]>([]);
  const [page, setPage] = useState<Page>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function reload(): Promise<void> {
    const [nextCatalog, nextProfiles] = await Promise.all([
      window.openrunable.listProviderCatalog(),
      window.openrunable.listProviderProfiles(),
    ]);
    setCatalog(nextCatalog);
    setProfiles(nextProfiles);
  }

  useEffect(() => {
    void reload().catch(() => setError('Provider settings could not be loaded. Reopen this page to try again.')).finally(() => setLoading(false));
  }, []);

  if (page) return <ProviderDetail key={`${page.capability}:${page.provider.id}`} capability={page.capability} provider={page.provider} profiles={profiles} onBack={() => setPage(null)} onChanged={reload} />;

  return <div className="mx-auto w-full max-w-[1220px] px-8 pb-16 pt-12 text-foreground xl:px-12">
    <div className="flex flex-wrap items-start justify-between gap-6">
      <div><h1 className="text-3xl font-semibold tracking-[-0.025em]">Providers</h1><p className="mt-2 max-w-[650px] text-sm leading-6 text-muted-foreground">Choose where your language and transcription models come from. Connections are configured here, separately from Chat, Flow, and Notetaker.</p></div>
      <div className="flex items-center gap-2 rounded-full border border-border bg-secondary/70 px-3 py-2 text-xs font-medium text-muted-foreground"><LockKeyhole className="size-3.5" /> Keys are encrypted on this computer</div>
    </div>
    {error && <p role="alert" className="mt-6 rounded-lg border border-border bg-secondary p-4 text-sm">{error}</p>}
    {loading ? <p className="mt-10 text-sm text-muted-foreground">Loading providers…</p> : <>
      <ProviderGroup title="Language models" description="Text models for the workspace you build next." capability="language" catalog={catalog} profiles={profiles} open={(provider, capability) => setPage({ provider, capability })} />
      <ProviderGroup title="Transcription" description="Speech-to-text endpoints for future voice workflows." capability="transcription" catalog={catalog} profiles={profiles} open={(provider, capability) => setPage({ provider, capability })} />
      <div className="mt-10 flex items-start gap-3 rounded-xl border border-border bg-secondary/55 px-4 py-4"><SlidersHorizontal className="mt-0.5 size-4 shrink-0" /><p className="text-xs leading-5 text-muted-foreground">Custom endpoints use the OpenAI-compatible API format. Provider tests make direct requests from this computer; no product feature uses a connection yet.</p></div>
    </>}
  </div>;
}
