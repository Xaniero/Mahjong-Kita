import { createTileHTML, getTileNameId, getTileDetailInfo } from './tiles.js';
import { WINNING_HANDS_CATALOG } from './winningHands.js';
import { loadProfile, resetProfile, recordRoundOutcome, recordMatchOutcome, getCollectionProgress } from './profile.js';
import { Mahjong3DScene, CHARACTER_ROSTER, getCharacterPreset } from './scene3d.js';
import { createGameTransport, loadTurnConfig, saveTurnConfig, hasConfiguredTurn } from './transport.js';
import {
  setSoundConfig,
  getSoundConfig,
  unlockAudio,
  playTileClick,
  playTileDraw,
  playTileDiscard,
  playRiichiSlam,
  playDiceRoll,
  playCallChime,
  playTurnAlert,
  playRonAlert,
  playTimerTick,
  playEmotePop,
  playWinFanfare,
  speakCallout
} from './sound.js';

const SESSION_KEY = 'mahjong_session_v1';
const PREFS_KEY = 'mahjong_prefs_v1';
const WIND_LABELS = ['Timur', 'Selatan', 'Barat', 'Utara'];
const WIND_KANJI = ['東', '南', '西', '北'];
const BOT_DIFFICULTY_LABELS = {
  easy: 'Santai',
  normal: 'Standar',
  hard: 'Taktis'
};
const TILE_SORT_ORDER = [
  '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m',
  '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p',
  '1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s',
  '1z', '2z', '3z', '4z', '5z', '6z', '7z'
];
const TILE_RANK = Object.fromEntries(TILE_SORT_ORDER.map((t, i) => [t, i]));

const ACTION_ICONS = {
  win: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  riichi: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  claim: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/></svg>',
  discard: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 19V5"/><polyline points="5 12 12 5 19 12"/></svg>',
  pass: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
};

const socket = createGameTransport();

const state = {
  room: null,
  selectedTileId: null,
  riichiSelectMode: false,
  chatOpen: false,
  unreadChat: 0,
  lastChatCount: 0,
  lastDiscardKey: null,
  lastPhase: null,
  lastLogId: null,
  lastRoundKey: null,
  lastDrawnId: null,
  showLabels: true,
  colorblind: false,
  turnNotify: true,
  sortMode: 'auto',
  manualOrder: [],
  spectatorPerspective: 0,
  is3D: true,
  scene3d: null,
  inspectedTileType: null,
  timerTargetLocalMs: 0,
  timerDurationSec: 0,
  timerType: null,
  timerKey: null,
  timerActiveForMe: false,
  lastTickSecond: -1,
  lastMyTurnKey: null,
  lastMyClaimKey: null,
  guideHandsMode: 'hongkong'
};

const el = {
  screenHome: document.getElementById('screen-home'),
  screenLobby: document.getElementById('screen-lobby'),
  screenGame: document.getElementById('screen-game'),
  reconnectBanner: document.getElementById('reconnect-banner'),
  reconnectDesc: document.getElementById('reconnect-desc'),
  btnReconnect: document.getElementById('btn-reconnect'),
  btnDismissReconnect: document.getElementById('btn-dismiss-reconnect'),
  inputPlayerName: document.getElementById('input-player-name'),
  tabCreate: document.getElementById('tab-create'),
  tabJoin: document.getElementById('tab-join'),
  formCreate: document.getElementById('form-create'),
  formJoin: document.getElementById('form-join'),
  inputRoomName: document.getElementById('input-room-name'),
  chkRoomPublic: document.getElementById('chk-room-public'),
  selectLength: document.getElementById('select-length'),
  selectMinFan: document.getElementById('select-min-fan'),
  selectUseFlowers: document.getElementById('select-use-flowers'),
  selectBotDifficulty: document.getElementById('select-bot-difficulty'),
  selectTurnTimer: document.getElementById('select-turn-timer'),
  wrapMinFan: document.getElementById('wrap-min-fan'),
  wrapUseFlowers: document.getElementById('wrap-use-flowers'),
  inputRoomCode: document.getElementById('input-room-code'),
  btnJoinSpectate: document.getElementById('btn-join-spectate'),
  homeError: document.getElementById('home-error'),
  homeSpectateOffer: document.getElementById('home-spectate-offer'),
  btnOfferSpectate: document.getElementById('btn-offer-spectate'),
  homeTurnOffer: document.getElementById('home-turn-offer'),
  btnOfferTurn: document.getElementById('btn-offer-turn'),
  btnHomeGuide: document.getElementById('btn-home-guide'),
  btnHomeStats: document.getElementById('btn-home-stats'),
  homeTurnSep: document.getElementById('home-turn-sep'),
  btnHomeTurn: document.getElementById('btn-home-turn'),
  modalTurn: document.getElementById('modal-turn'),
  btnCloseTurn: document.getElementById('btn-close-turn'),
  turnStatusText: document.getElementById('turn-status-text'),
  formTurnConfig: document.getElementById('form-turn-config'),
  inputTurnApi: document.getElementById('input-turn-api'),
  inputTurnUrl: document.getElementById('input-turn-url'),
  inputTurnUser: document.getElementById('input-turn-user'),
  inputTurnPass: document.getElementById('input-turn-pass'),
  turnFormError: document.getElementById('turn-form-error'),
  btnResetTurn: document.getElementById('btn-reset-turn'),
  publicRoomsList: document.getElementById('public-rooms-list'),
  publicRoomsCount: document.getElementById('public-rooms-count'),
  publicRoomsNote: document.getElementById('public-rooms-note'),
  btnRefreshRooms: document.getElementById('btn-refresh-rooms'),

  lobbyRoomTitle: document.getElementById('lobby-room-title'),
  lobbyRoomCode: document.getElementById('lobby-room-code'),
  btnCopyLink: document.getElementById('btn-copy-link'),
  btnCopyCode: document.getElementById('btn-copy-code'),
  btnLeaveLobby: document.getElementById('btn-leave-lobby'),
  lobbyMode: document.getElementById('lobby-mode'),
  lobbyLength: document.getElementById('lobby-length'),
  lobbyMinFan: document.getElementById('lobby-min-fan'),
  lobbyMinFanWrap: document.getElementById('lobby-min-fan-wrap'),
  lobbyFlowers: document.getElementById('lobby-flowers'),
  lobbyFlowersWrap: document.getElementById('lobby-flowers-wrap'),
  lobbyBotDifficulty: document.getElementById('lobby-bot-difficulty'),
  lobbyTurnTimer: document.getElementById('lobby-turn-timer'),
  lobbyVisibility: document.getElementById('lobby-visibility'),
  lobbyCharPicker: document.getElementById('lobby-char-picker'),
  lobbySeats: document.getElementById('lobby-seats'),
  lobbySpectatorsBar: document.getElementById('lobby-spectators-bar'),
  btnStartGame: document.getElementById('btn-start-game'),
  lobbyStartHint: document.getElementById('lobby-start-hint'),
  lobbyChatList: document.getElementById('lobby-chat-list'),
  lobbyChatForm: document.getElementById('lobby-chat-form'),
  lobbyChatInput: document.getElementById('lobby-chat-input'),

  topRoomCode: document.getElementById('top-room-code'),
  topModeBadge: document.getElementById('top-mode-badge'),
  topSpectatorBadge: document.getElementById('top-spectator-badge'),
  btnTopCopy: document.getElementById('btn-top-copy'),
  btnMenuDisplay: document.getElementById('btn-menu-display'),
  displayPopover: document.getElementById('display-popover'),
  btnCloseDisplay: document.getElementById('btn-close-display'),
  btnView3D: document.getElementById('btn-view-3d'),
  btnView2D: document.getElementById('btn-view-2d'),
  popSortGroup: document.getElementById('pop-sort-group'),
  btnSortAuto: document.getElementById('btn-sort-auto'),
  btnSortManual: document.getElementById('btn-sort-manual'),
  btnSortNow: document.getElementById('btn-sort-now'),
  chkLabels: document.getElementById('chk-labels'),
  chkColorblind: document.getElementById('chk-colorblind'),
  btnToggleSound: document.getElementById('btn-toggle-sound'),
  btnToggleEmote: document.getElementById('btn-toggle-emote'),
  btnToggleChat: document.getElementById('btn-toggle-chat'),
  chatUnreadDot: document.getElementById('chat-unread-dot'),
  btnMenuMore: document.getElementById('btn-menu-more'),
  morePopover: document.getElementById('more-popover'),
  moreAlertDot: document.getElementById('more-alert-dot'),
  btnMenuCopyLink: document.getElementById('btn-menu-copy-link'),
  btnHostSeats: document.getElementById('btn-host-seats'),
  seatsAlertDot: document.getElementById('seats-alert-dot'),
  btnGameHistory: document.getElementById('btn-game-history'),
  btnGameStats: document.getElementById('btn-game-stats'),
  btnGameGuide: document.getElementById('btn-game-guide'),
  btnLeaveGame: document.getElementById('btn-leave-game'),

  seatTop: document.getElementById('seat-top'),
  seatLeft: document.getElementById('seat-left'),
  seatRight: document.getElementById('seat-right'),
  webglMount: document.getElementById('webgl-canvas-mount'),
  hudSeatTop: document.getElementById('hud-seat-top'),
  hudSeatLeft: document.getElementById('hud-seat-left'),
  hudSeatRight: document.getElementById('hud-seat-right'),
  bubbleTop: document.getElementById('bubble-top'),
  bubbleLeft: document.getElementById('bubble-left'),
  bubbleRight: document.getElementById('bubble-right'),
  bubbleBottom: document.getElementById('bubble-bottom'),
  hudTicker: document.getElementById('hud-ticker'),
  sliderCameraTilt: document.getElementById('slider-camera-tilt'),
  hudDragDrop: document.getElementById('hud-drag-drop'),
  hudDragText: document.getElementById('hud-drag-text'),
  hudHoverTile: document.getElementById('hud-hover-tile'),
  hudCallBanner: document.getElementById('hud-call-banner'),
  hudCallWord: document.getElementById('hud-call-word'),
  hudCallSub: document.getElementById('hud-call-sub'),
  discardsTop: document.getElementById('discards-top'),
  discardsLeft: document.getElementById('discards-left'),
  discardsRight: document.getElementById('discards-right'),
  discardsBottom: document.getElementById('discards-bottom'),
  compassPlinth: document.getElementById('compass-plinth'),
  compassRoundLabel: document.getElementById('compass-round-label'),
  compassWallCount: document.getElementById('compass-wall-count'),
  compassDoraWrap: document.getElementById('compass-dora-wrap'),
  compassDoraTiles: document.getElementById('compass-dora-tiles'),
  compassHonba: document.getElementById('compass-honba'),
  compassRiichiPot: document.getElementById('compass-riichi-pot'),
  compassScores: document.getElementById('compass-scores'),
  tableTicker: document.getElementById('table-ticker'),
  beginnerCoachText: document.getElementById('beginner-coach-text'),
  btnOpenGuideInline: document.getElementById('btn-open-guide-inline'),
  selfPlate: document.getElementById('self-plate'),
  btnToggleNoCall: document.getElementById('btn-toggle-nocall'),
  labelNoCall: document.getElementById('label-nocall'),
  turnTimerPill: document.getElementById('turn-timer-pill'),
  turnTimerLabel: document.getElementById('turn-timer-label'),
  turnTimerSec: document.getElementById('turn-timer-sec'),
  turnTimerBar: document.getElementById('turn-timer-bar'),
  waitStrip: document.getElementById('wait-strip'),
  actionBar: document.getElementById('action-bar'),
  selfHand: document.getElementById('self-hand'),
  selfMelds: document.getElementById('self-melds'),

  audioPopover: document.getElementById('audio-popover'),
  btnCloseAudio: document.getElementById('btn-close-audio'),
  sliderVolume: document.getElementById('slider-volume'),
  labelVolumePct: document.getElementById('label-volume-pct'),
  chkSfx: document.getElementById('chk-sfx'),
  chkVoice: document.getElementById('chk-voice'),
  chkTurnNotify: document.getElementById('chk-turn-notify'),
  btnTestAudio: document.getElementById('btn-test-audio'),
  turnNotifyFlash: document.getElementById('turn-notify-flash'),
  turnNotifyPill: document.getElementById('turn-notify-pill'),
  playerDock: document.querySelector('.mj-player-dock'),

  emotePopover: document.getElementById('emote-popover'),
  btnCloseEmote: document.getElementById('btn-close-emote'),

  seatsPopover: document.getElementById('seats-popover'),
  btnCloseSeats: document.getElementById('btn-close-seats'),
  seatsPopoverList: document.getElementById('seats-popover-list'),

  gameChatDrawer: document.getElementById('game-chat-drawer'),
  btnCloseChat: document.getElementById('btn-close-chat'),
  gameChatList: document.getElementById('game-chat-list'),
  gameChatForm: document.getElementById('game-chat-form'),
  gameChatInput: document.getElementById('game-chat-input'),

  modalRound: document.getElementById('modal-round'),
  roundModalTitle: document.getElementById('round-modal-title'),
  roundModalBadge: document.getElementById('round-modal-badge'),
  roundModalBody: document.getElementById('round-modal-body'),
  btnNextRound: document.getElementById('btn-next-round'),
  btnBackLobby: document.getElementById('btn-back-lobby'),

  modalHistory: document.getElementById('modal-history'),
  btnCloseHistory: document.getElementById('btn-close-history'),
  historyModalBody: document.getElementById('history-modal-body'),

  modalGuide: document.getElementById('modal-guide'),
  btnCloseGuide: document.getElementById('btn-close-guide'),
  guideTabButtons: document.getElementById('guide-tab-buttons'),
  guideTabHands: document.getElementById('guide-tab-hands'),
  guideTabStats: document.getElementById('guide-tab-stats'),
  guideTabKanji: document.getElementById('guide-tab-kanji'),
  guideTabRules: document.getElementById('guide-tab-rules'),
  guidePanelButtons: document.getElementById('guide-panel-buttons'),
  guidePanelHands: document.getElementById('guide-panel-hands'),
  guidePanelStats: document.getElementById('guide-panel-stats'),
  profileStatsBody: document.getElementById('profile-stats-body'),
  guidePanelKanji: document.getElementById('guide-panel-kanji'),
  guidePanelRules: document.getElementById('guide-panel-rules'),
  handsModeRiichi: document.getElementById('hands-mode-riichi'),
  handsModeHk: document.getElementById('hands-mode-hk'),
  handsCollectionSummary: document.getElementById('hands-collection-summary'),
  handsModeIntro: document.getElementById('hands-mode-intro'),
  handsCatalogList: document.getElementById('hands-catalog-list'),
  kanjiCheatManzu: document.getElementById('kanji-cheat-manzu'),
  kanjiCheatHonors: document.getElementById('kanji-cheat-honors'),
  toast: document.getElementById('toast')
};

function getCharacterAvatarSVG(characterOrSeat, fallbackSeat = 0) {
  const char = typeof characterOrSeat === 'string'
    ? getCharacterPreset(characterOrSeat, fallbackSeat)
    : CHARACTER_ROSTER[characterOrSeat % 4];
  if (char.id === 'kitsune') {
    return `<svg viewBox="0 0 40 40"><polygon points="9,15 13,4 18,13" fill="#ff8c42"/><polygon points="31,15 27,4 22,13" fill="#ff8c42"/><circle cx="20" cy="22" r="12" fill="#ff8c42"/><ellipse cx="20" cy="26" rx="8" ry="6" fill="#fff4dc"/><circle cx="15.5" cy="20" r="2" fill="#17191c"/><circle cx="24.5" cy="20" r="2" fill="#17191c"/><polygon points="18,24 22,24 20,26.5" fill="#17191c"/></svg>`;
  }
  if (char.id === 'panda') {
    return `<svg viewBox="0 0 40 40"><circle cx="11" cy="11" r="5" fill="#23282d"/><circle cx="29" cy="11" r="5" fill="#23282d"/><circle cx="20" cy="22" r="12.5" fill="#f7f5f0"/><ellipse cx="14.8" cy="20.5" rx="3.4" ry="4" fill="#23282d"/><ellipse cx="25.2" cy="20.5" rx="3.4" ry="4" fill="#23282d"/><circle cx="15.2" cy="19.8" r="1.2" fill="#ffffff"/><circle cx="24.8" cy="19.8" r="1.2" fill="#ffffff"/><ellipse cx="20" cy="25.5" rx="2.4" ry="1.6" fill="#23282d"/></svg>`;
  }
  if (char.id === 'neko') {
    return `<svg viewBox="0 0 40 40"><polygon points="9,16 12,5 18,13" fill="#fff7e8"/><polygon points="31,16 28,5 22,13" fill="#fff7e8"/><polygon points="11,14 13,8 16,13" fill="#e63946"/><polygon points="29,14 27,8 24,13" fill="#e63946"/><circle cx="20" cy="22" r="12" fill="#fff7e8"/><circle cx="15.5" cy="20.5" r="2" fill="#17191c"/><circle cx="24.5" cy="20.5" r="2" fill="#17191c"/><circle cx="20" cy="24.5" r="1.6" fill="#ff7b9c"/><circle cx="20" cy="34" r="3" fill="#ffd166"/></svg>`;
  }
  return `<svg viewBox="0 0 40 40"><polygon points="12,13 10,3 17,11" fill="#ffd166"/><polygon points="28,13 30,3 23,11" fill="#ffd166"/><circle cx="20" cy="22" r="12" fill="#27b887"/><ellipse cx="20" cy="26" rx="7.5" ry="5.5" fill="#d9fff0"/><circle cx="15.5" cy="20" r="2" fill="#17191c"/><circle cx="24.5" cy="20" r="2" fill="#17191c"/><polygon points="20,12 22.5,15.5 20,18 17.5,15.5" fill="#c77dff"/></svg>`;
}

