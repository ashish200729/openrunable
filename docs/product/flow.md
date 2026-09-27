# Flow

## Purpose

Flow is planned as system-wide dictation for macOS and Windows. It turns spoken words into text in the app where the user is working, through a user-selected transcription provider and optional cleanup model.

## Current setup phase

The first visit to desktop Flow opens a two-step permission setup. macOS checks Accessibility and requests microphone access through Electron's OS APIs. Windows needs no separate Accessibility grant and performs a short audio-only microphone check when the user clicks Allow. The check stops its tracks immediately; no recording is saved or sent. Dismissal is stored locally and permission status is refreshed when the window regains focus. Flow settings shows these states, the current Free plan, and clearly unavailable future options.

Dictation remains disabled. There is no shortcut, background capture, transcription, text insertion, provider call, or audio history. The site remains an illustrative preview and is not a settings backend.

Before a public release, qualify the permission prompts in a signed and notarized macOS build and in a Windows installer. Development and unsigned macOS rebuilds can acquire different system permission identities.

## Future flow and boundaries

A user-visible shortcut will start local microphone capture, stream transcription, optionally clean final text, and insert it into the original focused field. A copy fallback is required when insertion fails. Dictation is a separate lifecycle from Chat; no transcript should be saved or added to a conversation without a user choice. Provider profiles must distinguish live speech-to-text from text cleanup.
