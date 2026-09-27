import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, LockKeyhole, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import type { ProviderCapability, ProviderCatalogItem, ProviderProfile } from '@openrunable/contracts/providers';
import { Button } from '@openrunable/ui/button';
import { ProviderLogo } from './ProviderLogo';

interface Draft {
  name: string;
  baseUrl: string;
  authMode: ProviderProfile['authMode'];
  apiKey: string;
}

function draftFor(provider: ProviderCatalogItem, profile?: ProviderProfile): Draft {
  return {
    name: profile?.name ?? (provider.id === 'custom' ? '' : provider.name),
    baseUrl: profile?.baseUrl ?? provider.baseUrl ?? '',
    authMode: profile?.authMode ?? 'bearer',
    apiKey: '',
  };
}

function messageOf(error: unknown): string {
  if (!(error instanceof Error)) return 'The request could not be completed.';
  return error.message
    .replace(/^Error invoking remote method '[^']+': Error: /, '')
    .replace(/^Error: /, '');
}

export function ProviderDetail({ capability, provider, profiles, onBack, onChanged }: {
  capability: ProviderCapability;
  provider: ProviderCatalogItem;
  profiles: ProviderProfile[];
  onBack: () => void;
  onChanged: () => Promise<void>;
}) {
  const matching = profiles.filter((item) => item.preset === provider.id && item.capability === capability);
  const [activeId, setActiveId] = useState<string | null>(matching.find((item) => item.isDefault)?.id ?? matching[0]?.id ?? null);
  const active = matching.find((item) => item.id === activeId);
  const [draft, setDraft] = useState<Draft>(() => draftFor(provider, active));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [testOutput, setTestOutput] = useState('');
  const [modelSearch, setModelSearch] = useState('');
  const [manualModel, setManualModel] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const confirmRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = confirmRef.current;
    if (!dialog) return;
    if (confirmDelete && !dialog.open) dialog.showModal();
    if (!confirmDelete && dialog.open) dialog.close();
  }, [confirmDelete]);

  function selectProfile(profile: ProviderProfile) {
    setActiveId(profile.id);
    setDraft(draftFor(provider, profile));
    setNotice('');
    setTestOutput('');
    setModelSearch('');
    setAudioFile(null);
  }

  function newCustom() {
    setActiveId(null);
    setDraft(draftFor(provider));
    setNotice('');
    setTestOutput('');
  }

  async function saveConnection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      let saved: ProviderProfile;
      try {
        saved = await window.openrunable.saveProviderProfile({
          id: active?.id,
          preset: provider.id,
          capability,
          name: draft.name,
          baseUrl: draft.baseUrl,
          authMode: draft.authMode,
          ...(draft.apiKey ? { apiKey: draft.apiKey } : {}),
        });
      } catch (error) {
        setNotice(`${active ? 'Changes' : 'Connection'} not saved: ${messageOf(error)}`);
        return;
      }
      setActiveId(saved.id);
      setDraft(draftFor(provider, saved));
      try {
        await onChanged();
        setNotice(`Connection verified and saved. Found ${saved.models.length} models.`);
      } catch {
        setNotice('Connection saved, but this page could not refresh. Reopen Providers to see the latest state.');
      }
    }
    finally { setBusy(false); }
  }

  async function refreshModels() {
    if (!active) return;
    setBusy(true);
    setNotice('');
    try {
      let models: ProviderProfile['models'];
      try {
        models = await window.openrunable.refreshProviderModels(active.id);
      } catch (error) {
        setNotice(`Verification failed: ${messageOf(error)}`);
        return;
      }
      try {
        await onChanged();
        setNotice(`Verified. Found ${models.length} models.`);
      } catch {
        setNotice('Models refreshed, but this page could not reload. Reopen Providers to see the latest state.');
      }
    }
    finally { setBusy(false); }
  }

  async function selectModel(id: string) {
    if (!active) return;
    setBusy(true);
    setNotice('');
    try {
      await window.openrunable.selectProviderModel(active.id, id);
      await onChanged();
      setManualModel('');
      setTestOutput('');
    } catch (error) { setNotice(messageOf(error)); }
    finally { setBusy(false); }
  }

  async function setDefault() {
    if (!active) return;
    setBusy(true);
    try {
      await window.openrunable.setDefaultProviderProfile(active.id);
      await onChanged();
      setNotice(`${active.name} is now the default.`);
    } catch (error) { setNotice(messageOf(error)); }
    finally { setBusy(false); }
  }

  async function runTest() {
    if (!active) return;
    setBusy(true);
    setNotice('');
    setTestOutput('');
    try {
      const result = capability === 'language'
        ? await window.openrunable.testLanguageProvider(active.id)
        : await (async () => {
            if (!audioFile) throw new Error('Choose an audio file first');
            if (audioFile.size > 10_000_000) throw new Error('Audio must be 10 MB or smaller');
            return window.openrunable.testTranscriptionProvider(active.id, {
              name: audioFile.name,
              mimeType: audioFile.type,
              bytes: new Uint8Array(await audioFile.arrayBuffer()),
            });
          })();
      setNotice(result.message);
      setTestOutput(result.output);
    } catch (error) { setNotice(messageOf(error)); }
    finally { setBusy(false); }
  }

  async function deleteConnection() {
    if (!active) return;
    const next = matching.find((profile) => profile.id !== active.id);
    setBusy(true);
    try {
      await window.openrunable.deleteProviderProfile(active.id);
      setConfirmDelete(false);
      setActiveId(next?.id ?? null);
      setDraft(draftFor(provider, next));
      setTestOutput('');
      await onChanged();
      setNotice('Connection and stored key removed.');
    } catch (error) { setNotice(messageOf(error)); setConfirmDelete(false); }
    finally { setBusy(false); }
  }

  const visibleModels = active?.models.filter((model) => `${model.name} ${model.id}`.toLowerCase().includes(modelSearch.toLowerCase())).slice(0, 60) ?? [];
  const keyRequired = provider.requiresKey || (provider.id === 'custom' && draft.authMode !== 'none');

  return <div className="mx-auto w-full max-w-[1220px] px-8 pb-16 pt-10 text-foreground xl:px-12">
    <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><ArrowLeft className="size-4" /> All providers</button>
    <div className="mt-7 flex flex-wrap items-center gap-4"><ProviderLogo preset={provider.id} name={provider.name} size="large" /><div><div className="flex items-center gap-3"><h1 className="text-3xl font-semibold tracking-[-0.025em]">{provider.name}</h1>{active?.isDefault && <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">Default</span>}</div><p className="mt-1 text-sm text-muted-foreground">{capability === 'language' ? 'Language model connection' : 'Transcription model connection'} · {active ? active.verifiedAt ? 'Verified on this computer' : 'Needs verification' : 'Set up a connection'}</p></div></div>

    {provider.id === 'custom' && matching.length > 0 && <div className="mt-7 flex flex-wrap items-center gap-2" aria-label="Custom connections">{matching.map((profile) => <button key={profile.id} type="button" onClick={() => selectProfile(profile)} className={`rounded-full border px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-ring ${active?.id === profile.id ? 'border-foreground bg-foreground text-white' : 'border-border bg-white hover:bg-secondary'}`}>{profile.name}</button>)}<button type="button" onClick={newCustom} className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-medium hover:bg-secondary"><Plus className="size-3" /> New endpoint</button></div>}
    {provider.id !== 'custom' && matching.length > 1 && <div className="mt-7 flex flex-wrap gap-2" aria-label="Saved connections">{matching.map((profile) => <button key={profile.id} type="button" onClick={() => selectProfile(profile)} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${active?.id === profile.id ? 'border-foreground bg-foreground text-white' : 'border-border bg-white'}`}>{profile.name}</button>)}</div>}
    {notice && <p role="status" className="mt-6 rounded-lg border border-border bg-secondary/70 px-4 py-3 text-sm leading-6">{notice}</p>}

    <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-6">
        <section className="rounded-xl border border-border bg-white p-6" aria-labelledby="connection-title">
          <div className="flex items-center justify-between gap-3"><div><h2 id="connection-title" className="text-lg font-semibold">Connection</h2><p className="mt-1 text-sm text-muted-foreground">{active ? 'Update the saved details or replace the key.' : 'Set up this provider to load its models.'}</p></div><LockKeyhole className="size-4 text-muted-foreground" /></div>
          <form onSubmit={(event) => { void saveConnection(event); }} className="mt-6 space-y-5">
            <label className="block text-sm font-medium">Connection name<input required maxLength={60} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className="mt-1.5 w-full rounded-lg border border-border px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-ring" /></label>
            {provider.id === 'custom' ? <><label className="block text-sm font-medium">Base URL<input required type="url" placeholder="https://provider.example/v1" value={draft.baseUrl} onChange={(event) => setDraft({ ...draft, baseUrl: event.target.value })} className="mt-1.5 w-full rounded-lg border border-border px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-ring" /></label><p className="-mt-3 text-xs leading-5 text-muted-foreground">OpenAI-compatible API. Remote URLs require HTTPS; localhost can use HTTP.</p><label className="block text-sm font-medium">Authentication<select value={draft.authMode} onChange={(event) => setDraft({ ...draft, authMode: event.target.value as Draft['authMode'] })} className="mt-1.5 w-full rounded-lg border border-border bg-white px-3 py-2.5"><option value="bearer">Bearer token</option><option value="x-api-key">X-API-Key header</option><option value="none">No key</option></select></label></> : <div><p className="text-sm font-medium">API endpoint</p><p className="mt-1.5 break-all rounded-lg bg-secondary/60 px-3 py-2.5 font-mono text-xs text-muted-foreground">{provider.baseUrl}</p></div>}
            {keyRequired && <label className="block text-sm font-medium">API key<input type="password" autoComplete="off" required={!active?.hasKey} value={draft.apiKey} onChange={(event) => setDraft({ ...draft, apiKey: event.target.value })} placeholder={active?.hasKey ? 'Leave blank to keep the stored key' : 'Paste your API key'} className="mt-1.5 w-full rounded-lg border border-border px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-ring" /></label>}
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-[390px] text-xs leading-5 text-muted-foreground">{keyRequired ? 'We check access before saving. Your key is encrypted with this computer’s system key store.' : 'We check the endpoint before saving. No API key is required.'}</p><Button type="submit" disabled={busy}>{busy ? 'Verifying…' : active ? 'Save changes' : 'Save connection'}</Button></div>
          </form>
        </section>

        <section className="rounded-xl border border-border bg-white p-6" aria-labelledby="model-title">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="model-title" className="text-lg font-semibold">Model</h2><p className="mt-1 text-sm text-muted-foreground">Search the provider list or use an exact model ID.</p></div><Button type="button" variant="outline" size="sm" disabled={busy || !active} onClick={() => { void refreshModels(); }}><RefreshCw className="size-3.5" /> Refresh models</Button></div>
          {!active?.verifiedAt ? <p className="mt-6 rounded-lg bg-secondary/60 px-4 py-5 text-sm text-muted-foreground">Verify the connection to load and select models.</p> : <>
            {active.models.length > 0 && <div className="mt-5 rounded-lg border border-border"><label className="flex items-center gap-2 border-b border-border px-3"><Search className="size-4 text-muted-foreground" /><input type="search" aria-label="Search models" placeholder="Search available models" value={modelSearch} onChange={(event) => setModelSearch(event.target.value)} className="w-full bg-transparent py-2.5 text-sm outline-none" /></label><div className="max-h-[220px] overflow-y-auto p-1">{visibleModels.length ? visibleModels.map((model) => <button key={model.id} type="button" onClick={() => { void selectModel(model.id); }} disabled={busy} className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"><span className="min-w-0 truncate">{model.name}{model.name !== model.id && <span className="ml-2 text-xs text-muted-foreground">{model.id}</span>}</span>{active.selectedModel === model.id && <Check className="size-4 shrink-0" />}</button>) : <p className="px-3 py-4 text-sm text-muted-foreground">No models match your search.</p>}</div></div>}
            {!active.models.length && <p className="mt-5 text-sm text-muted-foreground">No models loaded yet. Refresh the list or enter an ID.</p>}
            <form onSubmit={(event) => { event.preventDefault(); void selectModel(manualModel.trim()); }} className="mt-4 flex gap-2"><input aria-label="Enter model ID manually" placeholder={active.selectedModel ?? 'Enter model ID manually'} value={manualModel} onChange={(event) => setManualModel(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-border px-3 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-ring" /><Button type="submit" variant="outline" disabled={busy || !manualModel.trim()}>Use ID</Button></form>
          </>}
        </section>
      </div>

      <aside className="space-y-6 self-start xl:sticky xl:top-6" aria-label="Provider status and test">
        <section className="rounded-xl border border-border bg-white p-5">
          <h2 className="text-sm font-semibold">Connection status</h2>
          <div className="mt-5 space-y-3 text-xs">
            <div className="grid grid-cols-[74px_minmax(0,1fr)] gap-3"><span className="text-muted-foreground">API key</span><span className="text-right font-medium">{active?.hasKey ? 'Stored securely' : keyRequired ? 'Not added' : 'Not required'}</span></div>
            <div className="grid grid-cols-[74px_minmax(0,1fr)] gap-3"><span className="text-muted-foreground">Access</span><span className="text-right font-medium">{active?.verifiedAt ? 'Verified' : 'Not verified'}</span></div>
            <div className="grid grid-cols-[74px_minmax(0,1fr)] gap-3"><span className="text-muted-foreground">Model</span><span className="truncate text-right font-medium">{active?.selectedModel ?? 'Not chosen'}</span></div>
            <div className="grid grid-cols-[74px_minmax(0,1fr)] gap-3"><span className="text-muted-foreground">Default</span><span className="text-right font-medium">{active?.isDefault ? 'Yes' : 'No'}</span></div>
          </div>
          {active && !active.isDefault && <Button type="button" variant="outline" size="sm" className="mt-5 w-full" disabled={busy || !active.verifiedAt || !active.selectedModel} onClick={() => { void setDefault(); }}>Use as default</Button>}
        </section>
        <section className="rounded-xl border border-border bg-white p-5"><h2 className="text-sm font-semibold">Test connection</h2><p className="mt-2 text-xs leading-5 text-muted-foreground">{capability === 'language' ? 'Sends a short prompt to this model. Your provider may charge for it.' : 'Sends only the audio file you choose. OpenRunable does not save it.'}</p>{capability === 'transcription' && <input type="file" accept=".wav,.mp3,.m4a,.ogg,.webm,.flac,audio/*" aria-label="Audio file for transcription test" className="mt-4 block w-full text-xs text-muted-foreground file:mb-2 file:rounded-md file:border file:border-border file:bg-white file:px-2 file:py-1.5 file:text-xs file:font-medium" onChange={(event) => setAudioFile(event.target.files?.[0] ?? null)} />}<Button type="button" className="mt-5 w-full" disabled={busy || !active?.verifiedAt || !active.selectedModel || (capability === 'transcription' && !audioFile)} onClick={() => { void runTest(); }}>{busy ? 'Checking…' : capability === 'language' ? 'Send test request' : 'Test transcription'}</Button>{testOutput && <div className="mt-4 rounded-lg bg-secondary/65 p-3"><p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Response</p><p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5">{testOutput}</p></div>}</section>
        {active && <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-2 px-1 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><Trash2 className="size-3.5" /> Remove connection</button>}
      </aside>
    </div>

    <dialog ref={confirmRef} onCancel={() => setConfirmDelete(false)} onClose={() => setConfirmDelete(false)} className="m-auto w-[min(420px,calc(100vw-48px))] rounded-xl border border-border bg-white p-6 text-foreground shadow-[0_25px_80px_-35px_rgba(17,17,17,0.3)] backdrop:bg-black/40"><h2 className="text-lg font-semibold">Remove {active?.name}?</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">The connection and its encrypted key will be removed from this computer.</p><div className="mt-7 flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button><Button type="button" disabled={busy} onClick={() => { void deleteConnection(); }}>Remove</Button></div></dialog>
  </div>;
}
