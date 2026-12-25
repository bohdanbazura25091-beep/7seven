"""Pure helpers: splitting text, buttons, file kinds, summarising updates."""
from pathlib import Path

MAX_TEXT = 4096
MAX_CAPTION = 1024
KINDS = {
    "photo": {".jpg", ".jpeg", ".png", ".webp"},
    "video": {".mp4"},
    "audio": {".mp3", ".m4a"},
}
METHODS = {"photo": "sendPhoto", "video": "sendVideo", "audio": "sendAudio",
           "document": "sendDocument"}


def tg_len(s):
    """Telegram counts UTF-16 units: an emoji is 2."""
    return len(s.encode("utf-16-le")) // 2


def split_text(text, limit=MAX_TEXT):
    """Split at line breaks, then spaces, then anywhere."""
    parts = []
    while tg_len(text) > limit:
        cut, used = 0, 0
        for ch in text:
            used += tg_len(ch)
            if used > limit:
                break
            cut += 1
        head = text[:cut]
        at = max(head.rfind("\n"), 0) or max(head.rfind(" "), 0) or cut
        parts.append(text[:at])
        text = text[at:].lstrip("\n ") if at < cut else text[at:]
    if text.strip():
        parts.append(text)
    return parts


def parse_buttons(items):
    rows = []
    for item in items:
        label, sep, url = item.partition("=")
        if not sep or not label.strip() or not url.startswith(("https://", "http://", "tg://")):
            raise ValueError(f"Bad button '{item}'. Expected: Text=https://...")
        rows.append([{"text": label.strip(), "url": url}])
    return {"inline_keyboard": rows} if rows else None


def file_kind(path):
    ext = Path(path).suffix.lower()
    return next((k for k, exts in KINDS.items() if ext in exts), "document")


def chat_title(chat):
    return (chat.get("title")
            or " ".join(filter(None, [chat.get("first_name"), chat.get("last_name")]))
            or chat.get("username") or str(chat["id"]))


def _message(update):
    for k in ("message", "edited_message", "channel_post", "edited_channel_post"):
        if k in update:
            return update[k]
    return None


def chats_from(updates):
    found = {}
    for u in updates:
        m = _message(u) or u.get("my_chat_member")
        if m:
            c = m["chat"]
            found[str(c["id"])] = {"title": chat_title(c), "type": c["type"],
                                   "username": c.get("username")}
    return found


def summarise(update):
    m = _message(update)
    if not m:
        return {"update_id": update["update_id"],
                "kind": next((k for k in update if k != "update_id"), "unknown")}
    out = {"update_id": update["update_id"], "kind": "message", "chat_id": m["chat"]["id"],
           "chat": chat_title(m["chat"]), "message_id": m["message_id"], "date": m["date"],
           "from": chat_title(m["from"]) if m.get("from") else None,
           "text": m.get("text") or m.get("caption")}
    for k in ("document", "video", "audio", "voice"):
        if k in m:
            out["file"] = {"type": k, "file_id": m[k]["file_id"], "name": m[k].get("file_name")}
    if m.get("photo"):
        out["file"] = {"type": "photo", "file_id": m["photo"][-1]["file_id"], "name": None}
    return out