let callBannerTimer = null;
function showCallBanner(word, sub, color = '#ffd166', tier = 'normal') {
  if (!el.hudCallBanner) return;
  el.hudCallWord.textContent = word;
  el.hudCallSub.textContent = sub || '';
  el.hudCallBanner.style.setProperty('--call-color', color);
  el.hudCallBanner.classList.remove('is-climax-big', 'is-climax-limit');
  if (tier === 'big') el.hudCallBanner.classList.add('is-climax-big');
  if (tier === 'limit') el.hudCallBanner.classList.add('is-climax-limit');
  el.hudCallBanner.classList.add('hidden');
  void el.hudCallBanner.offsetWidth;
  el.hudCallBanner.classList.remove('hidden');
  clearTimeout(callBannerTimer);
  const durationMs = tier === 'limit' ? 2500 : (tier === 'big' ? 2100 : 1250);
  callBannerTimer = setTimeout(() => {
    el.hudCallBanner.classList.add('hidden');
    el.hudCallBanner.classList.remove('is-climax-big', 'is-climax-limit');
  }, durationMs);
}

function getWinClimaxInfo(mode, roundResult) {
  const winType = roundResult.type === 'tsumo' ? 'Tsumo' : 'Ron';
  const han = (roundResult.evalRes && roundResult.evalRes.han) || 0;
  const winnerName = roundResult.winnerName || 'Pemain';

  if (mode === 'riichi') {
    const limit = (roundResult.evalRes && roundResult.evalRes.limitName) || '';
    if (han >= 11) {
      return { tier: 'limit', word: `${(limit || 'YAKUMAN').toUpperCase()}!`, sub: `${winnerName} • ${winType} (${han} Han)`, color: '#ff9f43' };
    }
    if (han >= 5) {
      return { tier: 'big', word: `${(limit || 'MANGAN').toUpperCase()}!`, sub: `${winnerName} • ${winType} (${han} Han)`, color: '#ffd166' };
    }
    return { tier: 'normal', word: `${winType.toUpperCase()}!`, sub: `${winnerName} • ${han} Han`, color: '#ff5d73' };
  }

  if (han >= 8) {
    return { tier: 'limit', word: `LIMIT! ${han} FAN`, sub: `${winnerName} • ${winType}`, color: '#ff9f43' };
  }
  if (han >= 5) {
    return { tier: 'big', word: `DAHSYAT! ${han} FAN`, sub: `${winnerName} • ${winType}`, color: '#ffd166' };
  }
  if (han >= 3) {
    return { tier: 'big', word: `MANTAP! ${han} FAN`, sub: `${winnerName} • ${winType}`, color: '#ffd166' };
  }
  return { tier: 'normal', word: `${winType.toUpperCase()}!`, sub: `${winnerName} • ${han} Fan`, color: '#ff5d73' };
}

let turnFlashTimer = null;
let turnCueTimer = null;
let titleBlinkTimer = null;
const DEFAULT_PAGE_TITLE = typeof document !== 'undefined' ? document.title : 'Mahjong Kita';

function stopTitleBlink() {
  if (titleBlinkTimer) {
    clearInterval(titleBlinkTimer);
    titleBlinkTimer = null;
  }
  if (typeof document !== 'undefined') {
    document.title = DEFAULT_PAGE_TITLE;
  }
}

function startTitleBlink(prefix) {
  if (typeof document === 'undefined' || !document.hidden) return;
  stopTitleBlink();
  let flip = true;
  document.title = `${prefix} — Mahjong Kita`;
  titleBlinkTimer = setInterval(() => {
    if (!document.hidden) {
      stopTitleBlink();
      return;
    }
    flip = !flip;
    document.title = flip ? `${prefix} — Mahjong Kita` : DEFAULT_PAGE_TITLE;
  }, 900);
}

function triggerVibration(pattern) {
  if (!state.turnNotify) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch (_) {}
}

function triggerTurnNotification(kind = 'turn') {
  const isRon = kind === 'ron';
  const isClaim = kind === 'claim';

  if (isRon) {
    triggerVibration([90, 45, 90, 45, 130]);
    startTitleBlink('[BISA MENANG!]');
  } else if (isClaim) {
    triggerVibration([45, 35, 55]);
    startTitleBlink('[KLAIM UBIN]');
  } else {
    triggerVibration([70, 45, 95]);
    startTitleBlink('[GILIRANMU!]');
  }

  if (!state.turnNotify) return;

  if (el.turnNotifyFlash) {
    el.turnNotifyFlash.classList.remove('hidden', 'is-turn', 'is-claim', 'is-ron');
    void el.turnNotifyFlash.offsetWidth;
    el.turnNotifyFlash.classList.add(isRon ? 'is-ron' : (isClaim ? 'is-claim' : 'is-turn'));
    clearTimeout(turnFlashTimer);
    turnFlashTimer = setTimeout(() => {
      el.turnNotifyFlash.classList.add('hidden');
      el.turnNotifyFlash.classList.remove('is-turn', 'is-claim', 'is-ron');
    }, isRon ? 1300 : 980);
  }

  if (el.turnNotifyPill) {
    const text = isRon ? 'BISA RON / MENANG!' : (isClaim ? 'OPSI KLAIM TERSEDIA' : 'GILIRANMU!');
    el.turnNotifyPill.textContent = text;
    el.turnNotifyPill.classList.remove('hidden', 'is-claim', 'is-ron');
    void el.turnNotifyPill.offsetWidth;
    if (isRon) el.turnNotifyPill.classList.add('is-ron');
    else if (isClaim) el.turnNotifyPill.classList.add('is-claim');
    clearTimeout(turnCueTimer);
    turnCueTimer = setTimeout(() => {
      el.turnNotifyPill.classList.add('hidden');
      el.turnNotifyPill.classList.remove('is-claim', 'is-ron');
    }, 1300);
  }

  if (el.playerDock) {
    el.playerDock.classList.remove('is-turn-nudge');
    void el.playerDock.offsetWidth;
    el.playerDock.classList.add('is-turn-nudge');
  }
}

let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 2600);
}

function showHomeError(msg, canSpectate = false, offerTurn = false) {
  if (!msg) {
    el.homeError.classList.add('hidden');
    el.homeError.textContent = '';
    if (el.homeSpectateOffer) el.homeSpectateOffer.classList.add('hidden');
    if (el.homeTurnOffer) el.homeTurnOffer.classList.add('hidden');
    return;
  }
  el.homeError.textContent = msg;
  el.homeError.classList.remove('hidden');
  if (el.homeSpectateOffer) {
    el.homeSpectateOffer.classList.toggle('hidden', !canSpectate);
  }
  if (el.homeTurnOffer) {
    el.homeTurnOffer.classList.toggle('hidden', !offerTurn);
  }
}

function saveSession(data) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(data));
  } catch (_) {}
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch (_) {}
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function switchTab(tab) {
  const isCreate = tab === 'create';
  el.tabCreate.classList.toggle('active', isCreate);
  el.tabCreate.setAttribute('aria-selected', String(isCreate));
  el.tabJoin.classList.toggle('active', !isCreate);
  el.tabJoin.setAttribute('aria-selected', String(!isCreate));
  el.formCreate.classList.toggle('hidden', !isCreate);
  el.formJoin.classList.toggle('hidden', isCreate);
  showHomeError('');
}

function getInviteLink(roomCode) {
  const url = new URL(window.location.href);
  const keepP2P = new URLSearchParams(window.location.search).get('p2p') === '1';
  url.search = keepP2P
    ? `?p2p=1&room=${encodeURIComponent(roomCode)}`
    : `?room=${encodeURIComponent(roomCode)}`;
  return url.toString();
}

async function copyText(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(okMsg);
  } catch (_) {
    const input = document.createElement('input');
    input.value = text;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    input.remove();
    showToast(okMsg);
  }
}

function showScreen(name) {
  el.screenHome.classList.toggle('hidden', name !== 'home');
  el.screenLobby.classList.toggle('hidden', name !== 'lobby');
  el.screenGame.classList.toggle('hidden', name !== 'game');
}

function renderChatList(container, messages) {
  if (!messages || messages.length === 0) {
    container.innerHTML = '<p class="mj-muted">Belum ada pesan. Sapa temanmu di sini.</p>';
    return;
  }
  container.innerHTML = messages.map((m) => `
    <div class="mj-chat-msg">
      <div class="mj-chat-msg-head">
        <strong>${escapeHtml(m.sender)}</strong>
        <span>${escapeHtml(m.time)}</span>
      </div>
      <div class="mj-chat-msg-body">${escapeHtml(m.text)}</div>
    </div>
  `).join('');
  container.scrollTop = container.scrollHeight;
}

function renderPublicRoomsList(rooms = []) {
  if (!el.publicRoomsList) return;
  const list = Array.isArray(rooms) ? rooms : [];

  if (el.publicRoomsCount) {
    el.publicRoomsCount.textContent = `${list.length} Meja`;
  }

  if (socket.transportMode === 'p2p' && el.publicRoomsNote) {
    el.publicRoomsNote.classList.remove('hidden');
    el.publicRoomsNote.textContent = 'Mode P2P (GitHub Pages): daftar meja otomatis antar-perangkat aktif saat memakai Server lokal/Ngrok. Di Mode P2P, cukup klik Link Undangan dari Host atau masukkan kode room.';
  } else if (el.publicRoomsNote) {
    el.publicRoomsNote.classList.add('hidden');
  }

  if (list.length === 0) {
    el.publicRoomsList.innerHTML = `
      <div class="mj-rooms-empty">
        <strong>Belum ada meja terbuka saat ini</strong>
        <p>Buat meja baru di sebelah kiri — meja publik akan langsung muncul di sini agar temanmu bisa klik Gabung tanpa mengetik kode.</p>
      </div>
    `;
    return;
  }

  el.publicRoomsList.innerHTML = list.map((r) => {
    const modeLabel = r.mode === 'riichi' ? 'Riichi' : `Hong Kong (${r.minFan}F)`;
    const diffLabel = BOT_DIFFICULTY_LABELS[r.botDifficulty] || 'Standar';
    const timerLabel = r.turnTimeSec > 0 ? `${r.turnTimeSec}d` : 'Bebas';
    const dots = [];
    for (let i = 0; i < 4; i++) {
      if (i < r.humanCount) dots.push('<span class="mj-seat-dot is-human" title="Pemain"></span>');
      else if (i < r.humanCount + r.botCount) dots.push('<span class="mj-seat-dot is-bot" title="Bot"></span>');
      else dots.push('<span class="mj-seat-dot" title="Kosong"></span>');
    }
    const statusBadge = r.inGame
      ? '<span class="mj-status-pill is-playing">Sedang Main</span>'
      : '<span class="mj-status-pill is-open">Di Lobi</span>';
    const btnHtml = r.canJoinAsPlayer
      ? `<button type="button" class="mj-btn mj-btn-primary mj-btn-xs" data-quick-join="${escapeHtml(r.roomCode)}" data-spectate="0">Gabung</button>`
      : `<button type="button" class="mj-btn mj-btn-secondary mj-btn-xs" data-quick-join="${escapeHtml(r.roomCode)}" data-spectate="1">Tonton</button>`;

    return `
      <article class="mj-room-row">
        <div class="mj-room-row-info">
          <div class="mj-room-row-title">
            <strong>${escapeHtml(r.roomName)}</strong>
            ${statusBadge}
          </div>
          <div class="mj-room-row-meta">
            <span>Host: ${escapeHtml(r.hostName)}</span>
            <span>•</span>
            <span>${modeLabel}</span>
            <span>•</span>
            <span>Bot ${diffLabel}</span>
            <span>•</span>
            <span>Timer ${timerLabel}</span>
          </div>
          <div class="mj-room-row-meta">
            <span class="mj-seat-dots">${dots.join('')}</span>
            <span class="mj-tabular">${r.humanCount}/4 pemain${r.spectatorCount > 0 ? ` • ${r.spectatorCount} penonton` : ''}</span>
          </div>
        </div>
        <div>${btnHtml}</div>
      </article>
    `;
  }).join('');
}

function requestPublicRooms() {
  socket.emit('room:list', {}, (res) => {
    if (res && res.ok) {
      renderPublicRoomsList(res.rooms);
    }
  });
}

function renderLobby(room) {
  stopTitleBlink();
  el.modalRound.classList.add('hidden');
  if (el.modalHistory) el.modalHistory.classList.add('hidden');
  closeAllPopovers();
  if (state.scene3d) state.scene3d.setEnabled(false);
  state.lastPhase = null;
  state.selectedTileId = null;
  state.riichiSelectMode = false;
  state.lastLogId = null;
  state.lastRoundKey = null;
  state.lastDrawnId = null;
  state.lastDiscardKey = null;
  state.lastMyTurnKey = null;
  state.lastMyClaimKey = null;

  showScreen('lobby');
  el.lobbyRoomCode.textContent = room.roomCode;
  if (el.lobbyRoomTitle) {
    const titleName = (room.settings && room.settings.roomName) || 'Lobi Meja';
    const visText = room.settings && room.settings.isPublic === false ? 'Privat (Kode Saja)' : 'Publik (Tampil di Daftar Meja)';
    el.lobbyRoomTitle.textContent = `${titleName} • ${visText}`;
  }
  el.lobbyMode.value = room.settings.mode;
  el.lobbyLength.value = room.settings.length;
  el.lobbyMinFan.value = String(room.settings.minFan);
  if (el.lobbyFlowers) {
    el.lobbyFlowers.value = room.settings.useFlowers === false ? '0' : '1';
    el.lobbyFlowers.disabled = !room.isHost;
  }
  if (el.lobbyFlowersWrap) {
    el.lobbyFlowersWrap.classList.toggle('hidden', room.settings.mode !== 'hongkong');
  }
  if (el.lobbyBotDifficulty) {
    el.lobbyBotDifficulty.value = room.settings.botDifficulty || 'normal';
    el.lobbyBotDifficulty.disabled = !room.isHost;
  }
  if (el.lobbyTurnTimer) {
    el.lobbyTurnTimer.value = String(room.settings.turnTimeSec !== undefined ? room.settings.turnTimeSec : 15);
    el.lobbyTurnTimer.disabled = !room.isHost;
  }
  if (el.lobbyVisibility) {
    el.lobbyVisibility.value = room.settings.isPublic === false ? 'private' : 'public';
    el.lobbyVisibility.disabled = !room.isHost;
  }
  el.lobbyMinFanWrap.classList.toggle('hidden', room.settings.mode !== 'hongkong');

  el.lobbyMode.disabled = !room.isHost;
  el.lobbyLength.disabled = !room.isHost;
  el.lobbyMinFan.disabled = !room.isHost;
  el.btnStartGame.disabled = !room.isHost;
  el.btnStartGame.textContent = room.isHost ? 'Mulai Permainan' : 'Menunggu Host Memulai...';

  const mySeatObj = room.isSpectator ? null : room.seats[room.mySeat];
  const myCharId = (mySeatObj && mySeatObj.characterId) || CHARACTER_ROSTER[Math.max(0, room.mySeat) % 4].id;
  if (el.lobbyCharPicker) {
    const pickerSection = el.lobbyCharPicker.closest('.mj-char-picker-section');
    if (pickerSection) pickerSection.classList.toggle('hidden', Boolean(room.isSpectator));
    el.lobbyCharPicker.innerHTML = CHARACTER_ROSTER.map((char) => `
      <button type="button" class="mj-char-option ${char.id === myCharId ? 'is-picked' : ''}" data-pick-char="${char.id}" style="--seat-accent:${char.accent};">
        <div class="mj-avatar-badge" style="--seat-accent:${char.accent};">${getCharacterAvatarSVG(char.id)}</div>
        <span>${char.name}</span>
      </button>
    `).join('');
  }

  if (el.lobbySpectatorsBar) {
    const specs = room.spectators || [];
    if (specs.length > 0 || room.isSpectator) {
      el.lobbySpectatorsBar.classList.remove('hidden');
      const names = specs.map((s) => escapeHtml(s.name)).join(', ');
      el.lobbySpectatorsBar.innerHTML = `<strong>Penonton (${specs.length}):</strong> ${names || 'Kamu berada dalam mode penonton'}`;
    } else {
      el.lobbySpectatorsBar.classList.add('hidden');
    }
  }

  el.lobbySeats.innerHTML = room.seats.map((seatObj, idx) => {
    const isSelf = idx === room.mySeat;
    const char = getCharacterPreset(seatObj && seatObj.characterId, idx);
    if (!seatObj) {
      return `
        <div class="mj-seat-card">
          <div class="mj-seat-info">
            <div class="mj-avatar-badge" style="--seat-accent:${char.accent};" title="${char.name}">${getCharacterAvatarSVG(char.id)}</div>
            <div>
              <div class="mj-seat-name">Kursi Kosong</div>
              <div class="mj-seat-meta">${WIND_KANJI[idx]} Angin ${WIND_LABELS[idx]} • ${char.name}</div>
            </div>
          </div>
          ${room.isHost
            ? `<button type="button" class="mj-btn mj-btn-secondary mj-btn-xs" data-toggle-bot="${idx}">+ Bot</button>`
            : '<span class="mj-seat-meta">Terbuka</span>'}
        </div>
      `;
    }

    const diffLabel = BOT_DIFFICULTY_LABELS[room.settings && room.settings.botDifficulty] || 'Standar';
    const status = seatObj.isBot
      ? `Bot AI (${diffLabel})`
      : (seatObj.isHost ? 'Host' : (seatObj.connected ? 'Terhubung' : 'Terputus'));
    return `
      <div class="mj-seat-card ${isSelf ? 'is-self' : ''}" style="border-color:${isSelf ? char.accent : ''};">
        <div class="mj-seat-info">
          <div class="mj-avatar-badge" style="--seat-accent:${char.accent};" title="${char.name}">${getCharacterAvatarSVG(char.id)}</div>
          <div>
            <div class="mj-seat-name">${escapeHtml(seatObj.name)}${isSelf ? ' (Kamu)' : ''}</div>
            <div class="mj-seat-meta">${WIND_KANJI[idx]} ${WIND_LABELS[idx]} • ${char.name} • ${status}</div>
          </div>
        </div>
        ${room.isHost && seatObj.isBot
          ? `<button type="button" class="mj-btn mj-btn-ghost mj-btn-xs" data-toggle-bot="${idx}">Hapus Bot</button>`
          : ''}
      </div>
    `;
  }).join('');

  renderChatList(el.lobbyChatList, room.chat);
}

