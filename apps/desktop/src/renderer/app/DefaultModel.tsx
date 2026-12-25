import { AudioLines, ChevronRight } from 'lucide-react';
import type { ProviderCapability, ProviderProfile } from '@openrunable/contracts/providers';

/** `null` means the user has not chosen a default. The other states mean we cannot say yet. */
export type DefaultModel = ProviderProfile | null | 'loading' | 'error';

export function findDefaultModel(
  profiles: ProviderProfile[] | 'loading' | 'error',
  capability: ProviderCapability,
): DefaultModel {
  if (typeof profiles === 'string') return profiles;
  return profiles.find((profile) => profile.capability === capability && profile.isDefault && profile.selectedModel) ?? null;
}

export function modelName(profile: ProviderProfile): string {
  return profile.models.find((model) => model.id === profile.selectedModel)?.name || profile.selectedModel || profile.name;
}

export function TranscriptionModelRow({ model, onOpenProviders }: { model: DefaultModel; onOpenProviders: () => void }) {
  let detail = 'None connected yet';
  let action = 'Connect a model';
  if (model === 'error') {
    detail = 'Your saved connections could not be loaded';
    action = 'Open Providers';
  } else if (model && model !== 'loading') {
    detail = `${modelName(model)} from ${model.name}`;
    action = 'Change';
  }

  return (
    <button
      type="button"
      onClick={onOpenProviders}
      className="group flex w-full items-center gap-3.5 rounded-lg border border-border bg-card px-5 py-4 text-left transition-colors hover:border-foreground/20 active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <AudioLines className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-5">Default transcription model</span>
        {model === 'loading'
          ? <span className="mt-1.5 block h-3 w-40 animate-pulse rounded bg-muted" />
          : <span className="mt-0.5 block truncate text-xs leading-5 text-muted-foreground">{detail}</span>}
      </span>
      {model !== 'loading' && (
        <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold">
          {action}
          <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      )}
    </button>
  );
}
