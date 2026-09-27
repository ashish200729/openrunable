import { AudioLines, MessageCircleMore, Mic, NotebookTabs } from 'lucide-react';

function ChatVisual() {
  return (
    <div className="flex min-h-[370px] flex-col rounded-xl border border-border bg-secondary p-5 sm:p-7">
      <div className="flex items-center justify-between text-xs font-semibold"><span className="flex items-center gap-2"><MessageCircleMore className="size-4" />Chat</span><span className="font-medium text-muted-foreground">CONCEPT</span></div>
      <div className="mx-auto flex w-full max-w-[350px] flex-1 flex-col justify-center gap-3 py-8">
        <div className="ml-auto max-w-[275px] rounded-xl bg-[#111111] px-4 py-3 text-xs leading-5 text-[#F7F6F2]">Help me find the shape of this idea.</div>
        <div className="max-w-[305px] rounded-xl border border-border bg-white px-4 py-3 text-xs leading-5">Let’s start with the decision you need to make first.</div>
      </div>
      <div className="rounded-lg border border-border bg-white px-4 py-3 text-xs text-muted-foreground">Conversation layout · messaging unavailable</div>
    </div>
  );
}

function FlowVisual() {
  const bars = ['h-3', 'h-5', 'h-8', 'h-4', 'h-10', 'h-6', 'h-12', 'h-7', 'h-11', 'h-5', 'h-9', 'h-4', 'h-7', 'h-3'];
  return (
    <div className="flex min-h-[370px] flex-col rounded-xl border border-border bg-secondary p-5 sm:p-7">
      <div className="flex items-center justify-between text-xs font-semibold"><span className="flex items-center gap-2"><AudioLines className="size-4" />Flow</span><span className="font-medium text-muted-foreground">CONCEPT</span></div>
      <div className="flex flex-1 flex-col items-center justify-center gap-7">
        <div className="flex size-17 items-center justify-center rounded-full border border-border bg-white"><Mic className="size-6" strokeWidth={1.5} /></div>
        <div className="flex h-12 items-center gap-1.5" aria-hidden="true">{bars.map((heightClass, index) => <span key={index} className={`w-1 rounded-full bg-primary ${heightClass}`} />)}</div>
        <p className="max-w-[260px] text-center font-display text-[27px] leading-tight">Words, without breaking your stride.</p>
      </div>
      <div className="rounded-lg border border-border bg-white px-4 py-3 text-xs text-muted-foreground">Dictation layout · microphone inactive</div>
    </div>
  );
}

function NotesVisual() {
  return (
    <div className="flex min-h-[370px] flex-col rounded-xl border border-border bg-secondary p-5 sm:p-7">
      <div className="flex items-center justify-between text-xs font-semibold"><span className="flex items-center gap-2"><NotebookTabs className="size-4" />Notetaker</span><span className="font-medium text-muted-foreground">CONCEPT</span></div>
      <div className="mx-auto flex w-full max-w-[355px] flex-1 flex-col justify-center py-6">
        <div className="rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between"><span className="text-sm font-semibold">Meeting notes</span><span className="text-[10px] text-muted-foreground">Preview</span></div>
          <div className="mt-5 space-y-4">
            <div className="flex gap-3"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" /><div className="h-2 w-[88%] rounded-full bg-muted" /></div>
            <div className="flex gap-3"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" /><div className="h-2 w-[68%] rounded-full bg-muted" /></div>
            <div className="flex gap-3"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" /><div className="h-2 w-[79%] rounded-full bg-muted" /></div>
          </div>
          <div className="mt-6 border-t border-border pt-4 text-[11px] text-muted-foreground">Context for the conversation, when you choose.</div>
        </div>
      </div>
      <div className="rounded-lg border border-border bg-white px-4 py-3 text-xs text-muted-foreground">Meeting layout · recording unavailable</div>
    </div>
  );
}

const products = [
  { id: 'chat', name: 'Chat', title: 'A space for the question.', description: 'General AI conversations will become the shared place to explore an idea, use approved tools, and return to the work later.', detail: 'Planned: provider choice, history, and visible permissions.', Visual: ChatVisual },
  { id: 'flow', name: 'Flow', title: 'The right words, spoken.', description: 'System-wide dictation will help you speak naturally and place text into the app you are already using.', detail: 'Planned: a clear recording state and a safe insertion fallback.', Visual: FlowVisual },
  { id: 'notetaker', name: 'Notetaker', title: 'A meeting you can return to.', description: 'Bot-free capture on your computer will turn a conversation into notes and context you can use with Chat.', detail: 'Planned: manual recording, consent cues, and source-linked notes.', Visual: NotesVisual }
] as const;

export function Products() {
  return (
    <section id="products" className="scroll-mt-12 border-t border-border bg-white px-5 py-22 sm:px-8 lg:px-12 lg:py-28">
      <div className="mx-auto max-w-[1260px]">
        <div className="grid gap-5 border-b border-border pb-11 md:grid-cols-[1.4fr_0.6fr] md:items-end">
          <h2 className="max-w-[740px] font-display text-[clamp(2.8rem,4.5vw,4.7rem)] leading-[1.07] tracking-[-0.03em]">Three tools. One way of working.</h2>
          <p className="max-w-[310px] text-sm leading-7 text-muted-foreground md:justify-self-end">Each solves a different part of your day. They share one personal workspace.</p>
        </div>
        <div className="divide-y divide-border">
          {products.map(({ id, name, title, description, detail, Visual }, index) => (
            <article key={id} id={id} className="grid scroll-mt-20 items-center gap-10 py-15 lg:grid-cols-2 lg:gap-20 lg:py-20">
              <div className={index % 2 === 1 ? 'lg:order-2' : ''}>
                <p className="text-sm font-semibold">{name}</p>
                <h3 className="mt-5 max-w-[540px] font-display text-[clamp(2.7rem,4vw,4.3rem)] leading-[1.09] tracking-[-0.03em]">{title}</h3>
                <p className="mt-6 max-w-[450px] text-base leading-8 text-muted-foreground">{description}</p>
                <p className="mt-6 max-w-[450px] border-t border-border pt-5 text-sm leading-6 text-foreground">{detail}</p>
              </div>
              <div className={index % 2 === 1 ? 'lg:order-1' : ''}><Visual /></div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
