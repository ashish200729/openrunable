import * as React from 'react';
import { cn } from '../lib/utils';

const fieldClasses =
  'w-full min-w-0 rounded-lg border border-input bg-card px-3 text-sm text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/60 focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring/15 disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-destructive';

function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input data-slot="input" className={cn(fieldClasses, 'h-10', className)} {...props} />;
}

function Select({ className, ...props }: React.ComponentProps<'select'>) {
  return <select data-slot="select" className={cn(fieldClasses, 'h-10 pr-8', className)} {...props} />;
}

export { Input, Select };
