'use strict';

const {sprites, animations} = window.fightArt;
if(!window.__errs) window.__errs = [];
const audio = window.fightAudio;
const online = window.fightOnline;
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const overlay = document.querySelector('#overlay');
const message = document.querySelector('#message');
const start = document.querySelector('#start');
const soundToggle = document.querySelector('#sound-toggle');
const exitFightBtn = document.getElementById('exit-fight');
const headerEl = document.querySelector('header');
const controlsEl = document.querySelector('.controls');
const controlsHelpEl = document.querySelector('.controls-help');
const standingsEl = document.querySelector('.standings');
const arenaEl = canvas.closest('.arena');
const picker = document.querySelector('.picker');
const locPicker = document.querySelector('.loc-picker');
const locMatchup = document.querySelector('#loc-matchup');
const locGrid = document.querySelector('.loc-grid');
const backBtn = document.querySelector('#back');
const headerTitle = document.getElementById('header-title');
const matchup = document.querySelector('#matchup');
const mkGrid = document.querySelector('.mk-grid');
const stageScreen = document.querySelector('#stage-screen');
const countdownEl = document.getElementById('countdown');
const towerView = document.querySelector('.tower-view');
const towerStack = document.querySelector('.tower-stack');
const vsView = document.querySelector('.vs-view');
const vsLeft = document.querySelector('.vs-left');
const vsRight = document.querySelector('.vs-right');
const vsSub = document.querySelector('.vs-sub');
const standingsBody = document.querySelector('#standings-body');
const standingsStatus = document.querySelector('#standings-status');
const resetStandingsBtn = document.querySelector('#reset-standings');
const introScreen = document.getElementById('intro-screen');
const introStart = document.getElementById('intro-start');
const modeScreen = document.getElementById('mode-screen');
const modeChoices = document.querySelectorAll('.mode-card');
const modeCards = [...modeChoices];
let modeSel = 1;
function selectModeIdx(i) {
  modeSel = (i + modeCards.length) % modeCards.length;
  modeCards.forEach((c, j) => {
    c.classList.toggle('selected', j === modeSel);
    c.setAttribute('aria-pressed', String(j === modeSel));
  });
  (modeCards[modeSel] || modeChoices[0]).focus();
}
const onlineLobby = document.getElementById('online-lobby');
const onlineInvite = document.getElementById('online-invite');
const onlineInviteText = document.getElementById('online-invite-text');
const onlineInviteUrl = document.getElementById('online-invite-url');
const onlineAccept = document.getElementById('online-accept');
const onlineJoinInvite = document.getElementById('online-join-invite');
const onlineRecopyLink = document.getElementById('online-recopy-link');
const onlineDecline = document.getElementById('online-decline');
const onlineCancel = document.getElementById('online-cancel');
const onlineDot = document.getElementById('online-dot');
const onlineStatus = document.getElementById('online-status');
const onlineRetry = document.getElementById('online-retry');
const onlineNick = document.getElementById('online-nick');
const onlineToggle = document.getElementById('online-toggle');
const onlineReady = document.getElementById('online-ready');
const onlineCopyLink = document.getElementById('online-copy-link');
const onlineHint = document.getElementById('online-hint');
const onlineCount = document.getElementById('online-count');
const onlinePlayers = document.getElementById('online-players');
const onlineListWrap = onlineLobby?.querySelector('.online-list-wrap');
const onlineSelectBar = document.getElementById('online-select-bar');
const onlineSelectArena = document.getElementById('online-select-arena');
const onlineSideLeft = document.getElementById('online-side-left');
const onlineSideRight = document.getElementById('online-side-right');
const telegram = window.Telegram?.WebApp;
const STORAGE_KEY = 'kashchenko_standings_v1';
const defaultGround = 603;
const defaultBounds = [150, 1130];
const artScale = .68;
const bodyScale = artScale / .89;
const MAX_FIGHTER_GAP = 1080;
const cam = { x: 0, y: 0, zoom: 1 };
let showHitboxes = new URLSearchParams(location.search).has('hitboxes');
let hitstop = 0;
let outro = null;
let bonusAutoCredits = false;
let lastLeftTap = -99;
let lastRightTap = -99;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const keys = new Set();
const pointers = new Map();
const limbKeys = {KeyA:'lp', KeyS:'rp', KeyZ:'lk', KeyX:'rk'};
const AIR_KICK = 650;
const damage = {200:57, 220:117, 230:91, 240:125, 245:90, 250:53, 260:100, 270:90, [AIR_KICK]:80};
const ROSTER = {
  flint: {
    name:'Патлач', genitive:'Патлача', maxHp:1000, speed:6, blockSpeed:3.7, jump:-14.8,
    thumb:'assets/characters/flint/flint-9000-2.png', rebound:false, cpu:'rushdown', cpuActions:[200,220,250,260],
    hitReactions:{heavy:5002, lowBlock:151, crouchLight:5020, crouchHeavy:5022},
    body:{ halfW:78, standH:405, crouchH:255, push:72 },
  },
  brick: {
    name:'Озон', genitive:'Озона', maxHp:1000, speed:5.8, blockSpeed:3.5, jump:-14.2,
    thumb:'assets/characters/brick/brick-9000-2.png', rebound:true, cpu:'turtle', cpuActions:[200,220,250,260],
    hitReactions:{heavy:5002, lowBlock:151, crouchLight:5020, crouchHeavy:5022},
    damage:{250:90},
    attackStep:{250:{ticks:6, speed:7.4}},
    body:{ halfW:82, standH:438, crouchH:318, push:75 },
  },
  urban: {
    name:'Урбан', genitive:'Урбана', maxHp:1100, speed:5.2, blockSpeed:3.3, jump:-13.5,
    thumb:'assets/characters/urban/urban-9000-2.png', rebound:true, cpu:'trickster', cpuActions:[200,220,230,250,260],
    hitReactions:{heavy:5002, lowBlock:151, crouchLight:5020, crouchHeavy:5022},
    damage:{200:60, 230:105},
    body:{ halfW:134, standH:405, crouchH:256, push:110 },
  },
  maslo: {
    name:'Маслач', genitive:'Маслача', maxHp:1000, speed:6, blockSpeed:3.7, jump:-13.8,
    thumb:'assets/characters/maslo/maslo-9000-2.png', rebound:false, cpu:'brawler', cpuActions:[200,220,250,260],
    hitReactions:{heavy:5002, lowBlock:151, crouchLight:5020, crouchHeavy:5022},
    body:{ halfW:80, standH:440, crouchH:280, push:66 },
  },
};
const CPU_PROFILES = {
  rushdown:  { pace:1,    spacing:145, guard:0,    follow:.66, cadence:0,  retreat:false, jumpIn:true,  weights:{200:4,220:5,230:5,250:3,260:2} },
  brawler:   { pace:1,    spacing:120, guard:-.07, follow:.80, cadence:-2, retreat:false, jumpIn:true,  weights:{200:3,220:5,230:7,250:5,260:3} },
  turtle:    { pace:.72,  spacing:210, guard:.12,  follow:.30, cadence:0,  retreat:true,  jumpIn:false, weights:{200:6,220:3,230:3,250:2,260:2} },
  trickster: { pace:.88,  spacing:190, guard:.04,  follow:.50, cadence:0,  retreat:true,  jumpIn:true,  weights:{200:3,220:3,230:4,250:5,260:4} },
};
function cpuTier(){ return (mode==='tournament' && tournament.active) ? Math.min(2, tournament.stage-1) : 1; }
function cpuCfg(){ return TOURNAMENT.ai[cpuTier()] || TOURNAMENT.ai[1]; }

const LUNGE_ENABLED = false;
const LUNGE_FRAMES = 14;
const LUNGE_STEP = 8;
const PROXY_GUARD_RANGE = 400;
const FACING_DEADZONE = 32;
const BACKWALK_FACTOR = 0.84;
const KO_SLOW_TICKS = 66;
const HITBOX_PAD_FRONT = 10;
const HITBOX_PAD_Y = 10;
const ATTACK_STEP = {
  200: { ticks: 5, speed: 2.2 },
  220: { ticks: 6, speed: 2.8 },
  250: { ticks: 5, speed: 2.4 },
  260: { ticks: 6, speed: 2.8 },
  270: { ticks: 5, speed: 2.2 },
};

// Read startup, active frames and reach from the same data used by hitBox().
function cpuMoveData(name, code) {
  let duration = 0, startup = Infinity, end = 0, reach = 0, depth = -Infinity, height = 0;
  const scaleY = artScale * (ROSTER[name].heightScale ?? 1);
  for (const frame of animations[name][code]) {
    const start = duration;
    duration += Math.max(1, frame.time);
    if (!frame.box) continue;
    startup = Math.min(startup, start);
    end = duration;
    reach = Math.max(reach, (frame.x + frame.box[2]) * artScale + HITBOX_PAD_FRONT);
    depth = Math.max(depth, (frame.y + frame.box[3]) * scaleY + HITBOX_PAD_Y);
    height = Math.max(height, -(frame.y + frame.box[1]) * scaleY + HITBOX_PAD_Y);
  }
  const step = ROSTER[name].attackStep?.[code] ?? ATTACK_STEP[code];
  if (step) reach += step.ticks * step.speed;
  return {code, startup, end, duration, reach, depth, height};
}

const CPU_MOVES = {};
const CPU_MIN_REACH = {};
for (const name of Object.keys(ROSTER)) {
  CPU_MOVES[name] = {};
  for (const code of [200,220,230,250,260]) {
    if (animations[name][code]) CPU_MOVES[name][code] = cpuMoveData(name, code);
  }
  const reaches = ROSTER[name].cpuActions
    .filter(code => code !== 230 && CPU_MOVES[name][code])
    .map(code => CPU_MOVES[name][code].reach);
  CPU_MIN_REACH[name] = Math.min(...reaches);
}

const LOCATIONS = {
  park: {
    name:'Кащенко',
    headerTitle:'Напротив Кащенко',
    sub:'Лесная поляна и зрители',
    thumb:'assets/locations/park/park-0-0.jpg',
    hasChase:true,
    drawAmbient: drawParkCrowd,
    world: { minX: -247, minY: -32, maxX: 1527, maxY: 855 },
    bounds: [-60, 1340],
    layers:[
      {key:'park-0-0', x:-247, y:-32},
      {key:'park-1-0', x:228, y:182},
    ],
    particles:['#bb6f29a8', '#e5af49a8'],
  },
  peno: {
    name:'Пено',
    sub:'Озеро, сосны и рыбак',
    thumb:'assets/locations/peno/peno-0-0.jpg',
    hasChase:false,
    drawAmbient: drawPenoBoat,
    world: { minX: 0, minY: 0, maxX: 1280, maxY: 720 },
    bounds: [85, 1195],
    layers:[
      {key:'peno-0-0', x:0, y:0},
    ],
    particles:['#fff4cc78', '#b8e4fa70'],
  },
  ozon: {
    name:'Хата Озона',
    sub:'Обои, шарики и телек',
    thumb:'assets/locations/ozon/ozon-0-0.jpg',
    ground: 646,
    world: { minX: 0, minY: 0, maxX: 1280, maxY: 720 },
    bounds: [130, 1110],
    hasChase:false,
    drawAmbient: drawOzonRoom,
    layers:[
      {key:'ozon-0-0', x:0, y:0},
    ],
    particles:['#fff6d870', '#dcebff68'],
  },
  arena: {
    name:'Компьютерный клуб',
    sub:'Компьютеры и терпение',
    thumb:'assets/locations/arena/arena-0-0.jpg',
    ground:610,
    world: { minX:0, minY:0, maxX:1280, maxY:720 },
    bounds:[85, 1195],
    hasChase:false,
    drawAmbient: drawArenaGirl,
    layers:[
      {key:'arena-0-0', x:0, y:0},
    ],
    particles:['#dcebff30', '#fff6d830'],
  },
};

const TOURNAMENT = {
  stages: 3,
  locationOrder: ['park', 'peno', 'ozon', 'arena'],
  ai: [
    { react:[11,16], guard:.36, predict:.64, repeats:3, cadence:17, counter:.60, follow:.65 },
    { react:[8,12],  guard:.52, predict:.80, repeats:2, cadence:12, counter:.78, follow:.85 },
    { react:[5,9],   guard:.64, predict:.88, repeats:2, cadence:8,  counter:.90, follow:1 },
  ],
  continueSeconds: 10,
  intermissionSeconds: 3,
  winPoints: 3,
  titlePoints: 2,
  finalMessage: 'Чемпион Кащенко',
};

function shuffle(items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function tournamentLocationsFor(count) {
  const out = [];
  let prev = null;
  const pool = shuffle(TOURNAMENT.locationOrder);
  for (let i = 0; i < count; i++) {
    let pick = pool[i % pool.length];
    if (pick === prev) pick = pool[(i + 1) % pool.length];
    out.push(pick);
    prev = pick;
  }
  return out;
}

function currentGround() {
  return LOCATIONS[selectedLocation]?.ground ?? defaultGround;
}

function currentBounds() {
  const loc = LOCATIONS[selectedLocation];
  if (!loc) return defaultBounds;
  if (loc.bounds) return loc.bounds;
  return [loc.world.minX + 150, loc.world.maxX - 150];
}

function updateCamera(instant = false) {
  const a = fighters[0], b = fighters[1];
  const midX = (a.x + b.x) / 2;
  const dist = Math.abs(a.x - b.x);
  const loc = LOCATIONS[selectedLocation];
  const w = loc.world;

  const maxZoom = selectedLocation === 'park' ? 1.20 : 1.18;
  const zoomT = Math.max(0, Math.min(1, (520 - dist) / (520 - 220)));
  const rawZoom = 1.0 + zoomT * (maxZoom - 1.0);
  const minJumpY = Math.min(a.y, b.y);
  const jumpRelief = Math.min(0.08, Math.max(0, -minJumpY / 160) * 0.08);
  const targetZoom = arenaSign() ? 1 : Math.max(1.0, rawZoom - jumpRelief);
  cam.zoom += (targetZoom - cam.zoom) * (instant ? 1 : 0.09);

  const viewW = 1280 / cam.zoom;
  const viewH = 720 / cam.zoom;

  const g = currentGround();
  const zFrac = Math.max(0, Math.min(1, (cam.zoom - 1.0) / 0.18));
  const desiredScreenGround = g + zFrac * (selectedLocation === 'ozon' ? 28 : 56);
  const baseY = g - desiredScreenGround / cam.zoom;
  const targetX = Math.max(w.minX, Math.min(w.maxX - viewW, midX - viewW / 2));
  const targetY = Math.max(w.minY, Math.min(w.maxY - viewH, baseY + minJumpY * 0.22));

  cam.x += (targetX - cam.x) * (instant ? 1 : 0.17);
  cam.y += (targetY - cam.y) * (instant ? 1 : 0.17);

  cam.x = Math.max(w.minX, Math.min(w.maxX - viewW, cam.x));
  cam.y = Math.max(w.minY, Math.min(w.maxY - viewH, cam.y));
}
const selected = ['urban', 'brick'];
let selectedLocation = 'park';
let overlayStep = 'fighter';
let mode = 'versus';
const tournamentSession = { active:false, stage:0, hero:null, opponents:[], locations:[], beaten:[], score:0, continueLeft:0, intermissionTimer:0, aiTier:0 };
const tournament = tournamentSession;
let standings = loadStandings();
let resetTimer = 0;
let stageTimer = 0;
let stageCueTimer = 0;
let towerTimers = [];
let countdownStep = -1;
let countdownBase = 0;
let stageAdvance = null;
let fighters, ticks, chase, cooldown, sparks, running, ko;
function readInitialInviteCode() {
  const url = new URL(location.href);
  const codes = url.searchParams.getAll('invite');
  if (codes.length) {
    url.searchParams.delete('invite');
    try { history.replaceState(history.state, '', url.href); } catch {}
    return codes.length === 1 ? online?.normalizeInviteCode(codes[0]) : '';
  }
  const param = telegram?.initDataUnsafe?.start_param;
  return typeof param === 'string' && /^invite_/i.test(param)
    ? online?.normalizeInviteCode(param.slice(7)) : '';
}

function buildInviteUrl(code) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('invite', code);
  return url.toString();
}

async function copyText(text, isCurrent) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  if (!isCurrent()) return false;
  const previous = document.activeElement;
  const ta = document.createElement('textarea');
  try {
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    ta.remove();
    previous?.focus({ preventScroll: true });
  }
}

async function copyInviteLink(code) {
  const isCurrent = () => onlineState.phase === 'invite_wait' && onlineState.inviteCode === code;
  if (!code || !isCurrent()) return;
  const copied = await copyText(buildInviteUrl(code), isCurrent);
  if (!isCurrent()) return;
  onlineHint.textContent = copied
    ? 'Ссылка скопирована — отправь её сопернику'
    : 'Скопируй ссылку вручную из поля выше';
  if (!copied) onlineInviteUrl.focus();
}

let onlineState = online?.getState() || {
  status:'idle', phase:'lobby', match:null, inviteCode:'', notice:'', error:'', nick:'', tag:'', looking:false, relayCount:null, peerCount:0, searchingPeers:[],
};
let remoteInput = { h:0, u:false, d:false, blk:false };
let remotePending = null;
let guestLastInputSig = '';
let guestInputKeepalive = 0;
let netFrame = 0;
let netEvents = [];
const INPUT_EXPIRY_MS = 400;
const MATCH_TIMEOUT_MS = 8000;
const MATCH_WARNING_MS = 1500;
const SNAPSHOT_INTERVAL = 2;
let lastPeerInputAt = 0;
let lastSnapshotAt = 0;
let hiddenSince = null;
let guestBlend = null;

function isOnlineSelect() {
  return mode === 'online' && onlineState.phase === 'select' && Boolean(onlineState.match);
}

function isOnlineMatch() {
  return mode === 'online' && onlineState.phase === 'fighting' && Boolean(onlineState.match);
}

function isOnlineHost() {
  return isOnlineMatch() && onlineState.match.role === 'host';
}

function isOnlineGuest() {
  return isOnlineMatch() && onlineState.match.role === 'guest';
}

function onlineSideNick(side) {
  const m = onlineState.match;
  if (!m) return side === 0 ? 'Игрок 1' : 'Игрок 2';
  const selfSide = m.role === 'host' ? 0 : 1;
  return side === selfSide ? (onlineState.nick || 'Ты') : (m.nick || 'Соперник');
}
const crowd = [
  // Centers and upper-body bounds in the original park background.
  {x:368, top:266, bottom:408, radius:47},
  {x:461, top:352, bottom:437, radius:37},
  {x:587, top:270, bottom:415, radius:50},
  {x:674, top:270, bottom:414, radius:35},
  {x:761, top:273, bottom:415, radius:41},
  {x:1029, top:270, bottom:407, radius:47},
  {x:1115, top:293, bottom:418, radius:30},
  {x:1195, top:274, bottom:419, radius:35},
  {x:1285, top:272, bottom:415, radius:43},
  {x:1458, top:370, bottom:464, radius:50},
];
let parkFlashes = [];
let parkYellowReact = { start: -10, end: -10 };
let parkJersey3React = { start: -10, end: -10 };
const PARK_CAMERAS = [
  // Rear lens coordinates in park world space (park-0-0 drawn at -247, -32).
  { x: 127, y: 268, period: 4.9, phase: 0.8 },
  { x: 781, y: 279, period: 6.1, phase: 2.3 },
  { x: 1191, y: 373, period: 7.3, phase: 4.1 },
];
const PARK_LEAF_COLORS = ['#c66c28', '#d99d3b', '#8d4720'];
function triggerParkFlashes(burst = 1) {
  if (selectedLocation !== 'park' || reducedMotion.matches) return;
  const nowSec = performance.now() / 1000;
  // Stagger spectators independently so they never snap into action together.
  if (burst >= 3) {
    parkYellowReact = { start: nowSec + 0.04, end: nowSec + 2.2 };
    parkJersey3React = { start: nowSec + 0.34, end: nowSec + 2.9 };
  } else {
    if (Math.random() < 0.8) {
      parkYellowReact = { start: nowSec + 0.02, end: nowSec + 0.82 };
    }
    if (Math.random() < 0.72) {
      const delay = 0.24 + Math.random() * 0.22;
      parkJersey3React = { start: nowSec + delay, end: nowSec + delay + 1.05 };
    }
  }
  if (burst >= 3) {
    PARK_CAMERAS.forEach((_, idx) => parkFlashes.push({ cam: idx, start: nowSec + idx * 0.14 }));
  } else {
    const startIdx = Math.floor(Math.random() * PARK_CAMERAS.length);
    for (let i = 0; i < burst; i++) {
      parkFlashes.push({ cam: (startIdx + i) % PARK_CAMERAS.length, start: nowSec + i * 0.12 });
    }
  }
  if (parkFlashes.length > 10) parkFlashes.splice(0, parkFlashes.length - 10);
}
const crowdCanvas = document.createElement('canvas');
crowdCanvas.width = 1280;
crowdCanvas.height = 210;
const crowdContext = crowdCanvas.getContext('2d');
let crowdFrame = -1;
const boatMask = new Path2D();
boatMask.rect(0,0,1280,720);
boatMask.moveTo(992,250);
boatMask.lineTo(1018,250);
boatMask.lineTo(1040,427);
boatMask.lineTo(1008,427);
boatMask.lineTo(998,330);
boatMask.closePath();

