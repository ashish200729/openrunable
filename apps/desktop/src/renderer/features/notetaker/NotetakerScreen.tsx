import { NotebookText } from 'lucide-react';
import { TranscriptionModelRow, type DefaultModel } from '../../app/DefaultModel';

const planned = [
  { title: 'Record on your computer', body: 'No bot joins the call, and a recording is always visible.' },
  { title: 'Transcribe with your model', body: 'Audio goes to the transcription provider you connect.' },
  { title: 'Keep the notes together', body: 'Your own notes stay next to the transcript and summary.' },
];

export function NotetakerScreen({ model, onOpenProviders }: { model: DefaultModel; onOpenProviders: () => void }) {
  return (
    <section aria-labelledby="notetaker-title" className="mx-auto w-full max-w-[880px] px-8 pb-16 pt-6">
      <h1 id="notetaker-title" className="text-[28px] font-semibold leading-9 tracking-[-0.025em]">Notetaker</h1>
      <div className="flex flex-col items-center py-[8vh] text-center">
        <span className="flex size-12 items-center justify-center rounded-lg border border-border bg-card">
          <NotebookText className="size-5" strokeWidth={1.7} aria-hidden="true" />
        </span>
        <h2 className="mt-5 font-display text-[28px] leading-9 tracking-[-0.015em]">No meetings yet</h2>
        <p className="mt-2 max-w-[400px] text-sm leading-6 text-muted-foreground">
          Recording is not available yet. When it is, your meetings and their notes will be kept here.
        </p>
      </div>
      <TranscriptionModelRow model={model} onOpenProviders={onOpenProviders} />
      <h2 className="mt-10 text-[15px] font-semibold leading-6">How it will work</h2>
      <ol className="mt-3 grid gap-6 min-[720px]:grid-cols-3 border-t border-border pt-4">
        {planned.map(({ title, body }) => (
          <li key={title}>
            <p className="text-sm font-medium leading-5">{title}</p>
            <p className="mt-1 text-pretty text-[13px] leading-5 text-muted-foreground">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
