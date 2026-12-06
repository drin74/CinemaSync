/* ═══════════════════════════════════════════════════════
   CinemaSync — чистый ES5+/IIFE (работает и по file://)
   ───────────────────────────────────────────────────────
   ТРАНСПОРТЫ:
     • LOCAL  — BroadcastChannel, только вкладки одного браузера.
     • WS     — WebSocket, реальная синхронизация между устройствами.
                (сервер Node.js + ws см. README.md)

   Формат сообщений (JSON):
     { t:'hello'|'bye'|'hb'|'source'|'state'|'chat'|'ready'|'reaction'|'fly'|'typing',
       r: roomId, from: peerId, payload: {...} }
   ═══════════════════════════════════════════════════════ */
(function () {
'use strict';

const APP_VER = '1.4.1';

/* ───────── 0. КОНСТАНТЫ И УТИЛИТЫ ───────── */
const HB_MS = 12000;          // heartbeat
const PEER_TTL = 34000;       // считать отключённым
const STATE_PUSH_MS = 2000;   // троттлинг рассылки состояния во время плей
const SEEK_STEP = 10;         // ±10 сек
const MAX_FLY = 10;           // одновременных летящих реакций
const CHAT_CAP = 60;          // сообщений в localStorage
const DOUBLE_TAP_MS = 280;    // окно двойного тапа
const FLY = ['❤️', '🔥', '😂', '🍿', '👏'];

const LS = {
  get(k, d) { try { const v = localStorage.getItem('cs.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cs.' + k, JSON.stringify(v)); } catch (e) {} }
};

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const uid = () => 'p' + Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const INLINE_CHAT_MQ = '(max-width: 767px) and (orientation: portrait)';
const inlineChatMq = window.matchMedia ? window.matchMedia(INLINE_CHAT_MQ) : null;
function isInlineChat() { return !!(inlineChatMq && inlineChatMq.matches); }

/* Мобильный интерфейс без боковой панели: там показываем уведомления поверх видео. */
const MOBILE_UI_MQ = '(max-width: 1023px)';
const mobileUiMq = window.matchMedia ? window.matchMedia(MOBILE_UI_MQ) : null;
function isMobileUi() { return !!(mobileUiMq && mobileUiMq.matches); }

function pad2(n) { return String(n).padStart(2, '0'); }

/* Секунды → 0:00 / 1:02:03 (раньше терялись секунды у видео длиннее часа) */
function fmt(sec) {
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return (h ? h + ':' + pad2(m) : String(m)) + ':' + pad2(s);
}

/* CSS.escape с фоллбэком */
function cssEscape(v) {
  const s = String(v == null ? '' : v);
  if (window.CSS && typeof CSS.escape === 'function') return CSS.escape(s);
  return s.replace(/["\\]/g, '\\$&');
}

/* ───────── 1. СОСТОЯНИЕ ───────── */
const state = {
  room: null,
  peerId: uid(),
  name: LS.get('name', ''),
  avatar: LS.get('avatar', '🎬'),
  ready: false,
  peers: new Map(),
  applyingRemote: false,
  lastLocalAction: 0,
  seekCount: 0,
  unread: 0,
  chatOpen: false,
  typingTimer: null,
  messages: [],
  transportMode: 'local',   // 'local' | 'ws'
  lastSource: '',
  lastSourceLabel: '',
  sourceTs: 0,              // когда источник был выбран (чтобы не откатываться к старому)
  pendingResume: null,      // время/play для только что полученного чужого источника
  suppressPush: false,      // не рассылать состояние, пока чужое видео не догрузилось
  objectUrl: null,
  subsUrl: null,
  autoplayWarned: false
};

const els = {};
function cacheDom() {
  const ids = [
    'video', 'controls', 'playerWrap', 'progress', 'progressFill', 'progressThumb', 'btnPlay',
    'timeNow', 'timeDur', 'volume', 'volWrap', 'seekCount', 'seekNum', 'playerOverlay', 'playerSpinner',
    'playerError', 'playerErrorMsg', 'playerRetry', 'fxLayer', 'reactBar',
    'chatNotice', 'chatNoticeAvatar', 'chatNoticeName', 'chatNoticeText',
    'peersStrip', 'peerList', 'connBadge', 'syncText', 'toasts',
    'chatBody', 'desktopChatBody', 'msgMobile', 'chatFormMobile', 'chatSheet', 'sheetHandle',
    'btnChatToggle', 'chatBadge', 'btnCloseSheet',
    'settingsModal', 'readyModal', 'readyList', 'readyHint', 'btnReadyConfirm',
    'srcUrl', 'srcSubs', 'btnLoadUrl', 'wsUrl', 'wsStatus', 'inviteText', 'modeHint',
    'themeLabel', 'roomIdLabel', 'roomPill', 'fileVideo', 'panelChat', 'panelRoom',
    'userName', 'userEmoji', 'themeToggle', 'btnWsConnect', 'btnWsDisconnect',
    'btnSubsFile', 'btnCopyInvite2', 'btnReady', 'btnSettings', 'ovBtnFile', 'sourceForm',
    'roomNum', 'btnJoinRoom'
  ];
  ids.forEach(id => { els[id] = document.getElementById(id); });
}

/* ───────── 2. ТЕМА ───────── */
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'dark' ? '#0f0f14' : '#f6f7fb');
  if (els.themeLabel) els.themeLabel.textContent = t === 'dark' ? 'Тёмная (по умолчанию)' : 'Светлая';
}
function initTheme() { applyTheme(LS.get('theme', 'dark')); }
function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  LS.set('theme', next);
  applyTheme(next);
}

/* ═════════ ТРАНСПОРТ: локальный / WebSocket ═════════ */
const sync = { bc: null, ws: null };

function closeWs() {
  const ws = sync.ws;
  sync.ws = null;
  if (!ws) return;
  try {
    ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
    if (ws.readyState === 0 || ws.readyState === 1) ws.close();
  } catch (e) {}
}

function closeLocal() {
  const bc = sync.bc;
  sync.bc = null;
  if (!bc) return;
  try { bc.onmessage = null; bc.close(); } catch (e) {}
}

function closeRemote() { closeWs(); closeLocal(); }

function setStatus(mode, text) {
  const b = els.connBadge;
  if (!b) return;
  b.dataset.mode = mode;
  const t = b.querySelector('.txt');
  if (t) t.textContent = text;
  b.title = 'Соединение: ' + text;
  b.setAttribute('aria-label', 'Соединение: ' + text);
}
function setModeHint(text) { if (els.modeHint) els.modeHint.textContent = text; }
function setWsStatus(text) { if (els.wsStatus) els.wsStatus.textContent = text; }

function openLocal() {
  closeWs();
  closeLocal();
  state.transportMode = 'local';
  try {
    sync.bc = new BroadcastChannel('cinemasync-' + state.room);
    sync.bc.onmessage = e => handle(e.data);
    setStatus('local', 'локально');
    setModeHint('Локальный режим: синхронизация между вкладками одного браузера (BroadcastChannel). Для разных устройств подключи WebSocket-сервер в настройках.');
  } catch (err) {
    setStatus('err', 'нет BC');
    toast('BroadcastChannel недоступен — только одиночный просмотр.', 'warn');
  }
}

/* Подключение к WebSocket. Сервер просто ретранслирует JSON в комнату.
   Локальный транспорт не выключаем, пока соединение реально не откроется. */
function connectWs(url) {
  url = String(url || '').trim();
  if (!url) { setStatus('err', 'нет URL'); setWsStatus('Укажи URL WebSocket-сервера.'); return false; }
  if (!/^wss?:\/\//i.test(url)) { setStatus('err', 'неверный URL'); setWsStatus('URL должен начинаться с ws:// или wss://'); return false; }

  closeWs();
  try {
    const ws = new WebSocket(url);
    sync.ws = ws;
    setStatus('connecting', 'подключение…');
    setWsStatus('Подключение к ' + url + ' …');

    ws.onopen = () => {
      if (sync.ws !== ws) return;
      state.transportMode = 'ws';
      closeLocal();                       // локальная синхронизация больше не нужна
      LS.set('wsUrl', url);
      if (els.wsUrl) els.wsUrl.value = url;
      setStatus('ws', 'онлайн');
      setWsStatus('Подключено: ' + url);
      setModeHint('Онлайн-режим: WebSocket — синхронизация между любыми устройствами.');
      send({ t: 'hello', payload: presencePayload() });
      toast('Подключено к серверу синхронизации ✅', 'ok');
    };

    ws.onmessage = e => handle(e.data);

    ws.onerror = () => {
      if (sync.ws !== ws) return;
      setStatus('err', 'ошибка WS');
      setWsStatus('Ошибка соединения с ' + url);
    };

    ws.onclose = () => {
      if (sync.ws !== ws) return;
      sync.ws = null;
      const wasOnline = state.transportMode === 'ws';
      state.transportMode = 'local';
      setWsStatus(wasOnline ? 'Соединение потеряно. Работает локальный режим.' : 'Не удалось подключиться. Работает локальный режим.');
      if (wasOnline) toast('Соединение потеряно — переключаемся к локальному режиму.', 'warn');
      openLocal();
    };

    return true;
  } catch (e) {
    setStatus('err', 'ошибка WS');
    setWsStatus('Не удалось создать WebSocket.');
    return false;
  }
}

function send(msg) {
  msg.r = state.room;
  msg.from = state.peerId;
  let payload;
  try { payload = JSON.stringify(msg); } catch (e) { return; }
  if (sync.ws && sync.ws.readyState === 1) {
    try { sync.ws.send(payload); } catch (e) {}
  } else if (sync.bc) {
    try { sync.bc.postMessage(payload); } catch (e) {}
  }
}

/* Heartbeat + очистка отключившихся */
let hbTimer = null, pruneTimer = null;

function presencePayload() {
  return { name: state.name || 'Гость', avatar: state.avatar || '🎬', ready: state.ready };
}

function stopPresence() {
  clearInterval(hbTimer); clearInterval(pruneTimer);
  hbTimer = pruneTimer = null;
}

function startPresence() {
  stopPresence();
  send({ t: 'hello', payload: presencePayload() });
  hbTimer = setInterval(() => send({ t: 'hb', payload: presencePayload() }), HB_MS);
  pruneTimer = setInterval(prunePeers, PEER_TTL + 4000);
}

function prunePeers() {
  const now = Date.now();
  let changed = false;
  state.peers.forEach((p, id) => {
    if (now - p.lastSeen > PEER_TTL && id !== state.peerId) { state.peers.delete(id); changed = true; }
  });
  if (changed) { renderPeers(); refreshReadyIfOpen(); }
}

/* ───────── Обработчик входящих сообщений ───────── */
function handle(raw) {
  let msg = raw;
  if (typeof msg === 'string') {
    try { msg = JSON.parse(msg); } catch (e) { return; }
  }
  if (!msg || typeof msg !== 'object') return;
  if (msg.r !== state.room || msg.from === state.peerId) return;
  const p = msg.payload || {};

  switch (msg.t) {
    case 'hello':
    case 'hb':
      addPeer(msg.from, p);
      break;

    case 'bye':
      if (state.peers.has(msg.from)) {
        state.peers.delete(msg.from);
        renderPeers();
        refreshReadyIfOpen();
        toast((p.name || 'Участник') + ' отключился', 'warn');
      }
      break;

    /* Синхронизация плеера */
    case 'state':
      applyRemoteState(p);
      break;

    /* Один участник выбрал видео — остальные подхватывают ссылку */
    case 'source':
      applyRemoteSource(p);
      break;

    /* Чат */
    case 'chat':
      if (p.text) {
        chatAdd({
          id: p.id || (uid() + Date.now()),
          from: msg.from,
          name: p.name || 'Гость',
          avatar: p.avatar || '🎬',
          text: String(p.text),
          ts: Date.now(),
          mine: false,
          reactions: {}
        }, { save: true });
      }
      break;

    case 'reaction':
      reactRemote(p);
      break;

    case 'fly':
      flyEmoji(p.emoji);
      break;

    case 'typing':
      typingIndicator(p.name || 'Гость');
      break;

    /* Ready-check */
    case 'ready':
      addPeer(msg.from, Object.assign({}, state.peers.get(msg.from) || {}, { ready: !!p.ready }));
      refreshReadyIfOpen();
      break;
  }
}

function addPeer(id, p) {
  if (!id) return;
  const isNew = !state.peers.has(id);
  const prev = state.peers.get(id) || {};
  /* lastSeen ставим ПОСЛЕ слияния — иначе старое значение из prev перетирало свежее */
  state.peers.set(id, Object.assign(
    { name: 'Гость', avatar: '🎬', ready: false },
    prev, p,
    { lastSeen: Date.now() }
  ));
  renderPeers();
  refreshReadyIfOpen();
  if (isNew) {
    toast((p.name || 'Участник') + ' подключился 👋', 'ok');
    // отвечаем своим присутствием, иначе новый участник увидит нас только
    // после следующего heartbeat (до 12 секунд)
    send({ t: 'hb', payload: presencePayload() });
    // и отдаём текущее видео, чтобы опоздавший сразу увидел то же самое
    broadcastSource();
    syncTextUpdate();
  }
}

/* ═════════ ПРИМЕНЕНИЕ СОСТОЯНИЯ ПЛЕЕРА ═════════ */
function applyRemoteState(p) {
  const v = els.video;
  if (!v || !v.getAttribute('src')) return;
  // защита от «гонки»: если только что было локальное действие — пропускаем
  if (Date.now() - state.lastLocalAction < 400) return;

  const dur = isFinite(v.duration) ? v.duration : 0;
  const target = clamp(Number(p.time) || 0, 0, dur || 0);
  state.applyingRemote = true;

  if (dur > 0 && Math.abs(v.currentTime - target) > 1.5) {
    try { v.currentTime = target; } catch (e) {}
  }

  const wantPlay = !!p.playing;
  if (wantPlay === !v.paused) { finishApply(); return; }

  if (wantPlay) {
    let pr;
    try { pr = v.play(); } catch (e) { pr = null; }
    if (pr && typeof pr.then === 'function') pr.then(finishApply, onPlayBlocked);
    else finishApply();
  } else {
    try { v.pause(); } catch (e) {}
    finishApply();
  }
}

function onPlayBlocked() {
  if (!state.autoplayWarned) {
    state.autoplayWarned = true;
    toast('Браузер заблокировал автовоспроизведение — нажми «Играть».', 'warn');
  }
  finishApply();
}

function finishApply() {
  state.applyingRemote = false;
  syncTextUpdate('Синхронизировано с участником');
}

/* Рассылка состояния */
let lastPush = 0;
function pushState(force) {
  const v = els.video;
  if (!v || state.suppressPush || !v.getAttribute('src') || !isFinite(v.duration) || v.duration <= 0) return;
  const now = Date.now();
  if (!force && now - lastPush < STATE_PUSH_MS) return;
  lastPush = now;
  send({ t: 'state', payload: { playing: !v.paused && !v.ended, time: v.currentTime } });
}

/* ═════════ ЧАТ ═════════ */
function chatKey() { return 'chat.' + state.room; }

function chatTargets() {
  const list = [];
  if (els.chatBody) list.push(els.chatBody);
  if (els.desktopChatBody && els.desktopChatBody !== els.chatBody) list.push(els.desktopChatBody);
  return list;
}

function persistChat() {
  try { LS.set(chatKey(), state.messages.slice(-CHAT_CAP)); } catch (e) {}
}

function scrollBottom() {
  chatTargets().forEach(s => requestAnimationFrame(() => { s.scrollTop = s.scrollHeight; }));
}

function buildMsgEl(m) {
  const el = document.createElement('div');
  el.className = 'msg' + (m.mine ? ' mine' : '');
  if (m.id) el.dataset.id = m.id;
  el.innerHTML = '<div class="msg-meta"><span class="av">' + esc(m.avatar) + '</span><b>' + esc(m.name) +
    '</b><span>' + fmtTime(m.ts) + '</span></div>' +
    '<div class="txt">' + esc(m.text) + '</div>' +
    '<div class="rx-row"></div>' +
    '<div class="msg-acts">' +
    '<button type="button" data-rx="❤️" aria-label="Сердечко">❤️</button>' +
    '<button type="button" data-rx="🔥" aria-label="Огонь">🔥</button>' +
    '<button type="button" data-rx="😂" aria-label="Смех">😂</button>' +
    '</div>';
  renderReactionsInto(el, m.reactions || {});
  return el;
}

function renderReactionsInto(el, map) {
  const row = el.querySelector('.rx-row');
  if (!row) return;
  const keys = Object.keys(map || {}).filter(k => Number(map[k]) > 0);
  /* esc() обязателен: emoji приходит из сети и раньше вставлялся в innerHTML как есть */
  row.innerHTML = keys.map(k => '<span class="rx-count">' + esc(k) + ' ' + (Number(map[k]) || 0) + '</span>').join('');
}

/* Добавляет сообщение один раз (дедуп по id) сразу в оба контейнера. */
function chatAdd(m, opts) {
  opts = opts || {};
  if (!m) return;
  if (!m.id) m.id = uid() + Date.now();
  if (state.messages.some(x => x.id === m.id)) return;
  if (!m.reactions) m.reactions = {};
  m.ts = m.ts || Date.now();

  state.messages.push(m);
  if (state.messages.length > CHAT_CAP) state.messages.splice(0, state.messages.length - CHAT_CAP);

  const targets = chatTargets();
  if (!targets.length) return;
  targets.forEach(c => c.appendChild(buildMsgEl(m)));
  scrollBottom();

  if (!opts.silent) {
    if (opts.save) persistChat();
    if (!m.mine && !state.chatOpen && !window.matchMedia('(min-width:1024px)').matches) bumpUnread();
    if (!m.mine) showChatNotice(m);
  }
}

function loadChat() {
  const arr = LS.get(chatKey(), []);
  state.messages = [];
  chatTargets().forEach(c => { c.innerHTML = ''; });
  if (!Array.isArray(arr)) return;
  arr.slice(-CHAT_CAP).forEach(m => {
    if (!m || !m.text) return;
    chatAdd({
      id: m.id || (uid() + Date.now()),
      from: m.from || '',
      name: m.name || 'Гость',
      avatar: m.avatar || '🎬',
      text: String(m.text),
      ts: Number(m.ts) || Date.now(),
      mine: !!m.mine,
      reactions: m.reactions && typeof m.reactions === 'object' ? m.reactions : {}
    }, { silent: true });
  });
  scrollBottom();
}

function bumpUnread() { state.unread++; renderBadge(); }
function resetUnread() { state.unread = 0; renderBadge(); }

function renderBadge() {
  const b = els.chatBadge;
  if (!b) return;
  b.textContent = state.unread > 99 ? '99+' : String(state.unread);
  b.classList.toggle('on', state.unread > 0 && !state.chatOpen);
}

/* ── Уведомление поверх видео на телефоне ── */
let chatNoticeTimer = null;

function hideChatNotice() {
  clearTimeout(chatNoticeTimer);
  chatNoticeTimer = null;
  if (!els.chatNotice) return;
  els.chatNotice.classList.remove('on');
  els.chatNotice.setAttribute('aria-hidden', 'true');
}

function canShowChatNotice() {
  if (!isMobileUi() || document.hidden || !els.chatNotice) return false;
  // На планшете/в ландшафте открытая панель чата уже показывает сообщение.
  if (state.chatOpen && !isInlineChat()) return false;

  const v = els.video;
  if (!v || !v.getAttribute('src')) return false;
  if (els.playerOverlay && !els.playerOverlay.classList.contains('off')) return false;

  const a = document.activeElement;
  if (a && els.chatSheet && els.chatSheet.contains(a) && a.matches && a.matches('input, textarea')) return false;
  if (document.documentElement.classList.contains('chat-keyboard')) return false;
  return true;
}

function showChatNotice(m) {
  if (!m || !canShowChatNotice()) return;
  if (els.chatNoticeAvatar) els.chatNoticeAvatar.textContent = m.avatar || '🎬';
  if (els.chatNoticeName) els.chatNoticeName.textContent = m.name || 'Гость';
  if (els.chatNoticeText) els.chatNoticeText.textContent = m.text || '';
  els.chatNotice.setAttribute('aria-hidden', 'false');
  els.chatNotice.classList.add('on');
  clearTimeout(chatNoticeTimer);
  chatNoticeTimer = setTimeout(hideChatNotice, 4500);
}

/* Реакции на сообщения (локально + синхронизируются по message id) */
function reactOnId(id, emoji, local) {
  if (!id || !emoji) return;
  emoji = String(emoji).slice(0, 8);
  const m = state.messages.find(x => x.id === id);
  if (!m) return;
  const map = m.reactions || (m.reactions = {});
  map[emoji] = (Number(map[emoji]) || 0) + 1;
  applyReactionDom(m);
  persistChat();
  if (local) {
    send({ t: 'reaction', payload: { id: id, emoji: emoji } });
    flyEmoji(emoji);
  }
}

function reactOn(el, emoji, local) {
  if (!el) return;
  reactOnId(el.dataset.id, emoji, local);
}

function reactRemote(p) {
  if (!p || !p.id) return;
  reactOnId(p.id, p.emoji, false);
  flyEmoji(p.emoji);
}

function applyReactionDom(m) {
  const id = m.id;
  if (!id) return;
  const sel = '[data-id="' + cssEscape(id) + '"]';
  chatTargets().forEach(c => {
    const el = c.querySelector(sel);
    if (el) renderReactionsInto(el, m.reactions || {});
  });
}

/* Индикатор «печатает…» */
let typingClearTimer = null;
function typingIndicator(name) {
  const targets = chatTargets();
  if (!targets.length) return;
  targets.forEach(c => {
    let t = c.querySelector('.typing');
    if (!t) {
      t = document.createElement('div');
      t.className = 'typing';
      c.appendChild(t);
    }
    t.innerHTML = '<span class="dots"><span></span><span></span><span></span></span> ' + esc(name) + ' печатает…';
  });
  clearTimeout(typingClearTimer);
  typingClearTimer = setTimeout(() => {
    chatTargets().forEach(c => {
      const t = c.querySelector('.typing');
      if (t) t.remove();
    });
  }, 3500);
}

function onChatInput() {
  clearTimeout(state.typingTimer);
  state.typingTimer = setTimeout(() => {
    send({ t: 'typing', payload: { name: state.name || 'Гость' } });
  }, 500);
}

/* ═════════ МОБИЛЬНЫЙ ЧАТ: панель под видео / bottom sheet + visualViewport ═════════ */
function openSheet() {
  state.chatOpen = true;
  hideChatNotice();
  els.chatSheet.classList.add('open');
  els.chatSheet.setAttribute('aria-hidden', 'false');
  if (els.btnChatToggle) els.btnChatToggle.setAttribute('aria-expanded', 'true');
  resetUnread();
  scrollBottom();
}

function closeSheet() {
  if (isInlineChat()) return;   // на телефоне чат встроен под видео и не закрывается
  state.chatOpen = false;
  els.chatSheet.classList.remove('open');
  els.chatSheet.setAttribute('aria-hidden', 'true');
  if (els.btnChatToggle) els.btnChatToggle.setAttribute('aria-expanded', 'false');
  setTimeout(() => { if (els.msgMobile) els.msgMobile.blur(); }, 250);
}

/* На телефоне в портретной ориентации чат всегда виден под видео. */
function syncInlineChat() {
  if (!els.chatSheet) return;
  if (isInlineChat()) {
    state.chatOpen = true;
    els.chatSheet.classList.add('open');
    els.chatSheet.setAttribute('aria-hidden', 'false');
    if (els.btnChatToggle) els.btnChatToggle.setAttribute('aria-expanded', 'true');
    resetUnread();
    scrollBottom();
  } else {
    state.chatOpen = false;
    els.chatSheet.classList.remove('open');
    els.chatSheet.setAttribute('aria-hidden', 'true');
    if (els.btnChatToggle) els.btnChatToggle.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('chat-keyboard');
  }
}

function setupInlineChatMode() {
  if (!inlineChatMq) return;
  const onChange = () => syncInlineChat();
  if (inlineChatMq.addEventListener) inlineChatMq.addEventListener('change', onChange);
  else if (inlineChatMq.addListener) inlineChatMq.addListener(onChange);
}

function setupChatNoticeMode() {
  if (!mobileUiMq) return;
  const onChange = () => { if (!mobileUiMq.matches) hideChatNotice(); };
  if (mobileUiMq.addEventListener) mobileUiMq.addEventListener('change', onChange);
  else if (mobileUiMq.addListener) mobileUiMq.addListener(onChange);
}

/* На iOS клавиатура может накрывать поле — компенсируем через visualViewport */
function setupVisualViewport() {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  const foot = document.querySelector('.sheet-foot');

  let keyboardOpen = false;

  const chatInputActive = () => {
    const a = document.activeElement;
    return !!(isInlineChat() && a && a.matches && a.matches('input, textarea') &&
      els.chatSheet && els.chatSheet.contains(a));
  };

  /* В портретном режиме при вводе чат разворачивается на весь экран над клавиатурой. */
  const applyChatKeyboard = () => {
    const on = keyboardOpen && chatInputActive();
    root.classList.toggle('chat-keyboard', on);
    if (on) {
      hideChatNotice();
      requestAnimationFrame(scrollBottom);
    }
  };

  const onResize = () => {
    const kb = Math.max(0, window.innerHeight - vv.height);
    keyboardOpen = kb > 40;
    root.style.setProperty('--kb', kb + 'px');
    applyChatKeyboard();
    if (foot) {
      // Для встроенного чата высоту над клавиатурой задаёт --kb.
      foot.style.paddingBottom = state.chatOpen && kb > 40 && !isInlineChat()
        ? 'calc(12px + var(--safe-bottom) + ' + Math.min(kb, Math.round(window.innerHeight * 0.6)) + 'px)'
        : '';
    }
  };

  document.addEventListener('focusin', e => {
    if (isInlineChat() && e.target && e.target.matches && e.target.matches('input, textarea')) {
      // Режим включится, когда visualViewport сообщит о реально открытой клавиатуре.
      setTimeout(() => applyChatKeyboard(), 0);
    }
  });
  document.addEventListener('focusout', () => setTimeout(applyChatKeyboard, 120));
  vv.addEventListener('resize', onResize);
  vv.addEventListener('scroll', onResize);
}

/* Свайп вниз закрывает чат */
function setupSheetDrag() {
  const h = els.sheetHandle, sheet = els.chatSheet;
  if (!h || !sheet) return;
  let sy = 0, active = false;

  h.addEventListener('pointerdown', e => {
    active = true;
    sy = e.clientY;
    try { h.setPointerCapture(e.pointerId); } catch (err) {}
  });
  h.addEventListener('pointermove', e => {
    if (!active) return;
    const dy = Math.max(0, e.clientY - sy);
    if (dy > 70 && sheet.classList.contains('open')) { active = false; closeSheet(); }
  });
  const end = () => { active = false; };
  h.addEventListener('pointerup', end);
  h.addEventListener('pointercancel', end);
  h.addEventListener('lostpointercapture', end);
}

/* ═════════ ПЛЕЕР ═════════ */
let hideTimer = null;

function showControls() {
  if (!els.controls) return;
  els.controls.classList.remove('hide');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    if (els.video && !els.video.paused) els.controls.classList.add('hide');
  }, 3000);
}

