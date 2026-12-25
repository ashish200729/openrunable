import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CircleCheck, Settings2 } from 'lucide-react';
import { flushSync } from 'react-dom';
import type { FlowSetupState } from '@openrunable/contracts/desktop';
import { Button } from '@openrunable/ui/button';
import { Notice } from '@openrunable/ui/notice';
import { TranscriptionModelRow, type DefaultModel } from '../../app/DefaultModel';
import { FlowSettings } from './FlowSettings';
import { PermissionRows, UnsupportedPlatform } from './permissions';
import { SetupDialog } from './SetupDialog';
import { isReady, requiredPermissions, useFlowSetup, type FlowSetup } from './useFlowSetup';

const planned = [
  { title: 'Press a shortcut', body: 'It will work from any app, without switching windows.' },
  { title: 'Speak naturally', body: 'The model you connect will turn speech into text.' },
  { title: 'Keep writing', body: 'The text will land where your cursor already is.' },
];

function PermissionsCard({ state, setup }: { state: FlowSetupState; setup: FlowSetup }) {
  if (state.platform === 'unsupported') return <UnsupportedPlatform />;
  const panes = requiredPermissions(state);
  const readyCount = panes.filter((pane) => isReady(state[pane])).length;
  if (readyCount === panes.length) {
    return (
      <p className="flex items-center gap-3.5 rounded-lg border border-border bg-card px-5 py-4 text-sm font-semibold leading-5">
        <CircleCheck className="size-[18px] shrink-0 text-success" strokeWidth={1.8} aria-hidden="true" />
        {panes.length > 1 ? 'Accessibility and microphone access are allowed' : 'Microphone access is allowed'}
      </p>
    );
  }
  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <h2 className="text-[15px] font-semibold leading-6">Permissions</h2>
        {panes.length > 1 && <span className="text-xs text-muted-foreground">{readyCount} of {panes.length} ready</span>}
      </div>
      <PermissionRows state={state} setup={setup} />
    </div>
  );
}

function PermissionsSkeleton() {
  return (
    <div role="status" aria-label="Loading Flow setup" className="animate-pulse rounded-lg border border-border bg-card">
      <div className="border-b border-border px-5 py-3.5"><div className="my-1.5 h-3 w-24 rounded bg-muted" /></div>
      {[0, 1].map((row) => (
        <div key={row} className="border-b border-border last:border-b-0 px-5 py-4">
          <div className="my-1 h-3 w-28 rounded bg-muted" />
          <div className="mb-1 mt-3 h-3 w-56 rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

export function FlowScreen({ model, onOpenProviders }: { model: DefaultModel; onOpenProviders: () => void }) {
  const setup = useFlowSetup();
  const [view, setView] = useState<'dashboard' | 'settings'>('dashboard');
  const title = useRef<HTMLHeadingElement>(null);
  const { state } = setup;

  // Granting a permission removes the button that asked for it, and closing setup can have nowhere to return to.
  const occupied = setup.requesting !== null || setup.dialogOpen;
  const wasOccupied = useRef(occupied);
  useEffect(() => {
    if (wasOccupied.current && !occupied && document.activeElement === document.body) title.current?.focus({ preventScroll: true });
    wasOccupied.current = occupied;
  }, [occupied]);

  function show(next: typeof view) {
    flushSync(() => setView(next));
    title.current?.focus({ preventScroll: true });
    const pane = title.current?.closest('main');
    if (pane) pane.scrollTop = 0;
  }

  const loadProblem = (
    <Notice tone="error">
      Flow setup could not be loaded.
      <Button type="button" variant="link" className="ml-2 h-auto p-0 text-destructive underline" onClick={setup.retry}>Try again</Button>
    </Notice>
  );

  return (
    <section aria-labelledby="flow-title" className={`mx-auto w-full px-8 pb-16 pt-6 ${view === 'settings' ? 'max-w-[720px]' : 'max-w-[880px]'}`}>
      {view === 'settings' && (
        <Button type="button" variant="ghost" size="sm" className="-ml-3 mb-3 text-[13px] text-muted-foreground hover:text-foreground" onClick={() => show('dashboard')}>
          <ArrowLeft /> Back to Flow
        </Button>
      )}
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 id="flow-title" ref={title} tabIndex={-1} className="text-[28px] font-semibold leading-9 tracking-[-0.025em] outline-none focus-visible:outline-none">
            {view === 'settings' ? 'Flow settings' : 'Flow'}
          </h1>
          {view === 'dashboard' && (
            <p className="mt-1.5 max-w-[560px] text-sm leading-6 text-muted-foreground">
              Speak, and have the words typed where you are working. Dictation is not available yet{state?.platform === 'unsupported' ? '.' : ', but you can get ready for it here.'}
            </p>
          )}
        </div>
        {view === 'dashboard' && state && (
          <Button type="button" variant="outline" size="sm" className="mt-0.5" onClick={() => show('settings')}><Settings2 /> Settings</Button>
        )}
      </div>
      {view === 'settings' && state ? <FlowSettings state={state} setup={setup} /> : (
        <>
          <div className="mt-8 space-y-3">
            {state ? <PermissionsCard state={state} setup={setup} /> : setup.loadFailed ? loadProblem : <PermissionsSkeleton />}
            <TranscriptionModelRow model={model} onOpenProviders={onOpenProviders} />
          </div>
          <h2 className="mt-10 text-[15px] font-semibold leading-6">How it will work</h2>
          <ol className="mt-3 grid gap-6 min-[720px]:grid-cols-3 border-t border-border pt-4">
            {planned.map(({ title: name, body }) => (
              <li key={name}>
                <p className="text-sm font-medium leading-5">{name}</p>
                <p className="mt-1 text-pretty text-[13px] leading-5 text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </>
      )}
      {state && setup.dialogOpen && <SetupDialog state={state} setup={setup} />}
    </section>
  );
}
