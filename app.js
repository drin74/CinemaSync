/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   CinemaSync вЂ” С‡РёСЃС‚С‹Р№ ES5+/IIFE (СЂР°Р±РѕС‚Р°РµС‚ Рё РїРѕ file://)
   в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
   РўР РђРќРЎРџРћР РўР«:
     вЂў LOCAL  вЂ” BroadcastChannel, С‚РѕР»СЊРєРѕ РІРєР»Р°РґРєРё РѕРґРЅРѕРіРѕ Р±СЂР°СѓР·РµСЂР°.
     вЂў WS     вЂ” WebSocket, СЂРµР°Р»СЊРЅР°СЏ СЃРёРЅС…СЂРѕРЅРёР·Р°С†РёСЏ РјРµР¶РґСѓ СѓСЃС‚СЂРѕР№СЃС‚РІР°РјРё.
                (СЃРµСЂРІРµСЂ Node.js + ws СЃРј. README.md)

   Р¤РѕСЂРјР°С‚ СЃРѕРѕР±С‰РµРЅРёР№ (JSON):
     { t:'hello'|'bye'|'hb'|'source'|'state'|'chat'|'ready'|'reaction'|'fly'|'typing',
       r: roomId, from: peerId, payload: {...} }
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
(function () {
'use strict';

const APP_VER = '1.4.1';

/* в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ 0. РљРћРќРЎРўРђРќРўР« Р РЈРўРР›РРўР« в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ */
const HB_MS = 12000;          // heartbeat
const PEER_TTL = 34000;       // СЃС‡РёС‚Р°С‚СЊ РѕС‚РєР»СЋС‡С‘РЅРЅС‹Рј
const STATE_PUSH_MS = 2000;   // С‚СЂРѕС‚С‚Р»РёРЅРі СЂР°СЃСЃС‹Р»РєРё СЃРѕСЃС‚РѕСЏРЅРёСЏ РІРѕ РІСЂРµРјСЏ РїР»РµР№
const SEEK_STEP = 10;         // В±10 СЃРµРє
const MAX_FLY = 10;           // РѕРґРЅРѕРІСЂРµРјРµРЅРЅС‹С… Р»РµС‚СЏС‰РёС… СЂРµР°РєС†РёР№
const CHAT_CAP = 60;          // СЃРѕРѕР±С‰РµРЅРёР№ РІ localStorage
const DOUBLE_TAP_MS = 280;    // РѕРєРЅРѕ РґРІРѕР№РЅРѕРіРѕ С‚Р°РїР°
const FLY = ['вќ¤пёЏ', 'рџ”Ґ', 'рџ‚', 'рџЌї', 'рџ‘Џ'];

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

/* РњРѕР±РёР»СЊРЅС‹Р№ РёРЅС‚РµСЂС„РµР№СЃ Р±РµР· Р±РѕРєРѕРІРѕР№ РїР°РЅРµР»Рё: С‚Р°Рј РїРѕРєР°Р·С‹РІР°РµРј СѓРІРµРґРѕРјР»РµРЅРёСЏ РїРѕРІРµСЂС… РІРёРґРµРѕ. */
const MOBILE_UI_MQ = '(max-width: 1023px)';
const mobileUiMq = window.matchMedia ? window.matchMedia(MOBILE_UI_MQ) : null;
function isMobileUi() { return !!(mobileUiMq && mobileUiMq.matches); }

function pad2(n) { return String(n).padStart(2, '0'); }

/* РЎРµРєСѓРЅРґС‹ в†’ 0:00 / 1:02:03 (СЂР°РЅСЊС€Рµ С‚РµСЂСЏР»РёСЃСЊ СЃРµРєСѓРЅРґС‹ Сѓ РІРёРґРµРѕ РґР»РёРЅРЅРµРµ С‡Р°СЃР°) */
function fmt(sec) {
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return (h ? h + ':' + pad2(m) : String(m)) + ':' + pad2(s);
}

/* CSS.escape СЃ С„РѕР»Р»Р±СЌРєРѕРј */
function cssEscape(v) {
  const s = String(v == null ? '' : v);
  if (window.CSS && typeof CSS.escape === 'function') return CSS.escape(s);
  return s.replace(/["\\]/g, '\\$&');
}

/* в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ 1. РЎРћРЎРўРћРЇРќРР• в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ */
const state = {
  room: null,
  peerId: uid(),
  name: LS.get('name', ''),
  avatar: LS.get('avatar', 'рџЋ¬'),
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
  sourceTs: 0,              // РєРѕРіРґР° РёСЃС‚РѕС‡РЅРёРє Р±С‹Р» РІС‹Р±СЂР°РЅ (С‡С‚РѕР±С‹ РЅРµ РѕС‚РєР°С‚С‹РІР°С‚СЊСЃСЏ Рє СЃС‚Р°СЂРѕРјСѓ)
  pendingResume: null,      // РІСЂРµРјСЏ/play РґР»СЏ С‚РѕР»СЊРєРѕ С‡С‚Рѕ РїРѕР»СѓС‡РµРЅРЅРѕРіРѕ С‡СѓР¶РѕРіРѕ РёСЃС‚РѕС‡РЅРёРєР°
  suppressPush: false,      // РЅРµ СЂР°СЃСЃС‹Р»Р°С‚СЊ СЃРѕСЃС‚РѕСЏРЅРёРµ, РїРѕРєР° С‡СѓР¶РѕРµ РІРёРґРµРѕ РЅРµ РґРѕРіСЂСѓР·РёР»РѕСЃСЊ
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

/* в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ 2. РўР•РњРђ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ */
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'dark' ? '#0f0f14' : '#f6f7fb');
  if (els.themeLabel) els.themeLabel.textContent = t === 'dark' ? 'РўС‘РјРЅР°СЏ (РїРѕ СѓРјРѕР»С‡Р°РЅРёСЋ)' : 'РЎРІРµС‚Р»Р°СЏ';
}
function initTheme() { applyTheme(LS.get('theme', 'dark')); }
function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  LS.set('theme', next);
  applyTheme(next);
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ РўР РђРќРЎРџРћР Рў: Р»РѕРєР°Р»СЊРЅС‹Р№ / WebSocket в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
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
  b.title = 'РЎРѕРµРґРёРЅРµРЅРёРµ: ' + text;
  b.setAttribute('aria-label', 'РЎРѕРµРґРёРЅРµРЅРёРµ: ' + text);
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
    setStatus('local', 'Р»РѕРєР°Р»СЊРЅРѕ');
    setModeHint('Р›РѕРєР°Р»СЊРЅС‹Р№ СЂРµР¶РёРј: СЃРёРЅС…СЂРѕРЅРёР·Р°С†РёСЏ РјРµР¶РґСѓ РІРєР»Р°РґРєР°РјРё РѕРґРЅРѕРіРѕ Р±СЂР°СѓР·РµСЂР° (BroadcastChannel). Р”Р»СЏ СЂР°Р·РЅС‹С… СѓСЃС‚СЂРѕР№СЃС‚РІ РїРѕРґРєР»СЋС‡Рё WebSocket-СЃРµСЂРІРµСЂ РІ РЅР°СЃС‚СЂРѕР№РєР°С….');
  } catch (err) {
    setStatus('err', 'РЅРµС‚ BC');
    toast('BroadcastChannel РЅРµРґРѕСЃС‚СѓРїРµРЅ вЂ” С‚РѕР»СЊРєРѕ РѕРґРёРЅРѕС‡РЅС‹Р№ РїСЂРѕСЃРјРѕС‚СЂ.', 'warn');
  }
}

/* РџРѕРґРєР»СЋС‡РµРЅРёРµ Рє WebSocket. РЎРµСЂРІРµСЂ РїСЂРѕСЃС‚Рѕ СЂРµС‚СЂР°РЅСЃР»РёСЂСѓРµС‚ JSON РІ РєРѕРјРЅР°С‚Сѓ.
   Р›РѕРєР°Р»СЊРЅС‹Р№ С‚СЂР°РЅСЃРїРѕСЂС‚ РЅРµ РІС‹РєР»СЋС‡Р°РµРј, РїРѕРєР° СЃРѕРµРґРёРЅРµРЅРёРµ СЂРµР°Р»СЊРЅРѕ РЅРµ РѕС‚РєСЂРѕРµС‚СЃСЏ. */
function connectWs(url) {
  url = String(url || '').trim();
  if (!url) { setStatus('err', 'РЅРµС‚ URL'); setWsStatus('РЈРєР°Р¶Рё URL WebSocket-СЃРµСЂРІРµСЂР°.'); return false; }
  if (!/^wss?:\/\//i.test(url)) { setStatus('err', 'РЅРµРІРµСЂРЅС‹Р№ URL'); setWsStatus('URL РґРѕР»Р¶РµРЅ РЅР°С‡РёРЅР°С‚СЊСЃСЏ СЃ ws:// РёР»Рё wss://'); return false; }

  closeWs();
  try {
    const ws = new WebSocket(url);
    sync.ws = ws;
    setStatus('connecting', 'РїРѕРґРєР»СЋС‡РµРЅРёРµвЂ¦');
    setWsStatus('РџРѕРґРєР»СЋС‡РµРЅРёРµ Рє ' + url + ' вЂ¦');

    ws.onopen = () => {
      if (sync.ws !== ws) return;
      state.transportMode = 'ws';
      closeLocal();                       // Р»РѕРєР°Р»СЊРЅР°СЏ СЃРёРЅС…СЂРѕРЅРёР·Р°С†РёСЏ Р±РѕР»СЊС€Рµ РЅРµ РЅСѓР¶РЅР°
      LS.set('wsUrl', url);
      if (els.wsUrl) els.wsUrl.value = url;
      setStatus('ws', 'РѕРЅР»Р°Р№РЅ');
      setWsStatus('РџРѕРґРєР»СЋС‡РµРЅРѕ: ' + url);
      setModeHint('РћРЅР»Р°Р№РЅ-СЂРµР¶РёРј: WebSocket вЂ” СЃРёРЅС…СЂРѕРЅРёР·Р°С†РёСЏ РјРµР¶РґСѓ Р»СЋР±С‹РјРё СѓСЃС‚СЂРѕР№СЃС‚РІР°РјРё.');
      send({ t: 'hello', payload: presencePayload() });
      toast('РџРѕРґРєР»СЋС‡РµРЅРѕ Рє СЃРµСЂРІРµСЂСѓ СЃРёРЅС…СЂРѕРЅРёР·Р°С†РёРё вњ…', 'ok');
    };

    ws.onmessage = e => handle(e.data);

    ws.onerror = () => {
      if (sync.ws !== ws) return;
      setStatus('err', 'РѕС€РёР±РєР° WS');
      setWsStatus('РћС€РёР±РєР° СЃРѕРµРґРёРЅРµРЅРёСЏ СЃ ' + url);
    };

    ws.onclose = () => {
      if (sync.ws !== ws) return;
      sync.ws = null;
      const wasOnline = state.transportMode === 'ws';
      state.transportMode = 'local';
      setWsStatus(wasOnline ? 'РЎРѕРµРґРёРЅРµРЅРёРµ РїРѕС‚РµСЂСЏРЅРѕ. Р Р°Р±РѕС‚Р°РµС‚ Р»РѕРєР°Р»СЊРЅС‹Р№ СЂРµР¶РёРј.' : 'РќРµ СѓРґР°Р»РѕСЃСЊ РїРѕРґРєР»СЋС‡РёС‚СЊСЃСЏ. Р Р°Р±РѕС‚Р°РµС‚ Р»РѕРєР°Р»СЊРЅС‹Р№ СЂРµР¶РёРј.');
      if (wasOnline) toast('РЎРѕРµРґРёРЅРµРЅРёРµ РїРѕС‚РµСЂСЏРЅРѕ вЂ” РїРµСЂРµРєР»СЋС‡Р°РµРјСЃСЏ Рє Р»РѕРєР°Р»СЊРЅРѕРјСѓ СЂРµР¶РёРјСѓ.', 'warn');
      openLocal();
    };

    return true;
  } catch (e) {
    setStatus('err', 'РѕС€РёР±РєР° WS');
    setWsStatus('РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕР·РґР°С‚СЊ WebSocket.');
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

/* Heartbeat + РѕС‡РёСЃС‚РєР° РѕС‚РєР»СЋС‡РёРІС€РёС…СЃСЏ */
let hbTimer = null, pruneTimer = null;

function presencePayload() {
  return { name: state.name || 'Р“РѕСЃС‚СЊ', avatar: state.avatar || 'рџЋ¬', ready: state.ready };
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

/* в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ РћР±СЂР°Р±РѕС‚С‡РёРє РІС…РѕРґСЏС‰РёС… СЃРѕРѕР±С‰РµРЅРёР№ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ */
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
        toast((p.name || 'РЈС‡Р°СЃС‚РЅРёРє') + ' РѕС‚РєР»СЋС‡РёР»СЃСЏ', 'warn');
      }
      break;

    /* РЎРёРЅС…СЂРѕРЅРёР·Р°С†РёСЏ РїР»РµРµСЂР° */
    case 'state':
      applyRemoteState(p);
      break;

    /* РћРґРёРЅ СѓС‡Р°СЃС‚РЅРёРє РІС‹Р±СЂР°Р» РІРёРґРµРѕ вЂ” РѕСЃС‚Р°Р»СЊРЅС‹Рµ РїРѕРґС…РІР°С‚С‹РІР°СЋС‚ СЃСЃС‹Р»РєСѓ */
    case 'source':
      applyRemoteSource(p);
      break;

    /* Р§Р°С‚ */
    case 'chat':
      if (p.text) {
        chatAdd({
          id: p.id || (uid() + Date.now()),
          from: msg.from,
          name: p.name || 'Р“РѕСЃС‚СЊ',
          avatar: p.avatar || 'рџЋ¬',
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
      typingIndicator(p.name || 'Р“РѕСЃС‚СЊ');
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
  /* lastSeen СЃС‚Р°РІРёРј РџРћРЎР›Р• СЃР»РёСЏРЅРёСЏ вЂ” РёРЅР°С‡Рµ СЃС‚Р°СЂРѕРµ Р·РЅР°С‡РµРЅРёРµ РёР· prev РїРµСЂРµС‚РёСЂР°Р»Рѕ СЃРІРµР¶РµРµ */
  state.peers.set(id, Object.assign(
    { name: 'Р“РѕСЃС‚СЊ', avatar: 'рџЋ¬', ready: false },
    prev, p,
    { lastSeen: Date.now() }
  ));
  renderPeers();
  refreshReadyIfOpen();
  if (isNew) {
    toast((p.name || 'РЈС‡Р°СЃС‚РЅРёРє') + ' РїРѕРґРєР»СЋС‡РёР»СЃСЏ рџ‘‹', 'ok');
    // РѕС‚РІРµС‡Р°РµРј СЃРІРѕРёРј РїСЂРёСЃСѓС‚СЃС‚РІРёРµРј, РёРЅР°С‡Рµ РЅРѕРІС‹Р№ СѓС‡Р°СЃС‚РЅРёРє СѓРІРёРґРёС‚ РЅР°СЃ С‚РѕР»СЊРєРѕ
    // РїРѕСЃР»Рµ СЃР»РµРґСѓСЋС‰РµРіРѕ heartbeat (РґРѕ 12 СЃРµРєСѓРЅРґ)
    send({ t: 'hb', payload: presencePayload() });
    // Рё РѕС‚РґР°С‘Рј С‚РµРєСѓС‰РµРµ РІРёРґРµРѕ, С‡С‚РѕР±С‹ РѕРїРѕР·РґР°РІС€РёР№ СЃСЂР°Р·Сѓ СѓРІРёРґРµР» С‚Рѕ Р¶Рµ СЃР°РјРѕРµ
    broadcastSource();
    syncTextUpdate();
  }
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ РџР РРњР•РќР•РќРР• РЎРћРЎРўРћРЇРќРРЇ РџР›Р•Р•Р Рђ в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
function applyRemoteState(p) {
  const v = els.video;
  if (!v || !v.getAttribute('src')) return;
  // Р·Р°С‰РёС‚Р° РѕС‚ В«РіРѕРЅРєРёВ»: РµСЃР»Рё С‚РѕР»СЊРєРѕ С‡С‚Рѕ Р±С‹Р»Рѕ Р»РѕРєР°Р»СЊРЅРѕРµ РґРµР№СЃС‚РІРёРµ вЂ” РїСЂРѕРїСѓСЃРєР°РµРј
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
    toast('Р‘СЂР°СѓР·РµСЂ Р·Р°Р±Р»РѕРєРёСЂРѕРІР°Р» Р°РІС‚РѕРІРѕСЃРїСЂРѕРёР·РІРµРґРµРЅРёРµ вЂ” РЅР°Р¶РјРё В«РРіСЂР°С‚СЊВ».', 'warn');
  }
  finishApply();
}

function finishApply() {
  state.applyingRemote = false;
  syncTextUpdate('РЎРёРЅС…СЂРѕРЅРёР·РёСЂРѕРІР°РЅРѕ СЃ СѓС‡Р°СЃС‚РЅРёРєРѕРј');
}

/* Р Р°СЃСЃС‹Р»РєР° СЃРѕСЃС‚РѕСЏРЅРёСЏ */
let lastPush = 0;
function pushState(force) {
  const v = els.video;
  if (!v || state.suppressPush || !v.getAttribute('src') || !isFinite(v.duration) || v.duration <= 0) return;
  const now = Date.now();
  if (!force && now - lastPush < STATE_PUSH_MS) return;
  lastPush = now;
  send({ t: 'state', payload: { playing: !v.paused && !v.ended, time: v.currentTime } });
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ Р§РђРў в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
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
    '<button type="button" data-rx="вќ¤пёЏ" aria-label="РЎРµСЂРґРµС‡РєРѕ">вќ¤пёЏ</button>' +
    '<button type="button" data-rx="рџ”Ґ" aria-label="РћРіРѕРЅСЊ">рџ”Ґ</button>' +
    '<button type="button" data-rx="рџ‚" aria-label="РЎРјРµС…">рџ‚</button>' +
    '</div>';
  renderReactionsInto(el, m.reactions || {});
  return el;
}

function renderReactionsInto(el, map) {
  const row = el.querySelector('.rx-row');
  if (!row) return;
  const keys = Object.keys(map || {}).filter(k => Number(map[k]) > 0);
  /* esc() РѕР±СЏР·Р°С‚РµР»РµРЅ: emoji РїСЂРёС…РѕРґРёС‚ РёР· СЃРµС‚Рё Рё СЂР°РЅСЊС€Рµ РІСЃС‚Р°РІР»СЏР»СЃСЏ РІ innerHTML РєР°Рє РµСЃС‚СЊ */
  row.innerHTML = keys.map(k => '<span class="rx-count">' + esc(k) + ' ' + (Number(map[k]) || 0) + '</span>').join('');
}

/* Р”РѕР±Р°РІР»СЏРµС‚ СЃРѕРѕР±С‰РµРЅРёРµ РѕРґРёРЅ СЂР°Р· (РґРµРґСѓРї РїРѕ id) СЃСЂР°Р·Сѓ РІ РѕР±Р° РєРѕРЅС‚РµР№РЅРµСЂР°. */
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
      name: m.name || 'Р“РѕСЃС‚СЊ',
      avatar: m.avatar || 'рџЋ¬',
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

/* в”Ђв”Ђ РЈРІРµРґРѕРјР»РµРЅРёРµ РїРѕРІРµСЂС… РІРёРґРµРѕ РЅР° С‚РµР»РµС„РѕРЅРµ в”Ђв”Ђ */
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
  // РќР° РїР»Р°РЅС€РµС‚Рµ/РІ Р»Р°РЅРґС€Р°С„С‚Рµ РѕС‚РєСЂС‹С‚Р°СЏ РїР°РЅРµР»СЊ С‡Р°С‚Р° СѓР¶Рµ РїРѕРєР°Р·С‹РІР°РµС‚ СЃРѕРѕР±С‰РµРЅРёРµ.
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
  if (els.chatNoticeAvatar) els.chatNoticeAvatar.textContent = m.avatar || 'рџЋ¬';
  if (els.chatNoticeName) els.chatNoticeName.textContent = m.name || 'Р“РѕСЃС‚СЊ';
  if (els.chatNoticeText) els.chatNoticeText.textContent = m.text || '';
  els.chatNotice.setAttribute('aria-hidden', 'false');
  els.chatNotice.classList.add('on');
  clearTimeout(chatNoticeTimer);
  chatNoticeTimer = setTimeout(hideChatNotice, 4500);
}

/* Р РµР°РєС†РёРё РЅР° СЃРѕРѕР±С‰РµРЅРёСЏ (Р»РѕРєР°Р»СЊРЅРѕ + СЃРёРЅС…СЂРѕРЅРёР·РёСЂСѓСЋС‚СЃСЏ РїРѕ message id) */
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

/* РРЅРґРёРєР°С‚РѕСЂ В«РїРµС‡Р°С‚Р°РµС‚вЂ¦В» */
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
    t.innerHTML = '<span class="dots"><span></span><span></span><span></span></span> ' + esc(name) + ' РїРµС‡Р°С‚Р°РµС‚вЂ¦';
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
    send({ t: 'typing', payload: { name: state.name || 'Р“РѕСЃС‚СЊ' } });
  }, 500);
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ РњРћР‘РР›Р¬РќР«Р™ Р§РђРў: РїР°РЅРµР»СЊ РїРѕРґ РІРёРґРµРѕ / bottom sheet + visualViewport в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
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
  if (isInlineChat()) return;   // РЅР° С‚РµР»РµС„РѕРЅРµ С‡Р°С‚ РІСЃС‚СЂРѕРµРЅ РїРѕРґ РІРёРґРµРѕ Рё РЅРµ Р·Р°РєСЂС‹РІР°РµС‚СЃСЏ
  state.chatOpen = false;
  els.chatSheet.classList.remove('open');
  els.chatSheet.setAttribute('aria-hidden', 'true');
  if (els.btnChatToggle) els.btnChatToggle.setAttribute('aria-expanded', 'false');
  setTimeout(() => { if (els.msgMobile) els.msgMobile.blur(); }, 250);
}

/* РќР° С‚РµР»РµС„РѕРЅРµ РІ РїРѕСЂС‚СЂРµС‚РЅРѕР№ РѕСЂРёРµРЅС‚Р°С†РёРё С‡Р°С‚ РІСЃРµРіРґР° РІРёРґРµРЅ РїРѕРґ РІРёРґРµРѕ. */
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

/* РќР° iOS РєР»Р°РІРёР°С‚СѓСЂР° РјРѕР¶РµС‚ РЅР°РєСЂС‹РІР°С‚СЊ РїРѕР»Рµ вЂ” РєРѕРјРїРµРЅСЃРёСЂСѓРµРј С‡РµСЂРµР· visualViewport */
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

  /* Р’ РїРѕСЂС‚СЂРµС‚РЅРѕРј СЂРµР¶РёРјРµ РїСЂРё РІРІРѕРґРµ С‡Р°С‚ СЂР°Р·РІРѕСЂР°С‡РёРІР°РµС‚СЃСЏ РЅР° РІРµСЃСЊ СЌРєСЂР°РЅ РЅР°Рґ РєР»Р°РІРёР°С‚СѓСЂРѕР№. */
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
      // Р”Р»СЏ РІСЃС‚СЂРѕРµРЅРЅРѕРіРѕ С‡Р°С‚Р° РІС‹СЃРѕС‚Сѓ РЅР°Рґ РєР»Р°РІРёР°С‚СѓСЂРѕР№ Р·Р°РґР°С‘С‚ --kb.
      foot.style.paddingBottom = state.chatOpen && kb > 40 && !isInlineChat()
        ? 'calc(12px + var(--safe-bottom) + ' + Math.min(kb, Math.round(window.innerHeight * 0.6)) + 'px)'
        : '';
    }
  };

  document.addEventListener('focusin', e => {
    if (isInlineChat() && e.target && e.target.matches && e.target.matches('input, textarea')) {
      // Р РµР¶РёРј РІРєР»СЋС‡РёС‚СЃСЏ, РєРѕРіРґР° visualViewport СЃРѕРѕР±С‰РёС‚ Рѕ СЂРµР°Р»СЊРЅРѕ РѕС‚РєСЂС‹С‚РѕР№ РєР»Р°РІРёР°С‚СѓСЂРµ.
      setTimeout(() => applyChatKeyboard(), 0);
    }
  });
  document.addEventListener('focusout', () => setTimeout(applyChatKeyboard, 120));
  vv.addEventListener('resize', onResize);
  vv.addEventListener('scroll', onResize);
}