function emptyStandings() {
  const out = {};
  for (const id of Object.keys(ROSTER)) {
    out[id] = { fights:0, wins:0, losses:0, draws:0, titles:0, points:0 };
  }
  return out;
}

function loadStandings() {
  const base = emptyStandings();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    for (const id of Object.keys(base)) {
      const row = parsed?.[id];
      if (!row || typeof row !== 'object') continue;
      for (const k of Object.keys(base[id])) {
        const val = Number(row[k]);
        if (Number.isFinite(val) && val >= 0) base[id][k] = Math.floor(val);
      }
    }
  } catch {}
  return base;
}

function saveStandings() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(standings)); } catch {}
}

function getOpponents(heroId) {
  return Object.keys(ROSTER).filter(id => id !== heroId);
}

function syncAccessibilityLocks() {
  const introOpen = !introScreen.hidden;
  const modeOpen = !introOpen && !modeScreen.hidden;
  const pageBlocked = introOpen || modeOpen;
  if (modeScreen) modeScreen.inert = introOpen;
  if (modeChoices.length) modeChoices.forEach((c, i) => {
    const on = i === modeSel;
    c.setAttribute('aria-pressed', String(on));
    c.classList.toggle('selected', on);
  });
  for (const el of [headerEl, arenaEl, controlsEl, controlsHelpEl, standingsEl]) {
    if (el) el.inert = pageBlocked;
  }
  if (!pageBlocked && controlsEl) {
    controlsEl.inert = !running;
    controlsEl.classList.toggle('is-inactive', !running);
  }
}

function syncModeUi() {
  const isTour = mode === 'tournament';
  const isOnline = mode === 'online';
  const isSelect = isOnlineSelect();
  const isOnlineResult = isOnline && overlayStep === 'rematch';
  const isLoc = overlayStep === 'location';
  overlay.classList.toggle('tournament-picker', isTour && !tournament.active && overlayStep === 'fighter');
  if (!start.disabled) {
    picker.hidden = (isOnline && !isSelect) || isLoc || (isTour && (tournament.active || overlayStep === 'victory' || overlayStep === 'intermission' || overlayStep === 'continue'));
    locPicker.hidden = isOnline || isTour || !isLoc;
  }
  if (onlineLobby) onlineLobby.hidden = !isOnline || isSelect || isOnlineResult;
  if (onlineSelectBar) onlineSelectBar.hidden = !isSelect;
  start.hidden = isOnline && !isSelect && !isOnlineResult;
  backBtn.hidden = overlayStep === 'victory' || isOnlineResult;
  const backSpan = backBtn.querySelector('span');
  if (backSpan) {
    backSpan.textContent = isSelect ? 'Отмена'
      : isOnline && onlineState.phase !== 'lobby' ? 'Назад'
      : (!isTour && (isOnline || overlayStep === 'fighter' || overlayStep === 'rematch')) ? 'Режимы'
      : 'Назад';
  }
  if (isSelect) {
    start.textContent = onlineState.match.selfReady ? 'ОТМЕНИТЬ ГОТОВНОСТЬ' : 'ГОТОВО';
  } else if (isOnlineResult) {
    start.textContent = 'В КОМНАТУ';
  } else if (isTour) {
    const opps = tournament.active ? tournament.opponents : getOpponents(selected[0]);
    const r = tournament.active ? tournament.stage - 1 : 0;
    selected[1] = opps[r] || selected[1];
    if (!running) {
      const fs = tournament.active ? `Этап ${r + 1}/${opps.length}` : 'Начать турнир';
      start.textContent = overlayStep === 'intermission' ? 'Дальше'
        : overlayStep === 'continue' ? 'Продолжить (этап заново)'
        : overlayStep === 'victory' ? 'Главное меню'
        : fs;
    }
  } else if (!running) {
    start.textContent = overlayStep === 'rematch' ? 'РЕВАНШ' : isLoc ? 'НАЧАТЬ БОЙ' : 'НАЧАТЬ';
  }
  for (const card of locGrid.querySelectorAll('.loc-card')) {
    card.setAttribute('aria-pressed', String(card.dataset.location === selectedLocation));
  }
  for (const card of mkGrid.querySelectorAll('.mk-card')) {
    const id = card.dataset.fighter;
    const isP1 = isSelect ? onlineState.match.selfFighter === id : selected[0] === id;
    const isOpp = !isSelect && mode !== 'tournament' && selected[1] === id;
    card.classList.toggle('is-p1', isP1);
    card.classList.toggle('is-cpu', isOpp);
    card.setAttribute('aria-pressed', String(isP1));
    const tags = card.querySelector('.mk-tags');
    tags.textContent = '';
    if (isP1) {
      const t = document.createElement('span');
      t.className = 'mk-tag mk-tag-p1';
      t.textContent = isSelect ? 'ТЫ' : 'ИГРОК';
      tags.append(t);
    }
    if (isOpp) {
      const tc = document.createElement('span');
      tc.className = 'mk-tag mk-tag-cpu';
      tc.textContent = 'КОМПЬЮТЕР';
      tags.append(tc);
    }
  }
  if (isSelect && onlineSelectBar) {
    const m = onlineState.match;
    const arenaName = Object.hasOwn(LOCATIONS, m.arena) ? LOCATIONS[m.arena].name : '—';
    onlineSelectArena.textContent = `Арена: ${arenaName} (случайно)`;
    const leftIsSelf = m.role === 'host';
    const leftReady = leftIsSelf ? m.selfReady : m.peerReady;
    const rightReady = leftIsSelf ? m.peerReady : m.selfReady;
    const fillSide = (el, nickText, fighterText, isReady) => {
      el.classList.toggle('is-ready', isReady);
      el.querySelector('.online-side-nick').textContent = nickText;
      el.querySelector('.online-side-fighter').textContent = fighterText;
      el.querySelector('.online-side-state').textContent = isReady ? 'Готов ✓' : 'Выбирает…';
    };
    const selfName = Object.hasOwn(ROSTER, m.selfFighter) ? ROSTER[m.selfFighter].name : '—';
    fillSide(onlineSideLeft, onlineSideNick(0), leftIsSelf ? selfName : '???', leftReady);
    fillSide(onlineSideRight, onlineSideNick(1), leftIsSelf ? '???' : selfName, rightReady);
  }
}

function syncMatchupText(preserveMessage = false) {
  const [a, b] = selected.map(id => ROSTER[id]);
  const loc = LOCATIONS[selectedLocation];
  const onMap = !stageScreen.hidden || running || Boolean(ko) || Boolean(outro);
  syncAccessibilityLocks();
  headerEl?.classList.toggle('on-map', onMap);
  arenaEl.classList.toggle('has-modal', !overlay.hidden || !stageScreen.hidden);
  const inArena = onMap && introScreen.hidden && modeScreen.hidden && overlay.hidden;
  audio.setAmbient(inArena && towerView.hidden && vsView.hidden);
  if (exitFightBtn) exitFightBtn.hidden = !inArena;
  arenaEl.setAttribute('aria-label', onMap ? loc.name : 'Арена');
  if (headerTitle) {
    headerTitle.textContent = onMap ? (loc.headerTitle || loc.name) : '';
    headerTitle.hidden = !onMap;
  }
  if (window.fightArkhangel?.isActive()) {
    if (headerTitle) { headerTitle.textContent = 'ФИНАЛ · ПАТЛАЧ'; headerTitle.hidden = false; }
    matchup.textContent = 'ТИТРЫ';
    return;
  }
  if (window.fightBonus?.isActive()) {
    if (headerTitle) { headerTitle.textContent = 'БОНУС · РАЗБЕЙ CROWN'; headerTitle.hidden = false; }
    matchup.textContent = 'БОНУС · 15 СЕК';
    return;
  }
  if (mode === 'online') {
    matchup.textContent = onlineState.match
      ? `Онлайн · ${onlineSideNick(0)} · ${onlineSideNick(1)}`
      : 'Онлайн · Комната';
  } else if (mode === 'tournament') {
    matchup.textContent = onMap
      ? `Турнир · ${a.name} · ${b.name}`
      : `Турнир · ${a.name}`;
  } else {
    matchup.textContent = onMap && mode === 'training'
      ? `Тренировка · ${a.name} · ${b.name}`
      : `${a.name} · ${b.name}`;
  }
  locMatchup.textContent = mode === 'tournament'
    ? `Турнир: ${a.name} против всех`
    : `${a.name} против ${b.genitive}`;
  if (!preserveMessage) {
    if (mode === 'online') {
      message.textContent = isOnlineSelect() ? 'ВЫБЕРИ БОЙЦА' : 'ОНЛАЙН-КОМНАТА';
    } else if (overlayStep === 'location') {
      message.textContent = 'ВЫБЕРИ АРЕНУ';
    } else if (!running && !tournament.active) {
      message.textContent = mode === 'tournament'
        ? `Турнир: ${a.name} против всех`
        : `${a.name} против ${b.genitive}`;
    }
  }
}

function renderStandings(statusText) {
  const rows = Object.keys(ROSTER)
    .map(id => ({ id, spec: ROSTER[id], stat: standings[id] }))
    .sort((a, b) =>
      b.stat.points - a.stat.points ||
      b.stat.titles - a.stat.titles ||
      b.stat.wins - a.stat.wins
    );
  const totalFights = rows.reduce((sum, r) => sum + r.stat.fights, 0);
  standingsBody.textContent = '';
  rows.forEach((row, idx) => {
    const tr = document.createElement('tr');
    if (row.id === selected[0]) tr.className = 'is-active';

    const rankTd = document.createElement('td');
    if (idx === 0 && row.stat.points > 0) rankTd.className = 'rank-top';
    rankTd.textContent = String(idx + 1);

    const nameTh = document.createElement('th');
    nameTh.scope = 'row';
    const wrap = document.createElement('div');
    wrap.className = 'fighter-cell';
    const img = document.createElement('img');
    img.src = row.spec.thumb;
    img.alt = '';
    img.width = 28;
    img.height = 28;
    const span = document.createElement('span');
    span.textContent = row.spec.name;
    wrap.append(img, span);
    nameTh.append(wrap);

    const nums = [row.stat.fights, row.stat.wins, row.stat.losses, row.stat.titles, row.stat.points];
    tr.append(rankTd, nameTh, ...nums.map(n => {
      const td = document.createElement('td');
      td.textContent = String(n);
      return td;
    }));
    standingsBody.append(tr);
  });
  standingsStatus.textContent = statusText || (totalFights === 0
    ? 'Пока 0 боёв: сыграй бой или турнир (победа +3, ничья +1, титул +2)'
    : 'Победа +3 · Ничья +1 · Титул турнира +2');
}

function recordMatchResult(leftId, rightId, leftHp, rightHp, tournamentWinnerId) {
  if (mode === 'training' || mode === 'online') return;
  const mirror = leftId === rightId;
  if (leftHp === rightHp) {
    standings[leftId].fights++;
    standings[leftId].draws++;
    standings[leftId].points += 1;
    if (!mirror) {
      standings[rightId].fights++;
      standings[rightId].draws++;
      standings[rightId].points += 1;
    }
  } else {
    const leftWon = leftHp > rightHp;
    const winId = leftWon ? leftId : rightId;
    const loseId = leftWon ? rightId : leftId;
    if (mirror) {
      standings[leftId].fights++;
      if (leftWon) { standings[leftId].wins++; standings[leftId].points += 3; }
      else standings[leftId].losses++;
    } else {
      standings[winId].fights++;
      standings[winId].wins++;
      standings[winId].points += 3;
      standings[loseId].fights++;
      standings[loseId].losses++;
    }
  }
  if (tournamentWinnerId) {
    standings[tournamentWinnerId].titles++;
    standings[tournamentWinnerId].points += TOURNAMENT.titlePoints;
  }
  saveStandings();
  renderStandings();
}

function held(code) {
  return keys.has(code) || [...pointers.values()].includes(code);
}

function fighter(name, x, facing) {
  const spec = ROSTER[name];
  return {name, x, facing, hp:spec.maxHp, maxHp:spec.maxHp, y:0, vy:0, action:0, time:0,
    attack:0, connected:false, stun:0, knock:0, block:false, crouch:false, dash:null, knockdown:null, rebound:0, series:0, lastHit:-200,
    airKickAt:null, landingLag:0,
    energy:0, cpu:false,
    prevX:x, walkPhase:0, walkBlend:0, walkDir:1, dashTrail:[]};
}

function reset() {
  fighters = [fighter(selected[0],410,1), fighter(selected[1],870,-1)];
  fighters[1].cpu = mode !== 'online';
  fighters[1].ai = {last:0, repeats:0, seenAt:-100, nextAct:0, follow:false, blocked:false, hit:false, counter:false};
  remoteInput = { h:0, u:false, d:false, blk:false };
  remotePending = null;
  guestLastInputSig = '';
  guestInputKeepalive = 0;
  netFrame = 0;
  netEvents = [];
  lastPeerInputAt = lastSnapshotAt = Date.now();
  guestBlend = null;
  ticks = 0;
  chase = -1;
  cooldown = 0;
  sparks = [];
  parkFlashes = [];
  parkYellowReact = { start: -10, end: -10 };
  parkJersey3React = { start: -10, end: -10 };
  ko = null;
  outro = null;
  hitstop = 0;
  lastLeftTap = -99;
  lastRightTap = -99;
  cam.x = 0; cam.y = 0; cam.zoom = 1;
  updateCamera(true);
}

function move(f, action) {
  if (f.action === action) return;
  f.previousAction = f.action;
  f.action = action;
  f.time = 0;
}

function framesFor(name, action) {
  return animations[name][action] || animations[name][0];
}

function frameAt(frames, time, loop) {
  if (loop && frames.every(frame => frame.time > 0)) {
    time %= frames.reduce((sum, frame) => sum + frame.time, 0);
  }
  for (const frame of frames) {
    if (frame.time < 0 || time < frame.time) return frame;
    time -= frame.time;
  }
  return frames.at(-1);
}

function localInputState() {
  return {
    h: Number(held('ArrowRight')) - Number(held('ArrowLeft')),
    u: held('ArrowUp'),
    d: held('ArrowDown'),
    blk: held('Space'),
  };
}

function resolveAttackFromState(f, limb, inp) {
  if (f.name === 'flint' && inp.d && !f.y) {
    if (limb === 'rp') return 240;
    if (limb === 'rk') return 245;
    return null;
  }
  const forward = (inp.h || 0) === f.facing;
  if (limb === 'lp') return LUNGE_ENABLED && forward ? 230 : 200;
  if (limb === 'rp') return ((f.name === 'brick' || f.name === 'urban' || f.name === 'maslo') && inp.d && !f.y) ? 240 : 220;
  if (limb === 'lk') return 250;
  if (limb === 'rk') {
    const jumping = f.y < 0 || f.vy < 0 || (inp.u && !inp.d);
    if ((f.name === 'flint' || f.name === 'brick' || f.name === 'urban' || f.name === 'maslo') && jumping) return AIR_KICK;
    if (f.name === 'brick' && inp.d && !f.y) return 245;
    return inp.d ? 250 : 260;
  }
  return 200;
}

function consumeAttack(f, queued, input) {
  if (!queued || queued.until < ticks) return null;
  const action = resolveAttackFromState(f, queued.limb, input);
  attack(f, action);
  // A missed air kick must not turn into a ground kick on landing.
  return action === null || f.attack === action || action === AIR_KICK ? null : queued;
}

function attack(f, action) {
  if (!action) return;
  const resolved = animations[f.name][action] ? action : 220;
  const cancelToDash = LUNGE_ENABLED && resolved === 230 && (f.attack === 200 || f.attack === 250) && f.connected;
  if (f.stun || f.landingLag || (f.attack && !cancelToDash)) return;
  if (resolved === AIR_KICK) {
    if (f.dash || f.airKickAt !== null) return;
    // Both keys may arrive before the first simulation step on touch or keyboard.
    if (!f.y && !f.vy) {
      const inp = (mode === 'online' && f === fighters[1]) ? remoteInput : localInputState();
      if (!inp.u || inp.d) return;
      f.vy = ROSTER[f.name].jump;
    }
    f.airKickAt = f.action === 50 ? f.time : 0;
  } else if (f.y) return;
  if (f.dash && (f.dash.back || f.dash.ticks > 5)) return;
  if (f.cpu && resolved === 230 && f.energy < 60) { attack(f, 220); return; }
  if (f.cpu && resolved === 230) f.energy -= 60;
  f.dash = null;
  f.attack = resolved;
  f.connected = false;
  if (f.cpu && f.ai) f.ai.hit = false;
  f.block = false;
  f.crouch = false;
  move(f, resolved);
  const heavy = resolved === 220 || resolved === 230 || resolved === 240 || resolved === 245 || resolved === 260 || resolved === 270 || (ROSTER[f.name].damage?.[resolved] ?? 0) >= 90;
  audio.playSwing(heavy, f.name);
  if (isOnlineHost()) netEvents.push({ e:'swing', heavy, fighter: f.name });
}

function inputFromState(f, inp, enemy) {
  const spec = ROSTER[f.name];
  const horizontal = inp.h || 0;
  const backing = horizontal === -f.facing;
  const threat = Boolean(enemy && enemy.attack && Math.abs(enemy.x - f.x) <= PROXY_GUARD_RANGE);
  f.block = Boolean(inp.blk) || (backing && threat);
  f.crouch = Boolean(inp.d) && !f.y;
  if (inp.u && !f.y && !f.crouch) f.vy = spec.jump;
  if (!f.crouch) {
    const moveSpeed = f.block ? spec.blockSpeed : backing ? spec.speed * BACKWALK_FACTOR : spec.speed;
    f.x += horizontal * moveSpeed;
  }
  return f.y ? 50 : f.block && (inp.blk || f.crouch) ? (f.crouch ? 131 : 121) :
    f.crouch ? 11 : horizontal ? (backing ? 21 : 20) : 0;
}

function inputPlayer(f, enemy) {
  return inputFromState(f, localInputState(), enemy);
}

// Observe even during stun and recovery. Predict from previous attacks only,
// so changing moves can catch the bot guarding against the wrong attack.
function observeCpu(f, enemy) {
  if (!enemy.attack || enemy.time !== 1) return;
  const ai = f.ai;
  const cfg = cpuCfg();
  const profile = CPU_PROFILES[ROSTER[f.name].cpu];
  if (ticks - ai.seenAt > 75) ai.repeats = 0;
  const predict = ai.repeats >= cfg.repeats;
  ai.expected = predict ? ai.last : enemy.attack;
  const [min, max] = cfg.react;
  ai.reactAt = ticks + (predict ? 2 : min + Math.floor(Math.random() * (max - min + 1)));
  ai.guard = Math.random() < (predict ? cfg.predict : Math.max(0, cfg.guard + profile.guard));
  ai.counter = Math.random() < cfg.counter;
  ai.blocked = false;
  ai.repeats = ai.last === enemy.attack ? ai.repeats + 1 : 1;
  ai.last = enemy.attack;
  ai.seenAt = ticks;
}

