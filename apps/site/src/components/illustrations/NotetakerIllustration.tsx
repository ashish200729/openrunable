import { cn } from '@openrunable/ui/lib/utils';

const notes = [
  { time: '12:04', text: 'The review moves to Thursday.' },
  { time: '12:19', text: 'The agenda goes out on Wednesday.' }
];

const transcript = [
  { time: '12:04', speaker: 'Speaker 2', text: 'If we wait until Thursday, the draft has time to settle.', linked: true },
  { time: '12:19', speaker: 'You', text: 'Then I’ll send the agenda on Wednesday.', linked: false }
];

export function NotetakerIllustration() {
  return (
    <div
      role="img"
      aria-label="Drawing of meeting notes. Each note carries the time it came from, and the matching line is marked in the transcript below."
      className="flex min-h-[380px] flex-col rounded-2xl bg-secondary p-5 sm:p-8"
    >
      <p className="font-display text-[22px]/7 tracking-[-0.01em]">Planning review</p>
      <ul className="mb-7 mt-5 space-y-3">
        {notes.map(({ time, text }, index) => (
          <li key={time} className="flex items-baseline gap-3 text-sm/[22px]">
            <span className="size-1.5 shrink-0 -translate-y-0.5 rounded-full bg-primary" />
            <span className="flex-1">{text}</span>
            <span className={cn('rounded-sm px-1.5 text-xs/5 tabular-nums', index === 0 ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>{time}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto border-t border-foreground/15 pt-6">
        <p className="text-xs font-semibold text-muted-foreground">Transcript</p>
        <div className="-mx-3 mt-3 space-y-1">
          {transcript.map(({ time, speaker, text, linked }) => (
            <div key={time} className={cn('grid grid-cols-[44px_1fr] gap-2 rounded-md px-3 py-3', linked && 'bg-card')}>
              <span className={cn('text-xs/5 tabular-nums', linked ? 'font-semibold' : 'text-muted-foreground')}>{time}</span>
              <div>
                <p className="text-xs/5 font-semibold">{speaker}</p>
                <p className="mt-0.5 text-sm/[22px]">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
