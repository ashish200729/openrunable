import { AudioLines, Mic } from 'lucide-react';
import { Button } from '@openrunable/ui/button';

const bars = ['h-2', 'h-4', 'h-6', 'h-8', 'h-4', 'h-10', 'h-7', 'h-12', 'h-5', 'h-9', 'h-11', 'h-6', 'h-8', 'h-4', 'h-6', 'h-2'];

export function FlowScreen() {
  return (
    <section aria-labelledby="flow-title" className="mx-auto max-w-[1210px] px-8 pb-10 pt-10 lg:px-11">
      <h1 id="flow-title" className="text-[38px] font-semibold leading-tight tracking-[-0.04em]">Flow</h1>
      <p className="mt-2 max-w-[620px] text-sm leading-7 text-muted-foreground">Dictation that will follow you into the app where you are already working.</p>
      <div className="mt-9 grid gap-6 xl:grid-cols-[minmax(0,1fr)_270px]">
        <div className="flex min-h-[570px] flex-col rounded-xl border border-border bg-secondary">
          <div className="flex h-14 items-center justify-between border-b border-border px-6"><span className="flex items-center gap-2 text-xs font-semibold"><AudioLines className="size-4" />Dictation</span><span className="text-[11px] text-muted-foreground">Microphone inactive</span></div>
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center"><div className="flex size-18 items-center justify-center rounded-full bg-primary text-primary-foreground"><Mic className="size-7" strokeWidth={1.6} /></div><div className="mt-9 flex h-12 items-center gap-1.5" aria-hidden="true">{bars.map((heightClass, index) => <span key={index} className={`w-1 rounded-full bg-primary ${heightClass}`} />)}</div><h2 className="mt-8 text-[23px] font-semibold tracking-[-0.035em]">Speak naturally.</h2><p className="mt-2 max-w-[365px] text-xs leading-6 text-muted-foreground">This waveform is illustrative. The starter does not request microphone access or capture audio.</p><Button type="button" className="mt-7 rounded-lg" disabled><Mic />Start dictation · unavailable</Button></div>
        </div>
        <aside className="border-t border-border pt-6 xl:border-t-0 xl:pt-2" aria-label="Flow roadmap"><h2 className="text-sm font-semibold">The intended flow</h2><div className="mt-7 divide-y divide-border border-y border-border text-xs leading-6"><p className="py-4">Press a configurable shortcut</p><p className="py-4">Speak into your selected provider</p><p className="py-4">Review and insert the text</p></div><p className="mt-5 text-[11px] leading-5 text-muted-foreground">Nothing is registered, recorded, or sent by this template.</p></aside>
      </div>
    </section>
  );
}