function renderMeldsHTML(melds, size = 'xs', ownerName = '') {
  if (!melds || melds.length === 0) return '';
  return melds.map((meld) => {
    const tilesHtml = meld.tiles.map((t, idx) => {
      const faceDown = meld.type === 'ankan' && (idx === 0 || idx === 3);
      return createTileHTML(t, {
        size,
        back: faceDown,
        colorblind: state.colorblind,
        inspectHint: faceDown ? '' : (ownerName ? `Grup Terbuka ${ownerName}` : 'Grup Terbuka'),
        title: faceDown ? 'Tertutup' : getTileNameId(t)
      });
    }).join('');
    return `<div class="mj-meld-group">${tilesHtml}</div>`;
  }).join('');
}

function renderFlowersHTML(flowers, size = 'xs', ownerName = '') {
  if (!flowers || flowers.length === 0) return '';
  const tilesHtml = flowers.map((fType) => createTileHTML(fType, {
    size,
    colorblind: state.colorblind,
    inspectHint: ownerName ? `Ubin Bunga / Musim ${ownerName}` : 'Ubin Bunga / Musim',
    title: getTileNameId(fType)
  })).join('');
  return `<div class="mj-flower-group"><span class="mj-flower-group-label">Bunga</span>${tilesHtml}</div>`;
}

function renderRiver(container, discards, doraTiles, ownerName = '') {
  if (!discards || discards.length === 0) {
    container.innerHTML = '';
    return;
  }
  const doraSet = new Set(doraTiles || []);
  container.innerHTML = discards.map((d) => {
    const tags = [];
    if (ownerName) tags.push(`Buangan ${ownerName}`);
    else tags.push('Ubin Terbuang');
    if (d.isRiichiTile) tags.push('Riichi');
    if (d.claimed) tags.push('Sudah Diambil');
    if (doraSet.has(d.type)) tags.push('Dora');
    return createTileHTML(d.type, {
      size: 'xs',
      dora: doraSet.has(d.type),
      rotated: d.isRiichiTile,
      claimed: d.claimed,
      colorblind: state.colorblind,
      inspectHint: tags.join(' • '),
      title: `${getTileNameId(d.type)} (${tags.join(' • ')})`
    });
  }).join('');
}

function formatTableInspectHint(info) {
  if (!info) return '';
  if (info.source === 'dora') return 'Indikator Dora';
  if (info.source === 'flower') {
    return info.ownerName ? `Ubin Bunga / Musim ${info.ownerName}` : 'Ubin Bunga / Musim';
  }
  if (info.source === 'meld') {
    const parts = [info.ownerName ? `Grup Terbuka ${info.ownerName}` : 'Grup Terbuka'];
    if (info.isDora) parts.push('Dora');
    return parts.join(' • ');
  }
  if (info.source === 'hand') {
    return info.ownerName ? `Tangan ${info.ownerName}` : 'Ubin Terbuka';
  }
  const parts = [info.ownerName ? `Buangan ${info.ownerName}` : 'Ubin Terbuang'];
  if (info.isRiichi) parts.push('Riichi');
  if (info.isClaimed) parts.push('Sudah Diambil');
  if (info.isDora) parts.push('Dora');
  return parts.join(' • ');
}

function countVisibleTileCopies(tileType) {
  if (!tileType || !state.room || !state.room.game) return null;
  if (tileType[1] === 'f') return null;
  const game = state.room.game;
  const isSpec = Boolean(state.room.isSpectator || game.isSpectator);
  let visible = 0;

  for (const p of game.players || []) {
    for (const d of p.discards || []) {
      if (!d.claimed && d.type === tileType) visible++;
    }
    for (const m of p.melds || []) {
      for (const t of m.tiles || []) {
        if (t === tileType) visible++;
      }
    }
  }
  for (const ind of game.doraIndicators || []) {
    if (ind === tileType) visible++;
  }
  if (!isSpec && game.viewerSeat >= 0) {
    const me = game.players[game.viewerSeat];
    for (const t of (me && me.hand) || []) {
      if (t.type === tileType) visible++;
    }
  }
  const capped = Math.min(4, visible);
  return { visible: capped, remaining: Math.max(0, 4 - capped) };
}

function highlightMatchingTiles(tileType) {
  if (state.scene3d) {
    state.scene3d.setHighlightedTileType(tileType || null);
  }
  document.querySelectorAll('.mj-tile.is-tile-match').forEach((node) => {
    node.classList.remove('is-tile-match');
  });
  if (!tileType) return;
  const selector = `.mj-table-2d-fallback .mj-tile[data-tile-type="${tileType}"]:not(.mj-tile-back):not(.is-claimed), #self-melds .mj-tile[data-tile-type="${tileType}"]:not(.mj-tile-back)`;
  document.querySelectorAll(selector).forEach((node) => {
    node.classList.add('is-tile-match');
  });
}

function updateTileInspector(tileType, extraHint = '') {
  highlightMatchingTiles(tileType);
  if (!el.hudHoverTile) return;
  if (!tileType) {
    el.hudHoverTile.classList.add('hidden');
    return;
  }
  const info = getTileDetailInfo(tileType);
  const counts = countVisibleTileCopies(tileType);
  const countHtml = counts
    ? `<span class="mj-inspector-count ${counts.remaining === 0 ? 'is-zero' : ''}">${counts.remaining === 0 ? 'Terlihat 4/4 • Habis' : `Terlihat ${counts.visible}/4 • Sisa ${counts.remaining}`}</span>`
    : '';
  el.hudHoverTile.innerHTML = `
    <span class="mj-inspector-code">${info.short}</span>
    <span class="mj-inspector-kanji">${info.kanji}</span>
    <strong>${escapeHtml(info.title)}</strong>
    ${countHtml}
    ${extraHint ? `<span class="mj-inspector-sub">• ${escapeHtml(extraHint)}</span>` : ''}
  `;
  el.hudHoverTile.classList.remove('hidden');
}

function updateDragIndicator({ dragging, readyToDiscard, tileType }) {
  if (!el.hudDragDrop) return;
  if (!dragging) {
    el.hudDragDrop.classList.add('hidden');
    el.hudDragDrop.classList.remove('is-ready');
    return;
  }
  const info = tileType ? getTileDetailInfo(tileType) : null;
  el.hudDragDrop.classList.remove('hidden');
  el.hudDragDrop.classList.toggle('is-ready', Boolean(readyToDiscard));
  el.hudDragText.textContent = readyToDiscard
    ? `Lepas sekarang untuk buang ${info ? info.title : 'ubin ini'}`
    : `Geser lebih tinggi untuk membuang ${info ? info.short : 'ubin'}`;
}

function renderKanjiCheatSheet() {
  if (!el.kanjiCheatManzu || !el.kanjiCheatHonors) return;
  const manzu = ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m'];
  const honors = ['1z', '2z', '3z', '4z', '5z', '6z', '7z'];
  const makeCard = (t) => {
    const info = getTileDetailInfo(t);
    return `
      <div class="mj-kanji-item">
        ${createTileHTML(t, { size: 'sm', colorblind: state.colorblind })}
        <div class="mj-kanji-meta">
          <strong>${info.short} (${info.kanji})</strong>
          <span>${escapeHtml(info.title.replace(' — Karakter (Manzu)', ''))}</span>
        </div>
      </div>
    `;
  };
  el.kanjiCheatManzu.innerHTML = manzu.map(makeCard).join('');
  el.kanjiCheatHonors.innerHTML = honors.map(makeCard).join('');
}

function renderWinningHandsGuide(mode = state.guideHandsMode) {
  if (!el.handsCatalogList) return;
  const activeMode = mode === 'riichi' ? 'riichi' : 'hongkong';
  state.guideHandsMode = activeMode;
  const data = WINNING_HANDS_CATALOG[activeMode];
  if (!data) return;

  const profile = loadProfile();
  const progress = getCollectionProgress(profile, activeMode);

  if (el.handsModeRiichi) el.handsModeRiichi.classList.toggle('active', activeMode === 'riichi');
  if (el.handsModeHk) el.handsModeHk.classList.toggle('active', activeMode === 'hongkong');
  if (el.handsModeIntro) el.handsModeIntro.textContent = data.intro;
  if (el.handsCollectionSummary) {
    const label = activeMode === 'riichi' ? 'Riichi' : 'Hong Kong';
    el.handsCollectionSummary.textContent = `Koleksi ${label}: ${progress.unlockedCount} / ${progress.totalCount} Terbuka`;
  }

  const checkIcon = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="20 6 9 17 4 12"/></svg>';

  const groupsHtml = data.groups.map((grp) => `
    <section>
      <h4 class="mj-hands-group-title">${escapeHtml(grp.title)}</h4>
      <div class="mj-hands-group-grid">
        ${grp.items.map((item) => {
          const isClosed = item.openRule.includes('Wajib Tertutup');
          const unlocked = Boolean(item.id && progress.unlockedSet.has(item.id));
          const tilesHtml = item.tiles.map((t) => createTileHTML(t, {
            size: 'xs',
            colorblind: state.colorblind,
            title: getTileNameId(t)
          })).join('');
          return `
            <article class="mj-hand-card ${unlocked ? 'is-unlocked' : ''}">
              <div class="mj-hand-card-head">
                <h5>${escapeHtml(item.name)}</h5>
                <div class="mj-hand-badges">
                  ${unlocked ? `<span class="mj-hand-unlocked">${checkIcon}<span>Terbuka</span></span>` : ''}
                  <span class="mj-hand-val">${escapeHtml(item.value)}</span>
                  <span class="mj-hand-rule ${isClosed ? 'is-closed' : ''}">${escapeHtml(item.openRule)}</span>
                </div>
              </div>
              <p>${escapeHtml(item.desc)}</p>
              <div class="mj-hand-tiles">${tilesHtml}</div>
            </article>
          `;
        }).join('')}
      </div>
    </section>
  `).join('');

  const payoutHtml = data.payoutTable
    ? `
      <div class="mj-hand-payout-wrap">
        <h4 class="mj-hands-group-title">Tabel Bayaran Poin Hong Kong</h4>
        <table class="mj-score-table">
          <thead>
            <tr><th>Total Fan</th><th>Menang Ron</th><th>Menang Tsumo</th></tr>
          </thead>
          <tbody>
            ${data.payoutTable.map((row) => `
              <tr>
                <td><strong>${escapeHtml(row.fan)}</strong></td>
                <td>${escapeHtml(row.ron)} poin</td>
                <td>${escapeHtml(row.tsumo)} poin</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `
    : '';

  el.handsCatalogList.innerHTML = groupsHtml + payoutHtml;
}

function renderProfileStatsPanel() {
  if (!el.profileStatsBody) return;
  const profile = loadProfile();
  const hkProg = getCollectionProgress(profile, 'hongkong');
  const riichiProg = getCollectionProgress(profile, 'riichi');
  const hkPct = hkProg.totalCount > 0 ? Math.round((hkProg.unlockedCount / hkProg.totalCount) * 100) : 0;
  const riichiPct = riichiProg.totalCount > 0 ? Math.round((riichiProg.unlockedCount / riichiProg.totalCount) * 100) : 0;
  const winRate = profile.roundsPlayed > 0
    ? `${Math.round((profile.roundsWon / profile.roundsPlayed) * 100)}%`
    : '0%';

  el.profileStatsBody.innerHTML = `
    <div class="mj-profile-grid">
      <div class="mj-stat-box">
        <span class="mj-stat-label">Total Pertandingan</span>
        <strong class="mj-stat-val">${profile.matchesPlayed}</strong>
        <span class="mj-stat-sub">Juara #1: ${profile.matchesWon}x</span>
      </div>
      <div class="mj-stat-box">
        <span class="mj-stat-label">Ronde Dimenangkan</span>
        <strong class="mj-stat-val">${profile.roundsWon}</strong>
        <span class="mj-stat-sub">${profile.tsumoWins} Tsumo • ${profile.ronWins} Ron (${winRate})</span>
      </div>
      <div class="mj-stat-box">
        <span class="mj-stat-label">Skor Akhir Tertinggi</span>
        <strong class="mj-stat-val">${profile.bestScore > 0 ? profile.bestScore.toLocaleString('id-ID') : '-'}</strong>
        <span class="mj-stat-sub">Kena Ron: ${profile.dealIns}x</span>
      </div>
      <div class="mj-stat-box">
        <span class="mj-stat-label">Rekor Fan Hong Kong</span>
        <strong class="mj-stat-val">${profile.bestFanHk > 0 ? `${profile.bestFanHk} Fan` : '-'}</strong>
        <span class="mj-stat-sub">Tertinggi dalam 1 ronde</span>
      </div>
      <div class="mj-stat-box">
        <span class="mj-stat-label">Rekor Han Riichi</span>
        <strong class="mj-stat-val">${profile.bestHanRiichi > 0 ? `${profile.bestHanRiichi} Han` : '-'}</strong>
        <span class="mj-stat-sub">Tertinggi dalam 1 ronde</span>
      </div>
      <div class="mj-stat-box">
        <span class="mj-stat-label">Total Ronde Dimainkan</span>
        <strong class="mj-stat-val">${profile.roundsPlayed}</strong>
        <span class="mj-stat-sub">Tersimpan lokal di perangkat ini</span>
      </div>
    </div>

    <div class="mj-collection-panel">
      <div class="mj-progress-row">
        <div class="mj-progress-head">
          <strong>Koleksi Pola Hong Kong</strong>
          <span class="mj-tabular">${hkProg.unlockedCount} / ${hkProg.totalCount} (${hkPct}%)</span>
        </div>
        <div class="mj-progress-track"><div class="mj-progress-fill" style="width:${hkPct}%;"></div></div>
      </div>

      <div class="mj-progress-row">
        <div class="mj-progress-head">
          <strong>Koleksi Yaku Riichi</strong>
          <span class="mj-tabular">${riichiProg.unlockedCount} / ${riichiProg.totalCount} (${riichiPct}%)</span>
        </div>
        <div class="mj-progress-track"><div class="mj-progress-fill is-brass" style="width:${riichiPct}%;"></div></div>
      </div>

      <div class="mj-profile-foot">
        <div class="mj-inline-actions">
          <button type="button" class="mj-btn mj-btn-primary mj-btn-xs" data-open-hands-mode="hongkong">Buka Koleksi Hong Kong</button>
          <button type="button" class="mj-btn mj-btn-secondary mj-btn-xs" data-open-hands-mode="riichi">Buka Koleksi Riichi</button>
        </div>
        <button type="button" class="mj-btn mj-btn-ghost mj-btn-xs" data-reset-profile="1">Reset Statistik Lokal</button>
      </div>
    </div>
  `;
}

const AWARD_ICONS = {
  champion: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
  'best-hand': '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  sharpshooter: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
  'iron-wall': '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  'call-king': '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  donor: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>'
};

function renderMatchAwardsGrid(awards = []) {
  if (!awards || awards.length === 0) return '';
  return `
    <div class="mj-section-block">
      <h4 class="mj-section-title">Gelar Akhir Pertandingan</h4>
      <div class="mj-awards-grid">
        ${awards.map((a) => `
          <div class="mj-award-card tone-${escapeHtml(a.tone || 'gold')}">
            <div class="mj-award-icon">${AWARD_ICONS[a.id] || AWARD_ICONS['best-hand']}</div>
            <div class="mj-award-body">
              <span class="mj-award-title">${escapeHtml(a.title)}</span>
              <span class="mj-award-name">${escapeHtml(a.name)}</span>
              <span class="mj-award-detail">${escapeHtml(a.detail)}</span>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderScoreChartSVG(players = [], initialPoints = 20000, roundHistory = []) {
  if (!roundHistory || roundHistory.length === 0) {
    return '<p class="mj-muted" style="margin:0;">Belum ada ronde yang selesai untuk ditampilkan di grafik.</p>';
  }

  const fallbackColors = ['#ff7b47', '#2ec4b6', '#5aa9ff', '#c77dff', '#ffd166', '#ff5d73'];
  const usedColors = new Set();
  const series = players.map((p, idx) => {
    const preset = getCharacterPreset(p.characterId, idx);
    let color = preset.accent;
    if (usedColors.has(color)) {
      color = fallbackColors.find((c) => !usedColors.has(c)) || preset.accent;
    }
    usedColors.add(color);
    const values = [initialPoints, ...roundHistory.map((r) => (r.pointsAfter && r.pointsAfter[idx] !== undefined ? r.pointsAfter[idx] : initialPoints))];
    return {
      name: p.name,
      color,
      values
    };
  });

  const allVals = series.flatMap((s) => s.values);
  let minVal = Math.min(...allVals);
  let maxVal = Math.max(...allVals);
  if (minVal === maxVal) {
    minVal -= 2000;
    maxVal += 2000;
  } else {
    const pad = Math.max(800, Math.round((maxVal - minVal) * 0.14));
    minVal -= pad;
    maxVal += pad;
  }

  const W = 580;
  const H = 205;
  const padL = 52;
  const padR = 18;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const stepCount = roundHistory.length;

  const getX = (i) => padL + (stepCount > 0 ? (i / stepCount) * plotW : 0);
  const getY = (val) => padT + ((maxVal - val) / (maxVal - minVal)) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const v = Math.round(maxVal - t * (maxVal - minVal));
    const y = padT + t * plotH;
    const label = Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(v);
    return { y, label };
  });

  const xLabels = ['Awal', ...roundHistory.map((r, i) => `R${i + 1}`)];

  const legendHtml = series.map((s) => `
    <span class="mj-chart-legend-item">
      <span class="mj-chart-swatch" style="background:${s.color};"></span>
      <span>${escapeHtml(s.name)}</span>
    </span>
  `).join('');

  const gridHtml = yTicks.map((t) => `
    <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${W - padR}" y2="${t.y.toFixed(1)}" stroke="rgba(217,180,94,0.16)" stroke-dasharray="3 3" />
    <text x="${padL - 8}" y="${(t.y + 4).toFixed(1)}" text-anchor="end" fill="#c9d9d4" font-size="11">${t.label}</text>
  `).join('');

  const xLabelsHtml = xLabels.map((lbl, idx) => {
    const x = getX(idx);
    return `<text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#c9d9d4" font-size="11">${escapeHtml(lbl)}</text>`;
  }).join('');

  const linesHtml = series.map((s) => {
    const pts = s.values.map((v, i) => `${getX(i).toFixed(1)},${getY(v).toFixed(1)}`).join(' ');
    const dots = s.values.map((v, i) => `
      <circle cx="${getX(i).toFixed(1)}" cy="${getY(v).toFixed(1)}" r="3.6" fill="${s.color}" stroke="#0b1f18" stroke-width="1.4">
        <title>${escapeHtml(s.name)} (${xLabels[i]}): ${v.toLocaleString('id-ID')} poin</title>
      </circle>
    `).join('');
    return `<polyline fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${pts}" />${dots}`;
  }).join('');

  return `
    <div class="mj-chart-box">
      <div class="mj-chart-legend">${legendHtml}</div>
      <svg class="mj-score-chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik perkembangan poin per ronde">
        ${gridHtml}
        ${xLabelsHtml}
        ${linesHtml}
      </svg>
    </div>
  `;
}

