'use strict';

const {sprites, animations} = window.fightArt;
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const overlay = document.querySelector('#overlay');
const message = document.querySelector('#message');
const start = document.querySelector('#start');
const telegram = window.Telegram?.WebApp;
const ground = 603;
const artScale = .89;
const keys = new Set();
const pointers = new Map();
const bindings = {KeyA:200, KeyS:220, KeyD:230, KeyX:250, KeyC:260};
const damage = {200:57, 220:117, 230:91, 250:53, 260:100, 270:90};
let fighters, ticks, chase, cooldown, sparks, running, sound;

function held(code) {
  return keys.has(code) || [...pointers.values()].includes(code);
}

function fighter(name, x, facing) {
  return {name, x, facing, hp:1000, y:0, vy:0, action:0, time:0,
    attack:0, connected:false, stun:0, knock:0, block:false, crouch:false, rebound:0, series:0, lastHit:-200};
}

function reset() {
  fighters = [fighter('flint',365,1), fighter('brick',915,-1)];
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

function attack(f, action) {
  if (f.stun || f.y || (f.attack && !(f.attack === 250 && action === 260 && f.connected && f.time >= 12))) return;
  f.attack = action;
  f.connected = false;
  f.block = false;
  f.crouch = false;
  move(f, action);
}

function playSound(frequency, length, end = 45) {
  if (!sound || sound.state !== 'running') return;
  const time = sound.currentTime;
  const oscillator = sound.createOscillator();
  const volume = sound.createGain();
  oscillator.frequency.setValueAtTime(frequency,time);
  oscillator.frequency.exponentialRampToValueAtTime(end,time+length);
  volume.gain.setValueAtTime(.09,time);
  volume.gain.exponentialRampToValueAtTime(.001,time+length);
  oscillator.connect(volume).connect(sound.destination);
  oscillator.start(time);
  oscillator.stop(time+length);
}

function inputPlayer(f) {
  const horizontal = Number(held('ArrowRight')) - Number(held('ArrowLeft'));
  f.block = held('Space') || horizontal === -f.facing;
  f.crouch = held('ArrowDown') && !f.y;
  if (held('ArrowUp') && !f.y && !f.crouch) f.vy = -9.5;
  if (!f.crouch) f.x += horizontal * (f.block ? 3.7 : 6);
  return f.y ? 50 : f.block && held('Space') ? (f.crouch ? 131 : 121) :
    f.crouch ? 11 : horizontal ? (f.block ? 21 : 20) : 0;
}

function inputCpu(f, enemy) {
  const distance = Math.abs(f.x-enemy.x);
  f.block = enemy.attack > 0 && distance < 285 && ticks % 67 < 30;
  if (f.block) return 150;
  if (f.rebound > 0 && distance < 200) attack(f,270);
  if (!f.attack && distance < 228 && ticks % 15 === 0) {
    const choices = [220,220,200,250];
    attack(f,choices[Math.floor(Math.random()*choices.length)]);
  }
  if (!f.attack && distance >= 195) {
    f.x += 3.1 * f.facing;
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
  victim.hp = Math.max(0,victim.hp-(blocked ? 4 : damage[action]));
  victim.knock = f.facing*(blocked ? 3 : 9);
  victim.stun = blocked ? 9 : 13;
  victim.attack = 0;
  if (blocked && victim.name==='brick') victim.rebound = 38;
  move(victim,blocked ? 150 : 5000);
  f.connected = true;
  if (!blocked) {
    victim.series = 0;
    f.series = ticks-f.lastHit <= 120 ? f.series+1 : 1;
    f.lastHit = ticks;
    if (f.series >= 3 && ticks >= cooldown) {
      chase = ticks;
      cooldown = ticks+720;
      f.series=0;
      playSound(920,.27,580);
    }
  }
  sparks.push({x:victim.x-f.facing*54,y:(box.top+box.bottom)/2,age:0,blocked});
  playSound(blocked?230:120,.13);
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
      move(f,f.hp<((f===a)?b.hp:a.hp)?5150:0);
    }
    message.textContent=a.hp===b.hp?'Ничья':a.hp>b.hp?'Патлач победил':'Озон победил';
    start.textContent='Реванш';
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
  const lifeWidth=width*f.hp/1000;
  ctx.fillStyle=f.hp>300?'#eada55':'#f2803f';
  ctx.fillRect(right?x:x+width-lifeWidth,36,lifeWidth,22);
  drawSprite(f.name+'-9000-2',right?1186:14,17,.8);
  ctx.font='bold 28px system-ui';
  ctx.textAlign=right?'right':'left';
  ctx.fillStyle='#fff4d9';
  ctx.fillText(right?'ОЗОН':'ПАТЛАЧ',right?1266:14,125);
}

function draw() {
  ctx.clearRect(0,0,1280,720);
  drawSprite('park-0-0',-247,-32);
  drawSprite('park-1-0',228,182);
  for(let i=0;i<20;i++) {
    const x=(i*127+ticks*(.9+i%3*.4))%1280;
    const y=(i*109+ticks*(.43+i%5*.19))%680;
    ctx.fillStyle=i%2?'#bb6f29a8':'#e5af49a8';
    ctx.fillRect(x,y,5,2);
  }
  const elapsed=ticks-chase;
  if(chase>=0 && elapsed<204) {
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

const controls = new Set([...Object.keys(bindings),'Space','ArrowLeft','ArrowRight','ArrowDown','ArrowUp']);
let pending = null;
addEventListener('keydown', event => {
  if (!running || !controls.has(event.code)) return;
  event.preventDefault();
  keys.add(event.code);
  if (!event.repeat && bindings[event.code]) pending={action:bindings[event.code],until:ticks+10};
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
    if(bindings[code]) pending={action:bindings[code],until:ticks+10};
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
        const action=pending.action;
        attack(f,action);
        if(f.attack===action) pending=null;
      }
    }
    update();
  }
  draw();
  requestAnimationFrame(loop);
}

start.addEventListener('click',()=>{
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (Audio) {
    sound ||= new Audio();
    sound.resume().catch(()=>{});
  }
  telegram?.expand();
  clearInputs();
  reset();
  overlay.hidden=true;
  running=true;
});

Promise.all(Object.values(sprites).map(sprite=>new Promise((resolve,reject)=>{
  sprite.image=new Image();
  sprite.image.onload=resolve;
  sprite.image.onerror=()=>reject(new Error(sprite.url));
  sprite.image.src=sprite.url;
}))).then(()=>{
  reset();
  start.disabled=false;
  message.textContent='Патлач против Озона';
  telegram?.ready();
  requestAnimationFrame(loop);
}).catch(error=>{
  message.textContent='Арена не загрузилась. Обнови страницу.';
  telegram?.ready();
  console.error(error);
});
