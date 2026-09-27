# Starter architecture

The repository contains two apps and two shared packages. Chat, Flow, and Notetaker are **feature areas inside one desktop app**, because they will share navigation and a provider foundation while keeping different capture and processing lifecycles. There is no API server, hosted account, sync layer, provider adapter, database, or native audio module in this starter.

```mermaid
flowchart LR
    Site[Static single-page site] --> UI[Shared UI and Tailwind tokens]
    Renderer[Desktop renderer: Chat, Flow, Notetaker] --> UI
    Renderer --> Preload[Typed preload bridge]
    Preload --> Main[Electron main]
    Contracts[Desktop IPC contracts] --> Renderer
    Contracts --> Preload
    Contracts --> Main
    Main -. planned .-> Providers[User-selected AI providers]
    Main -. planned .-> Storage[Local storage]
    Main -. planned .-> Native[macOS and Windows audio integration]
```

## Dependency rules

- The site imports only shared UI. It has no Electron or desktop feature dependencies.
- The renderer imports shared UI and IPC types. It does not import Node, Electron, a provider SDK, or a future database.
- Preload exposes one named method, `getAppInfo`. It never forwards `ipcRenderer` or arbitrary channel names.
- Main validates the sending frame before answering privileged IPC. The starter denies OS permissions and new windows.
- `packages/ui` owns shared semantic tokens and shadcn source components. Apps compose them with Tailwind utilities, without app-specific CSS files.
- `packages/contracts` holds the one starter bridge type. Add new public methods only when a feature needs them.

## Future extension points

The intended local-first runtime will add provider capability adapters, local data repositories, and OS-specific audio/text insertion behind main-process services. Work that can block the window, such as transcription, belongs in a worker or utility process. Those modules should be introduced with their first real workflow and tests, rather than empty packages today.

The future product boundaries are documented separately in [Chat](product/chat.md), [Flow](product/flow.md), and [Notetaker](product/notetaker.md). Cross-device sync and a browser workspace remain undecided later products.

## Build boundaries

The root `package-lock.json` is the single source for installs. Internal dependencies use normal matching semver ranges because npm workspaces link them locally. The site uses Next.js static export, and the desktop uses Electron Forge with Vite for main, preload, and renderer builds. Forge's Vite plugin is experimental, so a successful source build alone does not qualify packaged output; macOS and Windows package smoke checks are required.
