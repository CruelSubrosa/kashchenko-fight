'use strict';

window.fightBonus = (() => {
  const MAX_HP = 1000;
  const DURATION_TICKS = 15 * 60;
  const groundY = 603;
  const carX = 835;
  const carW = 550;
  const carH = Math.round(carW * (273 / 602)); // 249px, exact crown-0..3 aspect ratio
  const sfx = () => window.fightAudio;

  let active = false;
  let finished = false;
  let hp = MAX_HP;
  let ticksLeft = DURATION_TICKS;
  let stage = 0; // 0: 100-75%, 1: 75-50%, 2: 50-25%, 3: 25-0%
  let carShakeX = 0;
  let carShakeY = 0;
  let hitFlash = 0;
  let alarmActive = false;
  let alarmDead = false;
  let alarmTimer = 0;
  let glassSpawned = false;
  let ringsSpawned = false;
  let sonicSpawned = false;
  let shards = [];
  let items = [];
  let hoodSmoke = [];
  let embers = [];
  let sparks = [];
  let birds = [];
  let sonic = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, landed: false };
  let p1 = null;
  let finaleTimer = 0;
  const images = {};
  let loaded = false;

  const carHitBox = () => ({
    left: carX - 285,
    right: carX + 265,
    top: groundY - 220,
    bottom: groundY,
  });

  function clampFx(x) {
    return Math.max(110, Math.min(carX - 365, x));
  }

  function loadImages() {
    if (loaded) return;
    loaded = true;
    const base = 'assets/locations/bonus/live';
    const map = {
      bg: `${base}/bg-base.jpg`,
      branch: `${base}/branch.png`,
      'fg-0': `${base}/fg-grass-0.png`,
      'fg-1': `${base}/fg-grass-1.png`,
      'prop-stool': `${base}/prop-stool.png`,
      'prop-kettle': `${base}/prop-kettle.png`,
      'prop-thermos': `${base}/prop-thermos.png`,
      'prop-firewood': `${base}/prop-firewood.png`,
      'pink-beanie': `${base}/pink-beanie.png`,
      sonic: 'assets/locations/bonus/sonic-ko.png',
    };
    for (let i = 0; i < 4; i++) {
      map[`crown-${i}`] = `${base}/crown-${i}.png`;
      map[`fire-${i}`] = `${base}/fire-${i}.png`;
      map[`smoke-${i}`] = `${base}/smoke-${i}.png`;
      map[`hood-smoke-${i}`] = `${base}/hood-smoke-${i}.png`;
      map[`shimmer-${i}`] = `${base}/shimmer-${i}.png`;
      map[`reed-${i}`] = `${base}/reed-${i}.png`;
      map[`bird-${i}`] = `${base}/bird-${i}.png`;
    }
    for (let i = 0; i < 5; i++) map[`emerald-${i}`] = `assets/locations/bonus/emerald-${i}.png`;
    for (let i = 0; i < 3; i++) map[`ring-${i}`] = `assets/locations/bonus/ring-${i}.png`;
    for (const [k, src] of Object.entries(map)) {
      const img = new Image();
      img.src = src;
      images[k] = img;
    }
  }

  const ready = k => images[k] && images[k].complete && images[k].naturalWidth > 0;

  function isActive() { return active; }
  function isFinished() { return finished; }

  function initBirds() {
    birds = [
      { x: 180, y: 175, vx: 0.72, scale: 0.42, phase: 0 },
      { x: 240, y: 192, vx: 0.68, scale: 0.34, phase: 1.7 },
      { x: 760, y: 145, vx: 0.56, scale: 0.30, phase: 3.1 },
    ];
  }

  function start(fighterId, deps) {
    loadImages();
    sfx()?.setLocation('peno');
    sfx()?.setAmbient(true);
    p1 = deps.makeFighter(fighterId || 'flint', 250, 1);
    deps.setFighter(p1);
    active = true;
    finished = false;
    hp = MAX_HP;
    ticksLeft = DURATION_TICKS;
    stage = 0;
    carShakeX = 0;
    carShakeY = 0;
    hitFlash = 0;
    alarmActive = false;
    alarmDead = false;
    alarmTimer = 0;
    glassSpawned = false;
    ringsSpawned = false;
    sonicSpawned = false;
    shards = [];
    items = [];
    hoodSmoke = [];
    embers = [];
    sparks = [];
    sonic = { x: carX - 180, y: groundY - 120, vx: 0, vy: 0, rot: 0, landed: false };
    initBirds();
    const endEl = document.getElementById('bonus-end');
    if (endEl) endEl.hidden = true;
    clearTimeout(finaleTimer);
    finaleTimer = 0;
    window.fightArkhangel?.stop();
  }

  function stop() {
    active = false;
    finished = false;
    alarmActive = false;
    clearTimeout(finaleTimer);
    finaleTimer = 0;
    const endEl = document.getElementById('bonus-end');
    if (endEl) endEl.hidden = true;
  }

  function spawnGlass() {
    if (glassSpawned) return;
    glassSpawned = true;
    for (let i = 0; i < 18; i++) {
      shards.push({
        x: carX - 150 + Math.random() * 290,
        y: groundY - 180 - Math.random() * 40,
        vx: -2.5 - Math.random() * 6,
        vy: -4.2 - Math.random() * 6.2,
        rot: Math.random() * Math.PI * 2,
        w: 5 + Math.random() * 8,
        h: 3 + Math.random() * 4,
        life: 90 + Math.random() * 60,
      });
    }
    sfx()?.playGlassBreak();
  }

  function spawnRings() {
    if (ringsSpawned) return;
    ringsSpawned = true;
    const hoodX = carX - 185;
    const hoodY = groundY - 125;
    const trunkX = carX + 185;
    const trunkY = groundY - 140;

    // 5 Chaos Emeralds: 3 burst from hood (up-left), 2 from trunk (up-right)
    for (let i = 0; i < 5; i++) {
      const fromHood = i < 3;
      const k = fromHood ? i : i - 3;
      items.push({
        type: 'emerald',
        idx: i,
        x: (fromHood ? hoodX : trunkX) + (Math.random() - 0.5) * 26,
        y: (fromHood ? hoodY : trunkY) + (Math.random() - 0.5) * 14,
        vx: fromHood
          ? -(2.1 + k * 1.45 + Math.random() * 0.6)
          : (1.05 + k * 1.15 + Math.random() * 0.45),
        vy: -8.6 - k * 1.0 - Math.random() * 1.6,
        rot: Math.random() * 0.4 - 0.2,
        spin: fromHood ? -(0.08 + Math.random() * 0.08) : (0.08 + Math.random() * 0.08),
        size: 44,
        landed: false,
      });
    }

    // 8 Golden Rings: 4 burst from hood (up-left), 4 from trunk (up-right)
    for (let i = 0; i < 8; i++) {
      const fromHood = i < 4;
      const k = i % 4;
      items.push({
        type: 'ring',
        idx: i % 3,
        x: (fromHood ? hoodX : trunkX) + (Math.random() - 0.5) * 30,
        y: (fromHood ? hoodY : trunkY) + (Math.random() - 0.5) * 16,
        vx: fromHood
          ? -(1.4 + k * 1.35 + Math.random() * 0.55)
          : (0.8 + k * 0.72 + Math.random() * 0.35),
        vy: -7.8 - (k % 3) * 1.2 - Math.random() * 1.8,
        rot: Math.random() * 0.6 - 0.3,
        spin: fromHood ? -(0.12 + Math.random() * 0.1) : (0.12 + Math.random() * 0.1),
        size: 38,
        landed: false,
      });
    }
    sfx()?.playRingsScatter();
  }

  function spawnSonic() {
    if (sonicSpawned) return;
    sonicSpawned = true;
    sonic = {
      x: carX + 20,
      y: groundY - 88,
      vx: -0.9,
      vy: -4.6,
      rot: -0.45,
      landed: false,
    };
    sfx()?.playSonicThud();
  }

  function checkHit(p, deps) {
    if (!p.attack || p.connected) return false;
    const hb = carHitBox();
    const box = deps.hitBox(p);
    if (!box) return false;
    if (box.right < hb.left || box.left > hb.right || box.bottom < hb.top || box.top > hb.bottom) return false;

    const baseDmg = deps.getDamage(p, p.action);
    const dmg = Math.max(48, Math.round(baseDmg * 1.05));
    const heavy = baseDmg >= 90;
    hp = Math.max(0, hp - dmg);
    p.connected = true;
    hitFlash = 4;
    carShakeX = heavy ? 12 : 7;
    carShakeY = heavy ? -4 : -2;
    deps.setHitstop(heavy ? 6 : 3);

    const hx = (Math.max(box.left, hb.left) + Math.min(box.right, hb.right)) / 2;
    const hy = (Math.max(box.top, hb.top) + Math.min(box.bottom, hb.bottom)) / 2;
    sparks.push({ x: hx, y: hy, age: 0, heavy });
    sfx()?.playMetalHit(heavy);
    return true;
  }

  function checkStages() {
    const pct = hp / MAX_HP;
    if (pct <= 0.75 && stage < 1) {
      stage = 1;
      spawnGlass();
      alarmActive = true;
      alarmTimer = 28;
      sfx()?.playCarAlarm(false);
    }
    if (pct <= 0.50 && stage < 2) {
      stage = 2;
      spawnRings();
    }
    if (pct <= 0.25 && stage < 3) {
      stage = 3;
    }
    if (pct <= 0.12 && !sonicSpawned) {
      spawnSonic();
      if (!alarmDead) {
        alarmDead = true;
        alarmActive = false;
        sfx()?.playCarAlarm(true);
      }
    }
  }

  function showEnd(deps) {
    finished = true;
    deps.setRunning(false);
    const pct = Math.round(((MAX_HP - hp) / MAX_HP) * 100);
    let grade = 'C', title = 'ТОЛЬКО ПОЦАРАПАЛ';
    if (pct >= 100) { grade = 'S'; title = 'В ХЛАМ!'; }
    else if (pct >= 75) { grade = 'A'; title = 'КРАУНУ КОНЕЦ'; }
    else if (pct >= 40) { grade = 'B'; title = 'ПОМЯТО НЕПЛОХО'; }
    const endEl = document.getElementById('bonus-end');
    if (endEl) {
      const g = document.getElementById('bonus-grade');
      const t = document.getElementById('bonus-title');
      const p = document.getElementById('bonus-pct');
      if (g) g.textContent = grade;
      if (t) t.textContent = title;
      if (p) p.textContent = `${pct}%`;
      endEl.hidden = false;
    }
    if (pct >= 75) sfx()?.playCrowdOutcome(true, false);
    else sfx()?.playCrowdOutcome(false, false);
    deps.syncLocks();
    // Auto-play the Arkhangel ending + credits after tournament bonus (or destroying the Crown as Patlach)
    clearTimeout(finaleTimer);
    if ((deps.autoCredits || (hp <= 0 && p1?.name === 'flint')) && window.fightArkhangel) {
      finaleTimer = setTimeout(() => {
        if (!active || !finished) return;
        active = false;
        finished = false;
        alarmActive = false;
        finaleTimer = 0;
        const end = document.getElementById('bonus-end');
        if (end) end.hidden = true;
        window.fightArkhangel.start({
          credits: true,
          onRetry: () => deps.onRetry?.(),
          onMenu: () => deps.onMenu?.(),
        });
      }, 2800);
    }
  }

  function updateParticles() {
    carShakeX *= 0.7;
    carShakeY *= 0.7;
    if (Math.abs(carShakeX) < 0.2) carShakeX = 0;
    if (Math.abs(carShakeY) < 0.2) carShakeY = 0;
    if (hitFlash > 0) hitFlash--;

    sparks = sparks.filter(s => ++s.age < 13);

    // Flying embers from brazier at (327, 488)
    if (Math.random() < 0.24) {
      embers.push({
        x: 312 + Math.random() * 32,
        y: 482 - Math.random() * 14,
        vx: 0.2 + (Math.random() - 0.5) * 0.7,
        vy: -0.9 - Math.random() * 0.9,
        life: 36 + Math.random() * 34,
        maxLife: 70,
        r: 1.5 + Math.random() * 1.4,
      });
    }
    for (const e of embers) {
      e.x += e.vx + Math.sin(e.life * 0.2) * 0.22;
      e.y += e.vy;
      e.life--;
    }
    embers = embers.filter(e => e.life > 0);

    // Distant birds drifting across the sky
    for (const b of birds) {
      b.x += b.vx;
      if (b.x > 1360) {
        b.x = -80;
        b.y = 120 + Math.random() * 95;
      }
    }

    for (const s of shards) {
      s.x += s.vx; s.y += s.vy; s.vy += 0.48; s.vx *= 0.96; s.rot += 0.16;
      if (s.y > groundY) { s.y = groundY; s.vy *= -0.45; s.vx *= 0.7; }
      s.life--;
    }
    shards = shards.filter(s => s.life > 0);

    for (const it of items) {
      if (it.landed) continue;
      it.x += it.vx; it.y += it.vy; it.vy += 0.48; it.rot += it.spin;
      it.x = Math.max(80, Math.min(1220, it.x));
      if (it.y >= groundY - it.size * 0.25) {
        it.y = groundY - it.size * 0.25;
        if (Math.abs(it.vy) > 2.2) {
          it.vy *= -0.52;
          it.vx *= 0.84;
          it.spin *= 0.7;
        } else {
          it.vy = 0; it.vx = 0; it.spin = 0; it.landed = true;
        }
      }
    }

    if (sonicSpawned && !sonic.landed) {
      sonic.x += sonic.vx; sonic.y += sonic.vy; sonic.vy += 0.48; sonic.rot += 0.11;
      if (sonic.y >= groundY - 12) {
        sonic.y = groundY - 12;
        if (Math.abs(sonic.vy) > 2.5) {
          sonic.vy *= -0.4;
          sonic.vx *= 0.55;
        } else {
          sonic.vy = 0; sonic.vx = 0; sonic.rot = 0; sonic.landed = true;
        }
      }
    }

    if (stage >= 3 || (finished && hp <= 0)) {
      if (Math.random() < 0.22) {
        const vent = Math.random() < 0.5 ? 0 : 1;
        hoodSmoke.push({
          x: (vent ? 647 : 617) + (Math.random() - 0.5) * 14,
          y: vent ? 477 : 482,
          vx: 0.35 + Math.random() * 0.65,
          vy: -1.15 - Math.random() * 0.85,
          life: 62 + Math.random() * 34,
          maxLife: 96,
          r: 18 + Math.random() * 10,
          rot: (Math.random() - 0.5) * 0.55,
          spin: (Math.random() - 0.5) * 0.014,
          frame: Math.floor(Math.random() * 4),
          w: 72 + Math.random() * 32,
          isSprite: Math.random() < 0.55,
        });
      }
      if (hoodSmoke.length > 28) hoodSmoke.shift();
      // Occasional tiny orange ember from the wrecked engine bay
      if (Math.random() < 0.14) {
        embers.push({
          x: 615 + Math.random() * 44,
          y: 484 - Math.random() * 8,
          vx: 0.2 + (Math.random() - 0.35) * 0.9,
          vy: -1.2 - Math.random() * 1.4,
          life: 28 + Math.random() * 24,
          maxLife: 52,
          r: 1.1 + Math.random() * 1.3,
        });
      }
    }
    for (const p of hoodSmoke) {
      const progress = 1 - p.life / p.maxLife;
      p.x += p.vx + Math.sin(progress * 5.2 + p.frame) * 0.32;
      p.y += p.vy;
      p.r += 0.42;
      p.w = (p.w || 72) + 0.85;
      p.rot = (p.rot || 0) + (p.spin || 0);
      p.life--;
    }
    hoodSmoke = hoodSmoke.filter(p => p.life > 0);
  }

  function update(deps) {
    if (!active) return;
    updateParticles();
    if (finished) return;

    if (alarmActive && !alarmDead) {
      alarmTimer--;
      if (alarmTimer <= 0) {
        alarmTimer = 34;
        sfx()?.playCarAlarm(false);
      }
    }

    if (p1) {
      const dummy = { x: carX - 180, y: 0 };
      deps.advance(p1, dummy, false);
      p1.x = clampFx(p1.x);
      checkHit(p1, deps);
      checkStages();
    }

    ticksLeft = Math.max(0, ticksLeft - 1);
    if (hp <= 0 || ticksLeft <= 0) {
      showEnd(deps);
    }
  }

  function drawProp(ctx, key, x, bottomY, w) {
    if (!ready(key)) return;
    const im = images[key];
    const h = Math.round(w * (im.naturalHeight / im.naturalWidth || 1));
    ctx.drawImage(im, x - w / 2, bottomY - h, w, h);
  }

  function drawCrown(ctx, now) {
    const key = `crown-${Math.min(3, Math.max(0, stage))}`;
    if (!ready(key)) return;
    // Soft contact shadow
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 6, 0.48)';
    ctx.beginPath();
    ctx.ellipse(carX, groundY - 4, carW * 0.45, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(carX + carShakeX, groundY + carShakeY + 8);
    if (hitFlash > 0) ctx.filter = 'brightness(1.25)';
    ctx.drawImage(images[key], -carW / 2, -carH, carW, carH);
    ctx.filter = 'none';
    ctx.restore();
  }

  function drawComicBubble(ctx, x, y, text) {
    ctx.save();
    ctx.font = '800 21px "Montserrat", system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    const padX = 16;
    const bw = tw + padX * 2;
    const bh = 44;
    const bx = Math.max(20, Math.min(1260 - bw, x - bw / 2));
    const by = Math.max(78, y - bh / 2);

    ctx.fillStyle = '#fff8e7';
    ctx.strokeStyle = '#161815';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 14);
    ctx.fill();
    ctx.stroke();

    const tx = Math.max(bx + 24, Math.min(bx + bw - 24, x));
    ctx.beginPath();
    ctx.moveTo(tx - 10, by + bh - 2);
    ctx.lineTo(tx - 2, by + bh + 16);
    ctx.lineTo(tx + 12, by + bh - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff8e7';
    ctx.fillRect(tx - 8, by + bh - 5, 18, 6);

    ctx.fillStyle = '#161815';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + bw / 2, by + bh / 2 + 1);
    ctx.restore();
  }

  function draw(ctx, deps, now) {
    if (!active) return;
    ctx.clearRect(0, 0, 1280, 720);

    // 1. Base dusk lakeside background
    if (ready('bg')) {
      ctx.drawImage(images.bg, 0, 0, 1280, 720);
    } else {
      ctx.fillStyle = '#19211d';
      ctx.fillRect(0, 0, 1280, 720);
    }

    // 2. Flying birds across the sky
    const birdFrame = Math.floor(now / 145) % 4;
    for (const b of birds) {
      const k = `bird-${(birdFrame + Math.floor(b.phase)) % 4}`;
      if (!ready(k)) continue;
      const im = images[k];
      const bw = im.naturalWidth * b.scale;
      const bh = im.naturalHeight * b.scale;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.drawImage(im, b.x - bw / 2, b.y - bh / 2, bw, bh);
      ctx.restore();
    }

    // 3. Animated sunset water shimmer strips (screen blend)
    const shFrame = Math.floor(now / 260) % 4;
    const shKey = `shimmer-${shFrame}`;
    if (ready(shKey)) {
      const im = images[shKey];
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.65;
      ctx.drawImage(im, 415, 418, 360, 42);
      ctx.globalAlpha = 0.42;
      ctx.drawImage(images[`shimmer-${(shFrame + 2) % 4}`], 150, 444, 240, 28);
      ctx.drawImage(images[`shimmer-${(shFrame + 1) % 4}`], 720, 434, 240, 26);
      ctx.restore();
    }

    // 4. Lone pink beanie quietly drifting and bobbing on the sunset lake
    if (ready('pink-beanie')) {
      const im = images['pink-beanie'];
      const t = now * 0.001;
      const bx = 595 + Math.sin(t * 0.28) * 18;
      const by = 425 + Math.sin(t * 1.65) * 1.2;
      const tilt = 0.48 + Math.sin(t * 1.15) * 0.06;
      const bw = 27;
      const bh = Math.round(bw * (im.naturalHeight / im.naturalWidth || 0.82));
      const waterY = 426;

      // Subtle concentric ripples on the lake surface
      ctx.save();
      for (let i = 0; i < 2; i++) {
        const ph = (t * 0.42 + i * 0.5) % 1;
        ctx.strokeStyle = `rgba(255, 224, 214, ${(0.22 * (1 - ph)).toFixed(3)})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.ellipse(bx, waterY + 1, 11 + ph * 18, 2.2 + ph * 2.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Faint inverted water reflection below waterline
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx - 30, waterY, 60, 16);
      ctx.clip();
      ctx.globalAlpha = 0.2;
      ctx.translate(bx, waterY * 2 - by - bh * 0.08);
      ctx.scale(1, -0.68);
      ctx.rotate(tilt);
      ctx.drawImage(im, -bw / 2, -bh / 2, bw, bh);
      ctx.restore();

      // Beanie deeper in the water along the flat waterline
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx - 30, waterY - 30, 60, 31);
      ctx.clip();
      ctx.translate(bx, by + bh * 0.08);
      ctx.rotate(tilt);
      ctx.drawImage(im, -bw / 2, -bh / 2, bw, bh);
      ctx.restore();
    }

    // 5. Swaying shoreline reeds
    const reedIdx = Math.floor(now / 360) % 4;
    const drawReed = (x, by, w, offset) => {
      const k = `reed-${(reedIdx + offset) % 4}`;
      if (!ready(k)) return;
      const im = images[k];
      const h = w * (im.naturalHeight / im.naturalWidth || 1);
      ctx.drawImage(im, x - w / 2, by - h, w, h);
    };
    drawReed(84, 532, 92, 0);
    drawReed(515, 529, 78, 1);
    drawReed(918, 528, 72, 2);

    // 6. Campsite props along shore/table
    drawProp(ctx, 'prop-kettle', 176, 540, 56);
    drawProp(ctx, 'prop-firewood', 446, 538, 76);
    drawProp(ctx, 'prop-thermos', 1020, 544, 40);
    drawProp(ctx, 'prop-stool', 1148, 548, 66);

    // 7. Campfire warm flicker glow + animated fire + wispy smoke + rising embers
    const flick = 0.72 + 0.28 * Math.sin(now * 0.019) * (0.85 + 0.15 * Math.cos(now * 0.041));
    ctx.save();
    const fireGrad = ctx.createRadialGradient(327, 492, 8, 327, 492, 118);
    fireGrad.addColorStop(0, `rgba(255, 165, 65, ${(0.34 * flick).toFixed(2)})`);
    fireGrad.addColorStop(0.45, `rgba(255, 110, 35, ${(0.14 * flick).toFixed(2)})`);
    fireGrad.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = fireGrad;
    ctx.beginPath(); ctx.arc(327, 492, 118, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const smokeKey = `smoke-${Math.floor(now / 280) % 4}`;
    if (ready(smokeKey)) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.55;
      ctx.drawImage(images[smokeKey], 266, 360, 122, 88);
      ctx.restore();
    }
    const fireKey = `fire-${Math.floor(now / 115) % 4}`;
    if (ready(fireKey)) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(images[fireKey], 274, 425, 106, 69);
      ctx.restore();
    }
    for (const e of embers) {
      const a = Math.max(0, e.life / e.maxLife);
      ctx.fillStyle = `rgba(255, ${Math.round(140 + 100 * a)}, 60, ${a.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
    }

    // 8. Overhanging swaying birch branch (top-left)
    if (ready('branch')) {
      const im = images.branch;
      const bw = 420;
      const bh = bw * (im.naturalHeight / im.naturalWidth || 0.66);
      ctx.save();
      ctx.translate(-6, -6);
      ctx.rotate(Math.sin(now * 0.0012) * 0.022);
      ctx.drawImage(im, 0, 0, bw, bh);
      ctx.restore();
    }

    // 9. Toyota Crown S150 (4 real damage stages)
    drawCrown(ctx, now);

    // Billowing animated hood smoke on totaled stage (zero hard circles!)
    if (stage >= 3 || (finished && hp <= 0)) {
      // Soft faint warm engine glow tucked under crumpled hood vents
      const eFlick = 0.65 + 0.35 * Math.sin(now * 0.023);
      ctx.save();
      const eg = ctx.createRadialGradient(634, 488, 2, 634, 488, 38);
      eg.addColorStop(0, `rgba(255, 130, 38, ${(0.32 * eFlick).toFixed(2)})`);
      eg.addColorStop(1, 'rgba(255, 80, 10, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.arc(634, 488, 38, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Two staggered billowing painted smoke plumes rising directly out of both hood dents
      const pl1 = `hood-smoke-${Math.floor(now / 190) % 4}`;
      const pl2 = `hood-smoke-${(Math.floor(now / 230) + 2) % 4}`;
      if (ready(pl1)) {
        const im = images[pl1];
        const w = 135, h = w * (im.naturalHeight / im.naturalWidth || 0.66);
        const sway = Math.sin(now * 0.0022) * 5;
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.translate(618 + sway * 0.4, 485);
        ctx.rotate(0.08 + sway * 0.01);
        ctx.drawImage(im, -w * 0.48, -h * 0.94, w, h);
        ctx.restore();
      }
      if (ready(pl2)) {
        const im = images[pl2];
        const w = 165, h = w * (im.naturalHeight / im.naturalWidth || 0.66);
        const sway = Math.sin(now * 0.0018 + 1.9) * 6;
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.translate(648 + sway * 0.4, 479);
        ctx.rotate(0.14 + sway * 0.012);
        ctx.drawImage(im, -w * 0.48, -h * 0.94, w, h);
        ctx.restore();
      }
    }
    for (const p of hoodSmoke) {
      const lifeRatio = Math.max(0, p.life / p.maxLife);
      const fadeIn = Math.min(1, (1 - lifeRatio) * 5);
      const alpha = lifeRatio * lifeRatio * fadeIn;
      const sk = `hood-smoke-${p.frame}`;
      if (p.isSprite && ready(sk)) {
        const im = images[sk];
        const pw = p.w;
        const ph = pw * (im.naturalHeight / im.naturalWidth || 0.66);
        ctx.save();
        ctx.globalAlpha = alpha * 0.56;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(im, -pw / 2, -ph * 0.85, pw, ph);
        ctx.restore();
      } else {
        // Soft feathered radial wisp (zero crisp edge!)
        ctx.save();
        const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
        grad.addColorStop(0, `rgba(74, 72, 78, ${(alpha * 0.34).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(116, 112, 120, ${(alpha * 0.16).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(130, 125, 134, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // Glass shards
    for (const s of shards) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = `rgba(210, 232, 248, ${Math.min(1, s.life / 40).toFixed(2)})`;
      ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
      ctx.restore();
    }

    // Emeralds & golden rings
    for (const it of items) {
      const k = `${it.type}-${it.idx}`;
      if (!ready(k)) continue;
      const img = images[k];
      const ih = it.size;
      const iw = ih * (img.naturalWidth / img.naturalHeight || 1);
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.rotate(it.rot);
      ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
      ctx.restore();
    }

    // KO Sonic
    if (sonicSpawned && ready('sonic')) {
      ctx.save();
      ctx.translate(sonic.x, sonic.y - 18);
      ctx.rotate(sonic.rot);
      ctx.drawImage(images.sonic, -82, -55, 164, 110);
      ctx.restore();
    }

    // 10. Fighter shadow + sprite
    if (p1) {
      const air = Math.max(0.45, 1 + p1.y / 320);
      ctx.save();
      ctx.translate(p1.x, groundY - 2);
      ctx.scale(1, 0.16);
      ctx.fillStyle = `rgba(14, 9, 5, ${(0.34 * air).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(0, 0, 88 * air, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      deps.drawFighter(p1);
    }

    // Hit sparks
    for (const s of sparks) {
      const size = (s.heavy ? 26 : 18) + s.age * 4;
      ctx.save();
      ctx.strokeStyle = '#ffce79';
      ctx.lineWidth = Math.max(1, 8 - s.age * 0.55);
      for (let i = 0; i < 7; i++) {
        const a = i * (Math.PI * 2 / 7);
        ctx.beginPath();
        ctx.moveTo(s.x + Math.cos(a) * size * 0.35, s.y + Math.sin(a) * size * 0.35);
        ctx.lineTo(s.x + Math.cos(a) * size, s.y + Math.sin(a) * size);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 11. Subtle foreground grass corners (depth/sway, never blocking action)
    if (ready('fg-0')) {
      const im = images['fg-0'];
      const w = 220, h = w * (im.naturalHeight / im.naturalWidth || 0.4);
      ctx.save();
      ctx.translate(90, 728);
      ctx.rotate(Math.sin(now * 0.0014) * 0.018);
      ctx.drawImage(im, -106, -h, w, h);
      ctx.restore();
    }
    if (ready('fg-1')) {
      const im = images['fg-1'];
      const w = 135, h = w * (im.naturalHeight / im.naturalWidth || 0.85);
      ctx.save();
      ctx.translate(1222, 728);
      ctx.rotate(Math.sin(now * 0.0016 + 1.2) * 0.022);
      ctx.drawImage(im, -w / 2, -h, w, h);
      ctx.restore();
    }

    // 12. Top HUD: Timer + Crown HP bar
    const sec = Math.max(0, Math.ceil(ticksLeft / 60));
    ctx.save();
    ctx.fillStyle = '#22241F';
    ctx.strokeStyle = '#676D5C';
    ctx.lineWidth = 3;
    ctx.fillRect(600, 14, 80, 56);
    ctx.strokeRect(600, 14, 80, 56);
    ctx.font = '800 38px "Montserrat", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = sec <= 4 ? '#ff7b54' : '#E3DFCF';
    ctx.fillText(String(sec), 640, 44);

    const bw = 480, bx = 700, by = 22, bh = 38;
    ctx.lineWidth = 6; ctx.strokeStyle = '#0b100dd9'; ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#22241F'; ctx.fillRect(bx, by, bw, bh);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#676D5C'; ctx.strokeRect(bx, by, bw, bh);
    const ratio = Math.max(0, Math.min(1, hp / MAX_HP));
    if (ratio > 0) {
      ctx.fillStyle = ratio > 0.5 ? '#D6B34E' : ratio > 0.12 ? '#e07a3d' : '#c9453c';
      ctx.fillRect(bx + 4, by + 4, Math.round((bw - 8) * ratio), bh - 8);
    }
    ctx.font = '800 17px "Montserrat", system-ui, sans-serif';
    ctx.fillStyle = '#E3DFCF';
    ctx.textAlign = 'left';
    ctx.fillText('CROWN S150', bx + 14, by + bh / 2 + 1);
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(ratio * 100)}%`, bx + bw - 14, by + bh / 2 + 1);
    ctx.restore();
  }

  return { isActive, isFinished, start, stop, update, draw };
})();