/* РЎРІР°Р№Рї РІРЅРёР· Р·Р°РєСЂС‹РІР°РµС‚ С‡Р°С‚ */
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

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ РџР›Р•Р•Р  в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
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
  if (els.btnPlay) els.btnPlay.setAttribute('aria-label', paused ? 'РРіСЂР°С‚СЊ' : 'РџР°СѓР·Р°');
}

function togglePlay() {
  const v = els.video;
  if (!v) return;
  const hasSource = !!v.getAttribute('src') || els.playerOverlay.classList.contains('off');
  if (!hasSource) {
    toast('РЎРЅР°С‡Р°Р»Р° РІС‹Р±РµСЂРё РІРёРґРµРѕ: РІСЃС‚Р°РІСЊ СЃСЃС‹Р»РєСѓ РёР»Рё РѕС‚РєСЂРѕР№ С„Р°Р№Р».', 'warn');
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
    flash(delta > 0 ? '+10СЃ' : 'в€’10СЃ', delta > 0);
  }
  pushState(true);
  showControls();
}

function updateSeek() {
  if (!els.seekCount) return;
  if (els.seekNum) els.seekNum.textContent = String(state.seekCount);
  els.seekCount.title = 'РџРµСЂРµРјРѕС‚РѕРє: ' + state.seekCount;
}

