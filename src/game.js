'use strict';

const {sprites, animations} = window.fightArt;
const audio = window.fightAudio;
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const overlay = document.querySelector('#overlay');
const message = document.querySelector('#message');
const start = document.querySelector('#start');
const soundToggle = document.querySelector('#sound-toggle');
const arenaEl = canvas.closest('.arena');
const picker = document.querySelector('.picker');
const locPicker = document.querySelector('.loc-picker');
const locMatchup = document.querySelector('#loc-matchup');
const locGrid = document.querySelector('.loc-grid');
const backBtn = document.querySelector('#back');
const matchup = document.querySelector('#matchup');
const sideSwitch = document.querySelector('[data-side-switch]');
const mkGrid = document.querySelector('.mk-grid');
const stageScreen = document.querySelector('#stage-screen');
const towerView = document.querySelector('.tower-view');
const towerStack = document.querySelector('.tower-stack');
const vsView = document.querySelector('.vs-view');
const vsLeft = document.querySelector('.vs-left');
const vsRight = document.querySelector('.vs-right');
const vsSub = document.querySelector('.vs-sub');
const standingsBody = document.querySelector('#standings-body');
const standingsStatus = document.querySelector('#standings-status');
const resetStandingsBtn = document.querySelector('#reset-standings');
const telegram = window.Telegram?.WebApp;
const STORAGE_KEY = 'kashchenko_standings_v1';
const ground = 603;
const artScale = .89;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const keys = new Set();
const pointers = new Map();
const limbKeys = {KeyA:'lp', KeyS:'rp', KeyZ:'lk', KeyX:'rk'};
const damage = {200:57, 220:117, 230:91, 250:53, 260:100, 270:90};
const ROSTER = {
  flint: {
    name:'Патлач', genitive:'Патлача', maxHp:1000, speed:6, blockSpeed:3.7, jump:-9.5,
    thumb:'assets/characters/flint/flint-9000-2.png', rebound:false, cpuActions:[220,220,200,250,260],
  },
  brick: {
    name:'Озон', genitive:'Озона', maxHp:1000, speed:5.8, blockSpeed:3.5, jump:-9.2,
    thumb:'assets/characters/brick/brick-9000-2.png', rebound:true, cpuActions:[220,220,200,250],
  },
  urban: {
    name:'Урбан', genitive:'Урбана', maxHp:1100, speed:5.2, blockSpeed:3.3, jump:-8.8,
    thumb:'assets/characters/urban/urban-9000-2.png', rebound:true, cpuActions:[200,220,230,250,260],
    damage:{200:60, 230:105},
  },
};
const LOCATIONS = {
  park: {
    name:'Кащенко',
    sub:'Лесная поляна и зрители',
    thumb:'assets/locations/park/park-0-0.jpg',
    hasChase:true,
    drawAmbient: drawParkCrowd,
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
    layers:[
      {key:'peno-0-0', x:0, y:0},
    ],
    particles:['#fff4cc78', '#b8e4fa70'],
  },
};
const selected = ['urban', 'brick'];
let selectedLocation = 'park';
let overlayStep = 'fighter';
let activeSide = 0;
let mode = 'versus';
let tournament = { active:false, round:0, opponents:[] };
let standings = loadStandings();
let resetTimer = 0;
let stageTimer = 0;
let stageAdvance = null;
let fighters, ticks, chase, cooldown, sparks, running;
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

