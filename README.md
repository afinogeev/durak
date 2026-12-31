# Дурак — карточная игра (Phaser 3)

Классический «Подкидной дурак» против бота (1 на 1), написанный на **Phaser 3.80.1**.
Работает как обычная веб-игра, как **PWA / мини-приложение** (встраиваемое в WebView / Telegram Mini App) и собирается в **Android APK** через Capacitor.

## Возможности
- 🃏 Полноценный движок «подкидного дурака» на 36 карт: козыри, подкидывание по номиналу, «Бито», «Беру», добор до 6 карт, определение «дурака».
- 🤖 Бот с 3 уровнями сложности (Лёгкий / Средний / Сложный) с разной эвристикой и случайностью.
- 📱 Портретная адаптивная вёрстка с местом под рекламный баннер **320×50** фиксированно вверху страницы (`#ad-banner`, вне игрового холста).
- 📴 **Офлайн / PWA**: локальный `vendor/phaser.min.js` (не зависит от CDN), `manifest.webmanifest`, Service Worker (`sw.js`).
- 🧩 **Мини-приложение**: без сборщика, относительные пути (`./`), работает в любом WebView/iframe и по подпути `https://user.github.io/repo/`. Подходит для Telegram Mini Apps, VK Mini Apps и Яндекс Игр (требуется только сервер по HTTPS).
- 📊 Статистика, серия побед, настройки звука/вибрации/сложности (сохраняются в `localStorage`).
- 🎨 Карты и UI рисуются процедурно — нет тяжёлых картинок, мгновенная загрузка, звуковые эффекты через WebAudio.

## Быстрый старт (локально)

> Важно: из-за ES-модулей открывайте игру через HTTP-сервер, а не двойным кликом по `index.html` (`file://`).

Нужен только **Python 3** (Node.js для запуска не требуется):

```bash
python tests/serve.py 8080
```

Откройте: **http://127.0.0.1:8080/**

Также подойдёт любой статический сервер (`npx serve .`, VS Code Live Server, Nginx, GitHub Pages и т.д.).
> Примечание: стандартный `python -m http.server` на некоторых Windows-машинах отдаёт `.js` как `text/plain`, из-за чего браузер блокирует ES-модули. `tests/serve.py` исправляет MIME-типы.

## Опубликованная игра и экспорт на GitHub Pages

Игра уже опубликована и доступна в браузере (в том числе с телефона):
**https://afinogeev.github.io/durak/**
Репозиторий: **https://github.com/afinogeev/durak**

Автоматический деплой работает так:

1. Любой `git push` в ветку `main` (или ручной запуск через **Actions → Deploy to GitHub Pages → Run workflow**) запускает `.github/workflows/deploy-pages.yml`.
2. Шаг `python scripts/build-web.py` собирает чистую статическую сборку в папку `dist-web` (без тестов, скриптов и служебных файлов).
3. `actions/upload-pages-artifact@v3` и `actions/deploy-pages@v4` публикуют `dist-web` на GitHub Pages (режим Source: **GitHub Actions**, уже включён в настройках репозитория).

Все пути в игре относительные, поэтому подпуть `/<repo>/` работает без дополнительной настройки.
Файл `.nojekyll` кладётся в сборку автоматически, чтобы GitHub не игнорировал служебные папки.

## Встраивание как мини-приложения

- **Telegram Mini App**: в @BotFather укажите URL игры (`https://.../index.html`). Игра адаптирована под портретный экран и не требует внешних библиотек, кроме локального Phaser. При желании добавьте `https://telegram.org/js/telegram-web-app.js` перед `src/main.js` и вызов `Telegram.WebApp.expand()`.
- **VK Mini Apps / Одноклассники**: разместите статику на любом HTTPS-хостинге и укажите iframe-ссылку в настройках мини-приложения. Навигация через `history.pushState` не используется — игра безопасно работает внутри iframe.
- **Любой WebView / мобильное приложение**: откройте `index.html` из локальной папки (`file:///android_asset/...` или через локальный сервер). Поскольку Phaser лежит локально в `vendor/`, интернет для самой игры не нужен (рекламный баннер, естественно, требует сети).

## Рекламный баннер 320×50

Место зарезервировано фиксированно в самом верху страницы в `index.html`:

```html
<div id="ad-banner" class="ad-banner">
  <div class="ad-banner__inner" id="ad-slot"> ... </div>
</div>
```

- Размер слота строго **320×50 px**, контейнер всегда наверху (`flex: 0 0 auto`), игровой экран начинается ниже и не перекрывается рекламой.
- Чтобы вставить реальную рекламу (Яндекс РСЯ, AdSense, AdMob через нативный плагин, баннер мини-приложения), добавьте код провайдера внутрь `<div id="ad-slot">` и при появлении рекламы добавьте класс `has-ad` к `#ad-slot`, чтобы скрыть плашку-заглушку «Реклама 320×50».
- Для мобильного трафика рекомендуется монетизация через показы между партиями (rewarded video «второй шанс» / бонус) в дополнение к баннеру — так LTV выше, а баннер не мешает геймплею.

## Сборка APK под Android

