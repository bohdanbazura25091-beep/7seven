"""Check against the REAL Telegram: sends, edits and deletes one message.

Run by hand:  python -m cli_anything.telegram.tests.live_check CHAT
"""
import json
import subprocess
import sys


def run(*args):
    r = subprocess.run([sys.executable, "-m", "cli_anything.telegram", "--json", *args],
                       capture_output=True, text=True, encoding="utf-8")
    print(" ".join(args[:2]), "->", r.stdout.strip() or r.stderr.strip())
    if r.returncode:
        sys.exit(1)
    return json.loads(r.stdout)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    chat = sys.argv[1]
    run("auth", "status")
    mid = str(run("message", "send", chat, "cli-anything-telegram: перевірка")["message_ids"][0])
    run("message", "edit", chat, mid, "cli-anything-telegram: змінено")
    run("message", "delete", chat, mid, "--yes")
    print("OK")
