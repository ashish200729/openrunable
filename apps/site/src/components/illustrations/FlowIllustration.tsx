const levels = [4, 7, 12, 8, 16, 22, 14, 9, 18, 24, 15, 20, 11, 6, 13, 19, 10, 5, 8, 4];

export function FlowIllustration() {
  return (
    <div
      role="img"
      aria-label="Drawing of dictation. A message is being written in another app while a small bar at the bottom shows the voice level."
      className="relative flex min-h-[380px] flex-col overflow-hidden rounded-2xl bg-secondary px-5 pt-10 sm:px-12"
    >
      <div className="flex-1 rounded-t-lg border border-b-0 border-border bg-card px-5 pb-28 sm:px-7">
        <p className="border-b border-border py-4 text-[13px] text-muted-foreground">New message</p>
        <p className="mt-6 text-pretty text-[17px]/[28px]">
          Let’s move the review to Thursday. I’ll send the agenda the day before, and we can keep it to three
          <span className="ml-0.5 inline-block h-5 w-0.5 translate-y-1 bg-primary" />
        </p>
      </div>
      <div className="absolute bottom-8 left-1/2 flex h-12 -translate-x-1/2 items-center gap-4 rounded-full bg-primary px-5 text-primary-foreground">
        <span className="text-[13px] font-medium">Listening</span>
        <svg viewBox="0 0 98 28" className="h-7 w-[98px]" fill="currentColor">
          {levels.map((level, index) => (
            <rect key={index} x={index * 5} y={14 - level / 2} width="2.5" height={level} rx="1.25" />
          ))}
        </svg>
      </div>
    </div>
  );
}
