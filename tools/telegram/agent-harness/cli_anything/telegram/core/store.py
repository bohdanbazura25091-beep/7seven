"""Local state: the bot token (0600) and the address book of chats."""
import json
import os
import re
from pathlib import Path

TOKEN_RE = re.compile(r"^\d+:[A-Za-z0-9_-]{30,}$")


def home():
    return Path(os.environ.get("CLI_ANYTHING_TELEGRAM_HOME")
                or Path.home() / ".cli-anything-telegram")


def load_token():
    """Return (token, source). The environment variable wins over the saved file."""
    env = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    if env:
        return env, "TELEGRAM_BOT_TOKEN"
    f = home() / "token"
    if f.exists():
        return f.read_text().strip(), str(f)
    return None, None


def save_token(token):
    home().mkdir(parents=True, exist_ok=True)
    f = home() / "token"
    fd = os.open(f, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as h:
        h.write(token)
    os.chmod(f, 0o600)
    return f


def delete_token():
    f = home() / "token"
    if f.exists():
        f.unlink()
        return True
    return False


def load_chats():
    """{chat id as string: {title, type, username, alias}}"""
    f = home() / "chats.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}


def save_chats(chats):
    home().mkdir(parents=True, exist_ok=True)
    _locked_save_json(home() / "chats.json", chats)


def _locked_save_json(path, data):
    try:
        f = open(path, "r+", encoding="utf-8")
    except FileNotFoundError:
        f = open(path, "w", encoding="utf-8")
    with f:
        try:
            import fcntl
            fcntl.flock(f.fileno(), fcntl.LOCK_EX)   # released when f closes
        except (ImportError, OSError):
            pass
        f.seek(0)
        f.truncate()
        json.dump(data, f, ensure_ascii=False, indent=2)


def resolve(target, chats):
    """Alias, numeric id or @channel -> chat id. Unknown names fail, never guess."""
    for cid, c in chats.items():
        if c.get("alias") and c["alias"].lower() == target.lower():
            return int(cid)
    if re.fullmatch(r"-?\d+", target):
        return int(target)
    if re.fullmatch(r"@\w{4,}", target):
        return target
    known = ", ".join(sorted(c["alias"] for c in chats.values() if c.get("alias"))) or "none"
    raise ValueError(f"Unknown chat '{target}'. Known names: {known}. "
                     "Use: chat discover, then chat alias NAME ID")
