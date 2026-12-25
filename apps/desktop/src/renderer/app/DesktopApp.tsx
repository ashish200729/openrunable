import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AudioLines, MessageCircle, NotebookText, PanelLeftClose, PanelLeftOpen, Plug, type LucideIcon } from 'lucide-react';
import { Brand } from '@openrunable/ui/brand';
import { Button } from '@openrunable/ui/button';
import { cn } from '@openrunable/ui/lib/utils';
import type { ProviderCapability } from '@openrunable/contracts/providers';
import { ChatScreen } from '../features/chat/ChatScreen';
import { FlowScreen } from '../features/flow/FlowScreen';
import { NotetakerScreen } from '../features/notetaker/NotetakerScreen';
import { ProviderScreen, type ProviderScreenHandle } from '../features/providers/ProviderScreen';
import { useProviders } from '../features/providers/useProviders';
import { findDefaultModel } from './DefaultModel';
import { ErrorBoundary } from './ErrorBoundary';
import { useNarrowWindow } from './useNarrowWindow';

type Feature = 'chat' | 'flow' | 'notetaker' | 'providers';

const products: { id: Feature; label: string; icon: LucideIcon; key: string }[] = [
  { id: 'chat', label: 'Chat', icon: MessageCircle, key: '1' },
  { id: 'flow', label: 'Flow', icon: AudioLines, key: '2' },
  { id: 'notetaker', label: 'Notetaker', icon: NotebookText, key: '3' },
];

const sidebarKey = 'openrunable.sidebar';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(sidebarKey) === 'collapsed';
  } catch {
    return false;
  }
}

function NavItem({ label, icon: Icon, hint, active, collapsed, onClick }: {
  label: string;
  icon: LucideIcon;
  hint: string;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      title={`${label} (${hint})`}
      onClick={onClick}
      className={cn(
        'flex h-[34px] w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[13px] font-medium transition-colors active:bg-foreground/10',
        'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
        collapsed && 'justify-center px-0',
        active ? 'bg-foreground/[0.07] font-semibold text-foreground' : 'text-foreground/75 hover:bg-foreground/[0.04] hover:text-foreground',
      )}
    >
      <Icon className="size-4 shrink-0" strokeWidth={active ? 2.1 : 1.8} aria-hidden="true" />
      <span className={collapsed ? 'sr-only' : 'truncate'}>{label}</span>
    </button>
  );
}

