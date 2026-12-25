import { Accessibility, Check, Mic, type LucideIcon } from 'lucide-react';
import type { FlowPermission, FlowPrivacyPane, FlowSetupState } from '@openrunable/contracts/desktop';
import { Badge } from '@openrunable/ui/badge';
import { Button } from '@openrunable/ui/button';
import { Notice } from '@openrunable/ui/notice';
import { isReady, requiredPermissions, type FlowSetup, type PermissionIssue } from './useFlowSetup';

export const permissionInfo: Record<FlowPrivacyPane, { name: string; icon: LucideIcon; reason: string }> = {
  accessibility: { name: 'Accessibility', icon: Accessibility, reason: 'Will let Flow type into the app you are using.' },
  microphone: { name: 'Microphone', icon: Mic, reason: 'Will let Flow hear you when you dictate.' },
};

export type PermissionStep = 'ready' | 'managed' | 'settings' | 'request';

/** What the user can do next. A denied permission needs system settings because the system will not ask twice. */
export function permissionStep(pane: FlowPrivacyPane, value: FlowPermission, prompted: boolean): PermissionStep {
  if (isReady(value)) return 'ready';
  if (value === 'restricted') return 'managed';
  if (value === 'denied' || (pane === 'accessibility' && prompted)) return 'settings';
  return 'request';
}

export function permissionHelp(pane: FlowPrivacyPane, value: FlowPermission, prompted: boolean): string {
  const { name, reason } = permissionInfo[pane];
  if (value === 'restricted') return `${name} access is managed by your organization. Ask your administrator to allow it.`;
  if (value === 'denied') return `${name} access is turned off. Turn it on for OpenRunable in system settings.`;
  if (pane === 'accessibility' && prompted && !isReady(value)) return 'Waiting for you to turn on OpenRunable in System Settings.';
  return reason;
}

export function IssueNotice({ issue, onOpenSettings, className }: {
  issue: PermissionIssue;
  onOpenSettings: (pane: FlowPrivacyPane) => Promise<void>;
  className?: string;
}) {
  return (
    <Notice tone="error" className={className}>
      {issue.message}
      {issue.offerSettings && (
        <Button type="button" variant="link" className="mt-1 flex h-auto p-0 text-destructive" onClick={() => void onOpenSettings(issue.pane)}>
          Open system settings
        </Button>
      )}
    </Notice>
  );
}

function PermissionRow({ pane, value, setup }: { pane: FlowPrivacyPane; value: FlowPermission; setup: FlowSetup }) {
  const { name, icon: Icon } = permissionInfo[pane];
  const step = permissionStep(pane, value, setup.prompted);
  const pending = setup.requesting === pane;
  return (
    <li className="border-t border-border px-5 py-4 first:border-t-0">
      <div className="flex min-h-9 items-center gap-3.5">
        <Icon className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-5">{name}</p>
          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{permissionHelp(pane, value, setup.prompted)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {step === 'ready' && <Badge variant="success"><Check className="size-3" aria-hidden="true" />Allowed</Badge>}
          {step === 'managed' && <Badge variant="secondary">Managed</Badge>}
          {value === 'denied' && <Badge variant="destructive">Denied</Badge>}
          {step === 'settings' && (
            <Button type="button" size="sm" variant="outline" onClick={() => void setup.openSettings(pane)}>Open system settings</Button>
          )}
          {step === 'request' && (
            <Button
              type="button"
              size="sm"
              aria-label={pending ? undefined : `Allow ${pane} access`}
              aria-disabled={setup.requesting !== null}
              className="aria-disabled:cursor-default aria-disabled:opacity-60"
              onClick={() => {
                if (!setup.requesting) void setup.request(pane);
              }}
            >
              {pending ? 'Waiting…' : 'Allow'}
            </Button>
          )}
        </div>
      </div>
      {!setup.dialogOpen && setup.issue?.pane === pane && <IssueNotice issue={setup.issue} onOpenSettings={setup.openSettings} className="mt-3" />}
    </li>
  );
}

export function PermissionRows({ state, setup }: { state: FlowSetupState; setup: FlowSetup }) {
  return (
    <ul>
      {requiredPermissions(state).map((pane) => <PermissionRow key={pane} pane={pane} value={state[pane]} setup={setup} />)}
    </ul>
  );
}

export function UnsupportedPlatform() {
  return <Notice>Flow permissions are supported on macOS and Windows. There is nothing to set up on this computer.</Notice>;
}
