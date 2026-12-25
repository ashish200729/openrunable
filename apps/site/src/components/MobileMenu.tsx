'use client';

import { useRef } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { repositoryUrl, sectionLinks } from '../lib/site';

/**
 * A native popover, so opening, Escape, and tapping outside work before React loads.
 * The script only closes it once a link is chosen.
 */
export function MobileMenu() {
  const menu = useRef<HTMLElement>(null);
  const close = () => menu.current?.hidePopover();
  const linkClasses =
    'flex min-h-12 items-center justify-between border-b border-border text-base font-medium last:border-b-0 focus-visible:-outline-offset-2';

  return (
    <div className="group md:hidden">
      <button
        type="button"
        popoverTarget="mobile-menu"
        aria-label="Menu"
        className="-mr-2.5 flex size-11 items-center justify-center rounded-md transition-colors hover:bg-muted"
      >
        <Menu className="size-5 group-has-[:popover-open]:hidden" aria-hidden="true" />
        <X className="hidden size-5 group-has-[:popover-open]:block" aria-hidden="true" />
      </button>
      <nav
        ref={menu}
        id="mobile-menu"
        popover="auto"
        aria-label="Primary"
        className="inset-x-0 bottom-auto top-16 m-0 w-full max-w-none border-b border-border bg-background px-5 pb-4 pt-1 text-foreground sm:px-8 md:hidden"
      >
        {sectionLinks.map(({ href, label }) => (
          <a key={href} href={href} onClick={close} className={linkClasses}>
            {label}
          </a>
        ))}
        <a href={repositoryUrl} onClick={close} className={linkClasses}>
          GitHub <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
        </a>
      </nav>
    </div>
  );
}
