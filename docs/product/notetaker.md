# Notetaker

## Purpose

Notetaker is planned as bot-free meeting capture on the user's computer. It will combine microphone and system audio, create a transcript through a user-selected provider, and make notes available to Chat.

## Starter template

The desktop screen shows a truthful empty state and future workflow. Recording is unavailable and has no button; the starter does not request microphone or screen access, store audio, or generate notes. The site shows a labeled illustration.

## Future flow and boundaries

The user explicitly starts a visible recording, with a consent reminder. Local capture should save recoverable segments before network processing. Transcription must preserve timestamps and uncertain speaker attribution. User-written notes stay separate from generated summaries, and source-linked summaries lead back to transcript segments. A meeting may later provide context to Chat, but no bot joins calls in the intended first implementation.