function cpuGuard(f, low) {
  f.block = true;
  f.crouch = low;
  return low ? 131 : 121;
}

function cpuPickAttack(f, enemy, distance, profile, counter, expected) {
  const spec = ROSTER[f.name];
  const body = bodyMetrics(enemy);
  const top = enemy.y - (enemy.crouch ? body.crouchH : body.standH);
  const foeMove = enemy.connected ? CPU_MOVES[enemy.name][enemy.attack] : expected;
  const recovery = counter && foeMove ? Math.max(0, foeMove.duration - enemy.time) : 0;
  const candidates = [];
  let total = 0;
  for (const move of Object.values(CPU_MOVES[f.name])) {
    const {code, reach, depth, startup} = move;
    if (code === 230 ? (!LUNGE_ENABLED || f.energy < 60) : !spec.cpuActions.includes(code)) continue;
    // CPU launches attacks inside advance(), so time=0 skips the lunge step (13 steps max).
    const travel = code === 230 ? LUNGE_STEP * Math.min(LUNGE_FRAMES - 1, move.end - 2) : 0;
    const gap = distance - reach - body.halfW;
    if (gap > travel || depth < top || move.height < -enemy.y) continue;
    let weight = profile.weights[code];
    if (enemy.block && !enemy.crouch && code === 250) weight *= 6;
    if (code === f.ai.previous) weight *= .55;
    const hitDamage = spec.damage?.[code] ?? damage[code];
    const dealt = enemy.block && (code !== 250 || enemy.crouch) ? 4 : hitDamage;
    if (dealt >= enemy.hp) weight *= 3;
    if (counter) {
      // Prefer hits inside the recovery window, then faster interrupts.
      const impact = code === 230 ? Math.max(startup, Math.ceil(gap / LUNGE_STEP) + 1) : startup;
      weight *= impact <= recovery ? 10 : (5 / impact) ** 3;
    }
    total += weight;
    candidates.push({code, total});
  }
  const roll = Math.random() * total;
  return candidates.find(item => roll < item.total)?.code;
}

function inputCpu(f, enemy) {
  f.block = false;
  f.crouch = false;
  if (mode === 'training') return 0;
  const spec = ROSTER[f.name];
  const profile = CPU_PROFILES[spec.cpu];
  const cfg = cpuCfg();
  const ai = f.ai;
  const cadence = Math.max(2, cfg.cadence + profile.cadence);
  const distance = Math.abs(f.x - enemy.x);
  if (f.y) {
    if (distance > profile.spacing) f.x += f.facing * spec.speed;
    return 50;
  }
  const expected = CPU_MOVES[enemy.name][ai.expected];
  const aware = Boolean(enemy.attack && expected && ticks >= ai.reactAt);
  const passed = aware && (enemy.connected ? ai.blocked : enemy.time >= expected.end);
  const counter = passed && ai.counter;
  if (aware && !enemy.connected && enemy.time < expected.end && ai.guard) {
    const travel = ai.expected === 230 ? Math.max(0, LUNGE_FRAMES - enemy.time) * LUNGE_STEP : 0;
    const body = bodyMetrics(f);
    if (distance <= expected.reach + body.halfW + travel + spec.speed) {
      // Duck under high punches without blocking; only 250 requires a low guard.
      if (ai.expected !== 250 && expected.depth < -body.crouchH) {
        f.crouch = true;
        return 11;
      }
      return cpuGuard(f, ai.expected === 250);
    }
  }

  if (ticks >= ai.nextAct) ai.follow = false;
  const follow = ai.follow && f.connected && ai.hit;
  // Occasionally step inside the shortest move's range to open up all attacks.
  const closeRange = CPU_MIN_REACH[f.name] + bodyMetrics(enemy).halfW;
  const closing = ai.closeIn && distance > closeRange && f.energy < 60;
  if (counter || follow || (!closing && ticks >= ai.nextAct)) {
    const code = cpuPickAttack(f, enemy, distance, profile, counter, expected);
    if (code) {
      attack(f, code);
      ai.previous = code;
      ai.closeIn = Math.random() < profile.follow;
      ai.follow = !follow && Math.random() < profile.follow * cfg.follow;
      ai.nextAct = ticks + CPU_MOVES[f.name][code].duration + cadence;
      return code;
    }
  }

  // Jump in from outside low-kick range, never as an instant escape on contact.
  if (counter && ai.expected === 250 && ai.repeats >= cfg.repeats &&
      distance > expected.reach + bodyMetrics(f).halfW && distance < 340 && profile.jumpIn) {
    f.vy = spec.jump;
    return 50;
  }

  // Close the gap during a whiff, a follow-up chase, or when ready to act.
  if (counter || follow || distance > profile.spacing || ticks >= ai.nextAct) {
    f.x += f.facing * spec.speed * (counter || follow ? 1 : profile.pace);
    return 20;
  }
  if (distance < profile.spacing - 25 && profile.retreat && !(aware && !passed && !ai.guard)) {
    f.x -= f.facing * spec.blockSpeed;
    f.block = true;
    return 21;
  }
  return 0;
}

function advanceKnockdown(f) {
  const kd = f.knockdown;
  if (kd.phase === 'air') {
    const [minX, maxX] = currentBounds();
    f.x += kd.vx;
    if (f.x <= minX || f.x >= maxX) {
      f.x = Math.max(minX, Math.min(maxX, f.x));
      kd.vx = 0;
    }
    kd.vx *= .985;
    f.y += f.vy;
    f.vy += .56;
    if (f.y >= 0) {
      f.y = 0;
      if (!kd.bounced && f.vy > 3) {
        kd.bounced = true;
        f.vy = -2.2;
        kd.vx *= .4;
        move(f, 5150);
        audio.playBodyBounce(f.name);
      } else {
        f.vy = 0;
        kd.vx = 0;
        kd.phase = 'lie';
        kd.timer = 18;
        move(f, 5150);
      }
    }
    f.time++;
    return;
  }
  if (kd.phase === 'lie') {
    kd.timer--;
    f.time++;
    if (kd.timer <= 0) {
      kd.phase = 'getup';
      kd.timer = framesFor(f.name, 5120).reduce((s, fr) => s + Math.max(1, fr.time), 0);
      move(f, 5120);
    }
    return;
  }
  kd.timer--;
  f.time++;
  if (kd.timer <= 0) {
    f.knockdown = null;
    move(f, 0);
  }
}

function advance(f, enemy, cpu) {
  f.rebound = Math.max(0, f.rebound-1);
  if (f.dashTrail?.length) {
    for (const tr of f.dashTrail) tr.life--;
    while (f.dashTrail.length && f.dashTrail[0].life <= 0) f.dashTrail.shift();
  }
  if (f.knockdown) {
    advanceKnockdown(f);
    return;
  }
  const dxFacing = enemy.x - f.x;
  if (!f.attack && !f.dash && Math.abs(dxFacing) > FACING_DEADZONE) f.facing = dxFacing > 0 ? 1 : -1;
  if (f.y || f.vy) {
    const wasAir = f.y < 0; const prevVy = f.vy;
    f.y = Math.min(0, f.y + f.vy);
    if (wasAir && f.y === 0) audio.playLanding(f.name, Math.min(1.25, Math.max(0.45, Math.abs(prevVy) / 14)));
    f.vy = f.y ? f.vy + .62 : 0;
    if (!f.y && f.airKickAt !== null) {
      f.airKickAt = null;
      if (f.attack === AIR_KICK) f.attack = 0;
      if (!f.connected && !f.stun) f.landingLag = 7;
    }
  }
  if (!f.stun && Math.abs(f.knock) > 0.2) {
    f.x += f.knock;
    f.knock *= .78;
    if (Math.abs(f.knock) <= 0.2) f.knock = 0;
  }
  if (f.stun) {
    f.dash = null;
    f.stun--;
    f.x += f.knock;
    f.knock *= .86;
    if (!f.stun) f.knock = 0;
  } else if (f.landingLag) {
    f.landingLag--;
    f.block = f.crouch = false;
    move(f,44);
  } else if (f.attack) {
    if (LUNGE_ENABLED && cpu && mode !== 'training' && cpuTier() > 0 && f.connected && f.ai.hit && f.ai.follow &&
        (f.attack === 200 || f.attack === 250) && f.energy >= 60) {
      const lunge = CPU_MOVES[f.name][230];
      const maxRange = lunge.reach + bodyMetrics(enemy).halfW + LUNGE_STEP * Math.min(LUNGE_FRAMES, lunge.end - 1);
      if (Math.abs(f.x - enemy.x) + 55 <= maxRange && lunge.height >= -enemy.y) {
        const profile = CPU_PROFILES[ROSTER[f.name].cpu];
        f.ai.follow = false;
        attack(f, 230);
        f.ai.previous = 230;
        f.ai.nextAct = ticks + lunge.duration + Math.max(2, cpuCfg().cadence + profile.cadence);
      }
    }
    const duration = framesFor(f.name,f.attack).reduce((sum,frame)=>sum+Math.max(1,frame.time),0);
    const step = ROSTER[f.name].attackStep?.[f.attack] ?? ATTACK_STEP[f.attack];
    if (step && f.time < step.ticks) f.x += f.facing * step.speed;
    if (f.attack === 230 && f.time < LUNGE_FRAMES) f.x += f.facing * LUNGE_STEP;
    if (f.attack === 240 && f.time >= 6 && f.time < 13) f.x += f.facing * 3.5;
    if (f.attack === AIR_KICK) {
      const direction = (mode === 'online' && f === fighters[1])
        ? (remoteInput.h || 0)
        : (Number(held('ArrowRight')) - Number(held('ArrowLeft')));
      const spec = ROSTER[f.name];
      f.x += direction * (direction === -f.facing ? spec.blockSpeed : spec.speed);
    }
    if (f.time >= duration) {
      const jumpTime = f.attack === AIR_KICK ? f.airKickAt + f.time : null;
      f.attack = 0;
      move(f,jumpTime === null ? 0 : 50);
      if (jumpTime !== null) f.time = jumpTime;
    }
  } else if (f.dash) {
    const spec = ROSTER[f.name];
    const total = f.dash.total ?? (f.dash.back ? 9 : 10);
    const progress = Math.max(0, 1 - f.dash.ticks / total);
    const burst = f.dash.back ? 3.2 - 2.1 * progress : 3.5 - 2.2 * progress;
    if (!reducedMotion.matches && f.dash.ticks % 2 === 1) {
      f.dashTrail.push({ x: f.x, y: f.y, action: f.dash.back ? 21 : 20, time: f.time, facing: f.facing, dir: f.dash.dir, life: 4 });
      if (f.dashTrail.length > 2) f.dashTrail.shift();
    }
    f.x += f.dash.dir * spec.speed * burst;
    f.dash.ticks--;
    f.block = false;
    f.crouch = false;
    if (f.dash.ticks <= 0) {
      f.dash = null;
      move(f, 0);
    } else {
      move(f, f.dash.back ? 21 : 20);
    }
  } else {
    const next = cpu ? inputCpu(f,enemy) : (mode === 'online' && f === fighters[1] ? inputFromState(f, remoteInput, enemy) : inputPlayer(f, enemy));
    if (!f.attack && !f.dash) move(f,next);
  }
  f.time++;
}

function bodyMetrics(f) {
  const b = ROSTER[f.name].body;
  const heightScale = ROSTER[f.name].heightScale ?? 1;
  return {
    halfW: b.halfW * bodyScale,
    standH: b.standH * bodyScale * heightScale,
    crouchH: b.crouchH * bodyScale * heightScale,
    push: b.push * bodyScale,
  };
}

function hurtBox(f) {
  const b = bodyMetrics(f);
  const g = currentGround();
  const h = f.crouch ? b.crouchH : b.standH;
  return {
    left: f.x - b.halfW,
    right: f.x + b.halfW,
    top: g + f.y - h,
    bottom: g + f.y,
  };
}

function hitBox(f) {
  if (!f.attack || f.connected) return null;
  const frame = frameAt(framesFor(f.name,f.action),f.time,false);
  if (!frame.box) return null;
  const [left,top,right,bottom]=frame.box;
  const x1=f.x+(left+frame.x)*artScale*f.facing;
  const x2=f.x+(right+frame.x)*artScale*f.facing;
  const g = currentGround();
  const heightScale = ROSTER[f.name].heightScale ?? 1;
  const padLeft = f.facing > 0 ? 0 : HITBOX_PAD_FRONT;
  const padRight = f.facing > 0 ? HITBOX_PAD_FRONT : 0;
  return {
    left: Math.min(x1, x2) - padLeft,
    right: Math.max(x1, x2) + padRight,
    top: g + f.y + (top + frame.y) * artScale * heightScale - HITBOX_PAD_Y,
    bottom: g + f.y + (bottom + frame.y) * artScale * heightScale + HITBOX_PAD_Y,
  };
}

function drawDebugBoxes(poses) {
  ctx.save();
  for (const f of poses) {
    const hb = hurtBox(f);
    ctx.strokeStyle = f.crouch ? '#4aa8ff' : '#45e575';
    ctx.lineWidth = 2.5;
    ctx.fillStyle = f.crouch ? 'rgba(74,168,255,0.12)' : 'rgba(69,229,117,0.12)';
    ctx.fillRect(hb.left, hb.top, hb.right - hb.left, hb.bottom - hb.top);
    ctx.strokeRect(hb.left, hb.top, hb.right - hb.left, hb.bottom - hb.top);

    const ab = hitBox(f);
    if (ab) {
      ctx.strokeStyle = '#ff3d3d';
      ctx.fillStyle = 'rgba(255,61,61,0.22)';
      ctx.fillRect(ab.left, ab.top, ab.right - ab.left, ab.bottom - ab.top);
      ctx.strokeRect(ab.left, ab.top, ab.right - ab.left, ab.bottom - ab.top);
    }
  }
  ctx.restore();
}

function strike(f, victim, box, action) {
  if (!box || victim.knockdown) return;
  const hb = hurtBox(victim);
  if (box.right < hb.left || box.left > hb.right ||
      box.bottom < hb.top || box.top > hb.bottom) return;
  const guardHeight = action === AIR_KICK ? !victim.crouch : (action !== 250 && action !== 245) || victim.crouch;
  const blocked = victim.block && !victim.attack && !victim.y && guardHeight;
  const hitDamage = ROSTER[f.name].damage?.[action] ?? damage[action];
  victim.hp = Math.max(0,victim.hp-(blocked ? 4 : hitDamage));
  victim.knock = f.facing*(blocked ? 3 : 9);
  victim.stun = blocked ? 9 : 13;
  victim.attack = 0;
  victim.landingLag = 0;
  victim.dash = null;
  if (blocked && ROSTER[victim.name].rebound) victim.rebound = 38;
  const reactions = ROSTER[victim.name].hitReactions;
  const reaction = blocked
    ? (victim.crouch && reactions?.lowBlock) || 150
    : (victim.crouch && (hitDamage >= 90 ? reactions?.crouchHeavy : reactions?.crouchLight)) ||
      (hitDamage >= 90 && reactions?.heavy) || 5000;
  move(victim, reaction);
  // Restart animated reactions even on consecutive hits in the same pose.
  if (reactions) victim.time = 0;
  f.connected = true;
  if (f.cpu && f.ai) f.ai.hit = !blocked;
  if (victim.cpu && victim.ai) victim.ai.blocked = blocked;

  const [minX, maxX] = currentBounds();
  const backWall = f.facing > 0 ? victim.x >= maxX - 20 : victim.x <= minX + 20;
  if (backWall) {
    f.knock = -f.facing * (blocked ? 3 : 9);
  }

  if (!blocked && action === 240 && victim.hp > 0) {
    if (victim.name === 'flint' || victim.name === 'brick' || victim.name === 'urban' || victim.name === 'maslo') {
      victim.stun = 0;
      victim.knock = 0;
      victim.crouch = false;
      victim.block = false;
      victim.facing = -f.facing;
      victim.y = Math.min(victim.y, -2);
      victim.vy = -7.8;
      victim.knockdown = { phase: 'air', vx: f.facing * 5.8, bounced: false, timer: 0 };
      move(victim, 5030);
      victim.time = 0;
    } else {
      victim.vy = -8.6;
      victim.y = Math.min(victim.y, -2);
      victim.knock = f.facing * 7.5;
    }
  }
  if (!blocked) {
    victim.series = 0;
    f.series = ticks-f.lastHit <= 120 ? f.series+1 : 1;
    f.lastHit = ticks;
    if (f.cpu) f.energy = Math.min(100, f.energy + 12);
    if (LOCATIONS[selectedLocation].hasChase && f.series >= 3 && ticks >= cooldown) {
      chase = ticks;
      cooldown = ticks+720;
      f.series=0;
      audio.playChase();
      if (isOnlineHost()) netEvents.push({ e:'chase' });
    }
    if (typeof triggerParkFlashes === 'function') {
      if (!victim.hp) triggerParkFlashes(3);
      else if (hitDamage >= 90) triggerParkFlashes(Math.random() < 0.6 ? 2 : 1);
    }
  }
  const hitX = (Math.max(box.left, hb.left) + Math.min(box.right, hb.right)) / 2;
  const hitY = (Math.max(box.top, hb.top) + Math.min(box.bottom, hb.bottom)) / 2;
  sparks.push({x:hitX,y:hitY,age:0,blocked});
  audio.playHit(hitDamage >= 90, blocked, victim.name);
  if (isOnlineHost()) netEvents.push({ e:'hit', x:Math.round(hitX), y:Math.round(hitY), heavy:hitDamage >= 90, blocked, fighter: victim.name });
  const tier = hitDamage >= 90 ? 2 : hitDamage >= 60 ? 1 : 0;
  hitstop = !victim.hp ? 14 : blocked ? [4, 6, 8][tier] : [5, 8, 11][tier];
}

function resetTournamentSession() {
  tournament.active=false; tournament.stage=0; tournament.hero=null;
  tournament.opponents=[]; tournament.locations=[]; tournament.beaten=[];
  tournament.score=0; tournament.continueLeft=0; tournament.intermissionTimer=0; tournament.aiTier=0;
  tournament.introShown = false;
}

function beginTournament() {
  resetTournamentSession();
  tournament.active=true;
  tournament.hero = selected[0];
  const opps = shuffle(getOpponents(selected[0]));
  tournament.opponents = opps;
  tournament.locations = tournamentLocationsFor(opps.length);
  tournament.stage = 1;
  tournament.beaten = [];
  tournament.score = 0;
  tournament.aiTier = 0;
  selected[1] = opps[0];
  selectedLocation = tournament.locations[0];
  audio.setLocation(selectedLocation);
  syncMatchupText();
}

function advanceTournamentStage(afterVictory = false) {
  if (!tournament.active) return;
  tournament.intermissionTimer = 0;
  tournament.stage++;
  tournament.aiTier = Math.min(TOURNAMENT.ai.length - 1, tournament.stage - 1);
  selected[1] = tournament.opponents[tournament.stage - 1];
  selectedLocation = tournament.locations[tournament.stage - 1] || selectedLocation;
  audio.setLocation(selectedLocation);
  clearStageScreen();
  clearInputs();
  reset();
  overlay.hidden = true;
  overlayStep = 'fighter';
  showTowerScreen(afterVictory);
}