function renderRoundHistoryTable(roundHistory = [], mode = 'hongkong') {
  if (!roundHistory || roundHistory.length === 0) {
    return '';
  }
  const unitLabel = mode === 'riichi' ? 'Han' : 'Fan';
  return `
    <div class="mj-history-scroll">
      <table class="mj-score-table">
        <thead>
          <tr><th>Ronde</th><th>Hasil</th><th>Nilai / Pola</th><th>Poin</th></tr>
        </thead>
        <tbody>
          ${roundHistory.map((r) => {
            if (r.type === 'draw') {
              return `
                <tr>
                  <td>${escapeHtml(r.label)}</td>
                  <td>Seri (Ubin Habis)</td>
                  <td>${r.tenpaiSeats && r.tenpaiSeats.length > 0 ? `${r.tenpaiSeats.length} pemain Tenpai` : 'Tidak ada Tenpai'}</td>
                  <td>—</td>
                </tr>
              `;
            }
            const gain = (r.pointDeltas && r.winnerSeat !== null) ? (r.pointDeltas[r.winnerSeat] || 0) : 0;
            const resText = r.type === 'tsumo'
              ? `${escapeHtml(r.winnerName)} (Tsumo)`
              : `${escapeHtml(r.winnerName)} (Ron dr ${escapeHtml(r.loserName || '-')})`;
            const topYaku = r.yakuNames && r.yakuNames.length > 0 ? r.yakuNames[0] : '';
            const valText = topYaku ? `${r.han} ${unitLabel} • ${topYaku}` : `${r.han} ${unitLabel}`;
            return `
              <tr>
                <td>${escapeHtml(r.label)}</td>
                <td>${resText}</td>
                <td>${escapeHtml(valText)}</td>
                <td class="mj-delta-pos">+${gain.toLocaleString('id-ID')}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function openHistoryModal() {
  if (!el.modalHistory || !el.historyModalBody) return;
  if (!state.room || !state.room.game) {
    showToast('Belum ada permainan yang berjalan.');
    return;
  }
  const game = state.room.game;
  const hist = game.roundHistory || [];
  const initPts = game.initialPoints || (game.mode === 'riichi' ? 25000 : 20000);
  el.historyModalBody.innerHTML = `
    <div style="margin-bottom:14px;">
      ${renderScoreChartSVG(game.players, initPts, hist)}
    </div>
    ${hist.length > 0 ? `<h4 class="mj-section-title">Catatan Per Ronde</h4>${renderRoundHistoryTable(hist, game.mode)}` : ''}
  `;
  el.modalHistory.classList.remove('hidden');
}

function savePrefs() {
  try {
    const audio = getSoundConfig();
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      colorblind: state.colorblind,
      showLabels: state.showLabels,
      turnNotify: state.turnNotify,
      sfxEnabled: audio.sfxEnabled,
      voiceEnabled: audio.voiceEnabled,
      volume: audio.volume
    }));
  } catch (_) {}
}

function getOrderedSelfHand(me) {
  const raw = me.hand || [];
  if (state.sortMode === 'auto') {
    const drawnId = me.drawnTileId;
    const base = raw.filter((t) => t.id !== drawnId).sort((a, b) => (TILE_RANK[a.type] || 0) - (TILE_RANK[b.type] || 0));
    const drawn = raw.find((t) => t.id === drawnId);
    return drawn ? [...base, drawn] : base;
  }

  const byId = new Map(raw.map((t) => [t.id, t]));
  const kept = [];
  for (const id of state.manualOrder) {
    if (byId.has(id)) {
      kept.push(byId.get(id));
      byId.delete(id);
    }
  }
  const rest = Array.from(byId.values());
  const combined = [...kept, ...rest];
  state.manualOrder = combined.map((t) => t.id);
  return combined;
}

function reorderHandTile(tileId, direction) {
  if (!state.room || !state.room.game || state.room.isSpectator) return;
  const me = state.room.game.players[state.room.game.viewerSeat];
  const ordered = getOrderedSelfHand(me);
  const idx = ordered.findIndex((t) => t.id === tileId);
  const nextIdx = idx + direction;
  if (idx < 0 || nextIdx < 0 || nextIdx >= ordered.length) return;
  [ordered[idx], ordered[nextIdx]] = [ordered[nextIdx], ordered[idx]];
  state.manualOrder = ordered.map((t) => t.id);
  playTileClick();
  renderGame(state.room);
}

function sortManualHandNow() {
  if (!state.room || !state.room.game || state.room.isSpectator) return;
  const me = state.room.game.players[state.room.game.viewerSeat];
  const raw = me.hand || [];
  const drawnId = me.drawnTileId;
  const sorted = raw.filter((t) => t.id !== drawnId).sort((a, b) => (TILE_RANK[a.type] || 0) - (TILE_RANK[b.type] || 0));
  const drawn = raw.find((t) => t.id === drawnId);
  const finalList = drawn ? [...sorted, drawn] : sorted;
  state.manualOrder = finalList.map((t) => t.id);
  playTileClick();
  renderGame(state.room);
}

function ensureScene3D() {
  if (state.scene3d || !state.is3D || !el.webglMount) return state.scene3d;
  try {
    state.scene3d = new Mahjong3DScene(el.webglMount, {
      onTileSelect: (tileId) => handlePlayerTileClick(tileId),
      onTileDiscard: (tileId) => submitDiscard(tileId),
      onTileReorder: (tileId, dir) => reorderHandTile(tileId, dir),
      onTileHover: (tileType) => {
        state.inspectedTileType = tileType;
        if (tileType) {
          const hint = state.sortMode === 'manual'
            ? 'Geser atas = buang • Geser kiri/kanan = urutkan'
            : 'Geser ke atas atau klik 2x untuk buang';
          updateTileInspector(tileType, hint);
        } else if (state.selectedTileId && state.room && state.room.game && !state.room.isSpectator) {
          const me = state.room.game.players[state.room.game.viewerSeat];
          const sel = (me.hand || []).find((t) => t.id === state.selectedTileId);
          updateTileInspector(sel ? sel.type : null, 'Dipilih — klik lagi atau tekan Buang');
        } else {
          updateTileInspector(null);
        }
      },
      onTableTileInspect: (info) => {
        if (info && info.tileType) {
          state.inspectedTileType = info.tileType;
          updateTileInspector(info.tileType, formatTableInspectHint(info));
        } else if (state.selectedTileId && state.room && state.room.game && !state.room.isSpectator) {
          const me = state.room.game.players[state.room.game.viewerSeat];
          const sel = (me.hand || []).find((t) => t.id === state.selectedTileId);
          state.inspectedTileType = sel ? sel.type : null;
          updateTileInspector(sel ? sel.type : null, 'Dipilih — klik lagi atau tekan Buang');
        } else {
          state.inspectedTileType = null;
          updateTileInspector(null);
        }
      },
      onDragState: (dragInfo) => updateDragIndicator(dragInfo)
    });
    if (el.sliderCameraTilt) {
      state.scene3d.setTilt(Number(el.sliderCameraTilt.value) || 46);
    }
    requestAnimationFrame(() => {
      if (state.scene3d) state.scene3d.resize();
    });
  } catch (err) {
    console.warn('WebGL 3D tidak tersedia, beralih ke mode 2D:', err);
    set3DViewMode(false, false);
  }
  return state.scene3d;
}

function getPlayerStatusBadge(player) {
  if (player.botTakeover) return '<span class="mj-afk-tag">BOT AFK</span>';
  if (!player.isBot && !player.connected) return '<span class="mj-offline-tag">OFFLINE</span>';
  if (player.isRiichi) return '<span class="mj-riichi-tag">RIICHI</span>';
  return `<span>${player.handCount} ubin</span>`;
}

function renderHostSeatsPopover(room) {
  if (!el.btnHostSeats || !el.seatsPopoverList) return;
  const game = room && room.game;
  const canManage = Boolean(room && room.isHost && game && game.phase !== 'MATCH_END');
  el.btnHostSeats.classList.toggle('hidden', !canManage);
  if (!canManage) {
    if (el.seatsPopover) el.seatsPopover.classList.add('hidden');
    return;
  }

  const hasIssue = game.players.some((p) => !p.isBot && (!p.connected || p.botTakeover));
  if (el.seatsAlertDot) el.seatsAlertDot.classList.toggle('hidden', !hasIssue);
  if (el.moreAlertDot) el.moreAlertDot.classList.toggle('hidden', !hasIssue);

  el.seatsPopoverList.innerHTML = game.players.map((p) => {
    const statusText = p.isBot
      ? 'Bot permanen'
      : (p.botTakeover
        ? (p.connected ? 'Dipandu Bot (AFK)' : 'Terputus • Dipandu Bot')
        : (p.connected ? 'Terhubung' : 'Terputus (menunggu timer)'));
    const actionBtn = p.isBot
      ? '<span class="mj-muted" style="font-size:0.72rem;">Bot</span>'
      : (p.botTakeover
        ? `<button type="button" class="mj-btn mj-btn-secondary mj-btn-xs" data-bot-takeover="${p.seat}" data-enable="0">Kembalikan</button>`
        : `<button type="button" class="mj-btn mj-btn-gold mj-btn-xs" data-bot-takeover="${p.seat}" data-enable="1">Jadikan Bot</button>`);
    return `
      <div class="mj-seat-pop-row">
        <div class="mj-seat-pop-info">
          <strong>${p.seatWindShort} ${escapeHtml(p.name)}${p.seat === room.mySeat ? ' (Kamu)' : ''}</strong>
          <span>${statusText}</span>
        </div>
        ${actionBtn}
      </div>
    `;
  }).join('');
}

function renderHudSeatPlate(container, player, isTurn) {
  if (!container) return;
  const isDealer = player.seatWind === 0;
  const char = getCharacterPreset(player.characterId, player.seat);
  container.innerHTML = `
    <div class="mj-plate ${isTurn ? 'is-turn' : ''}" style="--seat-accent:${char.accent};">
      <div class="mj-avatar-badge" title="${char.name}">${getCharacterAvatarSVG(char.id)}</div>
      <div class="mj-plate-content">
        <div class="mj-plate-top">
          <span class="mj-plate-name">${escapeHtml(player.name)}</span>
          <span class="mj-wind-pill ${isDealer ? 'is-dealer' : ''}">${player.seatWindShort}</span>
        </div>
        <div class="mj-plate-sub">
          <span class="mj-tabular">${player.points.toLocaleString('id-ID')}</span>
          ${player.flowers && player.flowers.length > 0 ? `<span class="mj-flower-tag">Bunga ${player.flowers.length}</span>` : ''}
          ${getPlayerStatusBadge(player)}
        </div>
      </div>
    </div>
  `;
}

const bubbleTimers = {};
function showSpeechBubble(emote) {
  if (!state.room || !state.room.game) return;
  const viewSeat = state.room.isSpectator ? state.spectatorPerspective : state.room.game.viewerSeat;
  const rel = (emote.seat - viewSeat + 4) % 4;
  const map = [el.bubbleBottom, el.bubbleRight, el.bubbleTop, el.bubbleLeft];
  const target = map[rel];
  if (!target) return;

  target.style.setProperty('--bubble-color', emote.color || '#ffd166');
  target.innerHTML = `<small>${escapeHtml(emote.name)}</small>${escapeHtml(emote.text)}`;
  target.classList.add('hidden');
  void target.offsetWidth;
  target.classList.remove('hidden');

  clearTimeout(bubbleTimers[rel]);
  bubbleTimers[rel] = setTimeout(() => {
    target.classList.add('hidden');
  }, 3100);
}

function handlePlayerTileClick(tileId) {
  if (!tileId) return;
  if (state.selectedTileId === tileId) {
    submitDiscard(tileId);
  } else {
    state.selectedTileId = tileId;
    playTileClick();
    if (state.room && state.room.game) {
      renderGame(state.room);
    }
  }
}

function renderOpponentSeat(container, player, isTurn) {
  const isDealer = player.seatWind === 0;
  const char = getCharacterPreset(player.characterId, player.seat);
  const hiddenCount = Math.min(player.handCount, 14);
  const backs = new Array(hiddenCount).fill('<div class="mj-tile mj-tile-back mj-tile-opp"></div>').join('');
  container.innerHTML = `
    <div class="mj-plate ${isTurn ? 'is-turn' : ''}" style="--seat-accent:${char.accent};">
      <div class="mj-avatar-badge" title="${char.name}">${getCharacterAvatarSVG(char.id)}</div>
      <div class="mj-plate-content">
        <div class="mj-plate-top">
          <span class="mj-plate-name">${escapeHtml(player.name)}</span>
          <span class="mj-wind-pill ${isDealer ? 'is-dealer' : ''}">${player.seatWindShort}</span>
        </div>
        <div class="mj-plate-sub">
          <span class="mj-tabular">${player.points.toLocaleString('id-ID')}</span>
          ${player.flowers && player.flowers.length > 0 ? `<span class="mj-flower-tag">Bunga ${player.flowers.length}</span>` : ''}
          ${getPlayerStatusBadge(player)}
        </div>
      </div>
    </div>
    <div class="mj-opp-tiles">${backs}</div>
    <div class="mj-opp-melds">${renderMeldsHTML(player.melds, 'xs', player.name)}${renderFlowersHTML(player.flowers, 'xs', player.name)}</div>
  `;
}

function syncTimerFromGame(game, isMyTurn, isSpec) {
  if (!game || !game.timer || (game.phase !== 'TURN_ACTION' && game.phase !== 'CLAIM_WINDOW')) {
    state.timerTargetLocalMs = 0;
    state.timerDurationSec = 0;
    state.timerType = null;
    state.timerKey = null;
    state.timerActiveForMe = false;
    state.lastTickSecond = -1;
    if (el.turnTimerPill) el.turnTimerPill.classList.add('hidden');
    return;
  }

  const nextTimerKey = `${game.timer.type}_${game.timer.endsAt}_${game.timer.seat}`;
  if (nextTimerKey !== state.timerKey) {
    state.timerKey = nextTimerKey;
    state.lastTickSecond = -1;
  }

  const remainingMs = Math.max(0, game.timer.endsAt - game.timer.serverNow);
  state.timerTargetLocalMs = Date.now() + remainingMs;
  state.timerDurationSec = game.timer.durationSec || 15;
  state.timerType = game.timer.type;
  state.timerActiveForMe = !isSpec && (
    (game.timer.type === 'turn' && isMyTurn) ||
    (game.timer.type === 'claim' && Boolean(game.myClaimOptions))
  );
  refreshTimerDisplay();
}

function refreshTimerDisplay() {
  if (!el.turnTimerPill || !state.timerTargetLocalMs || !state.timerDurationSec) return;
  const remMs = Math.max(0, state.timerTargetLocalMs - Date.now());
  const remSec = Math.ceil(remMs / 1000);
  const pct = Math.max(0, Math.min(100, (remMs / (state.timerDurationSec * 1000)) * 100));

  el.turnTimerPill.classList.remove('hidden');
  el.turnTimerLabel.textContent = state.timerType === 'claim'
    ? (state.timerActiveForMe ? 'Waktu Klaim' : 'Klaim Lawan')
    : (state.timerActiveForMe ? 'Giliranmu' : 'Giliran');
  el.turnTimerSec.textContent = `${remSec}d`;
  el.turnTimerBar.style.width = `${pct}%`;

  const isUrgent = remSec <= 3;
  const isWarn = remSec <= 6 && !isUrgent;
  el.turnTimerPill.classList.toggle('is-urgent', isUrgent);
  el.turnTimerPill.classList.toggle('is-warn', isWarn);

  if (state.timerActiveForMe && remSec > 0 && remSec <= 5 && remSec !== state.lastTickSecond) {
    state.lastTickSecond = remSec;
    playTimerTick(remSec <= 3 ? 'urgent' : 'warn', remSec);
    if (remSec <= 3) triggerVibration(35);
  }
}

setInterval(refreshTimerDisplay, 120);

