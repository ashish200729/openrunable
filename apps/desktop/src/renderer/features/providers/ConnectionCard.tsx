import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { ProviderCatalogItem, ProviderProfile } from '@openrunable/contracts/providers';
import { Button } from '@openrunable/ui/button';
import { Input, Select } from '@openrunable/ui/input';
import {
  validateDraft,
  type ConnectionDraft,
  type DraftErrors,
  type DraftState,
} from './connection-draft';
import { ActionButton, SettingsCard, type ActionResult } from './SettingsCard';

const connectionCardId = 'provider-connection';

/** The first input, or the Connect button for a provider that needs no input. */
export function focusFirstField(page: HTMLElement | null) {
  page?.querySelector<HTMLElement>(`#${connectionCardId} :is(input, [type="submit"])`)?.focus();
}

interface ConnectionCardProps {
  provider: ProviderCatalogItem;
  profile?: ProviderProfile;
  draft: ConnectionDraft;
  draftState: DraftState;
  busy: boolean;
  saving: boolean;
  result?: ActionResult;
  onDraftChange: (draft: ConnectionDraft) => void;
  onSave: () => void;
}

export function ConnectionCard({
  provider,
  profile,
  draft,
  draftState,
  busy,
  saving,
  result,
  onDraftChange,
  onSave,
}: ConnectionCardProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<DraftErrors>({});
  const custom = provider.id === 'custom';
  const { dirty, usesKey, needsKey, clearsModel } = draftState;
  const canSave = dirty || !profile?.verifiedAt;

  function change(field: keyof ConnectionDraft, value: string) {
    // A problem found in one field can be solved in another: choosing "No key" settles a missing key.
    setErrors({});
    onDraftChange({ ...draft, [field]: value });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !canSave) return;
    const problems = validateDraft(draft, provider, profile);
    setErrors(problems);
    const firstProblem = (['name', 'baseUrl', 'apiKey'] as const).find((field) => problems[field]);
    if (firstProblem) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstProblem}"]`)?.focus();
      return;
    }
    onSave();
  }

  const nameField = (
    <NameField
      value={draft.name}
      error={errors.name}
      readOnly={saving}
      placeholder={custom ? 'Local models' : provider.name}
      autoFocus={!custom}
      onChange={(value) => change('name', value)}
    />
  );

  return (
    <SettingsCard
      id={connectionCardId}
      title="Connection"
      description={connectionDescription(provider, usesKey)}
      result={result}
    >
      <form ref={formRef} noValidate onSubmit={submit} className="mt-5 space-y-4">
        {custom && nameField}
        {custom && (
          <EndpointFields
            draft={draft}
            error={errors.baseUrl}
            disabled={saving}
            onChange={change}
          />
        )}
        {usesKey && (
          <KeyField
            value={draft.apiKey}
            error={errors.apiKey}
            readOnly={saving}
            required={needsKey}
            replacing={Boolean(profile?.hasKey) && !needsKey}
            hint={keyHint(profile, needsKey)}
            onChange={(value) => change('apiKey', value)}
          />
        )}
        {!custom && (
          <QuietDetails endpoint={provider.baseUrl ?? ''} name={draft.name} nameField={nameField} />
        )}
        <div className="flex items-center justify-end gap-4">
          {clearsModel && (
            <p className="min-w-0 flex-1 text-xs leading-5 text-muted-foreground">
              Saving clears the chosen model, because this endpoint may not offer it.
              {profile?.isDefault && ' Another connection may become the default.'}
            </p>
          )}
          <ActionButton
            type="submit"
            variant={canSave ? 'default' : 'outline'}
            disabled={!canSave || (busy && !saving)}
            pending={saving}
            pendingLabel={profile ? (dirty ? 'Saving…' : 'Verifying…') : 'Connecting…'}
          >
            {saveLabel(profile, dirty)}
          </ActionButton>
        </div>
      </form>
    </SettingsCard>
  );
}

function connectionDescription(provider: ProviderCatalogItem, usesKey: boolean): string {
  if (provider.id === 'ollama') {
    return 'Ollama runs on this computer and needs no key. Start it before you connect.';
  }
  return usesKey
    ? 'Your key is checked with the provider, then encrypted on this computer.'
    : 'The endpoint is checked before it is saved. No key is sent.';
}

function keyHint(profile: ProviderProfile | undefined, needsKey: boolean): string | undefined {
  if (!profile?.hasKey) return undefined;
  return needsKey
    ? 'The stored key belongs to the previous endpoint. Enter a key for this one.'
    : 'A key is stored. Leave this blank to keep it.';
}

