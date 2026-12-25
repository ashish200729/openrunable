import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const mock = vi.hoisted(() => ({
  directory: '',
  accessibilityGranted: false,
  microphoneStatus: 'not-determined' as string,
  accessibilityPrompt: vi.fn(),
  microphonePrompt: vi.fn().mockResolvedValue(false),
  openExternal: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('electron', () => ({
  app: { getPath: () => mock.directory },
  shell: { openExternal: mock.openExternal },
  systemPreferences: {
    isTrustedAccessibilityClient: (prompt: boolean) => {
      if (prompt) mock.accessibilityPrompt();
      return mock.accessibilityGranted;
    },
    getMediaAccessStatus: () => mock.microphoneStatus,
    askForMediaAccess: mock.microphonePrompt,
  },
}));

import {
  dismissFlowOnboarding,
  finishFlowWindowsMicrophoneCheck,
  getFlowSetup,
  openFlowPrivacySettings,
  requestFlowAccessibility,
  requestFlowMicrophone,
} from './flow-setup';

beforeEach(async () => {
  mock.directory = await mkdtemp(
    path.join(os.tmpdir(), 'openrunable-flow-test-'),
  );
  mock.accessibilityGranted = false;
  mock.microphoneStatus = 'not-determined';
  mock.accessibilityPrompt.mockClear();
  mock.microphonePrompt.mockClear().mockResolvedValue(false);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(mock.directory, { recursive: true, force: true });
});

it('reads live macOS permissions and persists only onboarding dismissal', async () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('darwin');
  expect(await getFlowSetup()).toMatchObject({
    accessibility: 'not-determined',
    microphone: 'not-determined',
    onboardingDismissed: false,
    plan: 'free',
  });
  await requestFlowAccessibility();
  await requestFlowMicrophone();
  expect(mock.accessibilityPrompt).toHaveBeenCalledOnce();
  expect(mock.microphonePrompt).toHaveBeenCalledWith('microphone');

  await dismissFlowOnboarding();
  expect(
    JSON.parse(
      await readFile(path.join(mock.directory, 'flow-setup.json'), 'utf8'),
    ),
  ).toEqual({ onboardingDismissed: true, windowsMicrophoneVerified: false });
  mock.accessibilityGranted = true;
  mock.microphoneStatus = 'granted';
  expect(await getFlowSetup()).toMatchObject({
    accessibility: 'granted',
    microphone: 'granted',
    onboardingDismissed: true,
  });
});

it('requires a successful Windows microphone check and notices later system denial', async () => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
  mock.microphoneStatus = 'granted';
  expect(await getFlowSetup()).toMatchObject({
    platform: 'win32',
    accessibility: 'not-required',
    microphone: 'not-determined',
  });
  await finishFlowWindowsMicrophoneCheck(true);
  expect(await getFlowSetup()).toMatchObject({ microphone: 'granted' });
  mock.microphoneStatus = 'denied';
  expect(await getFlowSetup()).toMatchObject({ microphone: 'denied' });
});

it.each(['', '{"onboardingDismissed":', 'null', '{"onboardingDismissed":"yes"}'])(
  'restarts setup when its saved file is damaged (%j)',
  async (contents) => {
    const file = path.join(mock.directory, 'flow-setup.json');
    await writeFile(file, contents);
    expect(await getFlowSetup()).toMatchObject({ onboardingDismissed: false });
    expect(await dismissFlowOnboarding()).toMatchObject({ onboardingDismissed: true });
    expect(JSON.parse(await readFile(file, 'utf8'))).toMatchObject({ onboardingDismissed: true });
  },
);

it('opens only the known privacy panes for the current platform', async () => {
  const platform = vi.spyOn(process, 'platform', 'get').mockReturnValue('darwin');
  await openFlowPrivacySettings('microphone');
  expect(mock.openExternal).toHaveBeenLastCalledWith(expect.stringContaining('Privacy_Microphone'));
  platform.mockReturnValue('win32');
  await openFlowPrivacySettings('microphone');
  expect(mock.openExternal).toHaveBeenLastCalledWith('ms-settings:privacy-microphone');
  mock.openExternal.mockClear();
  await expect(openFlowPrivacySettings('accessibility')).rejects.toThrow('unavailable');
  await expect(openFlowPrivacySettings('https://example.com' as 'microphone')).rejects.toThrow('unavailable');
  await expect(openFlowPrivacySettings('constructor' as 'microphone')).rejects.toThrow('unavailable');
  expect(mock.openExternal).not.toHaveBeenCalled();
});