function syncModeUi() {
  for (const btn of document.querySelectorAll('.mode-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
  }
  const isTour = mode === 'tournament';
  if (isTour) activeSide = 0;
  sideSwitch.hidden = isTour;
  for (const btn of document.querySelectorAll('.side-btn')) {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.pickSide) === activeSide));
  }
  const isLoc = overlayStep === 'location';
  if (!start.disabled) {
    picker.hidden = isLoc;
    locPicker.hidden = !isLoc;
    backBtn.hidden = !isLoc;
  }
  if (isTour) {
    const opps = tournament.active ? tournament.opponents : getOpponents(selected[0]);
    const r = tournament.active ? tournament.round : 0;
    selected[1] = opps[r];
    if (!running) {
      start.textContent = isLoc
        ? 'Начать турнир'
        : tournament.active
          ? `Финал (${r + 1}/${opps.length})`
          : 'Выбрать арену →';
    }
  } else if (!running) {
    start.textContent = isLoc ? 'Начать бой' : 'Выбрать арену →';
  }
  for (const card of locGrid.querySelectorAll('.loc-card')) {
    card.setAttribute('aria-pressed', String(card.dataset.location === selectedLocation));
  }
  for (const card of mkGrid.querySelectorAll('.mk-card')) {
    const id = card.dataset.fighter;
    const isP1 = selected[0] === id;
    const isCpu = !isTour && selected[1] === id;
    card.classList.toggle('is-p1', isP1);
    card.classList.toggle('is-cpu', isCpu);
    card.setAttribute('aria-pressed', String(activeSide === 0 ? isP1 : isCpu));
    const tags = card.querySelector('.mk-tags');
    tags.textContent = '';
    if (isP1) {
      const t = document.createElement('span');
      t.className = 'mk-tag mk-tag-p1';
      t.textContent = '1P';
      tags.append(t);
    }
    if (isCpu) {
      const t = document.createElement('span');
      t.className = 'mk-tag mk-tag-cpu';
      t.textContent = 'CPU';
      tags.append(t);
    }
  }
}

function syncMatchupText() {
  const [a, b] = selected.map(id => ROSTER[id]);
  const loc = LOCATIONS[selectedLocation].name;
  arenaEl.setAttribute('aria-label', loc);
  matchup.textContent = mode === 'tournament'
    ? `Турнир · ${loc} · ${a.name} · ${b.name}`
    : `${loc} · ${a.name} · ${b.name}`;
  locMatchup.textContent = mode === 'tournament'
    ? `Турнир: ${a.name} против всех`
    : `${a.name} против ${b.genitive}`;
  if (overlayStep === 'location') {
    message.textContent = 'Выбери арену';
  } else if (!running && !tournament.active) {
    message.textContent = mode === 'tournament'
      ? `Турнир: ${a.name} против всех`
      : `${a.name} против ${b.genitive}`;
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
    rankTd.textContent = idx === 0 && row.stat.points > 0 ? '🥇' : String(idx + 1);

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
    ? 'Пока 0 боёв — сыграй бой или турнир (победа +3, ничья +1, титул +2)'
    : 'Победа +3 · Ничья +1 · Титул турнира +2');
}

function recordMatchResult(leftId, rightId, leftHp, rightHp, tournamentWinnerId) {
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
    standings[tournamentWinnerId].points += 2;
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
    attack:0, connected:false, stun:0, knock:0, block:false, crouch:false, rebound:0, series:0, lastHit:-200};
}

function reset() {
  fighters = [fighter(selected[0],365,1), fighter(selected[1],915,-1)];
  ticks = 0;
  chase = -1;
  cooldown = 0;
  sparks = [];
}

