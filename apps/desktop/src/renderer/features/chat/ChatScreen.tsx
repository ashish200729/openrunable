import { ChevronRight, FileText, History, Plus, Sparkles, Wrench } from 'lucide-react';
import { Button } from '@openrunable/ui/button';
import { modelName, type DefaultModel } from '../../app/DefaultModel';

const planned = [
  { label: 'Saved conversations', icon: History },
  { label: 'Files and notes as context', icon: FileText },
  { label: 'Tools you approve', icon: Wrench },
];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function ModelChip({ model, onOpenProviders }: { model: DefaultModel; onOpenProviders: () => void }) {
  if (model === 'loading') return <span className="h-8 w-40 animate-pulse rounded-md bg-muted" />;
  if (model === null || model === 'error') {
    return (
      <Button type="button" size="sm" onClick={onOpenProviders}>
        {model === null ? <><Plus /> Connect a model</> : 'Open Providers'}
      </Button>
    );
  }
  return (
    <Button type="button" variant="outline" size="sm" className="min-w-0 max-w-full shrink" title="Change the default language model" onClick={onOpenProviders}>
      <Sparkles strokeWidth={1.8} />
      <span className="truncate">{modelName(model)}</span>
      <span className="max-w-40 truncate font-medium text-muted-foreground">{model.name}</span>
      <ChevronRight className="text-muted-foreground" />
    </Button>
  );
}

export function ChatScreen({ model, onOpenProviders }: { model: DefaultModel; onOpenProviders: () => void }) {
  let status = 'Default language model';
  if (model === null) status = 'No language model connected';
  if (model === 'error') status = 'Your saved connections could not be loaded';

  return (
    <section aria-labelledby="chat-title" className="mx-auto flex min-h-full w-full max-w-[784px] flex-col justify-center px-8 pb-[12vh] pt-4">
      <h1 id="chat-title" className="text-center font-display text-[40px] leading-[48px] tracking-[-0.02em]">{greeting()}</h1>
      <div className="mt-8 rounded-[20px] border border-border bg-secondary p-1.5">
        <div className="px-4 pb-7 pt-4">
          <p className="text-[15px] font-semibold leading-6">Chat is not available yet</p>
          <p className="mt-1 max-w-[540px] text-sm leading-6 text-muted-foreground">
            Conversations will run on a model you choose, connected directly from this computer. You can pick that model now.
          </p>
        </div>
        <div className="flex min-h-[52px] items-center justify-between gap-4 rounded-[14px] bg-card py-2 pl-4 pr-2.5">
          <span className="shrink-0 text-[13px] text-muted-foreground">{status}</span>
          <ModelChip model={model} onOpenProviders={onOpenProviders} />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] leading-5 text-muted-foreground">
        <span>Planned</span>
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {planned.map(({ label, icon: Icon }) => (
            <li key={label} className="flex items-center gap-2"><Icon className="size-3.5" strokeWidth={1.8} aria-hidden="true" />{label}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
