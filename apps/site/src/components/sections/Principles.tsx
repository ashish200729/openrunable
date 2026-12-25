import { ArrowUpRight } from 'lucide-react';
import { repositoryUrl } from '../../lib/site';
import { Container } from '../Container';

const principles = [
  { title: 'Direct connections', body: 'Requests go from your computer straight to the provider you picked. There is no OpenRunable server in between.' },
  { title: 'Stored on your computer', body: 'Your settings and encrypted keys live in a local database. There is no account to create.' },
  { title: 'Open source', body: 'The code is MIT licensed. You can read exactly how your keys are handled, and change it if you disagree.' }
];

export function Principles() {
  return (
    <section id="approach" aria-labelledby="approach-title" className="bg-[#111110] py-20 text-primary-foreground lg:py-28">
      <Container>
        <h2 id="approach-title" className="max-w-[640px] text-balance font-display text-[36px]/[42px] tracking-[-0.02em] md:text-[44px]/[50px]">
          Nothing between you and your provider.
        </h2>
        <ul className="mt-12 grid gap-8 md:grid-cols-3 md:gap-10 lg:mt-16 lg:gap-16">
          {principles.map(({ title, body }) => (
            <li key={title} className="border-t border-primary-foreground/25 pt-6">
              <h3 className="text-base/[26px] font-semibold">{title}</h3>
              <p className="mt-2 text-pretty text-base/[26px] text-primary-foreground/70">{body}</p>
            </li>
          ))}
        </ul>
        <a
          href={`${repositoryUrl}/blob/main/docs/architecture.md`}
          className="mt-10 inline-flex min-h-11 items-center gap-1 rounded-sm text-base font-semibold underline decoration-primary-foreground/35 underline-offset-4 transition-colors hover:decoration-primary-foreground focus-visible:outline-primary-foreground"
        >
          Read the architecture notes <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </Container>
    </section>
  );
}
