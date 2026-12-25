import { cn } from '@openrunable/ui/lib/utils';
import { Container } from '../Container';
import { ChatIllustration } from '../illustrations/ChatIllustration';
import { FlowIllustration } from '../illustrations/FlowIllustration';
import { NotetakerIllustration } from '../illustrations/NotetakerIllustration';

const products = [
  {
    id: 'chat',
    name: 'Chat',
    title: 'Talk to the model you choose.',
    description: 'Chat will use the provider and model you set as default. Conversations will be saved on your computer, and a tool will ask before it reads or changes anything.',
    Illustration: ChatIllustration
  },
  {
    id: 'flow',
    name: 'Flow',
    title: 'Dictate into the app you already have open.',
    description: 'Press a shortcut, speak, and Flow will place the text where your cursor is. If an app refuses the text, you will still be able to copy it.',
    Illustration: FlowIllustration
  },
  {
    id: 'notetaker',
    name: 'Notetaker',
    title: 'Meeting notes without a bot on the call.',
    description: 'Notetaker will record on your computer, and only after you press record. Each note will link back to the moment in the transcript it came from.',
    Illustration: NotetakerIllustration
  }
];

export function Products() {
  return (
    <section id="products" aria-labelledby="products-title" className="border-y border-border bg-card py-20 lg:py-28">
      <Container>
        <div>
          <h2 id="products-title" className="text-balance font-display text-[36px]/[42px] tracking-[-0.02em] md:text-[44px]/[50px]">
            Three tools that share one setup.
          </h2>
          <p className="mt-5 max-w-[620px] text-pretty text-base/[26px] text-muted-foreground">
            Connect your providers once, and all three will use them. The tools are still in development, so these drawings show the plan and not the current screens.
          </p>
        </div>
        <div className="mt-14 space-y-16 lg:mt-20 lg:space-y-24">
          {products.map(({ id, name, title, description, Illustration }, index) => (
            <article key={id} id={id} aria-labelledby={`${id}-title`} className="grid items-center gap-8 lg:grid-cols-[5fr_6fr] lg:gap-20 lg:even:grid-cols-[6fr_5fr]">
              <div className={cn(index % 2 === 1 && 'lg:order-2')}>
                <p className="text-sm font-semibold">{name}</p>
                <h3 id={`${id}-title`} className="mt-3 text-balance font-display text-[32px]/[38px] tracking-[-0.015em]">
                  {title}
                </h3>
                <p className="mt-4 max-w-[440px] text-pretty text-base/[26px] text-muted-foreground">{description}</p>
              </div>
              <Illustration />
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}