function syncIcon(paused) {
  if (!els.video) return;
  els.video.classList.toggle('paused', !!paused);
  if (els.btnPlay) els.btnPlay.setAttribute('aria-label', paused ? 'Играть' : 'Пауза');
}

function togglePlay() {
  const v = els.video;
  if (!v) return;
  const hasSource = !!v.getAttribute('src') || els.playerOverlay.classList.contains('off');
  if (!hasSource) {
    toast('Сначала выбери видео: вставь ссылку или открой файл.', 'warn');
    if (els.srcUrl) els.srcUrl.focus();
    return;
  }
  state.lastLocalAction = Date.now();
  if (v.paused || v.ended) {
    const pr = v.play();
    if (pr && typeof pr.catch === 'function') pr.catch(() => {});
  } else {
    v.pause();
  }
  syncIcon(v.paused);
  pushState(true);
  showControls();
}

function seek(delta, silent) {
  const v = els.video;
  if (!v || !isFinite(v.duration) || v.duration <= 0) return;
  state.lastLocalAction = Date.now();
  const max = Math.max(0, v.duration - 0.1);
  v.currentTime = clamp(v.currentTime + delta, 0, max);
  if (delta !== 0 && !silent) {
    state.seekCount++;
    updateSeek();
    flash(delta > 0 ? '+10с' : '−10с', delta > 0);
  }
  pushState(true);
  showControls();
}

