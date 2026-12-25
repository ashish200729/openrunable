import { ArrowUpRight } from 'lucide-react';
import { Brand } from '@openrunable/ui/brand';
import { repositoryUrl, sectionLinks } from '../../lib/site';
import { Container } from '../Container';
import { MobileMenu } from '../MobileMenu';

const linkClasses = 'flex h-10 items-center gap-1 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <Container className="flex h-16 items-center justify-between">
        <a href="#top" aria-label="OpenRunable, back to top" className="flex h-11 items-center rounded-md">
          <Brand />
        </a>
        <nav aria-label="Primary" className="-mr-3 hidden items-center gap-1 md:flex">
          {sectionLinks.map(({ href, label }) => (
            <a key={href} href={href} className={linkClasses}>
              {label}
            </a>
          ))}
          <a href={repositoryUrl} className={linkClasses}>
            GitHub <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        </nav>
        <MobileMenu />
      </Container>
    </header>
  );
}
