# 🎬 CinemaSync — совместный просмотр фильмов на расстоянии

Синхронный watch party на **чистом HTML/CSS/JS** без фреймворков и библиотек:
общий плеер, синхронизация ссылки на видео и play/pause/seek, чат, реакции, ready-check.
Приоритет — **iPhone (iOS Safari)**, работает и на десктопе.

## ✨ Фишки
- HTML5 `<video>` с кастомными контролами: play/pause, ±10с, прогресс-бар, fullscreen, громкость (десктоп), субтитры VTT (+ автоконверсия SRT→VTT)
- **Двойной тап** по левой/правой половине видео = −10с / +10с; свайп по прогресс-бару = перемотка
- **Ссылку на видео вставляет один участник — у остальных она появляется автоматически** (включая тех, кто зашёл позже), плюс синхронизация play/pause/seek, индикатор «друг подключился/отключился», кнопка «Синхронизировать время»
- Ready-check («Готов смотреть») со списком участников
- Чат: боковая панель на десктопе / **постоянная панель под видео на телефоне** (при вводе разворачивается над клавиатурой), Enter для отправки, `enterkeyhint="send"`, индикатор «печатает…», эмодзи-реакции, бейдж непрочитанных, автоскролл
- **На телефоне новое сообщение показывается поверх видео** (имя отправителя + текст), когда открыт ролик; уведомление не мешает управлению плеером
- **Вход по номеру комнаты**: можно открыть сайт и ввести номер комнаты в поле «Номер комнаты» (Settings → «Номер комнаты»), вместо редактирования ссылки. Номер сохраняется в localStorage.
- Комната с ID + ссылка-приглашение (копирование в буфер) — hash-роутинг `#room=ABC123`
- Летающие реакции по экрану (макс 10), счётчик перемоток
- Тёмная/светлая тема, сохранение в localStorage
- Toast-уведомления, поддержка `prefers-reduced-motion`

## 🚀 Локальный запуск
```bash
cd cinemasync
python3 -m http.server 8000     # или VS Code → Live Server
# открой http://localhost:8000
```
Можно открыть и как `file:///.../index.html` — тоже работает (BroadcastChannel в Safari/Chrome поддерживается).

> ⚠️ Синхронизация по умолчанию работает **только между вкладками одного браузера** (BroadcastChannel + localStorage). Для реального просмотра на разных устройствах нужен WebSocket-сервер — см. ниже.

## 🧪 Тестирование на iPhone
1. Открой сайт, «Поделиться» → скопируй ссылку с `#room=ABC123`.
2. **Десктоп:** Safari/Chrome → Develop → Responsive Design Mode (⌥+⇧+⌘+I в Chrome DevTools).
3. **Реальный iPhone:** добавь на «Экран «Домой»», включи Dark Mode, проверь:
   - чат виден сразу под видео, а при вводе разворачивается над клавиатурой (`visualViewport` + `position: fixed`)
   - поля ввода ≥ 16px (нет зума при фокусе)
   - нет горизонтального скролла, safe-area учтён
   - двойной тап по видео перемотка работает
4. Для отладки: `Safari → Settings → Safari → Advanced → Show Web Inspector`.

## 🌐 Деплой на GitHub Pages (пошагово)
1. Создай репозиторий, например `cinemasync`, загрузи файлы в **корень** (`index.html`, `style.css`, `app.js`, `404.html`, `favicon.svg`).
2. Settings → **Pages** → Source: *Deploy from a branch* → Branch: `main` → Folder: `/ (root)` → Save.
3. Сайт будет доступен по адресу `https://USERNAME.github.io/cinemasync/`.
4. Все пути в коде относительные (`./style.css?v=10`) — работают на подпути.

## 🔌 Как подключить свой WebSocket-сервер (реальная синхронизация)

Сервер **ретранслирует** JSON-сообщения всем клиентам одной комнаты. Клиент сам шлёт `{t, r, from, payload}`.

### `server.js` (Node.js 18+ и `ws`)
```js
const WebSocket = require('ws');
const PORT = process.env.PORT || 3000;
const rooms = new Map(); // roomId -> Set<ws>

const wss = new WebSocket.Server({ port: PORT });

wss.on('connection', (ws, req) => {
  ws.roomId = null;
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg.r) return;                 // нет комнаты — игнорируем
    if (ws.roomId !== msg.r) {          // переключение комнаты
      rooms.get(ws.roomId)?.delete(ws);
      ws.roomId = null;
    }
    if (!rooms.has(msg.r)) rooms.set(msg.r, new Set());
    rooms.get(msg.r).add(ws);
    ws.roomId = msg.r;                  // ретранслируем остальным
    for (const peer of rooms.get(msg.r)) {
      if (peer !== ws && peer.readyState === 1) peer.send(raw);
    }
  });
  ws.on('close', () => {
    const set = rooms.get(ws.roomId);
    if (set) set.delete(ws);
  });
});

console.log('CinemaSync WS server on ws://localhost:' + PORT);
```

### `package.json`
```json
{ "name": "cinemasync-server", "version": "1.0.0", "dependencies": { "ws": "^8" } }
```

**Куда задеплоить бесплатно:** Render.com (Web Service, `node server.js`, порт из ENV), Railway.app, Fly.io, или VPS + Caddy/NGINX для HTTPS.

### Подключение в интерфейсе
1. Открой **⚙️ Настройки → «URL WebSocket-сервера»**
2. Вставь `wss://твой-сервер.onrender.com` → **«Подключиться»**
3. URL сохраняется в localStorage — при следующем заходе подключится сам.

> При потере соединения клиент автоматически откатывается на локальный режим (BroadcastChannel).

## 📁 Структура
```
index.html  style.css  app.js  favicon.svg  404.html  README.md  LICENSE  .gitignore
```

## ⚠️ Известные ограничения
- Локальные файлы (`<input type="file">`) не передаются другим устройствам (blob-ссылка доступна только у выбравшего). Для совместного просмотра вставляйте **прямую ссылку** — она синхронизируется автоматически.
- Прямые ссылки на видео должны отдавать CORS/`Access-Control-Allow-Origin`, иначе Safari заблокирует загрузку.
- iOS может потребовать нажать «Играть» один раз: автовоспроизведение со звуком браузер разрешает только после касания.
- iOS не позволяет менять `volume` через JS (всё равно скрыт на тач-устройствах).
- Уведомление о сообщении на телефоне — внутри приложения, поверх видео. Это не системный push: при закрытой вкладке или в фоне оно не появится.

## 📄 Лицензия
MIT — см. [LICENSE](LICENSE)