function updateSeek() {
  if (!els.seekCount) return;
  if (els.seekNum) els.seekNum.textContent = String(state.seekCount);
  els.seekCount.title = 'Перемоток: ' + state.seekCount;
}

/* Визуальная вспышка +10с / −10с (функция была вызвана, но не существовала) */
function flash(text, right) {
  if (!els.fxLayer) return;
  const el = document.createElement('div');
  el.className = 'tap-flash';
  el.textContent = text;
  el.style.left = right ? '66%' : '26%';
  els.fxLayer.appendChild(el);
  void el.offsetWidth;                // перезапуск анимации
  el.classList.add('show');
  setTimeout(() => el.remove(), 900);
}

let lastTapAt = 0, tapTimer = null;

function handleTapAt(clientX) {
  const now = Date.now();
  const half = (els.playerWrap && els.playerWrap.clientWidth ? els.playerWrap.clientWidth : window.innerWidth) / 2;

  if (now - lastTapAt < DOUBLE_TAP_MS && tapTimer) {
    clearTimeout(tapTimer);
    tapTimer = null;
    lastTapAt = 0;
    seek(clientX < half ? -SEEK_STEP : SEEK_STEP);
    return;
  }

  lastTapAt = now;
  const wasHidden = els.controls.classList.contains('hide');
  if (wasHidden) showControls();

  clearTimeout(tapTimer);
  tapTimer = setTimeout(() => {
    tapTimer = null;
    lastTapAt = 0;
    if (!wasHidden) togglePlay();
  }, DOUBLE_TAP_MS + 40);
}

