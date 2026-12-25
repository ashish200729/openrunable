# OpenRunable

OpenRunable is a TypeScript starter for a local-first desktop workspace with three planned products: general AI Chat, system-wide dictation (Flow), and bot-free meeting notes (Notetaker). The workspace opens without an account or network service. Chat, dictation, and recording are still templates; Flow permission setup and provider configuration are available in the desktop app.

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

The site uses the Next.js development server, usually at `http://localhost:3000`. The desktop command starts Electron Forge and the Vite renderer. No API keys, accounts, PostgreSQL server, Redis server, or Docker setup are required.

## Local data

On first launch, Electron main creates a SQLite file at `userData/data/openrunable.sqlite`. The main process owns the database; the renderer and public site have no database access. Versioned migrations hold settings, provider profiles, and encrypted provider keys. Future Chat, Flow, and Notetaker data will get feature-specific tables when those workflows are implemented.

SQLite uses WAL mode, foreign-key checks, and durable commits. The existing Flow onboarding state remains in `userData/flow-setup.json` so current user choices are preserved. If you back up the database manually, close OpenRunable first so the SQLite file and any WAL changes are consistent. The previous PostgreSQL and Redis setup is no longer used; an existing private `.env` file is left untouched.

The old PostgreSQL settings table was never connected to a product screen and is not migrated automatically. No local or remote PostgreSQL data is deleted by this change.

## Provider settings

Open **Providers** in the desktop sidebar. The overview shows language and transcription provider cards. Connected providers are listed first, with the rest available to connect. Each opens its own page to save a key, choose or enter a model, run a test, and set the default. Presets cover OpenAI, Anthropic, Gemini, OpenRouter, Groq, Mistral, DeepSeek, xAI, Together, Fireworks, Cerebras, Ollama, and Deepgram where their APIs support the relevant capability. Custom endpoints support the OpenAI-compatible format and must expose a working model list. Remote custom URLs require HTTPS; localhost may use HTTP.

Save first checks provider access and loads a compatible model list. Invalid keys and failed endpoints are not saved, and a failed edit preserves the previous connection. Older saved profiles remain marked **Needs verification** until checked. Keys are encrypted in Electron main using the operating system's key store and stored as ciphertext in SQLite. They are never returned through preload. If secure key storage is unavailable, saving a key fails rather than falling back to plaintext. On macOS, a consistently signed app is needed for stable Keychain behavior across updates. A language-model test sends a short prompt and may incur a provider charge; a transcription test sends only the audio file the user explicitly chooses. Test output and audio are not stored.

Configured providers are not yet connected to Chat, Flow, or Notetaker. No recording, dictation, or conversation generation is enabled by this settings page. Vercel AI Gateway is not required or used by default; its OpenAI-compatible language endpoint can be configured as a custom connection if desired.

See [provider integration notes](docs/provider-integrations.md) for supported API protocols and security boundaries.

## Checks and packaging

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run package:desktop
```

`npm run build` creates a packaged desktop application for the current OS and a static site in `apps/site/out`. `npm run package:desktop` asks Electron Forge to create the current OS installer/archive. The app icon comes from `apps/desktop/assets`. Signing and notarization are not configured in this starter.

## Repository map

| Area | Responsibility |
| --- | --- |
| `apps/desktop` | Electron main/preload processes and React screens |
| `apps/site` | Statically exported landing page for the three products |
| `packages/ui` | Shared shadcn-style components and one Tailwind theme |
| `packages/contracts` | Minimal typed desktop IPC surface |
| `docs/product` | Intent and future boundaries for Chat, Flow, and Notetaker |

See [architecture](docs/architecture.md), [product record](PRODUCT.md), and [design system](DESIGN.md). Internal packages are private npm workspaces and are linked with matching package versions through the root lockfile. Add dependencies to the owning workspace, for example `npm install some-package -w @openrunable/desktop`.

## Status

Chat, dictation, and recording actions are intentionally unavailable. Flow permission setup is available and requests an OS permission only after the user chooses to begin setup. The project is MIT licensed. OpenRunable is a working name; no public deployment or release is configured.
