import { ArrowDownRight } from 'lucide-react';
import { buttonVariants } from '@openrunable/ui/button';
import { cn } from '@openrunable/ui/lib/utils';

const principles = [
  { title: 'One workspace', body: 'Chat, dictation, and meeting context are planned as connected parts of one desktop experience.' },
  { title: 'Your providers', body: 'Choose services for the capabilities you use, with clear boundaries around each connection.' },
  { title: 'Local-first', body: 'Personal work begins on your computer. Optional sync can be a separate choice later.' }
];

export function Principles() {
  return (
    <section id="principles" className="scroll-mt-12 bg-[#111110] px-5 py-22 text-[#F7F6F2] sm:px-8 lg:px-12 lg:py-28">
      <div className="mx-auto max-w-[1260px]">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20">
          <h2 className="max-w-[700px] font-display text-[clamp(3rem,5.3vw,5.7rem)] leading-[1.05] tracking-[-0.03em]">A workspace you can make your own.</h2>
          <div className="lg:pt-3"><p className="max-w-[440px] text-base leading-8 text-[#F7F6F2]/70">OpenRunable starts with a small, honest foundation. The screens are templates for a local-first product built around your provider choices.</p><a href="#status" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'mt-7 rounded-lg border-[#F7F6F2]/25 bg-transparent px-5 text-[#F7F6F2] hover:bg-[#F7F6F2]/10')}>See the project status <ArrowDownRight className="size-4" /></a></div>
        </div>
        <div className="mt-16 grid border-t border-[#F7F6F2]/25 md:grid-cols-3">
          {principles.map(({ title, body }) => <div key={title} className="border-b border-[#F7F6F2]/25 py-7 md:border-b-0 md:pr-9 md:pt-9 md:[&:not(:first-child)]:border-l md:[&:not(:first-child)]:pl-9"><h3 className="text-base font-semibold">{title}</h3><p className="mt-3 max-w-[320px] text-sm leading-7 text-[#F7F6F2]/65">{body}</p></div>)}
        </div>
      </div>
    </section>
  );
}
