import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const mock = vi.hoisted(() => ({
  directory: '',
  accessibilityGranted: false,
  microphoneStatus: 'not-determined' as string,
  accessibilityPrompt: vi.fn(),
  microphonePrompt: vi.fn().mockResolvedValue(false),
}));

vi.mock('electron', () => ({
  app: { getPath: () => mock.directory },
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
