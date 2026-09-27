import { cn } from '../lib/utils';

interface BrandProps {
  className?: string;
  compact?: boolean;
}

export function Brand({ className, compact = false }: BrandProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 text-foreground', className)}>
      <svg className="size-8 shrink-0" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#111111" />
        <path d="M11 21.5C11 16.25 14.65 12 19.5 12C24.35 12 28 16.25 28 21.5" stroke="#F7F6F2" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M12 28H27" stroke="#F7F6F2" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="29" cy="11" r="3" fill="#F7F6F2" />
      </svg>
      {!compact && <span className="text-[17px] font-bold tracking-[-0.04em]">OpenRunable</span>}
    </span>
  );
}
