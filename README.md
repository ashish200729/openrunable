# OpenRunable

OpenRunable is a TypeScript starter for a local-first desktop workspace with three planned products: general AI Chat, system-wide dictation (Flow), and bot-free meeting notes (Notetaker). This repository currently contains **templates only**. It does not connect to AI providers, capture audio, send messages, or save user data.

## Requirements

- Node.js 24 and npm 11
- macOS or Windows for the desktop app

## Run locally

```bash
npm ci
npm run dev:desktop
```

In another terminal, run the single-page site:

```bash
npm run dev:site
```

The site uses the Next.js development server, usually at `http://localhost:3000`. The desktop command starts Electron Forge and the Vite renderer. No API keys or accounts are required.

## Checks and packaging

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run package:desktop
```

`npm run build` creates a packaged desktop application for the current OS and a static site in `apps/site/out`. `npm run package:desktop` asks Electron Forge to create the current OS installer/archive. Signing and notarization are not configured in this starter.

## Repository map

| Area | Responsibility |
| --- | --- |
| `apps/desktop` | Electron main/preload processes and three React screen templates |
| `apps/site` | Statically exported landing page for the three products |
| `packages/ui` | Shared shadcn-style components and one Tailwind theme |
| `packages/contracts` | Minimal typed desktop IPC surface |
| `docs/product` | Intent and future boundaries for Chat, Flow, and Notetaker |

See [architecture](docs/architecture.md), [product record](PRODUCT.md), and [design system](DESIGN.md). Internal packages are private npm workspaces and are linked with matching package versions through the root lockfile. Add dependencies to the owning workspace, for example `npm install some-package -w @openrunable/desktop`.

## Status

All product actions are intentionally unavailable. The screens show their future roles and empty states without requesting microphone or system permissions. The project is MIT licensed. OpenRunable is a working name; no public deployment or release is configured.
