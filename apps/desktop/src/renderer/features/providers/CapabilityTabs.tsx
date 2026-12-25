import { useRef, type KeyboardEvent } from 'react';
import type { ProviderCapability } from '@openrunable/contracts/providers';
import { cn } from '@openrunable/ui/lib/utils';

const tabs: { id: ProviderCapability; label: string }[] = [
  { id: 'language', label: 'Language' },
  { id: 'transcription', label: 'Transcription' },
];

export const capabilityPanelId = 'provider-capability-panel';

export function capabilityTabId(capability: ProviderCapability): string {
  return `provider-tab-${capability}`;
}

interface CapabilityTabsProps {
  selected: ProviderCapability;
  /** Connected providers per capability, or null while they are unknown. */
  counts: Record<ProviderCapability, number> | null;
  onSelect: (capability: ProviderCapability) => void;
}

export function CapabilityTabs({ selected, counts, onSelect }: CapabilityTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);

  function moveSelection(event: KeyboardEvent) {
    const current = tabs.findIndex((tab) => tab.id === selected);
    const next = {
      ArrowRight: (current + 1) % tabs.length,
      ArrowLeft: (current - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    const tab = next === undefined ? undefined : tabs[next];
    if (!tab) return;
    event.preventDefault();
    onSelect(tab.id);
    listRef.current?.querySelector<HTMLElement>(`#${capabilityTabId(tab.id)}`)?.focus();
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label="Model type"
      className="inline-flex max-w-full gap-1 rounded-md bg-secondary p-1"
      onKeyDown={moveSelection}
    >
      {tabs.map(({ id, label }) => {
        const active = id === selected;
        const count = counts?.[id] ?? 0;
        return (
          <button
            key={id}
            id={capabilityTabId(id)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={capabilityPanelId}
            tabIndex={active ? 0 : -1}
            className={cn(
              'flex h-8 items-center gap-2 rounded-sm px-3 text-[13px] font-medium transition-colors',
              active
                ? 'bg-card text-foreground ring-1 ring-border'
                : 'text-muted-foreground hover:text-foreground',
            )}
            onClick={() => onSelect(id)}
          >
            {label}
            {count > 0 && (
              <span className="text-xs tabular-nums text-muted-foreground">
                {count}
                <span className="sr-only"> connected</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