/* Свайп по прогресс-бару */
function setupProgressSwipe() {
  const bar = els.progress;
  if (!bar) return;
  let dragging = false, rect = null;

  const seekTo = clientX => {
    const v = els.video;
    if (!v || !rect || !isFinite(v.duration) || v.duration <= 0) return;
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    state.lastLocalAction = Date.now();
    v.currentTime = ratio * v.duration;
    renderProgress();
    pushState(true);
  };

  bar.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true;
    rect = bar.getBoundingClientRect();
    if (els.progressFill) els.progressFill.style.transition = 'none';
    if (e.preventDefault) e.preventDefault();
    seekTo(e.clientX);
    try { bar.setPointerCapture(e.pointerId); } catch (err) {}
  });
  bar.addEventListener('pointermove', e => { if (dragging) seekTo(e.clientX); });
  const end = () => {
    dragging = false;
    if (els.progressFill) els.progressFill.style.transition = '';
  };
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', end);
  bar.addEventListener('lostpointercapture', end);

  // клавиатура-доступность
  bar.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); seek(SEEK_STEP); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(-SEEK_STEP); }
  });
}

function renderProgress() {
  const v = els.video;
  if (!v || !isFinite(v.duration) || !v.duration) return;
  const pct = (v.currentTime / v.duration * 100);
  if (els.progressFill) els.progressFill.style.width = pct + '%';
  if (els.progressThumb) els.progressThumb.style.right = 'calc(100% - ' + pct + '% - 8px)';
  if (els.timeNow) {
    els.timeNow.innerHTML = fmt(v.currentTime) + '<span class="sep">/</span>' + fmt(v.duration);
  }
  if (els.progress) {
    els.progress.setAttribute('aria-valuemin', '0');
    els.progress.setAttribute('aria-valuemax', '100');
    els.progress.setAttribute('aria-valuenow', String(Math.round(pct)));
    els.progress.setAttribute('aria-valuetext', fmt(v.currentTime) + ' из ' + fmt(v.duration));
  }
}

