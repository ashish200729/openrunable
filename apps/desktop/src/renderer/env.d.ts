import type { DesktopBridge } from '@openrunable/contracts/desktop';

declare global {
  interface Window {
    openrunable: DesktopBridge;
  }
}

export {};
