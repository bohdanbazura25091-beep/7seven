"""Runs the CLI as a subprocess against a local imitation of the Bot API.

This does NOT prove anything about the real Telegram: see live_check.py.
"""
import json
import os
import shutil
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

TOKEN = "123456:" + "A" * 35


def _resolve_cli(name):
    path = shutil.which(name)
    if path:
        print(f"[_resolve_cli] Using installed command: {path}")
        return [path]
    if os.environ.get("CLI_ANYTHING_FORCE_INSTALLED") == "1":
        raise RuntimeError(f"{name} not found in PATH. Install with: pip install -e .")
    return [sys.executable, "-m", "cli_anything.telegram"]


class Fake(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, body, code=200):
        self.send_response(code)
        self.end_headers()
        self.wfile.write(body if isinstance(body, bytes) else json.dumps(body).encode())

    def do_GET(self):
        self.reply(b"%PDF-data")

    def do_POST(self):
        s = self.server
        raw = self.rfile.read(int(self.headers["Content-Length"]))
        _, bot, method = self.path.split("/")
        is_json = self.headers["Content-Type"] == "application/json"
        s.calls.append((method, json.loads(raw) if is_json else raw))
        if bot != "bot" + TOKEN:
            return self.reply({"ok": False, "error_code": 401, "description": "Unauthorized"}, 401)
        if s.fail:
            code, desc, extra = s.fail.pop(0)
            return self.reply({"ok": False, "error_code": code, "description": desc, **extra}, code)
        who = {"id": 42, "type": "private", "first_name": "Іван"}
        result = {
            "getMe": {"id": 1, "username": "test_bot", "first_name": "Test"},
            "getChat": who,
            "getFile": {"file_path": "documents/a.pdf"},
            "getUpdates": [{"update_id": 7, "message": {
                "message_id": 3, "date": 0, "chat": who, "from": who, "text": "Привіт"}}],
        }.get(method, {"message_id": 100 + len(s.calls)})
        self.reply({"ok": True, "result": result})


@pytest.fixture
def tg(tmp_path):
    server = ThreadingHTTPServer(("127.0.0.1", 0), Fake)
    server.calls, server.fail = [], []
    threading.Thread(target=server.serve_forever, daemon=True).start()
    env = {**os.environ, "TELEGRAM_API_BASE": f"http://127.0.0.1:{server.server_port}",
           "TELEGRAM_BOT_TOKEN": TOKEN, "CLI_ANYTHING_TELEGRAM_HOME": str(tmp_path / "home")}

    def run(*args, ok=True, stdin="", **extra):
        r = subprocess.run(_resolve_cli("cli-anything-telegram") + list(args), input=stdin,
                           capture_output=True, text=True, encoding="utf-8", env={**env, **extra})
        assert (r.returncode == 0) == ok, r.stdout + r.stderr
        assert TOKEN not in r.stdout + r.stderr and "Traceback" not in r.stderr
        return r.stdout if ok else r.stdout + r.stderr

    run.server = server
    yield run
    server.shutdown()


def test_help(tg):
    assert "message" in tg("--help")


def test_discover_alias_send(tg):
    tg("chat", "discover")
    tg("chat", "alias", "цех", "42")
    out = json.loads(tg("--json", "message", "send", "цех", "Готово", "--button", "План=https://a.b"))
    method, p = tg.server.calls[-1]
    assert method == "sendMessage" and p["chat_id"] == 42 and p["text"] == "Готово"
    assert p["reply_markup"]["inline_keyboard"][0][0]["url"] == "https://a.b"
    assert out["chat_id"] == 42 and len(out["message_ids"]) == 1


def test_discover_does_not_mark_as_read(tg):
    tg("chat", "discover")
    assert "offset" not in tg.server.calls[-1][1]


def test_updates_ack(tg):
    assert "Привіт" in tg("updates", "get")
    tg("updates", "get", "--ack")
    assert tg.server.calls[-1][1]["offset"] == 8


def test_long_text_is_split_in_order(tg):
    tg("message", "send", "42", "-", stdin="слово " * 2000, )
    texts = [p["text"] for m, p in tg.server.calls if m == "sendMessage"]
    assert len(texts) == 3


def test_send_file(tg, tmp_path):
    f = tmp_path / "Кошторис №1.pdf"
    f.write_bytes(b"%PDF-1.4 \x00\xff\r\n--x")
    r = json.loads(tg("--json", "file", "send", "42", str(f), "--caption", "Ваш кошторис"))
    method, raw = tg.server.calls[-1]
    assert r["type"] == "document" and method == "sendDocument"
    assert f.read_bytes() in raw and "Кошторис №1.pdf".encode() in raw
    assert "Ваш кошторис".encode() in raw


def test_download_refuses_overwrite(tg, tmp_path):
    tg("file", "download", "abc", "-o", str(tmp_path))
    assert (tmp_path / "a.pdf").read_bytes() == b"%PDF-data"
    assert "already exists" in tg("file", "download", "abc", "-o", str(tmp_path), ok=False)


def test_dry_run_sends_nothing(tg, tmp_path):
    f = tmp_path / "a.pdf"
    f.write_bytes(b"x")
    tg("--dry-run", "message", "send", "42", "hi")
    tg("--dry-run", "message", "edit", "42", "1", "hi")
    tg("--dry-run", "message", "delete", "42", "1")
    tg("--dry-run", "file", "send", "42", str(f))
    assert tg.server.calls == []


def test_unknown_name_and_unconfirmed_delete_send_nothing(tg):
    tg("message", "send", "невідомий", "hi", ok=False)
    assert "--yes" in tg("message", "delete", "42", "1", ok=False)
    assert tg.server.calls == []


def test_errors(tg):
    tg.server.fail = [(403, "Forbidden: bot was blocked", {})]
    assert "press Start" in tg("message", "send", "42", "hi", ok=False)
    tg.server.fail = [(400, "Bad Request: chat not found", {})]
    err = json.loads(tg("--json", "message", "send", "42", "hi", ok=False))
    assert err["code"] == 400 and "discover" in err["error"]
    assert "Cannot reach" in tg("auth", "status", ok=False, TELEGRAM_API_BASE="http://127.0.0.1:1")


def test_flood_wait_retries_once(tg):
    tg.server.fail = [(429, "Too Many Requests", {"parameters": {"retry_after": 1}})]
    tg("message", "send", "42", "hi")
    assert len(tg.server.calls) == 2


def test_login_saves_only_valid_token(tg):
    none = {"TELEGRAM_BOT_TOKEN": ""}
    tg("auth", "login", "--stdin", stdin="oops\n", ok=False, **none)
    tg("auth", "login", "--stdin", stdin="1:" + "B" * 35 + "\n", ok=False, **none)
    assert "No bot token" in tg("auth", "status", ok=False, **none)
    tg("auth", "login", "--stdin", stdin=TOKEN + "\n", **none)
    assert "@test_bot" in tg("auth", "status", **none)
    tg("auth", "logout", **none)
    tg("auth", "status", ok=False, **none)


def test_repl_survives_errors(tg):
    out = tg(stdin='message send nobody hi\nbad\nmessage send 42 "два слова"\nexit\n')
    assert "Sent to 42" in out and tg.server.calls[-1][1]["text"] == "два слова"