function showTournamentIntermission() {
  overlay.hidden = false;
  overlayStep = 'intermission';
  syncModeUi();
  const next = tournament.stage;
  const foes = tournament.opponents;
  message.textContent =
    `Этап ${tournament.stage} пройден · Следующий: ${ROSTER[foes[next]].name} · ${LOCATIONS[tournament.locations[next]].name}`;
  start.textContent = 'Дальше';
  tournament.intermissionTimer = TOURNAMENT.intermissionSeconds * 60;
}

function showTournamentContinue(opponentName) {
  overlay.hidden = false;
  overlayStep = 'continue';
  syncModeUi();
  message.textContent = `Продолжить? ${TOURNAMENT.continueSeconds}`;
  start.textContent = 'Продолжить (этап заново)';
  tournament.continueLeft = TOURNAMENT.continueSeconds * 60;
  tournament.continueSec = TOURNAMENT.continueSeconds;
}

function showTournamentVictory(name) {
  tournament.active = false;
  overlayStep = 'victory';
  overlay.hidden = false;
  syncModeUi();
  const totalScore = tournament.score + TOURNAMENT.titlePoints;
  message.textContent = `${TOURNAMENT.finalMessage}: ${ROSTER[name].name}! · Очки: ${totalScore}`;
  start.textContent = 'Главное меню';
}

function restartCurrentStage() {
  if (!tournament.active) return;
  tournament.continueLeft = 0;
  tournament.intermissionTimer = 0;
  selected[1] = tournament.opponents[tournament.stage - 1];
  selectedLocation = tournament.locations[tournament.stage - 1] || selectedLocation;
  audio.setLocation(selectedLocation);
  syncMatchupText();
  clearStageScreen();
  clearInputs();
  reset();
  overlay.hidden = true;
  overlayStep = 'fighter';
  showCountdown();
}

function endTournamentSession() {
  resetTournamentSession();
  overlay.hidden = true;
  overlayStep = 'fighter';
  modeScreen.hidden = false;
  syncModeUi();
  syncMatchupText();
  selectModeIdx(modeSel);
}

function exitArenaToMenu() {
  if (mode === 'online') {
    online.abortMatch('');
    return;
  }
  clearStageScreen();
  clearInputs();
  running = false;
  ko = null;
  outro = null;
  bonusAutoCredits = false;
  hitstop = 0;
  if (window.fightBonus) window.fightBonus.stop();
  if (window.fightStory) window.fightStory.stop();
  if (window.fightArkhangel) window.fightArkhangel.stop();
  audio.setLocation(selectedLocation);
  if (mode === 'tournament') { endTournamentSession(); return; }
  reset();
  overlay.hidden = false;
  overlayStep = 'fighter';
  syncModeUi();
  syncMatchupText();
  message.textContent = mode === 'training' ? 'Тренировка окончена' : 'Бой завершён';
  start.textContent = 'НАЧАТЬ';
}

function finishMatch(a, b, draw, leftWon) {
  if (isOnlineHost()) {
    if (netEvents.length) sendHostSnapshot(true);
    online.sendNet({ k:'end', ticks, draw, leftWon, leftHp:a.hp, rightHp:b.hp });
  }
  if (draw) {
    audio.playDrawDrum();
  }

  if (mode === 'tournament') {
    if (draw) {
      recordMatchResult(a.name, b.name, a.hp, b.hp, null);
      showTournamentContinue(ROSTER[b.name].name);
    } else if (leftWon) {
      tournament.beaten.push(b.name);
      tournament.score += TOURNAMENT.winPoints;
      const nextStage = tournament.stage + 1;
      const tournamentWinnerId = nextStage > tournament.opponents.length ? a.name : null;
      recordMatchResult(a.name, b.name, a.hp, b.hp, tournamentWinnerId);
      if (nextStage <= tournament.opponents.length) {
        advanceTournamentStage(true);
      } else if (a.name === 'flint') {
        tournament.active = false;
        running = false;
        startFlintFinale(selectedLocation === 'peno');
      } else if (window.fightStory?.hasEnding(a.name)) {
        tournament.active = false;
        running = false;
        audio.setAmbient(false);
        window.fightStory.playEnding(a.name, () => endTournamentSession());
      } else {
        showTournamentVictory(a.name);
      }
    } else {
      recordMatchResult(a.name, b.name, a.hp, b.hp, null);
      showTournamentContinue(ROSTER[b.name].name);
    }
    syncMatchupText(true);
    return;
  } else {
    recordMatchResult(a.name, b.name, a.hp, b.hp, null);
    overlayStep = 'rematch';
    if (isOnlineMatch()) online.markFinished();
    syncModeUi();
    if (draw) {
      message.textContent = 'Ничья';
    } else if (mode === 'online' && onlineState.match) {
      const winNick = onlineSideNick(leftWon ? 0 : 1);
      const winFighter = ROSTER[(leftWon ? a : b).name].name;
      message.textContent = `Победил ${winNick} (${winFighter})`;
    } else {
      const winner = ROSTER[(leftWon ? a : b).name].name;
      message.textContent = a.name === b.name ? `${winner} (${leftWon ? 'слева' : 'справа'}) победил` : `${winner} победил`;
    }
  }
  overlay.hidden=false;
  syncMatchupText(true);
  if (mode === 'online') start.focus();
}

function updateKo() {
  if (!ko) return;
  sparks = sparks.filter(spark => ++spark.age < 13);
  const { winner, loser, leftWon } = ko;
  winner.time++;

  if (!ko.landed) {
    const [minX, maxX] = currentBounds();
    loser.x += ko.vx;
    if (loser.x <= minX || loser.x >= maxX) {
      loser.x = Math.max(minX, Math.min(maxX, loser.x));
      ko.vx *= -.35;
    }
    ko.vx *= .985;
    loser.y += loser.vy;
    loser.vy += .56;
    if (loser.y >= 0) {
      loser.y = 0;
      if (!ko.bounced && loser.vy > 3) {
        ko.bounced = true;
        loser.vy = -3.4;
        ko.vx *= .45;
        move(loser, 5150);
        audio.playBodyBounce(loser.name);
        if (isOnlineHost()) netEvents.push({ e:'koBounce', fighter: loser.name });
      } else {
        loser.vy = 0;
        ko.vx = 0;
        ko.landed = true;
        move(winner, 180);
        audio.playBodySlam(loser.name);
        const localWon = mode !== 'online' ? leftWon : (online?.isHost?.() ? leftWon : !leftWon);
        if (localWon) audio.playVictoryGong(); else audio.playDrawDrum();
        if (isOnlineHost()) netEvents.push({ e:'koLand', leftWon, fighter: loser.name });
      }
    }
    loser.time++;
    updateCamera();
    return;
  }

  // Continue multi-frame knockdowns after the bounce has settled.
  if (animations[loser.name][5150]?.length > 1) loser.time++;
  ko.layTicks++;
  updateCamera();
  if (ko.layTicks >= 120) {
    ko = null;
    finishMatch(fighters[0], fighters[1], false, leftWon);
  }
}

function startFlintFinale(walkOff) {
  clearInputs();
  const p = fighters[0];
  if (walkOff && p) {
    p.facing = 1;
    p.attack = 0;
    p.stun = 0;
    p.crouch = false;
    p.block = false;
    p.dash = null;
    p.y = 0;
    p.vy = 0;
    p.knock = 0;
    move(p, 20);
    p.time = 0;
    outro = { phase: 'walk', fade: 0, ticks: 0 };
  } else {
    outro = { phase: 'fade', fade: 0, ticks: 0 };
  }
}

function updateOutro() {
  if (!outro) return;
  outro.ticks++;
  if (outro.phase === 'walk') {
    const p = fighters[0];
    cam.zoom += (1 - cam.zoom) * 0.12;
    cam.x += (0 - cam.x) * 0.12;
    cam.y += (0 - cam.y) * 0.12;
    if (p) {
      p.x += ROSTER.flint.speed * 1.15;
      p.time++;
      if (p.x > 1180) {
        outro.fade = Math.min(1, (p.x - 1180) / 220);
      }
      if (p.x > 1400 || outro.ticks >= 180) {
        outro.phase = 'fade';
        outro.ticks = 0;
      }
    } else {
      outro.phase = 'fade';
    }
    return;
  }
  outro.fade = Math.min(1, outro.fade + 1 / 36);
  if (outro.fade >= 1) {
    outro = null;
    startBonusMode('flint', { autoCredits: true });
  }
}

function bonusDeps() {
  return {
    makeFighter: fighter,
    setFighter: p => { fighters = [p, fighter('brick', 2000, -1)]; },
    advance,
    hitBox,
    drawFighter,
    getDamage: (p, act) => ROSTER[p.name].damage?.[act] ?? damage[act] ?? 60,
    setHitstop: v => { hitstop = v; },
    setRunning: v => { running = v; },
    syncLocks: syncAccessibilityLocks,
    autoCredits: bonusAutoCredits,
    onRetry: () => startBonusMode(fighters[0]?.name || selected[0] || 'flint', { autoCredits: bonusAutoCredits }),
    onMenu: exitArenaToMenu,
  };
}

function startBonusMode(fighterId, opts = {}) {
  clearInputs();
  clearStageScreen();
  ko = null;
  outro = null;
  hitstop = 0;
  sparks = [];
  bonusAutoCredits = Boolean(opts.autoCredits);
  window.fightStory?.stop();
  window.fightArkhangel?.stop();
  window.fightBonus?.start(fighterId || 'flint', bonusDeps());
  modeScreen.hidden = true;
  overlay.hidden = true;
  exitFightBtn.hidden = false;
  if (headerTitle) { headerTitle.textContent = 'БОНУС · РАЗБЕЙ CROWN'; headerTitle.hidden = false; }
  matchup.textContent = 'БОНУС · 15 СЕК';
  running = true;
  audio.unlock();
  syncAccessibilityLocks();
}

function tickTournamentOverlay() {
  if (mode !== 'tournament' || !tournament.active) return;
  if (overlayStep === 'intermission') {
    if (tournament.intermissionTimer > 0) {
      tournament.intermissionTimer--;
      if (tournament.intermissionTimer % 60 === 0) {
        const nextIdx = tournament.stage;
        message.textContent = `Этап ${tournament.stage} пройден · Следующий: ${ROSTER[tournament.opponents[nextIdx]]?.name ?? '—'} · ${LOCATIONS[tournament.locations[nextIdx]]?.name ?? '—'}`;
      }
    } else {
      advanceTournamentStage();
    }
  } else if (overlayStep === 'continue') {
    if (tournament.continueLeft > 0) {
      tournament.continueLeft--;
      const sec = Math.ceil((tournament.continueLeft + 1) / 60);
      if (sec !== tournament.continueSec) {
        tournament.continueSec = sec;
        message.textContent = `Продолжить? ${sec}`;
      }
    } else {
      endTournamentSession();
    }
  }
}

function update() {
  ticks++;
  if (mode === 'training') {
    const [p, d] = fighters;
    p.hp = p.maxHp;
    d.hp = d.maxHp;
  }
  const [a,b]=fighters;
  advance(a,b,false);
  if (mode !== 'training' && mode !== 'online') observeCpu(b,a);
  advance(b,a,mode !== 'online');
  const gap = Math.abs(a.x-b.x);
  const minGap = bodyMetrics(a).push + bodyMetrics(b).push;
  if (gap < minGap && Math.abs(a.y-b.y)<95) {
    const push=(minGap-gap)/2;
    const sign = a.x <= b.x ? 1 : -1;
    a.x-=push*sign;
    b.x+=push*sign;
  }
  const [minX, maxX] = currentBounds();
  for(const f of fighters) f.x=Math.max(minX,Math.min(maxX,f.x));
  const spread = Math.abs(a.x - b.x);
  if (spread > MAX_FIGHTER_GAP) {
    const over = (spread - MAX_FIGHTER_GAP) / 2;
    const sign = a.x <= b.x ? 1 : -1;
    a.x += over * sign;
    b.x -= over * sign;
    for (const f of fighters) f.x = Math.max(minX, Math.min(maxX, f.x));
  }

  for (const f of fighters) {
    const stepDx = f.x - f.prevX;
    f.prevX = f.x;
    const moving = !f.y && !f.attack && !f.stun && (f.action === 20 || f.action === 21 || f.dash);
    if (moving && Math.abs(stepDx) > 0.05) {
      f.walkPhase += Math.max(0.14, Math.abs(stepDx) * 0.055);
      f.walkBlend += (1 - f.walkBlend) * 0.28;
      f.walkDir = (f.action === 21 || (f.dash && f.dash.back)) ? -1 : 1;
    } else {
      f.walkBlend *= 0.72;
      if (f.walkBlend < 0.02) f.walkBlend = 0;
    }
  }

  const boxA=hitBox(a);
  const boxB=hitBox(b);
  const actionA=a.attack;
  const actionB=b.attack;
  strike(a,b,boxA,actionA);
  strike(b,a,boxB,actionB);
  sparks = sparks.filter(spark => ++spark.age < 13);
  updateCamera();
  if (mode !== 'training' && (!a.hp || !b.hp || ticks>=3600)) {
    running=false;
    clearInputs();
    const draw = a.hp===b.hp;
    const leftWon = a.hp>b.hp;
    const localWon = mode === 'online' && onlineState.match
      ? (onlineState.match.role === 'host' ? leftWon : !leftWon)
      : leftWon;
    audio.playCrowdOutcome(!draw && localWon, draw);
    if (isOnlineHost()) netEvents.push({ e:'crowd', leftWon, draw });
    if (draw) {
      for (const f of fighters) {
        f.attack=0;
        f.y=0;
        move(f,0);
      }
      finishMatch(a, b, true, false);
      return;
    }
    const winner = leftWon ? a : b;
    const loser = leftWon ? b : a;
    winner.attack = 0;
    winner.y = 0;
    winner.vy = 0;
    move(winner, 0);

    loser.attack = 0;
    loser.stun = 0;
    loser.block = false;
    loser.crouch = false;
    const fly = !loser.hp;
    const dir = loser.x >= winner.x ? 1 : -1;
    loser.facing = -dir;
    if (fly) {
      move(loser, 5030);
      loser.vy = -9.8;
    } else {
      loser.y = 0;
      loser.vy = 0;
      move(loser, 5150);
      if (loser.name === 'flint' || loser.name === 'brick' || loser.name === 'urban') loser.time = 13;
      move(winner, 180);
    }
    ko = {
      winner,
      loser,
      leftWon,
      vx: fly ? dir * 7.8 : 0,
      landed: !fly,
      bounced: !fly,
      layTicks: 0,
      slowTicks: fly ? KO_SLOW_TICKS : 0,
    };
    if (isOnlineHost()) syncAccessibilityLocks();
  }
}

function drawSprite(key, x,y,scale=1,face=1,flip='',rotation=0) {
  const data=sprites[key];
  if (!data) return;
  ctx.save();
  ctx.translate(x,y);
  transformSprite(scale, face, flip, rotation);
  const sx = data.scaleX ?? data.scale ?? 1;
  const sy = data.scaleY ?? data.scale ?? 1;
  const image = key.startsWith('flint-0-') ? window.fightArt.flintSheet(key) : data.image;
  ctx.drawImage(image,-data.x*sx,-data.y*sy,data.w*sx,data.h*sy);
  ctx.restore();
}

function transformSprite(scale, facing, flip = '', rotation = 0) {
  ctx.scale(scale * facing * (flip.includes('H') ? -1 : 1), scale * (flip.includes('V') ? -1 : 1));
  if (rotation) ctx.rotate(rotation);
}

function drawFighter(f, ghost = false) {
  const frame = fighterFrame(f);
  if (frame.key === 'urban-stance') return drawUrbanStance(f, frame);
  if (f.name === 'urban' && f.action >= 120 && f.action <= 151 && frame.key.startsWith('urban-0-9')) {
    return drawUrbanGuard(f, frame);
  }
  if (f.name === 'flint' && frame.sx != null) return drawFlintFrame(f, frame, ghost);

  const shake = hitstop > 0 && f.stun ? Math.sin(hitstop * 2.4) * 5 * bodyScale : 0;
  let lift = f.y;
  if (frame.key === 'urban-jump' && !frame.sx) {
    lift = Math.min(lift, (frame.footY - (frame.sy ? 604 : 628)) * artScale * frame.scale);
  }
  ctx.save();
  ctx.translate(f.x + shake, currentGround() + lift);
  ctx.scale(1, ROSTER[f.name].heightScale ?? 1);
  if (frame.sx != null) {
    positionAtlasFrame(frame, f.facing, frame.scale);
    drawAtlasCell(sprites[frame.key].image, frame);
  } else {
    drawSprite(frame.key, frame.x*f.facing*artScale, frame.y*artScale, artScale, f.facing, frame.flip, frame.rotation);
  }
  ctx.restore();
}

function positionAtlasFrame(frame, facing, scale, footY = frame.footY) {
  ctx.translate((frame.x ?? 0) * facing * artScale, (frame.y ?? 0) * artScale);
  transformSprite(artScale * scale, facing, frame.flip, frame.rotation);
  ctx.translate(-frame.centerX, -footY);
  if (frame.outline) ctx.clip(frame.outline);
}

function drawAtlasCell(image, frame, width = frame.width, height = frame.height) {
  ctx.drawImage(image, frame.sx, frame.sy ?? 0, width, height, 0, 0, width, height);
}

const IDLE_TRANSITIONS = {11:12, 131:12, 151:12, 121:122, 150:122, 50:44};
const CROUCH_ACTIONS = [11, 131, 151];

function fighterFrame(f) {
  let frame=frameAt(framesFor(f.name,f.action),f.time,!f.attack && !f.stun);
  if (f.name === 'maslo' && !f.attack && !f.stun) {
    const poses = animations.maslo;
    if (f.action === 5150 && f.previousAction !== 5030) {
      frame = frameAt(poses.timeout, f.time, false);
    } else if (f.action === 0 && f.vy < 0) frame = poses[44][0];
    else if (f.action === 0 && f.time <= 6) {
      const exit = IDLE_TRANSITIONS[f.previousAction];
      if (exit) frame = frameAt(poses[exit], Math.max(0, f.time - 1), false);
    } else if ((f.action === 11 || f.action === 131) && CROUCH_ACTIONS.includes(f.previousAction)) {
      frame = poses[f.action].at(-1);
    } else if (f.action === 121 && f.previousAction === 150) frame = poses[121].at(-1);
  }
  // Visual transitions only. Input, collisions and jump physics stay immediate.
  if ((f.name === 'flint' || f.name === 'brick' || f.name === 'urban') && !f.attack && !f.stun && f.action === 5030 && f.time === 0) {
    // The final blow freezes on contact before the first physics step.
    frame = animations[f.name][5002][0];
  } else if (f.name === 'flint' && !f.attack && !f.stun) {
    if (f.action === 5030 && f.time === 0) {
      // The final blow freezes on contact before the first physics step.
      frame = animations.flint[5002][0];
    } else if (f.action === 0 && f.vy < 0) frame = animations.flint[40][0];
    else if (f.action === 0 && f.time < 10) {
      const exit = f.previousAction === AIR_KICK ? 44 : IDLE_TRANSITIONS[f.previousAction];
      if (exit && f.time <= (exit === 44 ? 9 : exit === 12 ? 7 : 4)) {
        frame = frameAt(animations.flint[exit], f.time - 1, false);
      }
    } else if (f.action === 11 && (f.previousAction === 131 || f.previousAction === 151)) {
      frame = animations.flint[11][f.time < 4 ? 1 : 2];
    } else if (f.action === 150 && f.block && f.cpu) {
      // The AI also requests 150 to hold guard before any hit connects.
      frame = animations.flint[121].at(-1);
    } else if ((f.action === 121 && f.previousAction === 150) ||
               (f.action === 131 && f.previousAction === 151)) {
      frame = animations.flint[f.action].at(-1);
    }
  }
  // CPU guard and blocked hits can use the standing action while crouched.
  if ((f.name === 'flint' || f.name === 'brick') && f.crouch && (f.action === 150 || f.action === 121)) {
    frame = animations[f.name][131].at(-1);
  }
  if (f.name === 'urban' && !f.attack && !f.stun && !f.dash && !f.y) {
    const grounded = f.action === 0 || f.action === 20 || f.action === 21;
    if (grounded && f.previousAction === 50 && f.time <= 5) frame = animations.urban[44][0];
  }
  return frame;
}

