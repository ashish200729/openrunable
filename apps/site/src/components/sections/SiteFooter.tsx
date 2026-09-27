import { Brand } from '@openrunable/ui/brand';

export function SiteFooter() {
  return (
    <footer id="status" className="scroll-mt-12 bg-background px-5 py-15 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-[1260px]">
        <div className="flex flex-col justify-between gap-10 md:flex-row md:items-start">
          <div><Brand /><p className="mt-5 max-w-[470px] text-sm leading-7 text-muted-foreground">This is an interface starter. Provider configuration is available in the desktop app; Chat, dictation, and recording are still in development. The project is prepared under the MIT license.</p></div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-3 text-sm font-medium"><a href="#top" className="hover:underline">Back to top</a><a href="#products" className="hover:underline">Products</a><a href="#principles" className="hover:underline">Approach</a></nav>
        </div>
        <div className="mt-14 border-t border-border pt-5 text-xs text-muted-foreground">OpenRunable · Desktop and site starter · 2026</div>
      </div>
    </footer>
  );
}