function saveLabel(profile: ProviderProfile | undefined, dirty: boolean): string {
  if (!profile) return 'Connect';
  if (dirty) return 'Save changes';
  return profile.verifiedAt ? 'Save changes' : 'Verify connection';
}

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  children: (field: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }) => ReactNode;
}

function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium">{label}</label>
      {children({
        id,
        'aria-describedby': message ? messageId : undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {message && (
        <p
          id={messageId}
          className={`mt-1.5 text-xs leading-5 ${error ? 'text-destructive' : 'text-muted-foreground'}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}

interface NameFieldProps {
  value: string;
  error?: string;
  readOnly: boolean;
  placeholder: string;
  autoFocus: boolean;
  onChange: (value: string) => void;
}

function NameField({ value, error, readOnly, placeholder, autoFocus, onChange }: NameFieldProps) {
  return (
    <Field label="Connection name" error={error}>
      {(field) => (
        <Input
          {...field}
          name="name"
          required
          maxLength={60}
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder={placeholder}
          value={value}
          readOnly={readOnly}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}

interface EndpointFieldsProps {
  draft: ConnectionDraft;
  error?: string;
  disabled: boolean;
  onChange: (field: 'baseUrl' | 'authMode', value: string) => void;
}

function EndpointFields({ draft, error, disabled, onChange }: EndpointFieldsProps) {
  return (
    <>
      <Field
        label="Base URL"
        hint="Use HTTPS, or HTTP for an address on this computer."
        error={error}
      >
        {(field) => (
          <Input
            {...field}
            name="baseUrl"
            type="url"
            required
            maxLength={500}
            autoComplete="off"
            spellCheck={false}
            placeholder="https://provider.example/v1"
            value={draft.baseUrl}
            readOnly={disabled}
            onChange={(event) => onChange('baseUrl', event.target.value)}
          />
        )}
      </Field>
      <Field label="Authentication">
        {(field) => (
          <Select
            {...field}
            value={draft.authMode}
            disabled={disabled}
            onChange={(event) => onChange('authMode', event.target.value)}
          >
            <option value="bearer">Bearer token</option>
            <option value="x-api-key">X-API-Key header</option>
            <option value="none">No key</option>
          </Select>
        )}
      </Field>
    </>
  );
}

interface KeyFieldProps {
  value: string;
  error?: string;
  hint?: string;
  readOnly: boolean;
  required: boolean;
  replacing: boolean;
  onChange: (value: string) => void;
}

function KeyField({
  value,
  error,
  hint,
  readOnly,
  required,
  replacing,
  onChange,
}: KeyFieldProps) {
  const [visible, setVisible] = useState(false);
  // The field empties after a save. The next key typed starts hidden again.
  if (visible && !value) setVisible(false);
  const VisibilityIcon = visible ? EyeOff : Eye;
  return (
    <Field label="API key" hint={hint} error={error}>
      {(field) => (
        <div className="relative">
          <Input
            {...field}
            name="apiKey"
            type={visible ? 'text' : 'password'}
            required={required}
            maxLength={4096}
            autoComplete="off"
            spellCheck={false}
            placeholder={replacing ? 'Paste a new key to replace it' : 'Paste your API key'}
            className="pr-11"
            value={value}
            readOnly={readOnly}
            onChange={(event) => onChange(event.target.value)}
          />
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1 size-8 text-muted-foreground"
              aria-label={visible ? 'Hide key' : 'Show key'}
              onClick={() => setVisible(!visible)}
            >
              <VisibilityIcon />
            </Button>
          )}
        </div>
      )}
    </Field>
  );
}

interface QuietDetailsProps {
  endpoint: string;
  name: string;
  nameField: ReactNode;
}

/** Built-in providers rarely need these, so they stay out of the way of the key. */
function QuietDetails({ endpoint, name, nameField }: QuietDetailsProps) {
  const [renaming, setRenaming] = useState(false);
  return (
    <>
      <dl className="space-y-1 text-xs leading-6 text-muted-foreground">
        <div className="flex gap-3">
          <dt className="w-28 shrink-0">Endpoint</dt>
          <dd className="min-w-0 break-all">{endpoint}</dd>
        </div>
        {!renaming && (
          <div className="flex gap-3">
            <dt className="w-28 shrink-0">Connection name</dt>
            <dd className="flex min-w-0 items-center gap-2">
              <span className="truncate">{name}</span>
              <button
                type="button"
                className="shrink-0 rounded-sm font-medium text-foreground underline-offset-4 hover:underline"
                onClick={() => setRenaming(true)}
              >
                Rename
              </button>
            </dd>
          </div>
        )}
      </dl>
      {renaming && nameField}
    </>
  );
}