function move(f, action) {
  if (f.action === action) return;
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

function resolveAttack(f, limb) {
  const forward = (Number(held('ArrowRight')) - Number(held('ArrowLeft'))) === f.facing;
  const down = held('ArrowDown');
  if (limb === 'lp') return forward ? 230 : 200;
  if (limb === 'rp') {
    if (down && animations[f.name][270]) return 270;
    return forward ? 230 : 220;
  }
  if (limb === 'lk') return 250;
  if (limb === 'rk') {
    if (down) return 250;
    return animations[f.name][260] ? 260 : 270;
  }
  return 200;
}

function canChain(f, nextAction) {
  if (!f.connected || f.time < 10) return false;
  return (f.attack === 200 && (nextAction === 220 || nextAction === 260)) ||
    (f.attack === 250 && nextAction === 260 && f.time >= 12);
}

function attack(f, action) {
  const resolved = animations[f.name][action] ? action : 220;
  if (f.stun || f.y || (f.attack && !canChain(f, resolved))) return;
  f.attack = resolved;
  f.connected = false;
  f.block = false;
  f.crouch = false;
  move(f, resolved);
  audio.playSwing(resolved === 220 || resolved === 230 || resolved === 260 || resolved === 270);
}

function inputPlayer(f) {
  const spec = ROSTER[f.name];
  const horizontal = Number(held('ArrowRight')) - Number(held('ArrowLeft'));
  f.block = held('Space') || horizontal === -f.facing;
  f.crouch = held('ArrowDown') && !f.y;
  if (held('ArrowUp') && !f.y && !f.crouch) f.vy = spec.jump;
  if (!f.crouch) f.x += horizontal * (f.block ? spec.blockSpeed : spec.speed);
  return f.y ? 50 : f.block && (held('Space') || f.crouch) ? (f.crouch ? 131 : 121) :
    f.crouch ? 11 : horizontal ? (f.block ? 21 : 20) : 0;
}

function inputCpu(f, enemy) {
  const spec = ROSTER[f.name];
  const distance = Math.abs(f.x-enemy.x);
  f.block = enemy.attack > 0 && distance < 285 && ticks % 67 < 30;
  if (f.block) return 150;
  if (f.rebound > 0 && distance < 200) attack(f,270);
  if (!f.attack && distance < 228 && ticks % 15 === 0) {
    const choices = spec.cpuActions;
    attack(f,choices[Math.floor(Math.random()*choices.length)]);
  }
  if (!f.attack && distance >= 195) {
    f.x += (spec.speed * .52) * f.facing;
    return 20;
  }
  return 0;
}

function advance(f, enemy, cpu) {
  f.rebound = Math.max(0, f.rebound-1);
  if (!f.attack) f.facing = enemy.x >= f.x ? 1 : -1;
  if (f.y || f.vy) {
    f.y = Math.min(0, f.y + f.vy);
    f.vy = f.y ? f.vy + .48 : 0;
  }
  if (f.stun) {
    f.stun--;
    f.x += f.knock;
    f.knock *= .86;
  } else if (f.attack) {
    const duration = framesFor(f.name,f.attack).reduce((sum,frame)=>sum+Math.max(1,frame.time),0);
    if (f.attack === 230 && f.time < 14) f.x += f.facing * 8;
    if (f.time >= duration) {
      f.attack = 0;
      move(f,0);
    }
  } else {
    const next = cpu ? inputCpu(f,enemy) : inputPlayer(f);
    if (!f.attack) move(f,next);
  }
  f.time++;
}

function hitBox(f) {
  if (!f.attack || f.connected) return null;
  const frame = frameAt(framesFor(f.name,f.action),f.time,false);
  if (!frame.box) return null;
  const [left,top,right,bottom]=frame.box;
  const x1=f.x+(left+frame.x)*artScale*f.facing;
  const x2=f.x+(right+frame.x)*artScale*f.facing;
  return {left:Math.min(x1,x2), right:Math.max(x1,x2),
    top:ground+f.y+(top+frame.y)*artScale, bottom:ground+f.y+(bottom+frame.y)*artScale};
}

function strike(f, victim, box, action) {
  if (!box || box.right < victim.x-77 || box.left > victim.x+77 ||
      box.bottom < ground+victim.y-(victim.crouch?225:360) || box.top > ground+victim.y) return;
  const blocked = victim.block && !victim.attack && !victim.y && (action !== 250 || victim.crouch);
  const hitDamage = ROSTER[f.name].damage?.[action] ?? damage[action];
  victim.hp = Math.max(0,victim.hp-(blocked ? 4 : hitDamage));
  victim.knock = f.facing*(blocked ? 3 : 9);
  victim.stun = blocked ? 9 : 13;
  victim.attack = 0;
  if (blocked && ROSTER[victim.name].rebound) victim.rebound = 38;
  move(victim,blocked ? 150 : 5000);
  f.connected = true;
  if (!blocked) {
    victim.series = 0;
    f.series = ticks-f.lastHit <= 120 ? f.series+1 : 1;
    f.lastHit = ticks;
    if (LOCATIONS[selectedLocation].hasChase && f.series >= 3 && ticks >= cooldown) {
      chase = ticks;
      cooldown = ticks+720;
      f.series=0;
      audio.playChase();
    }
  }
  sparks.push({x:victim.x-f.facing*54,y:(box.top+box.bottom)/2,age:0,blocked});
  audio.playHit(hitDamage >= 90, blocked);
}

function update() {
  ticks++;
  const [a,b]=fighters;
  advance(a,b,false);
  advance(b,a,true);
  const gap = Math.abs(a.x-b.x);
  if (gap < 145 && Math.abs(a.y-b.y)<160) {
    const push=(145-gap)/2;
    const sign = a.x <= b.x ? 1 : -1;
    a.x-=push*sign;
    b.x+=push*sign;
  }
  for(const f of fighters) f.x=Math.max(150,Math.min(1130,f.x));
  const boxA=hitBox(a);
  const boxB=hitBox(b);
  const actionA=a.attack;
  const actionB=b.attack;
  strike(a,b,boxA,actionA);
  strike(b,a,boxB,actionB);
  sparks = sparks.filter(spark => ++spark.age < 13);
  if (!a.hp || !b.hp || ticks>=3600) {
    running=false;
    for (const f of fighters) {
      f.attack=0;
      f.y=0;
    }
    const draw = a.hp===b.hp;
    const leftWon = a.hp>b.hp;
    if (draw) {
      for (const f of fighters) move(f,0);
    } else {
      move(a,leftWon?180:5150);
      move(b,leftWon?5150:180);
    }
    audio.playCue(draw ? 360 : leftWon ? 620 : 280, draw ? 300 : leftWon ? 880 : 160, 0.22);

    if (mode === 'tournament') {
      if (draw) {
        recordMatchResult(a.name, b.name, a.hp, b.hp, null);
        overlayStep = 'fighter';
        syncModeUi();
        message.textContent = 'Ничья — переигровка раунда';
        start.textContent = 'Повторить';
      } else if (leftWon) {
        const nextRound = tournament.round + 1;
        if (nextRound < tournament.opponents.length) {
          recordMatchResult(a.name, b.name, a.hp, b.hp, null);
          tournament.round = nextRound;
          selected[1] = tournament.opponents[nextRound];
          overlayStep = 'fighter';
          syncModeUi();
          syncMatchupText();
          const finalStep = nextRound === tournament.opponents.length - 1;
          message.textContent = `Победа! ${finalStep ? 'Финал' : `Бой ${nextRound + 1}`}: ${ROSTER[a.name].name} против ${ROSTER[selected[1]].genitive}`;
          start.textContent = `${finalStep ? 'Финал' : 'Дальше'} (${nextRound + 1}/${tournament.opponents.length})`;
        } else {
          recordMatchResult(a.name, b.name, a.hp, b.hp, a.name);
          tournament.active = false;
          overlayStep = 'fighter';
          syncModeUi();
          message.textContent = `🏆 ${ROSTER[a.name].name} — чемпион Кащенко!`;
          start.textContent = 'Новый турнир';
        }
      } else {
        recordMatchResult(a.name, b.name, a.hp, b.hp, null);
        const stage = tournament.round === 0
          ? `на 1/${tournament.opponents.length}`
          : tournament.round === tournament.opponents.length - 1
            ? 'в финале'
            : `в раунде ${tournament.round + 1}`;
        tournament.active = false;
        overlayStep = 'fighter';
        syncModeUi();
        message.textContent = `${ROSTER[b.name].name} победил — выбыл ${stage}`;
        start.textContent = 'Новый турнир';
      }
    } else {
      recordMatchResult(a.name, b.name, a.hp, b.hp, null);
      overlayStep = 'fighter';
      syncModeUi();
      if (draw) {
        message.textContent='Ничья';
      } else {
        const winner=ROSTER[(leftWon?a:b).name].name;
        message.textContent=a.name===b.name?`${winner} (${leftWon?'слева':'справа'}) победил`:`${winner} победил`;
      }
      start.textContent='Реванш';
    }
    overlay.hidden=false;
  }
}

function drawSprite(key, x,y,scale=1,face=1,flip='') {
  const data=sprites[key];
  if (!data) return;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale*face*(flip.includes('H')?-1:1),scale*(flip.includes('V')?-1:1));
  ctx.drawImage(data.image,-data.x,-data.y);
  ctx.restore();
}

