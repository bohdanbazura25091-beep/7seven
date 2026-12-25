# Tests

## Plan

- `test_core.py`: text splitting (UTF-16 limits), buttons, file kinds, chat names, token
  file permissions, JSON store.
- `test_full_e2e.py`: installed command against a local imitation of the Bot API: discover →
  alias → send, files with Cyrillic names, long text, dry-run, errors, flood wait, login, REPL.
- `live_check.py`: manual, real Telegram. Needs a token and a chat.

## Results (2026-12-25, Python 3.13, Linux, CLI_ANYTHING_FORCE_INSTALLED=1)

`23 passed in 9.18s`

## Gaps

- `live_check.py` has not been run yet: no bot token, and api.telegram.org was not reachable.
- Not run on Windows or macOS.
