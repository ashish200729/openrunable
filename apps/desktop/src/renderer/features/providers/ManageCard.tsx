import { useEffect, useRef } from 'react';
import type { ProviderProfile } from '@openrunable/contracts/providers';
import { Button } from '@openrunable/ui/button';
import { Notice } from '@openrunable/ui/notice';
import { ActionButton, type ActionResult } from './SettingsCard';

interface ManageCardProps {
  profile: ProviderProfile;
  busy: boolean;
  settingDefault: boolean;
  removing: boolean;
  confirmingRemoval: boolean;
  result?: ActionResult;
  onSetDefault: () => void;
  onConfirmRemoval: (open: boolean) => void;
  onRemove: () => void;
}

export function ManageCard({
  profile,
  busy,
  settingDefault,
  removing,
  confirmingRemoval,
  result,
  onSetDefault,
  onConfirmRemoval,
  onRemove,
}: ManageCardProps) {
  const eligible = profile.verifiedAt !== null && profile.selectedModel !== null;
  return (
    <>
      <section
        aria-label="Default and removal"
        className="divide-y divide-border rounded-lg border border-border bg-card px-5"
      >
        <div className="flex min-h-[72px] items-center justify-between gap-4 py-4">
          <div>
            <h2 id="provider-manage-title" tabIndex={-1} className="text-[15px] font-semibold leading-6 outline-none">Default</h2>
            <p className="text-[13px] leading-5 text-muted-foreground">{defaultText(profile)}</p>
          </div>
          {!profile.isDefault && eligible && (
            <ActionButton
              variant="outline"
              size="sm"
              disabled={busy && !settingDefault}
              pending={settingDefault}
              pendingLabel="Setting…"
              onClick={onSetDefault}
            >
              Make default
            </ActionButton>
          )}
        </div>
        <div className="flex min-h-[72px] items-center justify-between gap-4 py-4">
          <div>
            <h2 className="text-[15px] font-semibold leading-6">Remove connection</h2>
            <p className="text-[13px] leading-5 text-muted-foreground">
              Deletes the saved details and key from this computer.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-destructive"
            disabled={busy}
            onClick={() => onConfirmRemoval(true)}
          >
            Remove…
          </Button>
        </div>
        {result && (
          <div className="py-4">
            <Notice tone={result.tone}>{result.message}</Notice>
          </div>
        )}
      </section>
      <RemoveDialog
        open={confirmingRemoval}
        profile={profile}
        removing={removing}
        onClose={() => onConfirmRemoval(false)}
        onRemove={onRemove}
      />
    </>
  );
}

function defaultText(profile: ProviderProfile): string {
  const kind = profile.capability === 'language' ? 'language' : 'transcription';
  if (profile.isDefault) return `This is the default ${kind} connection.`;
  if (!profile.verifiedAt) return 'Verify the connection before you make it the default.';
  if (!profile.selectedModel) return 'Choose a model before you make this the default.';
  return `Make this the default ${kind} connection.`;
}

interface RemoveDialogProps {
  open: boolean;
  profile: ProviderProfile;
  removing: boolean;
  onClose: () => void;
  onRemove: () => void;
}

function RemoveDialog({ open, profile, removing, onClose, onRemove }: RemoveDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    dialog.showModal();
    cancelRef.current?.focus();
    // Closing hands focus back to the button that opened the dialog.
    return () => dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="remove-connection-title"
      aria-describedby="remove-connection-description"
      className="m-auto w-[min(420px,calc(100vw-48px))] rounded-lg border border-border bg-card p-6 text-foreground backdrop:bg-foreground/35"
      onCancel={(event) => {
        if (removing) event.preventDefault();
      }}
      onClose={onClose}
    >
      <h2 id="remove-connection-title" className="break-words text-[15px] font-semibold leading-6">
        Remove {profile.name}?
      </h2>
      <p id="remove-connection-description" className="mt-1.5 text-sm leading-6 text-muted-foreground">
        {profile.hasKey
          ? 'The connection and its stored key will be deleted from this computer. You can connect again with a key.'
          : 'The connection will be deleted from this computer. You can connect again later.'}
        {profile.isDefault && ' Your next connection with a model, if any, becomes the default.'}
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <Button
          ref={cancelRef}
          type="button"
          variant="outline"
          disabled={removing}
          onClick={onClose}
        >
          Cancel
        </Button>
        <ActionButton
          variant="destructive"
          pending={removing}
          pendingLabel="Removing…"
          onClick={onRemove}
        >
          Remove
        </ActionButton>
      </div>
    </dialog>
  );
}
