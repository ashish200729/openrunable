import {
  memo,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
} from 'react';
import { LoaderCircle, RefreshCw, Search, X } from 'lucide-react';
import type { ProviderModel, ProviderProfile } from '@openrunable/contracts/providers';
import { Button } from '@openrunable/ui/button';
import { Input } from '@openrunable/ui/input';
import { cn } from '@openrunable/ui/lib/utils';
import { ActionButton, SettingsCard, type ActionResult } from './SettingsCard';

export const modelCardId = 'provider-model';
const modelSearchId = 'provider-model-search';

export function focusModelSearch(page: HTMLElement | null) {
  page?.querySelector<HTMLElement>(`#${modelSearchId}`)?.focus();
}

interface ModelCardProps {
  profile?: ProviderProfile;
  busy: boolean;
  refreshing: boolean;
  /** The model being saved, if any. */
  selecting: string | null;
  result?: ActionResult;
  onRefresh: () => void;
  onSelect: (modelId: string) => Promise<boolean>;
}

export function ModelCard({
  profile,
  busy,
  refreshing,
  selecting,
  result,
  onRefresh,
  onSelect,
}: ModelCardProps) {
  if (!profile?.verifiedAt) {
    return (
      <SettingsCard
        id={modelCardId}
        title="Model"
        description={
          profile
            ? 'Verify the connection to load its models.'
            : 'Models appear here after you connect.'
        }
        result={result}
      />
    );
  }
  return (
    <SettingsCard
      id={modelCardId}
      title="Model"
      description={
        profile.selectedModel
          ? <>Selected: <span className="break-all text-foreground">{selectedName(profile)}</span></>
          : 'Choose the model this connection uses.'
      }
      action={
        <ActionButton
          variant="outline"
          size="sm"
          disabled={busy && !refreshing}
          pending={refreshing}
          pendingLabel="Refreshing…"
          onClick={onRefresh}
        >
          <RefreshCw />
          Refresh
        </ActionButton>
      }
      result={result}
    >
      <ModelPicker
        models={profile.models}
        selected={profile.selectedModel}
        selecting={selecting}
        busy={busy}
        onSelect={onSelect}
      />
    </SettingsCard>
  );
}

function selectedName(profile: ProviderProfile): string | null {
  const model = profile.models.find((item) => item.id === profile.selectedModel);
  return model?.name ?? profile.selectedModel;
}

interface ModelOption extends ProviderModel {
  unlisted?: boolean;
}

/** The pinned model goes first, and the selected model is always present even if the provider does not list it. */
function modelOptions(models: ProviderModel[], selected: string | null, pinned: string | null): ModelOption[] {
  const listed: ModelOption[] = selected && !models.some((model) => model.id === selected)
    ? [{ id: selected, name: selected, unlisted: true }, ...models]
    : models;
  const first = listed.find((model) => model.id === pinned);
  return first ? [first, ...listed.filter((model) => model !== first)] : listed;
}

function matches(model: ProviderModel, query: string): boolean {
  return `${model.name} ${model.id}`.toLowerCase().includes(query.toLowerCase());
}

interface ModelPickerProps {
  models: ProviderModel[];
  selected: string | null;
  selecting: string | null;
  busy: boolean;
  onSelect: (modelId: string) => Promise<boolean>;
}

function ModelPicker({ models, selected, selecting, busy, onSelect }: ModelPickerProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  // The selected model is pinned when the list is (re)built, not on click, so a row never moves from under the pointer.
  const [pinned, setPinned] = useState(selected);
  const query = useDeferredValue(search.trim());

  const options = useMemo(() => modelOptions(models, selected, pinned), [models, selected, pinned]);
  const visible = useMemo(
    () => query ? options.filter((model) => matches(model, query)) : options,
    [options, query],
  );
  const customId = query && !options.some((model) => model.id === query) ? query : null;

  function changeSearch(value: string) {
    setSearch(value);
    setPinned(selected);
    if (listRef.current) listRef.current.scrollTop = 0;
  }

  async function chooseCustomId(modelId: string) {
    if (!(await onSelect(modelId))) return;
    setSearch('');
    setPinned(modelId);
    searchRef.current?.focus();
  }

  function enterList(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'Enter') return;
    // Saving moves focus here, so a second Enter on Connect must not go on to choose a model.
    if (event.key === 'Enter' && !query) return;
    if (event.key === 'Enter' && !visible.length && customId) {
      event.preventDefault();
      if (!busy) void chooseCustomId(customId);
      return;
    }
    const target = listRef.current?.querySelector<HTMLElement>('[tabindex="0"]');
    if (!target) return;
    event.preventDefault();
    target.focus();
  }

  return (
    <div className="mt-4 overflow-hidden rounded-md border border-border transition-colors has-[input:focus-visible]:border-foreground">
      <div className="relative border-b border-border">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground"
        />
        <Input
          ref={searchRef}
          id={modelSearchId}
          type="search"
          aria-label="Search models or enter a model ID"
          placeholder="Search models or enter a model ID"
          maxLength={200}
          autoComplete="off"
          spellCheck={false}
          className="rounded-none border-0 px-9 focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
          value={search}
          onChange={(event) => changeSearch(event.target.value)}
          onKeyDown={enterList}
        />
        {search && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-1.5 top-1.5 size-7 text-muted-foreground"
            aria-label="Clear search"
            onClick={() => {
              changeSearch('');
              searchRef.current?.focus();
            }}
          >
            <X />
          </Button>
        )}
      </div>
      {visible.length > 0 && (
        <ModelList
          ref={listRef}
          options={visible}
          selected={selected}
          selecting={selecting}
          busy={busy}
          onSelect={onSelect}
        />
      )}
      {customId && (
        <div className={cn('p-1', visible.length > 0 && 'border-t border-border')}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 w-full justify-start gap-3 font-medium"
            disabled={busy && selecting !== customId}
            onClick={() => { void chooseCustomId(customId); }}
          >
            {selecting === customId
              ? <LoaderCircle className="animate-spin" aria-hidden="true" />
              : <span aria-hidden="true" className="size-4" />}
            <span className="truncate">Use “{customId}” as the model ID</span>
          </Button>
        </div>
      )}
      <p aria-live="polite" className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
        {countLabel(visible.length, options.length, query)}
      </p>
    </div>
  );
}

