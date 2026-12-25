"""Telegram Bot API client. Standard library only.

The bot token is part of every request URL, so it must never reach an error
message: everything raised from here goes through redact().
"""
import json
import mimetypes
import os
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

DEFAULT_BASE = "https://api.telegram.org"
MAX_UPLOAD = 50 * 1024 * 1024    # Bot API limits
MAX_WAIT = 30                    # longest flood-control pause we sit through


class TelegramError(Exception):
    def __init__(self, message, code=None):
        super().__init__(message)
        self.code = code


class Backend:
    def __init__(self, token, base=None, timeout=30):
        self.token = token
        self.base = (base or os.environ.get("TELEGRAM_API_BASE") or DEFAULT_BASE).rstrip("/")
        self.timeout = timeout

    def redact(self, text):
        return str(text).replace(self.token, "<token>")

    def _open(self, req, timeout):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            return e.read()
        except (OSError, ValueError) as e:
            reason = getattr(e, "reason", e)
            # "from None": the original traceback would show the URL with the token
            raise TelegramError(self.redact(
                f"Cannot reach {self.base}: {reason}. If this was a send, check the chat "
                "before retrying: it may have been delivered.")) from None

    def call(self, method, params=None, files=None, timeout=None):
        """Call a Bot API method. files: {field: path}."""
        params = {k: v for k, v in (params or {}).items() if v is not None}
        if files:
            body, ctype = _multipart(params, files)
        else:
            body, ctype = json.dumps(params).encode(), "application/json"
        url = f"{self.base}/bot{self.token}/{method}"
        for attempt in (1, 2):
            req = urllib.request.Request(url, data=body, headers={"Content-Type": ctype})
            raw = self._open(req, timeout or (300 if files else self.timeout))
            try:
                data = json.loads(raw)
            except ValueError:
                raise TelegramError("Unexpected non-JSON reply from the server "
                                    "(a proxy or firewall may be blocking Telegram).") from None
            if data.get("ok"):
                return data["result"]
            code = data.get("error_code")
            wait = (data.get("parameters") or {}).get("retry_after")
            # A 429 was rejected, not delivered, so repeating it cannot duplicate a message
            if code == 429 and wait and wait <= MAX_WAIT and attempt == 1:
                time.sleep(wait)
                continue
            raise TelegramError(self.redact(_explain(code, data.get("description", ""), wait)), code)

    def download(self, file_id, dest, overwrite=False):
        info = self.call("getFile", {"file_id": file_id})
        name = Path(info["file_path"]).name
        dest = Path(dest) if dest else Path(name)
        if dest.is_dir():
            dest = dest / name
        if dest.exists() and not overwrite:
            raise TelegramError(f"{dest} already exists. Use --overwrite.")
        url = f"{self.base}/file/bot{self.token}/{info['file_path']}"
        try:
            with urllib.request.urlopen(url, timeout=300) as r:
                data = r.read()
        except OSError as e:
            raise TelegramError(self.redact(f"Download failed: {e}")) from None
        dest.write_bytes(data)
        return {"path": str(dest.resolve()), "size": len(data)}


def _explain(code, desc, wait):
    hints = {
        401: "The token is wrong or revoked. Get a new one from @BotFather, then run: auth login",
        403: "The bot may not write there: the person must press Start in the bot first, "
             "or the bot must be added to the group/channel.",
        409: "Another program is already reading this bot's updates, or a webhook is set.",
        429: f"Too many messages. Try again in {wait} s.",
    }
    hint = hints.get(code)
    if code == 400 and "chat not found" in desc.lower():
        hint = "Write to the bot first, then run: chat discover"
    return f"Telegram error {code}: {desc}" + (f". {hint}" if hint else "")


def _multipart(params, files):
    boundary = uuid.uuid4().hex
    out = bytearray()
    for k, v in params.items():
        v = v if isinstance(v, str) else json.dumps(v)
        out += (f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n').encode()
    for field, path in files.items():
        path = Path(path)
        name = path.name.replace('"', "'").replace("\r", " ").replace("\n", " ")
        ctype = mimetypes.guess_type(name)[0] or "application/octet-stream"
        out += (f'--{boundary}\r\nContent-Disposition: form-data; name="{field}"; '
                f'filename="{name}"\r\nContent-Type: {ctype}\r\n\r\n').encode()
        out += path.read_bytes() + b"\r\n"
    out += f"--{boundary}--\r\n".encode()
    return bytes(out), f"multipart/form-data; boundary={boundary}"
