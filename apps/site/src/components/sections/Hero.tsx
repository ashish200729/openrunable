import { ArrowUpRight } from 'lucide-react';
import { buttonVariants } from '@openrunable/ui/button';
import { repositoryUrl } from '../../lib/site';
import { Container } from '../Container';
import { WorkspacePreview } from '../illustrations/WorkspacePreview';

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="pb-20 pt-14 sm:pt-20 lg:pb-28 lg:pt-22">
      <Container>
        <div className="mx-auto max-w-[860px] text-center">
          <h1 id="hero-title" className="text-balance font-display text-[40px]/[44px] tracking-[-0.025em] min-[360px]:text-[44px]/[48px] md:text-[72px]/[76px]">
            One workspace for what you think, say, and hear.
          </h1>
          <p className="mx-auto mt-6 max-w-[600px] text-balance text-base/[26px] text-muted-foreground">
            OpenRunable is an open-source desktop app for macOS and Windows. You can connect your own AI providers today. Chat, dictation, and meeting notes are being built on top of them.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <a href={repositoryUrl} className={buttonVariants({ size: 'lg' })}>
              View on GitHub <ArrowUpRight aria-hidden="true" />
            </a>
            <a href="#status" className={buttonVariants({ variant: 'link', size: 'lg', className: 'underline decoration-foreground/30 hover:decoration-foreground' })}>
              See what works today
            </a>
          </div>
        </div>
        <WorkspacePreview className="mt-14 sm:mt-16" />
      </Container>
    </section>
  );
}
