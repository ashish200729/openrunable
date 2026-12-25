import { useEffect, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {
  ProviderCatalogItem,
  ProviderModel,
  ProviderProfile,
  SaveProviderProfileInput,
} from '@openrunable/contracts/providers';
import { ProviderScreen, type ProviderScreenHandle } from './ProviderScreen';
import { useProviders } from './useProviders';

/** The screen as the shell uses it: provider data from outside, and links that open a given tab. */
function Providers({ tab }: { tab?: 'transcription' }) {
  const providers = useProviders();
  const screenRef = useRef<ProviderScreenHandle>(null);
  useEffect(() => { if (tab) screenRef.current?.showOverview(tab); }, [tab]);
  return <ProviderScreen ref={screenRef} providers={providers} />;
}

const catalog: ProviderCatalogItem[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    capabilities: ['language', 'transcription'],
    requiresKey: true,
    baseUrl: 'https://api.openai.com/v1',
  },
  {
    id: 'groq',
    name: 'Groq',
    capabilities: ['language', 'transcription'],
    requiresKey: true,
    baseUrl: 'https://api.groq.com/openai/v1',
  },
  {
    id: 'custom',
    name: 'Custom endpoint',
    capabilities: ['language', 'transcription'],
    requiresKey: false,
    baseUrl: null,
  },
];

const twoModels: ProviderModel[] = [
  { id: 'model-a', name: 'Model A' },
  { id: 'model-b', name: 'Model B' },
];

let saved: ProviderProfile[];
let nextId: number;

function profile(overrides: Partial<ProviderProfile> = {}): ProviderProfile {
  return {
    id: 'saved-openai',
    preset: 'openai',
    capability: 'language',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    authMode: 'bearer',
    selectedModel: 'model-a',
    models: twoModels,
    hasKey: true,
    isDefault: false,
    lastCheckedAt: 1,
    verifiedAt: 1,
    ...overrides,
  };
}

function customProfile(overrides: Partial<ProviderProfile> = {}): ProviderProfile {
  return profile({
    id: 'saved-custom',
    preset: 'custom',
    name: 'Local models',
    baseUrl: 'http://127.0.0.1:4103/v1',
    ...overrides,
  });
}

/** Behaves like the main process for the parts the screen depends on. */
function createBridge() {
  const find = (id: string) => {
    const found = saved.find((item) => item.id === id);
    if (!found) throw new Error('Provider configuration was not found');
    return found;
  };
  const replace = (next: ProviderProfile) => {
    saved = saved.some((item) => item.id === next.id)
      ? saved.map((item) => (item.id === next.id ? next : item))
      : [...saved, next];
    return next;
  };
  const hasDefault = (capability: string) =>
    saved.some((item) => item.capability === capability && item.isDefault);
  return {
    listProviderCatalog: vi.fn(async () => catalog),
    listProviderProfiles: vi.fn(async () => [...saved]),
    saveProviderProfile: vi.fn(async (input: SaveProviderProfileInput) => {
      const previous = input.id ? find(input.id) : null;
      return replace({
        ...profile({ isDefault: false, selectedModel: null, hasKey: false }),
        ...previous,
        id: previous?.id ?? `new-${nextId++}`,
        preset: input.preset,
        capability: input.capability,
        name: input.name,
        baseUrl: input.baseUrl ?? '',
        authMode: input.authMode ?? 'bearer',
        hasKey: Boolean(input.apiKey) || Boolean(previous?.hasKey),
        verifiedAt: 1,
      });
    }),
    selectProviderModel: vi.fn(async (id: string, modelId: string) => {
      const current = find(id);
      return replace({
        ...current,
        selectedModel: modelId,
        isDefault: current.isDefault || !hasDefault(current.capability),
      });
    }),
    refreshProviderModels: vi.fn(async (id: string) => find(id).models),
    setDefaultProviderProfile: vi.fn(async (id: string) => {
      const { capability } = find(id);
      saved = saved.map((item) => (
        item.capability === capability ? { ...item, isDefault: item.id === id } : item
      ));
    }),
    deleteProviderProfile: vi.fn(async (id: string) => {
      find(id);
      saved = saved.filter((item) => item.id !== id);
    }),
    testLanguageProvider: vi.fn(async () => ({ message: 'Model responded successfully', output: 'OK' })),
    testTranscriptionProvider: vi.fn(async () => ({
      message: 'Transcription request succeeded',
      output: 'Hello there',
    })),
  };
}

