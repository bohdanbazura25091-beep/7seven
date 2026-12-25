"""cli-anything-telegram: Telegram Bot API from the command line."""
import json
import shlex
import sys
from pathlib import Path

import click

from cli_anything.telegram import __version__
from cli_anything.telegram.core import messages as msg
from cli_anything.telegram.core import store
from cli_anything.telegram.utils.telegram_backend import (
    MAX_UPLOAD, Backend, TelegramError)

_opts = {"json": False, "dry": False, "repl": False}


def emit(data, human):
    click.echo(json.dumps(data, ensure_ascii=False, indent=2) if _opts["json"] else human)


def backend():
    token, _ = store.load_token()
    if not token:
        raise TelegramError("No bot token. Create a bot with @BotFather, then run: auth login")
    return Backend(token)


def dry(method, params):
    """In --dry-run, print what would be sent and tell the caller to stop."""
    if _opts["dry"]:
        params = {k: v for k, v in params.items() if v is not None}
        emit({"dry_run": True, "method": method, "params": params},
             f"[dry-run] {method}: {json.dumps(params, ensure_ascii=False)}")
    return _opts["dry"]


def chat_id(target):
    return store.resolve(target, store.load_chats())


class Cli(click.Group):
    def invoke(self, ctx):
        try:
            return super().invoke(ctx)
        except (TelegramError, ValueError, OSError) as e:
            if _opts["json"]:
                click.echo(json.dumps({"error": str(e), "code": getattr(e, "code", None)},
                                      ensure_ascii=False))
            else:
                click.echo(f"Error: {e}", err=True)
            ctx.exit(1)


@click.group(cls=Cli, invoke_without_command=True)
@click.option("--json", "use_json", is_flag=True, help="Machine-readable output")
@click.option("--dry-run", is_flag=True, help="Show what would be sent, change nothing")
@click.version_option(__version__)
@click.pass_context
def cli(ctx, use_json, dry_run):
    """Send and read Telegram messages through a bot.

    Without a subcommand, starts an interactive session.
    """
    if not _opts["repl"]:
        _opts.update(json=use_json, dry=dry_run)
    if ctx.invoked_subcommand is None:
        ctx.invoke(repl)


# ── auth ──────────────────────────────────────────────────────────────

@cli.group()
def auth():
    """Bot token."""


@auth.command()
@click.option("--stdin", "from_stdin", is_flag=True, help="Read the token from stdin")
def login(from_stdin):
    """Check a token from @BotFather and save it on this computer."""
    token = (sys.stdin.readline() if from_stdin
             else click.prompt("Bot token (hidden)", hide_input=True)).strip()
    if not store.TOKEN_RE.match(token):
        raise ValueError("That does not look like a bot token (expected 123456:ABC...)")
    me = Backend(token).call("getMe")
    path = store.save_token(token)
    emit({"username": me["username"], "saved_to": str(path)},
         f"Logged in as @{me['username']}. Token saved to {path}")


@auth.command()
def status():
    """Show which bot is connected."""
    _, source = store.load_token()
    me = backend().call("getMe")
    emit({"id": me["id"], "username": me["username"], "name": me["first_name"],
          "token_source": source}, f"@{me['username']} ({me['first_name']}), token from {source}")


@auth.command()
def logout():
    """Delete the saved token from this computer (does not revoke it)."""
    done = store.delete_token()
    emit({"deleted": done}, "Token deleted. To revoke it, use /revoke in @BotFather."
         if done else "No saved token.")


# ── chat ──────────────────────────────────────────────────────────────

@cli.group()
def chat():
    """Address book of chats."""


def _row(cid, c):
    return f"{cid:>15}  {c.get('alias') or '-':<14} {c['type']:<11} {c['title']}"


@chat.command()
def discover():
    """Find chats that wrote to the bot recently and remember them."""
    found = msg.chats_from(backend().call("getUpdates", {"limit": 100}))
    chats = store.load_chats()
    for cid, c in found.items():
        chats[cid] = {**chats.get(cid, {}), **c}
    if not _opts["dry"]:
        store.save_chats(chats)
    emit([{"id": int(k), **chats[k]} for k in found],
         "\n".join(_row(k, chats[k]) for k in found)
         or "Nobody found. Press Start in the bot (or write in the group), then repeat.")


@chat.command("list")
def chat_list():
    """List remembered chats."""
    chats = store.load_chats()
    emit([{"id": int(k), **c} for k, c in chats.items()],
         "\n".join(_row(k, c) for k, c in chats.items()) or "Empty. Run: chat discover")


