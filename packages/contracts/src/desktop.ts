/** The only information the starter renderer can request from Electron. */
export interface DesktopAppInfo {
  name: string;
  version: string;
  stage: 'starter';
}

/** Keep this surface narrow: future privileged actions need explicit methods and validation. */
export interface DesktopBridge {
  getAppInfo(): Promise<DesktopAppInfo>;
}
