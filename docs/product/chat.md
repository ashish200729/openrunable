# Chat

## Purpose

Chat is the intended general AI workspace and the shared conversation context for later meeting questions. It will use a user-selected provider and model, with visible tool permissions and durable history.

## Starter template

The desktop screen shows a greeting and a panel that states Chat is not available yet. The panel shows the default language model from Providers, or a link to connect one. Sending, attachments, tools, and persistence are unavailable, and no controls are shown for them. The site introduces Chat as a planned capability.

## Future flow and boundaries

The user selects a provider, starts a conversation, receives streaming output, and may approve bounded tool actions. Runs and events should be stored locally so interrupted work can be explained or recovered. Provider SDK objects should be translated behind capability adapters; they should not become saved conversation records or renderer state. Flow dictations do not automatically become messages. Meeting transcripts can later be attached as explicit context.
