import { useLayoutEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import type { FlowPrivacyPane, FlowSetupState } from '@openrunable/contracts/desktop';
import { Button } from '@openrunable/ui/button';
import { Notice } from '@openrunable/ui/notice';
import { IssueNotice, permissionHelp, permissionInfo, permissionStep } from './permissions';
import { isReady, requiredPermissions, type FlowSetup } from './useFlowSetup';

function introduction(pane: FlowPrivacyPane, state: FlowSetupState, prompted: boolean): string {
  const step = permissionStep(pane, state[pane], prompted);
  if (step === 'managed' || step === 'settings') return permissionHelp(pane, state, prompted);
  if (pane === 'accessibility')
    return 'Flow will need this to type into the app you are using. macOS asks you to turn on OpenRunable in System Settings, and this window updates when you do.';
  if (state.platform === 'win32')
    return 'Flow will need this to hear you when you dictate. Allowing it opens your microphone for a moment to check that it works. Nothing is recorded.';
  return 'Flow will need this to hear you when you dictate. macOS will ask you to confirm. Nothing is recorded.';
}

export function SetupDialog({ state, setup }: { state: FlowSetupState; setup: FlowSetup }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const panes = requiredPermissions(state);
  const pane = panes.find((candidate) => !isReady(state[candidate]));
  const step = pane && permissionStep(pane, state[pane], setup.prompted);
  const Icon = pane ? permissionInfo[pane].icon : Check;
  const requesting = pane !== undefined && setup.requesting === pane;
  const waiting = requesting || setup.dismissal === 'saving';
  const closeLabel = setup.dismissal === 'failed' ? 'Close anyway' : null;

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    primary.current?.focus();
    // Close before React removes the element, so the browser returns focus to where it was.
    return () => element?.close();
  }, []);

  function dismiss() {
    if (setup.dismissal !== 'saving') void setup.dismiss();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="flow-setup-title"
      aria-describedby="flow-setup-description"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      className="m-auto max-h-[calc(100vh-32px)] w-[min(440px,calc(100vw-32px))] overflow-y-auto rounded-lg border border-border bg-card p-6 text-foreground backdrop:bg-foreground/30"
    >
      <div className="flex items-center justify-between">
        <span className={`flex size-10 items-center justify-center rounded-md ${pane ? 'bg-secondary' : 'bg-success-surface text-success'}`}>
          <Icon className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
        </span>
        {pane && panes.length > 1 && <span className="text-xs text-muted-foreground">Step {panes.indexOf(pane) + 1} of {panes.length}</span>}
      </div>
      <div aria-live="polite">
        <h2 id="flow-setup-title" className="mt-5 text-xl font-semibold leading-7 tracking-[-0.02em]">
          {pane ? `Allow ${pane} access` : 'Permissions are ready'}
        </h2>
        <p id="flow-setup-description" className="mt-2 text-sm leading-6 text-muted-foreground">
          {pane ? introduction(pane, state, setup.prompted) : 'Setup is finished. Dictation is not available yet, and you can change these permissions in system settings at any time.'}
        </p>
      </div>
      {setup.issue && setup.issue.pane === pane && <IssueNotice issue={setup.issue} step={step} onOpenSettings={setup.openSettings} className="mt-4" />}
      {setup.dismissal === 'failed' && (
        <Notice tone="error" className="mt-4">Your choice could not be saved. You can close this window, but it may open again next time.</Notice>
      )}
      <div className="mt-7 flex items-center justify-end gap-2">
        {(step === 'request' || step === 'settings') && (
          <Button type="button" variant="ghost" disabled={setup.dismissal === 'saving'} onClick={dismiss}>
            {closeLabel ?? 'Skip for now'}
          </Button>
        )}
        {/* One button through every step, and never disabled, so it keeps keyboard focus as the permission changes. */}
        <Button
          type="button"
          ref={primary}
          aria-disabled={waiting}
          className="aria-disabled:cursor-default aria-disabled:opacity-60"
          onClick={() => {
            if (waiting) return;
            if (pane && step === 'request') void setup.request(pane);
            else if (pane && step === 'settings') void setup.openSettings(pane);
            else dismiss();
          }}
        >
          {step === 'request' && (requesting ? 'Waiting for your answer…' : `Allow ${pane}`)}
          {step === 'settings' && 'Open system settings'}
          {step === 'managed' && (closeLabel ?? 'Close')}
          {!step && (closeLabel ?? 'Done')}
        </Button>
      </div>
    </dialog>
  );
}
