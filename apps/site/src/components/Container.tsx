import type { ReactNode } from 'react';
import { cn } from '@openrunable/ui/lib/utils';

/** The one page width: 1120px of content with 20px gutters on phones and 32px above. */
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('mx-auto w-[calc(100%-2.5rem)] max-w-[1120px] sm:w-[calc(100%-4rem)]', className)}>{children}</div>;
}
