# Chat

## Purpose

Chat is the intended general AI workspace and the shared conversation context for later meeting questions. It will use a user-selected provider and model, with visible tool permissions and durable history.

## Starter template

The desktop screen shows a centered new-task composition layout, read-only composer preview, unavailable toolbar controls, and an empty recent area in the sidebar. Sending, attachments, model selection, tools, and persistence are unavailable. The site introduces Chat as a planned capability.

## Future flow and boundaries

The user selects a provider, starts a conversation, receives streaming output, and may approve bounded tool actions. Runs and events should be stored locally so interrupted work can be explained or recovered. Provider SDK objects should be translated behind capability adapters; they should not become saved conversation records or renderer state. Flow dictations do not automatically become messages. Meeting transcripts can later be attached as explicit context.