/* Р’РёР·СѓР°Р»СЊРЅР°СЏ РІСЃРїС‹С€РєР° +10СЃ / в€’10СЃ (С„СѓРЅРєС†РёСЏ Р±С‹Р»Р° РІС‹Р·РІР°РЅР°, РЅРѕ РЅРµ СЃСѓС‰РµСЃС‚РІРѕРІР°Р»Р°) */
function flash(text, right) {
  if (!els.fxLayer) return;
  const el = document.createElement('div');
  el.className = 'tap-flash';
  el.textContent = text;
  el.style.left = right ? '66%' : '26%';
  els.fxLayer.appendChild(el);
  void el.offsetWidth;                // РїРµСЂРµР·Р°РїСѓСЃРє Р°РЅРёРјР°С†РёРё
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

/* РЎРІР°Р№Рї РїРѕ РїСЂРѕРіСЂРµСЃСЃ-Р±Р°СЂСѓ */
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

  // РєР»Р°РІРёР°С‚СѓСЂР°-РґРѕСЃС‚СѓРїРЅРѕСЃС‚СЊ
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
    els.progress.setAttribute('aria-valuetext', fmt(v.currentTime) + ' РёР· ' + fmt(v.duration));
  }
}

/* Р“СЂРѕРјРєРѕСЃС‚СЊ */
function updateVolumeUI() {
  const v = els.video;
  if (!v) return;
  if (els.volume) els.volume.value = String(Math.round((v.muted ? 0 : v.volume) * 100));
  const b = document.querySelector('[data-act="mute"]');
  if (b) b.classList.toggle('muted', v.muted || v.volume === 0);
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ РЎРЈР‘РўРРўР Р« (.srt в†’ .vtt РєРѕРЅРІРµСЂСЃРёСЏ) в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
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
    // SRT РѕРїСЂРµРґРµР»СЏРµРј РїРѕ РѕС‚СЃСѓС‚СЃС‚РІРёСЋ Р·Р°РіРѕР»РѕРІРєР° WEBVTT, Р° РЅРµ РїРѕ СЃР»СѓС‡Р°Р№РЅРѕР№ С†РёС„СЂРѕРІРѕР№ СЃС‚СЂРѕРєРµ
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
    toast('РЎСѓР±С‚РёС‚СЂС‹ РїРѕРґРєР»СЋС‡РµРЅС‹ вњ…', 'ok');
  };
  reader.onerror = () => toast('РќРµ СѓРґР°Р»РѕСЃСЊ РїСЂРѕС‡РёС‚Р°С‚СЊ С„Р°Р№Р» СЃСѓР±С‚РёС‚СЂРѕРІ.', 'err');
  reader.readAsText(file);
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ РРЎРўРћР§РќРРљ Р’РР”Р•Рћ: РћР”РРќ Р’Р«Р‘Р РђР› вЂ” Р’РЎР• РЈР’РР”Р•Р›Р в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
function isShareableSource(src) {
  return /^https?:\/\//i.test(String(src || '')) || /^\/\//.test(String(src || ''));
}

