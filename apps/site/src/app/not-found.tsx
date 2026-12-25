import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@openrunable/ui/brand';
import { buttonVariants } from '@openrunable/ui/button';
import { Container } from '../components/Container';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-border">
        <Container className="flex h-16 items-center">
          <Link href="/" aria-label="OpenRunable home" className="flex h-11 items-center rounded-md">
            <Brand />
          </Link>
        </Container>
      </header>
      <main id="main" tabIndex={-1} className="flex flex-1 items-center py-20 focus-visible:outline-none">
        <Container className="text-center">
          <p className="text-sm font-semibold text-muted-foreground">404</p>
          <h1 className="mt-4 text-balance font-display text-[44px]/[48px] tracking-[-0.025em] md:text-[56px]/[60px]">This page does not exist.</h1>
          <p className="mx-auto mt-5 max-w-[420px] text-balance text-base/[26px] text-muted-foreground">
            The address may be mistyped, or the page may have moved. Everything on this site is on the home page.
          </p>
          <Link href="/" className={buttonVariants({ size: 'lg', className: 'mt-8' })}>
            Go to the home page
          </Link>
        </Container>
      </main>
    </div>
  );
}