Используется **Capacitor 6**. Есть два способа:

### Вариант A. Сборка в GitHub Actions (без установки Android Studio на компьютер)
1. Запушьте репозиторий на GitHub.
2. Откройте **Actions → Build Android APK → Run workflow**.
3. Через несколько минут скачайте артефакт **`durak-apk`** — внутри будет `durak-debug.apk`.

### Вариант B. Локальная сборка
Требования: **Node.js 20+**, **JDK 17**, **Android SDK** (platform `android-34` и build-tools `34.0.0`, можно установить вместе с Android Studio).

```bash
# 1. Установка зависимостей Capacitor
npm install

# 2. Сборка debug APK
node scripts/build-apk.mjs

# Или release (неподписанный)
node scripts/build-apk.mjs --release
```

Готовый файл появится в `dist-apk/durak-debug.apk` (для `--release` — `dist-apk/durak-release.apk`, неподписанный).
Скрипт копирует файлы игры в чистую папку `dist-web` (совпадает с `webDir` в `capacitor.config.json`), записывает путь к Android SDK в `android/local.properties` (если задан `ANDROID_HOME` / `ANDROID_SDK_ROOT`) и автоматически подменяет стандартные иконки Capacitor в `android/app/src/main/res/mipmap-*` на иконки игры. В нативной сборке Capacitor Service Worker не регистрируется (ресурсы уже встроены в APK).

**Иконки уже сгенерированы** и лежат в `assets/` (`icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `icon-1024.png` для Google Play) и в `scripts/android-res/` (нативные `mipmap-*`). Перегенерировать их из кода можно командой `python scripts/generate-icons.py` (нужен только Python 3, без сторонних библиотек).

Для публикации в магазинах:
- **Google Play** требует формат **AAB**: подпишите приложение и соберите бандл командой `cd android && gradlew bundleRelease` (получится `android/app/build/outputs/bundle/release/app-release.aab`). Подробнее о подписи: [документация Android](https://developer.android.com/studio/publish/app-signing).
- **RuStore / прямая раздача APK** принимают подписанный APK (`assembleRelease` + `apksigner` или подпись через Android Studio).

## Структура проекта

```
index.html                  — точка входа, слот рекламного баннера 320×50
styles.css                  — адаптивная раскладка, зона рекламы, PWA-стили
manifest.webmanifest        — манифест PWA
sw.js                       — Service Worker (офлайн-кэш)
capacitor.config.json       — конфигурация сборки Android (Capacitor, webDir: dist-web)
package.json                — зависимости Capacitor и скрипт сборки APK
vendor/phaser.min.js        — локальная копия Phaser 3.80.1 (работа без CDN)
src/
  main.js                   — инициализация Phaser, регистрация SW
  config.js                 — константы размеров, цветов, настроек
  game/
    cards.js                — модель карт, козыри, сравнение карт, сортировка
    engine.js               — правила «Подкидного дурака» (чистая логика)
    ai.js                   — ИИ бота (3 уровня сложности)
  scenes/
    BootScene.js            — процедурная генерация текстур карт и кнопок
    MenuScene.js            — главное меню, статистика, правила, настройки
    GameScene.js            — игровая сцена, анимации, управление, партии
  ui/
    storage.js              — сохранение статистики и настроек (localStorage)
    sfx.js                  — синтез звуков (WebAudio) и вибрация
assets/                     — иконки SVG и PNG (192, 512, maskable, 1024)
scripts/build-apk.mjs       — скрипт сборки Android APK (с подменой нативных иконок)
scripts/generate-icons.py   — генератор PNG-иконок на чистом Python
scripts/android-res/        — нативные иконки Android (mipmap-*)
tests/
  serve.py                  — локальный HTTP-сервер с правильными MIME
  engine-test.html          — автотесты движка (900 партий) + проверка Phaser
  game-smoke.html           — smoke-тест полной игровой сцены в браузере
  index-smoke.html          — smoke-тест реального index.html, PWA-кэша и баннера
  check-encoding.py         — проверка UTF-8 и корректности символов мастей
.github/workflows/          — автодеплой на GitHub Pages и сборка APK
docs/RESEARCH.md            — исследование практик (скачиваемость, вовлечённость)
marketing/STRATEGY.md       — маркетинговая стратегия продвижения
```

## Тестирование логики

С запущенным локальным сервером откройте:
- `http://127.0.0.1:8080/tests/engine-test.html` — прогоняет по 300 партий на каждом уровне сложности (900 игр), проверяет сохранение числа карт (36), завершимость игр и загрузку Phaser.
- `http://127.0.0.1:8080/tests/game-smoke.html` — автоматически играет партию в полном игровом интерфейсе Phaser и фиксирует ошибки.
- `http://127.0.0.1:8080/tests/index-smoke.html` — проверяет боевой `index.html` во фрейме: высоту баннера (50px), слот 320×50, 36 текстур карт, отсутствие `__MISSING`, регистрацию Service Worker и офлайн-кэш.
- `python tests/check-encoding.py` — проверяет, что исходники валидны в UTF-8 и символы мастей не повреждены.
