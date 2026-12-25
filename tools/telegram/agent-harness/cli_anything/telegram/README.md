# cli-anything-telegram

Telegram з командного рядка через офіційний Bot API: повідомлення, PDF, фото, вхідні.

## Встановлення

Потрібен Python 3.10+. З кореня репозиторію:

```bash
pip install ./tools/telegram/agent-harness
```

## Перший запуск

1. У Telegram відкрийте **@BotFather** → `/newbot` → скопіюйте токен.
2. `cli-anything-telegram auth login` і вставте токен (на екрані його не видно).
3. Відкрийте свого бота й натисніть **Start** (або додайте його в групу й напишіть там).
4. `cli-anything-telegram chat discover` покаже чати та їхні id.
5. `cli-anything-telegram chat alias цех 123456789` дасть чату коротку назву.

## Приклади

```bash
cli-anything-telegram message send цех "Замовлення готове"
cli-anything-telegram file send цех koshtorys.pdf --caption "Ваш кошторис"
cli-anything-telegram updates get
cli-anything-telegram --dry-run message send цех "Перевірка без надсилання"
```

Без підкоманди відкривається інтерактивний режим. `--json` дає вивід для програм.

## Обмеження Telegram

- Бот не може написати людині першим: вона має натиснути Start.
- Файли: надсилання до 50 МБ, завантаження до 20 МБ.
- Вхідні зберігаються 24 години. Стару переписку бот не бачить.

## Токен

Хто має токен, той керує ботом. Не надсилайте його в чат і не додавайте в git.
Він лежить у `~/.cli-anything-telegram/token` або береться зі змінної `TELEGRAM_BOT_TOKEN`.
Якщо токен потрапив до чужих: @BotFather → `/revoke`.

## Тести

`python -m pytest cli_anything/telegram/tests` працює з локальною імітацією Telegram.
Справжня перевірка: `python -m cli_anything.telegram.tests.live_check цех`.
