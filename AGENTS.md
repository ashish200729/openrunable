# OpenRunable agent guide

This is the single repository-wide guide for coding agents. Follow the user's current task and keep work within its scope. Use `AGENTS.md` (plural, uppercase), the convention read by Codex and other coding agents.

## Project map

- `apps/desktop`: Electron main process, narrow preload bridge, and React screens for Chat, Flow, and Notetaker.
- `apps/site`: statically exported Next.js landing page. It is separate from the desktop product.
- `packages/ui`: shared shadcn-style components, Tailwind entry, fonts, and semantic theme tokens.
- `packages/contracts`: types for the desktop IPC boundary.
- `PRODUCT.md`, `DESIGN.md`, and `docs/architecture.md`: product intent, visual rules, and dependency boundaries. Read the relevant document when a task changes that area; small fixes do not require reading every document.

The current release is an interface starter. Chat does not call an AI provider; Flow and Notetaker do not capture audio. Do not make an unfinished action appear operational. Implement real behavior only when the task requests it, including the required security, persistence, and failure handling.

## Working in parallel

1. Give each agent a bounded task and file area before concurrent edits. Parallel work is useful for independent areas such as desktop screens, site content, and documentation; it is not required for small tasks.
2. In a shared checkout, inspect the current files before editing. Preserve changes made by the user or another agent. Do not reset, clean, or overwrite work you do not own.
3. Coordinate before changing shared files: root manifests and lockfile, TypeScript or lint config, `packages/ui`, `packages/contracts`, `PRODUCT.md`, `DESIGN.md`, and architecture docs. One agent owns a shared change at a time; downstream agents update their consumers after the contract is settled.
4. Serialize dependency installs so one agent updates `package-lock.json`. Use npm workspaces and the root lockfile; do not introduce another package manager.
5. When Git worktrees become available, use separate worktrees for independent branches. This folder may not be a Git repository yet, so file ownership still matters in a shared checkout.
6. End a task with the files changed, checks run, and any unverified platform or unfinished dependency. Do not claim another agent's work was validated by your checks.

## Implementation boundaries

- Use TypeScript, Node 24, npm workspaces, and Tailwind CSS. Add dependencies to the workspace that uses them.
- Keep desktop renderer code free of Node and Electron imports. Privileged actions go through named, typed preload methods with sender validation in main. Never expose raw IPC or provider secrets to the renderer.
- Keep Chat, Flow, and Notetaker feature code separate. Move code to a shared package only when there is a real second consumer.
- Keep the shared warm-neutral theme in `packages/ui/src/styles.css`. A desktop-only task should not redesign the site; a shared UI change needs checks in both consumers.
- The site uses Next.js static export. When changing Next.js behavior, consult the relevant version-matched guide in `node_modules/next/dist/docs/` instead of relying on remembered APIs.
- Do not add accounts, hosted services, sync, analytics, pricing, or external-provider calls as incidental work. Keep product and marketing copy accurate about what is currently available.

## Verification

- Run focused checks for the changed area. Common commands: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build -w @openrunable/desktop`, and `npm run build -w @openrunable/site`.
- Run `npm ci` after dependency or lockfile changes. Use `npm run package:desktop` when installer/archive packaging is affected.
- For UI changes, inspect the running screen at relevant sizes and verify keyboard, disabled, and empty states. For Electron changes, inspect the packaged app; a successful source build alone does not prove packaging works.
- Report macOS, Windows, local, and CI evidence separately. Passing a local macOS build does not establish Windows behavior.
- Keep tests tied to behavior or a real regression risk. Do not add tests that merely restate static markup or implementation details.

Do not commit, push, publish, or deploy unless the task calls for it. Preserve unrelated work and make the final handoff concise and evidence-based.