@chat.command()
@click.argument("name")
@click.argument("target")
def alias(name, target):
    """Give a chat a short NAME, e.g. chat alias workshop 123456."""
    if name.lstrip("-").isdigit() or name.startswith("@"):
        raise ValueError("A name must not be a number or start with @")
    chats = store.load_chats()
    cid = store.resolve(target, chats)
    if not isinstance(cid, int):
        raise ValueError("Use the numeric id (see: chat list)")
    for k, c in chats.items():
        if (c.get("alias") or "").lower() == name.lower() and k != str(cid):
            raise ValueError(f"'{name}' already means {c['title']} ({k})")
    if str(cid) not in chats:
        c = backend().call("getChat", {"chat_id": cid})
        chats[str(cid)] = {"title": msg.chat_title(c), "type": c["type"],
                           "username": c.get("username")}
    chats[str(cid)]["alias"] = name
    if not _opts["dry"]:
        store.save_chats(chats)
    emit({"id": cid, **chats[str(cid)]}, f"{name} = {chats[str(cid)]['title']} ({cid})")


@chat.command()
@click.argument("target")
def info(target):
    """Show details of a chat."""
    c = backend().call("getChat", {"chat_id": chat_id(target)})
    emit(c, f"{msg.chat_title(c)} ({c['type']}, id {c['id']})")


@chat.command()
@click.argument("target")
def forget(target):
    """Remove a chat from the address book."""
    chats = store.load_chats()
    gone = chats.pop(str(store.resolve(target, chats)), None)
    if gone and not _opts["dry"]:
        store.save_chats(chats)
    emit({"removed": gone}, f"Removed {gone['title']}" if gone else "Not in the address book.")


# ── message ───────────────────────────────────────────────────────────

@cli.group()
def message():
    """Text messages."""


FORMAT = click.option("--format", "fmt", type=click.Choice(["plain", "html", "markdown"]),
                      default="plain", help="Text formatting")
MODES = {"plain": None, "html": "HTML", "markdown": "MarkdownV2"}


@message.command("send")
@click.argument("target")
@click.argument("text", required=False)
@click.option("--from-file", type=click.Path(exists=True, dir_okay=False),
              help="Read the text from a UTF-8 file")
@FORMAT
@click.option("--button", multiple=True, help='Link button: "Text=https://..." (repeatable)')
@click.option("--silent", is_flag=True, help="No notification sound")
@click.option("--reply-to", type=int, help="Message id to reply to")
def message_send(target, text, from_file, fmt, button, silent, reply_to):
    """Send TEXT to TARGET (name, id or @channel). TEXT "-" reads stdin."""
    if (text is None) == (from_file is None):
        raise ValueError("Give either TEXT or --from-file")
    if from_file:
        text = Path(from_file).read_text(encoding="utf-8")
    elif text == "-":
        text = sys.stdin.read()
    parts = msg.split_text(text)
    if not parts:
        raise ValueError("The message is empty")
    if len(parts) > 1 and fmt != "plain":
        raise ValueError(f"Formatted text is longer than {msg.MAX_TEXT} characters; "
                         "shorten it or use plain")
    cid, markup, sent = chat_id(target), msg.parse_buttons(button), []
    for i, part in enumerate(parts):
        params = {"chat_id": cid, "text": part, "parse_mode": MODES[fmt],
                  "disable_notification": silent or None,
                  "reply_parameters": {"message_id": reply_to} if reply_to and i == 0 else None,
                  "reply_markup": markup if i == len(parts) - 1 else None}
        if dry("sendMessage", params):
            continue
        try:
            sent.append(backend().call("sendMessage", params)["message_id"])
        except TelegramError as e:
            if sent:
                raise TelegramError(f"{e} (parts already sent: {len(sent)} of {len(parts)}, "
                                    f"ids {sent})", e.code) from None
            raise
    if sent:
        emit({"chat_id": cid, "message_ids": sent}, f"Sent to {target}, id {sent}")


@message.command()
@click.argument("target")
@click.argument("message_id", type=int)
@click.argument("text")
@FORMAT
def edit(target, message_id, text, fmt):
    """Replace the text of a message the bot sent."""
    params = {"chat_id": chat_id(target), "message_id": message_id, "text": text,
              "parse_mode": MODES[fmt]}
    if not dry("editMessageText", params):
        backend().call("editMessageText", params)
        emit({"edited": message_id}, f"Edited {message_id}")


@message.command()
@click.argument("target")
@click.argument("message_id", type=int)
@click.option("--yes", is_flag=True, help="Confirm: deletion cannot be undone")
def delete(target, message_id, yes):
    """Delete a message for everyone."""
    params = {"chat_id": chat_id(target), "message_id": message_id}
    if dry("deleteMessage", params):
        return
    if not yes:
        raise ValueError("Deletion cannot be undone. Add --yes to confirm.")
    backend().call("deleteMessage", params)
    emit({"deleted": message_id}, f"Deleted {message_id}")


