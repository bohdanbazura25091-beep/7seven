import pytest

from cli_anything.telegram.core import messages as m
from cli_anything.telegram.core import store


def test_split_short_and_empty():
    assert m.split_text("привіт") == ["привіт"]
    assert m.split_text(" \n") == []


@pytest.mark.parametrize("text", ["слово " * 2000, "x" * 9000, "😀" * 5000, "рядок\n" * 1500])
def test_split_limits_and_keeps_content(text):
    parts = m.split_text(text)
    assert len(parts) > 1 and all(0 < m.tg_len(p) <= m.MAX_TEXT for p in parts)
    squash = lambda s: "".join(s.split())
    assert squash("".join(parts)) == squash(text)


def test_buttons():
    assert m.parse_buttons([]) is None
    assert m.parse_buttons(["Сайт=https://a.b/?x=1"])["inline_keyboard"] == [
        [{"text": "Сайт", "url": "https://a.b/?x=1"}]]
    for bad in ("Сайт", "=https://a.b", "x=javascript:1"):
        with pytest.raises(ValueError):
            m.parse_buttons([bad])


def test_file_kind():
    assert [m.file_kind(f) for f in ("a.JPG", "a.mp4", "a.mp3", "a.pdf", "a")] == [
        "photo", "video", "audio", "document", "document"]


def test_resolve():
    chats = {"42": {"alias": "Цех"}}
    assert store.resolve("цех", chats) == 42
    assert store.resolve("-100123", chats) == -100123
    assert store.resolve("@channel", chats) == "@channel"
    with pytest.raises(ValueError, match="Unknown chat"):
        store.resolve("цехх", chats)


def test_token_file(tmp_path, monkeypatch):
    monkeypatch.setenv("CLI_ANYTHING_TELEGRAM_HOME", str(tmp_path / "h"))
    monkeypatch.delenv("TELEGRAM_BOT_TOKEN", raising=False)
    assert store.load_token() == (None, None)
    path = store.save_token("1:abc")
    assert path.stat().st_mode & 0o077 == 0
    assert store.load_token()[0] == "1:abc"
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "2:env")
    assert store.load_token() == ("2:env", "TELEGRAM_BOT_TOKEN")


def test_save_shorter_json_leaves_no_tail(tmp_path, monkeypatch):
    monkeypatch.setenv("CLI_ANYTHING_TELEGRAM_HOME", str(tmp_path))
    store.save_chats({"1": {"title": "довга назва" * 20}})
    store.save_chats({})
    assert store.load_chats() == {}
