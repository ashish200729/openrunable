import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ProviderProfile } from '@openrunable/contracts/providers';
import { ProviderScreen } from './ProviderScreen';

const mock = vi.hoisted(() => ({ profiles: [] as ProviderProfile[] }));

beforeEach(() => {
  mock.profiles = [];
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  Object.defineProperty(window, 'openrunable', { configurable: true, value: {
    listProviderCatalog: vi.fn().mockResolvedValue([
      { id: 'custom', name: 'Custom endpoint', capabilities: ['language', 'transcription'], requiresKey: false, baseUrl: null },
    ]),
    listProviderProfiles: vi.fn().mockImplementation(async () => [...mock.profiles]),
    saveProviderProfile: vi.fn().mockImplementation(async (input) => {
      const profile: ProviderProfile = {
        id: input.id ?? '12345678-1234-1234-1234-123456789012', preset: input.preset,
        capability: input.capability, name: input.name, baseUrl: input.baseUrl,
        authMode: input.authMode, selectedModel: input.selectedModel ?? mock.profiles[0]?.selectedModel ?? null,
        models: [{ id: 'model-a', name: 'Model A' }], hasKey: Boolean(input.apiKey || mock.profiles[0]?.hasKey),
        isDefault: false, lastCheckedAt: 1, verifiedAt: 1,
      };
      mock.profiles = [profile];
      return profile;
    }),
    selectProviderModel: vi.fn().mockImplementation(async (_id, modelId) => {
      mock.profiles[0] = { ...mock.profiles[0]!, selectedModel: modelId, isDefault: true };
      return mock.profiles[0];
    }),
    refreshProviderModels: vi.fn().mockImplementation(async () => {
      mock.profiles[0] = { ...mock.profiles[0]!, models: [{ id: 'model-a', name: 'Model A' }] };
      return mock.profiles[0]!.models;
    }),
    testLanguageProvider: vi.fn().mockResolvedValue({ message: 'Model responded successfully', output: 'OK' }),
  } });
});
afterEach(() => cleanup());

it('opens a provider page from its card, then configures and tests a model', async () => {
  const user = userEvent.setup();
  render(<ProviderScreen />);
  const language = await screen.findByRole('region', { name: 'Language models' });
  await user.click(within(language).getByRole('button', { name: /Custom endpoint/ }));
  expect(screen.getByRole('button', { name: 'All providers' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Custom endpoint' })).toBeInTheDocument();
  await user.type(screen.getByRole('textbox', { name: 'Connection name' }), 'Local models');
  await user.type(screen.getByRole('textbox', { name: 'Base URL' }), 'http://127.0.0.1:4103/v1');
  await user.type(screen.getByLabelText('API key'), 'fake-test-key');
  await user.click(screen.getByRole('button', { name: 'Save connection' }));
  expect(await screen.findByRole('button', { name: /Model A/ })).toBeInTheDocument();
  expect(window.openrunable.refreshProviderModels).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Send test request' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: /Model A/ }));
  await user.click(await screen.findByRole('button', { name: 'Send test request' }));
  expect(await screen.findByText('OK')).toBeInTheDocument();
  expect(screen.queryByDisplayValue('fake-test-key')).not.toBeInTheDocument();
  expect(window.openrunable.testLanguageProvider).toHaveBeenCalledOnce();
  await user.click(screen.getByRole('button', { name: 'All providers' }));
  expect(within(await screen.findByRole('region', { name: 'Language models' })).getByRole('button', { name: /Model selected/ })).toBeInTheDocument();
});

it('opens transcription setup from its card and keeps failed saves visible on the page', async () => {
  const user = userEvent.setup();
  vi.mocked(window.openrunable.saveProviderProfile).mockRejectedValueOnce(new Error("Error invoking remote method 'providers:save': Error: Secure system key storage is unavailable"));
  render(<ProviderScreen />);
  const transcription = await screen.findByRole('region', { name: 'Transcription' });
  await user.click(within(transcription).getByRole('button', { name: /Custom endpoint/ }));
  expect(screen.getByText(/Transcription model connection/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Test transcription' })).toBeDisabled();
  await user.type(screen.getByRole('textbox', { name: 'Connection name' }), 'Speech test');
  await user.type(screen.getByRole('textbox', { name: 'Base URL' }), 'http://127.0.0.1:4104/v1');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Authentication' }), 'none');
  await user.click(screen.getByRole('button', { name: 'Save connection' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Connection not saved: Secure system key storage is unavailable');
  expect(screen.getByRole('status')).not.toHaveTextContent('remote method');
  expect(screen.getByRole('heading', { name: 'Connection' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'All providers' }));
  expect(within(await screen.findByRole('region', { name: 'Transcription' })).getByText('0 configured')).toBeInTheDocument();
});

it('reports a successful save accurately when reloading the page fails afterward', async () => {
  const user = userEvent.setup();
  render(<ProviderScreen />);
  const language = await screen.findByRole('region', { name: 'Language models' });
  await user.click(within(language).getByRole('button', { name: /Custom endpoint/ }));
  await user.type(screen.getByRole('textbox', { name: 'Connection name' }), 'Local');
  await user.type(screen.getByRole('textbox', { name: 'Base URL' }), 'http://127.0.0.1:4103/v1');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Authentication' }), 'none');
  vi.mocked(window.openrunable.listProviderProfiles).mockRejectedValueOnce(new Error('Reload failed'));
  await user.click(screen.getByRole('button', { name: 'Save connection' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Connection saved, but this page could not refresh');
  expect(screen.getByRole('status')).not.toHaveTextContent('not saved');
});