function countLabel(visible: number, total: number, query: string): string {
  if (total === 0) return 'No models loaded yet. Refresh the list, or type a model ID.';
  const models = `${total} ${total === 1 ? 'model' : 'models'}`;
  if (!query) return models;
  return visible === 0 ? `No match in ${models}` : `${visible} of ${models}`;
}

interface ModelListProps {
  ref: Ref<HTMLDivElement>;
  options: ModelOption[];
  selected: string | null;
  selecting: string | null;
  busy: boolean;
  onSelect: (modelId: string) => Promise<boolean>;
}

/**
 * A radio group whose arrow keys only move focus. Choosing a model saves it, so that takes Enter, Space, or a click.
 * Events are handled on the group so that rows stay cheap to render when a catalog holds hundreds of models.
 */
function ModelList({ ref, options, selected, selecting, busy, onSelect }: ModelListProps) {
  const [focused, setFocused] = useState<string | null>(null);
  const tabStop = [focused, selected].find((id) => options.some((model) => model.id === id))
    ?? options[0]?.id;

  function rowId(target: EventTarget): string | undefined {
    return (target as Element).closest<HTMLElement>('[role="radio"]')?.dataset.model;
  }

  function choose(event: MouseEvent) {
    const id = rowId(event.target);
    if (id && !busy) void onSelect(id);
  }

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const rows = event.currentTarget.children;
    const current = Array.prototype.indexOf.call(rows, document.activeElement);
    const next = {
      ArrowDown: Math.min(current + 1, rows.length - 1),
      ArrowRight: Math.min(current + 1, rows.length - 1),
      ArrowUp: Math.max(current - 1, 0),
      ArrowLeft: Math.max(current - 1, 0),
      Home: 0,
      End: rows.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    (rows[next] as HTMLElement).focus();
  }

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label="Models"
      aria-busy={selecting !== null}
      className="scrollbar-quiet max-h-[296px] overflow-y-auto overscroll-contain p-1"
      onClick={choose}
      onFocus={(event) => setFocused(rowId(event.target) ?? null)}
      onKeyDown={moveFocus}
    >
      {options.map((model) => (
        <ModelRow
          key={model.id}
          id={model.id}
          name={model.name}
          unlisted={model.unlisted ?? false}
          checked={model.id === selected}
          pending={model.id === selecting}
          tabStop={model.id === tabStop}
          unavailable={busy && model.id !== selecting}
        />
      ))}
    </div>
  );
}

interface ModelRowProps {
  id: string;
  name: string;
  unlisted: boolean;
  checked: boolean;
  pending: boolean;
  tabStop: boolean;
  unavailable: boolean;
}

const ModelRow = memo(function ModelRow({
  id,
  name,
  unlisted,
  checked,
  pending,
  tabStop,
  unavailable,
}: ModelRowProps) {
  const detail = unlisted ? 'Not in the provider’s list' : name !== id ? id : null;
  return (
    <button
      type="button"
      role="radio"
      data-model={id}
      aria-checked={checked}
      aria-disabled={unavailable || undefined}
      tabIndex={tabStop ? 0 : -1}
      className={cn(
        'flex h-9 w-full items-center gap-3 rounded-sm px-3 text-left text-sm',
        'hover:bg-secondary focus-visible:-outline-offset-2',
        'aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent',
        // Rows outside the scroll area skip layout and paint, which keeps long catalogs quick.
        '[contain-intrinsic-size:auto_36px] [content-visibility:auto]',
        checked && 'bg-secondary',
      )}
    >
      {pending
        ? <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" />
        : <RadioMark checked={checked} />}
      <span className={cn('min-w-0 truncate', checked && 'font-medium')}>{name}</span>
      {detail && (
        <span className="ml-auto min-w-0 max-w-[50%] truncate text-xs text-muted-foreground">
          {detail}
        </span>
      )}
    </button>
  );
});

function RadioMark({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-4 shrink-0 items-center justify-center rounded-full border',
        checked ? 'border-primary bg-primary' : 'border-muted-foreground',
      )}
    >
      {checked && <span className="size-1.5 rounded-full bg-primary-foreground" />}
    </span>
  );
}
