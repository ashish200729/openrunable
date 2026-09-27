import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Check,
  Mic,
  Settings2,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@openrunable/ui/button';
import type {
  FlowPermission,
  FlowSetupState,
} from '@openrunable/contracts/desktop';

function label(status: FlowPermission): string {
  return {
    granted: 'Allowed',
    'not-required': 'Not required',
    denied: 'Denied',
    restricted: 'Restricted',
    unknown: 'Unavailable',
    'not-determined': 'Needs setup',
  }[status];
}

function Status({ value }: { value: FlowPermission }) {
  const ready = value === 'granted' || value === 'not-required';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs font-medium ${ready ? 'bg-card text-foreground' : 'bg-secondary text-muted-foreground'}`}
    >
      <span
        className={`size-1.5 rounded-full ${ready ? 'bg-foreground' : 'bg-muted-foreground'}`}
      />
      {label(value)}
    </span>
  );
}

function Row({
  title,
  description,
  value,
  action,
}: {
  title: string;
  description: string;
  value?: FlowPermission;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-20 flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 last:border-b-0">
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {value ? (
          <Status value={value} />
        ) : (
          <span className="text-xs text-muted-foreground">Coming later</span>
        )}
        {action}
      </div>
    </div>
  );
}

function SetupDialog({
  state,
  busy,
  error,
  accessibility,
  microphone,
  dismiss,
}: {
  state: FlowSetupState;
  busy: boolean;
  error: string | null;
  accessibility: () => Promise<void>;
  microphone: () => Promise<void>;
  dismiss: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<'accessibility' | 'microphone'>(
    'accessibility',
  );
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const mac = state.platform === 'darwin';
  return (
    <dialog
      ref={dialog}
      aria-labelledby="flow-setup-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) void dismiss();
      }}
      className="m-auto w-[min(480px,calc(100vw-32px))] rounded-2xl border border-border bg-card p-0 text-foreground shadow-[0_20px_60px_-25px_#11111155] backdrop:bg-[#171511]/35"
    >
      <div className="px-7 pb-7 pt-7">
        <div className="flex items-center justify-between">
          <span className="flex size-10 items-center justify-center rounded-xl bg-secondary">
            <AudioLines className="size-5" />
          </span>
          <span className="text-xs text-muted-foreground">
            {step === 'accessibility' ? '1 of 2' : '2 of 2'}
          </span>
        </div>
        <h2
          id="flow-setup-title"
          className="mt-7 text-2xl font-semibold tracking-[-0.03em]"
        >
          {step === 'accessibility' ? 'Set up Flow' : 'Allow microphone access'}
        </h2>
        {step === 'accessibility' ? (
          <>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {mac
                ? 'macOS Accessibility access will let Flow insert dictated text into the app you are using when dictation becomes available.'
                : 'Windows needs no separate Accessibility permission for this setup. Flow will ask for microphone access next.'}
            </p>
            <div className="mt-6 flex items-center justify-between rounded-xl border border-border px-4 py-4">
              <span className="flex items-center gap-3 text-sm font-medium">
                <ShieldCheck className="size-5" />
                Accessibility
              </span>
              <Status value={state.accessibility} />
            </div>
            {mac && state.accessibility !== 'granted' && (
              <Button
                type="button"
                variant="outline"
                className="mt-4 w-full"
                disabled={busy}
                onClick={() => void accessibility()}
              >
                Open macOS permission prompt
              </Button>
            )}
            {mac && (
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                After allowing OpenRunable in System Settings, return here and
                continue. macOS may require an app restart.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Allow microphone access for Flow. On Windows, the check opens the
              microphone briefly and stops it immediately. No recording is saved
              or sent.
            </p>
            <div className="mt-6 flex items-center justify-between rounded-xl border border-border px-4 py-4">
              <span className="flex items-center gap-3 text-sm font-medium">
                <Mic className="size-5" />
                Microphone
              </span>
              <Status value={state.microphone} />
            </div>
            {state.microphone !== 'granted' && (
              <Button
                type="button"
                variant="outline"
                className="mt-4 w-full"
                disabled={busy || state.platform === 'unsupported'}
                onClick={() => void microphone()}
              >
                Allow microphone
              </Button>
            )}
            {state.microphone === 'denied' && (
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                Enable OpenRunable in system privacy settings, then try again.
              </p>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="mt-4 text-xs font-medium leading-5 text-foreground">
            {error}
          </p>
        )}
        <div className="mt-8 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => void dismiss()}
          >
            Do this later
          </Button>
          {step === 'accessibility' ? (
            <Button
              type="button"
              disabled={busy}
              onClick={() => setStep('microphone')}
            >
              Continue <ArrowRight />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={busy}
              onClick={() => void dismiss()}
            >
              Finish setup <Check />
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}

export function FlowScreen() {
  const [state, setState] = useState<FlowSetupState | null>(null);
  const [view, setView] = useState<'dashboard' | 'settings'>('dashboard');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setState(await window.openrunable.getFlowSetup());
      setError(null);
    } catch {
      setError('Flow setup could not be loaded. Try reopening this section.');
    }
  }, []);
  useEffect(() => {
    void refresh();
    const onFocus = () => {
      void refresh();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  async function run(action: () => Promise<FlowSetupState>) {
    setBusy(true);
    setError(null);
    try {
      setState(await action());
    } catch {
      setError(
        'The permission request failed. Check system privacy settings and try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function requestMicrophone() {
    if (state?.platform !== 'win32')
      return run(() => window.openrunable.requestFlowMicrophone());
    setBusy(true);
    setError(null);
    try {
      await window.openrunable.beginFlowWindowsMicrophoneCheck();
      let granted = false;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });
        stream.getTracks().forEach((track) => track.stop());
        granted = true;
      } finally {
        setState(
          await window.openrunable.finishFlowWindowsMicrophoneCheck(granted),
        );
      }
    } catch {
      setError(
        'Microphone access failed. Check Windows privacy settings and that a microphone is connected.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (!state)
    return (
      <section className="mx-auto max-w-[980px] px-8 py-12">
        <h1 className="text-3xl font-semibold">Flow</h1>
        <p className="mt-4 text-sm text-muted-foreground">
          {error ?? 'Loading Flow setup…'}
        </p>
        {error && (
          <Button
            type="button"
            variant="outline"
            className="mt-5"
            onClick={() => void refresh()}
          >
            Retry
          </Button>
        )}
      </section>
    );
  const ready =
    (state.accessibility === 'granted' ||
      state.accessibility === 'not-required') &&
    state.microphone === 'granted';
  return (
    <>
      <section
        aria-labelledby="flow-title"
        className="mx-auto max-w-[980px] px-8 pb-14 pt-10 lg:px-11"
      >
        {view === 'settings' ? (
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-ml-3 mb-6"
              onClick={() => setView('dashboard')}
            >
              <ArrowLeft /> Flow dashboard
            </Button>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1
                  id="flow-title"
                  className="text-[30px] font-semibold tracking-[-0.035em]"
                >
                  Flow settings
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Manage setup for dictation on this computer.
                </p>
              </div>
              <span className="rounded-full border border-border px-3 py-1.5 text-xs font-medium">
                Free
              </span>
            </div>
            <div className="mt-9 space-y-8">
              <div>
                <h2 className="mb-3 text-sm font-semibold">Permissions</h2>
                <div className="rounded-xl border border-border bg-card">
                  <Row
                    title="Accessibility"
                    description={
                      state.platform === 'darwin'
                        ? 'Needed to insert text into another app on macOS.'
                        : 'No separate system permission is needed on Windows.'
                    }
                    value={state.accessibility}
                    action={
                      state.platform === 'darwin' &&
                      state.accessibility !== 'granted' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            void run(() =>
                              window.openrunable.requestFlowAccessibility(),
                            )
                          }
                        >
                          Allow
                        </Button>
                      ) : undefined
                    }
                  />
                  <Row
                    title="Microphone"
                    description="Needed for dictation. No audio is saved during setup."
                    value={state.microphone}
                    action={
                      state.microphone !== 'granted' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || state.platform === 'unsupported'}
                          onClick={() => void requestMicrophone()}
                        >
                          Allow
                        </Button>
                      ) : undefined
                    }
                  />
                </div>
              </div>
              <div>
                <h2 className="mb-3 text-sm font-semibold">Voice commands</h2>
                <div className="rounded-xl border border-border bg-card">
                  <Row
                    title="Dictation shortcut"
                    description="Available when system-wide dictation is implemented."
                  />
                  <Row
                    title="Flow pill"
                    description="Show recording status at the bottom of the screen."
                  />
                </div>
              </div>
              <div>
                <h2 className="mb-3 text-sm font-semibold">
                  Language and audio
                </h2>
                <div className="rounded-xl border border-border bg-card">
                  <Row
                    title="Language and translation"
                    description="Choose languages when transcription is available."
                  />
                  <Row
                    title="Microphone selection and test"
                    description="Choose a device and check input levels when capture is available."
                  />
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1
                  id="flow-title"
                  className="text-[38px] font-semibold leading-tight tracking-[-0.04em]"
                >
                  Flow
                </h1>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">
                  Speak naturally, then place your words where you are working.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setView('settings')}
              >
                <Settings2 /> Settings
              </Button>
            </div>
            <div className="mt-10 rounded-2xl border border-border bg-secondary px-6 py-8 sm:px-9">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <AudioLines className="size-5" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold">Dictation setup</h2>
                  <p className="text-xs text-muted-foreground">
                    Free · Local desktop
                  </p>
                </div>
              </div>
              <p className="mt-6 max-w-[590px] text-sm leading-6">
                {ready
                  ? 'Permissions are ready. Dictation capture and transcription are still in development.'
                  : 'Set up the permissions Flow will need for system-wide dictation. You can change them later in system settings.'}
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Status value={state.accessibility} />
                <Status value={state.microphone} />
              </div>
              <Button type="button" className="mt-7" disabled>
                <Mic /> Start dictation · coming later
              </Button>
            </div>
            <div className="mt-8 rounded-xl border border-border p-5">
              <ShieldCheck className="size-5" />
              <h3 className="mt-4 text-sm font-semibold">Your permissions</h3>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Review accessibility and microphone access in one place.
              </p>
              <Button
                type="button"
                variant="link"
                className="mt-3 h-auto p-0 text-xs"
                onClick={() => setView('settings')}
              >
                Open Flow settings <ArrowRight />
              </Button>
            </div>
          </>
        )}
        {error && (
      <p role="alert" className="mt-5 text-xs font-medium text-foreground">
            {error}
          </p>
        )}
      </section>
      {!state.onboardingDismissed && (
        <SetupDialog
          state={state}
          busy={busy}
          error={error}
          accessibility={() =>
            run(() => window.openrunable.requestFlowAccessibility())
          }
          microphone={requestMicrophone}
          dismiss={() => run(() => window.openrunable.dismissFlowOnboarding())}
        />
      )}
    </>
  );
}
