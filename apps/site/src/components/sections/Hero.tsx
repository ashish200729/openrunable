import { ArrowDownRight, ArrowUpRight, AudioLines, MessageCircleMore, NotebookTabs } from 'lucide-react';
import { Brand } from '@openrunable/ui/brand';
import { buttonVariants } from '@openrunable/ui/button';
import { cn } from '@openrunable/ui/lib/utils';

function WorkspacePreview() {
  return (
    <div id="workspace" className="mx-auto w-full max-w-[1030px] scroll-mt-28" aria-label="Illustrative OpenRunable desktop workspace">
      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-[0_18px_45px_-32px_rgba(17,17,17,0.22)]">
        <div className="flex h-10 items-center justify-between border-b border-border bg-secondary/65 px-4 sm:px-5">
          <span className="flex gap-1.5" aria-hidden="true"><span className="size-2 rounded-full bg-border" /><span className="size-2 rounded-full bg-border" /><span className="size-2 rounded-full bg-border" /></span>
          <span className="text-[10px] font-semibold tracking-[0.08em] text-muted-foreground">OPENRUNABLE · CONCEPT PREVIEW</span>
          <span className="w-10" aria-hidden="true" />
        </div>
        <div className="grid min-h-[355px] grid-cols-1 sm:grid-cols-[190px_1fr]">
          <div className="hidden border-r border-border bg-[#F7F6F2] px-4 py-5 sm:block">
            <p className="mb-8 text-xs font-bold tracking-tight">OpenRunable</p>
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-2.5 rounded-lg border border-border bg-white px-3 py-2.5 font-semibold"><MessageCircleMore className="size-3.5" />Chat</div>
              <div className="flex items-center gap-2.5 px-3 py-2.5 text-muted-foreground"><AudioLines className="size-3.5" />Flow</div>
              <div className="flex items-center gap-2.5 px-3 py-2.5 text-muted-foreground"><NotebookTabs className="size-3.5" />Notetaker</div>
            </div>
          </div>
          <div className="flex flex-col px-6 py-6 sm:px-10 sm:py-8">
            <div className="flex items-center justify-between gap-4"><span className="text-xs font-semibold">Chat</span><span className="rounded-md border border-border px-2 py-1 text-[10px] font-medium text-muted-foreground">Template</span></div>
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
              <div className="flex size-10 items-center justify-center rounded-xl bg-secondary"><MessageCircleMore className="size-5" strokeWidth={1.7} /></div>
              <p className="mt-5 max-w-[420px] font-display text-[30px] leading-[1.13] tracking-[-0.025em] sm:text-[38px]">A quiet place to begin.</p>
              <p className="mt-3 max-w-[370px] text-xs leading-6 text-muted-foreground">Your conversations, dictated words, and meeting context will come together here.</p>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3 text-xs text-muted-foreground"><span>Message input coming later</span><ArrowUpRight className="size-4" aria-hidden="true" /></div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">Interface preview. AI, dictation, and recording are not active in this starter.</p>
    </div>
  );
}

export function Hero() {
  return (
    <section id="top" className="bg-background">
      <header className="border-b border-border/80">
        <div className="mx-auto flex h-[78px] max-w-[1380px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
          <a href="#top" aria-label="OpenRunable home"><Brand /></a>
          <nav aria-label="Primary" className="hidden items-center gap-2 md:flex">
            <a className="rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium transition-colors hover:bg-secondary" href="#products">Products</a>
            <a className="rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium transition-colors hover:bg-secondary" href="#principles">Approach</a>
            <a className="rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium transition-colors hover:bg-secondary" href="#status">Status</a>
          </nav>
          <a href="#products" className={cn(buttonVariants({ size: 'sm' }), 'rounded-lg px-4')}>Explore <ArrowDownRight className="size-4" /></a>
        </div>
      </header>
      <div className="mx-auto max-w-[1380px] px-5 pb-20 pt-21 sm:px-8 sm:pt-27 lg:px-12 lg:pt-31">
        <div className="mx-auto max-w-[880px] text-center">
          <h1 className="font-display text-[clamp(3.35rem,6.4vw,6.4rem)] leading-[1.02] tracking-[-0.035em]">Your work, <em className="font-normal">in one place.</em></h1>
          <p className="mx-auto mt-6 max-w-[610px] text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">A local-first desktop workspace for Chat, Flow dictation, and bot-free Notetaker. Built around your choice of provider.</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a href="#products" className={cn(buttonVariants({ size: 'lg' }), 'rounded-lg px-5')}>Explore the three tools <ArrowDownRight className="size-4" /></a>
            <a href="#workspace" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'rounded-lg px-5')}>Preview the workspace</a>
          </div>
          <p className="mt-5 text-xs leading-5 text-muted-foreground">The interface is available now. Product functionality is in development.</p>
        </div>
        <div className="mt-18 sm:mt-22"><WorkspacePreview /></div>
      </div>
    </section>
  );
}