function renderGame(room) {
  showScreen('game');
  const game = room.game;
  const isSpec = Boolean(room.isSpectator || game.isSpectator);
  const mySeat = isSpec ? (state.spectatorPerspective % 4) : game.viewerSeat;
  const seatRight = (mySeat + 1) % 4;
  const seatTop = (mySeat + 2) % 4;
  const seatLeft = (mySeat + 3) % 4;

  const me = game.players[mySeat];
  const orderedHand = isSpec ? [] : getOrderedSelfHand(me);
  const doraSet = new Set(game.doraTiles || []);

  el.topRoomCode.textContent = socket.transportMode === 'p2p' ? `${room.roomCode} • P2P` : room.roomCode;
  const hasAnyBot = game.players.some((p) => p.isBot || p.botTakeover);
  const diffLabel = BOT_DIFFICULTY_LABELS[game.botDifficulty] || 'Standar';
  const botSuffix = hasAnyBot ? ` • Bot ${diffLabel}` : '';
  el.topModeBadge.textContent = game.mode === 'riichi'
    ? `Mode Riichi (Jepang)${botSuffix}`
    : `Mode Hong Kong (${game.minFan} Fan${game.useFlowers ? ' • Bunga' : ''})${botSuffix}`;

  if (el.topSpectatorBadge) {
    const specCount = (room.spectators || []).length;
    el.topSpectatorBadge.classList.toggle('hidden', specCount === 0 && !isSpec);
    el.topSpectatorBadge.textContent = `Penonton: ${specCount}`;
  }
  if (el.btnToggleEmote) el.btnToggleEmote.classList.toggle('hidden', isSpec);
  if (el.popSortGroup) el.popSortGroup.classList.toggle('hidden', isSpec);
  if (el.btnSortNow) el.btnSortNow.classList.toggle('hidden', isSpec || state.sortMode !== 'manual');
  renderHostSeatsPopover(room);

  renderOpponentSeat(el.seatTop, game.players[seatTop], game.turnSeat === seatTop && game.phase === 'TURN_ACTION');
  renderOpponentSeat(el.seatLeft, game.players[seatLeft], game.turnSeat === seatLeft && game.phase === 'TURN_ACTION');
  renderOpponentSeat(el.seatRight, game.players[seatRight], game.turnSeat === seatRight && game.phase === 'TURN_ACTION');

  renderHudSeatPlate(el.hudSeatTop, game.players[seatTop], game.turnSeat === seatTop && game.phase === 'TURN_ACTION');
  renderHudSeatPlate(el.hudSeatLeft, game.players[seatLeft], game.turnSeat === seatLeft && game.phase === 'TURN_ACTION');
  renderHudSeatPlate(el.hudSeatRight, game.players[seatRight], game.turnSeat === seatRight && game.phase === 'TURN_ACTION');

  renderRiver(el.discardsTop, game.players[seatTop].discards, game.doraTiles, game.players[seatTop].name);
  renderRiver(el.discardsLeft, game.players[seatLeft].discards, game.doraTiles, game.players[seatLeft].name);
  renderRiver(el.discardsRight, game.players[seatRight].discards, game.doraTiles, game.players[seatRight].name);
  renderRiver(el.discardsBottom, me.discards, game.doraTiles, me.name);

  el.compassRoundLabel.textContent = `${game.roundWindName} ${game.roundNumber}`;
  el.compassWallCount.textContent = `Sisa ${game.wallRemaining}`;
  el.compassHonba.textContent = `Honba ${game.honba}`;
  el.compassRiichiPot.classList.toggle('hidden', game.mode !== 'riichi');
  el.compassRiichiPot.textContent = `Pot ${game.riichiPot.toLocaleString('id-ID')}`;

  const relTurn = (game.turnSeat - mySeat + 4) % 4;
  const dirMap = ['bottom', 'right', 'top', 'left'];
  el.compassPlinth.dataset.turnDir = game.phase === 'TURN_ACTION' ? dirMap[relTurn] : '';

  if (game.mode === 'riichi' && game.doraIndicators.length > 0) {
    el.compassDoraWrap.classList.remove('hidden');
    el.compassDoraTiles.innerHTML = game.doraIndicators
      .map((t) => createTileHTML(t, { size: 'xs', colorblind: state.colorblind, inspectHint: 'Indikator Dora', title: `Indikator Dora: ${getTileNameId(t)}` }))
      .join('');
  } else {
    el.compassDoraWrap.classList.add('hidden');
  }

  el.compassScores.innerHTML = game.players.map((p) => `
    <div class="mj-score-chip ${game.turnSeat === p.seat ? 'is-active' : ''}">
      <span>${p.seatWindShort} ${escapeHtml(p.name.slice(0, 7))}</span>
      <strong class="mj-tabular">${p.points.toLocaleString('id-ID')}</strong>
    </div>
  `).join('');

  const lastLog = game.actionLog[game.actionLog.length - 1];
  const tickerText = lastLog ? lastLog.text : 'Permainan berjalan';
  el.tableTicker.textContent = tickerText;
  if (el.hudTicker) el.hudTicker.textContent = tickerText;

  if (lastLog && lastLog.id !== state.lastLogId) {
    state.lastLogId = lastLog.id;
    const msg = lastLog.text || '';
    const matchActorSeat = () => {
      const found = game.players.find((p) => msg.startsWith(p.name));
      return found ? found.seat : game.turnSeat;
    };
    if (msg.includes('RIICHI!')) {
      showCallBanner('RIICHI!', msg.replace(' mendeklarasikan RIICHI!', ''), '#ff7b47');
      if (state.scene3d) state.scene3d.triggerSeatReaction(matchActorSeat(), '#ff7b47');
      playRiichiSlam();
      speakCallout('riichi');
    } else if (msg.includes('mengambil Pon')) {
      showCallBanner('PON!', msg.split(' mengambil ')[0], '#ffd166');
      if (state.scene3d) state.scene3d.triggerSeatReaction(matchActorSeat(), '#ffd166');
      playCallChime('pon');
      speakCallout('pon');
    } else if (msg.includes('mengambil Chi')) {
      showCallBanner('CHI!', msg.split(' mengambil ')[0], '#2ec4b6');
      if (state.scene3d) state.scene3d.triggerSeatReaction(matchActorSeat(), '#2ec4b6');
      playCallChime('chi');
      speakCallout('chi');
    } else if (msg.includes('mengambil Kan') || msg.includes('Kan Tertutup') || msg.includes('menambah Kan')) {
      showCallBanner('KAN!', msg.split(' ')[0], '#c77dff');
      if (state.scene3d) state.scene3d.triggerSeatReaction(matchActorSeat(), '#c77dff');
      playCallChime('kan');
      speakCallout('kan');
    } else if (msg.includes('membuka Ubin Bunga:')) {
      showCallBanner('BUNGA!', msg.split(' membuka ')[0], '#ff94a8');
      if (state.scene3d) state.scene3d.triggerSeatReaction(matchActorSeat(), '#ff94a8');
      playCallChime('chi');
    } else if (msg.includes('(Tsumo)')) {
      speakCallout('tsumo');
    } else if (msg.includes('(Ron)')) {
      speakCallout('ron');
    }
  }

  const isMyTurn = !isSpec && game.phase === 'TURN_ACTION' && game.turnSeat === mySeat;
  const isDealer = me.seatWind === 0;
  const myChar = getCharacterPreset(me.characterId, mySeat);
  el.selfPlate.className = `mj-self-plate ${isMyTurn ? 'is-turn' : ''}`;
  el.selfPlate.style.setProperty('--seat-accent', myChar.accent);
  el.selfPlate.innerHTML = isSpec
    ? `
      <span class="mj-badge-spec">Mode Penonton</span>
      <strong>Sudut: ${escapeHtml(me.name)} (${me.seatWindShort})</strong>
      <span class="mj-tabular">${me.points.toLocaleString('id-ID')} poin</span>
    `
    : `
      <div class="mj-avatar-badge" style="width:28px;height:28px;" title="${myChar.name}">${getCharacterAvatarSVG(myChar.id)}</div>
      <span class="mj-wind-pill ${isDealer ? 'is-dealer' : ''}">${me.seatWindShort} • ${me.seatWindName}</span>
      <strong>${escapeHtml(me.name)}</strong>
      <span class="mj-tabular">${me.points.toLocaleString('id-ID')} poin</span>
      ${me.isRiichi ? '<span class="mj-riichi-tag">RIICHI</span>' : ''}
      ${me.botTakeover ? '<span class="mj-afk-tag">BOT AFK</span>' : ''}
      ${isMyTurn && !me.botTakeover ? '<span class="mj-badge-mode">Giliranmu</span>' : ''}
    `;

  if (!isSpec && game.myWaits && game.myWaits.length > 0) {
    el.waitStrip.classList.remove('hidden');
    el.waitStrip.innerHTML = `
      <span>Tenpai — Menunggu:</span>
      ${game.myWaits.map((w) => createTileHTML(w, { size: 'xs', colorblind: state.colorblind, title: getTileNameId(w) })).join('')}
      ${game.myFuriten ? '<span class="mj-furiten-badge">FURITEN (Hanya Tsumo)</span>' : ''}
    `;
  } else {
    el.waitStrip.classList.add('hidden');
  }

  if (!isMyTurn && state.sortMode !== 'manual') {
    state.selectedTileId = null;
    state.riichiSelectMode = false;
  }

  renderActionBar(game, me, isMyTurn, isSpec);
  if (el.btnToggleNoCall) {
    const showNoCall = !isSpec && !me.botTakeover && game.phase !== 'MATCH_END';
    const noCallOn = Boolean(game.myNoCall);
    el.btnToggleNoCall.classList.toggle('hidden', !showNoCall);
    el.btnToggleNoCall.classList.toggle('is-active', noCallOn);
    el.btnToggleNoCall.setAttribute('aria-pressed', String(noCallOn));
    if (el.labelNoCall) {
      el.labelNoCall.textContent = noCallOn ? 'Lewati Klaim: ON' : 'Lewati Klaim';
    }
  }
  syncTimerFromGame(game, isMyTurn, isSpec);
  updateBeginnerCoach(game, me, isMyTurn, isSpec);
  renderSelfHand(game, me, isMyTurn, doraSet, orderedHand, isSpec);
  el.selfMelds.innerHTML = renderMeldsHTML(me.melds, 'sm', me.name) + renderFlowersHTML(me.flowers, 'xs', me.name);
  renderChatList(el.gameChatList, room.chat);

  if (!isSpec && state.selectedTileId) {
    const sel = orderedHand.find((t) => t.id === state.selectedTileId);
    if (sel) updateTileInspector(sel.type, state.sortMode === 'manual' ? 'Geser kiri/kanan untuk urutkan, atau geser atas untuk buang' : 'Klik lagi, geser ke atas, atau tekan Buang');
  } else if (!state.inspectedTileType) {
    updateTileInspector(null);
  }

  if (state.is3D) {
    const s3d = ensureScene3D();
    if (s3d) {
      s3d.setEnabled(true);
      s3d.syncState(game, {
        selectedTileId: isSpec ? null : state.selectedTileId,
        riichiSelectMode: isSpec ? false : state.riichiSelectMode,
        showLabels: state.showLabels,
        colorblind: state.colorblind,
        sortMode: state.sortMode,
        orderedHand: isSpec ? null : orderedHand,
        perspectiveSeat: state.spectatorPerspective
      });
    }
  } else if (state.scene3d) {
    state.scene3d.setEnabled(false);
  }

  if (!isSpec && me.botTakeover) {
    el.beginnerCoachText.textContent = 'Kursimu sedang dipandu Bot AI sementara (AFK). Klik tombol "Ambil Alih dari Bot" untuk bermain sendiri lagi.';
    return;
  }
  if (game.phase === 'ROUND_END' || game.phase === 'MATCH_END') {
    renderRoundOrMatchModal(room);
  } else {
    el.modalRound.classList.add('hidden');
  }

  const roundKey = `${game.roundWind}_${game.roundNumber}_${game.honba}`;
  if (roundKey !== state.lastRoundKey) {
    state.lastRoundKey = roundKey;
    playDiceRoll();
  }

  if (me.drawnTileId && me.drawnTileId !== state.lastDrawnId) {
    state.lastDrawnId = me.drawnTileId;
    playTileDraw();
  } else if (!me.drawnTileId) {
    state.lastDrawnId = null;
  }

  const discardKey = game.lastDiscard ? `${game.lastDiscard.seat}_${game.lastDiscard.tileType}_${game.wallRemaining}` : null;
  if (discardKey && discardKey !== state.lastDiscardKey) {
    const discarder = game.players[game.lastDiscard.seat];
    const latestEntry = discarder && discarder.discards[discarder.discards.length - 1];
    if (latestEntry && latestEntry.isRiichiTile) {
      playRiichiSlam();
    } else {
      playTileDiscard();
    }
    state.lastDiscardKey = discardKey;
  }
  if (isMyTurn) {
    const myTurnKey = `${game.roundWind}_${game.roundNumber}_${game.honba}_${game.turnSeat}_${game.wallRemaining}_${me.melds.length}_${me.discards.length}_${me.drawnTileId || 'meld'}`;
    if (myTurnKey !== state.lastMyTurnKey) {
      state.lastMyTurnKey = myTurnKey;
      playTurnAlert();
      triggerTurnNotification('turn');
    }
  } else {
    state.lastMyTurnKey = null;
  }

  if (!isSpec && game.phase === 'CLAIM_WINDOW' && game.myClaimOptions) {
    const claimKey = `${game.roundWind}_${game.roundNumber}_${game.wallRemaining}_${game.lastDiscard ? `${game.lastDiscard.seat}_${game.lastDiscard.tileType}` : 'x'}`;
    if (claimKey !== state.lastMyClaimKey) {
      state.lastMyClaimKey = claimKey;
      if (game.myClaimOptions.canRon) {
        playRonAlert();
        triggerTurnNotification('ron');
      } else {
        playCallChime('pon');
        triggerTurnNotification('claim');
      }
    }
  } else {
    state.lastMyClaimKey = null;
  }

  if (!isMyTurn && !(game.phase === 'CLAIM_WINDOW' && game.myClaimOptions)) {
    stopTitleBlink();
  }

  if (game.phase !== state.lastPhase) {
    if (game.phase === 'ROUND_END' && game.roundResult) {
      if (game.roundResult.type !== 'draw') {
        const climax = getWinClimaxInfo(game.mode, game.roundResult);
        playWinFanfare(climax.tier);
        showCallBanner(climax.word, climax.sub, climax.color, climax.tier);
        if (state.scene3d && state.is3D) {
          state.scene3d.triggerWinConfetti(game.roundResult.winnerSeat, climax.tier);
        }
      }
      if (!isSpec && game.viewerSeat >= 0) {
        const roundDedupeKey = `r_${room.roomCode}_${(game.roundHistory || []).length}_${game.roundResult.type}_${game.roundResult.winnerSeat}`;
        const rec = recordRoundOutcome(roundDedupeKey, {
          mode: game.mode,
          viewerSeat: game.viewerSeat,
          roundResult: game.roundResult
        });
        if (rec && rec.newlyUnlocked && rec.newlyUnlocked.length > 0) {
          showToast(`Pola baru terbuka di Koleksi (${rec.newlyUnlocked.length} pola)!`);
        }
      }
    } else if (game.phase === 'MATCH_END' && game.matchResult && !isSpec && game.viewerSeat >= 0) {
      const topPts = game.matchResult.standings && game.matchResult.standings[0] ? game.matchResult.standings[0].points : 0;
      const matchDedupeKey = `m_${room.roomCode}_${(game.matchResult.roundHistory || []).length}_${topPts}`;
      recordMatchOutcome(matchDedupeKey, {
        viewerSeat: game.viewerSeat,
        matchResult: game.matchResult
      });
    }
    state.lastPhase = game.phase;
  }
}

