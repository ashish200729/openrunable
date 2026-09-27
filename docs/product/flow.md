# Flow

## Purpose

Flow is planned as system-wide dictation for macOS and Windows. It turns spoken words into text in the app where the user is working, through a user-selected transcription provider and optional cleanup model.

## Starter template

The desktop screen illustrates the capture state and explains the shortcut and insertion path. The microphone button is disabled; no shortcut is registered, no permission is requested, and no audio is captured. The site presents an illustrative preview.

## Future flow and boundaries

A user-visible shortcut will start local microphone capture, stream transcription, optionally clean final text, and insert it into the original focused field. A copy fallback is required when insertion fails. Dictation is a separate lifecycle from Chat; no transcript should be saved or added to a conversation without a user choice. Provider profiles must distinguish live speech-to-text from text cleanup.