/* Громкость */
function updateVolumeUI() {
  const v = els.video;
  if (!v) return;
  if (els.volume) els.volume.value = String(Math.round((v.muted ? 0 : v.volume) * 100));
  const b = document.querySelector('[data-act="mute"]');
  if (b) b.classList.toggle('muted', v.muted || v.volume === 0);
}

/* ═════════ СУБТИТРЫ (.srt → .vtt конверсия) ═════════ */
function srtToVtt(srt) {
  const lines = String(srt).replace(/\r/g, '').split('\n').filter(l => l.trim());
  let out = 'WEBVTT\n\n', i = 0;
  for (; i < lines.length; i++) {
    if (/^\d+$/.test(lines[i].trim()) && i + 1 < lines.length) {
      const m = lines[i + 1].replace(',', '.').match(/(\d{2}:\d{2}:\d{2})[.,](\d{3}) --> (\d{2}:\d{2}:\d{2})[.,](\d{3})/);
      if (!m) continue;
      out += m[1] + '.' + m[2] + ' --> ' + m[3] + '.' + m[4] + '\n';
      i++;
      let txt = '';
      while (i < lines.length && !(/^\d+$/.test(lines[i].trim()))) { txt += lines[i] + '\n'; i++; }
      out += txt.trim() + '\n\n';
    }
  }
  return out;
}

function attachSubs(file) {
  const v = els.video;
  if (!v) return;
  Array.from(v.querySelectorAll('track')).forEach(t => t.remove());
  if (state.subsUrl) {
    try { URL.revokeObjectURL(state.subsUrl); } catch (e) {}
    state.subsUrl = null;
  }
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    let txt = String(reader.result || '').replace(/^\uFEFF/, '');
    // SRT определяем по отсутствию заголовка WEBVTT, а не по случайной цифровой строке
    if (!/^\s*WEBVTT/i.test(txt)) txt = srtToVtt(txt);
    const blob = new Blob([txt], { type: 'text/vtt' });
    state.subsUrl = URL.createObjectURL(blob);

    const tr = document.createElement('track');
    tr.kind = 'subtitles';
    tr.label = file.name;
    tr.srclang = 'ru';
    tr.src = state.subsUrl;
    tr.default = true;
    tr.addEventListener('load', () => {
      try { if (tr.track) tr.track.mode = 'showing'; } catch (e) {}
    });
    v.appendChild(tr);
    try { if (v.textTracks && v.textTracks.length) v.textTracks[0].mode = 'showing'; } catch (e) {}
    toast('Субтитры подключены ✅', 'ok');
  };
  reader.onerror = () => toast('Не удалось прочитать файл субтитров.', 'err');
  reader.readAsText(file);
}

/* ═════════ ИСТОЧНИК ВИДЕО: ОДИН ВЫБРАЛ — ВСЕ УВИДЕЛИ ═════════ */
function isShareableSource(src) {
  return /^https?:\/\//i.test(String(src || '')) || /^\/\//.test(String(src || ''));
}

function absoluteUrl(src) {
  const s = String(src || '');
  if (!s) return '';
  try { return new URL(s, location.href).href; } catch (e) { return s; }
}

/* Отправляем ссылку на текущее видео (blob-файлы другим недоступны) */
function sendSource(time, playing) {
  if (!state.lastSource) return;
  const src = absoluteUrl(state.lastSource);
  if (!isShareableSource(src)) return;
  send({
    t: 'source',
    payload: {
      src: src,
      label: state.lastSourceLabel || 'видео',
      time: Number(time) || 0,
      playing: !!playing,
      ts: state.sourceTs || Date.now()
    }
  });
}

function broadcastSource() {
  const v = els.video;
  const time = v && isFinite(v.currentTime) ? v.currentTime : 0;
  const playing = !!(v && !v.paused && !v.ended);
  sendSource(time, playing);
}

/* Чужой источник: грузим автоматически и после metadata ставим время/play */
function applyRemoteSource(p) {
  if (!p || !p.src) return;
  const src = absoluteUrl(p.src);
  if (!isShareableSource(src)) return;      // blob:/data: другому устройству не передать

  const v = els.video;
  const ts = Number(p.ts) || 0;
  const current = absoluteUrl(state.lastSource);

  // не откатываемся к источнику, который был выбран раньше нашего
  if (current !== src && state.lastSource && state.sourceTs && ts && ts <= state.sourceTs) return;

  if (current === src && v && v.getAttribute('src')) {
    state.sourceTs = Math.max(state.sourceTs, ts);
    applyRemoteState({ time: p.time, playing: p.playing });
    return;
  }

  if (els.srcUrl) els.srcUrl.value = src;
  loadSource(src, p.label || 'видео от участника', {
    broadcast: false,
    remote: true,
    sourceTs: ts,
    resume: { time: Number(p.time) || 0, playing: !!p.playing }
  });
  toast('Видео от участника: ' + (p.label || 'ссылка'), 'ok');
}

/* ═════════ ЗАГРУЗКА ВИДЕО ═════════ */
function loadSource(src, label, opts) {
  const v = els.video;
  if (!v || !src) return;
  opts = opts || {};

  state.lastLocalAction = Date.now();
  state.lastSource = src;
  state.lastSourceLabel = label || 'видео';

  // ручной выбор = новый «главный» источник; чужой сохраняет его timestamp
  if (opts.remote) state.sourceTs = Number(opts.sourceTs) || 0;
  else if (!opts.keepTs) state.sourceTs = Math.max(Date.now(), (state.sourceTs || 0) + 1);

  state.pendingResume = opts.resume || null;
  state.suppressPush = !!(opts.remote && opts.resume);

  // освобождаем прошлый blob URL, но не трогаем тот, который ставим снова
  if (state.objectUrl && state.objectUrl !== src) {
    try { URL.revokeObjectURL(state.objectUrl); } catch (e) {}
    state.objectUrl = null;
  }
  if (/^blob:/i.test(src)) state.objectUrl = src;

  els.playerError.classList.add('hidden');
  els.playerOverlay.classList.add('off');
  els.playerSpinner.classList.add('on');

  try { v.pause(); } catch (e) {}
  v.src = src;                 // ← раньше ссылка только писалась в data-src, поэтому видео не грузилось
  v.load();
  updateVolumeUI();
  showControls();

  // локально выбранную ссылку сразу раздаём остальным
  if (opts.broadcast !== false) sendSource(0, false);
}