function updateBeginnerCoach(game, me, isMyTurn, isSpec = false) {
  if (!el.beginnerCoachText) return;
  if (isSpec) {
    const active = game.players[game.turnSeat];
    el.beginnerCoachText.textContent = `Mode Penonton aktif — Giliran ${active ? active.name : 'pemain'}. Pilih tombol sudut pandang di kanan untuk memutar meja.`;
    return;
  }
  if (!isSpec && me.botTakeover) {
    el.beginnerCoachText.textContent = 'Kursimu sedang dipandu Bot AI sementara (AFK). Klik tombol "Ambil Alih dari Bot" untuk bermain sendiri lagi.';
    return;
  }
  if (game.phase === 'ROUND_END' || game.phase === 'MATCH_END') {
    el.beginnerCoachText.textContent = 'Ronde selesai. Lihat rincian skor di jendela hasil lalu lanjutkan.';
    return;
  }
  if (!isSpec && me.botTakeover && game.phase !== 'ROUND_END' && game.phase !== 'MATCH_END') {
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <span class="mj-action-prompt">Kursimu sedang dipandu Bot sementara</span>
      <button type="button" class="mj-btn mj-btn-gold" data-turn="resume-seat">Ambil Alih dari Bot</button>
    `;
    return;
  }

  if (game.phase === 'CLAIM_WINDOW' && game.myClaimOptions) {
    const opts = game.myClaimOptions;
    const tileName = getTileNameId(opts.tileType);
    if (opts.canRon) {
      el.beginnerCoachText.textContent = `Ubin ${tileName} melengkapi tanganmu! Klik tombol merah RON / MENANG sekarang, atau Lewati.`;
      return;
    }
    const available = [];
    if (opts.canPon) available.push('PON');
    if (opts.canMinkan) available.push('KAN');
    if (opts.chis.length > 0) available.push('CHI');
    el.beginnerCoachText.textContent = `Lawan membuang ${tileName}. Kamu bisa ambil (${available.join('/')}) atau klik Lewati jika tidak perlu.`;
    return;
  }
  if (isMyTurn) {
    const acts = game.myTurnActions;
    if (acts && acts.canTsumo) {
      el.beginnerCoachText.textContent = 'Tanganmu sudah lengkap 4 grup + 1 pasang! Klik tombol merah TSUMO (MENANG).';
      return;
    }
    if (state.riichiSelectMode) {
      el.beginnerCoachText.textContent = 'Mode Riichi: klik ubin yang bercahaya kuning 2x (atau tekan Buang) untuk mengunci tangan.';
      return;
    }
    if (me.isRiichi) {
      el.beginnerCoachText.textContent = 'Status RIICHI aktif: kamu hanya perlu membuang ubin baru di paling kanan sampai ubin kemenangan muncul.';
      return;
    }
    if (acts && acts.canRiichi) {
      el.beginnerCoachText.textContent = 'Tanganmu siap menang (Tenpai)! Kamu bisa klik RIICHI (-1000) atau klik ubin 2x untuk membuang biasa.';
      return;
    }
    if (state.selectedTileId) {
      el.beginnerCoachText.textContent = 'Ubin sudah terangkat — geser ke atas, klik sekali lagi, atau tekan tombol Buang.';
      return;
    }
    el.beginnerCoachText.textContent = 'Giliranmu! Geser ubin ke atas untuk langsung buang, atau klik 1x untuk mengecek angkanya dulu.';
    return;
  }
  const active = game.players[game.turnSeat];
  el.beginnerCoachText.textContent = `Menunggu giliran ${active ? active.name : 'pemain lain'}...`;
}

function renderActionBar(game, me, isMyTurn, isSpec = false) {
  const bar = el.actionBar;

  if (isSpec) {
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <span class="mj-action-prompt">Lihat dari kursi:</span>
      ${game.players.map((p) => `
        <button type="button" class="mj-btn ${p.seat === state.spectatorPerspective ? 'mj-btn-gold' : 'mj-btn-secondary'} mj-btn-xs" data-spec-seat="${p.seat}">
          ${p.seatWindShort} ${escapeHtml(p.name.slice(0, 10))}
        </button>
      `).join('')}
    `;
    return;
  }

  if (!isSpec && me.botTakeover && game.phase !== 'ROUND_END' && game.phase !== 'MATCH_END') {
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <span class="mj-action-prompt">Kursimu sedang dipandu Bot sementara</span>
      <button type="button" class="mj-btn mj-btn-gold" data-turn="resume-seat">Ambil Alih dari Bot</button>
    `;
    return;
  }

  if (game.phase === 'CLAIM_WINDOW' && game.myClaimOptions) {
    const opts = game.myClaimOptions;
    const buttons = [];
    if (opts.canRon) {
      buttons.push(`<button type="button" class="mj-btn mj-btn-danger" data-claim="ron">${ACTION_ICONS.win}<span>RON / MENANG</span></button>`);
    }
    if (opts.canMinkan) {
      buttons.push(`<button type="button" class="mj-btn mj-btn-violet" data-claim="minkan">${ACTION_ICONS.claim}<span>KAN</span></button>`);
    }
    if (opts.canPon) {
      buttons.push(`<button type="button" class="mj-btn mj-btn-gold" data-claim="pon">${ACTION_ICONS.claim}<span>PON</span></button>`);
    }
    opts.chis.forEach((chi, idx) => {
      buttons.push(`<button type="button" class="mj-btn mj-btn-primary" data-claim="chi" data-chi-idx="${idx}">${ACTION_ICONS.claim}<span>CHI (${chi.tiles.join('-')})</span></button>`);
    });
    buttons.push(`<button type="button" class="mj-btn mj-btn-ghost" data-claim="pass">${ACTION_ICONS.pass}<span>Lewati</span></button>`);

    bar.classList.remove('hidden');
    bar.innerHTML = `
      <span class="mj-action-prompt">
        <span>Klaim</span>
        ${createTileHTML(opts.tileType, { size: 'xs', colorblind: state.colorblind, title: getTileNameId(opts.tileType) })}
      </span>
      ${buttons.join('')}
    `;
    return;
  }

  if (isMyTurn && game.myTurnActions) {
    const acts = game.myTurnActions;
    const buttons = [];
    if (acts.canTsumo) {
      buttons.push(`<button type="button" class="mj-btn mj-btn-danger" data-turn="tsumo">${ACTION_ICONS.win}<span>TSUMO (MENANG)</span></button>`);
    }
    if (acts.canRiichi) {
      buttons.push(
        state.riichiSelectMode
          ? `<button type="button" class="mj-btn mj-btn-ghost" data-turn="cancel-riichi">${ACTION_ICONS.pass}<span>Batal Riichi</span></button>`
          : `<button type="button" class="mj-btn mj-btn-gold" data-turn="start-riichi">${ACTION_ICONS.riichi}<span>RIICHI (-1000)</span></button>`
      );
    }
    acts.ankans.forEach((t) => {
      buttons.push(`<button type="button" class="mj-btn mj-btn-violet" data-turn="ankan" data-tile-type="${t}">${ACTION_ICONS.claim}<span>KAN (${getTileNameId(t)})</span></button>`);
    });
    acts.shouminkans.forEach((t) => {
      buttons.push(`<button type="button" class="mj-btn mj-btn-violet" data-turn="shouminkan" data-tile-type="${t}">${ACTION_ICONS.claim}<span>Upgrade KAN (${getTileNameId(t)})</span></button>`);
    });
    if (state.selectedTileId) {
      const selTile = (me.hand || []).find((t) => t.id === state.selectedTileId);
      if (selTile) {
        if (state.sortMode === 'manual') {
          buttons.push('<button type="button" class="mj-btn mj-btn-secondary mj-btn-xs" data-turn="move-left">&lt; Geser Kiri</button>');
          buttons.push('<button type="button" class="mj-btn mj-btn-secondary mj-btn-xs" data-turn="move-right">Geser Kanan &gt;</button>');
        }
        const info = getTileDetailInfo(selTile.type);
        const label = state.riichiSelectMode ? `Riichi & Buang ${info.short}` : `Buang ${info.short}`;
        buttons.push(`<button type="button" class="mj-btn mj-btn-primary" data-turn="confirm-discard">${ACTION_ICONS.discard}<span>${label}</span></button>`);
      }
    }

    if (buttons.length > 0) {
      bar.classList.remove('hidden');
      bar.innerHTML = buttons.join('');
      return;
    }
  } else if (state.sortMode === 'manual' && state.selectedTileId) {
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <button type="button" class="mj-btn mj-btn-secondary mj-btn-xs" data-turn="move-left">&lt; Geser Kiri</button>
      <button type="button" class="mj-btn mj-btn-secondary mj-btn-xs" data-turn="move-right">Geser Kanan &gt;</button>
      <button type="button" class="mj-btn mj-btn-ghost mj-btn-xs" data-turn="sort-now">Rapikan Semua</button>
    `;
    return;
  }

  bar.classList.add('hidden');
  bar.innerHTML = '';
}

function renderSelfHand(game, me, isMyTurn, doraSet, orderedHand = null, isSpec = false) {
  if (isSpec) {
    const count = me.handCount || 0;
    if (me.hand && me.hand.length > 0) {
      el.selfHand.innerHTML = me.hand.map((t) => createTileHTML(t.type, {
        size: 'sm',
        dora: doraSet.has(t.type),
        colorblind: state.colorblind
      })).join('');
    } else {
      el.selfHand.innerHTML = new Array(count).fill('<div class="mj-tile mj-tile-sm mj-tile-back"></div>').join('');
    }
    return;
  }

  const hand = orderedHand || me.hand || [];
  const riichiAllowedTypes = new Set(
    state.riichiSelectMode && game.myTurnActions
      ? game.myTurnActions.riichiDiscards.map((r) => r.discardType)
      : []
  );

  el.selfHand.innerHTML = hand.map((tileObj, idx) => {
    const isDrawn = Boolean(me.drawnTileId && tileObj.id === me.drawnTileId);
    const isDrawnAtEnd = isDrawn && idx === hand.length - 1;
    let disabled = !isMyTurn;
    if (isMyTurn && me.isRiichi && me.drawnTileId && tileObj.id !== me.drawnTileId) {
      disabled = true;
    }
    if (isMyTurn && state.riichiSelectMode && !riichiAllowedTypes.has(tileObj.type)) {
      disabled = true;
    }
    return createTileHTML(tileObj.type, {
      interactive: true,
      tileId: tileObj.id,
      drawn: isDrawnAtEnd,
      dora: doraSet.has(tileObj.type),
      selected: state.selectedTileId === tileObj.id,
      riichiCandidate: state.riichiSelectMode && riichiAllowedTypes.has(tileObj.type),
      disabled: disabled && state.sortMode !== 'manual',
      colorblind: state.colorblind,
      title: `${getTileNameId(tileObj.type)} — geser ke atas atau klik 2x untuk buang`
    });
  }).join('');
}

function renderRoundOrMatchModal(room) {
  const game = room.game;
  el.modalRound.classList.remove('hidden');

  if (game.phase === 'MATCH_END' && game.matchResult) {
    const mr = game.matchResult;
    const hist = mr.roundHistory || game.roundHistory || [];
    const initPts = mr.initialPoints || game.initialPoints || (game.mode === 'riichi' ? 25000 : 20000);
    el.roundModalTitle.textContent = 'Permainan Selesai';
    el.roundModalBadge.textContent = game.mode === 'riichi' ? 'Riichi' : 'Hong Kong';
    el.roundModalBody.innerHTML = `
      <p class="mj-muted" style="margin:0 0 12px;">Peringkat akhir seluruh pemain di meja ini:</p>
      <table class="mj-score-table">
        <thead>
          <tr><th>#</th><th>Pemain</th><th>Menang</th><th>Kena Ron</th><th>Skor Akhir</th></tr>
        </thead>
        <tbody>
          ${mr.standings.map((s) => `
            <tr>
              <td>#${s.rank}</td>
              <td>${escapeHtml(s.name)} ${s.isBot ? '(Bot)' : ''}</td>
              <td class="mj-tabular">${s.stats ? s.stats.wins : 0}x</td>
              <td class="mj-tabular">${s.stats ? s.stats.dealIns : 0}x</td>
              <td><strong class="mj-tabular">${s.points.toLocaleString('id-ID')}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      ${renderMatchAwardsGrid(mr.awards)}
      <div class="mj-section-block">
        <h4 class="mj-section-title">Grafik Poin per Ronde</h4>
        ${renderScoreChartSVG(game.players, initPts, hist)}
      </div>
      ${hist.length > 0 ? `<div class="mj-section-block"><h4 class="mj-section-title">Riwayat Ronde</h4>${renderRoundHistoryTable(hist, game.mode)}</div>` : ''}
    `;
    el.btnNextRound.classList.add('hidden');
    el.btnBackLobby.classList.remove('hidden');
    el.btnBackLobby.disabled = !room.isHost;
    el.btnBackLobby.textContent = room.isHost ? 'Kembali ke Lobi' : 'Menunggu Host Kembali ke Lobi...';
    return;
  }

  const res = game.roundResult;
  if (!res) return;

  el.btnNextRound.classList.remove('hidden');
  el.btnBackLobby.classList.add('hidden');
  el.btnNextRound.disabled = Boolean(room.isSpectator);
  el.btnNextRound.textContent = room.isSpectator
    ? 'Menunggu Pemain Melanjutkan Ronde...'
    : (res.isFinalRound ? 'Lihat Peringkat Akhir' : 'Lanjut Ronde Berikutnya');

  if (res.type === 'draw') {
    el.roundModalTitle.textContent = 'Ronde Seri (Ubin Habis)';
    el.roundModalBadge.textContent = 'Ryuukyoku';
    el.roundModalBody.innerHTML = `
      <p class="mj-muted" style="margin-bottom:14px;">Tumpukan ubin habis tanpa pemenang.</p>
      <table class="mj-score-table">
        <thead>
          <tr><th>Pemain</th><th>Status</th><th>Perubahan</th><th>Total Poin</th></tr>
        </thead>
        <tbody>
          ${res.hands.map((h) => {
            const delta = res.pointDeltas[h.seat] || 0;
            const cls = delta > 0 ? 'mj-delta-pos' : (delta < 0 ? 'mj-delta-neg' : '');
            return `
              <tr>
                <td>${escapeHtml(h.name)}</td>
                <td>${h.isTenpai ? 'Tenpai (Siap Menang)' : 'Belum Tenpai'}</td>
                <td class="${cls}">${delta > 0 ? '+' : ''}${delta.toLocaleString('id-ID')}</td>
                <td>${h.points.toLocaleString('id-ID')}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
    return;
  }

  const winnerHand = res.hands.find((h) => h.seat === res.winnerSeat);
  const evalRes = res.evalRes;
  const winTypeLabel = res.type === 'tsumo' ? 'TSUMO (Ambil Sendiri)' : `RON (dari ${res.loserName})`;
  el.roundModalTitle.textContent = `${res.winnerName} Menang!`;
  el.roundModalBadge.textContent = winTypeLabel;

  const tilesHtml = winnerHand.hand.map((t) => createTileHTML(t, { size: 'sm', colorblind: state.colorblind, title: getTileNameId(t) })).join('');
  const meldsHtml = renderMeldsHTML(winnerHand.melds, 'sm');
  const flowersHtml = renderFlowersHTML(winnerHand.flowers, 'xs', res.winnerName);
  const uraHtml = res.uraDoraIndicators && res.uraDoraIndicators.length > 0
    ? `<div style="margin-bottom:12px;display:flex;align-items:center;gap:8px;"><span class="mj-muted">Ura Dora:</span>${res.uraDoraIndicators.map((t) => createTileHTML(t, { size: 'xs', colorblind: state.colorblind })).join('')}</div>`
    : '';

  const unitLabel = evalRes.mode === 'riichi' ? 'Han' : 'Fan';
  const summaryText = evalRes.mode === 'riichi'
    ? `${evalRes.han} Han ${evalRes.fu ? `${evalRes.fu} Fu` : ''} ${evalRes.limitName ? `— ${evalRes.limitName}` : ''}`
    : `${evalRes.han} Fan ${evalRes.limitName ? `(${evalRes.limitName})` : ''}`;

  const bonusRows = [];
  if (res.honbaBonus > 0) {
    bonusRows.push(`<div class="mj-yaku-item"><span>Bonus Honba</span><strong>+${res.honbaBonus.toLocaleString('id-ID')} poin</strong></div>`);
  }
  if (res.wonRiichiPot > 0) {
    bonusRows.push(`<div class="mj-yaku-item"><span>Ambil Pot Taruhan Riichi</span><strong>+${res.wonRiichiPot.toLocaleString('id-ID')} poin</strong></div>`);
  }

  const paymentHint = res.type === 'tsumo' && evalRes.tsumoPayments
    ? (evalRes.tsumoPayments.dealer === evalRes.tsumoPayments.nonDealer
      ? `Tsumo: 3 lawan masing-masing bayar ${evalRes.tsumoPayments.nonDealer.toLocaleString('id-ID')} poin`
      : `Tsumo: Dealer bayar ${evalRes.tsumoPayments.dealer.toLocaleString('id-ID')}, Non-Dealer bayar ${evalRes.tsumoPayments.nonDealer.toLocaleString('id-ID')} × 2`)
    : `Ron: ${escapeHtml(res.loserName || 'Pembuang')} membayar ${(evalRes.ronPayment || 0).toLocaleString('id-ID')} poin`;

  el.roundModalBody.innerHTML = `
    <div class="mj-win-hand-row">
      ${tilesHtml}
      ${meldsHtml ? `<span style="width:10px;"></span>${meldsHtml}` : ''}
      ${flowersHtml ? `<span style="width:10px;"></span>${flowersHtml}` : ''}
    </div>
    ${uraHtml}
    <div class="mj-yaku-list">
      ${evalRes.yaku.map((y) => `
        <div class="mj-yaku-item">
          <span>${escapeHtml(y.name)}</span>
          <strong>+${y.han} ${unitLabel}</strong>
        </div>
      `).join('')}
      ${bonusRows.join('')}
      <div class="mj-yaku-item" style="border:1px solid var(--brass-soft);">
        <strong>Total Diterima (${summaryText})</strong>
        <strong>+${res.pointDeltas[res.winnerSeat].toLocaleString('id-ID')} poin</strong>
      </div>
    </div>
    <p class="mj-muted" style="margin:0 0 12px;">${paymentHint}</p>
    <table class="mj-score-table">
      <thead>
        <tr><th>Pemain</th><th>Perubahan</th><th>Total Poin</th></tr>
      </thead>
      <tbody>
        ${res.hands.map((h) => {
          const delta = res.pointDeltas[h.seat] || 0;
          const cls = delta > 0 ? 'mj-delta-pos' : (delta < 0 ? 'mj-delta-neg' : '');
          return `
            <tr>
              <td>${escapeHtml(h.name)}</td>
              <td class="${cls}">${delta > 0 ? '+' : ''}${delta.toLocaleString('id-ID')}</td>
              <td>${h.points.toLocaleString('id-ID')}</td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  `;
}

function submitDiscard(tileId) {
  const action = state.riichiSelectMode ? 'riichi' : 'discard';
  socket.emit('game:turnAction', { action, tileId }, (res) => {
    if (!res || !res.ok) {
      showToast((res && res.error) || 'Gagal membuang ubin.');
      return;
    }
    state.selectedTileId = null;
    state.riichiSelectMode = false;
  });
}

// Event listeners
el.tabCreate.addEventListener('click', () => switchTab('create'));
el.tabJoin.addEventListener('click', () => switchTab('join'));

document.querySelectorAll('input[name="mode"]').forEach((radio) => {
  radio.addEventListener('change', (e) => {
    const isHk = e.target.value === 'hongkong';
    el.wrapMinFan.classList.toggle('hidden', !isHk);
    if (el.wrapUseFlowers) el.wrapUseFlowers.classList.toggle('hidden', !isHk);
  });
});

el.formCreate.addEventListener('submit', (e) => {
  e.preventDefault();
  showHomeError('');
  const playerName = el.inputPlayerName.value.trim();
  const roomName = el.inputRoomName ? el.inputRoomName.value.trim() : '';
  const isPublic = el.chkRoomPublic ? el.chkRoomPublic.checked : true;
  const mode = document.querySelector('input[name="mode"]:checked').value;
  const length = el.selectLength.value;
  const minFan = Number(el.selectMinFan.value);
  const useFlowers = mode === 'hongkong' && (!el.selectUseFlowers || el.selectUseFlowers.value !== '0');
  const botDifficulty = el.selectBotDifficulty ? el.selectBotDifficulty.value : 'normal';
  const turnTimeSec = el.selectTurnTimer ? Number(el.selectTurnTimer.value) : 15;

  socket.emit('room:create', { playerName, roomName, isPublic, mode, length, minFan, useFlowers, botDifficulty, turnTimeSec }, (res) => {
    if (!res || !res.ok) {
      showHomeError((res && res.error) || 'Gagal membuat room.');
      return;
    }
    saveSession({ roomCode: res.roomCode, token: res.token, playerName });
    const keepP2P = new URLSearchParams(window.location.search).get('p2p') === '1';
    window.history.replaceState({}, '', keepP2P ? `?p2p=1&room=${res.roomCode}` : `?room=${res.roomCode}`);
    if (res.p2pOffline) {
      showToast(`Meja ${res.roomCode} dibuat (Mode Bot Offline — jaringan P2P tidak terjangkau).`);
    } else if (socket.transportMode === 'p2p') {
      showToast(`Meja ${res.roomCode} siap (Mode P2P)! Biarkan tab ini terbuka selama main.`);
    } else {
      showToast(`Meja ${res.roomCode} dibuat!`);
    }
  });
});

function joinRoomRequest(asSpectator = false, overrideCode = null) {
  showHomeError('');
  const playerName = el.inputPlayerName.value.trim();
  const roomCode = (overrideCode || el.inputRoomCode.value).trim().toUpperCase();
  if (roomCode.length < 4) {
    showHomeError('Masukkan kode room 6 karakter dari temanmu.');
    return;
  }

  socket.emit('room:join', { playerName, roomCode, asSpectator }, (res) => {
    if (!res || !res.ok) {
      showHomeError(
        (res && res.error) || 'Gagal bergabung ke meja.',
        Boolean(res && res.canSpectate),
        Boolean(res && res.p2pNatBlocked)
      );
      if (res && res.error && res.error.includes('Nama pemain')) {
        el.inputPlayerName.focus();
      }
      return;
    }
    saveSession({ roomCode: res.roomCode, token: res.token, playerName, isSpectator: Boolean(res.isSpectator) });
    const keepP2P = new URLSearchParams(window.location.search).get('p2p') === '1';
    window.history.replaceState({}, '', keepP2P ? `?p2p=1&room=${res.roomCode}` : `?room=${res.roomCode}`);
    showToast(res.isSpectator ? `Masuk sebagai Penonton di meja ${res.roomCode}` : `Berhasil masuk meja ${res.roomCode}`);
  });
}

if (el.publicRoomsList) {
  el.publicRoomsList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-quick-join]');
    if (!btn) return;
    const code = btn.dataset.quickJoin;
    const asSpectator = btn.dataset.spectate === '1';
    el.inputRoomCode.value = code;
    joinRoomRequest(asSpectator, code);
  });
}

if (el.btnRefreshRooms) {
  el.btnRefreshRooms.addEventListener('click', () => {
    requestPublicRooms();
    showToast('Daftar meja disegarkan.');
  });
}

el.formJoin.addEventListener('submit', (e) => {
  e.preventDefault();
  joinRoomRequest(false);
});

if (el.btnJoinSpectate) {
  el.btnJoinSpectate.addEventListener('click', () => joinRoomRequest(true));
}
if (el.btnOfferSpectate) {
  el.btnOfferSpectate.addEventListener('click', () => joinRoomRequest(true));
}

el.btnReconnect.addEventListener('click', () => {
  const saved = loadSession();
  if (!saved) return;
  socket.emit('room:join', { roomCode: saved.roomCode, token: saved.token, playerName: saved.playerName }, (res) => {
    if (!res || !res.ok) {
      clearSession();
      el.reconnectBanner.classList.add('hidden');
      showHomeError((res && res.error) || 'Sesi lama sudah berakhir.');
      return;
    }
    showToast(`Tersambung kembali ke room ${saved.roomCode}`);
  });
});

el.btnDismissReconnect.addEventListener('click', () => {
  clearSession();
  el.reconnectBanner.classList.add('hidden');
});

el.btnCopyLink.addEventListener('click', () => {
  if (!state.room) return;
  copyText(getInviteLink(state.room.roomCode), 'Link undangan disalin! Kirim ke temanmu.');
});

el.btnTopCopy.addEventListener('click', () => {
  if (!state.room) return;
  copyText(getInviteLink(state.room.roomCode), 'Link undangan disalin!');
});

el.btnCopyCode.addEventListener('click', () => {
  if (!state.room) return;
  copyText(state.room.roomCode, `Kode room ${state.room.roomCode} disalin.`);
});

function updateLobbySettings() {
  socket.emit('room:settings', {
    mode: el.lobbyMode.value,
    length: el.lobbyLength.value,
    minFan: Number(el.lobbyMinFan.value),
    useFlowers: el.lobbyMode.value === 'hongkong' && (!el.lobbyFlowers || el.lobbyFlowers.value !== '0'),
    botDifficulty: el.lobbyBotDifficulty ? el.lobbyBotDifficulty.value : 'normal',
    turnTimeSec: el.lobbyTurnTimer ? Number(el.lobbyTurnTimer.value) : 15,
    isPublic: el.lobbyVisibility ? el.lobbyVisibility.value !== 'private' : true
  }, (res) => {
    if (res && !res.ok) showToast(res.error);
  });
}

el.lobbyMode.addEventListener('change', updateLobbySettings);
el.lobbyLength.addEventListener('change', updateLobbySettings);
el.lobbyMinFan.addEventListener('change', updateLobbySettings);
if (el.lobbyFlowers) el.lobbyFlowers.addEventListener('change', updateLobbySettings);
if (el.lobbyBotDifficulty) el.lobbyBotDifficulty.addEventListener('change', updateLobbySettings);
if (el.lobbyTurnTimer) el.lobbyTurnTimer.addEventListener('change', updateLobbySettings);
if (el.lobbyVisibility) el.lobbyVisibility.addEventListener('change', updateLobbySettings);

function openTurnModal() {
  if (!el.modalTurn) return;
  const cfg = loadTurnConfig();
  if (el.inputTurnApi) el.inputTurnApi.value = cfg.apiUrl;
  if (el.inputTurnUrl) el.inputTurnUrl.value = cfg.turnUrl;
  if (el.inputTurnUser) el.inputTurnUser.value = cfg.username;
  if (el.inputTurnPass) el.inputTurnPass.value = cfg.credential;
  if (el.turnFormError) el.turnFormError.classList.add('hidden');
  if (el.turnStatusText) {
    el.turnStatusText.textContent = hasConfiguredTurn()
      ? 'Status saat ini: Relay TURN terkonfigurasi (siap menembus Symmetric NAT).'
      : 'Status saat ini: STUN saja (belum ada server TURN).';
  }
  el.modalTurn.classList.remove('hidden');
}

if (el.btnHomeTurn) el.btnHomeTurn.addEventListener('click', openTurnModal);
if (el.btnOfferTurn) el.btnOfferTurn.addEventListener('click', openTurnModal);
if (el.btnCloseTurn) el.btnCloseTurn.addEventListener('click', () => el.modalTurn.classList.add('hidden'));
if (el.modalTurn) {
  el.modalTurn.addEventListener('click', (e) => {
    if (e.target === el.modalTurn) el.modalTurn.classList.add('hidden');
  });
}
if (el.formTurnConfig) {
  el.formTurnConfig.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = saveTurnConfig({
      apiUrl: el.inputTurnApi ? el.inputTurnApi.value : '',
      turnUrl: el.inputTurnUrl ? el.inputTurnUrl.value : '',
      username: el.inputTurnUser ? el.inputTurnUser.value : '',
      credential: el.inputTurnPass ? el.inputTurnPass.value : ''
    });
    if (!res.ok) {
      if (el.turnFormError) {
        el.turnFormError.textContent = res.error;
        el.turnFormError.classList.remove('hidden');
      }
      return;
    }
    el.modalTurn.classList.add('hidden');
    showToast(hasConfiguredTurn() ? 'Relay P2P (TURN) disimpan! Coba gabung atau buat meja lagi.' : 'Konfigurasi TURN dihapus.');
  });
}
if (el.btnResetTurn) {
  el.btnResetTurn.addEventListener('click', () => {
    saveTurnConfig({});
    openTurnModal();
    showToast('Relay TURN direset ke STUN standar.');
  });
}

if (el.lobbyCharPicker) {
  el.lobbyCharPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pick-char]');
    if (!btn) return;
    const characterId = btn.dataset.pickChar;
    socket.emit('room:selectCharacter', { characterId }, (res) => {
      if (res && res.ok) {
        playEmotePop();
      } else if (res && res.error) {
        showToast(res.error);
      }
    });
  });
}

