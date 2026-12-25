import { useCallback, useEffect, useRef, useState } from 'react';
import type { FlowPermission, FlowPrivacyPane, FlowSetupState } from '@openrunable/contracts/desktop';

export interface PermissionIssue {
  pane: FlowPrivacyPane;
  message: string;
  /** The fix is in the operating system's settings rather than another attempt. */
  offerSettings: boolean;
}

export function isReady(permission: FlowPermission): boolean {
  return permission === 'granted' || permission === 'not-required';
}

/** The permissions this platform needs, in the order setup asks for them. */
export function requiredPermissions(state: FlowSetupState): FlowPrivacyPane[] {
  if (state.platform === 'darwin') return ['accessibility', 'microphone'];
  return state.platform === 'win32' ? ['microphone'] : [];
}

function microphoneFailure(cause: unknown): Omit<PermissionIssue, 'pane'> {
  const name = cause instanceof Error || cause instanceof DOMException ? cause.name : '';
  if (name === 'NotFoundError')
    return { message: 'No microphone is connected. Connect one, then try again.', offerSettings: false };
  if (name === 'NotAllowedError')
    return { message: 'Windows blocked microphone access. Turn on microphone access for desktop apps, then try again.', offerSettings: true };
  if (name === 'NotReadableError')
    return { message: 'The microphone is busy. Close other apps that use it, then try again.', offerSettings: false };
  return { message: 'The microphone check did not finish. Try again.', offerSettings: false };
}

/** Opens the microphone only long enough to learn whether Windows allows it. Nothing is recorded. */
async function checkWindowsMicrophone(): Promise<{ state: FlowSetupState | null; cause: unknown }> {
  await window.openrunable.beginFlowWindowsMicrophoneCheck();
  let cause: unknown = null;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    stream.getTracks().forEach((track) => track.stop());
  } catch (error) {
    cause = error ?? new Error('Microphone unavailable');
  }
  try {
    return { state: await window.openrunable.finishFlowWindowsMicrophoneCheck(cause === null), cause };
  } catch (error) {
    // The reason the microphone failed is more useful than a failure to report it.
    return { state: null, cause: cause ?? error };
  }
}

export function useFlowSetup() {
  const [state, setState] = useState<FlowSetupState | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [requesting, setRequesting] = useState<FlowPrivacyPane | null>(null);
  const [prompted, setPrompted] = useState(false);
  const [issue, setIssue] = useState<PermissionIssue | null>(null);
  const [dismissal, setDismissal] = useState<'idle' | 'saving' | 'failed' | 'closed'>('idle');
  const clock = useRef(0);
  const appliedAt = useRef(0);

  // Reads are stamped when they start and actions when they finish, so a slow read never undoes either.
  const apply = useCallback((next: FlowSetupState, stamp: number) => {
    if (stamp <= appliedAt.current) return;
    appliedAt.current = stamp;
    setState(next);
  }, []);

  const refresh = useCallback(async () => {
    const stamp = ++clock.current;
    try {
      apply(await window.openrunable.getFlowSetup(), stamp);
    } catch {
      setLoadFailed(true);
    }
  }, [apply]);

  useEffect(() => {
    void refresh();
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  const dialogOpen = state !== null && state.platform !== 'unsupported' && !state.onboardingDismissed && dismissal !== 'closed';

  // macOS grants Accessibility in System Settings without telling the app.
  const polling = state?.platform === 'darwin' && (dialogOpen || !isReady(state.accessibility));
  useEffect(() => {
    if (!polling) return;
    let timer = 0;
    let stopped = false;
    const schedule = () => {
      timer = window.setTimeout(async () => {
        await refresh();
        if (!stopped) schedule();
      }, 1500);
    };
    schedule();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [polling, refresh]);

  async function request(pane: FlowPrivacyPane) {
    setRequesting(pane);
    setIssue(null);
    try {
      if (pane === 'accessibility') {
        apply(await window.openrunable.requestFlowAccessibility(), ++clock.current);
        setPrompted(true);
      } else if (state?.platform === 'win32') {
        const { state: next, cause } = await checkWindowsMicrophone();
        if (next) apply(next, ++clock.current);
        if (cause !== null) setIssue({ pane, ...microphoneFailure(cause) });
      } else {
        apply(await window.openrunable.requestFlowMicrophone(), ++clock.current);
      }
    } catch {
      setIssue({ pane, message: 'The permission request did not go through. Try again.', offerSettings: false });
    } finally {
      setRequesting(null);
    }
  }

  async function openSettings(pane: FlowPrivacyPane) {
    setIssue(null);
    try {
      await window.openrunable.openFlowPrivacySettings(pane);
    } catch {
      setIssue({ pane, message: `System settings could not be opened. Open them yourself and look for ${pane} under privacy.`, offerSettings: false });
    }
  }

  async function dismiss() {
    // The choice could not be saved a moment ago, so close for this visit instead of trapping the user.
    if (dismissal === 'failed') return setDismissal('closed');
    setDismissal('saving');
    try {
      apply(await window.openrunable.dismissFlowOnboarding(), ++clock.current);
      setDismissal('closed');
    } catch {
      setDismissal('failed');
    }
  }

  return {
    state,
    loadFailed,
    retry: () => {
      setLoadFailed(false);
      void refresh();
    },
    requesting,
    prompted,
    /** A problem stops being relevant once its permission is allowed. */
    issue: issue && state && !isReady(state[issue.pane]) ? issue : null,
    request,
    openSettings,
    dialogOpen,
    dismissal,
    dismiss,
  };
}

export type FlowSetup = ReturnType<typeof useFlowSetup>;