function retryLoad() {
  if (state.lastSource) {
    loadSource(state.lastSource, state.lastSourceLabel, { broadcast: false, keepTs: true });
  } else if (els.playerError) {
    els.playerError.classList.add('hidden');
  }
}

function onVideoEvent(e) {
  const v = els.video;
  if (!v) return;

  switch (e.type) {
    case 'loadedmetadata': {
      els.playerSpinner.classList.remove('on');
      updateVolumeUI();

      const resume = state.pendingResume;
      state.pendingResume = null;

      if (resume) {
        const dur = isFinite(v.duration) ? v.duration : 0;
        const t = Number(resume.time) || 0;
        if (t > 0) {
          try {
            v.currentTime = dur > 0 ? clamp(t, 0, Math.max(0, dur - 0.1)) : t;
          } catch (e) {}
        }
        state.suppressPush = false;
        renderProgress();
        if (resume.playing) {
          let pr;
          try { pr = v.play(); } catch (e) { pr = null; }
          if (pr && typeof pr.catch === 'function') {
            pr.catch(() => {
              if (!state.autoplayWarned) {
                state.autoplayWarned = true;
                toast('Нажми «Играть», чтобы присоединиться к просмотру.', 'warn');
              }
            });
          }
        }
      } else {
        renderProgress();
        if (!state.suppressPush) pushState(true);
      }
      syncTextUpdate();
      break;
    }

    case 'canplay':
    case 'canplaythrough':
      els.playerSpinner.classList.remove('on');
      break;

    case 'waiting':
      if (!v.paused) els.playerSpinner.classList.add('on');
      break;

    case 'playing':
      els.playerSpinner.classList.remove('on');
      syncIcon(false);
      renderProgress();
      if (!state.applyingRemote && !state.suppressPush) pushState(false);
      break;

    case 'play':
      syncIcon(false);
      break;

    case 'timeupdate':
      renderProgress();
      if (!state.applyingRemote && !state.suppressPush) pushState(false);
      break;

    case 'seeked':
      renderProgress();
      break;

    case 'pause':
    case 'ended':
      syncIcon(true);
      els.playerSpinner.classList.remove('on');
      renderProgress();
      if (!state.applyingRemote && !state.suppressPush) pushState(true);
      showControls();
      break;

    case 'volumechange':
      updateVolumeUI();
      break;

    case 'error': {
      els.playerSpinner.classList.remove('on');
      state.pendingResume = null;
      state.suppressPush = false;
      if (!v.getAttribute('src')) break;   // пустой src при смене источника — не ошибка
      const label = state.lastSourceLabel || 'видео';
      els.playerErrorMsg.textContent = 'Не удалось загрузить ' + label + '. Проверь ссылку, CORS или HTTPS.';
      els.playerError.classList.remove('hidden');
      toast('Не удалось загрузить видео. Проверь ссылку или CORS/HTTPS-заголовок.', 'err');
      break;
    }
  }
}

/* ═════════ ЛЕТАЮЩИЕ РЕАКЦИИ ═════════ */
function flyEmoji(emoji) {
  if (!els.fxLayer || els.fxLayer.childElementCount >= MAX_FLY) return;
  emoji = String(emoji || '');
  if (FLY.indexOf(emoji) === -1) emoji = '❤️';
  const el = document.createElement('div');
  el.className = 'fly';
  el.textContent = emoji;
  el.style.left = (10 + Math.random() * 80) + '%';
  els.fxLayer.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.remove(); }, 2400);
}

/* ═════════ ТОСТЫ ═════════ */
function toast(text, kind) {
  if (!els.toasts) return;
  const t = document.createElement('div');
  t.className = 'toast';
  t.style.borderLeftColor = kind === 'ok' ? 'var(--ok)' : kind === 'err' ? 'var(--err)' : 'var(--warn)';
  t.textContent = text;
  els.toasts.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 3600);
}

/* ═════════ РЕНДЕР УЧАСТНИКОВ / ГОТОВНОСТЬ ═════════ */
function renderPeers() {
  const me = { id: state.peerId, name: state.name || 'Ты', avatar: state.avatar || '🎬', ready: state.ready, me: true };
  const all = [me].concat(Array.from(state.peers.values()).map(p => ({
    name: p.name || 'Гость', avatar: p.avatar || '🎬', ready: !!p.ready
  })));

  if (els.peersStrip) {
    els.peersStrip.innerHTML = all.slice(0, 6).map(p =>
      '<div class="avatar online" title="' + esc(p.name) + '">' + esc(p.avatar) + '</div>'
    ).join('') + (all.length > 6 ? '<span style="font-size:.7rem;color:var(--muted)">+' + (all.length - 6) + '</span>' : '');
  }

  if (els.peerList) {
    els.peerList.innerHTML = all.map(p =>
      '<li class="peer-row"><div class="avatar online">' + esc(p.avatar) + '</div><span>' + esc(p.name) +
      (p.ready ? ' ✅' : '') + '</span>' + (p.me ? '<span class="me-tag">ты</span>' : '') + '</li>'
    ).join('');
  }

  if (els.inviteText) els.inviteText.textContent = inviteLink();
  syncTextUpdate();
}

let syTimer = null;
function syncTextUpdate(msg) {
  if (!els.syncText) return;
  if (msg) {
    els.syncText.textContent = msg;
    clearTimeout(syTimer);
    syTimer = setTimeout(() => syncTextUpdate(), 2500);
  } else {
    const n = state.peers.size + 1;
    els.syncText.textContent = n > 1 ? n + ' участника(ов) в комнате' : 'Ожидание участников';
  }
}

function inviteLink() {
  const base = location.href.split('#')[0];
  return base + '#room=' + encodeURIComponent(state.room || '');
}

function copyRoomCode() {
  const code = '#' + (state.room || '');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(
      () => toast('Комната скопирована 📋', 'ok'),
      () => fallbackCopy(code, 'Комната скопирована 📋')
    );
  } else {
    fallbackCopy(code, 'Комната скопирована 📋');
  }
}

function copyInvite() {
  const txt = inviteLink();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(
      () => toast('Ссылка скопирована 📋', 'ok'),
      () => fallbackCopy(txt, 'Ссылка скопирована 📋')
    );
  } else {
    fallbackCopy(txt, 'Ссылка скопирована 📋');
  }
}

function fallbackCopy(t, okMsg) {
  const ta = document.createElement('textarea');
  ta.value = t;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); toast(okMsg || 'Ссылка скопирована 📋', 'ok'); }
  catch (e) { toast('Не удалось скопировать.', 'err'); }
  ta.remove();
}

function renderReady() {
  const rows = [{
    name: state.name || 'Ты', avatar: state.avatar || '🎬', ready: state.ready
  }].concat(Array.from(state.peers.values()).map(p => ({
    name: p.name || 'Гость', avatar: p.avatar || '🎬', ready: !!p.ready
  })));

  if (els.readyList) {
    els.readyList.innerHTML = rows.map(p =>
      '<li class="ready-row"><div class="avatar">' + esc(p.avatar) + '</div><span>' + esc(p.name) +
      (p.ready ? ' ✅' : '') + '</span><span class="st ' + (p.ready ? 'yes' : 'no') + '">' +
      (p.ready ? 'готов' : 'ждёт') + '</span></li>'
    ).join('');
  }

  if (els.readyHint) {
    const notReady = rows.filter(r => !r.ready).length;
    if (rows.length > 1 && notReady === 0) els.readyHint.textContent = 'Все готовы — можно смотреть! 🎬';
    else if (notReady === 0) els.readyHint.textContent = 'Ты готов — ждём остальных.';
    else els.readyHint.textContent = notReady + ' не готово(ы)';
  }
}

function refreshReadyIfOpen() {
  if (els.readyModal && !els.readyModal.classList.contains('hidden')) renderReady();
}