function drawFighter(f) {
  const frame=frameAt(framesFor(f.name,f.action),f.time,!f.attack && !f.stun);
  drawSprite(frame.key,f.x+frame.x*f.facing*artScale,ground+f.y+frame.y*artScale,artScale,f.facing,frame.flip);
}

function drawHud(f, right) {
  const x=right?720:103;
  const width=457;
  ctx.fillStyle='#111911e8';
  ctx.fillRect(x,34,width,26);
  ctx.strokeStyle='#e2d99ca8';
  ctx.strokeRect(x,34,width,26);
  const lifeWidth=width*f.hp/f.maxHp;
  ctx.fillStyle=f.hp>f.maxHp*.3?'#eada55':'#f2803f';
  ctx.fillRect(right?x:x+width-lifeWidth,36,lifeWidth,22);
  drawSprite(f.name+'-9000-2',right?1266:14,17,.8,right?-1:1);
  ctx.font='bold 28px system-ui';
  ctx.textAlign=right?'right':'left';
  ctx.fillStyle='#fff4d9';
  ctx.fillText(ROSTER[f.name].name.toUpperCase(),right?1266:14,125);
}

function drawParkCrowd(seconds) {
  if (reducedMotion.matches) return;
  const frame = Math.floor(seconds*20);
  if (frame !== crowdFrame) {
    crowdFrame = frame;
    const park = sprites['park-0-0'].image;
    crowdContext.clearRect(0,0,1280,210);
    crowd.forEach(({x,top,bottom,radius}, index) => {
      const time = frame/20;
      const sway = Math.sin(time*(1.55+index*.13)+index*2.1)*2.1;
      const nod = Math.sin(time*3.1+index*1.7)*(1+Math.sin(time*.7+index))*.9;
      const steps = 10;

      // Move the head and shoulders while keeping the edges of each patch fixed.
      for (let row=0; row<steps; row++) {
        const start = row/steps;
        const end = (row+1)/steps;
        const y = top + (bottom-top)*start;
        const height = (bottom-top)/steps;
        const from = y-260 + nod*Math.sin(Math.PI*start);
        const to = y+height-260 + nod*Math.sin(Math.PI*end);
        const shift = sway*Math.sin(Math.PI*(start+end)/2);
        const screenX = x-247;
        crowdContext.drawImage(park,x-radius,y,radius,height,screenX-radius,from,radius+shift,to-from);
        crowdContext.drawImage(park,x,y,radius,height,screenX+shift,from,radius-shift,to-from);
      }
    });
  }
  ctx.drawImage(crowdCanvas,0,228);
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

function draw(now) {
  ctx.clearRect(0,0,1280,720);
  const loc = LOCATIONS[selectedLocation];
  const [background, ...overlays] = loc.layers;
  drawSprite(background.key, background.x, background.y);
  loc.drawAmbient(now/1000);
  for (const layer of overlays) drawSprite(layer.key, layer.x, layer.y);
  for(let i=0;i<20;i++) {
    const x=(i*127+ticks*(.9+i%3*.4))%1280;
    const y=(i*109+ticks*(.43+i%5*.19))%680;
    ctx.fillStyle=loc.particles[i%2];
    ctx.fillRect(x,y,5,2);
  }
  const elapsed=ticks-chase;
  if(loc.hasChase && chase>=0 && elapsed<204) {
    for(let i=0;i<2;i++) {
      const x=-130-i*130+elapsed*(8.1+i*.36);
      const frame=Math.floor(elapsed/5+i)%4;
      drawSprite('flint-'+(8100+i)+'-'+frame,x,480+i*16,1.58);
    }
  }
  for(const f of fighters) {
    ctx.fillStyle='#1b181288';
    ctx.beginPath();
    ctx.ellipse(f.x,ground+8,116,17,0,0,Math.PI*2);
    ctx.fill();
  }
  fighters.forEach(drawFighter);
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
  drawHud(fighters[0],false);
  drawHud(fighters[1],true);
  ctx.font='900 60px system-ui';
  ctx.textAlign='center';
  ctx.fillStyle='#fff5d5';
  ctx.fillText(Math.max(0,60-Math.floor(ticks/60)),640,77);
}

const controls = new Set([...Object.keys(limbKeys),'Space','ArrowLeft','ArrowRight','ArrowDown','ArrowUp']);
let pending = null;
addEventListener('keydown', event => {
  if (!stageScreen.hidden && (event.code === 'Space' || event.code === 'Enter')) {
    event.preventDefault();
    stageAdvance?.();
    return;
  }
  if (!running || !controls.has(event.code)) return;
  event.preventDefault();
  keys.add(event.code);
  if (!event.repeat && limbKeys[event.code]) pending={limb:limbKeys[event.code],until:ticks+10};
});
addEventListener('keyup',event => keys.delete(event.code));
function clearInputs() {
  keys.clear();
  pointers.clear();
  pending=null;
  document.querySelectorAll('.held').forEach(button=>button.classList.remove('held'));
}
addEventListener('blur',clearInputs);
for(const button of document.querySelectorAll('[data-key]')) {
  const code=button.dataset.key;
  button.addEventListener('pointerdown',event=>{
    if (!running) return;
    button.setPointerCapture(event.pointerId);
    button.classList.add('held');
    pointers.set(event.pointerId,code);
    if(limbKeys[code]) pending={limb:limbKeys[code],until:ticks+10};
  });
  const release=event=>{
    pointers.delete(event.pointerId);
    if (!held(code)) button.classList.remove('held');
  };
  for (const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event,release);
}

let last=0;
let remainder=0;
function loop(now) {
  remainder+=Math.min(now-(last||now),70);
  last=now;
  while(remainder>=1000/60) {
    remainder-=1000/60;
    if(!running || document.hidden) continue;
    if (pending) {
      if(pending.until<ticks) pending=null;
      else {
        const f=fighters[0];
        const action=resolveAttack(f,pending.limb);
        attack(f,action);
        if(f.attack===action) pending=null;
      }
    }
    update();
  }
  draw(now);
  requestAnimationFrame(loop);
}

function clearStageScreen() {
  clearTimeout(stageTimer);
  stageTimer = 0;
  stageAdvance = null;
  stageScreen.hidden = true;
  towerView.hidden = true;
  vsView.hidden = true;
}

function beginMatch() {
  clearStageScreen();
  clearInputs();
  reset();
  overlay.hidden = true;
  running = true;
}

function showVsSplash() {
  clearStageScreen();
  const [leftSpec, rightSpec] = selected.map(id => ROSTER[id]);
  vsLeft.querySelector('img').src = leftSpec.thumb;
  vsLeft.querySelector('.vs-name').textContent = leftSpec.name.toUpperCase();
  vsRight.querySelector('img').src = rightSpec.thumb;
  vsRight.querySelector('.vs-name').textContent = rightSpec.name.toUpperCase();
  const isFinal = mode === 'tournament' && tournament.round === tournament.opponents.length - 1;
  vsSub.textContent = mode === 'tournament'
    ? (isFinal ? 'Финал турнира' : `Раунд ${tournament.round + 1} / ${tournament.opponents.length}`)
    : 'Свободный бой';
  vsView.hidden = false;
  stageScreen.hidden = false;
  audio.playCue(520, 780, 0.14);
  stageAdvance = beginMatch;
  stageTimer = setTimeout(beginMatch, 1150);
}

function showTowerScreen() {
  clearStageScreen();
  const hero = ROSTER[selected[0]];
  const opps = tournament.opponents;
  const r = tournament.round;
  towerStack.textContent = '';
  towerStack.classList.toggle('is-tall', opps.length > 2);
  opps.forEach((oppId, idx) => {
    const opp = ROSTER[oppId];
    const rung = document.createElement('div');
    rung.className = 'tower-rung' + (idx < r ? ' is-done' : idx === r ? ' is-next' : '');

    const slot = document.createElement('div');
    slot.className = 'tower-slot';
    if (idx === r) {
      const p1Img = document.createElement('img');
      p1Img.className = 'tower-p1';
      p1Img.src = hero.thumb;
      p1Img.alt = hero.name;
      slot.append(p1Img);
    }

    const oppBox = document.createElement('div');
    oppBox.className = 'tower-opp';
    const oppImg = document.createElement('img');
    oppImg.src = opp.thumb;
    oppImg.alt = '';
    const oppName = document.createElement('strong');
    oppName.textContent = opp.name;
    oppBox.append(oppImg, oppName);

    const state = document.createElement('span');
    state.className = 'tower-state';
    const stageName = idx === opps.length - 1 ? 'Финал' : `Бой ${idx + 1}`;
    state.textContent = idx < r ? '✓ Повержен' : idx === r ? `▶ ${stageName}` : stageName;

    rung.append(slot, oppBox, state);
    towerStack.append(rung);
  });
  towerView.hidden = false;
  stageScreen.hidden = false;
  audio.playCue(440, 660, 0.12);
  stageAdvance = showVsSplash;
  stageTimer = setTimeout(showVsSplash, 1750);
}

stageScreen.addEventListener('click', () => stageAdvance?.());

function syncSoundUi() {
  const on = !audio.isMuted();
  soundToggle.setAttribute('aria-pressed', String(on));
  soundToggle.textContent = on ? '🔊 Звук' : '🔇 Без звука';
}

function unlockAudio() {
  audio.unlock();
  audio.setLocation(selectedLocation);
}

soundToggle.addEventListener('click', () => {
  audio.toggleMute();
  audio.setLocation(selectedLocation);
  syncSoundUi();
});

for (const ev of ['pointerdown', 'keydown']) {
  addEventListener(ev, unlockAudio, { once: true });
}

backBtn.addEventListener('click', () => {
  overlayStep = 'fighter';
  syncModeUi();
  syncMatchupText();
});

start.addEventListener('click',()=>{
  unlockAudio();
  telegram?.expand();
  clearInputs();
  if (overlayStep === 'fighter' && !(mode === 'tournament' && tournament.active)) {
    overlayStep = 'location';
    syncModeUi();
    syncMatchupText();
    return;
  }
  if (mode === 'tournament' && !tournament.active) {
    const opps = getOpponents(selected[0]);
    tournament = { active:true, round:0, opponents:opps };
    selected[1] = opps[0];
    syncModeUi();
    syncMatchupText();
  }
  overlayStep = 'fighter';
  reset();
  overlay.hidden=true;
  if (mode === 'tournament') showTowerScreen();
  else showVsSplash();
});

function buildPicker() {
  for (const btn of document.querySelectorAll('.mode-btn')) {
    btn.addEventListener('click', () => {
      mode = btn.dataset.mode;
      tournament = { active:false, round:0, opponents:getOpponents(selected[0]) };
      if (mode === 'versus' && selected[0] === selected[1]) {
        selected[1] = getOpponents(selected[0])[0];
      }
      syncModeUi();
      reset();
      syncMatchupText();
    });
  }
  for (const btn of document.querySelectorAll('.side-btn')) {
    btn.addEventListener('click', () => {
      activeSide = Number(btn.dataset.pickSide);
      syncModeUi();
    });
  }
  for (const [id, loc] of Object.entries(LOCATIONS)) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'loc-card';
    card.dataset.location = id;
    card.setAttribute('aria-pressed', String(selectedLocation === id));

    const img = document.createElement('img');
    img.src = loc.thumb;
    img.alt = '';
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
      const targetSide = mode === 'tournament' ? 0 : activeSide;
      selected[targetSide] = id;
      if (targetSide === 0 && mode === 'tournament') {
        tournament = { active:false, round:0, opponents:getOpponents(id) };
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
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        resetStandingsBtn.classList.remove('confirm');
        resetStandingsBtn.textContent = 'Сбросить';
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
  syncModeUi();
  syncMatchupText();
  telegram?.ready();
  requestAnimationFrame(loop);
}).catch(error=>{
  message.textContent='Арена не загрузилась. Обнови страницу.';
  telegram?.ready();
  console.error(error);
});
