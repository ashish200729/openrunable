import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type {
  ProviderCapability,
  ProviderCatalogItem,
  ProviderProfile,
} from '@openrunable/contracts/providers';
import { Badge } from '@openrunable/ui/badge';
import { readAudioFile } from './audio-file';
import { ConnectionCard, focusFirstField } from './ConnectionCard';
import { draftFor, inspectDraft, saveInput, type ConnectionDraft } from './connection-draft';
import { messageOf } from './errors';
import { ManageCard } from './ManageCard';
import { focusModelSearch, ModelCard, modelCardId } from './ModelCard';
import { ProviderLogo } from './ProviderLogo';
import { reveal, scrollToTop } from './scroll';
import type { ActionResult } from './SettingsCard';
import { TestCard, testCardId } from './TestCard';

type Action = 'save' | 'refresh' | 'select' | 'default' | 'test' | 'remove';

/** The outcome of an action, for whoever shows this connection once its page is gone. */
export interface Settled {
  name: string;
  result: ActionResult | null;
  /** The user would not otherwise learn of it: a failure, or a test they asked for. */
  needsAttention: boolean;
}

type CardName = 'connection' | 'model' | 'test' | 'manage';

/** Where each action reports, which earlier results it makes out of date, and how its failure reads. */
const actions: Record<Action, { card: CardName; clears: CardName[]; failure: string }> = {
  save: {
    card: 'connection',
    clears: ['connection', 'model', 'test', 'manage'],
    failure: 'Not saved.',
  },
  refresh: { card: 'model', clears: ['connection', 'model'], failure: 'Models not refreshed.' },
  select: {
    card: 'model',
    clears: ['connection', 'model', 'test', 'manage'],
    failure: 'Model not saved.',
  },
  default: { card: 'manage', clears: ['manage'], failure: 'Default not changed.' },
  test: { card: 'test', clears: ['connection', 'model', 'test'], failure: 'Test failed.' },
  remove: { card: 'manage', clears: ['manage'], failure: 'Not removed.' },
};

function modelCount(count: number): string {
  return `${count} ${count === 1 ? 'model' : 'models'}`;
}

interface ProviderDetailProps {
  /** False while the page only stays mounted for an action to settle. */
  shown: boolean;
  capability: ProviderCapability;
  provider: ProviderCatalogItem;
  /** Absent until a new connection has been saved. */
  profile?: ProviderProfile;
  /** Resolves to null when the saved connections could not be read again. */
  reload: () => Promise<ProviderProfile[] | null>;
  onBack: () => void;
  onStarted: () => void;
  onSettled: (settled: Settled) => void;
  onStored: (profile: ProviderProfile) => void;
  onRemoved: (profile: ProviderProfile) => void;
}

/**
 * One visit to one connection. The screen mounts a new instance per visit, so drafts, searches, files, and late
 * results cannot reach another connection.
 */