el.lobbySeats.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-toggle-bot]');
  if (!btn) return;
  const seat = Number(btn.dataset.toggleBot);
  socket.emit('room:toggleBot', { seat }, (res) => {
    if (res && !res.ok) showToast(res.error);
  });
});

el.btnStartGame.addEventListener('click', () => {
  socket.emit('room:start', {}, (res) => {
    if (res && !res.ok) showToast(res.error);
  });
});

function leaveCurrentRoom() {
  stopTitleBlink();
  closeAllPopovers();
  socket.emit('room:leave', {}, () => {
    clearSession();
    state.room = null;
    state.selectedTileId = null;
    state.riichiSelectMode = false;
    el.modalRound.classList.add('hidden');
    window.history.replaceState({}, '', window.location.pathname);
    showScreen('home');
    requestPublicRooms();
  });
}

el.btnLeaveLobby.addEventListener('click', leaveCurrentRoom);
el.btnLeaveGame.addEventListener('click', () => {
  if (window.confirm('Keluar dari meja permainan saat ini?')) {
    leaveCurrentRoom();
  }
});

function handleChatSubmit(inputEl, e) {
  e.preventDefault();
  const text = inputEl.value.trim();
  if (!text) return;
  socket.emit('room:chat', { text }, (res) => {
    if (res && res.ok) inputEl.value = '';
  });
}

el.lobbyChatForm.addEventListener('submit', (e) => handleChatSubmit(el.lobbyChatInput, e));
el.gameChatForm.addEventListener('submit', (e) => handleChatSubmit(el.gameChatInput, e));

el.btnToggleChat.addEventListener('click', () => {
  state.chatOpen = !state.chatOpen;
  el.gameChatDrawer.classList.toggle('hidden', !state.chatOpen);
  if (state.chatOpen) {
    state.unreadChat = 0;
    el.chatUnreadDot.classList.add('hidden');
  }
});

el.btnCloseChat.addEventListener('click', () => {
  state.chatOpen = false;
  el.gameChatDrawer.classList.add('hidden');
});

const POPOVER_PAIRS = [
  { pop: () => el.displayPopover, btn: () => el.btnMenuDisplay },
  { pop: () => el.audioPopover, btn: () => el.btnToggleSound },
  { pop: () => el.emotePopover, btn: () => el.btnToggleEmote },
  { pop: () => el.morePopover, btn: () => el.btnMenuMore },
  { pop: () => el.seatsPopover, btn: () => el.btnMenuMore }
];

function closeAllPopovers(exceptEl = null) {
  for (const item of POPOVER_PAIRS) {
    const p = item.pop();
    const b = item.btn();
    if (p && p !== exceptEl) {
      p.classList.add('hidden');
    }
    if (b) {
      const stillOpen = POPOVER_PAIRS.some((x) => x.btn() === b && x.pop() && !x.pop().classList.contains('hidden'));
      b.classList.toggle('is-open', stillOpen);
      b.setAttribute('aria-expanded', String(stillOpen));
    }
  }
}

function togglePopover(popoverEl, triggerBtn) {
  if (!popoverEl) return;
  const willOpen = popoverEl.classList.contains('hidden');
  closeAllPopovers(willOpen ? popoverEl : null);
  popoverEl.classList.toggle('hidden', !willOpen);
  if (triggerBtn) {
    triggerBtn.classList.toggle('is-open', willOpen);
    triggerBtn.setAttribute('aria-expanded', String(willOpen));
  }
}

document.addEventListener('click', (e) => {
  const clickedInside = POPOVER_PAIRS.some((item) => {
    const p = item.pop();
    const b = item.btn();
    return (p && !p.classList.contains('hidden') && p.contains(e.target)) || (b && b.contains(e.target));
  });
  if (!clickedInside) closeAllPopovers();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeAllPopovers();
    if (el.modalHistory) el.modalHistory.classList.add('hidden');
    if (el.modalGuide) el.modalGuide.classList.add('hidden');
  }
});

function setSortMode(mode) {
  state.sortMode = mode === 'manual' ? 'manual' : 'auto';
  if (el.btnSortAuto) el.btnSortAuto.classList.toggle('active', state.sortMode === 'auto');
  if (el.btnSortManual) el.btnSortManual.classList.toggle('active', state.sortMode === 'manual');
  if (el.btnSortNow) el.btnSortNow.classList.toggle('hidden', state.sortMode !== 'manual');
  showToast(state.sortMode === 'manual'
    ? 'Urut Manual aktif: geser ubin kiri/kanan atau pakai tombol Geser.'
    : 'Urut Otomatis aktif: ubin otomatis rapi.');
  if (state.room && state.room.game) renderGame(state.room);
}

function set3DViewMode(enable3D, shouldRender = true) {
  state.is3D = Boolean(enable3D);
  document.body.classList.toggle('view-3d', state.is3D);
  document.body.classList.toggle('view-2d', !state.is3D);
  if (el.btnView3D) el.btnView3D.classList.toggle('active', state.is3D);
  if (el.btnView2D) el.btnView2D.classList.toggle('active', !state.is3D);
  if (shouldRender && state.room && state.room.game) {
    renderGame(state.room);
    if (state.is3D && state.scene3d) {
      requestAnimationFrame(() => state.scene3d.resize());
    }
  }
}

if (el.btnMenuDisplay) {
  el.btnMenuDisplay.addEventListener('click', () => togglePopover(el.displayPopover, el.btnMenuDisplay));
}
if (el.btnCloseDisplay) {
  el.btnCloseDisplay.addEventListener('click', () => closeAllPopovers());
}
if (el.btnView3D) el.btnView3D.addEventListener('click', () => set3DViewMode(true));
if (el.btnView2D) el.btnView2D.addEventListener('click', () => set3DViewMode(false));
if (el.btnSortAuto) el.btnSortAuto.addEventListener('click', () => setSortMode('auto'));
if (el.btnSortManual) el.btnSortManual.addEventListener('click', () => setSortMode('manual'));
if (el.btnSortNow) el.btnSortNow.addEventListener('click', () => sortManualHandNow());

if (el.sliderCameraTilt) {
  el.sliderCameraTilt.addEventListener('input', (e) => {
    if (state.scene3d) {
      state.scene3d.setTilt(Number(e.target.value));
    }
  });
}

function applyAccessibilityPrefs() {
  document.body.classList.toggle('hide-tile-labels', !state.showLabels);
  document.body.classList.toggle('colorblind-mode', state.colorblind);
  if (el.chkLabels) el.chkLabels.checked = state.showLabels;
  if (el.chkColorblind) el.chkColorblind.checked = state.colorblind;
  renderKanjiCheatSheet();
  if (el.modalGuide && !el.modalGuide.classList.contains('hidden')) {
    renderWinningHandsGuide(state.guideHandsMode);
  }
}

if (el.chkLabels) {
  el.chkLabels.addEventListener('change', (e) => {
    state.showLabels = e.target.checked;
    applyAccessibilityPrefs();
    savePrefs();
    if (state.room && state.room.game) renderGame(state.room);
  });
}

if (el.chkColorblind) {
  el.chkColorblind.addEventListener('change', (e) => {
    state.colorblind = e.target.checked;
    if (state.colorblind) state.showLabels = true;
    applyAccessibilityPrefs();
    savePrefs();
    showToast(state.colorblind ? 'Mode Buta Warna aktif (palet Okabe-Ito + simbol bentuk).' : 'Mode Buta Warna dimatikan.');
    if (state.room && state.room.game) renderGame(state.room);
  });
}

function syncAudioUI() {
  const cfg = getSoundConfig();
  const active = (cfg.sfxEnabled || cfg.voiceEnabled) && cfg.volume > 0.01;
  el.btnToggleSound.classList.toggle('active', active);
  el.btnToggleSound.querySelector('span').textContent = active ? 'Audio' : 'Bisu';
  if (el.sliderVolume) el.sliderVolume.value = String(Math.round(cfg.volume * 100));
  if (el.labelVolumePct) el.labelVolumePct.textContent = `${Math.round(cfg.volume * 100)}%`;
  if (el.chkSfx) el.chkSfx.checked = cfg.sfxEnabled;
  if (el.chkVoice) el.chkVoice.checked = cfg.voiceEnabled;
  if (el.chkTurnNotify) el.chkTurnNotify.checked = state.turnNotify;
}

el.btnToggleSound.addEventListener('click', () => togglePopover(el.audioPopover, el.btnToggleSound));
if (el.btnCloseAudio) el.btnCloseAudio.addEventListener('click', () => closeAllPopovers());

if (el.sliderVolume) {
  el.sliderVolume.addEventListener('input', (e) => {
    setSoundConfig({ volume: Number(e.target.value) / 100 });
    syncAudioUI();
    savePrefs();
  });
}

if (el.chkSfx) {
  el.chkSfx.addEventListener('change', (e) => {
    setSoundConfig({ sfxEnabled: e.target.checked });
    syncAudioUI();
    savePrefs();
  });
}

if (el.chkVoice) {
  el.chkVoice.addEventListener('change', (e) => {
    setSoundConfig({ voiceEnabled: e.target.checked });
    syncAudioUI();
    savePrefs();
  });
}

if (el.chkTurnNotify) {
  el.chkTurnNotify.addEventListener('change', (e) => {
    state.turnNotify = e.target.checked;
    savePrefs();
    showToast(state.turnNotify ? 'Notifikasi getar & kedip giliran aktif.' : 'Notifikasi getar & kedip giliran dimatikan.');
  });
}

