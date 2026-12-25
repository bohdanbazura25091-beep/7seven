# Посилання для замірників (TestFlight)

Назви кнопок в Apple можуть трохи відрізнятися.

## 1. Нова збірка
Codemagic → **Start new build** → гілка `claude/pensive-shannon-eykv01` → **iPhone → TestFlight**. Дочекайтесь зеленої.
Перевірте її на своєму айфоні, перш ніж давати людям.

## 2. Дані для перевірки
[App Store Connect](https://appstoreconnect.apple.com/apps) → **7Seven** → вкладка **TestFlight** → зліва **Test Information**.

**Beta App Description** — скопіюйте:

> 7Seven is a measuring tool for stretch ceiling installers. The user draws a room plan, enters wall lengths, places lights, windows and doors, views the ceiling in 3D and saves a measurement sheet as PDF. The interface is in Ukrainian.

**Feedback Email** — ваша пошта.

**Contact Information** — ваше ім'я, прізвище, телефон і пошта латиницею.

**Sign-in required** — зніміть галочку: програма працює без входу.

**Review Notes** — скопіюйте:

> No account is needed. To try the app: on the first tab ("Замір") tap the drawing button in the room card, choose "Квадрат" (Rectangle), enter two wall lengths, for example 400 and 300, and confirm. The second tab ("Лист заміру") shows the measurement sheet. Cloud sign-in in Settings is optional and is only for our own staff. Reminders and the Bluetooth laser meter are optional and are enabled by the company owner for signed-in staff. Room scanning appears only on devices with LiDAR.

Натисніть **Save**.

## 3. Група й перевірка Apple
1. Зліва біля **External Testing** натисніть **+**, назвіть групу `Замірники`.
2. У групі: **Builds → +**, виберіть найновішу збірку.
3. **What to Test** — скопіюйте: `Drawing a room, entering sizes, saving a measurement.`
4. **Submit for Review**. Доки Apple не схвалить, посилання не дасть встановити програму.

## 4. Посилання
У групі `Замірники` → **Testers** → **Create Public Link** → **Open to Anyone**. Поставте обмеження кількості людей, наприклад 20.
Посилання може переслати будь-хто, тож не викладайте його у відкритих місцях. Вимкнути його можна там само.

## 5. Що написати замірникам
> 1. Встановіть з App Store програму TestFlight (безкоштовна, від Apple).
> 2. Відкрийте це посилання на айфоні: …
> 3. Натисніть «Прийняти», потім «Встановити».
> 4. Якщо працювали на сайті — увійдіть у програмі в хмару тією ж поштою (Налаштування → Хмара), і ваші заміри підтягнуться.
> 5. Коли TestFlight покаже «Оновити» — оновлюйте.

Збірка в TestFlight працює 90 днів, потім потрібна нова. Після першої перевірки наступні збірки тієї ж версії зазвичай доходять швидше.
Нагадування й рулетку кожному вмикаєте ви: Налаштування → Хмара → «Люди у фірмі».
