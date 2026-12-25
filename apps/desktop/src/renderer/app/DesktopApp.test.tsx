import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DesktopBridge, FlowSetupState } from '@openrunable/contracts/desktop';
import type { ProviderProfile } from '@openrunable/contracts/providers';
import { DesktopApp } from './DesktopApp';

const flowSetup: FlowSetupState = {
  platform: 'win32', accessibility: 'not-required', microphone: 'granted', onboardingDismissed: true, plan: 'free',
};

function profile(change: Partial<ProviderProfile>): ProviderProfile {
  return {
    id: 'one', preset: 'openai', capability: 'language', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', authMode: 'bearer',
    selectedModel: 'gpt', models: [{ id: 'gpt', name: 'GPT Large' }], hasKey: true, isDefault: true, lastCheckedAt: 1, verifiedAt: 1,
    ...change,
  };
}

let bridge: Pick<DesktopBridge, 'getAppInfo' | 'getFlowSetup' | 'listProviderCatalog'> & {
  listProviderProfiles: ReturnType<typeof vi.fn<DesktopBridge['listProviderProfiles']>>;
};

beforeEach(() => {
  localStorage.clear();
  bridge = {
    getAppInfo: async () => ({ name: 'OpenRunable', version: '0.1.0', stage: 'starter' }),
    getFlowSetup: async () => flowSetup,
    listProviderCatalog: async () => [
      { id: 'openai', name: 'OpenAI', capabilities: ['language', 'transcription'], requiresKey: true, baseUrl: 'https://api.openai.com/v1' },
    ],
    listProviderProfiles: vi.fn<DesktopBridge['listProviderProfiles']>().mockResolvedValue([]),
  };
  Object.defineProperty(window, 'openrunable', { configurable: true, value: bridge });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const nav = () => screen.getByRole('navigation', { name: 'Workspace' });

it('moves between sections and offers no control that cannot work', async () => {
  const user = userEvent.setup();
  render(<DesktopApp />);
  expect(await screen.findByText('Chat is not available yet')).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(await screen.findByText('v0.1.0 · Preview')).toBeInTheDocument();

  for (const name of ['Flow', 'Notetaker']) {
    await user.click(within(nav()).getByRole('button', { name }));
    expect(screen.getByRole('heading', { level: 1, name })).toBeInTheDocument();
    expect(within(nav()).getByRole('button', { name })).toHaveAttribute('aria-current', 'page');
    for (const button of screen.getAllByRole('button')) expect(button).toBeEnabled();
  }
});

it('navigates and toggles the sidebar from the keyboard, except while a dialog is open', async () => {
  render(<DesktopApp />);
  fireEvent.keyDown(document.body, { key: '3', ctrlKey: true });
  expect(screen.getByRole('heading', { level: 1, name: 'Notetaker' })).toBeInTheDocument();
  fireEvent.keyDown(document.body, { key: ',', ctrlKey: true });
  expect(await screen.findByRole('heading', { level: 1, name: 'Providers' })).toBeInTheDocument();
  fireEvent.keyDown(document.body, { key: 'b', ctrlKey: true });
  expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();

  const dialog = document.createElement('dialog');
  dialog.setAttribute('open', '');
  document.body.append(dialog);
  fireEvent.keyDown(document.body, { key: '1', ctrlKey: true });
  dialog.remove();
  expect(screen.getByRole('heading', { level: 1, name: 'Providers' })).toBeInTheDocument();
});

it('remembers a collapsed sidebar and keeps its items named', async () => {
  const user = userEvent.setup();
  const first = render(<DesktopApp />);
  await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  first.unmount();
  render(<DesktopApp />);
  expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
  expect(within(nav()).getByRole('button', { name: 'Notetaker' })).toBeInTheDocument();
});

it('still toggles the sidebar when storage is unavailable', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  render(<DesktopApp />);
  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
});

it('shows the default model for each capability and picks up changes made in Providers', async () => {
  const user = userEvent.setup();
  bridge.listProviderProfiles.mockResolvedValue([
    profile({ id: 'other', isDefault: false, models: [{ id: 'gpt', name: 'Not the default' }] }),
    profile({}),
    profile({ id: 'two', capability: 'transcription', name: 'Groq', selectedModel: 'whisper', models: [{ id: 'whisper', name: 'Whisper Turbo' }] }),
  ]);
  render(<DesktopApp />);
  expect(await screen.findByRole('button', { name: /GPT Large/ })).toBeInTheDocument();
  await user.click(within(nav()).getByRole('button', { name: 'Flow' }));
  expect(await screen.findByText('Whisper Turbo from Groq')).toBeInTheDocument();

  await user.click(within(nav()).getByRole('button', { name: 'Providers' }));
  bridge.listProviderProfiles.mockResolvedValue([profile({ models: [{ id: 'gpt', name: 'GPT Small' }] })]);
  await user.click(within(nav()).getByRole('button', { name: 'Chat' }));
  expect(await screen.findByRole('button', { name: /GPT Small/ })).toBeInTheDocument();
});

it('does not claim there is no model before the saved connections have loaded', async () => {
  let resolve: (profiles: ProviderProfile[]) => void = () => undefined;
  bridge.listProviderProfiles.mockReturnValue(new Promise((done) => { resolve = done; }));
  render(<DesktopApp />);
  expect(screen.queryByRole('button', { name: 'Connect a model' })).not.toBeInTheDocument();
  resolve([]);
  expect(await screen.findByRole('button', { name: 'Connect a model' })).toBeInTheDocument();
});

it('keeps the workspace usable when saved connections cannot be loaded', async () => {
  bridge.listProviderProfiles.mockRejectedValue(new Error('locked'));
  render(<DesktopApp />);
  expect(await screen.findByText('Your saved connections could not be loaded')).toBeInTheDocument();
  await userEvent.click(within(nav()).getByRole('button', { name: 'Notetaker' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Notetaker' })).toBeInTheDocument();
});

it('opens transcription providers from Flow', async () => {
  const user = userEvent.setup();
  render(<DesktopApp />);
  await user.click(within(nav()).getByRole('button', { name: 'Flow' }));
  await user.click(await screen.findByRole('button', { name: /Connect a model/ }));
  expect(await screen.findByRole('tab', { name: /Transcription/ })).toHaveAttribute('aria-selected', 'true');
});

it('contains a broken screen without taking navigation down with it', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  bridge.listProviderProfiles.mockResolvedValue([profile({ models: null as never })]);
  render(<DesktopApp />);
  expect(await screen.findByRole('heading', { name: 'This screen stopped working' })).toBeInTheDocument();
  bridge.listProviderProfiles.mockResolvedValue([]);
  await userEvent.click(within(nav()).getByRole('button', { name: 'Notetaker' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Notetaker' })).toBeInTheDocument();
});
