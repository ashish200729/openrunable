import { Bot, ChevronDown, FolderOpen, Mic, Paperclip, PlugZap } from 'lucide-react';
import { Button } from '@openrunable/ui/button';

const examples = ['Research and planning', 'Writing and ideas', 'Meeting follow-up'];

export function ChatScreen() {
  return (
    <section aria-labelledby="chat-title" className="flex min-h-full flex-col bg-white px-6 pb-10">
      <div className="mx-auto flex w-full max-w-[850px] flex-1 flex-col justify-center py-12">
        <h1 id="chat-title" className="text-center text-[clamp(2rem,3.1vw,2.8rem)] font-medium leading-tight tracking-[-0.045em] text-[#5B5550]">What would you like to work on?</h1>
        <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-white">
          <div className="px-5 pt-5">
            <textarea id="chat-composer" readOnly rows={3} aria-label="Message composer preview; messaging unavailable" placeholder="Describe a task or ask a question..." className="w-full resize-none bg-transparent text-sm leading-6 text-foreground outline-none placeholder:text-[#B8B2AA]" />
            <div className="flex items-center gap-2 pb-3">
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Attachments unavailable" title="Attachments are coming later" disabled><Paperclip className="size-4" /></Button>
              <Button type="button" variant="ghost" size="sm" className="gap-1.5 px-2" aria-label="Agent selection unavailable" title="Agent selection is coming later" disabled><Bot className="size-4" />Agent<ChevronDown className="size-3.5" /></Button>
              <span className="ml-auto text-[11px] text-muted-foreground">No model connected</span>
              <Button type="button" variant="ghost" size="icon" className="size-8 rounded-full bg-secondary" aria-label="Voice input unavailable" title="Voice input is coming later" disabled><Mic className="size-4" /></Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border bg-secondary/70 px-5 py-3 text-[11px] text-muted-foreground"><span className="flex items-center gap-1.5"><FolderOpen className="size-3.5" />No project selected</span><span className="flex items-center gap-1.5"><PlugZap className="size-3.5" />Tools unavailable</span><span className="ml-auto">Composer preview</span></div>
        </div>
        <div className="mt-6 space-y-2.5" aria-label="Example task areas">
          {examples.map((example) => <div key={example} className="rounded-xl border border-border bg-[#F8F7F5] px-5 py-4 text-sm text-[#514B46]">{example}</div>)}
        </div>
        <p className="mt-5 text-center text-xs leading-5 text-muted-foreground">This is a visual preview. Messaging, files, tools, and provider connections are not active yet.</p>
      </div>
    </section>
  );
}
