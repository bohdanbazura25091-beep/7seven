# 7Seven Креслярка для Windows (.exe) і Android (APK)

Обидві програми відкривають сайт креслярки https://bohdanbazura25091-beep.github.io/7seven/,
тож нова версія сайту з'являється в них сама. Після першого запуску з інтернетом працюють і без нього.

- `desktop/` — Windows (Electron). Зібрати: `cd desktop && npm install && npm run dist` → `dist/7Seven-Kreslyarka.exe`.
- `android/` — Android (WebView): «Поділитися» PDF, збереження файлів у «Завантаження», друк, фото з камери.
- `.github/workflows/programy.yml` — збирає обидва файли й кладе їх у випуск `programy` (Releases).
