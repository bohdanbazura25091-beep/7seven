# Telegram: design notes

- **Backend:** official Bot API over HTTPS, standard library only. User accounts (MTProto)
  are deliberately not supported: a leaked user session exposes the whole account.
- **State:** `~/.cli-anything-telegram/` holds `token` (0600) and `chats.json` (address
  book). There is no project file, so undo/redo and auto-save do not apply.
- **Token safety:** the token is part of the request URL, so all backend errors are redacted.
- **Retries:** only a 429 is retried, once, because it was certainly not delivered.
  Timeouts are not retried, to avoid duplicate messages.
- **Reading:** `updates get` and `chat discover` do not confirm updates; `--ack` does.
- **Preview:** `--dry-run` prints the exact request instead of sending it.
- `TELEGRAM_API_BASE` points the CLI at a local Bot API server (used by the tests).
