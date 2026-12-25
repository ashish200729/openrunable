import { FileText } from 'lucide-react';

export function ChatIllustration() {
  return (
    <div
      role="img"
      aria-label="Drawing of a chat. A question about project notes is followed by a request to read one file, with the choices Allow once and Deny."
      className="flex min-h-[380px] flex-col justify-center rounded-2xl bg-secondary px-5 py-10 sm:px-12"
    >
      <p className="ml-auto max-w-[290px] rounded-lg bg-primary px-4 py-3 text-sm/[22px] text-primary-foreground">What changed in the project notes since Monday?</p>
      <p className="mt-7 text-pretty text-sm/[22px]">I can compare the two versions. I need to read one file first.</p>
      <div className="mt-4 rounded-lg border border-border bg-card">
        <div className="flex items-center gap-3 px-4 py-4">
          <FileText className="size-5 shrink-0" strokeWidth={1.6} />
          <div className="min-w-0">
            <p className="text-sm font-semibold">Read project-notes.md</p>
            <p className="text-xs/5 text-muted-foreground">This file only, this time only</p>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x divide-border border-t border-border text-center text-[13px]">
          <span className="py-2.5 text-muted-foreground">Deny</span>
          <span className="py-2.5 font-semibold">Allow once</span>
        </div>
      </div>
    </div>
  );
}