/* ═════════ КОМНАТА / HASH-РОУТИНГ ═════════ */
function roomIdFromHash() {
  const m = (location.hash || '').match(/room=([A-Za-z0-9_-]{3,16})/);
  if (m) return m[1].toUpperCase();
  // генерируем новый ID без неоднозначных символов
  const cs = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = '';
  for (let i = 0; i < 8; i++) id += cs[Math.floor(Math.random() * cs.length)];
  return id;
}

function initRoom() {
  state.room = roomIdFromHash();
  try {
    if (location.hash !== '#room=' + state.room) {
      history.replaceState(null, '', '#room=' + state.room);
    }
  } catch (e) {
    location.hash = '#room=' + state.room;
  }

  if (els.roomIdLabel) els.roomIdLabel.textContent = '#' + state.room;
  if (document.title.indexOf('CinemaSync') === 0) document.title = 'CinemaSync — #' + state.room;

  state.peers.clear();
  state.ready = false;
  state.unread = 0;
  state.chatOpen = false;
  state.seekCount = 0;
  state.messages = [];
  state.applyingRemote = false;
  hideChatNotice();
  if (els.chatSheet) {
    els.chatSheet.classList.remove('open');
    els.chatSheet.setAttribute('aria-hidden', 'true');
  }
  if (els.btnChatToggle) els.btnChatToggle.setAttribute('aria-expanded', 'false');

  stopPresence();
  closeRemote();
  openLocal();
  startPresence();
  loadChat();
  renderPeers();
  resetUnread();
  renderBadge();
  updateSeek();
  syncInlineChat();
}

/* ═════════ UI-СВЯЗКИ ═════════ */
function bindChatContainer(c) {
  if (!c) return;

  c.addEventListener('click', e => {
    const act = e.target.closest('[data-rx]');
    if (act) {
      reactOn(act.closest('.msg'), act.dataset.rx, true);
    }
  });

  // двойной клик по сообщению — быстрая реакция ❤️
  c.addEventListener('dblclick', e => {
    if (e.target.closest('.msg-acts')) return;
    const msg = e.target.closest('.msg:not(.system)');
    if (msg) reactOn(msg, '❤️', true);
  });
}

function bind() {
  /* контролы плеера (делегация — чтобы не терять элементы) */
  els.controls.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    state.lastLocalAction = Date.now();
    switch (b.dataset.act) {
      case 'toggle': togglePlay(); break;
      case 'rewind': seek(-SEEK_STEP); break;
      case 'forward': seek(SEEK_STEP); break;
      case 'mute':
        els.video.muted = !els.video.muted;
        updateVolumeUI();
        break;
      case 'subs': {
        const tr = els.video.textTracks && els.video.textTracks[0];
        if (tr) {
          tr.mode = tr.mode === 'disabled' ? 'showing' : 'disabled';
          toast(tr.mode === 'showing' ? 'Субтитры вкл.' : 'Субтитры выкл.', 'ok');
        } else {
          toast('Субтитров нет. Загрузи .vtt/.srt.', 'warn');
        }
        break;
      }
      case 'fs': fullscreen(); break;
      case 'syncTime':
        pushState(true);
        toast('Время синхронизировано ⏱', 'ok');
        break;
    }
  });

  /* тап по видео: двойной тап = перемотка, одинарный = контролы/play */
  els.playerWrap.addEventListener('click', e => {
    if (e.target.closest('.controls') || e.target.closest('.player-overlay') ||
        e.target.closest('.player-error') || e.target.closest('.react-bar')) return;
    handleTapAt(e.clientX);
  });
  els.playerWrap.addEventListener('mousemove', () => { if (!isTouch) showControls(); });
  els.playerWrap.addEventListener('touchstart', () => {}, { passive: true }); // iOS: не мешаем жестам

  /* летающие реакции */
  if (els.reactBar) {
    els.reactBar.addEventListener('click', e => {
      const b = e.target.closest('[data-fly]');
      if (!b) return;
      const emoji = b.dataset.fly;
      flyEmoji(emoji);
      send({ t: 'fly', payload: { emoji: emoji } });
    });
  }

  /* громкость (только десктоп) */
  if (els.volume) {
    els.volume.addEventListener('input', () => {
      const val = Number(els.volume.value) / 100;
      els.video.volume = val;
      els.video.muted = val === 0;
      updateVolumeUI();
    });
  }
  els.video.addEventListener('volumechange', updateVolumeUI);

  /* прогресс-бар */
  setupProgressSwipe();

  /* видео-события */
  ['loadedmetadata', 'canplay', 'canplaythrough', 'waiting', 'play', 'playing', 'timeupdate',
    'seeked', 'pause', 'ended', 'volumechange', 'error'].forEach(ev => els.video.addEventListener(ev, onVideoEvent));

  /* источники */
  if (els.sourceForm) {
    els.sourceForm.addEventListener('submit', e => {
      e.preventDefault();
      const url = els.srcUrl.value.trim();
      if (!url) { toast('Вставь ссылку на видео.', 'warn'); return; }
      loadSource(url, 'видео по ссылке');
      els.srcUrl.blur();
    });
  }
  if (els.ovBtnFile && els.fileVideo) {
    els.ovBtnFile.addEventListener('click', () => els.fileVideo.click());
  }
  if (els.fileVideo) {
    els.fileVideo.addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      loadSource(URL.createObjectURL(f), f.name);
      toast('Локальный файл не передаётся другим — для совместного просмотра вставь ссылку.', 'warn');
      e.target.value = '';               // можно выбрать тот же файл повторно
    });
  }

  /* повтор после ошибки */
  if (els.playerRetry) els.playerRetry.addEventListener('click', retryLoad);

  /* субтитры */
  if (els.btnSubsFile && els.srcSubs) els.btnSubsFile.addEventListener('click', () => els.srcSubs.click());
  if (els.srcSubs) {
    els.srcSubs.addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (f) attachSubs(f);
      e.target.value = '';
    });
  }

  /* чат: формы (десктопная создаётся в setupChatDesktop) + мобильная */
  $$('.chat-form, #chatFormMobile').forEach(form => {
    form.addEventListener('submit', e => {
      e.preventDefault();
      submitChat(form.querySelector('input'));
    });
    form.querySelectorAll('input').forEach(inp => inp.addEventListener('input', onChatInput));
  });

  /* реакции на сообщения */
  chatTargets().forEach(bindChatContainer);

  /* чат-кнопка / bottom sheet (на телефоне в портрете чат уже открыт) */
  els.btnChatToggle.addEventListener('click', () => state.chatOpen ? closeSheet() : openSheet());
  if (els.btnCloseSheet) els.btnCloseSheet.addEventListener('click', closeSheet);
  setupSheetDrag();
  setupVisualViewport();

  /* боковые табы (десктоп) */
  $$('.tab[data-tab]').forEach(t => t.addEventListener('click', () => {
    $$('.tab').forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    const name = t.dataset.tab;
    if (els.panelChat) els.panelChat.classList.toggle('hidden', name !== 'chat');
    if (els.panelRoom) els.panelRoom.classList.toggle('hidden', name !== 'room');
  }));

  /* приглашение */
  if (els.roomPill) els.roomPill.addEventListener('click', copyRoomCode);
  if (els.btnCopyInvite2) els.btnCopyInvite2.addEventListener('click', copyInvite);

  /* настройки */
  if (els.settingsModal) {
    els.settingsModal.addEventListener('click', e => {
      if (e.target === els.settingsModal || e.target.closest('[data-close]')) closeModal(els.settingsModal);
    });
  }
  if (els.btnSettings) els.btnSettings.addEventListener('click', () => openModal(els.settingsModal));
  if (els.themeToggle) els.themeToggle.addEventListener('click', toggleTheme);

  /* WebSocket */
  if (els.btnWsConnect) {
    els.btnWsConnect.addEventListener('click', () => {
      const ok = connectWs(els.wsUrl ? els.wsUrl.value : '');
      if (ok) toast('Подключаемся…', 'warn');
    });
  }
  if (els.btnWsDisconnect) {
    els.btnWsDisconnect.addEventListener('click', () => {
      closeRemote();
      state.transportMode = 'local';
      LS.set('wsUrl', '');
      if (els.wsUrl) els.wsUrl.value = '';
      setWsStatus('Отключено.');
      openLocal();
      toast('Локальный режим восстановлен.', 'ok');
    });
  }

  /* готовность */
  if (els.readyModal) {
    els.readyModal.addEventListener('click', e => {
      if (e.target === els.readyModal || e.target.closest('[data-close]')) closeModal(els.readyModal);
    });
  }
  if (els.btnReady) {
    els.btnReady.addEventListener('click', () => {
      openModal(els.readyModal);
      renderReady();
    });
  }
  if (els.btnReadyConfirm) {
    els.btnReadyConfirm.addEventListener('click', () => {
      state.ready = true;
      send({ t: 'ready', payload: { ready: true } });
      renderPeers();
      refreshReadyIfOpen();
      closeModal(els.readyModal);
      toast('Ты готов смотреть! 🎬', 'ok');
    });
  }

  /* клавиатура (десктоп) */
  document.addEventListener('keydown', e => {
    // Escape обрабатываем даже когда фокус в поле ввода
    if (e.key === 'Escape') {
      if (els.settingsModal && !els.settingsModal.classList.contains('hidden')) { closeModal(els.settingsModal); return; }
      if (els.readyModal && !els.readyModal.classList.contains('hidden')) { closeModal(els.readyModal); return; }
      if (state.chatOpen) { closeSheet(); return; }
    }

    const t = e.target;
    const tag = (t && t.tagName) || '';
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (t && t.isContentEditable)) return;
    if (t && t.closest && t.closest('button,[role="slider"]')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    switch (e.key) {
      case ' ': case 'Spacebar': e.preventDefault(); togglePlay(); break;
      case 'ArrowLeft': seek(-SEEK_STEP); break;
      case 'ArrowRight': seek(SEEK_STEP); break;
      case 'f': case 'F': fullscreen(); break;
      case 'm': case 'M': els.video.muted = !els.video.muted; updateVolumeUI(); break;
    }
  });

  /* уходим со страницы — сообщаем об отключении */
  window.addEventListener('beforeunload', () => send({ t: 'bye' }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hideChatNotice(); return; }
    send({ t: 'hb', payload: presencePayload() });
  });

  /* смена комнаты по ссылке без перезагрузки */
  window.addEventListener('hashchange', () => {
    const m = (location.hash || '').match(/room=([A-Za-z0-9_-]{3,16})/);
    if (m && m[1].toUpperCase() !== state.room) initRoom();
  });
}

