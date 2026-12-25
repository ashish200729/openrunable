import { AudioLines, Braces, ChevronRight, Cloud, HardDrive, Layers, type LucideIcon, MessageCircle, NotebookText, Plug, Server } from 'lucide-react';
import { Badge } from '@openrunable/ui/badge';
import { Brand } from '@openrunable/ui/brand';
import { cn } from '@openrunable/ui/lib/utils';

const navigation = [
  { icon: MessageCircle, label: 'Chat' },
  { icon: AudioLines, label: 'Flow' },
  { icon: NotebookText, label: 'Notetaker' }
];

const connected = [
  { icon: Cloud, name: 'Example AI', detail: 'example-large', isDefault: true },
  { icon: HardDrive, name: 'Local server', detail: 'example-small', isDefault: false }
];

const available = [
  { icon: Layers, name: 'Sample provider' },
  { icon: Server, name: 'Another provider' },
  { icon: Braces, name: 'Custom endpoint' }
];

function NavItem({ icon: Icon, label, active = false }: { icon: LucideIcon; label: string; active?: boolean }) {
  return (
    <div className={cn('flex h-9 items-center justify-center gap-2.5 rounded-md text-[13px] font-medium text-muted-foreground lg:justify-start lg:px-3', active && 'bg-border/70 font-semibold text-foreground')}>
      <Icon className="size-4 shrink-0" />
      <span className="hidden lg:inline">{label}</span>
    </div>
  );
}

function RowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary">
      <Icon className="size-4" />
    </span>
  );
}

export function WorkspacePreview({ className }: { className?: string }) {
  return (
    <figure className={className}>
      <div
        role="img"
        aria-label="Illustration of the OpenRunable desktop app. A sidebar lists Chat, Flow, Notetaker, and Providers. The Providers screen shows two connected language providers, one marked as default, above a list of providers to set up."
        className="flex overflow-hidden rounded-2xl border border-border bg-background shadow-[0_24px_48px_-32px_rgb(17_17_17/0.22)]"
      >
        <div className="hidden w-14 shrink-0 flex-col border-r border-border bg-sidebar px-2 pb-3 min-[360px]:flex sm:w-[72px] sm:px-3 lg:w-60">
          <div className="flex h-12 items-center justify-center gap-1.5 lg:justify-start lg:px-2">
            {[0, 1, 2].map((dot) => (
              <span key={dot} className="size-2 rounded-full bg-foreground/12 lg:size-2.5" />
            ))}
          </div>
          <div className="mb-5 mt-1 flex justify-center lg:justify-start lg:px-2">
            <Brand compact className="lg:hidden [&_svg]:size-7" />
            <Brand className="hidden lg:inline-flex [&_svg]:size-7" />
          </div>
          <div className="space-y-1">
            {navigation.map((item) => (
              <NavItem key={item.label} {...item} />
            ))}
          </div>
          <div className="mt-auto space-y-2">
            <NavItem icon={Plug} label="Providers" active />
            <p className="hidden px-3 text-xs text-muted-foreground lg:block">Version 0.1.0</p>
          </div>
        </div>

        <div className="min-w-0 flex-1 px-4 pb-6 pt-6 sm:px-8 sm:pb-10 sm:pt-12">
          <p className="text-[22px]/7 font-semibold tracking-[-0.02em] sm:text-[28px]/9">Providers</p>
          <p className="mt-1.5 text-[13px]/5 text-muted-foreground sm:text-sm/[22px]">Choose where your models come from.</p>

          <div className="mt-5 inline-flex rounded-md bg-secondary p-1 text-xs font-medium sm:text-[13px]">
            <span className="rounded-sm border border-border bg-card px-3 py-1.5 font-semibold">Language</span>
            <span className="px-3 py-1.5 text-muted-foreground">Transcription</span>
          </div>

          <p className="mt-6 text-[13px] font-semibold sm:mt-7 sm:text-[15px]">Connected</p>
          <div className="mt-2.5 divide-y divide-border rounded-lg border border-border bg-card">
            {connected.map(({ icon, name, detail, isDefault }) => (
              <div key={name} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                <RowIcon icon={icon} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold sm:text-sm">{name}</p>
                  <p className="truncate text-xs/5 text-muted-foreground">{detail}</p>
                </div>
                {isDefault && <Badge>Default</Badge>}
                <ChevronRight className="hidden size-4 text-muted-foreground sm:block" />
              </div>
            ))}
          </div>

          <p className="mt-6 text-[13px] font-semibold sm:mt-7 sm:text-[15px]">Available</p>
          <div className="mt-2.5 divide-y divide-border rounded-lg border border-border bg-card">
            {available.map(({ icon, name }) => (
              <div key={name} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                <RowIcon icon={icon} />
                <p className="min-w-0 flex-1 truncate text-[13px] font-semibold sm:text-sm">{name}</p>
                <span className="text-xs text-muted-foreground">Connect</span>
                <ChevronRight className="hidden size-4 text-muted-foreground sm:block" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-balance text-center text-sm text-muted-foreground">An illustration of the Providers screen, with example data.</figcaption>
    </figure>
  );
}
