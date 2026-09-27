# Contributing

The starter is intentionally small. Keep a new feature inside its product area until a real second consumer needs shared code. Add cross-app UI to `packages/ui`, and add IPC methods to `packages/contracts` only with matching sender validation in Electron main and a narrow preload wrapper.

## Before a change

1. Read `PRODUCT.md`, `DESIGN.md`, and the relevant `docs/product` brief.
2. Run `npm ci` with Node 24.
3. Use Tailwind utility classes for UI styling. Change semantic tokens in `packages/ui/src/styles.css` so both apps stay consistent.
4. Do not make a template control appear functional until its complete workflow exists.
5. Run `npm run check` and smoke-check the affected app.

Comments should explain product rules, platform behavior, security boundaries, or non-obvious tradeoffs. Prefer clear names and small functions for ordinary implementation detail.

No provider key, captured audio, transcript, or other user content should enter the renderer, logs, fixtures, or committed files during future feature work.