function fullscreen() {
  const w = els.playerWrap;
  if (!w) return;
  const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  if (fsEl) {
    try {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch (e) {}
    return;
  }
  if (w.requestFullscreen) {
    const pr = w.requestFullscreen();
    if (pr && pr.catch) pr.catch(() => {});
  } else if (w.webkitRequestFullscreen) {
    w.webkitRequestFullscreen();
  } else if (els.video && els.video.webkitEnterFullscreen) {
    els.video.webkitEnterFullscreen();     // iPhone: только нативное полноэкранное видео
  } else {
    toast('Полный экран недоступен в этом браузере.', 'warn');
  }
}

function submitChat(input) {
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;
  const id = uid() + Date.now();
  const m = {
    id: id,
    from: state.peerId,
    mine: true,
    name: state.name || 'Ты',
    avatar: state.avatar || '🎬',
    text: text,
    ts: Date.now(),
    reactions: {}
  };
  chatAdd(m, { save: true });
  send({ t: 'chat', payload: { id: id, name: m.name, avatar: m.avatar, text: text } });
  input.value = '';
  clearTimeout(state.typingTimer);
}

function openModal(m) {
  if (!m) return;
  m.classList.remove('hidden');
  const f = m.querySelector('input');
  setTimeout(() => { if (f) f.focus(); }, 120);
}

function closeModal(m) { if (m) m.classList.add('hidden'); }

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function fmtTime(ts) {
  const d = new Date(Number(ts) || Date.now());
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

/* ═════════ СТАРТ ═════════ */
function setDefaultProfile() {
  if (!state.name) state.name = 'Гость-' + uid().slice(2, 6).toUpperCase();
  if (!state.avatar) state.avatar = '🎬';
  if (els.userName) els.userName.value = state.name;
  if (els.userEmoji) els.userEmoji.value = state.avatar;
}

function setupChatDesktop() {
  if (!els.panelChat) return;
  els.panelChat.innerHTML =
    '<div class="chat-wrap">' +
      '<div class="chat-scroll" id="desktopChatBody"></div>' +
      '<form class="chat-form" autocomplete="off">' +
        '<label class="sr-only" for="msgDesktop">Сообщение</label>' +
        '<input id="msgDesktop" type="text" enterkeyhint="send" placeholder="Написать…">' +
        '<button class="btn accent small" type="submit" aria-label="Отправить"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m20.5 3.5-8.2 17-2.6-6.9-6.7-2.6 17.5-7.5Z"/><path d="m9.7 13.6 5-5"/></svg></button>' +
      '</form>' +
    '</div>';
  els.desktopChatBody = document.getElementById('desktopChatBody');
}

function bindProfile() {
  const save = () => {
    state.name = (els.userName.value || '').trim() || 'Гость';
    state.avatar = (els.userEmoji.value || '').trim() || '🎬';
    LS.set('name', state.name);
    LS.set('avatar', state.avatar);
    renderPeers();
    send({ t: 'hello', payload: presencePayload() });
  };
  if (els.userName) els.userName.addEventListener('change', save);
  if (els.userEmoji) els.userEmoji.addEventListener('change', save);
}

function boot() {
  cacheDom();
  setDefaultProfile();
  initTheme();
  setupChatDesktop();
  bind();
  bindProfile();
  initRoom();
  setupInlineChatMode();
  setupChatNoticeMode();

  if (els.volume) els.volume.value = String(Math.round((els.video.volume || 1) * 100));
  els.video.classList.add('paused');
  syncIcon(true);
  updateVolumeUI();

  // если WebSocket-URL сохранён — подключаемся автоматически
  const savedUrl = LS.get('wsUrl', '');
  if (savedUrl) {
    if (els.wsUrl) els.wsUrl.value = savedUrl;
    connectWs(savedUrl);
  } else {
    setWsStatus('Не подключено. Локальный режим.');
  }

  // обработка ввода номера комнаты
  function normalizeRoomCode(v) {
    return String(v || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  }
  function joinRoomByInput() {
    const raw = (els.roomNum && els.roomNum.value) ? els.roomNum.value : '';
    const num = normalizeRoomCode(raw);
    if (!num) { toast('Введи номер комнаты (3–16 символов).', 'warn'); return; }
    if (num.length < 3) { toast('Номер комнаты слишком короткий (минимум 3 символа).', 'warn'); return; }
    if (num === state.room) { toast('Ты уже в этой комнате.', 'ok'); return; }
    state.room = num;
    if (els.roomNum) els.roomNum.value = num;
    try { history.replaceState(null, '', '#room=' + encodeURIComponent(state.room)); } catch (e) { location.hash = '#room=' + encodeURIComponent(state.room); }
    initRoom();
    toast('Подключение к комнате #' + num, 'ok');
  }
  if (els.roomNum) {
    els.roomNum.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); joinRoomByInput(); } });
    document.getElementById('btnJoinRoom').addEventListener('click', joinRoomByInput);
  }
}

/* автозапуск после DOMContentLoaded */
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

})();