function absoluteUrl(src) {
  const s = String(src || '');
  if (!s) return '';
  try { return new URL(s, location.href).href; } catch (e) { return s; }
}

/* РћС‚РїСЂР°РІР»СЏРµРј СЃСЃС‹Р»РєСѓ РЅР° С‚РµРєСѓС‰РµРµ РІРёРґРµРѕ (blob-С„Р°Р№Р»С‹ РґСЂСѓРіРёРј РЅРµРґРѕСЃС‚СѓРїРЅС‹) */
function sendSource(time, playing) {
  if (!state.lastSource) return;
  const src = absoluteUrl(state.lastSource);
  if (!isShareableSource(src)) return;
  send({
    t: 'source',
    payload: {
      src: src,
      label: state.lastSourceLabel || 'РІРёРґРµРѕ',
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

/* Р§СѓР¶РѕР№ РёСЃС‚РѕС‡РЅРёРє: РіСЂСѓР·РёРј Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё Рё РїРѕСЃР»Рµ metadata СЃС‚Р°РІРёРј РІСЂРµРјСЏ/play */
function applyRemoteSource(p) {
  if (!p || !p.src) return;
  const src = absoluteUrl(p.src);
  if (!isShareableSource(src)) return;      // blob:/data: РґСЂСѓРіРѕРјСѓ СѓСЃС‚СЂРѕР№СЃС‚РІСѓ РЅРµ РїРµСЂРµРґР°С‚СЊ

  const v = els.video;
  const ts = Number(p.ts) || 0;
  const current = absoluteUrl(state.lastSource);

  // РЅРµ РѕС‚РєР°С‚С‹РІР°РµРјСЃСЏ Рє РёСЃС‚РѕС‡РЅРёРєСѓ, РєРѕС‚РѕСЂС‹Р№ Р±С‹Р» РІС‹Р±СЂР°РЅ СЂР°РЅСЊС€Рµ РЅР°С€РµРіРѕ
  if (current !== src && state.lastSource && state.sourceTs && ts && ts <= state.sourceTs) return;

  if (current === src && v && v.getAttribute('src')) {
    state.sourceTs = Math.max(state.sourceTs, ts);
    applyRemoteState({ time: p.time, playing: p.playing });
    return;
  }

  if (els.srcUrl) els.srcUrl.value = src;
  loadSource(src, p.label || 'РІРёРґРµРѕ РѕС‚ СѓС‡Р°СЃС‚РЅРёРєР°', {
    broadcast: false,
    remote: true,
    sourceTs: ts,
    resume: { time: Number(p.time) || 0, playing: !!p.playing }
  });
  toast('Р’РёРґРµРѕ РѕС‚ СѓС‡Р°СЃС‚РЅРёРєР°: ' + (p.label || 'СЃСЃС‹Р»РєР°'), 'ok');
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ Р—РђР“Р РЈР—РљРђ Р’РР”Р•Рћ в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
function loadSource(src, label, opts) {
  const v = els.video;
  if (!v || !src) return;
  opts = opts || {};

  state.lastLocalAction = Date.now();
  state.lastSource = src;
  state.lastSourceLabel = label || 'РІРёРґРµРѕ';

  // СЂСѓС‡РЅРѕР№ РІС‹Р±РѕСЂ = РЅРѕРІС‹Р№ В«РіР»Р°РІРЅС‹Р№В» РёСЃС‚РѕС‡РЅРёРє; С‡СѓР¶РѕР№ СЃРѕС…СЂР°РЅСЏРµС‚ РµРіРѕ timestamp
  if (opts.remote) state.sourceTs = Number(opts.sourceTs) || 0;
  else if (!opts.keepTs) state.sourceTs = Math.max(Date.now(), (state.sourceTs || 0) + 1);

  state.pendingResume = opts.resume || null;
  state.suppressPush = !!(opts.remote && opts.resume);

  // РѕСЃРІРѕР±РѕР¶РґР°РµРј РїСЂРѕС€Р»С‹Р№ blob URL, РЅРѕ РЅРµ С‚СЂРѕРіР°РµРј С‚РѕС‚, РєРѕС‚РѕСЂС‹Р№ СЃС‚Р°РІРёРј СЃРЅРѕРІР°
  if (state.objectUrl && state.objectUrl !== src) {
    try { URL.revokeObjectURL(state.objectUrl); } catch (e) {}
    state.objectUrl = null;
  }
  if (/^blob:/i.test(src)) state.objectUrl = src;

  els.playerError.classList.add('hidden');
  els.playerOverlay.classList.add('off');
  els.playerSpinner.classList.add('on');

  try { v.pause(); } catch (e) {}
  v.src = src;                 // в†ђ СЂР°РЅСЊС€Рµ СЃСЃС‹Р»РєР° С‚РѕР»СЊРєРѕ РїРёСЃР°Р»Р°СЃСЊ РІ data-src, РїРѕСЌС‚РѕРјСѓ РІРёРґРµРѕ РЅРµ РіСЂСѓР·РёР»РѕСЃСЊ
  v.load();
  updateVolumeUI();
  showControls();

  // Р»РѕРєР°Р»СЊРЅРѕ РІС‹Р±СЂР°РЅРЅСѓСЋ СЃСЃС‹Р»РєСѓ СЃСЂР°Р·Сѓ СЂР°Р·РґР°С‘Рј РѕСЃС‚Р°Р»СЊРЅС‹Рј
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
                toast('РќР°Р¶РјРё В«РРіСЂР°С‚СЊВ», С‡С‚РѕР±С‹ РїСЂРёСЃРѕРµРґРёРЅРёС‚СЊСЃСЏ Рє РїСЂРѕСЃРјРѕС‚СЂСѓ.', 'warn');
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
      if (!v.getAttribute('src')) break;   // РїСѓСЃС‚РѕР№ src РїСЂРё СЃРјРµРЅРµ РёСЃС‚РѕС‡РЅРёРєР° вЂ” РЅРµ РѕС€РёР±РєР°
      const label = state.lastSourceLabel || 'РІРёРґРµРѕ';
      els.playerErrorMsg.textContent = 'РќРµ СѓРґР°Р»РѕСЃСЊ Р·Р°РіСЂСѓР·РёС‚СЊ ' + label + '. РџСЂРѕРІРµСЂСЊ СЃСЃС‹Р»РєСѓ, CORS РёР»Рё HTTPS.';
      els.playerError.classList.remove('hidden');
      toast('РќРµ СѓРґР°Р»РѕСЃСЊ Р·Р°РіСЂСѓР·РёС‚СЊ РІРёРґРµРѕ. РџСЂРѕРІРµСЂСЊ СЃСЃС‹Р»РєСѓ РёР»Рё CORS/HTTPS-Р·Р°РіРѕР»РѕРІРѕРє.', 'err');
      break;
    }
  }
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ Р›Р•РўРђР®Р©РР• Р Р•РђРљР¦РР в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
function flyEmoji(emoji) {
  if (!els.fxLayer || els.fxLayer.childElementCount >= MAX_FLY) return;
  emoji = String(emoji || '');
  if (FLY.indexOf(emoji) === -1) emoji = 'вќ¤пёЏ';
  const el = document.createElement('div');
  el.className = 'fly';
  el.textContent = emoji;
  el.style.left = (10 + Math.random() * 80) + '%';
  els.fxLayer.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.remove(); }, 2400);
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ РўРћРЎРўР« в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
function toast(text, kind) {
  if (!els.toasts) return;
  const t = document.createElement('div');
  t.className = 'toast';
  t.style.borderLeftColor = kind === 'ok' ? 'var(--ok)' : kind === 'err' ? 'var(--err)' : 'var(--warn)';
  t.textContent = text;
  els.toasts.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 3600);
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ Р Р•РќР”Р•Р  РЈР§РђРЎРўРќРРљРћР’ / Р“РћРўРћР’РќРћРЎРўР¬ в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
function renderPeers() {
  const me = { id: state.peerId, name: state.name || 'РўС‹', avatar: state.avatar || 'рџЋ¬', ready: state.ready, me: true };
  const all = [me].concat(Array.from(state.peers.values()).map(p => ({
    name: p.name || 'Р“РѕСЃС‚СЊ', avatar: p.avatar || 'рџЋ¬', ready: !!p.ready
  })));

  if (els.peersStrip) {
    els.peersStrip.innerHTML = all.slice(0, 6).map(p =>
      '<div class="avatar online" title="' + esc(p.name) + '">' + esc(p.avatar) + '</div>'
    ).join('') + (all.length > 6 ? '<span style="font-size:.7rem;color:var(--muted)">+' + (all.length - 6) + '</span>' : '');
  }

  if (els.peerList) {
    els.peerList.innerHTML = all.map(p =>
      '<li class="peer-row"><div class="avatar online">' + esc(p.avatar) + '</div><span>' + esc(p.name) +
      (p.ready ? ' вњ…' : '') + '</span>' + (p.me ? '<span class="me-tag">С‚С‹</span>' : '') + '</li>'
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
    els.syncText.textContent = n > 1 ? n + ' СѓС‡Р°СЃС‚РЅРёРєР°(РѕРІ) РІ РєРѕРјРЅР°С‚Рµ' : 'РћР¶РёРґР°РЅРёРµ СѓС‡Р°СЃС‚РЅРёРєРѕРІ';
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
      () => toast('РљРѕРјРЅР°С‚Р° СЃРєРѕРїРёСЂРѕРІР°РЅР° рџ“‹', 'ok'),
      () => fallbackCopy(code, 'РљРѕРјРЅР°С‚Р° СЃРєРѕРїРёСЂРѕРІР°РЅР° рџ“‹')
    );
  } else {
    fallbackCopy(code, 'РљРѕРјРЅР°С‚Р° СЃРєРѕРїРёСЂРѕРІР°РЅР° рџ“‹');
  }
}

function copyInvite() {
  const txt = inviteLink();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(
      () => toast('РЎСЃС‹Р»РєР° СЃРєРѕРїРёСЂРѕРІР°РЅР° рџ“‹', 'ok'),
      () => fallbackCopy(txt, 'РЎСЃС‹Р»РєР° СЃРєРѕРїРёСЂРѕРІР°РЅР° рџ“‹')
    );
  } else {
    fallbackCopy(txt, 'РЎСЃС‹Р»РєР° СЃРєРѕРїРёСЂРѕРІР°РЅР° рџ“‹');
  }
}

function fallbackCopy(t, okMsg) {
  const ta = document.createElement('textarea');
  ta.value = t;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); toast(okMsg || 'РЎСЃС‹Р»РєР° СЃРєРѕРїРёСЂРѕРІР°РЅР° рџ“‹', 'ok'); }
  catch (e) { toast('РќРµ СѓРґР°Р»РѕСЃСЊ СЃРєРѕРїРёСЂРѕРІР°С‚СЊ.', 'err'); }
  ta.remove();
}