function drawFlintFrame(f, frame, ghost = false) {
  const striking = frame.key === 'flint-punch' || frame.key === 'flint-kick';
  const walking = frame.key === 'flint-step';
  const width = frame.width ?? (striking ? 887 : walking ? 512 : 724);
  const height = frame.height ?? (striking ? 443 : width);
  const scale = frame.scale ?? (striking ? 1.10 : walking ? .97 : .67);
  ctx.save();
  ctx.filter = ghost
    ? 'none'
    : 'contrast(94%) saturate(88%) brightness(104%)';
  // Keep the hips on the flight arc as the legs fold up. Release the
  // extra height as the back approaches the floor, even on an aerial KO.
  const tuck = frame === animations.flint[5030][1] ? Math.min(160, -f.y * 1.8) : 0;
  const shake = (!reducedMotion.matches && hitstop > 0 && f.stun) ? Math.sin(hitstop * 2.4) * 5 * bodyScale : 0;
  ctx.translate(f.x + shake, currentGround() + f.y - tuck * artScale * scale);
  positionAtlasFrame(frame, f.facing, scale, frame.footY ?? 710);
  if (frame.drop != null) window.fightArt.drawFlintVictory(ctx, frame);
  else {
    const sheet = window.fightArt.flintSheet(frame.key);
    if (frame.head) {
      const {scale:zoom, x, y, body, outline} = frame.head;
      // Leave room above the cell for the ponytail on takeoff.
      ctx.save();
      ctx.clip(body);
      drawAtlasCell(sheet, frame, width, height);
      ctx.restore();
      ctx.translate(x, y);
      ctx.scale(zoom, zoom);
      ctx.translate(-x, -y);
      ctx.clip(outline);
    }
    drawAtlasCell(sheet, frame, width, height);
  }
  if (frame.smirk) {
    ctx.fillStyle = '#71361b';
    ctx.fill(new Path2D('M396 121 Q402 126 415 126 Q396 131 396 121'));
  }
  ctx.restore();
}

