import type { FlowSetupState } from '@openrunable/contracts/desktop';
import { PermissionRows, UnsupportedPlatform } from './permissions';
import type { FlowSetup } from './useFlowSetup';

const planned = [
  { name: 'Dictation shortcut', detail: 'Start and stop from any app' },
  { name: 'Recording indicator', detail: 'See when Flow is listening' },
  { name: 'Languages', detail: 'Choose what you speak and translate' },
  { name: 'Microphone', detail: 'Pick a device and check its level' },
];

export function FlowSettings({ state, setup }: { state: FlowSetupState; setup: FlowSetup }) {
  return (
    <>
      <h2 className="mt-8 text-[15px] font-semibold leading-6">Permissions</h2>
      <div className="mt-3">
        {state.platform === 'unsupported'
          ? <UnsupportedPlatform />
          : <div className="rounded-lg border border-border bg-card"><PermissionRows state={state} setup={setup} /></div>}
      </div>
      <h2 className="mt-10 text-[15px] font-semibold leading-6">Planned</h2>
      <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">These settings will appear here with dictation.</p>
      <dl className="mt-3 border-t border-border">
        {planned.map(({ name, detail }) => (
          <div key={name} className="grid gap-x-6 min-[720px]:grid-cols-[200px_minmax(0,1fr)] border-b border-border py-3 text-[13px] leading-5">
            <dt className="font-medium">{name}</dt>
            <dd className="text-muted-foreground">{detail}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