function renderReady() {
  const rows = [{
    name: state.name || 'РўС‹', avatar: state.avatar || 'рџЋ¬', ready: state.ready
  }].concat(Array.from(state.peers.values()).map(p => ({
    name: p.name || 'Р“РѕСЃС‚СЊ', avatar: p.avatar || 'рџЋ¬', ready: !!p.ready
  })));

  if (els.readyList) {
    els.readyList.innerHTML = rows.map(p =>
      '<li class="ready-row"><div class="avatar">' + esc(p.avatar) + '</div><span>' + esc(p.name) +
      (p.ready ? ' вњ…' : '') + '</span><span class="st ' + (p.ready ? 'yes' : 'no') + '">' +
      (p.ready ? 'РіРѕС‚РѕРІ' : 'Р¶РґС‘С‚') + '</span></li>'
    ).join('');
  }

  if (els.readyHint) {
    const notReady = rows.filter(r => !r.ready).length;
    if (rows.length > 1 && notReady === 0) els.readyHint.textContent = 'Р’СЃРµ РіРѕС‚РѕРІС‹ вЂ” РјРѕР¶РЅРѕ СЃРјРѕС‚СЂРµС‚СЊ! рџЋ¬';
    else if (notReady === 0) els.readyHint.textContent = 'РўС‹ РіРѕС‚РѕРІ вЂ” Р¶РґС‘Рј РѕСЃС‚Р°Р»СЊРЅС‹С….';
    else els.readyHint.textContent = notReady + ' РЅРµ РіРѕС‚РѕРІРѕ(С‹)';
  }
}

