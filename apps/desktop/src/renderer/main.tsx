import React from 'react';
import { createRoot } from 'react-dom/client';
import '@openrunable/ui/styles.css';
import { DesktopApp } from './app/DesktopApp';
import { ErrorBoundary } from './app/ErrorBoundary';

function MissingBridge() {
  return (
    <main className="flex h-screen flex-col items-center justify-center px-8 text-center">
      <h1 className="text-[28px] font-semibold leading-9 tracking-[-0.025em]">OpenRunable could not start</h1>
      <p className="mt-2 max-w-[440px] text-sm leading-6 text-muted-foreground">
        This window is not connected to the desktop app. Quit OpenRunable and open it again. If that does not help, reinstall it. Your saved settings stay on this computer.
      </p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {'openrunable' in window ? <ErrorBoundary><DesktopApp /></ErrorBoundary> : <MissingBridge />}
  </React.StrictMode>
);