function drawUrbanStance(f, frame) {
  const scale = artScale * .81;
  ctx.save();
  ctx.translate(f.x, currentGround() + f.y);
  ctx.scale(f.facing * scale, scale);
  ctx.translate(frame.eyeX - frame.footX - 185, frame.eyeY - frame.footY);
  // Keep the entire jaw and hairline together as the shoulders move.
  const sheet = sprites[frame.key].image;
  const head = new Path2D('M-95 -100 H60 V10 L38 22 Q34 69 -8 67 Q-70 61 -78 19 L-78 3 L-78 -17 L-95 -30 Z');
  const body = new Path2D();
  body.rect(-627, -627, 1254, 1254);
  body.addPath(head);
  ctx.save();
  ctx.clip(body, 'evenodd');
  // Trim the old nape above the collar, which drops on the inhale.
  const collarY = frame.sy && !frame.sx ? 26 : 2;
  ctx.beginPath();
  ctx.moveTo(-627, collarY);
  ctx.lineTo(-80, collarY);
  ctx.lineTo(-78, -18);
  ctx.lineTo(627, -18);
  ctx.lineTo(627, 627);
  ctx.lineTo(-627, 627);
  ctx.clip();
  ctx.drawImage(sheet, frame.sx, frame.sy, 627, 627, -frame.eyeX, -frame.eyeY, 627, 627);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(-72, 32, 104, 42);
  ctx.clip();
  ctx.strokeStyle = '#532e23';
  ctx.lineWidth = 3;
  ctx.stroke(head);
  ctx.restore();
  ctx.clip(head);
  ctx.drawImage(sheet, 0, 0, 627, 627, -369, -98, 627, 627);
  ctx.scale(1.53, 1.53);
  ctx.beginPath();
  ctx.moveTo(-26, -6);
  ctx.lineTo(-16, -29);
  ctx.lineTo(17, -25);
  ctx.lineTo(24, -4);
  ctx.lineTo(21, 21);
  ctx.lineTo(13, 36);
  ctx.lineTo(-7, 37);
  ctx.lineTo(-25, 21);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(sprites['urban-9000-2'].image, -56, -56);
  if (!reducedMotion.matches) {
    f.nextBlink ??= ticks + 140 + Math.floor(Math.random() * 200);
    const age = ticks - f.nextBlink;
    if (age >= 9) {
      f.nextBlink = ticks + 160 + Math.floor(Math.random() * 240);
    } else if (age >= 0) {
      const closed = Math.min(1, (age + 1) / 3, (9 - age) / 3);
      for (const [x, y, width] of [[-6, -2, 12], [16, -2, 7]]) {
        ctx.fillStyle = '#d78e6a';
        ctx.fillRect(x, y, width, closed * 5);
        ctx.beginPath();
        ctx.moveTo(x, y + closed * 4);
        ctx.quadraticCurveTo(x + width / 2, y + closed * 6, x + width, y + closed * 4);
        ctx.strokeStyle = '#4b251d';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawUrbanGuard(f, frame) {
  // Join inside the shorts, keeping the moving hand in front of the fixed legs.
  const upper = sprites[frame.key];
  ctx.save();
  ctx.translate(f.x, currentGround() + f.y);
  ctx.scale(f.facing * artScale, artScale);
  ctx.translate(-184, -484);
  const turned = frame.key === 'urban-0-9';
  ctx.save();
  ctx.clip(new Path2D('M-20 255 H68 V290 H145 V267 H248 V255 H410 V500 H-20 Z'));
  ctx.drawImage(sprites['urban-guard-base'].image, -8, 9, 390, 485);
  ctx.restore();
  // Overlap inside the fabric, following the folds around the wrist.
  ctx.clip(new Path2D(turned
    ? 'M-10 0 H400 V261 H268 L266 272 H235 L160 297 H66 L51 259 L56 240 L45 229 H-10 Z'
    : 'M-10 0 H400 V261 H268 L266 274 H230 L140 295 V311 H72 V296 L48 265 H-10 Z'));
  ctx.drawImage(upper.image, 184 - upper.x, 484 - upper.y);
  ctx.restore();
}

function roundRectPath(x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawHud(f, right) {
  const portSize = 86;
  const px = right ? 1280 - 18 - portSize : 18;
  const py = 16;
  const bx = right ? 698 : 112;
  const bw = 470;
  const by = 20;
  const bh = 34;
  const CREAM = '#E3DFCF', DARK = '#22241F', BORDER = '#676D5C', YELLOW = '#D6B34E', INK = '#22241F';

  // Flat portrait panel: cream frame, dark fill, hard corners.
  ctx.save();
  ctx.beginPath(); ctx.rect(px, py, portSize, portSize);
  ctx.lineWidth = 3; ctx.strokeStyle = CREAM; ctx.stroke();
  ctx.fillStyle = DARK; ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.rect(px + 3, py + 3, portSize - 6, portSize - 6);
  ctx.clip();
  ctx.fillStyle = '#1c1e1a';
  ctx.fillRect(px + 3, py + 3, portSize - 6, portSize - 6);
  drawSprite(f.name + '-9000-2', right ? px + portSize - 3 : px + 3, py + 3, (portSize - 6) / 100, right ? -1 : 1);
  ctx.restore();

  // Flat HP bar track with cream frame.
  ctx.beginPath(); ctx.rect(bx, by, bw, bh);
  ctx.lineWidth = 6; ctx.strokeStyle = '#0b100dd9'; ctx.stroke();
  ctx.fillStyle = DARK; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = BORDER; ctx.stroke();

  const innerX = bx + 4;
  const innerY = by + 4;
  const innerW = bw - 8;
  const innerH = bh - 8;
  ctx.beginPath(); ctx.rect(innerX, innerY, innerW, innerH);
  ctx.fillStyle = '#1e271f'; ctx.fill();

  const ratio = Math.max(0, Math.min(1, f.hp / f.maxHp));
  const lifeW = Math.round(innerW * ratio);
  if (lifeW > 0) {
    const fillX = right ? innerX : innerX + innerW - lifeW;
    ctx.save();
    ctx.beginPath(); ctx.rect(innerX, innerY, innerW, innerH);
    ctx.clip();
    ctx.fillStyle = YELLOW;
    ctx.fillRect(fillX, innerY, lifeW, innerH);
    ctx.restore();
  }

  // Flat nameplate: cream frame, dark fill, cream uppercase name.
  const label = ROSTER[f.name].name.toUpperCase();
  ctx.font = '800 22px "Montserrat", system-ui, sans-serif';
  const nw = Math.max(128, Math.ceil(ctx.measureText(label).width) + 28);
  const nx = right ? 1168 - nw : 112;
  const ny = 62;
  const nh = 34;
  ctx.beginPath(); ctx.rect(nx, ny, nw, nh);
  ctx.lineWidth = 5; ctx.strokeStyle = '#0b100dd9'; ctx.stroke();
  ctx.fillStyle = DARK; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = CREAM; ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = CREAM;
  ctx.fillText(label, nx + nw / 2, ny + nh / 2 + 1);
  ctx.restore();
}

function drawClock() {
  const cw = 96;
  const ch = 96;
  const cx = 640 - cw / 2;
  const cy = 16;
  const remaining = Math.max(0, 60 - Math.floor(ticks / 60));
  const CREAM = '#E3DFCF', DARK = '#22241F';

  ctx.save();
  ctx.beginPath(); ctx.rect(cx, cy, cw, ch);
  ctx.lineWidth = 6; ctx.strokeStyle = '#0b100dd9'; ctx.stroke();
  ctx.fillStyle = DARK; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = CREAM; ctx.stroke();

  ctx.font = '400 40px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = CREAM;
  ctx.fillText(mode === 'training' ? '∞' : String(remaining), 640, cy + ch / 2 + 2);
  if (isOnlineMatch() && (running || isOnlineGuest()) && peerSilenceMs() >= MATCH_WARNING_MS) {
    ctx.fillStyle = DARK;
    ctx.fillRect(390, 125, 500, 48);
    ctx.fillStyle = CREAM;
    ctx.font = '700 24px "Montserrat", system-ui, sans-serif';
    ctx.fillText('Ожидаем связь с соперником…', 640, 149);
  }
  ctx.restore();
}

function drawParkCrowd(seconds) {
  const yellow = sprites['park-spectator-yellow'];
  const jersey3 = sprites['park-spectator-jersey3'];
  const drawSpec = (spr, sx, sy, w, h, srcH, cx, cy, rx, frameIdx) => {
    if (!spr?.image?.complete || !spr.image.naturalWidth) return;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 13, 8, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.filter = 'brightness(86%) saturate(84%) contrast(94%)';
    ctx.drawImage(spr.image, frameIdx * 224, 0, 224, srcH, sx, sy, w, h);
    ctx.restore();
  };
  const yReact = !reducedMotion.matches && seconds >= parkYellowReact.start && seconds < parkYellowReact.end;
  const jReact = !reducedMotion.matches && seconds >= parkJersey3React.start && seconds < parkJersey3React.end;
  // Distinct idle rhythms so the two never move in sync.
  const yIdle = (seconds % 4.4) >= 2.9 ? 1 : 0;
  const jCycle = (seconds + 1.7) % 5.7;
  const jIdle = (jCycle >= 1.2 && jCycle < 2.1) || (jCycle >= 4.0 && jCycle < 4.7) ? 1 : 0;
  const yf = reducedMotion.matches ? 0 : yReact ? 2 : yIdle;
  const jf = reducedMotion.matches ? 0 : jReact ? 2 : jIdle;
  drawSpec(yellow, 286, 245, 112, 212, 424, 336, 452, 34, yf);
  drawSpec(jersey3, 387, 216, 112, 238, 476, 433, 449, 32, jf);
  if (reducedMotion.matches) return;
  ctx.save();

  // Soft drifting canopy sunlight and shade pools on the dirt clearing.
  const pools = [
    { x: 185, y: 555, rx: 165, ry: 42, color: '255,214,132', a: 0.055, sp: 0.36, ph: 0 },
    { x: 520, y: 585, rx: 210, ry: 48, color: '20,16,10', a: 0.065, sp: 0.28, ph: 1.7 },
    { x: 865, y: 560, rx: 190, ry: 44, color: '255,205,120', a: 0.048, sp: 0.33, ph: 3.1 },
    { x: 1120, y: 610, rx: 155, ry: 38, color: '18,14,9', a: 0.055, sp: 0.25, ph: 4.5 },
  ];
  for (const p of pools) {
    const px = p.x + Math.sin(seconds * p.sp + p.ph) * 20;
    const py = p.y + Math.cos(seconds * p.sp * 0.7 + p.ph) * 4;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, p.ry / p.rx);
    const grad = ctx.createRadialGradient(0, 0, p.rx * 0.12, 0, 0, p.rx);
    grad.addColorStop(0, `rgba(${p.color}, ${p.a})`);
    grad.addColorStop(1, `rgba(${p.color}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Swaying sunbeams from top-left behind the tree.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const rays = [
    { topX: -120, topW: 110, botX: 160, botW: 190, a: 0.062, sp: 0.31, ph: 0.4 },
    { topX: 40, topW: 85, botX: 350, botW: 150, a: 0.048, sp: 0.27, ph: 2.1 },
    { topX: 175, topW: 65, botX: 495, botW: 120, a: 0.036, sp: 0.39, ph: 3.8 },
  ];
  for (const r of rays) {
    const sway = Math.sin(seconds * r.sp + r.ph) * 14;
    const alpha = r.a * (0.72 + 0.28 * Math.sin(seconds * r.sp * 1.4 + r.ph));
    const grad = ctx.createLinearGradient(r.topX, -32, r.botX + sway, 465);
    grad.addColorStop(0, `rgba(255, 226, 148, ${(alpha * 1.35).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(255, 206, 118, ${alpha.toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 198, 108, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(r.topX, -32);
    ctx.lineTo(r.topX + r.topW, -32);
    ctx.lineTo(r.botX + r.botW + sway, 465);
    ctx.lineTo(r.botX + sway, 465);
    ctx.closePath();
    ctx.fill();
  }
  // Golden dust motes floating inside the left sunbeams.
  for (let i = 0; i < 14; i++) {
    const drift = (seconds * (6 + (i % 4) * 2.2) + i * 37) % 390;
    const mx = -40 + i * 34 + Math.sin(seconds * (0.55 + (i % 3) * 0.18) + i * 1.9) * 16 + drift * 0.32;
    const my = 42 + ((i * 53 + drift * 0.85) % 360);
    const ma = 0.22 + 0.25 * (0.5 + 0.5 * Math.sin(seconds * (1.8 + (i % 5) * 0.35) + i));
    ctx.fillStyle = `rgba(255, 232, 168, ${ma.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, 1.1 + (i % 2) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Occasional pair of distant birds crossing the upper clearing between trunks.
  const birdCycle = seconds % 14;
  if (birdCycle < 6.5) {
    for (let i = 0; i < 2; i++) {
      const bx = 540 + birdCycle * (68 + i * 7) - i * 26;
      const by = 148 + i * 14 + Math.sin(seconds * 1.4 + i) * 6;
      const flap = Math.sin(seconds * (8.2 + i * 0.6) + i * 1.7) * 4.2;
      ctx.strokeStyle = 'rgba(38, 32, 24, 0.44)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bx - 7, by + flap);
      ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 7, by + flap);
      ctx.stroke();
    }
  }

  // Filming spectators: subtle REC dot and camera flashes.
  parkFlashes = parkFlashes.filter(fl => seconds - fl.start < 0.26);
  PARK_CAMERAS.forEach((camPt, idx) => {
    const recAlpha = 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(seconds * 3.1 + camPt.phase));
    ctx.fillStyle = `rgba(255, 76, 76, ${recAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(camPt.x + 6, camPt.y - 3, 1.25, 0, Math.PI * 2);
    ctx.fill();

    const idlePhase = (seconds + camPt.phase) % camPt.period;
    let flash = idlePhase < 0.24 ? (1 - idlePhase / 0.24) ** 2.2 : 0;
    for (const fl of parkFlashes) {
      if (fl.cam !== idx) continue;
      const age = seconds - fl.start;
      if (age >= 0 && age < 0.24) flash = Math.max(flash, (1 - age / 0.24) ** 2.1);
    }
    if (flash > 0.03) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const r = 24 + (1 - flash) * 18;
      const grad = ctx.createRadialGradient(camPt.x, camPt.y, 1, camPt.x, camPt.y, r);
      grad.addColorStop(0, `rgba(255, 255, 248, ${(0.9 * flash).toFixed(3)})`);
      grad.addColorStop(0.28, `rgba(220, 238, 255, ${(0.52 * flash).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(220, 238, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(camPt.x, camPt.y, r, 0, Math.PI * 2);
      ctx.fill();

      const arm = 12 + flash * 14;
      ctx.strokeStyle = `rgba(255, 255, 250, ${(0.68 * flash).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(camPt.x - arm, camPt.y);
      ctx.lineTo(camPt.x + arm, camPt.y);
      ctx.moveTo(camPt.x, camPt.y - arm * 0.72);
      ctx.lineTo(camPt.x, camPt.y + arm * 0.72);
      ctx.stroke();
      ctx.restore();
    }
  });

  ctx.restore();
}

function drawPenoBoat(seconds) {
  // The canoe travels along the shore, with a much faster, small wave motion.
  const time = reducedMotion.matches ? 0 : seconds;
  const drift = time * Math.PI / 10;
  const swell = Math.sin(drift * 8);
  const x = 978 - 139*Math.cos(drift);
  const y = 367 + 6*Math.sin(drift) + 1.5*swell;
  const speed = Math.sin(drift);
  ctx.save();
  ctx.clip(boatMask,'evenodd');

  ctx.strokeStyle = '#d1e8f3';
  ctx.lineWidth = 1;
  for (let ripple=0; ripple<3; ripple++) {
    const distance = ripple*9;
    const center = x - speed*(33+distance);
    ctx.globalAlpha = .26-ripple*.06;
    ctx.beginPath();
    ctx.ellipse(center,y+distance*.21,43+distance*.58,2+ripple,0,0,Math.PI*2);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  ctx.translate(x,y);
  ctx.rotate(swell*.025);
  drawSprite('peno-fisherman',0,0);
  ctx.restore();
}

const ARENA_SLEEVE_SHADE = ctx.createLinearGradient(0, -11, 0, 11);
ARENA_SLEEVE_SHADE.addColorStop(0, '#491e03bb');
ARENA_SLEEVE_SHADE.addColorStop(.4, '#ffc24a22');
ARENA_SLEEVE_SHADE.addColorStop(1, '#491e03cc');
const ARENA_GIRL_CLIP = new Path2D(
  'M-29 0 H20 L23 53 L20 97 L54 111 V270 H-54 V109 L-29 97 L-26 53 Z'
);
const ARENA_SIDES = [-1, 1];

function arenaSign() {
  if (selectedLocation !== 'arena' || !ko?.landed) return null;
  // Victory takes priority in a Maslach mirror match.
  if (ko.winner.name === 'maslo') return 'win';
  return ko.loser.name === 'maslo' ? 'loss' : null;
}

// Sample the sweater knit from the torso for each moving sleeve segment.
function drawArenaSleeve(x, y, endX, endY) {
  const length = Math.hypot(endX - x, endY - y);
  const {image, sleeve} = sprites['arena-girl'];
  const w = image.naturalWidth, h = image.naturalHeight;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(endY - y, endX - x));
  roundRectPath(-10, -11, length + 20, 22, 10);
  ctx.clip();
  ctx.drawImage(image, sleeve.x * w, sleeve.y * h, sleeve.w * w, sleeve.h * h,
    -10, -11, length + 20, 22);
  ctx.fillStyle = ARENA_SLEEVE_SHADE;
  ctx.fillRect(-10, -11, length + 20, 22);
  ctx.restore();
}

function drawArenaGirl() {
  const x = 175, y = 520;
  const sign = arenaSign();
  if (!sign) {
    drawSprite('arena-girl', x, y);
    return;
  }

  const t = reducedMotion.matches ? 1 : Math.min(1, ko.layTicks / 34);
  const lift = t * t * (3 - 2 * t);
  const sway = reducedMotion.matches ? 0 : Math.sin(ko.layTicks * .13) * lift;
  const edge = 109 - 118 * lift;
  ctx.save();
  // Local origin at the crown. Keep the original hair, torso and legs between the sleeves.
  ctx.translate(x, y - 270);
  ctx.save();
  ctx.clip(ARENA_GIRL_CLIP);
  drawSprite('arena-girl', 0, 270);
  ctx.restore();

  // Bend both elbows outwards as the lower edge passes the shoulders.
  const tilt = -.065 * (1 - lift) + .035 * sway;
  const elbow = 45 + 26 * Math.sin(Math.PI * lift);
  const elbowY = 88 - 56 * lift;
  for (const side of ARENA_SIDES) {
    const wrist = side * 51;
    const wristY = edge + wrist * tilt + 7;
    drawArenaSleeve(side * 21 - 3, 60, side * elbow, elbowY);
    drawArenaSleeve(side * elbow, elbowY, wrist, wristY);
  }

  ctx.translate(0, edge);
  ctx.rotate(tilt);
  ctx.scale(1, .12 + .88 * Math.min(1, t * 3));
  ctx.fillStyle = '#452437';
  ctx.fillRect(-110, -82, 222, 86);
  ctx.fillStyle = '#fff2ce';
  ctx.fillRect(-108, -80, 216, 80);
  ctx.strokeStyle = '#cc3656';
  ctx.lineWidth = 2;
  ctx.strokeRect(-103, -75, 206, 70);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 34px Arial, sans-serif';
  ctx.fillStyle = '#342034';
  const won = sign === 'win';
  ctx.fillText(won ? 'Ванечка -' : 'От него', 0, -55, 190);
  ctx.fillStyle = '#c51e48';
  ctx.fillText(won ? 'Я твоя' : 'воняет!', 0, -22, won ? 126 : 190);
  ctx.font = 'bold 24px sans-serif';
  for (const side of ARENA_SIDES) {
    if (won) ctx.fillText('♥', side * 80, -23);
    for (let i = -2; i <= 1; i++) {
      roundRectPath(side * 51 + i * 4, -7 + Math.abs(i), 5, 12, 2);
      ctx.fillStyle = '#f6b18b';
      ctx.fill();
      ctx.strokeStyle = '#713828';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = '#c51e48';
  }
  ctx.restore();
}

function drawOzonRoom(seconds) {
  const t = reducedMotion.matches ? 0 : seconds;
  // Slow white TV flicker cycle + subtle shimmer
  const wave = 0.5 - 0.5 * Math.cos(t * 1.15);
  const shimmer = reducedMotion.matches ? 1 : (0.86 + 0.14 * Math.sin(t * 6.4));
  const glow = reducedMotion.matches ? 0.35 : Math.pow(wave, 1.35) * shimmer;

  ctx.save();
  if (glow > 0.02) {
    // Soft ambient white wash cast onto wallpaper around TV
    const bloom = ctx.createRadialGradient(1026, 165, 16, 1026, 165, 225);
    bloom.addColorStop(0, `rgba(244, 249, 255, ${(0.28 * glow).toFixed(3)})`);
    bloom.addColorStop(1, 'rgba(244, 249, 255, 0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(1026, 165, 225, 0, Math.PI * 2);
    ctx.fill();

    // Inner perspective TV glass quad
    ctx.beginPath();
    ctx.moveTo(950, 114);
    ctx.lineTo(1108, 57);
    ctx.lineTo(1108, 241);
    ctx.lineTo(950, 242);
    ctx.closePath();
    const screenGrad = ctx.createLinearGradient(950, 114, 1108, 241);
    screenGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.92 * glow).toFixed(3)})`);
    screenGrad.addColorStop(1, `rgba(228, 240, 255, ${(0.82 * glow).toFixed(3)})`);
    ctx.fillStyle = screenGrad;
    ctx.fill();
  }

  // Ginger guy standing beside TV thoughtfully poking the screen
  const guy = sprites['ozon-guy']?.image;
  if (guy) {
    const gx = 862;
    const gy = 140;
    const bob = reducedMotion.matches ? 0 : Math.sin(t * 1.6) * 0.7;
    const poke = reducedMotion.matches ? 0 : Math.max(0, Math.sin(t * 2.1)) * Math.pow(Math.max(0, Math.sin(t * 6.3)), 2);

    ctx.fillStyle = '#18100978';
    ctx.beginPath();
    ctx.ellipse(gx + 46, gy + 324, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.drawImage(guy, 0, 0, 92, 328, gx, gy + bob * 0.4, 92, 328);

    ctx.save();
    ctx.translate(gx + 91 + poke * 2.5, gy + 96 + bob * 0.4);
    ctx.rotate(-0.04 + poke * 0.08);
    ctx.drawImage(guy, 90, 64, 38, 64, -1, -32, 38, 64);
    ctx.restore();

    if (glow > 0.06) {
      const cast = ctx.createRadialGradient(965, 210, 4, 965, 210, 76);
      cast.addColorStop(0, `rgba(255, 255, 255, ${(0.18 * glow).toFixed(3)})`);
      cast.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = cast;
      ctx.beginPath();
      ctx.arc(965, 210, 76, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function draw(now) {
  if (!towerView.hidden) return;
  ctx.clearRect(0,0,1280,720);
  if (!running && !ko && !outro && stageScreen.hidden) return;
  const loc = LOCATIONS[selectedLocation];
  const [background, ...overlays] = loc.layers;

  ctx.save();
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawSprite(background.key, background.x, background.y);
  loc.drawAmbient(now/1000);
  for (const layer of overlays) drawSprite(layer.key, layer.x, layer.y);
  const w = loc.world;
  const spanW = w.maxX - w.minX;
  if (selectedLocation === 'park') {
    const t = reducedMotion.matches ? 0 : now / 1000;
    for (let i = 0; i < 22; i++) {
      const fallY = ((i * 109 + t * (28 + (i % 5) * 9)) % 720) + w.minY;
      const baseX = w.minX + ((i * 137 + t * (22 + (i % 4) * 7)) % spanW);
      const x = baseX + Math.sin(t * (1.2 + (i % 3) * 0.4) + i * 1.7) * 18;
      const fade = fallY > 650 ? Math.max(0, 1 - (fallY - 650) / 70) : 1;
      const spin = t * (1.8 + (i % 4) * 0.55) + i * 2.1;
      const scaleY = 0.35 + 0.65 * Math.abs(Math.cos(spin));
      const len = 5.5 + (i % 3) * 1.5;
      ctx.save();
      ctx.translate(x, fallY);
      ctx.rotate(Math.sin(spin * 0.7) * 0.9);
      ctx.scale(1, scaleY);
      ctx.globalAlpha = 0.76 * fade;
      ctx.fillStyle = PARK_LEAF_COLORS[i % PARK_LEAF_COLORS.length];
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(0, -len * 0.55, len, 0);
      ctx.quadraticCurveTo(0, len * 0.55, -len, 0);
      ctx.fill();
      ctx.restore();
    }
  } else {
    for(let i=0;i<20;i++) {
      const x=w.minX+(i*127+ticks*(.9+i%3*.4))%spanW;
      const y=w.minY+(i*109+ticks*(.43+i%5*.19))%680;
      ctx.fillStyle=loc.particles[i%2];
      ctx.fillRect(x,y,5,2);
    }
  }
  const elapsed=ticks-chase;
  if(loc.hasChase && chase>=0 && elapsed<204) {
    for(let i=0;i<2;i++) {
      const x=-130-i*130+elapsed*(8.1+i*.36);
      const frame=Math.floor(elapsed/5+i)%4;
      drawSprite('flint-'+(8100+i)+'-'+frame,x,480+i*16,1.58);
    }
  }
  const g = currentGround();
  const poses = renderPoses(now);
  for(const f of poses) {
    const air = Math.max(.45, 1 + f.y / 320);
    const walkAir = (!reducedMotion.matches && f.walkBlend) ? 1 - Math.abs(Math.sin(f.walkPhase || 0)) * 0.05 * f.walkBlend : 1;
    const rx = (f.action === 5150 ? 210 : 114) * bodyScale * air * walkAir;
    ctx.save();
    ctx.translate(f.x, g - 2);
    ctx.scale(1, .16);
    ctx.fillStyle = `rgba(14, 9, 5, ${(.32 * air * (walkAir || 1)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (!reducedMotion.matches) {
    for (const f of poses) {
      if (!f.dashTrail?.length) continue;
      for (const tr of f.dashTrail) {
        const t = tr.life / 4;
        ctx.save();
        ctx.translate(tr.x, g + tr.y);
        ctx.transform(1, 0, -0.10 * tr.dir, 1, 0, 0);
        ctx.scale(1.03, 0.99);
        ctx.translate(-tr.x, -(g + tr.y));
        ctx.globalAlpha = 0.34 * (t ** 1.25);
        drawFighter({ ...f, x: tr.x, y: tr.y, action: tr.action, time: tr.time, facing: tr.facing, dash: null }, true);
        ctx.restore();
      }
    }
  }
  const drawOrder = (outro?.phase === 'walk' && poses.length >= 2) ? [poses[1], poses[0]] : poses;
  for (const f of drawOrder) {
    if (!reducedMotion.matches && f.dash) {
      ctx.save();
      ctx.translate(f.x, g + f.y);
      ctx.transform(1, 0, -0.10 * f.dash.dir, 1, 0, 0);
      ctx.translate(-f.x, -(g + f.y));
      drawFighter(f);
      ctx.restore();
    } else {
      drawFighter(f);
    }
  }
  for(const spark of sparks) {
    const size=20+spark.age*4;
    ctx.strokeStyle=spark.blocked?'#a1c8ff':'#ffce79';
    ctx.lineWidth=8-spark.age/2;
    for(let i=0;i<7;i++) {
      const angle=i*2*Math.PI/7;
      ctx.beginPath();
      ctx.moveTo(spark.x+Math.cos(angle)*size*.38,spark.y+Math.sin(angle)*size*.38);
      ctx.lineTo(spark.x+Math.cos(angle)*size,spark.y+Math.sin(angle)*size);
      ctx.stroke();
    }
  }
  if (showHitboxes && (running || ko) && stageScreen.hidden) drawDebugBoxes(poses);
  ctx.restore();

  if ((running || ko) && overlay.hidden && stageScreen.hidden && introScreen.hidden && modeScreen.hidden) {
    drawHud(fighters[0],false);
    drawHud(fighters[1],true);
    drawClock();
  }
  if (outro && outro.fade > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${outro.fade.toFixed(3)})`;
    ctx.fillRect(0, 0, 1280, 720);
  }
}

// Smooth only the rendered positions. Health, animation and clocks always come from the host.
function renderPoses(now) {
  if (!guestBlend || !isOnlineGuest()) return fighters;
  const t = Math.max(0, (now - guestBlend.start) / (SNAPSHOT_INTERVAL * 1000 / 60));
  if (t >= 1) return fighters;
  return fighters.map((f, index) => {
    const from = guestBlend.from[index];
    return { ...f, x: from.x + (f.x - from.x) * t, y: from.y + (f.y - from.y) * t };
  });
}

function packFighter(f) {
  return {
    x: Math.round(f.x * 10) / 10,
    y: Math.round(f.y * 10) / 10,
    vy: Math.round(f.vy * 100) / 100,
    f: f.facing,
    hp: f.hp,
    a: f.action,
    pa: f.previousAction || 0,
    t: f.time,
    atk: f.attack,
    connected: f.connected,
    st: f.stun,
    blk: f.block ? 1 : 0,
    cr: f.crouch ? 1 : 0,
    d: f.dash ? f.dash.dir * f.dash.ticks : 0,
    wp: Math.round(f.walkPhase * 100) / 100,
    wb: Math.round(f.walkBlend * 100) / 100,
    wd: f.walkDir,
  };
}

const inRange = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const intInRange = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const isDirection = v => v === -1 || v === 1;
const isBit = v => v === 0 || v === 1;

function validFighterState(s, index) {
  const fighter = fighters[index];
  const [minX, maxX] = currentBounds();
  const hasAction = code => Number.isInteger(code) && Object.hasOwn(animations[fighter.name], code);
  return s && inRange(s.x, minX, maxX) && inRange(s.y, -720, 0) && inRange(s.vy, -50, 50)
    && isDirection(s.f) && intInRange(s.hp, 0, fighter.maxHp)
    && hasAction(s.a) && hasAction(s.pa) && intInRange(s.t, 0, 4000)
    && (s.atk === 0 || (s.atk === s.a && Object.hasOwn(damage, s.atk)))
    && typeof s.connected === 'boolean' && intInRange(s.st, 0, 13)
    && isBit(s.blk) && isBit(s.cr) && intInRange(s.d, -14, 14)
    && inRange(s.wp, 0, 10000) && inRange(s.wb, 0, 1) && isDirection(s.wd);
}

function validNetEvent(event) {
  switch (event?.e) {
    case 'swing': return typeof event.heavy === 'boolean';
    case 'hit':
      return typeof event.heavy === 'boolean' && typeof event.blocked === 'boolean'
        && inRange(event.x, -1280, 2560) && inRange(event.y, -720, 720);
    case 'chase':
    case 'koBounce': return true;
    case 'koLand': return typeof event.leftWon === 'boolean';
    case 'crowd': return typeof event.leftWon === 'boolean' && typeof event.draw === 'boolean';
    default: return false;
  }
}

function validSnapshot(msg) {
  if (!intInRange(msg.ticks, ticks, 3600) || !intInRange(msg.hitstop, 0, 9)
      || !intInRange(msg.chase, -1, msg.ticks)
      || !Array.isArray(msg.f) || msg.f.length !== 2
      || !validFighterState(msg.f[0], 0) || !validFighterState(msg.f[1], 1)) return false;
  if (msg.ev !== null && !(Array.isArray(msg.ev) && msg.ev.length <= 8 && msg.ev.every(validNetEvent))) return false;
  const [left, right] = msg.f;
  const ended = msg.ticks === 3600 || left.hp === 0 || right.hp === 0;
  const state = msg.ko;
  if (state === null) return !ko && (!ended || left.hp === right.hp);
  return state && ended && state.leftWon === (left.hp > right.hp)
    && left.hp !== right.hp && typeof state.landed === 'boolean'
    && typeof state.bounced === 'boolean' && intInRange(state.layTicks, 0, 120);
}

function validResult(msg) {
  return intInRange(msg.ticks, ticks, 3600)
    && (msg.ticks === 3600 || msg.leftHp === 0 || msg.rightHp === 0)
    && intInRange(msg.leftHp, 0, fighters[0].maxHp)
    && intInRange(msg.rightHp, 0, fighters[1].maxHp)
    && msg.draw === (msg.leftHp === msg.rightHp)
    && msg.leftWon === (msg.leftHp > msg.rightHp);
}

function applyFighterState(f, s) {
  f.x = s.x; f.y = s.y; f.vy = s.vy; f.facing = s.f;
  f.hp = s.hp; f.action = s.a; f.previousAction = s.pa || 0; f.time = s.t; f.attack = s.atk;
  f.connected = s.connected;
  f.stun = s.st; f.block = Boolean(s.blk); f.crouch = Boolean(s.cr);
  const dir = Math.sign(s.d);
  f.dash = dir ? { dir, ticks: Math.abs(s.d), back: dir !== s.f } : null;
  f.walkPhase = s.wp; f.walkBlend = s.wb; f.walkDir = s.wd;
}

function sendHostSnapshot(force = false) {
  if (!isOnlineHost() || !fighters) return;
  if (!force && netEvents.length === 0 && ++netFrame % SNAPSHOT_INTERVAL !== 0) return;
  const ev = netEvents.length ? netEvents.splice(0) : null;
  online?.sendNet({
    k: 'st',
    ticks,
    hitstop,
    chase,
    ko: ko ? { leftWon: ko.leftWon, landed: ko.landed, bounced: ko.bounced, layTicks: ko.layTicks } : null,
    f: [packFighter(fighters[0]), packFighter(fighters[1])],
    ev,
  });
}

function sendGuestInput(force = false) {
  if (!isOnlineGuest() || !running) return;
  const inp = localInputState();
  const sig = `${inp.h}|${inp.u?1:0}|${inp.d?1:0}|${inp.blk?1:0}`;
  guestInputKeepalive++;
  if (!force && sig === guestLastInputSig && guestInputKeepalive < 4) return;
  guestLastInputSig = sig;
  guestInputKeepalive = 0;
  online?.sendNet({ k: 'inp', h: inp.h, u: inp.u, d: inp.d, blk: inp.blk });
}

function triggerDashDir(f, dir) {
  if (!f || !running || f.attack || f.stun || f.landingLag || f.y || f.crouch || f.dash || f.knockdown) return;
  const back = dir !== f.facing;
  const total = back ? 9 : 10;
  f.dash = { dir, ticks: total, total, back };
  audio.playDash(back, f.name);
  if (isOnlineHost()) netEvents.push({ e:'dash', back, fighter: f.name });
  f.vy = back ? -3.4 : -3.0;
}

function tryDash(f, code) {
  if (!f || !running) return;
  const isLeft = code === 'ArrowLeft';
  if (!isLeft && code !== 'ArrowRight') return;
  const lastTap = isLeft ? lastLeftTap : lastRightTap;
  if (ticks - lastTap <= 16) {
    const dir = isLeft ? -1 : 1;
    if (isOnlineGuest()) online?.sendNet({ k: 'dash', dir });
    else triggerDashDir(f, dir);
  }
  if (isLeft) lastLeftTap = ticks;
  else lastRightTap = ticks;
}

const controls = new Set([...Object.keys(limbKeys),'Space','ArrowLeft','ArrowRight','ArrowDown','ArrowUp']);
let pending = null;
addEventListener('keydown', event => {
  if (window.fightStory?.handleKey(event)) return;
  if (window.fightArkhangel?.handleKey(event)) return;
  if (!introScreen.hidden && (event.code === 'Enter' || event.code === 'Space')) {
    event.preventDefault();
    introStart.click();
    return;
  }
  if (!modeScreen.hidden) {
    if (event.code === 'ArrowLeft' || event.code === 'ArrowUp') {
      event.preventDefault();
      selectModeIdx((modeSel - 1 + modeCards.length) % modeCards.length);
      return;
    }
    if (event.code === 'ArrowRight' || event.code === 'ArrowDown') {
      event.preventDefault();
      selectModeIdx((modeSel + 1) % modeCards.length);
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      const active = document.activeElement;
      (active && modeScreen.contains(active) ? active : modeChoices[modeSel]).click();
    }
    return;
  }
  if (!stageScreen.hidden && (event.code === 'Space' || event.code === 'Enter')) {
    event.preventDefault();
    if (mode !== 'online') stageAdvance?.();
    return;
  }
  if (event.code === 'Escape' && !overlay.hidden && (overlayStep === 'location' || mode === 'online')) {
    event.preventDefault();
    backBtn.click();
    return;
  }
  const bonusEndVisible = !document.getElementById('bonus-end')?.hidden;
  if (event.code === 'Escape' && (!stageScreen.hidden || running || Boolean(ko) || bonusEndVisible || (mode === 'tournament' && (overlayStep === 'intermission' || overlayStep === 'continue' || overlayStep === 'victory'))) && overlayStep !== 'location' && introScreen.hidden && modeScreen.hidden) {
    event.preventDefault();
    exitArenaToMenu();
    return;
  }
  if (event.code === 'KeyH' && !event.repeat && (running || ko)) {
    showHitboxes = !showHitboxes;
    return;
  }
  if (!running || !controls.has(event.code)) return;
  event.preventDefault();
  keys.add(event.code);
  if (isOnlineGuest()) sendGuestInput(true);
  if (!event.repeat && limbKeys[event.code]) {
    if (isOnlineGuest()) online?.sendNet({ k: 'atk', limb: limbKeys[event.code] });
    else pending = { limb: limbKeys[event.code], until: ticks + 10 };
  }
  if (!event.repeat) tryDash(isOnlineGuest() ? fighters[1] : fighters[0], event.code);
});
addEventListener('keyup',event => {
  keys.delete(event.code);
  if (isOnlineGuest()) sendGuestInput(true);
});
function clearInputs(localOnly = false) {
  keys.clear();
  pointers.clear();
  pending=null;
  lastLeftTap = -99;
  lastRightTap = -99;
  if (!localOnly) {
    if (fighters) for (const f of fighters) { f.dash = null; if (f.dashTrail) f.dashTrail.length = 0; }
    remotePending = null;
    remoteInput = { h:0, u:false, d:false, blk:false };
  }
  document.querySelectorAll('.held').forEach(button=>button.classList.remove('held'));
  if (isOnlineGuest() && running) sendGuestInput(true);
}
addEventListener('blur', () => clearInputs(isOnlineMatch()));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenSince = Date.now();
    clearInputs(isOnlineMatch());
  } else {
    checkMatchConnection();
    hiddenSince = null;
  }
});

function peerSilenceMs() {
  return Date.now() - (isOnlineGuest() ? lastSnapshotAt : lastPeerInputAt);
}

function checkMatchConnection() {
  if (!isOnlineMatch()) return;
  if (hiddenSince !== null && Date.now() - hiddenSince >= MATCH_TIMEOUT_MS) {
    online.abortMatch('Бой прерван из-за долгого отсутствия');
    return;
  }
  // The host receives no input before GO or during KO.
  if (isOnlineHost() && !running) return;
  const silence = peerSilenceMs();
  if (silence >= MATCH_TIMEOUT_MS) {
    online.abortMatch('Связь с соперником потеряна');
  } else if (isOnlineHost() && silence >= INPUT_EXPIRY_MS) {
    remotePending = null;
    remoteInput = { h:0, u:false, d:false, blk:false };
  }
}
for(const button of document.querySelectorAll('[data-key]')) {
  const code=button.dataset.key;
  button.addEventListener('pointerdown',event=>{
    if (!running) return;
    button.setPointerCapture(event.pointerId);
    button.classList.add('held');
    pointers.set(event.pointerId,code);
    if (isOnlineGuest()) sendGuestInput(true);
    if(limbKeys[code]) {
      if (isOnlineGuest()) online?.sendNet({ k: 'atk', limb: limbKeys[code] });
      else pending={limb:limbKeys[code],until:ticks+10};
    }
    tryDash(isOnlineGuest() ? fighters[1] : fighters[0], code);
  });
  const release=event=>{
    pointers.delete(event.pointerId);
    if (!held(code)) button.classList.remove('held');
    if (isOnlineGuest()) sendGuestInput(true);
  };
  for (const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event,release);
}

let last=0;
let remainder=0;
function loop(now) {
  try {
    const bonusActive = Boolean(window.fightBonus?.isActive());
    checkMatchConnection();
    remainder+=Math.min(now-(last||now),70);
    last=now;
    while(remainder>=1000/60) {
      remainder-=1000/60;
      try {
        if (document.hidden) continue;
        if (bonusActive) {
          if (hitstop > 0) { hitstop--; continue; }
          if (!window.fightBonus.isFinished() && pending) {
            pending = consumeAttack(fighters[0], pending, localInputState());
          }
          ticks++;
          window.fightBonus.update(bonusDeps());
          continue;
        }
        tickTournamentOverlay();
        if (isOnlineGuest()) {
          if (running || ko) {
            sparks = sparks.filter(spark => ++spark.age < 13);
            if (running) sendGuestInput();
            updateCamera();
          }
          continue;
        }
        if (hitstop > 0) {
          hitstop--;
          sparks = sparks.filter(spark => ++spark.age < 13);
          updateCamera();
          sendHostSnapshot();
          continue;
        }
        if (ko) {
          if (ko.slowTicks > 0) {
            ko.slowTicks--;
            if (ko.slowTicks % 3 === 0) updateKo();
          } else {
            updateKo();
          }
          sendHostSnapshot();
          continue;
        }
        if (outro) {
          updateOutro();
          continue;
        }
        if(!running) continue;
        if (pending) pending = consumeAttack(fighters[0], pending, localInputState());
        if (isOnlineHost() && remotePending) {
          remotePending = consumeAttack(fighters[1], remotePending, remoteInput);
        }
        update();
        sendHostSnapshot(!running);
      } catch(e) { if(window.__errs)window.__errs.push(String(e.stack||e)); }
    }
    if (bonusActive) {
      window.fightBonus.draw(ctx, bonusDeps(), now);
    } else {
      tickCountdown(now);
      draw(now);
    }
  } catch(e) { if(window.__errs)window.__errs.push(String(e.stack||e)); }
  requestAnimationFrame(loop);
}

function clearStageScreen() {
  towerTimers.forEach(clearTimeout);
  towerTimers = [];
  clearTimeout(stageTimer);
  clearTimeout(stageCueTimer);
  stageTimer = 0;
  stageCueTimer = 0;
  stageAdvance = null;
  countdownStep = -1;
  countdownBase = 0;
  countdownEl.className = 'countdown';
  countdownEl.textContent = '';
  countdownEl.hidden = true;
  stageScreen.hidden = true;
  stageScreen.classList.remove('showing-tower');
  towerView.hidden = true;
  vsView.hidden = true;
}

function countdownShow(text, extra) {
  countdownEl.textContent = text;
  countdownEl.className = 'countdown' + (extra ? ' ' + extra : '');
  countdownEl.classList.remove('trigger');
  void countdownEl.offsetWidth;
  countdownEl.classList.add('trigger');
}

function countdownActive() {
  return countdownStep >= 0;
}

const COUNTDOWN_STEP_MS = 850;
function tickCountdown(now) {
  if (!countdownActive()) return;
  if (!countdownBase) countdownBase = now;
  const elapsed = Math.max(0, now - countdownBase);
  const raw = Math.floor(elapsed / COUNTDOWN_STEP_MS);
  if (raw >= 3) {
    // The guest waits for GO or the first valid host snapshot.
    if (isOnlineGuest()) return;
    if (isOnlineHost()) online?.sendGo();
    beginMatch();
    return;
  }
  if (raw !== countdownStep) {
    countdownStep = raw;
    countdownShow(String(3 - raw), raw === 2 ? 'count--one' : '');
    audio.playCountdownDrum(raw);
  }
}

function showCountdown() {
  clearTimeout(stageTimer);
  stageTimer = 0;
  stageAdvance = null;
  stageScreen.classList.remove('showing-tower');
  towerView.hidden = true;
  vsView.hidden = true;
  countdownBase = 0;
  countdownStep = 0;
  stageScreen.appendChild(countdownEl);
  stageScreen.hidden = false;
  countdownEl.hidden = false;
  countdownShow('3', '');
  audio.playCountdownDrum(0);
  syncMatchupText();
}

function beginMatch() {
  clearStageScreen();
  clearInputs();
  reset();
  overlay.hidden = true;
  running = true;
  audio.playFightGong();
  syncMatchupText();
}

function showVsSplash() {
  clearStageScreen();
  const [leftSpec, rightSpec] = selected.map(id => ROSTER[id]);
  vsLeft.querySelector('img').src = leftSpec.thumb;
  vsLeft.querySelector('.vs-name').textContent = leftSpec.name.toUpperCase();
  vsRight.querySelector('img').src = rightSpec.thumb;
  vsRight.querySelector('.vs-name').textContent = rightSpec.name.toUpperCase();
  vsSub.textContent = mode === 'tournament'
    ? `Этап ${tournament.stage} / ${tournament.opponents.length}`
    : mode === 'online'
      ? `${onlineSideNick(0)} vs ${onlineSideNick(1)} · ${LOCATIONS[selectedLocation].name}`
      : mode === 'training' ? 'Тренировка · груша не отвечает' : 'Свободный бой';
  vsView.hidden = false;
  stageScreen.hidden = false;
  syncMatchupText();
  audio.playUiDrum(true);
  stageAdvance = mode === 'online' ? null : showCountdown;
  stageTimer = setTimeout(showCountdown, 1300);
}

function showTowerScreen(afterVictory = false) {
  clearStageScreen();
  const hero = ROSTER[tournament.hero || selected[0]];
  const opps = tournament.opponents;
  const r = tournament.active ? tournament.stage - 1 : 0;
  towerView.querySelector('.tower-title').textContent = `${hero.name} против всех`;
  towerStack.textContent = '';
  towerStack.style.transform = 'translateY(0px)';
  opps.forEach((oppId, idx) => {
    const opp = ROSTER[oppId];
    const rung = document.createElement('div');
    rung.className = 'tower-rung' + (idx < r - Number(afterVictory) ? ' is-done' : idx === r - Number(afterVictory) ? ' is-next' : '');
    rung.dataset.stageIndex = idx;

    const oppImg = document.createElement('img');
    oppImg.width = 40;
    oppImg.height = 40;
    oppImg.src = opp.thumb;
    oppImg.alt = '';
    const oppName = document.createElement('strong');
    oppName.textContent = opp.name;

    const state = document.createElement('span');
    state.className = 'tower-state';
    const stageName = idx === opps.length - 1 ? 'Финал' : `Бой ${idx + 1}`;
    state.textContent = afterVictory && idx === r - 1 ? 'ПОБЕДА' : idx < r ? '✓ Повержен' : idx === r && !afterVictory ? `▶ ${stageName}` : stageName;

    const details = document.createElement('div');
    details.className = 'tower-details';
    details.append(oppName, state);
    const number = document.createElement('span');
    number.className = 'tower-number';
    number.textContent = String(idx + 1).padStart(2, '0');
    rung.append(oppImg, details, number);
    towerStack.prepend(rung);
  });
  towerView.hidden = false;
  stageScreen.hidden = false;
  stageScreen.classList.add('showing-tower');
  const activeRung = towerStack.querySelector(`[data-stage-index="${r}"]`);
  const previousRung = afterVictory ? activeRung?.nextElementSibling : activeRung;
  if (activeRung && previousRung) {
    const marker = document.createElement('img');
    marker.className = 'tower-hero';
    marker.src = hero.thumb;
    marker.alt = `Игрок: ${hero.name}`;
    towerStack.append(marker);
    // Center the previous fight before the camera follows the next rung.
    const startY = previousRung.offsetTop + previousRung.offsetHeight / 2;
    const endY = activeRung.offsetTop + activeRung.offsetHeight / 2;
    const origin = Math.min(0, towerStack.parentElement.clientHeight / 2 - startY);
    towerStack.style.transition = 'none';
    towerStack.style.transform = `translateY(${origin}px)`;
    void towerStack.offsetHeight;
    towerStack.style.transition = '';
    marker.style.top = `${startY}px`;
    if (afterVictory) {
      const step = startY - endY;
      towerTimers.push(setTimeout(() => {
        previousRung.classList.remove('is-next');
        previousRung.classList.add('is-done');
        marker.style.transform = `translateY(calc(-50% - ${step}px))`;
      }, 350));
      towerTimers.push(setTimeout(() => {
        towerStack.style.transform = `translateY(${origin + step}px)`;
      }, 540));
      towerTimers.push(setTimeout(() => {
        activeRung.classList.add('is-next');
        activeRung.querySelector('.tower-state').textContent = r === opps.length - 1 ? '▶ Финал' : `▶ Бой ${r + 1}`;
        stageAdvance = showCountdown;
      }, 1650));
    } else {
      const topRung = activeRung.previousElementSibling;
      const step = topRung ? activeRung.offsetTop - topRung.offsetTop : activeRung.offsetHeight;
      const status = activeRung.querySelector('.tower-state');
      activeRung.classList.remove('is-next');
      status.textContent = `Бой ${r + 1}`;
      towerStack.style.transition = 'none';
      marker.style.transition = 'none';
      towerStack.style.transform = `translateY(${origin + step}px)`;
      marker.style.transform = `translateY(calc(-50% + ${step * 2}px))`;
      marker.style.opacity = '0';
      void towerStack.offsetWidth;
      towerStack.style.transition = '';
      marker.style.transition = '';
      towerTimers.push(setTimeout(() => {
        towerStack.style.transform = `translateY(${origin}px)`;
      }, 250));
      towerTimers.push(setTimeout(() => {
        marker.classList.add('is-entering');
        marker.style.opacity = '1';
        marker.style.transform = 'translateY(-50%)';
      }, 1150));
      towerTimers.push(setTimeout(() => {
        marker.classList.remove('is-entering');
        activeRung.classList.add('is-next');
        status.textContent = r === opps.length - 1 ? '▶ Финал' : `▶ Бой ${r + 1}`;
        stageAdvance = showCountdown;
      }, 1850));
    }
  }
  syncMatchupText();
  audio.playUiDrum(false);
  stageCueTimer = setTimeout(() => audio.playUiDrum(true), 520);
  stageAdvance = null;
  stageTimer = setTimeout(showCountdown, 7000);
}

stageScreen.addEventListener('click', () => stageAdvance?.());

function syncSoundUi() {
  const on = !audio.isMuted();
  soundToggle.setAttribute('aria-pressed', String(on));
  soundToggle.querySelector('.sound-wave').toggleAttribute('hidden', !on);
  soundToggle.querySelector('.sound-mute').toggleAttribute('hidden', on);
  soundToggle.querySelector('.sound-label').textContent = on ? 'Звук' : 'Без звука';
}

function unlockAudio() {
  audio.unlock();
  syncMatchupText(true);
}

exitFightBtn?.addEventListener('click', exitArenaToMenu);
document.getElementById('bonus-finale')?.addEventListener('click', () => {
  const endEl = document.getElementById('bonus-end');
  if (endEl) endEl.hidden = true;
  window.fightBonus?.stop();
  window.fightArkhangel?.start({
    credits: true,
    onRetry: () => startBonusMode(fighters[0]?.name || selected[0] || 'flint', { autoCredits: bonusAutoCredits }),
    onMenu: exitArenaToMenu,
  });
});
document.getElementById('bonus-retry')?.addEventListener('click', () => startBonusMode(fighters[0]?.name || selected[0] || 'flint', { autoCredits: bonusAutoCredits }));
document.getElementById('bonus-menu')?.addEventListener('click', exitArenaToMenu);

soundToggle.addEventListener('click', () => {
  audio.toggleMute();
  audio.setLocation(window.fightBonus?.isActive() ? 'peno' : selectedLocation);
  syncSoundUi();
});

for (const ev of ['pointerdown', 'keydown']) {
  addEventListener(ev, unlockAudio, { once: true });
}

backBtn.addEventListener('click', () => {
  clearInputs();
  if (mode === 'tournament') { endTournamentSession(); return; }
  if (mode === 'online') {
    if (overlayStep === 'rematch') {
      overlayStep = 'fighter';
      online?.finishMatchToLobby();
      syncModeUi();
      syncMatchupText();
      return;
    }
    if (isOnlineSelect()) {
      online?.abortMatch('');
      return;
    }
    if (onlineState.phase === 'incoming') {
      onlineDecline.click();
      return;
    }
    if (onlineState.phase === 'outgoing' || onlineState.phase.startsWith('invite_')) {
      onlineCancel.click();
      return;
    }
    online?.leave();
    overlay.hidden = true;
    overlayStep = 'fighter';
    modeScreen.hidden = false;
    syncMatchupText();
    selectModeIdx(modeSel);
    return;
  }
  if (overlayStep === 'location') {
    overlayStep = 'fighter';
    syncModeUi();
    syncMatchupText();
    return;
  }
  overlay.hidden = true;
  overlayStep = 'fighter';
  modeScreen.hidden = false;
  syncMatchupText();
  selectModeIdx(modeSel);
});

introStart.addEventListener('click', () => {
  clearInputs();
  introScreen.hidden = true;
  modeScreen.hidden = false;
  syncAccessibilityLocks();
  selectModeIdx(modeSel);
});

function renderOnlineLobby(state) {
  const prev = onlineState;
  onlineState = state;
  if (!onlineLobby) return;
  const phaseChanged = state.phase !== prev.phase;
  if (phaseChanged || state.status === 'idle') {
    clearTimeout(nickSyncTimer);
    nickSyncTimer = 0;
    onlineHint.textContent = '';
  }
  if (state.phase === 'fighting' || state.phase === 'finished') return;
  if (state.phase === 'select') {
    if (phaseChanged || prev.match?.selfFighter !== state.match.selfFighter ||
        prev.match?.selfReady !== state.match.selfReady || prev.match?.peerReady !== state.match.peerReady) {
      syncModeUi();
    }
    return;
  }
  onlineDot.className = 'online-dot' + (state.status !== 'idle' ? ` is-${state.status}` : '');
  const relays = typeof state.relayCount === 'number' ? `релеев: ${state.relayCount} · ` : '';
  const statusText = state.status === 'error' ? state.error
    : state.status === 'connecting' ? 'Подключение к P2P-сети…'
    : state.status === 'connected' ? `P2P-комната · ${relays}пиров: ${state.peerCount}`
    : 'Отключено';
  if (onlineStatus.textContent !== statusText) onlineStatus.textContent = statusText;
  onlineRetry.hidden = state.status !== 'error';
  if (state.phase !== 'invite_nick' && !nickSyncTimer &&
      (document.activeElement !== onlineNick || phaseChanged) && onlineNick.value !== state.nick) {
    onlineNick.value = state.nick;
  }
  onlineReady.checked = state.looking;
  onlineReady.disabled = state.phase !== 'lobby';
  if (state.notice && state.notice !== prev.notice) onlineHint.textContent = state.notice;

  const isIncoming = state.phase === 'incoming' && Boolean(state.match);
  const isOutgoing = state.phase === 'outgoing' && Boolean(state.match);
  const isInviteWait = state.phase === 'invite_wait';
  const isInviteNick = state.phase === 'invite_nick';
  const isInviteJoin = state.phase === 'invite_join';
  const isInvitePhase = isInviteWait || isInviteNick || isInviteJoin;

  onlineLobby.classList.toggle('is-invite-mode', isInvitePhase);
  if (onlineListWrap) onlineListWrap.hidden = isInvitePhase;
  if (onlineToggle) onlineToggle.hidden = isInvitePhase;
  onlineCopyLink.hidden = isInvitePhase;
  onlineCopyLink.disabled = state.phase !== 'lobby';
  onlineNick.readOnly = state.phase !== 'lobby' && !isInviteNick;

  onlineInvite.hidden = !isIncoming && !isOutgoing && !isInvitePhase;
  const inviteUrl = isInviteWait && state.inviteCode ? buildInviteUrl(state.inviteCode) : '';
  if (onlineInviteUrl) {
    onlineInviteUrl.hidden = !inviteUrl;
    if (onlineInviteUrl.value !== inviteUrl) onlineInviteUrl.value = inviteUrl;
  }
  if (onlineJoinInvite) onlineJoinInvite.hidden = !isInviteNick;
  if (onlineRecopyLink) onlineRecopyLink.hidden = !isInviteWait;
  onlineAccept.hidden = onlineDecline.hidden = !isIncoming;
  onlineCancel.hidden = !isOutgoing && !isInvitePhase;
  if (phaseChanged) {
    onlineInviteText.textContent = isIncoming ? `Игрок ${state.match.nick} #${state.match.tag} предложил вам бой`
      : isOutgoing ? `Ожидаем ответ от ${state.match.nick} #${state.match.tag}…`
      : isInviteWait ? 'Приглашение создано — ждём соперника по ссылке…'
      : isInviteNick ? 'Тебя пригласили на бой — введи ник, чтобы войти'
      : isInviteJoin ? 'Подключаемся к бою по приглашению…' : '';
  }

  if (!isInvitePhase) renderOnlinePlayers(state);
  if (mode === 'online' && !running && !ko && stageScreen.hidden && phaseChanged) {
    syncModeUi();
    syncMatchupText(overlayStep === 'rematch');
  }
  if (phaseChanged && state.status !== 'idle') {
    // Let synchronous match events finish restoring the overlay before moving focus.
    queueMicrotask(() => {
      if (mode !== 'online' || onlineState.phase !== state.phase || overlay.hidden) return;
      if (isIncoming) onlineAccept.focus();
      else if (isInviteWait) onlineInviteUrl.focus();
      else if (isOutgoing || isInviteJoin) onlineCancel.focus();
      else if (isInviteNick || !state.nick) onlineNick.focus();
      else onlineReady.focus();
    });
  }
}

let playerListKey = '';
function renderOnlinePlayers(state) {
  const canChallenge = state.phase === 'lobby' && state.status === 'connected';
  const key = state.looking ? JSON.stringify([canChallenge, state.nick, state.tag, state.searchingPeers]) : 'off';
  if (key === playerListKey) return;
  playerListKey = key;
  const focusedPeer = document.activeElement?.dataset?.peerId;
  onlinePlayers.textContent = '';
  if (!state.looking) {
    onlineCount.textContent = '0';
    const empty = document.createElement('li');
    empty.className = 'online-empty';
    empty.textContent = 'Поставь галочку «Ищу бой», чтобы увидеть других игроков и появиться в списке';
    onlinePlayers.append(empty);
  } else {
    onlineCount.textContent = String(1 + state.searchingPeers.length);
    const buildName = (name, tag) => {
      const span = document.createElement('span');
      span.className = 'online-player-name';
      span.append(document.createTextNode(name));
      if (tag) {
        const idSpan = document.createElement('span');
        idSpan.className = 'online-player-id';
        idSpan.textContent = ` #${tag}`;
        span.append(idSpan);
      }
      return span;
    };

    const selfLi = document.createElement('li');
    selfLi.className = 'online-player is-self';
    const selfBadge = document.createElement('span');
    selfBadge.className = 'online-player-badge';
    selfBadge.textContent = 'ТЫ';
    selfLi.append(buildName(state.nick, state.tag), selfBadge);
    onlinePlayers.append(selfLi);

    for (const peer of state.searchingPeers) {
      const li = document.createElement('li');
      li.className = 'online-player is-peer';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'online-player-btn';
      btn.dataset.peerId = peer.id;
      btn.disabled = !canChallenge;
      btn.title = `Предложить бой ${peer.nick}`;
      const badgeEl = document.createElement('span');
      badgeEl.className = 'online-player-badge';
      badgeEl.textContent = 'ВЫЗВАТЬ';
      btn.append(buildName(peer.nick, peer.tag), badgeEl);
      btn.addEventListener('click', () => {
        if (nickSyncTimer) commitOnlineNick();
        if (!onlineState.nick) {
          onlineNick.focus();
          return;
        }
        onlineHint.textContent = '';
        online.challenge(peer.id, selected[0] || 'urban');
      });
      li.append(btn);
      onlinePlayers.append(li);
    }
    if (!state.searchingPeers.length) {
      const empty = document.createElement('li');
      empty.className = 'online-empty';
      empty.textContent = 'Пока больше никого в поиске — ждём других игроков в комнате…';
      onlinePlayers.append(empty);
    }
  }

  if (focusedPeer && canChallenge) {
    const buttons = onlinePlayers.querySelectorAll('button');
    const target = Array.from(buttons).find(btn => btn.dataset.peerId === focusedPeer);
    (target || onlineReady).focus({ preventScroll: true });
  }
}

let nickSyncTimer = 0;
function commitOnlineNick() {
  clearTimeout(nickSyncTimer);
  nickSyncTimer = 0;
  if (onlineState.phase === 'lobby') online.setProfile({ nick: onlineNick.value });
}

if (online && onlineLobby) {
  online.configure({ fighters: Object.keys(ROSTER), arenas: Object.keys(LOCATIONS) });
  online.subscribe(renderOnlineLobby);
  online.onEvent(evt => {
    if (mode !== 'online') return;
    if (evt.type === 'incoming') {
      audio.playUiDrum(true);
    } else if (evt.type === 'enter_select' && evt.match) {
      if (!Object.hasOwn(LOCATIONS, evt.match.arena) || !Object.hasOwn(ROSTER, evt.match.selfFighter)) {
        online.abortMatch('Неизвестный боец или арена');
        return;
      }
      selectedLocation = evt.match.arena;
      const selfPick = evt.match.selfFighter;
      if (evt.match.role === 'host') selected[0] = selfPick;
      else selected[1] = selfPick;
      audio.setLocation(selectedLocation);
      overlayStep = 'fighter';
      overlay.hidden = false;
      syncModeUi();
      syncMatchupText();
      mkGrid.querySelector('.mk-card.is-p1')?.focus();
    } else if (evt.type === 'start') {
      if (!Object.hasOwn(ROSTER, evt.hostFighter) || !Object.hasOwn(ROSTER, evt.guestFighter)
          || !Object.hasOwn(LOCATIONS, evt.arena)) {
        online.abortMatch('Некорректные данные боя');
        return;
      }
      selected[0] = evt.hostFighter;
      selected[1] = evt.guestFighter;
      selectedLocation = evt.arena;
      hiddenSince = document.hidden ? Date.now() : null;
      audio.setLocation(selectedLocation);
      clearStageScreen();
      clearInputs();
      reset();
      overlay.hidden = true;
      overlayStep = 'fighter';
      showVsSplash();
    } else if (evt.type === 'go') {
      if (isOnlineGuest() && !running && !ko && overlay.hidden) {
        beginMatch();
      }
    } else if (evt.type === 'aborted') {
      clearStageScreen();
      clearInputs();
      running = false;
      ko = null;
      hitstop = 0;
      overlayStep = 'fighter';
      overlay.hidden = false;
      reset();
      syncModeUi();
      syncMatchupText();
      if (evt.notice) onlineHint.textContent = evt.notice;
    }
  });
  online.onNet(msg => {
    if (!msg || typeof msg !== 'object' || !isOnlineMatch()) return;
    if (isOnlineHost()) {
      if (!running) return;
      if (msg.k === 'inp') {
        if (!(msg.h === 0 || isDirection(msg.h)) || typeof msg.u !== 'boolean'
            || typeof msg.d !== 'boolean' || typeof msg.blk !== 'boolean') return;
        lastPeerInputAt = Date.now();
        remoteInput = { h: msg.h, u: msg.u, d: msg.d, blk: msg.blk };
      } else if (msg.k === 'atk' && Object.values(limbKeys).includes(msg.limb)) {
        remotePending = { limb: msg.limb, until: ticks + 10 };
      } else if (msg.k === 'dash' && isDirection(msg.dir)) {
        triggerDashDir(fighters[1], msg.dir);
      }
    } else if (isOnlineGuest()) {
      if (msg.k === 'st' && validSnapshot(msg)) {
        if (!running && !ko && overlay.hidden && !stageScreen.hidden) beginMatch();
        const now = performance.now();
        guestBlend = msg.hitstop || peerSilenceMs() >= INPUT_EXPIRY_MS ? null : {
          start: now,
          from: renderPoses(now).map(({ x, y }) => ({ x, y })),
        };
        lastSnapshotAt = Date.now();
        ticks = msg.ticks;
        hitstop = msg.hitstop;
        chase = msg.chase;
        applyFighterState(fighters[0], msg.f[0]);
        applyFighterState(fighters[1], msg.f[1]);
        if (msg.ko) {
          const winner = msg.ko.leftWon ? fighters[0] : fighters[1];
          const loser = msg.ko.leftWon ? fighters[1] : fighters[0];
          ko = { winner, loser, leftWon: msg.ko.leftWon, vx: 0, landed: msg.ko.landed, bounced: msg.ko.bounced, layTicks: msg.ko.layTicks };
          if (running) {
            running = false;
            clearInputs();
            syncAccessibilityLocks();
          }
        }
        if (Array.isArray(msg.ev)) {
          for (const e of msg.ev) {
            if (e.e === 'swing') audio.playSwing(Boolean(e.heavy), e.fighter || null);
            else if (e.e === 'hit') {
              sparks.push({ x: e.x, y: e.y, age: 0, blocked: Boolean(e.blocked) });
              audio.playHit(Boolean(e.heavy), Boolean(e.blocked), e.fighter || null);
              if (e.heavy && !e.blocked) triggerParkFlashes(2);
            } else if (e.e === 'chase') audio.playChase();
            else if (e.e === 'dash') audio.playDash(Boolean(e.back), e.fighter || null);
            else if (e.e === 'koBounce') audio.playBodyBounce(e.fighter || null);
            else if (e.e === 'koLand') { audio.playBodySlam(e.fighter || null); if (!e.leftWon) audio.playVictoryGong(); else audio.playDrawDrum(); }
            else if (e.e === 'crowd') audio.playCrowdOutcome(!e.draw && !e.leftWon, Boolean(e.draw));
          }
        }
      } else if (msg.k === 'end' && validResult(msg)) {
        clearStageScreen();
        running = false;
        ko = null;
        hitstop = 0;
        ticks = msg.ticks;
        fighters[0].hp = msg.leftHp;
        fighters[1].hp = msg.rightHp;
        clearInputs();
        finishMatch(fighters[0], fighters[1], msg.draw, msg.leftWon);
      }
    }
  });
  onlineAccept?.addEventListener('click', () => {
    unlockAudio();
    onlineHint.textContent = '';
    online.acceptChallenge(Object.keys(LOCATIONS), selected[1] || 'brick');
  });
  onlineDecline?.addEventListener('click', () => {
    onlineHint.textContent = '';
    online.declineChallenge();
  });
  onlineCancel?.addEventListener('click', () => {
    onlineHint.textContent = '';
    if (onlineState.phase === 'outgoing') online.cancelChallenge();
    else online.cancelInvite();
  });
  onlineCopyLink?.addEventListener('click', () => {
    if (onlineState.phase !== 'lobby') return;
    if (!onlineNick.value.trim()) {
      onlineHint.textContent = 'Сначала введи ник';
      onlineNick.focus();
      return;
    }
    commitOnlineNick();
    const code = online.createInvite(Object.keys(LOCATIONS), selected[0] || 'urban');
    copyInviteLink(code);
  });
  onlineRecopyLink?.addEventListener('click', () => copyInviteLink(onlineState.inviteCode));
  onlineInviteUrl?.addEventListener('focus', () => onlineInviteUrl.select());
  onlineInviteUrl?.addEventListener('click', () => onlineInviteUrl.select());
  onlineJoinInvite?.addEventListener('click', () => {
    unlockAudio();
    const trimmed = onlineNick.value.replace(/\s+/g, ' ').trim().slice(0, 24);
    if (!trimmed) {
      onlineHint.textContent = 'Сначала введи ник';
      onlineNick.focus();
      return;
    }
    onlineHint.textContent = '';
    online.confirmInviteNick(trimmed);
  });
  onlineNick.addEventListener('input', () => {
    clearTimeout(nickSyncTimer);
    const trimmed = onlineNick.value.replace(/\s+/g, ' ').trim().slice(0, 24);
    if (trimmed) onlineHint.textContent = '';
    else if (onlineReady.checked) onlineHint.textContent = 'Введи ник, чтобы искать бой';
    if (onlineState.phase !== 'lobby') return;
    nickSyncTimer = setTimeout(commitOnlineNick, 220);
  });
  onlineNick.addEventListener('blur', event => {
    // A profile update can rebuild the list before the pending click is delivered.
    if (nickSyncTimer && !onlinePlayers.contains(event.relatedTarget)) commitOnlineNick();
  });
  onlineNick.addEventListener('keydown', event => {
    if ((event.key !== 'Enter' && event.code !== 'Enter') || event.isComposing || onlineNick.readOnly) return;
    event.preventDefault();
    if (onlineState.phase === 'invite_nick') {
      onlineJoinInvite?.click();
      return;
    }
    const trimmed = onlineNick.value.replace(/\s+/g, ' ').trim().slice(0, 24);
    if (!trimmed) {
      onlineHint.textContent = 'Сначала введи ник';
      return;
    }
    onlineHint.textContent = '';
    clearTimeout(nickSyncTimer);
    nickSyncTimer = 0;
    online.setProfile({ nick: trimmed, looking: true });
  });
  onlineReady.addEventListener('change', () => {
    const trimmed = onlineNick.value.replace(/\s+/g, ' ').trim().slice(0, 24);
    if (onlineReady.checked && !trimmed) {
      onlineReady.checked = false;
      onlineHint.textContent = 'Сначала введи ник';
      onlineNick.focus();
      return;
    }
    clearTimeout(nickSyncTimer);
    nickSyncTimer = 0;
    onlineHint.textContent = '';
    online.setProfile({ nick: trimmed, looking: onlineReady.checked });
  });
  onlineRetry.addEventListener('click', () => online.reconnect());
}

function pickMode(nextMode) {
  if (mode === 'online' && nextMode !== 'online') online?.leave();
  mode = nextMode;
  if (mode === 'tournament') resetTournamentSession();
  else tournament.active = false;
  if ((mode === 'versus' || mode === 'training') && selected[0] === selected[1]) {
    selected[1] = getOpponents(selected[0])[0];
  }
  overlayStep = 'fighter';
  modeScreen.hidden = true;
  overlay.hidden = false;
  syncModeUi();
  syncMatchupText();
  reset();
  telegram?.expand();
  if (mode === 'online') {
    if (onlineHint) onlineHint.textContent = '';
    online?.enter();
    if (onlineNick && !onlineNick.value.trim()) onlineNick.focus();
    else onlineReady?.focus();
    return;
  }
  mkGrid.querySelector('.mk-card')?.focus();
}

for (const btn of modeChoices) {
  btn.addEventListener('focus', () => {
    modeSel = modeCards.indexOf(btn);
    modeCards.forEach((card, index) => {
      card.classList.toggle('selected', index === modeSel);
      card.setAttribute('aria-pressed', String(index === modeSel));
    });
  });
  btn.addEventListener('click', () => pickMode(btn.dataset.modePick));
}

start.addEventListener('click',()=>{
  unlockAudio();
  telegram?.expand();
  clearInputs();
  if (isOnlineSelect()) {
    online?.setPick(onlineState.match.selfFighter, !onlineState.match.selfReady);
    return;
  }
  if (mode === 'online' && overlayStep === 'rematch') {
    overlayStep = 'fighter';
    online?.finishMatchToLobby();
    syncModeUi();
    syncMatchupText();
    return;
  }
  if (overlayStep === 'rematch') { overlayStep = 'fighter'; reset(); overlay.hidden = true; showVsSplash(); return; }
  if (overlayStep === 'intermission') { advanceTournamentStage(); return; }
  if (overlayStep === 'continue') { restartCurrentStage(); return; }
  if (overlayStep === 'victory') { endTournamentSession(); return; }
  if (mode === 'tournament' && !tournament.active) {
    beginTournament();
    overlayStep = 'fighter';
    reset();
    overlay.hidden = true;
    if (window.fightStory?.hasStory(tournament.hero) && !tournament.introShown) {
      tournament.introShown = true;
      audio.setAmbient(false);
      window.fightStory.play(tournament.hero, () => showTowerScreen());
    } else {
      showTowerScreen();
    }
    return;
  }
  if (overlayStep === 'fighter' && !(mode === 'tournament' && tournament.active)) {
    overlayStep = 'location';
    syncModeUi();
    syncMatchupText();
    locGrid.querySelector('.loc-card')?.focus();
    return;
  }
  if (mode === 'tournament' && tournament.active && tournament.locations) {
    selectedLocation = tournament.locations[tournament.stage - 1] || selectedLocation;
    audio.setLocation(selectedLocation);
  }
  overlayStep = 'fighter';
  reset();
  overlay.hidden=true;
  if (mode === 'tournament') showTowerScreen();
  else showVsSplash();
});

function buildPicker() {
  for (const [id, loc] of Object.entries(LOCATIONS)) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'loc-card';
    card.dataset.location = id;
    card.setAttribute('aria-pressed', String(selectedLocation === id));

    const img = document.createElement('img');
    img.src = loc.thumb;
    img.alt = '';
    img.width = 184;
    img.height = 104;
    const title = document.createElement('span');
    title.className = 'loc-title';
    title.textContent = loc.name;
    const sub = document.createElement('span');
    sub.className = 'loc-sub';
    sub.textContent = loc.sub;

    card.append(img, title, sub);
    card.addEventListener('click', () => {
      selectedLocation = id;
      audio.setLocation(id);
      syncModeUi();
      syncMatchupText();
    });
    locGrid.append(card);
  }
  for (const [id, spec] of Object.entries(ROSTER)) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'mk-card';
    card.dataset.fighter = id;

    const tags = document.createElement('span');
    tags.className = 'mk-tags';
    const img = document.createElement('img');
    img.src = spec.thumb;
    img.alt = '';
    img.width = 58;
    img.height = 58;
    const name = document.createElement('span');
    name.className = 'mk-name';
    name.textContent = spec.name;

    card.append(tags, img, name);
    card.addEventListener('click', () => {
      if (isOnlineSelect()) {
        online?.setPick(id, false);
        const side = onlineState.match.role === 'host' ? 0 : 1;
        selected[side] = id;
        syncModeUi();
        return;
      }
      if (mode === 'tournament' && tournament.active) return;
      if (overlayStep === 'rematch') overlayStep = 'fighter';
      selected[0] = id;
      if (mode !== 'tournament' && selected[0] === selected[1]) selected[1] = getOpponents(id)[0];
      if (mode === 'tournament') {
        resetTournamentSession();
        tournament.opponents = getOpponents(id);
      }
      syncModeUi();
      reset();
      syncMatchupText();
      renderStandings();
    });
    mkGrid.append(card);
  }
  resetStandingsBtn.addEventListener('click', () => {
    if (!resetStandingsBtn.classList.contains('confirm')) {
      resetStandingsBtn.classList.add('confirm');
      resetStandingsBtn.textContent = 'Точно сбросить?';
      standingsStatus.textContent = 'Нажмите ещё раз — вся статистика будет очищена';
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        resetStandingsBtn.classList.remove('confirm');
        resetStandingsBtn.textContent = 'Сбросить';
        renderStandings();
      }, 3500);
      return;
    }
    clearTimeout(resetTimer);
    resetStandingsBtn.classList.remove('confirm');
    resetStandingsBtn.textContent = 'Сбросить';
    standings = emptyStandings();
    saveStandings();
    renderStandings('Таблица сброшена');
  });
}

buildPicker();
syncModeUi();
syncSoundUi();
syncAccessibilityLocks();
renderStandings();

Promise.all(Object.values(sprites).map(sprite=>new Promise((resolve,reject)=>{
  sprite.image=new Image();
  sprite.image.onload=resolve;
  sprite.image.onerror=()=>reject(new Error(sprite.url));
  sprite.image.src=sprite.url;
}))).then(()=>{
  reset();
  start.disabled=false;
  picker.hidden=false;
  introStart.disabled = false;
  introStart.textContent = 'СТАРТ';
  for (const btn of modeChoices) btn.disabled = btn.dataset.modePick === 'online' && !online;
  const code = readInitialInviteCode();
  if (code && online) {
    introScreen.hidden = true;
    modeScreen.hidden = true;
    mode = 'online';
    modeSel = modeCards.findIndex(btn => btn.dataset.modePick === 'online');
    tournament.active = false;
    overlayStep = 'fighter';
    overlay.hidden = false;
    online.joinInvite(code, selected[1] || 'brick');
    telegram?.expand();
  }
  syncModeUi();
  syncMatchupText();
  telegram?.ready();
  requestAnimationFrame(loop);
}).catch(error=>{
  introScreen.hidden = true;
  modeScreen.hidden = true;
  overlay.hidden = false;
  message.textContent='Арена не загрузилась. Обнови страницу.';
  syncAccessibilityLocks();
  telegram?.ready();
  console.error(error);
});