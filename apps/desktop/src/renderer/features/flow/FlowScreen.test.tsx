import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DesktopBridge, FlowSetupState } from '@openrunable/contracts/desktop';
import { FlowScreen } from './FlowScreen';

const mac: FlowSetupState = {
  platform: 'darwin', accessibility: 'not-determined', microphone: 'not-determined', onboardingDismissed: false, plan: 'free',
};
const windows: FlowSetupState = { ...mac, platform: 'win32', accessibility: 'not-required' };

const bridge = {
  getFlowSetup: vi.fn<DesktopBridge['getFlowSetup']>(),
  requestFlowAccessibility: vi.fn<DesktopBridge['requestFlowAccessibility']>(),
  requestFlowMicrophone: vi.fn<DesktopBridge['requestFlowMicrophone']>(),
  beginFlowWindowsMicrophoneCheck: vi.fn<DesktopBridge['beginFlowWindowsMicrophoneCheck']>(),
  finishFlowWindowsMicrophoneCheck: vi.fn<DesktopBridge['finishFlowWindowsMicrophoneCheck']>(),
  openFlowPrivacySettings: vi.fn<DesktopBridge['openFlowPrivacySettings']>(),
  dismissFlowOnboarding: vi.fn<DesktopBridge['dismissFlowOnboarding']>(),
};
const getUserMedia = vi.fn<MediaDevices['getUserMedia']>();

beforeEach(() => {
  for (const method of Object.values(bridge)) method.mockReset();
  bridge.beginFlowWindowsMicrophoneCheck.mockResolvedValue();
  bridge.openFlowPrivacySettings.mockResolvedValue();
  getUserMedia.mockReset();
  Object.defineProperty(window, 'openrunable', { configurable: true, value: bridge });
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function show(state: FlowSetupState) {
  bridge.getFlowSetup.mockResolvedValue(state);
  return render(<FlowScreen model={null} onOpenProviders={() => undefined} />);
}

it('walks macOS through both permissions and finishes only when they are granted', async () => {
  const user = userEvent.setup();
  bridge.requestFlowAccessibility.mockResolvedValue({ ...mac, accessibility: 'granted' });
  bridge.requestFlowMicrophone.mockResolvedValue({ ...mac, accessibility: 'granted', microphone: 'granted' });
  bridge.dismissFlowOnboarding.mockResolvedValue({ ...mac, accessibility: 'granted', microphone: 'granted', onboardingDismissed: true });
  show(mac);
  const dialog = within(await screen.findByRole('dialog'));
  expect(dialog.getByText('Step 1 of 2')).toBeInTheDocument();
  await user.click(dialog.getByRole('button', { name: 'Allow accessibility' }));
  expect(dialog.queryByRole('button', { name: 'Done' })).not.toBeInTheDocument();
  await user.click(dialog.getByRole('button', { name: 'Allow microphone' }));
  expect(dialog.getByRole('heading', { name: 'Permissions are ready' })).toBeInTheDocument();
  await user.click(dialog.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Accessibility and microphone access are allowed')).toBeInTheDocument();
});

it('sends a denied permission to system settings instead of asking again', async () => {
  show({ ...mac, accessibility: 'granted', microphone: 'denied', onboardingDismissed: true });
  expect(await screen.findByText('Denied')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Allow/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Open system settings' }));
  expect(bridge.openFlowPrivacySettings).toHaveBeenCalledWith('microphone');
});

it('explains a managed permission without offering an action', async () => {
  show({ ...windows, microphone: 'restricted', onboardingDismissed: true });
  expect(await screen.findByText(/managed by your organization/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Allow|system settings/ })).not.toBeInTheDocument();
});

it('says which platforms are supported and never opens setup elsewhere', async () => {
  show({ ...mac, platform: 'unsupported', accessibility: 'not-required', microphone: 'unknown' });
  expect(await screen.findByText(/supported on macOS and Windows/)).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Allow/ })).not.toBeInTheDocument();
});

it('releases the Windows microphone as soon as the check succeeds', async () => {
  const stop = vi.fn();
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop }] } as unknown as MediaStream);
  bridge.finishFlowWindowsMicrophoneCheck.mockResolvedValue({ ...windows, microphone: 'granted' });
  show(windows);
  const dialog = within(await screen.findByRole('dialog'));
  expect(dialog.queryByText(/Step/)).not.toBeInTheDocument();
  await userEvent.click(dialog.getByRole('button', { name: 'Allow microphone' }));
  expect(await dialog.findByRole('button', { name: 'Done' })).toBeInTheDocument();
  expect(stop).toHaveBeenCalledOnce();
  expect(bridge.finishFlowWindowsMicrophoneCheck).toHaveBeenCalledWith(true);
});