if (el.btnTestAudio) {
  el.btnTestAudio.addEventListener('click', () => {
    playTurnAlert();
    triggerTurnNotification('turn');
    setTimeout(() => playTimerTick('urgent', 2), 380);
  });
}

if (el.btnToggleEmote) {
  el.btnToggleEmote.addEventListener('click', () => togglePopover(el.emotePopover, el.btnToggleEmote));
}

if (el.btnMenuMore) {
  el.btnMenuMore.addEventListener('click', () => togglePopover(el.morePopover, el.btnMenuMore));
}

if (el.btnMenuCopyLink) {
  el.btnMenuCopyLink.addEventListener('click', () => {
    closeAllPopovers();
    if (!state.room) return;
    copyText(getInviteLink(state.room.roomCode), 'Link undangan disalin! Kirim ke temanmu.');
  });
}

if (el.btnHostSeats) {
  el.btnHostSeats.addEventListener('click', () => {
    closeAllPopovers(el.seatsPopover);
    el.seatsPopover.classList.remove('hidden');
  });
}

if (el.btnCloseSeats) {
  el.btnCloseSeats.addEventListener('click', () => closeAllPopovers());
}

if (el.seatsPopoverList) {
  el.seatsPopoverList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bot-takeover]');
    if (!btn) return;
    const seat = Number(btn.dataset.botTakeover);
    const enabled = btn.dataset.enable === '1';
    socket.emit('room:setBotTakeover', { seat, enabled }, (res) => {
      if (res && !res.ok) showToast(res.error);
    });
  });
}

if (el.btnCloseEmote) {
  el.btnCloseEmote.addEventListener('click', () => el.emotePopover.classList.add('hidden'));
}

if (el.emotePopover) {
  el.emotePopover.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-emote]');
    if (!btn) return;
    socket.emit('room:emote', { emoteId: btn.dataset.emote }, (res) => {
      if (res && res.ok) {
        el.emotePopover.classList.add('hidden');
      } else if (res && res.error) {
        showToast(res.error);
      }
    });
  });
}

function openGuideModal(tab = 'buttons') {
  const isBtn = tab === 'buttons';
  const isHands = tab === 'hands';
  const isStats = tab === 'stats';
  const isKanji = tab === 'kanji';
  const isRules = tab === 'rules';
  el.guideTabButtons.classList.toggle('active', isBtn);
  el.guideTabButtons.setAttribute('aria-selected', String(isBtn));
  if (el.guideTabHands) {
    el.guideTabHands.classList.toggle('active', isHands);
    el.guideTabHands.setAttribute('aria-selected', String(isHands));
  }
  if (el.guideTabStats) {
    el.guideTabStats.classList.toggle('active', isStats);
    el.guideTabStats.setAttribute('aria-selected', String(isStats));
  }
  el.guideTabKanji.classList.toggle('active', isKanji);
  el.guideTabKanji.setAttribute('aria-selected', String(isKanji));
  el.guideTabRules.classList.toggle('active', isRules);
  el.guideTabRules.setAttribute('aria-selected', String(isRules));

  el.guidePanelButtons.classList.toggle('hidden', !isBtn);
  if (el.guidePanelHands) el.guidePanelHands.classList.toggle('hidden', !isHands);
  if (el.guidePanelStats) el.guidePanelStats.classList.toggle('hidden', !isStats);
  el.guidePanelKanji.classList.toggle('hidden', !isKanji);
  el.guidePanelRules.classList.toggle('hidden', !isRules);
  if (isHands) {
    const activeMode = (state.room && state.room.game && state.room.game.mode)
      || (state.room && state.room.settings && state.room.settings.mode)
      || state.guideHandsMode;
    renderWinningHandsGuide(activeMode);
  }
  if (isStats) renderProfileStatsPanel();
  if (isKanji) renderKanjiCheatSheet();
  el.modalGuide.classList.remove('hidden');
}

el.btnHomeGuide.addEventListener('click', () => openGuideModal('buttons'));
if (el.btnHomeStats) {
  el.btnHomeStats.addEventListener('click', () => openGuideModal('stats'));
}
if (el.btnGameHistory) {
  el.btnGameHistory.addEventListener('click', () => {
    closeAllPopovers();
    openHistoryModal();
  });
}
if (el.btnCloseHistory) {
  el.btnCloseHistory.addEventListener('click', () => el.modalHistory.classList.add('hidden'));
}
if (el.modalHistory) {
  el.modalHistory.addEventListener('click', (e) => {
    if (e.target === el.modalHistory) el.modalHistory.classList.add('hidden');
  });
}
if (el.btnGameStats) {
  el.btnGameStats.addEventListener('click', () => {
    closeAllPopovers();
    openGuideModal('stats');
  });
}
el.btnGameGuide.addEventListener('click', () => {
  closeAllPopovers();
  openGuideModal('buttons');
});
el.btnOpenGuideInline.addEventListener('click', () => openGuideModal('hands'));
el.guideTabButtons.addEventListener('click', () => openGuideModal('buttons'));
if (el.guideTabHands) el.guideTabHands.addEventListener('click', () => openGuideModal('hands'));
if (el.guideTabStats) el.guideTabStats.addEventListener('click', () => openGuideModal('stats'));
el.guideTabKanji.addEventListener('click', () => openGuideModal('kanji'));
el.guideTabRules.addEventListener('click', () => openGuideModal('rules'));
if (el.handsModeRiichi) el.handsModeRiichi.addEventListener('click', () => renderWinningHandsGuide('riichi'));
if (el.handsModeHk) el.handsModeHk.addEventListener('click', () => renderWinningHandsGuide('hongkong'));
if (el.profileStatsBody) {
  el.profileStatsBody.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-open-hands-mode]');
    if (modeBtn) {
      state.guideHandsMode = modeBtn.dataset.openHandsMode;
      openGuideModal('hands');
      renderWinningHandsGuide(modeBtn.dataset.openHandsMode);
      return;
    }
    const resetBtn = e.target.closest('[data-reset-profile]');
    if (resetBtn) {
      if (window.confirm('Reset seluruh statistik & koleksi pola lokal di perangkat ini?')) {
        resetProfile();
        renderProfileStatsPanel();
        showToast('Statistik lokal direset.');
      }
    }
  });
}
if (el.btnToggleNoCall) {
  el.btnToggleNoCall.addEventListener('click', () => {
    if (!state.room || !state.room.game || state.room.isSpectator) return;
    const nextVal = !Boolean(state.room.game.myNoCall);
    socket.emit('game:setNoCall', { enabled: nextVal }, (res) => {
      if (res && !res.ok) {
        showToast(res.error);
        return;
      }
      showToast(nextVal
        ? 'Lewati Klaim aktif: Pon/Chi/Kan otomatis dilewati (Ron/Menang tetap muncul).'
        : 'Lewati Klaim dimatikan.');
    });
  });
}
el.btnCloseGuide.addEventListener('click', () => el.modalGuide.classList.add('hidden'));
el.modalGuide.addEventListener('click', (e) => {
  if (e.target === el.modalGuide) el.modalGuide.classList.add('hidden');
});

// 2D Hand pointer drag/swipe-up-to-discard + horizontal manual reorder + tap-to-select
let hand2DDrag = null;
el.selfHand.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('.mj-tile-interactive');
  if (!btn || btn.classList.contains('is-disabled')) return;
  hand2DDrag = {
    pointerId: e.pointerId,
    btn,
    tileId: btn.dataset.tileId,
    tileType: btn.dataset.tileType,
    startX: e.clientX,
    startY: e.clientY,
    dx: 0,
    dy: 0,
    isDragging: false
  };
  try { btn.setPointerCapture(e.pointerId); } catch (_) {}
});

el.selfHand.addEventListener('pointermove', (e) => {
  if (!hand2DDrag || hand2DDrag.pointerId !== e.pointerId) return;
  const dx = e.clientX - hand2DDrag.startX;
  const dy = e.clientY - hand2DDrag.startY;
  hand2DDrag.dx = dx;
  hand2DDrag.dy = dy;
  if (!hand2DDrag.isDragging && Math.hypot(dx, dy) > 10) {
    hand2DDrag.isDragging = true;
  }
  if (hand2DDrag.isDragging) {
    if (state.sortMode === 'manual' && Math.abs(dx) > 36 && dy > -34) {
      const dir = dx > 0 ? 1 : -1;
      hand2DDrag.btn.style.transform = '';
      hand2DDrag.startX = e.clientX;
      hand2DDrag.dx = 0;
      reorderHandTile(hand2DDrag.tileId, dir);
      hand2DDrag = null;
      return;
    }
    const lift = Math.max(-72, Math.min(0, dy));
    hand2DDrag.btn.style.transform = `translateY(${lift}px) scale(1.06)`;
  }
});

el.selfHand.addEventListener('pointerup', (e) => {
  if (!hand2DDrag || hand2DDrag.pointerId !== e.pointerId) return;
  const finished = hand2DDrag;
  hand2DDrag = null;
  finished.btn.style.transform = '';
  if (finished.isDragging) {
    if (finished.dy <= -40) {
      submitDiscard(finished.tileId);
    }
  } else {
    handlePlayerTileClick(finished.tileId);
  }
});

el.selfHand.addEventListener('pointercancel', () => {
  if (hand2DDrag) {
    hand2DDrag.btn.style.transform = '';
    hand2DDrag = null;
  }
});

let pinned2DInspect = null;
const table2DContainer = document.querySelector('.mj-table-2d-fallback');
function bind2DTileInspect(rootEl) {
  if (!rootEl) return;
  rootEl.addEventListener('pointerover', (e) => {
    const tileEl = e.target.closest('.mj-tile[data-tile-type]:not(.mj-tile-back)');
    if (!tileEl) return;
    updateTileInspector(tileEl.dataset.tileType, tileEl.dataset.inspectHint || 'Ubin di Meja');
  });
  rootEl.addEventListener('pointerout', (e) => {
    const tileEl = e.target.closest('.mj-tile[data-tile-type]:not(.mj-tile-back)');
    if (!tileEl) return;
    if (pinned2DInspect) {
      updateTileInspector(pinned2DInspect.type, pinned2DInspect.hint);
    } else {
      updateTileInspector(null);
    }
  });
  rootEl.addEventListener('click', (e) => {
    const tileEl = e.target.closest('.mj-tile[data-tile-type]:not(.mj-tile-back)');
    if (tileEl) {
      pinned2DInspect = { type: tileEl.dataset.tileType, hint: tileEl.dataset.inspectHint || 'Ubin di Meja' };
      updateTileInspector(pinned2DInspect.type, pinned2DInspect.hint);
    } else if (pinned2DInspect) {
      pinned2DInspect = null;
      updateTileInspector(null);
    }
  });
}
bind2DTileInspect(table2DContainer);
bind2DTileInspect(el.selfMelds);

el.selfHand.addEventListener('pointerover', (e) => {
  const btn = e.target.closest('.mj-tile-interactive[data-tile-type]');
  if (!btn) return;
  const hint = state.sortMode === 'manual'
    ? 'Geser atas = buang • Geser kiri/kanan = urutkan'
    : 'Geser ke atas atau klik 2x untuk buang';
  updateTileInspector(btn.dataset.tileType, hint);
});

el.selfHand.addEventListener('pointerout', (e) => {
  const btn = e.target.closest('.mj-tile-interactive[data-tile-type]');
  if (!btn) return;
  if (pinned2DInspect) {
    updateTileInspector(pinned2DInspect.type, pinned2DInspect.hint);
  } else {
    updateTileInspector(null);
  }
});

el.actionBar.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn || !state.room || !state.room.game) return;

  if (btn.dataset.specSeat !== undefined) {
    state.spectatorPerspective = Number(btn.dataset.specSeat) || 0;
    renderGame(state.room);
    return;
  }

  if (btn.dataset.claim) {
    const claim = btn.dataset.claim;
    const payload = { action: claim };
    if (claim === 'chi') {
      const idx = Number(btn.dataset.chiIdx || 0);
      const chiOpt = state.room.game.myClaimOptions && state.room.game.myClaimOptions.chis[idx];
      if (chiOpt) payload.consume = chiOpt.consume;
    }
    socket.emit('game:claimAction', payload, (res) => {
      if (res && !res.ok) showToast(res.error);
    });
    return;
  }

  if (btn.dataset.turn) {
    const turnAct = btn.dataset.turn;
    if (turnAct === 'resume-seat') {
      socket.emit('room:resumeSeat', {}, (res) => {
        if (res && !res.ok) showToast(res.error);
        else showToast('Kamu kembali memegang kendali kursimu!');
      });
      return;
    }
    if (turnAct === 'move-left' && state.selectedTileId) {
      reorderHandTile(state.selectedTileId, -1);
      return;
    }
    if (turnAct === 'move-right' && state.selectedTileId) {
      reorderHandTile(state.selectedTileId, 1);
      return;
    }
    if (turnAct === 'sort-now') {
      sortManualHandNow();
      return;
    }
    if (turnAct === 'start-riichi') {
      state.riichiSelectMode = true;
      state.selectedTileId = null;
      showToast('Pilih salah satu ubin bercahaya kuning untuk deklarasi Riichi.');
      renderGame(state.room);
      return;
    }
    if (turnAct === 'cancel-riichi') {
      state.riichiSelectMode = false;
      state.selectedTileId = null;
      renderGame(state.room);
      return;
    }
    if (turnAct === 'confirm-discard') {
      if (state.selectedTileId) submitDiscard(state.selectedTileId);
      return;
    }
    if (turnAct === 'tsumo') {
      socket.emit('game:turnAction', { action: 'tsumo' }, (res) => {
        if (res && !res.ok) showToast(res.error);
      });
      return;
    }
    if (turnAct === 'ankan' || turnAct === 'shouminkan') {
      socket.emit('game:turnAction', { action: turnAct, tileType: btn.dataset.tileType }, (res) => {
        if (res && !res.ok) showToast(res.error);
      });
    }
  }
});

el.btnNextRound.addEventListener('click', () => {
  socket.emit('game:nextRound', {}, (res) => {
    if (res && !res.ok) showToast(res.error);
  });
});

el.btnBackLobby.addEventListener('click', () => {
  socket.emit('room:returnLobby', {}, (res) => {
    if (res && !res.ok) showToast(res.error);
  });
});

socket.on('room:list', (rooms) => {
  renderPublicRoomsList(rooms);
});

socket.on('room:emote', (emote) => {
  showSpeechBubble(emote);
  playEmotePop();
  if (state.scene3d && state.is3D) {
    state.scene3d.triggerSeatReaction(emote.seat, emote.color || '#ffd166');
  }
});

socket.on('room:state', (room) => {
  state.room = room;
  if (room.chat.length > state.lastChatCount && !state.chatOpen && room.game) {
    state.unreadChat++;
    el.chatUnreadDot.classList.remove('hidden');
  }
  state.lastChatCount = room.chat.length;

  if (!room.game) {
    renderLobby(room);
  } else {
    renderGame(room);
  }
});

socket.on('disconnect', () => {
  if (state.room) {
    showToast('Koneksi terputus. Mencoba menyambung ulang...');
  }
});

socket.on('connect', () => {
  if (state.room) {
    const saved = loadSession();
    if (saved && saved.roomCode === state.room.roomCode) {
      socket.emit('room:join', { roomCode: saved.roomCode, token: saved.token, playerName: saved.playerName });
    }
  }
});

// Initialize URL invite, saved accessibility prefs & saved session banner
(function init() {
  const unlockOnce = () => unlockAudio();
  window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
  window.addEventListener('keydown', unlockOnce, { once: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) stopTitleBlink();
  });

  try {
    const rawPrefs = localStorage.getItem(PREFS_KEY);
    if (rawPrefs) {
      const prefs = JSON.parse(rawPrefs);
      if (typeof prefs.colorblind === 'boolean') state.colorblind = prefs.colorblind;
      if (typeof prefs.showLabels === 'boolean') state.showLabels = prefs.showLabels;
      if (typeof prefs.turnNotify === 'boolean') state.turnNotify = prefs.turnNotify;
      setSoundConfig({
        sfxEnabled: typeof prefs.sfxEnabled === 'boolean' ? prefs.sfxEnabled : true,
        voiceEnabled: typeof prefs.voiceEnabled === 'boolean' ? prefs.voiceEnabled : true,
        volume: typeof prefs.volume === 'number' ? prefs.volume : 0.78
      });
    }
  } catch (_) {}
  applyAccessibilityPrefs();
  syncAudioUI();
  requestPublicRooms();

  if (socket.transportMode === 'p2p') {
    const sub = document.querySelector('.mj-subtitle');
    if (sub) sub.textContent = `${sub.textContent} • Mode P2P Langsung (Tanpa Server Laptop)`;
    if (el.btnHomeTurn) el.btnHomeTurn.classList.remove('hidden');
    if (el.homeTurnSep) el.homeTurnSep.classList.remove('hidden');
    if (el.lobbyStartHint) {
      el.lobbyStartHint.textContent = 'Mode P2P aktif: perangkat pembuat room menjadi Host meja (biarkan layar tetap menyala selama bermain). Kursi kosong otomatis diisi Bot.';
    }
  }

  const params = new URLSearchParams(window.location.search);
  const urlRoom = (params.get('room') || '').trim().toUpperCase();
  const saved = loadSession();

  if (saved && saved.playerName) {
    el.inputPlayerName.value = saved.playerName;
  }

  if (urlRoom && urlRoom.length >= 4) {
    if (saved && saved.roomCode === urlRoom && saved.token) {
      socket.emit('room:join', { roomCode: saved.roomCode, token: saved.token, playerName: saved.playerName }, (res) => {
        if (!res || !res.ok) {
          switchTab('join');
          el.inputRoomCode.value = urlRoom;
        }
      });
    } else {
      switchTab('join');
      el.inputRoomCode.value = urlRoom;
    }
  } else if (saved && saved.roomCode && saved.token) {
    el.reconnectBanner.classList.remove('hidden');
    el.reconnectDesc.textContent = `Room ${saved.roomCode} sebagai ${saved.playerName}`;
  }
})();
