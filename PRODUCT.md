# OpenRunable

<!-- impeccable:product-schema 1 -->

## Platform

desktop

## Stack

TypeScript, npm workspaces, Electron with React for the desktop app, and a statically exported Next.js site. The user selected this stack in the approved starter plan.

## Users

People who work on macOS or Windows and want one personal workspace for general AI assistance, dictation, and meeting notes.

## Product Purpose

OpenRunable is planned as a local-first, open-source desktop workspace with three related products: Chat, Flow-style dictation, and bot-free Notetaker. The current release demonstrates the product structure and visual experience, plus Flow permission setup and global language/transcription provider configuration. It does not yet perform Chat generation, ongoing audio capture, product transcription, or conversation persistence.

## Positioning

One desktop workspace will share a bring-your-own-provider foundation across chat, dictation, and meeting notes. Notetaker is intended to capture on the user's computer without a meeting bot.

## Operating Context

The desktop app is the primary product. A single-page public site introduces the three products and the open-source direction. Product use stays in the desktop app during the starter phase.

## Capabilities and Constraints

- Initial starter: a runnable desktop shell with three navigable templates and a static, responsive landing page.
- Future Chat: persistent general AI conversations and approved tools.
- Future Flow: system-wide microphone dictation and text insertion.
- Future Notetaker: local microphone and system-audio capture, transcript, notes, and meeting context for Chat.
- User-selected providers are the intended path for all three products. No hosted account or sync service is required for the initial personal-use product.
- Product actions in the starter must be clearly unavailable. Flow may request microphone permission only after the user starts its setup. Provider settings may make direct, user-initiated model discovery and test requests; Chat, Flow, and Notetaker do not call providers yet.
- The project uses the MIT license. No public deployment is part of this starter task.

## Brand Commitments

- Use the exact working name **OpenRunable**.
- One shared light-first theme spans desktop and site. The site may take visual cues from Runable, but copy, assets, and composition are original.
- Keep public claims tied to implemented capabilities. Do not invent testimonials, usage figures, availability, or pricing.

## Evidence on Hand

The architecture is informed by the referenced Codex research conversation and its local-first architecture RFC. There are no product screenshots, customer quotes, logos, download links, or deployed services for OpenRunable yet.

## Product Principles

1. Build a useful, local personal workspace before adding hosted services.
2. Share provider and permission foundations without merging the three product lifecycles.
3. Make unavailable capabilities explicit.
4. Keep desktop privilege behind a narrow boundary.
