import { app, systemPreferences } from 'electron';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { FlowSetupState } from '@openrunable/contracts/desktop';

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
  try {
    const parsed: unknown = JSON.parse(await readFile(filePath(), 'utf8'));
    if (typeof parsed !== 'object' || parsed === null)
      throw new Error('Invalid Flow setup file');
    const value = parsed as Record<string, unknown>;
    if (
      typeof value.onboardingDismissed !== 'boolean' ||
      typeof value.windowsMicrophoneVerified !== 'boolean'
    ) {
      throw new Error('Invalid Flow setup file');
    }
    return {
      onboardingDismissed: value.onboardingDismissed,
      windowsMicrophoneVerified: value.windowsMicrophoneVerified,
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return defaults;
    throw error;
  }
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
