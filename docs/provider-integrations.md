# Local provider integration

The desktop provider page configures two independent capabilities: language models and file-based transcription tests. Chat, Flow, and Notetaker do not consume these connections yet. There is no Vercel AI Gateway or OpenRunable server in the request path.

## Supported protocols

| Protocol | Presets | Model discovery | User-initiated test |
| --- | --- | --- | --- |
| OpenAI | OpenAI | `GET /v1/models` | Responses API or file transcription |
| Anthropic | Anthropic | `GET /v1/models` | Messages API |
| Gemini | Google Gemini | `GET /v1beta/models` | `generateContent` |
| OpenAI-compatible | OpenRouter, Groq, Mistral, DeepSeek, xAI, Together, Fireworks, Cerebras, Ollama, custom | `GET /models` on the configured base URL | Chat Completions; Groq/custom can test file transcription |
| Deepgram | Deepgram | `GET /v1/models` STT entries | `POST /v1/listen` with user-selected audio |

Built-in endpoints are fixed in Electron main. A custom base URL can use HTTPS, or HTTP on loopback only. Custom endpoints must implement the relevant OpenAI-compatible endpoint and return a nonempty model list. Save validates the proposed endpoint and key before writing the profile or ciphertext; a failed edit keeps the previously saved configuration. OpenRouter and Deepgram use authenticated account endpoints because their public model lists alone cannot validate a key. Profiles saved before this rule are marked unverified by the local schema migration. Exact model IDs can still be entered manually after a connection is verified. Model catalogs are cached in local SQLite. A successful model list does not prove a model can generate or transcribe; the separate test action does that and may incur a provider charge. Audio files are read only for an explicit test request, limited to 10 MB, and are not saved.

Provider credentials are encrypted using Electron `safeStorage` in main, with no plaintext fallback. Saved keys and raw provider responses never cross the preload bridge. Changing a custom endpoint clears its old key unless a new one is supplied, preventing a saved credential from being forwarded to another host. Requests reject redirects, use bounded timeouts and response sizes, and return sanitized errors. Signing matters for stable macOS Keychain access across app updates.

The implementation follows the official [OpenAI model and audio APIs](https://platform.openai.com/docs/api-reference/models/list), [Anthropic Models and Messages APIs](https://platform.claude.com/docs/en/api/models), [Gemini models API](https://ai.google.dev/api/models), [Groq model and speech APIs](https://console.groq.com/docs/models), [Deepgram models API](https://developers.deepgram.com/reference/manage/models/list), and [Electron safeStorage guidance](https://www.electronjs.org/docs/latest/api/safe-storage). Provider APIs can change; the installed model list and an explicit test are the source of truth for a user's account.