export function ProviderDetail({
  shown,
  capability,
  provider,
  profile,
  reload,
  onBack,
  onStarted,
  onSettled,
  onStored,
  onRemoved,
}: ProviderDetailProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const runningRef = useRef(false);
  const lastCard = useRef<CardName | null>(null);
  const [draft, setDraft] = useState<ConnectionDraft>(() => draftFor(provider, profile));
  const [action, setAction] = useState<Action | null>(null);
  const [selecting, setSelecting] = useState<string | null>(null);
  const [results, setResults] = useState<Partial<Record<CardName, ActionResult>>>({});
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
  const [startsNew] = useState(!profile);
  /** The card to move to after setup progresses: connect, choose a model, then test it. */
  const [nextStep, setNextStep] = useState<'model' | 'test' | null>(null);

  const busy = action !== null;
  const draftState = inspectDraft(draft, provider, profile);

  useEffect(() => {
    if (!shown) return;
    scrollToTop(pageRef.current);
    titleRef.current?.focus();
    // A new connection starts in its first field instead.
    if (startsNew) focusFirstField(pageRef.current);
  }, [shown, startsNew]);

  useEffect(() => {
    if (nextStep === 'model') focusModelSearch(pageRef.current);
    if (nextStep) reveal(pageRef.current, nextStep === 'model' ? modelCardId : testCardId);
  }, [nextStep]);

  useEffect(() => {
    if (action !== null || !lastCard.current) return;
    const card = lastCard.current;
    lastCard.current = null;
    // The control that was used can disappear or turn off when it succeeds. Keep the keyboard in its card.
    const focused = document.activeElement;
    if (focused && focused !== document.body && !focused.matches(':disabled')) return;
    pageRef.current?.querySelector<HTMLElement>(`#provider-${card}-title`)?.focus({ preventScroll: true });
  }, [action]);

  /** Runs one action at a time and reports its outcome in the card that started it. */
  async function run(next: Action, work: () => Promise<ActionResult | null>): Promise<boolean> {
    if (runningRef.current) return false;
    runningRef.current = true;
    const { card, clears, failure } = actions[next];
    const report = (cleared: CardName[], result: ActionResult | null) => {
      setResults((current) => ({
        ...current,
        ...Object.fromEntries(cleared.map((name) => [name, undefined])),
        ...(result ? { [card]: result } : {}),
      }));
    };
    const settled: Settled = {
      name: profile?.name ?? (draft.name.trim() || provider.name),
      result: null,
      needsAttention: next === 'test',
    };
    lastCard.current = card;
    setAction(next);
    report(clears, null);
    onStarted();
    try {
      settled.result = await work();
      return true;
    } catch (error) {
      settled.result = { tone: 'error', message: `${failure} ${messageOf(error)}` };
      settled.needsAttention = true;
      // A rejected key marks the connection unverified.
      if (next === 'refresh' || next === 'test') await reload();
      return false;
    } finally {
      report([], settled.result);
      runningRef.current = false;
      setAction(null);
      onSettled(settled);
    }
  }

  function save() {
    void run('save', async () => {
      const saved = await window.openrunable.saveProviderProfile(
        saveInput(draft, provider, capability, profile),
      );
      onStored(saved);
      setDraft(draftFor(provider, saved));
      if (!profile) setNextStep('model');
      const profiles = await reload();
      if (!profiles) return notRefreshed('Connection saved');
      const found = `${modelCount(saved.models.length)} available.`;
      return {
        tone: 'success',
        message: saved.selectedModel
          ? `Connection saved. ${found}`
          : `Connection saved. ${found} Choose one below.${lostDefault(profile, saved, profiles)}`,
      };
    });
  }

  function refreshModels(target: ProviderProfile) {
    void run('refresh', async () => {
      const models = await window.openrunable.refreshProviderModels(target.id);
      if (!(await reload())) return notRefreshed('Models refreshed');
      return { tone: 'success', message: `Refreshed. ${modelCount(models.length)} available.` };
    });
  }

  async function selectModel(target: ProviderProfile, modelId: string): Promise<boolean> {
    if (modelId === target.selectedModel) return true;
    setSelecting(modelId);
    const selected = await run('select', async () => {
      const saved = await window.openrunable.selectProviderModel(target.id, modelId);
      onStored(saved);
      await reload();
      if (!target.selectedModel) setNextStep('test');
      return {
        tone: 'success',
        message: capability === 'language'
          ? 'Model saved. Send a test to check that it responds.'
          : 'Model saved. Transcribe a short file to check that it responds.',
      };
    });
    setSelecting(null);
    return selected;
  }

  function setDefault(target: ProviderProfile) {
    void run('default', async () => {
      await window.openrunable.setDefaultProviderProfile(target.id);
      if (!(await reload())) return notRefreshed('Default changed');
      return { tone: 'success', message: `${target.name} is now the default.` };
    });
  }

  function test(target: ProviderProfile, audio: File | null) {
    void run('test', async () => {
      const result = audio
        ? await window.openrunable.testTranscriptionProvider(target.id, {
            name: audio.name,
            mimeType: audio.type,
            bytes: await readAudioFile(audio),
          })
        : await window.openrunable.testLanguageProvider(target.id);
      return { tone: 'success', message: `${result.message}.`, output: result.output };
    });
  }

  async function remove(target: ProviderProfile) {
    const removed = await run('remove', async () => {
      await window.openrunable.deleteProviderProfile(target.id);
      return null;
    });
    setConfirmingRemoval(false);
    if (removed) onRemoved(target);
  }

  return (
    <div ref={pageRef} className="mx-auto w-full max-w-[720px] px-8 pb-16 pt-6 text-foreground">
      <button
        type="button"
        onClick={onBack}
        className="-ml-1 inline-flex h-8 items-center gap-1.5 rounded-sm px-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All providers
      </button>

      <header className="mt-4 flex items-center gap-3.5">
        <ProviderLogo preset={provider.id} size="large" />
        <div className="min-w-0 flex-1">
          <h1
            ref={titleRef}
            tabIndex={-1}
            className="truncate text-2xl font-semibold leading-8 tracking-[-0.02em] outline-none"
          >
            {profile?.name ?? provider.name}
          </h1>
          <p className="truncate text-[13px] leading-5 text-muted-foreground">
            {profile && profile.name !== provider.name && `${provider.name} · `}
            {capability === 'language' ? 'Language models' : 'Transcription models'}
          </p>
        </div>
        <StatusBadge profile={profile} />
      </header>

      <div className="mt-6 space-y-4">
        <ConnectionCard
          provider={provider}
          profile={profile}
          draft={draft}
          draftState={draftState}
          busy={busy}
          saving={action === 'save'}
          result={results.connection}
          onDraftChange={setDraft}
          onSave={save}
        />
        <ModelCard
          profile={profile}
          busy={busy}
          refreshing={action === 'refresh'}
          selecting={selecting}
          result={results.model}
          onRefresh={() => { if (profile) refreshModels(profile); }}
          onSelect={async (modelId) => (profile ? selectModel(profile, modelId) : false)}
        />
        <TestCard
          capability={capability}
          profile={profile}
          accessChanged={draftState.accessChanged}
          busy={busy}
          testing={action === 'test'}
          result={results.test}
          onTest={(audio) => { if (profile) test(profile, audio); }}
          onAudioChange={() => setResults((current) => ({ ...current, test: undefined }))}
        />
        {profile && (
          <ManageCard
            profile={profile}
            busy={busy}
            settingDefault={action === 'default'}
            removing={action === 'remove'}
            confirmingRemoval={confirmingRemoval}
            result={results.manage}
            onSetDefault={() => setDefault(profile)}
            onConfirmRemoval={setConfirmingRemoval}
            onRemove={() => { void remove(profile); }}
          />
        )}
      </div>
    </div>
  );
}

/** Clearing a default connection's model hands the default to another connection. */
function lostDefault(before: ProviderProfile | undefined, saved: ProviderProfile, profiles: ProviderProfile[]): string {
  if (!before?.isDefault || saved.isDefault) return '';
  const next = profiles.find((item) => item.capability === saved.capability && item.isDefault);
  return next ? ` ${next.name} is now the default.` : ' There is no default until you do.';
}

function notRefreshed(done: string): ActionResult {
  return {
    tone: 'info',
    message: `${done}, but this page could not refresh. Go back to Providers to see the latest state.`,
  };
}

function StatusBadge({ profile }: { profile?: ProviderProfile }) {
  if (!profile) return <Badge variant="outline">Not connected</Badge>;
  return profile.verifiedAt
    ? <Badge variant="success">Verified</Badge>
    : <Badge variant="outline">Needs verification</Badge>;
}
