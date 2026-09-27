import { useEffect, useState } from 'react';
import { AudioLines, MessageCircleMore, NotebookTabs, PanelLeftClose, Plus, Search, Settings2 } from 'lucide-react';
import { Brand } from '@openrunable/ui/brand';
import { Button } from '@openrunable/ui/button';
import { ChatScreen } from '../features/chat/ChatScreen';
import { FlowScreen } from '../features/flow/FlowScreen';
import { NotetakerScreen } from '../features/notetaker/NotetakerScreen';
import { ProviderScreen } from '../features/providers/ProviderScreen';

type Feature = 'chat' | 'flow' | 'notetaker' | 'providers';

const features = [
  { id: 'chat', label: 'Chat', icon: MessageCircleMore },
  { id: 'flow', label: 'Flow', icon: AudioLines },
  { id: 'notetaker', label: 'Notetaker', icon: NotebookTabs }
] as const;

export function DesktopApp() {
  const [feature, setFeature] = useState<Feature>('chat');
  const [version, setVersion] = useState('Starter preview');
  const isMac = navigator.userAgent.includes('Macintosh');

  useEffect(() => {
    void window.openrunable.getAppInfo().then((info) => setVersion(`Starter · v${info.version}`)).catch(() => setVersion('Starter preview'));
  }, []);

  return (
    <div className="flex h-screen min-h-[680px] overflow-hidden bg-white text-foreground">
      <aside className="flex w-[250px] shrink-0 flex-col border-r border-border bg-secondary" aria-label="Workspace navigation">
        <div className={`flex h-[82px] items-end justify-between gap-2 px-4 pb-3 [-webkit-app-region:drag] ${isMac ? 'pt-11' : 'pt-3'}`}>
          <Brand compact className="[-webkit-app-region:no-drag]" />
          <div className="flex items-center gap-1 [-webkit-app-region:no-drag]">
            <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Search unavailable" title="Search is coming later" disabled><Search className="size-4" /></Button>
            <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Sidebar collapse unavailable" title="Sidebar collapse is coming later" disabled><PanelLeftClose className="size-4" /></Button>
          </div>
        </div>
        <nav aria-label="Products" className="px-2 pt-3">
          <div className="flex h-11 items-center gap-3 rounded-lg bg-[#E8E4DF] px-3 text-sm font-medium text-muted-foreground" aria-label="New task unavailable" title="New tasks are coming later"><Plus className="size-[18px]" strokeWidth={1.8} /><span>New task</span><span className="ml-auto text-[10px]">Soon</span></div>
          <div className="mt-4 space-y-1">
            {features.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={feature === id} aria-label={label} onClick={() => setFeature(id)} className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring ${feature === id ? 'bg-white font-semibold text-foreground' : 'text-[#514B46] hover:bg-white/60'}`}><Icon className="size-[17px]" strokeWidth={1.8} /><span>{label}</span></button>)}
          </div>
        </nav>
        <div className="mt-7 border-t border-border px-2 pt-5"><p className="px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Settings</p><button type="button" aria-pressed={feature === 'providers'} onClick={() => setFeature('providers')} className={`mt-2 flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring ${feature === 'providers' ? 'bg-white font-semibold text-foreground' : 'text-[#514B46] hover:bg-white/60'}`}><Settings2 className="size-[17px]" strokeWidth={1.8} /><span>Providers</span></button></div>
        <div className="mt-9 px-4"><p className="text-xs font-medium text-muted-foreground">Recent</p><p className="mt-4 text-xs leading-5 text-muted-foreground">No conversations yet</p></div>
        <div className="mt-auto border-t border-border p-3"><div className="rounded-lg border border-border bg-white/65 px-3 py-3"><p className="text-[11px] font-semibold">Starter preview</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">{version} · Product actions are still in development.</p></div></div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <header className="flex h-[70px] shrink-0 items-center justify-end px-7 [-webkit-app-region:drag]"><span className="rounded-full border border-border bg-white px-3 py-1.5 text-[11px] font-medium text-muted-foreground">{feature === 'providers' ? 'Local provider settings' : 'Local desktop preview'}</span></header>
        <main className="min-h-0 flex-1 overflow-y-auto" id="desktop-content">
          {feature === 'chat' && <ChatScreen />}
          {feature === 'flow' && <FlowScreen />}
          {feature === 'notetaker' && <NotetakerScreen />}
          {feature === 'providers' && <ProviderScreen />}
        </main>
      </div>
    </div>
  );
}
