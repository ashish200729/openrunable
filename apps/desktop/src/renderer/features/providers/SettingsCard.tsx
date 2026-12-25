import type { ComponentProps, ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@openrunable/ui/button';
import { cn } from '@openrunable/ui/lib/utils';
import { Notice, type NoticeTone } from '@openrunable/ui/notice';

/** What a card reports about the last action it started. */
export interface ActionResult {
  tone: NoticeTone;
  message: string;
  output?: string;
}

interface SettingsCardProps extends Omit<ComponentProps<'section'>, 'title'> {
  id: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  result?: ActionResult;
}

export function SettingsCard({
  id,
  title,
  description,
  action,
  result,
  className,
  children,
  ...props
}: SettingsCardProps) {
  const titleId = `${id}-title`;
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className={cn('scroll-my-4 rounded-lg border border-border bg-card p-5', className)}
      {...props}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={titleId} tabIndex={-1} className="text-[15px] font-semibold leading-6 outline-none">{title}</h2>
          {description && (
            <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
      {result && <Notice tone={result.tone} className="mt-4">{result.message}</Notice>}
    </section>
  );
}

interface ActionButtonProps extends ComponentProps<typeof Button> {
  pending: boolean;
  pendingLabel: string;
}

/** Stays focusable while its own action runs, so keyboard users keep their place. */
export function ActionButton({
  pending,
  pendingLabel,
  type = 'button',
  className,
  onClick,
  children,
  ...props
}: ActionButtonProps) {
  return (
    <Button
      type={type}
      aria-disabled={pending || undefined}
      className={cn('aria-disabled:cursor-default aria-disabled:opacity-70', className)}
      onClick={(event) => {
        if (pending) event.preventDefault();
        else onClick?.(event);
      }}
      {...props}
    >
      {pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
      {pending ? pendingLabel : children}
    </Button>
  );
}