function refreshReadyIfOpen() {
  if (els.readyModal && !els.readyModal.classList.contains('hidden')) renderReady();
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ РљРћРњРќРђРўРђ / HASH-Р РћРЈРўРРќР“ в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
function roomIdFromHash() {
  const m = (location.hash || '').match(/room=([A-Za-z0-9_-]{3,16})/);
  if (m) return m[1].toUpperCase();
  // РіРµРЅРµСЂРёСЂСѓРµРј РЅРѕРІС‹Р№ ID Р±РµР· РЅРµРѕРґРЅРѕР·РЅР°С‡РЅС‹С… СЃРёРјРІРѕР»РѕРІ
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
  if (document.title.indexOf('CinemaSync') === 0) document.title = 'CinemaSync вЂ” #' + state.room;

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

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ UI-РЎР’РЇР—РљР в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
function bindChatContainer(c) {
  if (!c) return;

  c.addEventListener('click', e => {
    const act = e.target.closest('[data-rx]');
    if (act) {
      reactOn(act.closest('.msg'), act.dataset.rx, true);
    }
  });

  // РґРІРѕР№РЅРѕР№ РєР»РёРє РїРѕ СЃРѕРѕР±С‰РµРЅРёСЋ вЂ” Р±С‹СЃС‚СЂР°СЏ СЂРµР°РєС†РёСЏ вќ¤пёЏ
  c.addEventListener('dblclick', e => {
    if (e.target.closest('.msg-acts')) return;
    const msg = e.target.closest('.msg:not(.system)');
    if (msg) reactOn(msg, 'вќ¤пёЏ', true);
  });
}

function bind() {
  /* РєРѕРЅС‚СЂРѕР»С‹ РїР»РµРµСЂР° (РґРµР»РµРіР°С†РёСЏ вЂ” С‡С‚РѕР±С‹ РЅРµ С‚РµСЂСЏС‚СЊ СЌР»РµРјРµРЅС‚С‹) */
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
          toast(tr.mode === 'showing' ? 'РЎСѓР±С‚РёС‚СЂС‹ РІРєР».' : 'РЎСѓР±С‚РёС‚СЂС‹ РІС‹РєР».', 'ok');
        } else {
          toast('РЎСѓР±С‚РёС‚СЂРѕРІ РЅРµС‚. Р—Р°РіСЂСѓР·Рё .vtt/.srt.', 'warn');
        }
        break;
      }
      case 'fs': fullscreen(); break;
      case 'syncTime':
        pushState(true);
        toast('Р’СЂРµРјСЏ СЃРёРЅС…СЂРѕРЅРёР·РёСЂРѕРІР°РЅРѕ вЏ±', 'ok');
        break;
    }
  });

  /* С‚Р°Рї РїРѕ РІРёРґРµРѕ: РґРІРѕР№РЅРѕР№ С‚Р°Рї = РїРµСЂРµРјРѕС‚РєР°, РѕРґРёРЅР°СЂРЅС‹Р№ = РєРѕРЅС‚СЂРѕР»С‹/play */
  els.playerWrap.addEventListener('click', e => {
    if (e.target.closest('.controls') || e.target.closest('.player-overlay') ||
        e.target.closest('.player-error') || e.target.closest('.react-bar')) return;
    handleTapAt(e.clientX);
  });
  els.playerWrap.addEventListener('mousemove', () => { if (!isTouch) showControls(); });
  els.playerWrap.addEventListener('touchstart', () => {}, { passive: true }); // iOS: РЅРµ РјРµС€Р°РµРј Р¶РµСЃС‚Р°Рј

  /* Р»РµС‚Р°СЋС‰РёРµ СЂРµР°РєС†РёРё */
  if (els.reactBar) {
    els.reactBar.addEventListener('click', e => {
      const b = e.target.closest('[data-fly]');
      if (!b) return;
      const emoji = b.dataset.fly;
      flyEmoji(emoji);
      send({ t: 'fly', payload: { emoji: emoji } });
    });
  }

  /* РіСЂРѕРјРєРѕСЃС‚СЊ (С‚РѕР»СЊРєРѕ РґРµСЃРєС‚РѕРї) */
  if (els.volume) {
    els.volume.addEventListener('input', () => {
      const val = Number(els.volume.value) / 100;
      els.video.volume = val;
      els.video.muted = val === 0;
      updateVolumeUI();
    });
  }
  els.video.addEventListener('volumechange', updateVolumeUI);

  /* РїСЂРѕРіСЂРµСЃСЃ-Р±Р°СЂ */
  setupProgressSwipe();

  /* РІРёРґРµРѕ-СЃРѕР±С‹С‚РёСЏ */
  ['loadedmetadata', 'canplay', 'canplaythrough', 'waiting', 'play', 'playing', 'timeupdate',
    'seeked', 'pause', 'ended', 'volumechange', 'error'].forEach(ev => els.video.addEventListener(ev, onVideoEvent));

  /* РёСЃС‚РѕС‡РЅРёРєРё */
  if (els.sourceForm) {
    els.sourceForm.addEventListener('submit', e => {
      e.preventDefault();
      const url = els.srcUrl.value.trim();
      if (!url) { toast('Р’СЃС‚Р°РІСЊ СЃСЃС‹Р»РєСѓ РЅР° РІРёРґРµРѕ.', 'warn'); return; }
      loadSource(url, 'РІРёРґРµРѕ РїРѕ СЃСЃС‹Р»РєРµ');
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
      toast('Р›РѕРєР°Р»СЊРЅС‹Р№ С„Р°Р№Р» РЅРµ РїРµСЂРµРґР°С‘С‚СЃСЏ РґСЂСѓРіРёРј вЂ” РґР»СЏ СЃРѕРІРјРµСЃС‚РЅРѕРіРѕ РїСЂРѕСЃРјРѕС‚СЂР° РІСЃС‚Р°РІСЊ СЃСЃС‹Р»РєСѓ.', 'warn');
      e.target.value = '';               // РјРѕР¶РЅРѕ РІС‹Р±СЂР°С‚СЊ С‚РѕС‚ Р¶Рµ С„Р°Р№Р» РїРѕРІС‚РѕСЂРЅРѕ
    });
  }

  /* РїРѕРІС‚РѕСЂ РїРѕСЃР»Рµ РѕС€РёР±РєРё */
  if (els.playerRetry) els.playerRetry.addEventListener('click', retryLoad);

  /* СЃСѓР±С‚РёС‚СЂС‹ */
  if (els.btnSubsFile && els.srcSubs) els.btnSubsFile.addEventListener('click', () => els.srcSubs.click());
  if (els.srcSubs) {
    els.srcSubs.addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (f) attachSubs(f);
      e.target.value = '';
    });
  }

  /* С‡Р°С‚: С„РѕСЂРјС‹ (РґРµСЃРєС‚РѕРїРЅР°СЏ СЃРѕР·РґР°С‘С‚СЃСЏ РІ setupChatDesktop) + РјРѕР±РёР»СЊРЅР°СЏ */
  $$('.chat-form, #chatFormMobile').forEach(form => {
    form.addEventListener('submit', e => {
      e.preventDefault();
      submitChat(form.querySelector('input'));
    });
    form.querySelectorAll('input').forEach(inp => inp.addEventListener('input', onChatInput));
  });

  /* СЂРµР°РєС†РёРё РЅР° СЃРѕРѕР±С‰РµРЅРёСЏ */
  chatTargets().forEach(bindChatContainer);

  /* С‡Р°С‚-РєРЅРѕРїРєР° / bottom sheet (РЅР° С‚РµР»РµС„РѕРЅРµ РІ РїРѕСЂС‚СЂРµС‚Рµ С‡Р°С‚ СѓР¶Рµ РѕС‚РєСЂС‹С‚) */
  els.btnChatToggle.addEventListener('click', () => state.chatOpen ? closeSheet() : openSheet());
  if (els.btnCloseSheet) els.btnCloseSheet.addEventListener('click', closeSheet);
  setupSheetDrag();
  setupVisualViewport();

  /* Р±РѕРєРѕРІС‹Рµ С‚Р°Р±С‹ (РґРµСЃРєС‚РѕРї) */
  $$('.tab[data-tab]').forEach(t => t.addEventListener('click', () => {
    $$('.tab').forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    const name = t.dataset.tab;
    if (els.panelChat) els.panelChat.classList.toggle('hidden', name !== 'chat');
    if (els.panelRoom) els.panelRoom.classList.toggle('hidden', name !== 'room');
  }));

  /* РїСЂРёРіР»Р°С€РµРЅРёРµ */
  if (els.roomPill) els.roomPill.addEventListener('click', copyRoomCode);
  if (els.btnCopyInvite2) els.btnCopyInvite2.addEventListener('click', copyInvite);

  /* РЅР°СЃС‚СЂРѕР№РєРё */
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
      if (ok) toast('РџРѕРґРєР»СЋС‡Р°РµРјСЃСЏвЂ¦', 'warn');
    });
  }
  if (els.btnWsDisconnect) {
    els.btnWsDisconnect.addEventListener('click', () => {
      closeRemote();
      state.transportMode = 'local';
      LS.set('wsUrl', '');
      if (els.wsUrl) els.wsUrl.value = '';
      setWsStatus('РћС‚РєР»СЋС‡РµРЅРѕ.');
      openLocal();
      toast('Р›РѕРєР°Р»СЊРЅС‹Р№ СЂРµР¶РёРј РІРѕСЃСЃС‚Р°РЅРѕРІР»РµРЅ.', 'ok');
    });
  }

  /* РіРѕС‚РѕРІРЅРѕСЃС‚СЊ */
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
      toast('РўС‹ РіРѕС‚РѕРІ СЃРјРѕС‚СЂРµС‚СЊ! рџЋ¬', 'ok');
    });
  }

  /* РєР»Р°РІРёР°С‚СѓСЂР° (РґРµСЃРєС‚РѕРї) */
  document.addEventListener('keydown', e => {
    // Escape РѕР±СЂР°Р±Р°С‚С‹РІР°РµРј РґР°Р¶Рµ РєРѕРіРґР° С„РѕРєСѓСЃ РІ РїРѕР»Рµ РІРІРѕРґР°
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

  /* СѓС…РѕРґРёРј СЃРѕ СЃС‚СЂР°РЅРёС†С‹ вЂ” СЃРѕРѕР±С‰Р°РµРј РѕР± РѕС‚РєР»СЋС‡РµРЅРёРё */
  window.addEventListener('beforeunload', () => send({ t: 'bye' }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hideChatNotice(); return; }
    send({ t: 'hb', payload: presencePayload() });
  });

  /* СЃРјРµРЅР° РєРѕРјРЅР°С‚С‹ РїРѕ СЃСЃС‹Р»РєРµ Р±РµР· РїРµСЂРµР·Р°РіСЂСѓР·РєРё */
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
    els.video.webkitEnterFullscreen();     // iPhone: С‚РѕР»СЊРєРѕ РЅР°С‚РёРІРЅРѕРµ РїРѕР»РЅРѕСЌРєСЂР°РЅРЅРѕРµ РІРёРґРµРѕ
  } else {
    toast('РџРѕР»РЅС‹Р№ СЌРєСЂР°РЅ РЅРµРґРѕСЃС‚СѓРїРµРЅ РІ СЌС‚РѕРј Р±СЂР°СѓР·РµСЂРµ.', 'warn');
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
    name: state.name || 'РўС‹',
    avatar: state.avatar || 'рџЋ¬',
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

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ РЎРўРђР Рў в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
function setDefaultProfile() {
  if (!state.name) state.name = 'Р“РѕСЃС‚СЊ-' + uid().slice(2, 6).toUpperCase();
  if (!state.avatar) state.avatar = 'рџЋ¬';
  if (els.userName) els.userName.value = state.name;
  if (els.userEmoji) els.userEmoji.value = state.avatar;
}

function setupChatDesktop() {
  if (!els.panelChat) return;
  els.panelChat.innerHTML =
    '<div class="chat-wrap">' +
      '<div class="chat-scroll" id="desktopChatBody"></div>' +
      '<form class="chat-form" autocomplete="off">' +
        '<label class="sr-only" for="msgDesktop">РЎРѕРѕР±С‰РµРЅРёРµ</label>' +
        '<input id="msgDesktop" type="text" enterkeyhint="send" placeholder="РќР°РїРёСЃР°С‚СЊвЂ¦">' +
        '<button class="btn accent small" type="submit" aria-label="РћС‚РїСЂР°РІРёС‚СЊ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m20.5 3.5-8.2 17-2.6-6.9-6.7-2.6 17.5-7.5Z"/><path d="m9.7 13.6 5-5"/></svg></button>' +
      '</form>' +
    '</div>';
  els.desktopChatBody = document.getElementById('desktopChatBody');
}

function bindProfile() {
  const save = () => {
    state.name = (els.userName.value || '').trim() || 'Р“РѕСЃС‚СЊ';
    state.avatar = (els.userEmoji.value || '').trim() || 'рџЋ¬';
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

  // РµСЃР»Рё WebSocket-URL СЃРѕС…СЂР°РЅС‘РЅ вЂ” РїРѕРґРєР»СЋС‡Р°РµРјСЃСЏ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё
  const savedUrl = LS.get('wsUrl', '');
  if (savedUrl) {
    if (els.wsUrl) els.wsUrl.value = savedUrl;
    connectWs(savedUrl);
  } else {
    setWsStatus('РќРµ РїРѕРґРєР»СЋС‡РµРЅРѕ. Р›РѕРєР°Р»СЊРЅС‹Р№ СЂРµР¶РёРј.');
  }

  // РѕР±СЂР°Р±РѕС‚РєР° РІРІРѕРґР° РЅРѕРјРµСЂР° РєРѕРјРЅР°С‚С‹
  function normalizeRoomCode(v) {
    return String(v || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  }
  function joinRoomByInput() {
    const raw = (els.roomNum && els.roomNum.value) ? els.roomNum.value : '';
    const num = normalizeRoomCode(raw);
    if (!num) { toast('Р’РІРµРґРё РЅРѕРјРµСЂ РєРѕРјРЅР°С‚С‹ (3вЂ“16 СЃРёРјРІРѕР»РѕРІ).', 'warn'); return; }
    if (num.length < 3) { toast('РќРѕРјРµСЂ РєРѕРјРЅР°С‚С‹ СЃР»РёС€РєРѕРј РєРѕСЂРѕС‚РєРёР№ (РјРёРЅРёРјСѓРј 3 СЃРёРјРІРѕР»Р°).', 'warn'); return; }
    if (num === state.room) { toast('РўС‹ СѓР¶Рµ РІ СЌС‚РѕР№ РєРѕРјРЅР°С‚Рµ.', 'ok'); return; }
    state.room = num;
    if (els.roomNum) els.roomNum.value = num;
    try { history.replaceState(null, '', '#room=' + encodeURIComponent(state.room)); } catch (e) { location.hash = '#room=' + encodeURIComponent(state.room); }
    initRoom();
    toast('РџРѕРґРєР»СЋС‡РµРЅРёРµ Рє РєРѕРјРЅР°С‚Рµ #' + num, 'ok');
  }
  if (els.roomNum) {
    els.roomNum.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); joinRoomByInput(); } });
    document.getElementById('btnJoinRoom').addEventListener('click', joinRoomByInput);
  }
}

/* Р°РІС‚РѕР·Р°РїСѓСЃРє РїРѕСЃР»Рµ DOMContentLoaded */
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

})();
