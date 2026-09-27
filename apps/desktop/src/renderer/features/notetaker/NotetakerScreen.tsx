import { Headphones, NotebookTabs, Radio } from 'lucide-react';
import { Button } from '@openrunable/ui/button';

export function NotetakerScreen() {
  return (
    <section aria-labelledby="notetaker-title" className="mx-auto max-w-[1210px] px-8 pb-10 pt-10 lg:px-11">
      <h1 id="notetaker-title" className="text-[38px] font-semibold leading-tight tracking-[-0.04em]">Notetaker</h1>
      <p className="mt-2 max-w-[660px] text-sm leading-7 text-muted-foreground">Bot-free meeting capture, designed to keep useful context in your workspace.</p>
      <div className="mt-9 grid gap-6 xl:grid-cols-[minmax(0,1fr)_270px]">
        <div className="flex min-h-[570px] flex-col rounded-xl border border-border bg-white">
          <div className="flex h-14 items-center justify-between border-b border-border px-6"><span className="flex items-center gap-2 text-xs font-semibold"><NotebookTabs className="size-4" />Meetings</span><span className="text-[11px] text-muted-foreground">No recordings</span></div>
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center"><div className="flex size-12 items-center justify-center rounded-xl bg-secondary"><Headphones className="size-5" strokeWidth={1.7} /></div><h2 className="mt-6 text-[23px] font-semibold tracking-[-0.035em]">Meetings will live here.</h2><p className="mt-2 max-w-[375px] text-xs leading-6 text-muted-foreground">Recordings, transcripts, personal notes, and summaries will have a place together. Nothing has been captured yet.</p><Button type="button" className="mt-7 rounded-lg" disabled><Radio />Record a meeting · unavailable</Button></div>
          <div className="border-t border-border px-6 py-4 text-[11px] leading-5 text-muted-foreground">Recording will require a visible state and a consent reminder.</div>
        </div>
        <aside className="border-t border-border pt-6 xl:border-t-0 xl:pt-2" aria-label="Notetaker roadmap"><h2 className="text-sm font-semibold">The intended flow</h2><div className="mt-7 divide-y divide-border border-y border-border text-xs leading-6"><p className="py-4">Start a visible local recording</p><p className="py-4">Transcribe with your provider</p><p className="py-4">Review notes and ask Chat</p></div><p className="mt-5 text-[11px] leading-5 text-muted-foreground">No bot joins the call. Recording is unavailable in this template.</p></aside>
      </div>
    </section>
  );
}
