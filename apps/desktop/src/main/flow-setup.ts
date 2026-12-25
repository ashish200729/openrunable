import { app, shell, systemPreferences } from 'electron';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { FlowPrivacyPane, FlowSetupState } from '@openrunable/contracts/desktop';

interface StoredFlowSetup {
  onboardingDismissed: boolean;
  windowsMicrophoneVerified: boolean;
}

const defaults: StoredFlowSetup = {
  onboardingDismissed: false,
  windowsMicrophoneVerified: false,
};
let writeQueue = Promise.resolve();

function filePath(): string {
  return path.join(app.getPath('userData'), 'flow-setup.json');
}

async function readStored(): Promise<StoredFlowSetup> {
  let contents: string;
  try {
    contents = await readFile(filePath(), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return defaults;
    throw error;
  }
  // The file only remembers setup progress, so a damaged one restarts setup instead of blocking Flow.
  let parsed: unknown;
  try {
    parsed = JSON.parse(contents);
  } catch {
    return defaults;
  }
  if (typeof parsed !== 'object' || parsed === null) return defaults;
  const value = parsed as Record<string, unknown>;
  return {
    onboardingDismissed: value.onboardingDismissed === true,
    windowsMicrophoneVerified: value.windowsMicrophoneVerified === true,
  };
}

function saveStored(change: Partial<StoredFlowSetup>): Promise<void> {
  const task = writeQueue.then(async () => {
    const next = { ...(await readStored()), ...change };
    const target = filePath();
    const temporary = `${target}.${process.pid}.tmp`;
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(temporary, JSON.stringify(next), { mode: 0o600 });
    await rename(temporary, target);
  });
  writeQueue = task.catch(() => undefined);
  return task;
}

export async function getFlowSetup(): Promise<FlowSetupState> {
  await writeQueue;
  const stored = await readStored();
  const platform =
    process.platform === 'darwin' || process.platform === 'win32'
      ? process.platform
      : 'unsupported';
  const microphoneStatus =
    platform === 'unsupported'
      ? 'unknown'
      : systemPreferences.getMediaAccessStatus('microphone');
  return {
    platform,
    accessibility:
      platform === 'darwin'
        ? systemPreferences.isTrustedAccessibilityClient(false)
          ? 'granted'
          : 'not-determined'
        : 'not-required',
    microphone:
      platform === 'win32' &&
      microphoneStatus === 'granted' &&
      !stored.windowsMicrophoneVerified
        ? 'not-determined'
        : microphoneStatus,
    onboardingDismissed: stored.onboardingDismissed,
    plan: 'free',
  };
}

export async function requestFlowAccessibility(): Promise<FlowSetupState> {
  if (process.platform === 'darwin')
    systemPreferences.isTrustedAccessibilityClient(true);
  return getFlowSetup();
}

export async function requestFlowMicrophone(): Promise<FlowSetupState> {
  if (process.platform === 'darwin')
    await systemPreferences.askForMediaAccess('microphone');
  return getFlowSetup();
}

const privacyPanes: Partial<Record<NodeJS.Platform, Partial<Record<FlowPrivacyPane, string>>>> = {
  darwin: {
    accessibility: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility',
    microphone: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone',
  },
  win32: { microphone: 'ms-settings:privacy-microphone' },
};

export async function openFlowPrivacySettings(pane: FlowPrivacyPane): Promise<void> {
  const panes = privacyPanes[process.platform];
  const url = panes && Object.hasOwn(panes, pane) ? panes[pane] : undefined;
  if (!url) throw new Error('This privacy setting is unavailable on this platform');
  await shell.openExternal(url);
}

export async function finishFlowWindowsMicrophoneCheck(
  granted: boolean,
): Promise<FlowSetupState> {
  if (process.platform !== 'win32')
    throw new Error('Windows microphone check is unavailable on this platform');
  if (granted) await saveStored({ windowsMicrophoneVerified: true });
  return getFlowSetup();
}

export async function dismissFlowOnboarding(): Promise<FlowSetupState> {
  await saveStored({ onboardingDismissed: true });
  return getFlowSetup();
}