it.each([
  ['NotFoundError', /No microphone is connected/],
  ['NotAllowedError', /Windows blocked microphone access/],
])('explains %s even when the check cannot be closed cleanly', async (name, message) => {
  getUserMedia.mockRejectedValue(new DOMException('failed', name));
  bridge.finishFlowWindowsMicrophoneCheck.mockRejectedValue(new Error('Microphone check expired'));
  show({ ...windows, onboardingDismissed: true });
  await userEvent.click(await screen.findByRole('button', { name: 'Allow microphone access' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(bridge.finishFlowWindowsMicrophoneCheck).toHaveBeenCalledWith(false);
});

it('keeps setup usable when skipping cannot be saved, then lets the user out', async () => {
  const user = userEvent.setup();
  bridge.dismissFlowOnboarding.mockRejectedValue(new Error('disk full'));
  show(mac);
  const dialog = within(await screen.findByRole('dialog'));
  await user.click(dialog.getByRole('button', { name: 'Skip for now' }));
  expect(await dialog.findByRole('alert')).toHaveTextContent(/could not be saved/);
  expect(dialog.getByRole('button', { name: 'Allow accessibility' })).toBeEnabled();
  await user.click(dialog.getByRole('button', { name: 'Close anyway' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('offers a retry when setup cannot be loaded', async () => {
  bridge.getFlowSetup.mockRejectedValueOnce(new Error('unreadable'));
  bridge.getFlowSetup.mockResolvedValue({ ...mac, onboardingDismissed: true });
  render(<FlowScreen model={null} onOpenProviders={() => undefined} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('0 of 2 ready')).toBeInTheDocument();
});

it('notices Accessibility granted in System Settings and stops checking afterwards', async () => {
  vi.useFakeTimers();
  const view = show({ ...mac, onboardingDismissed: true });
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(screen.getByText('0 of 2 ready')).toBeInTheDocument();
  bridge.getFlowSetup.mockResolvedValue({ ...mac, accessibility: 'granted', onboardingDismissed: true });
  await act(() => vi.advanceTimersByTimeAsync(1500));
  expect(screen.getByText('1 of 2 ready')).toBeInTheDocument();
  const calls = bridge.getFlowSetup.mock.calls.length;
  await act(() => vi.advanceTimersByTimeAsync(6000));
  expect(bridge.getFlowSetup).toHaveBeenCalledTimes(calls);
  view.unmount();
});

it('stops checking once the screen is closed', async () => {
  vi.useFakeTimers();
  const view = show({ ...mac, onboardingDismissed: true });
  await act(() => vi.advanceTimersByTimeAsync(1500));
  view.unmount();
  const calls = bridge.getFlowSetup.mock.calls.length;
  await vi.advanceTimersByTimeAsync(6000);
  expect(bridge.getFlowSetup).toHaveBeenCalledTimes(calls);
});

it('ignores a slow background check that started before a newer answer', async () => {
  vi.useFakeTimers();
  show({ ...mac, onboardingDismissed: true });
  await act(() => vi.advanceTimersByTimeAsync(0));
  let finishSlowCheck: (state: FlowSetupState) => void = () => undefined;
  bridge.getFlowSetup.mockReturnValueOnce(new Promise((resolve) => { finishSlowCheck = resolve; }));
  await act(() => vi.advanceTimersByTimeAsync(1500));

  bridge.requestFlowMicrophone.mockResolvedValue({ ...mac, microphone: 'granted', onboardingDismissed: true });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Allow microphone access' })));
  expect(screen.getByText('1 of 2 ready')).toBeInTheDocument();
  await act(async () => finishSlowCheck({ ...mac, onboardingDismissed: true }));
  expect(screen.getByText('1 of 2 ready')).toBeInTheDocument();
});

it('keeps an error visible while background checks continue', async () => {
  vi.useFakeTimers();
  show({ ...mac, onboardingDismissed: true });
  await act(() => vi.advanceTimersByTimeAsync(0));
  bridge.requestFlowMicrophone.mockRejectedValue(new Error('failed'));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Allow microphone access' })));
  await act(() => vi.advanceTimersByTimeAsync(4500));
  expect(screen.getByRole('alert')).toHaveTextContent(/did not go through/);
});
