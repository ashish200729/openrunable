import * as React from 'react';
import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import { cn } from '../lib/utils';

const tones = {
  info: { icon: Info, className: 'border-border bg-secondary/60 text-foreground [&>svg]:text-muted-foreground' },
  success: { icon: CircleCheck, className: 'border-success/20 bg-success-surface text-success' },
  error: { icon: CircleAlert, className: 'border-destructive/20 bg-destructive-surface text-destructive' }
} as const;

type NoticeProps = React.ComponentProps<'div'> & { tone?: keyof typeof tones };

/** Inline feedback. Errors interrupt assistive technology; everything else is announced politely. */
function Notice({ tone = 'info', className, children, ...props }: NoticeProps) {
  const { icon: Icon, className: toneClassName } = tones[tone];
  return (
    <div
      data-slot="notice"
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm leading-5', toneClassName, className)}
      {...props}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  );
}

export { Notice };
export type NoticeTone = keyof typeof tones;
