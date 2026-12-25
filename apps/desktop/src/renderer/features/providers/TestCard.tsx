import { useRef, useState } from 'react';
import { FileAudio, X } from 'lucide-react';
import type { ProviderCapability, ProviderProfile } from '@openrunable/contracts/providers';
import { Button } from '@openrunable/ui/button';
import { Notice } from '@openrunable/ui/notice';
import { audioAccept, audioFileProblem, formatBytes } from './audio-file';
import { ActionButton, SettingsCard, type ActionResult } from './SettingsCard';

export const testCardId = 'provider-test';

interface TestCardProps {
  capability: ProviderCapability;
  profile?: ProviderProfile;
  /** Unsaved edits change the endpoint or key, so a test would not check what the form shows. */
  accessChanged: boolean;
  busy: boolean;
  testing: boolean;
  result?: ActionResult;
  onTest: (audio: File | null) => void;
  onAudioChange: () => void;
}

export function TestCard({
  capability,
  profile,
  accessChanged,
  busy,
  testing,
  result,
  onTest,
  onAudioChange,
}: TestCardProps) {
  const [audio, setAudio] = useState<File | null>(null);
  const [audioProblem, setAudioProblem] = useState<string | null>(null);
  const transcription = capability === 'transcription';
  const blocker = testBlocker(profile, accessChanged);

  if (blocker) {
    return <SettingsCard id={testCardId} title="Test" description={blocker} result={result} />;
  }

  function changeAudio(file: File | null) {
    const problem = file && audioFileProblem(file);
    setAudioProblem(problem);
    setAudio(problem ? null : file);
    onAudioChange();
  }

  const send = (
    <ActionButton
      disabled={(busy && !testing) || (transcription && !audio)}
      pending={testing}
      pendingLabel={transcription ? 'Transcribing…' : 'Sending…'}
      onClick={() => onTest(audio)}
    >
      {transcription ? 'Transcribe file' : 'Send test'}
    </ActionButton>
  );

  return (
    <SettingsCard
      id={testCardId}
      title="Test"
      description={
        transcription
          ? 'Sends your audio file to the provider, who may charge for it. OpenRunable keeps no copy.'
          : 'Sends a short prompt. Your provider may charge a small amount.'
      }
      action={transcription ? undefined : send}
    >
      {transcription && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <AudioPicker file={audio} disabled={busy} onChange={changeAudio} />
          {send}
        </div>
      )}
      {audioProblem && <Notice tone="error" className="mt-4">{audioProblem}</Notice>}
      {result && <Notice tone={result.tone} className="mt-4">{result.message}</Notice>}
      {result?.output && (
        <figure className="mt-4">
          <figcaption className="text-xs font-medium text-muted-foreground">
            {transcription ? 'Transcript' : 'Response'}
          </figcaption>
          <blockquote
            tabIndex={0}
            className="mt-1.5 max-h-60 overflow-y-auto whitespace-pre-wrap break-words border-l-2 border-foreground/20 pl-3.5 text-sm leading-6"
          >
            {result.output}
          </blockquote>
        </figure>
      )}
    </SettingsCard>
  );
}

function testBlocker(profile: ProviderProfile | undefined, accessChanged: boolean): string | null {
  if (!profile) return 'Connect and choose a model, then check that it responds.';
  if (!profile.verifiedAt) return 'Verify the connection before you test it.';
  if (accessChanged) return 'Save your connection changes before you test them.';
  if (!profile.selectedModel) return 'Choose a model, then check that it responds.';
  return null;
}

interface AudioPickerProps {
  file: File | null;
  disabled: boolean;
  onChange: (file: File | null) => void;
}

function AudioPicker({ file, disabled, onChange }: AudioPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="flex min-w-0 items-center gap-3">
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={audioAccept}
        aria-label="Audio file"
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          // Emptied so that choosing the same file again still counts as a change.
          event.target.value = '';
          if (chosen) onChange(chosen);
        }}
      />
      <Button
        ref={chooseRef}
        type="button"
        variant="outline"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        <FileAudio />
        {file ? 'Change file' : 'Choose audio file'}
      </Button>
      {file ? (
        <>
          <span className="min-w-0 truncate text-[13px] font-medium" title={file.name}>
            {file.name}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(file.size)}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-ml-2 size-7 text-muted-foreground"
            aria-label={`Clear ${file.name}`}
            disabled={disabled}
            onClick={() => {
              onChange(null);
              chooseRef.current?.focus();
            }}
          >
            <X />
          </Button>
        </>
      ) : (
        <span className="text-xs leading-5 text-muted-foreground">
          WAV, MP3, M4A, OGG, WebM, or FLAC up to 10 MB
        </span>
      )}
    </div>
  );
}
