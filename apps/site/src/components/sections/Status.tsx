import { ArrowUpRight, Check, CircleDashed, type LucideIcon } from 'lucide-react';
import { repositoryUrl } from '../../lib/site';
import { Container } from '../Container';

type StatusItem = { title: string; body: string };

const worksToday: StatusItem[] = [
  { title: 'Connect providers with your own keys', body: 'Keys are encrypted with your operating system’s key store and saved on your computer.' },
  { title: 'Pick and test models', body: 'Load the models a provider offers, choose a default, and send a short test request.' },
  { title: 'Set up Flow permissions', body: 'Allow the microphone on macOS and Windows, and Accessibility on macOS, so dictation has what it needs.' }
];

const inDevelopment: StatusItem[] = [
  { title: 'Chat conversations', body: 'Sending messages, streaming replies, and saved history.' },
  { title: 'System-wide dictation', body: 'A shortcut that turns speech into text in any app.' },
  { title: 'Bot-free meeting capture', body: 'Local recording, transcripts, and notes with sources.' }
];

function StatusList({ id, title, icon: Icon, items }: { id: string; title: string; icon: LucideIcon; items: StatusItem[] }) {
  return (
    <div>
      <h3 id={id} className="border-b border-foreground pb-4 text-base font-semibold">
        {title}
      </h3>
      <ul aria-labelledby={id} className="divide-y divide-border">
        {items.map((item) => (
          <li key={item.title} className="flex gap-4 py-5">
            <Icon className="mt-[5px] size-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-base/[26px] font-semibold">{item.title}</p>
              <p className="mt-1 text-pretty text-sm/[22px] text-muted-foreground">{item.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Status() {
  return (
    <section id="status" aria-labelledby="status-title" className="py-20 lg:py-28">
      <Container>
        <h2 id="status-title" className="text-balance font-display text-[36px]/[42px] tracking-[-0.02em] md:text-[44px]/[50px]">
          What works, and what is next.
        </h2>
        <div className="mt-12 grid gap-12 md:grid-cols-2 lg:mt-14 lg:gap-20">
          <StatusList id="works-today" title="Works today" icon={Check} items={worksToday} />
          <StatusList id="in-development" title="In development" icon={CircleDashed} items={inDevelopment} />
        </div>
        <p className="mt-10 max-w-[620px] text-pretty text-base/[26px] text-muted-foreground lg:mt-12">
          There is no installer to download yet. To try the app, run it from source on macOS or Windows.{' '}
          <a
            href={`${repositoryUrl}#run-locally`}
            className="inline-flex min-h-11 items-center gap-1 rounded-sm font-semibold text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground sm:min-h-0"
          >
            Read the setup steps <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
        </p>
      </Container>
    </section>
  );
}