export function DesktopApp() {
  const [feature, setFeature] = useState<Feature>('chat');
  /** Choosing the current section again starts it over. */
  const [reselected, setReselected] = useState(0);
  const [prefersCollapsed, setPrefersCollapsed] = useState(readCollapsed);
  const narrow = useNarrowWindow();
  const collapsed = narrow || prefersCollapsed;
  const [version, setVersion] = useState('');
  const providers = useProviders();
  const profiles = providers.data?.profiles ?? (providers.failed ? 'error' : 'loading');
  const providerScreen = useRef<ProviderScreenHandle>(null);
  const content = useRef<HTMLElement>(null);
  const screenKey = `${feature}:${reselected}`;
  const shown = useRef(screenKey);
  const isMac = navigator.userAgent.includes('Macintosh');
  const hint = (key: string) => (isMac ? `⌘${key}` : `Ctrl+${key}`);

  useEffect(() => {
    window.openrunable.getAppInfo().then((info) => setVersion(`v${info.version}`), () => undefined);
  }, []);

  useLayoutEffect(() => {
    if (!content.current || shown.current === screenKey) return;
    shown.current = screenKey;
    content.current.scrollTop = 0;
    // A link inside the previous screen is gone now, so give the keyboard a place to continue from.
    if (document.activeElement === document.body) content.current.focus({ preventScroll: true });
  }, [screenKey]);

  function open(next: Feature, capability?: ProviderCapability) {
    if (providers.failed) void providers.reload();
    // Coming back to Providers continues where the user left; choosing it again returns to its first page.
    if (next === 'providers' && (feature === next || capability)) providerScreen.current?.showOverview(capability);
    if (feature === next) setReselected(reselected + 1);
    setFeature(next);
  }

  function toggleSidebar() {
    if (narrow) return;
    setPrefersCollapsed(!prefersCollapsed);
    try {
      localStorage.setItem(sidebarKey, prefersCollapsed ? 'expanded' : 'collapsed');
    } catch {
      // The sidebar still toggles; only remembering it is lost.
    }
  }

  // Subscribes on every render so the handler always sees the current screen and sidebar state.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const modifier = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
      if (!modifier || event.altKey || event.shiftKey || event.repeat || event.defaultPrevented) return;
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      const product = products.find(({ key }) => event.key === key || event.code === `Digit${key}`);
      if (product) open(product.id);
      else if (event.key === ',') open('providers');
      else if (event.key.toLowerCase() === 'b') toggleSidebar();
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const transcriptionModel = findDefaultModel(profiles, 'transcription');
  const openTranscription = () => open('providers', 'transcription');

  return (
    <div className="relative flex h-screen overflow-hidden bg-background text-foreground">
      <a
        href="#desktop-content"
        onClick={(event) => {
          event.preventDefault();
          content.current?.focus();
        }}
        className="sr-only z-10 rounded-md bg-primary text-[13px] font-semibold text-primary-foreground [-webkit-app-region:no-drag] focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <aside
        aria-label="Sidebar"
        className={cn(
          'flex shrink-0 flex-col overflow-hidden border-r border-border bg-sidebar px-3 transition-[width] duration-150 ease-out',
          collapsed ? 'w-[72px]' : 'w-60',
        )}
      >
        {/* The macOS window controls sit in this strip. Other platforms draw their own title bar. */}
        <div className={cn('shrink-0 [-webkit-app-region:drag]', isMac ? 'h-11' : 'h-2')} />
        <div className={cn('flex shrink-0 [-webkit-app-region:drag]', collapsed ? 'flex-col items-center gap-2 pt-1' : 'h-10 items-center justify-between pl-1.5')}>
          <Brand compact={collapsed} className="gap-2 [&>span]:text-[15px] [&>svg]:size-7" />
          {!narrow && <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-[34px] text-muted-foreground [-webkit-app-region:no-drag] hover:bg-foreground/[0.04] hover:text-foreground"
            aria-label={toggleLabel}
            title={`${toggleLabel} (${hint('B')})`}
            onClick={toggleSidebar}
          >
            {collapsed ? <PanelLeftOpen strokeWidth={1.8} /> : <PanelLeftClose strokeWidth={1.8} />}
          </Button>}
        </div>
        <nav aria-label="Workspace" className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto px-px pb-2 pt-4">
          <div className="space-y-0.5">
            {products.map(({ id, label, icon, key }) => (
              <NavItem key={id} label={label} icon={icon} hint={hint(key)} active={feature === id} collapsed={collapsed} onClick={() => open(id)} />
            ))}
          </div>
          <NavItem label="Providers" icon={Plug} hint={hint(',')} active={feature === 'providers'} collapsed={collapsed} onClick={() => open('providers')} />
        </nav>
        <p className={cn('shrink-0 whitespace-nowrap border-t border-border py-3 text-xs leading-4 text-muted-foreground', collapsed ? 'text-center' : 'px-2.5')}>
          {collapsed ? version || 'Preview' : [version, 'Preview'].filter(Boolean).join(' · ')}
        </p>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="h-12 shrink-0 [-webkit-app-region:drag]" />
        <main
          ref={content}
          id="desktop-content"
          tabIndex={-1}
          className="min-h-0 flex-1 scrollbar-quiet overflow-y-auto outline-none [scrollbar-gutter:stable] focus-visible:outline-none"
        >
          <ErrorBoundary key={screenKey}>
            {feature === 'chat' && <ChatScreen model={findDefaultModel(profiles, 'language')} onOpenProviders={() => open('providers', 'language')} />}
            {feature === 'flow' && <FlowScreen model={transcriptionModel} onOpenProviders={openTranscription} />}
            {feature === 'notetaker' && <NotetakerScreen model={transcriptionModel} onOpenProviders={openTranscription} />}
          </ErrorBoundary>
          {/* Stays mounted, so a save or test keeps running and typed changes survive a look at another section. */}
          <div hidden={feature !== 'providers'}>
            <ErrorBoundary><ProviderScreen ref={providerScreen} providers={providers} /></ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
}
