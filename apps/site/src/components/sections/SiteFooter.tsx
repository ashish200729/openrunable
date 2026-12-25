import { Brand } from '@openrunable/ui/brand';
import { repositoryUrl, sectionLinks } from '../../lib/site';
import { Container } from '../Container';

const links = [...sectionLinks, { href: repositoryUrl, label: 'GitHub' }, { href: `${repositoryUrl}/blob/main/LICENSE`, label: 'MIT license' }];

export function SiteFooter() {
  return (
    <footer className="py-10 md:py-12">
      <Container className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <Brand />
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 md:gap-x-7">
            {links.map(({ href, label }) => (
              <li key={href}>
                <a href={href} className="flex h-11 items-center rounded-sm text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