# ── file ──────────────────────────────────────────────────────────────

@cli.group()
def file():
    """Photos, PDFs and other files."""


@file.command("send")
@click.argument("target")
@click.argument("path", type=click.Path(exists=True, dir_okay=False))
@click.option("--caption", help="Text under the file")
@click.option("--as", "kind", type=click.Choice(["auto", *msg.METHODS]), default="auto",
              help="auto: by extension. document keeps a photo uncompressed")
@click.option("--silent", is_flag=True, help="No notification sound")
def file_send(target, path, caption, kind, silent):
    """Send a file to TARGET."""
    size = Path(path).stat().st_size
    if not size:
        raise ValueError(f"{path} is empty")
    if size > MAX_UPLOAD:
        raise ValueError(f"{path} is {size / 1048576:.0f} MB; bots can send up to 50 MB")
    if caption and msg.tg_len(caption) > msg.MAX_CAPTION:
        raise ValueError(f"Caption is longer than {msg.MAX_CAPTION} characters")
    kind = msg.file_kind(path) if kind == "auto" else kind
    cid = chat_id(target)
    params = {"chat_id": cid, "caption": caption, "disable_notification": silent or None}
    if dry(msg.METHODS[kind], {**params, kind: str(path)}):
        return
    r = backend().call(msg.METHODS[kind], params, {kind: path})
    emit({"chat_id": cid, "message_id": r["message_id"], "type": kind, "size": size},
         f"Sent {Path(path).name} as {kind} to {target}, id {r['message_id']}")


@file.command()
@click.argument("file_id")
@click.option("-o", "--output", help="File or folder to save to")
@click.option("--overwrite", is_flag=True)
def download(file_id, output, overwrite):
    """Download a file by the file_id shown in 'updates get' (up to 20 MB)."""
    if dry("getFile", {"file_id": file_id, "output": output}):
        return
    r = backend().download(file_id, output, overwrite)
    emit(r, f"Saved {r['path']} ({r['size']} bytes)")


# ── updates ───────────────────────────────────────────────────────────

@cli.group()
def updates():
    """Incoming messages."""


@updates.command("get")
@click.option("--limit", type=click.IntRange(1, 100), default=100)
@click.option("--wait", type=click.IntRange(0, 50), default=0, help="Wait N seconds for news")
@click.option("--ack", is_flag=True, help="Mark as read: they will not be shown again")
def updates_get(limit, wait, ack):
    """Show messages people sent to the bot (Telegram keeps them 24 h)."""
    b = backend()
    raw = b.call("getUpdates", {"limit": limit, "timeout": wait}, timeout=wait + 30)
    items = [msg.summarise(u) for u in raw]
    if ack and raw and not _opts["dry"]:
        b.call("getUpdates", {"offset": raw[-1]["update_id"] + 1, "limit": 1})
    lines = [f"[{i['chat']}] {i['from'] or ''}: {i['text'] or ''}"
             + (f" <{i['file']['type']} {i['file']['file_id']}>" if i.get("file") else "")
             if i["kind"] == "message" else f"({i['kind']})" for i in items]
    emit(items, "\n".join(lines) or "No new messages.")


# ── repl ──────────────────────────────────────────────────────────────

@cli.command()
def repl():
    """Interactive session."""
    from cli_anything.telegram.utils.repl_skin import ReplSkin
    skin = ReplSkin("telegram", version=__version__, history_file=str(store.home() / "history"),
                    skill_path=str(Path(__file__).parent / "skills" / "SKILL.md"))
    skin.skill_install_cmd = "pip install tools/telegram/agent-harness"
    store.home().mkdir(parents=True, exist_ok=True)
    skin.print_banner()
    session = skin.create_prompt_session() if sys.stdin.isatty() else None
    _opts["repl"] = True
    try:
        while True:
            try:
                line = skin.get_input(session)
            except (EOFError, KeyboardInterrupt):
                break
            if line in ("exit", "quit"):
                break
            if not line:
                continue
            try:
                args = shlex.split(line)
                if args[0] == "repl":
                    continue
                cli.main(["--help"] if args == ["help"] else args, standalone_mode=False)
            except click.ClickException as e:
                skin.error(e.format_message())
            except (ValueError, click.Abort) as e:
                skin.error(str(e) or "Cancelled")
    finally:
        _opts["repl"] = False
    skin.print_goodbye()


def main():
    for s in (sys.stdin, sys.stdout, sys.stderr):
        if hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8")   # Windows consoles default to cp125x
    cli()


if __name__ == "__main__":
    main()