let bridge: ReturnType<typeof createBridge>;

/** A call that finishes when the test says so. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

const list = (name: string) => screen.findByRole('region', { name });
const row = async (section: string, name: RegExp) =>
  within(await list(section)).getByRole('button', { name });
const card = (name: string) => within(screen.getByRole('region', { name }));

beforeEach(() => {
  saved = [];
  nextId = 1;
  bridge = createBridge();
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
  };
  Object.defineProperty(window, 'openrunable', { configurable: true, value: bridge });
});

afterEach(() => cleanup());

describe('overview', () => {
  it('lists every saved connection and keeps connected presets out of the available list', async () => {
    saved = [
      profile({ isDefault: true }),
      customProfile({ selectedModel: null }),
      profile({ id: 'saved-groq', preset: 'groq', name: 'Work account', verifiedAt: null }),
    ];
    render(<Providers />);
    expect(await row('Connected', /OpenAI.*Model A.*Default.*Verified/)).toBeInTheDocument();
    expect(await row('Connected', /Local models.*Custom endpoint.*Choose a model/)).toBeInTheDocument();
    expect(await row('Connected', /Work account.*Groq.*Needs verification/)).toBeInTheDocument();
    const available = within(await list('Available')).getAllByRole('button');
    expect(available).toHaveLength(1);
    expect(available[0]).toHaveTextContent(/Custom endpoint.*Any OpenAI-compatible API/);
  });

  it('switches capability with the arrow keys and can start on transcription', async () => {
    const user = userEvent.setup();
    saved = [profile({ capability: 'transcription', name: 'Speech' })];
    render(<Providers tab="transcription" />);
    expect(await row('Connected', /Speech/)).toBeInTheDocument();
    const tab = screen.getByRole('tab', { name: 'Transcription 1 connected' });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    tab.focus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Language' })).toHaveFocus();
    expect(await screen.findByText(/No language provider yet/)).toBeInTheDocument();
  });

  it('offers a working retry instead of empty lists when loading fails', async () => {
    const user = userEvent.setup();
    bridge.listProviderProfiles.mockRejectedValueOnce(new Error('database is locked'));
    render(<Providers />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
    expect(screen.queryByRole('region', { name: 'Available' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await list('Available')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('returns to the same tab with focus on the row that was opened', async () => {
    const user = userEvent.setup();
    saved = [profile({ capability: 'transcription' }), customProfile({ capability: 'transcription' })];
    render(<Providers />);
    await user.click(await screen.findByRole('tab', { name: /Transcription/ }));
    await user.click(await row('Connected', /Local models/));
    await user.click(screen.getByRole('button', { name: 'All providers' }));
    expect(screen.getByRole('tab', { name: /Transcription/ })).toHaveAttribute('aria-selected', 'true');
    expect(await row('Connected', /Local models/)).toHaveFocus();
  });
});

describe('connecting', () => {
  it('guides a new custom connection from saving to choosing and testing a model', async () => {
    const user = userEvent.setup();
    render(<Providers />);
    await user.click(await row('Available', /Custom endpoint/));
    expect(screen.getByRole('textbox', { name: 'Connection name' })).toHaveFocus();
    await user.type(screen.getByRole('textbox', { name: 'Connection name' }), 'Local models');
    await user.type(screen.getByRole('textbox', { name: 'Base URL' }), 'http://127.0.0.1:4103/v1');
    await user.type(screen.getByLabelText('API key'), 'fake-test-key');
    await user.click(screen.getByRole('button', { name: 'Connect' }));

    const search = await screen.findByRole('searchbox', { name: /Search models/ });
    await waitFor(() => expect(search).toHaveFocus());
    expect(card('Connection').getByRole('status')).toHaveTextContent('2 models available');
    expect(screen.queryByDisplayValue('fake-test-key')).not.toBeInTheDocument();
    expect(bridge.refreshProviderModels).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Send test' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Model A/ }));
    await user.click(await screen.findByRole('button', { name: 'Send test' }));
    expect(await card('Test').findByText('OK')).toBeInTheDocument();
    expect(bridge.testLanguageProvider).toHaveBeenCalledOnce();
    expect(screen.getByText('This is the default language connection.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'All providers' }));
    expect(await row('Connected', /Local models.*Model A.*Default/)).toHaveFocus();
  });

  it('starts a built-in provider in the key field and can reveal the key', async () => {
    const user = userEvent.setup();
    render(<Providers />);
    await user.click(await row('Available', /^OpenAI/));
    const key = screen.getByLabelText('API key');
    expect(key).toHaveFocus();
    await user.keyboard('sk-test');
    expect(key).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show key' }));
    expect(key).toHaveAttribute('type', 'text');
  });

  it('shows a failed save in the connection card and keeps what was typed', async () => {
    const user = userEvent.setup();
    bridge.saveProviderProfile.mockRejectedValueOnce(
      new Error("Error invoking remote method 'providers:save': ProviderError: Secure system key storage is unavailable"),
    );
    render(<Providers tab="transcription" />);
    await user.click(await row('Available', /^OpenAI/));
    await user.type(screen.getByLabelText('API key'), 'sk-test');
    await user.click(screen.getByRole('button', { name: 'Connect' }));
    expect(await card('Connection').findByRole('alert')).toHaveTextContent(
      /^Not saved\. Secure system key storage is unavailable\.$/,
    );
    expect(screen.getByLabelText('API key')).toHaveValue('sk-test');
    await user.click(screen.getByRole('button', { name: 'All providers' }));
    expect(await screen.findByText(/No transcription provider yet/)).toBeInTheDocument();
  });

  it('reports a successful save accurately when reloading the page fails afterward', async () => {
    const user = userEvent.setup();
    render(<Providers />);
    await user.click(await row('Available', /^OpenAI/));
    await user.type(screen.getByLabelText('API key'), 'sk-test');
    bridge.listProviderProfiles.mockRejectedValueOnce(new Error('Reload failed'));
    await user.click(screen.getByRole('button', { name: 'Connect' }));
    expect(await card('Connection').findByRole('status')).toHaveTextContent(
      'Connection saved, but this page could not refresh',
    );
    expect(screen.getByRole('radio', { name: /Model A/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'All providers' }));
    expect(await row('Connected', /^OpenAI/)).toBeInTheDocument();
  });

  it('explains a missing or invalid field without calling the provider', async () => {
    const user = userEvent.setup();
    render(<Providers />);
    await user.click(await row('Available', /Custom endpoint/));
    const name = screen.getByRole('textbox', { name: 'Connection name' });
    await user.type(name, '   ');
    await user.type(screen.getByRole('textbox', { name: 'Base URL' }), 'http://provider.example/v1');
    await user.click(screen.getByRole('button', { name: 'Connect' }));
    expect(name).toHaveFocus();
    expect(name).toHaveAccessibleDescription('Enter a name for this connection.');
    expect(screen.getByRole('textbox', { name: 'Base URL' })).toHaveAccessibleDescription(/Use HTTPS/);
    expect(screen.getByLabelText('API key')).toHaveAccessibleDescription('Enter an API key.');
    expect(bridge.saveProviderProfile).not.toHaveBeenCalled();
  });

  it('does not send a typed key once authentication is switched off', async () => {
    const user = userEvent.setup();
    render(<Providers />);
    await user.click(await row('Available', /Custom endpoint/));
    await user.type(screen.getByRole('textbox', { name: 'Connection name' }), 'Local');
    await user.type(screen.getByRole('textbox', { name: 'Base URL' }), 'http://127.0.0.1:4103/v1');
    await user.type(screen.getByLabelText('API key'), 'left-over');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Authentication' }), 'none');
    await user.click(screen.getByRole('button', { name: 'Connect' }));
    await screen.findByRole('radiogroup', { name: 'Models' });
    expect(bridge.saveProviderProfile.mock.calls[0]?.[0]).not.toHaveProperty('apiKey');
  });
});

describe('a saved connection', () => {
  it('asks for a new key when the endpoint changes', async () => {
    const user = userEvent.setup();
    saved = [customProfile()];
    render(<Providers />);
    await user.click(await row('Connected', /Local models/));
    const save = screen.getByRole('button', { name: 'Save changes' });
    const url = screen.getByRole('textbox', { name: 'Base URL' });
    const key = screen.getByLabelText('API key');
    expect(save).toBeDisabled();
    expect(key).not.toBeRequired();
    await user.type(url, '/');
    expect(save).toBeDisabled();
    await user.type(url, 'beta');
    expect(key).toBeRequired();
    expect(key).toHaveAccessibleDescription(/Enter a key for this one/);
    await user.click(save);
    expect(key).toHaveAccessibleDescription('Enter an API key.');
    expect(bridge.saveProviderProfile).not.toHaveBeenCalled();
    await user.type(key, 'second-key');
    await user.click(save);
    await waitFor(() => expect(bridge.saveProviderProfile).toHaveBeenCalledWith(
      expect.objectContaining({ baseUrl: 'http://127.0.0.1:4103/v1/beta', apiKey: 'second-key' }),
    ));
  });

  it('can verify an unverified connection without any edit', async () => {
    const user = userEvent.setup();
    saved = [profile({ verifiedAt: null })];
    render(<Providers />);
    await user.click(await row('Connected', /Needs verification/));
    await user.click(screen.getByRole('button', { name: 'Verify connection' }));
    expect(await screen.findByText('Verified')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Model A/ })).toBeChecked();
  });

  it('shows a pending label only on the action that is running', async () => {
    const user = userEvent.setup();
    saved = [profile({ verifiedAt: 1 })];
    const refresh = deferred<ProviderModel[]>();
    bridge.refreshProviderModels.mockReturnValueOnce(refresh.promise);
    render(<Providers />);
    await user.click(await row('Connected', /^OpenAI/));
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(screen.getByRole('button', { name: 'Refreshing…' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send test' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove…' })).toBeDisabled();
    await act(async () => refresh.resolve(twoModels));
    expect(await card('Model').findByRole('status')).toHaveTextContent('2 models available');
    expect(screen.getByRole('button', { name: 'Send test' })).toBeEnabled();
  });

  it('never shows a late result on another connection', async () => {
    const user = userEvent.setup();
    saved = [profile(), customProfile()];
    const slowTest = deferred<{ message: string; output: string }>();
    bridge.testLanguageProvider.mockReturnValueOnce(slowTest.promise);
    render(<Providers />);
    await user.click(await row('Connected', /^OpenAI/));
    await user.click(screen.getByRole('button', { name: 'Send test' }));
    await user.click(screen.getByRole('button', { name: 'All providers' }));
    await user.click(await row('Connected', /Local models/));
    await act(async () => slowTest.resolve({ message: 'Late', output: 'From OpenAI' }));
    expect(screen.queryByText('From OpenAI')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send test' })).toBeEnabled();
  });

  it('lists a new connection that finished saving after the user left, without reopening it', async () => {
    const user = userEvent.setup();
    const check = deferred<void>();
    const save = bridge.saveProviderProfile.getMockImplementation()!;
    bridge.saveProviderProfile.mockImplementationOnce(async (input) => {
      await check.promise;
      return save(input);
    });
    render(<Providers />);
    await user.click(await row('Available', /^OpenAI/));
    await user.type(screen.getByLabelText('API key'), 'sk-test');
    await user.click(screen.getByRole('button', { name: 'Connect' }));
    await user.click(screen.getByRole('button', { name: 'All providers' }));
    await user.click(await row('Available', /Groq/));
    await act(async () => check.resolve());
    expect(screen.getByRole('heading', { name: 'Groq' })).toBeInTheDocument();
    expect(screen.getByText('Not connected')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'All providers' }));
    expect(await row('Connected', /^OpenAI/)).toBeInTheDocument();
  });

  it('drops an old test response when the model changes', async () => {
    const user = userEvent.setup();
    saved = [profile()];
    render(<Providers />);
    await user.click(await row('Connected', /^OpenAI/));
    await user.click(screen.getByRole('button', { name: 'Send test' }));
    expect(await screen.findByText('OK')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Model B/ }));
    await waitFor(() => expect(screen.getByRole('radio', { name: /Model B/ })).toBeChecked());
    expect(screen.queryByText('OK')).not.toBeInTheDocument();
  });

  it('removes a connection only after confirmation and says so', async () => {
    const user = userEvent.setup();
    saved = [profile()];
    render(<Providers />);
    await user.click(await row('Connected', /^OpenAI/));
    await user.click(screen.getByRole('button', { name: 'Remove…' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Remove OpenAI?' }));
    expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(bridge.deleteProviderProfile).not.toHaveBeenCalled();
    await user.click(dialog.getByRole('button', { name: 'Remove' }));
    expect(await screen.findByRole('status')).toHaveTextContent('OpenAI was removed');
    expect(await row('Available', /^OpenAI/)).toHaveFocus();
  });

  it('closes the dialog and shows the reason when removal fails', async () => {
    const user = userEvent.setup();
    saved = [profile()];
    bridge.deleteProviderProfile.mockRejectedValueOnce(new Error('The database is busy'));
    render(<Providers />);
    await user.click(await row('Connected', /^OpenAI/));
    await user.click(screen.getByRole('button', { name: 'Remove…' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }));
    expect(await card('Default and removal').findByRole('alert')).toHaveTextContent(
      'Not removed. The database is busy.',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('choosing a model', () => {
  const manyModels = Array.from({ length: 150 }, (_, index) => ({
    id: `model-${String(index).padStart(3, '0')}`,
    name: `Model ${String(index).padStart(3, '0')}`,
  }));

  it('reaches every model in a long catalog', async () => {
    const user = userEvent.setup();
    saved = [profile({ models: manyModels, selectedModel: 'model-140' })];
    render(<Providers />);
    await user.click(await row('Connected', /^OpenAI/));
    const rows = screen.getAllByRole('radio');
    expect(rows).toHaveLength(150);
    expect(rows[0]).toHaveTextContent('Model 140');
    expect(rows[0]).toBeChecked();
    await user.type(screen.getByRole('searchbox'), 'model-14');
    expect(await screen.findByText('10 of 150 models')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Model 149/ }));
    expect(bridge.selectProviderModel).toHaveBeenCalledWith('saved-openai', 'model-149');
  });

  it('moves focus with the arrow keys and saves only on Enter', async () => {
    const user = userEvent.setup();
    saved = [profile()];
    render(<Providers />);
    await user.click(await row('Connected', /^OpenAI/));
    screen.getByRole('radio', { name: /Model A/ }).focus();
    await user.keyboard('{Enter}');
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: /Model B/ })).toHaveFocus();
    expect(bridge.selectProviderModel).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(bridge.selectProviderModel).toHaveBeenCalledExactlyOnceWith('saved-openai', 'model-b');
  });

  it('accepts a model ID the provider does not list and shows it first', async () => {
    const user = userEvent.setup();
    saved = [profile()];
    render(<Providers />);
    await user.click(await row('Connected', /^OpenAI/));
    await user.type(screen.getByRole('searchbox'), 'model-preview');
    await user.click(await screen.findByRole('button', { name: 'Use “model-preview” as the model ID' }));
    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(3));
    const first = screen.getAllByRole('radio')[0];
    expect(first).toHaveTextContent('model-preview');
    expect(first).toBeChecked();
  });
});

describe('testing transcription', () => {
  it('rejects files the provider cannot take, then sends the chosen one', async () => {
    const user = userEvent.setup({ applyAccept: false });
    saved = [profile({ capability: 'transcription' })];
    render(<Providers tab="transcription" />);
    await user.click(await row('Connected', /^OpenAI/));
    const input = screen.getByLabelText('Audio file');
    const send = screen.getByRole('button', { name: 'Transcribe file' });
    expect(send).toBeDisabled();

    await user.upload(input, new File(['text'], 'notes.pdf'));
    expect(card('Test').getByRole('alert')).toHaveTextContent('notes.pdf is not a supported audio file');
    const large = new File(['audio'], 'meeting.wav');
    Object.defineProperty(large, 'size', { value: 10_000_001 });
    await user.upload(input, large);
    expect(card('Test').getByRole('alert')).toHaveTextContent('Choose a file up to 10 MB');
    expect(send).toBeDisabled();

    const recording = new File(['audio'], 'Voice memo.webm', { type: 'video/webm' });
    // jsdom does not implement Blob.arrayBuffer.
    recording.arrayBuffer = async () => new ArrayBuffer(5);
    await user.upload(input, recording);
    expect(card('Test').queryByRole('alert')).not.toBeInTheDocument();
    await user.click(send);
    expect(await card('Test').findByText('Hello there')).toBeInTheDocument();
    expect(bridge.testTranscriptionProvider).toHaveBeenCalledWith(
      'saved-openai',
      expect.objectContaining({ name: 'Voice memo.webm', mimeType: 'video/webm' }),
    );

    await user.click(screen.getByRole('button', { name: 'Clear Voice memo.webm' }));
    expect(send).toBeDisabled();
    expect(screen.queryByText('Hello there')).not.toBeInTheDocument();
  });
});

describe('work that outlives its page', () => {
  it('reports a failed save on the overview after the user has left', async () => {
    const user = userEvent.setup();
    const pending = deferred<ProviderProfile>();
    bridge.saveProviderProfile.mockReturnValueOnce(pending.promise);
    render(<Providers />);
    await user.click(await row('Available', /Groq/));
    await user.type(screen.getByLabelText('API key'), 'wrong{Enter}');
    await user.click(screen.getByRole('button', { name: 'All providers' }));
    await act(async () => pending.reject(new Error('The provider rejected this API key')));
    expect(await screen.findByRole('alert')).toHaveTextContent('Groq: Not saved. The provider rejected this API key.');
  });

  it('returns to a running test instead of sending a second one', async () => {
    const user = userEvent.setup();
    saved = [profile({ isDefault: true })];
    const pending = deferred<{ message: string; output: string }>();
    bridge.testLanguageProvider.mockReturnValueOnce(pending.promise);
    render(<Providers />);
    await user.click(await row('Connected', /OpenAI/));
    await user.click(screen.getByRole('button', { name: 'Send test' }));
    await user.click(screen.getByRole('button', { name: 'All providers' }));
    await user.click(await row('Connected', /OpenAI/));
    await user.click(screen.getByRole('button', { name: 'Sending…' }));
    await act(async () => pending.resolve({ message: 'Model responded successfully', output: 'Late answer' }));
    expect(await screen.findByText('Late answer')).toBeInTheDocument();
    expect(bridge.testLanguageProvider).toHaveBeenCalledOnce();
  });
});

describe('the default connection', () => {
  const pair = () => [profile({ isDefault: true }), customProfile()];
  const passDefaultToCustom = () => {
    saved = saved.map((item) => ({ ...item, isDefault: item.id === 'saved-custom' }));
  };

  it('names the next default when the current one is removed', async () => {
    const user = userEvent.setup();
    saved = pair();
    bridge.deleteProviderProfile.mockImplementationOnce(async (id) => {
      saved = saved.filter((item) => item.id !== id);
      passDefaultToCustom();
    });
    render(<Providers />);
    await user.click(await row('Connected', /OpenAI/));
    await user.click(screen.getByRole('button', { name: 'Remove…' }));
    await user.click(screen.getByRole('button', { name: 'Remove' }));
    expect(await screen.findByText('OpenAI was removed. Local models is now the default.')).toBeInTheDocument();
  });

  it('warns before an endpoint change clears the model, then names the next default', async () => {
    const user = userEvent.setup();
    saved = [customProfile({ isDefault: true, authMode: 'none', hasKey: false }), profile()];
    bridge.saveProviderProfile.mockImplementationOnce(async () => {
      const changed = { ...saved[0]!, baseUrl: 'http://127.0.0.1:5000/v1', selectedModel: null, isDefault: false };
      saved = [changed, { ...saved[1]!, isDefault: true }];
      return changed;
    });
    render(<Providers />);
    await user.click(await row('Connected', /Local models/));
    const url = screen.getByRole('textbox', { name: 'Base URL' });
    await user.clear(url);
    await user.type(url, 'http://127.0.0.1:5000/v1');
    expect(screen.getByText(/Saving clears the chosen model/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/OpenAI is now the default/)).toBeInTheDocument();
  });

  it('keeps keyboard focus in the card when its button disappears', async () => {
    const user = userEvent.setup();
    saved = [profile(), customProfile({ isDefault: true })];
    render(<Providers />);
    await user.click(await row('Connected', /OpenAI/));
    await user.click(screen.getByRole('button', { name: 'Make default' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Default' })).toHaveFocus());
  });
});

it('shows a rejected key as unverified and still says why the check failed', async () => {
  const user = userEvent.setup();
  saved = [profile({ isDefault: true })];
  bridge.refreshProviderModels.mockImplementationOnce(async () => {
    saved = [profile({ verifiedAt: null })];
    throw new Error('The provider rejected this API key');
  });
  render(<Providers />);
  await user.click(await row('Connected', /OpenAI/));
  await user.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Models not refreshed. The provider rejected this API key.');
  expect(screen.getByText('Needs verification')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Verify connection' })).toBeEnabled();
});

it('chooses a model with Enter only when the search asks for one', async () => {
  const user = userEvent.setup();
  saved = [profile({ selectedModel: null })];
  render(<Providers />);
  await user.click(await row('Connected', /OpenAI/));
  const search = screen.getByRole('searchbox');
  await user.type(search, '{Enter}{Enter}');
  expect(bridge.selectProviderModel).not.toHaveBeenCalled();
  await user.type(search, 'my-own-model{Enter}');
  await waitFor(() => expect(bridge.selectProviderModel).toHaveBeenCalledWith('saved-openai', 'my-own-model'));
});
