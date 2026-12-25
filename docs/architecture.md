# Starter architecture

The repository contains two apps and two shared packages. Chat, Flow, and Notetaker are **feature areas inside one desktop app**, because they will share navigation and a provider foundation while keeping different capture and processing lifecycles. There is no API server, hosted account, sync layer, or native audio module in this starter. Flow has a small local setup service in Electron main for permission status and onboarding dismissal. A separate provider service in main handles configuration, model discovery, and explicit tests; no product screen consumes it yet.

```mermaid
flowchart LR
    Site[Static single-page site] --> UI[Shared UI and Tailwind tokens]
    Renderer[Desktop renderer: Chat, Flow, Notetaker] --> UI
    Renderer --> Preload[Typed preload bridge]
    Preload --> Main[Electron main]
    Contracts[Desktop IPC contracts] --> Renderer
    Contracts --> Preload
    Contracts --> Main
    Main --> Providers[Direct provider connections]
    Main --> Storage[Local SQLite storage]
    Main -. planned .-> Native[macOS and Windows audio integration]
```

## Dependency rules

- The site imports only shared UI. It has no Electron or desktop feature dependencies.
- The renderer imports shared UI and IPC types. It does not import Node, Electron, a provider SDK, or a future database.
- Preload exposes named app, Flow setup, and provider configuration methods. It never forwards `ipcRenderer` or arbitrary channel names, credentials, database handles, or arbitrary URLs.
- Main validates the sending frame before answering privileged IPC. It denies new windows and all web permissions except a short-lived, user-initiated, audio-only Windows Flow microphone check. macOS Flow permission prompts use `systemPreferences` in main.
- Flow onboarding dismissal and Windows microphone verification are stored in an atomic JSON file under Electron `userData`. A damaged file restarts setup instead of blocking Flow. OS permission status is read afresh; stored state is not treated as a grant.
- One copy of the app runs at a time; a second launch focuses the first. Windows installer events are handled before startup. The last window position is kept in the `settings` table and ignored if it is no longer on a connected display.
- The packaged renderer has a content security policy that allows only bundled scripts, styles, images, and fonts, and no network requests. Electron fuses disable running the app as Node, `NODE_OPTIONS`, and `--inspect`, so another program cannot borrow the app's access to saved keys. Attach debugging tools to a development build instead.
- The app makes no network request until the user connects, refreshes, or tests a provider. Chromium's spellcheck language list is cleared because it would otherwise download a dictionary from Google at every launch.
- The SQLite module lives under desktop main and stores its file beneath Electron `userData`. Migrations run transactionally at startup and reject databases created by a newer app version. Provider profiles and ciphertext live in separate tables with foreign-key cleanup. Feature data gets feature-specific repositories when implemented. No database handle or arbitrary SQL crosses preload.
- Provider adapters use fixed HTTPS endpoints for built-in services. Custom endpoints require HTTPS or loopback HTTP. Redirects are blocked, response sizes and request times are bounded, and remote error details are not passed to the renderer. Keys are encrypted by Electron `safeStorage` in main and decrypted only for an explicit provider request. The UI never receives a saved key.
- Connection saves validate provider access and a nonempty model catalog before making an atomic SQLite update. Failed new keys are discarded; failed edits retain the last saved connection. A connection that is removed or pointed elsewhere while a check is running is left as the user last set it. Each capability has exactly one default whenever any verified connection has a model. Legacy profiles are unverified until rechecked. A connection whose key is later rejected becomes unverified and stops being the default.
- The renderer loads provider data once, in the shell. The Providers screen stays mounted while another section is shown, so a running save or test is never repeated or lost.
- `packages/ui` owns shared semantic tokens and shadcn source components. Apps compose them with Tailwind utilities, without app-specific CSS files.
- `packages/contracts` holds the one starter bridge type. Add new public methods only when a feature needs them.

## Future extension points

The intended local-first runtime will add provider capability adapters, product-specific repositories, and OS-specific audio/text insertion behind main-process services. Work that can block the window, including large SQLite queries and transcription, belongs in a worker or utility process. Those modules should be introduced with their first real workflow and tests, rather than empty packages today.

The future product boundaries are documented separately in [Chat](product/chat.md), [Flow](product/flow.md), and [Notetaker](product/notetaker.md). Cross-device sync and a browser workspace remain undecided later products.

The current provider adapters and endpoints are listed in [Provider integration](provider-integrations.md).

## Build boundaries

The root `package-lock.json` is the single source for installs. Internal dependencies use normal matching semver ranges because npm workspaces link them locally. The site uses Next.js static export, and the desktop uses Electron Forge with Vite for main, preload, and renderer builds. Forge's Vite plugin is experimental, so a successful source build alone does not qualify packaged output; macOS and Windows package smoke checks are required.
