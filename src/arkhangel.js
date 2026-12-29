'use strict';

window.fightArkhangel = (() => {
  const BASE = 'assets/locations/bonus/arkhangel-animation-pack';
  const SW = 1672;
  const SH = 941;

  let active = false;
  let raf = 0;
  let startTime = 0;
  let loaded = false;
  let onRetry = null;
  let onMenu = null;
  let lastBurstL = -1;
  let lastBurstR = -1;
  const imgs = {};

  const REFLECTIONS = [
    { x: 220, y: 620, phase: 0, flip: false, alpha: 0.72 },
    { x: 520, y: 545, phase: 2, flip: true, alpha: 0.52 },
    { x: 1180, y: 560, phase: 4, flip: false, alpha: 0.55 },
    { x: 1450, y: 660, phase: 6, flip: true, alpha: 0.68 },
    { x: 960, y: 515, phase: 1, flip: false, alpha: 0.36 },
  ];

  function load() {
    if (loaded) return;
    loaded = true;
    const files = {
      lake: 'lake-clean.png',
      cloudsFar: 'clouds-far.png',
      cloudsNear: 'clouds-near.png',
      boat: 'boat-and-fisherman.png',
      splash: 'fx-hull-splash-4x2.png',
      refl: 'fx-lake-reflection-4x2.png',
      smoke: 'fx-cigarette-smoke-4x2.png',
      ember: 'fx-cigarette-ember-4x2.png',
      glint: 'fx-bottle-glint-4x2.png',
    };
    for (const [k, f] of Object.entries(files)) {
      const im = new Image();
      im.src = `${BASE}/${f}`;
      imgs[k] = im;
    }
  }

  const ready = k => imgs[k] && imgs[k].complete && imgs[k].naturalWidth > 0;

  function drawSheetFrame(ctx, key, fw, fh, frameIdx, anchorX, anchorY, sceneX, sceneY, opts = {}) {
    if (!ready(key)) return;
    const col = frameIdx % 4;
    const row = Math.floor(frameIdx / 4);
    ctx.save();
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    ctx.translate(sceneX, sceneY);
    if (opts.flipX) ctx.scale(-1, 1);
    ctx.drawImage(
      imgs[key],
      col * fw, row * fh, fw, fh,
      -anchorX, -anchorY, fw, fh
    );
    ctx.restore();
  }

  function drawCloudLayer(ctx, key, speedPx, elapsedSec, baseY, alpha, initX = 0) {
    if (!ready(key)) return;
    const im = imgs[key];
    const w = im.naturalWidth;
    const h = im.naturalHeight;
    const span = SW + w;
    const offset = (((elapsedSec * speedPx) + initX) % span) - w;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, Math.round(offset), baseY, w, h);
    if (offset > 0) ctx.drawImage(im, Math.round(offset - span), baseY, w, h);
    else if (offset + w < SW) ctx.drawImage(im, Math.round(offset + span), baseY, w, h);
    ctx.restore();
  }

  function draw(ctx, now) {
    const elapsed = Math.max(0, (now - startTime) / 1000);
    const cw = ctx.canvas.width;
    const ch = ctx.canvas.height;
    const scaleX = cw / SW;
    const scaleY = ch / SH;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cw, ch);
    ctx.scale(scaleX, scaleY);

    // 1. Static clean lake & twilight sky
    if (ready('lake')) {
      ctx.drawImage(imgs.lake, 0, 0, SW, SH);
    } else {
      ctx.fillStyle = '#1b2232';
      ctx.fillRect(0, 0, SW, SH);
    }

    // 2. Drifting clouds clipped strictly to y < 390
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, SW, 390);
    ctx.clip();
    drawCloudLayer(ctx, 'cloudsFar', 5, elapsed, 78, 0.78, 1180);
    drawCloudLayer(ctx, 'cloudsNear', 12, elapsed, 170, 0.88, 620);
    ctx.restore();

    // 3. Lake reflections behind the boat (5-6 fps, staggered phases)
    const reflBase = Math.floor(elapsed * 5.5);
    for (const r of REFLECTIONS) {
      drawSheetFrame(ctx, 'refl', 320, 96, (reflBase + r.phase) % 8, 160, 48, r.x, r.y, {
        flipX: r.flip,
        alpha: r.alpha,
      });
    }

    // 4. Gently bobbing boat + fisherman (pivot 836, 820; ±3px Y, ±0.4° over 3.4s)
    const phase = (elapsed / 3.4) * Math.PI * 2;
    const bobY = Math.sin(phase) * 3;
    const tiltRad = Math.sin(phase - 0.5) * (0.4 * Math.PI / 180);

    ctx.save();
    ctx.translate(836, 820 + bobY);
    ctx.rotate(tiltRad);
    ctx.translate(-836, -820);

    if (ready('boat')) {
      ctx.drawImage(imgs.boat, 0, 0, SW, SH);
    }

    // 6. Cigarette ember, smoke, and bottle glint attached to the boat!
    const cigFrame = Math.floor(elapsed * 7) % 8;
    drawSheetFrame(ctx, 'ember', 32, 32, cigFrame, 16, 16, 685, 710, { alpha: 0.82 });
    drawSheetFrame(ctx, 'smoke', 128, 176, cigFrame, 64, 168, 685, 710, { alpha: 0.92 });

    // Bottle glint: 12 fps burst (8 frames = 0.67s) once every 4.5s
    const glintCycle = elapsed % 4.5;
    if (glintCycle >= 1.2 && glintCycle < 1.2 + 8 / 12) {
      const gf = Math.min(7, Math.floor((glintCycle - 1.2) * 12));
      drawSheetFrame(ctx, 'glint', 48, 32, gf, 24, 16, 899, 496, { alpha: 0.95 });
    }
    ctx.restore();

    // 5. Hull splashes at waterline (8 fps bursts with calm pauses between bursts)
    const splashBurst = (t, offsetSec) => {
      const shifted = t + offsetSec;
      const cycle = Math.floor(shifted / 3.2);
      const cyc = shifted - cycle * 3.2;
      if (cyc < 1.0) return { frame: Math.min(7, Math.floor(cyc * 8)), cycle };
      return { frame: -1, cycle };
    };
    const spL = splashBurst(elapsed, 0);
    if (spL.frame >= 0) {
      drawSheetFrame(ctx, 'splash', 256, 96, spL.frame, 128, 88, 392, 916 + bobY * 0.4, { alpha: 0.78 });
      if (spL.frame === 2 && lastBurstL !== spL.cycle) {
        lastBurstL = spL.cycle;
        window.fightAudio?.playHullSplash?.(-0.45);
      }
    }
    const spR = splashBurst(elapsed, 1.45);
    if (spR.frame >= 0) {
      drawSheetFrame(ctx, 'splash', 256, 96, spR.frame, 128, 88, 1272, 914 + bobY * 0.4, { flipX: true, alpha: 0.78 });
      if (spR.frame === 2 && lastBurstR !== spR.cycle) {
        lastBurstR = spR.cycle;
        window.fightAudio?.playHullSplash?.(0.45);
      }
    }

    // Smooth fade-in from black (first 0.9s)
    if (elapsed < 0.9) {
      ctx.fillStyle = `rgba(0, 0, 0, ${(1 - elapsed / 0.9).toFixed(3)})`;
      ctx.fillRect(0, 0, SW, SH);
    }

    ctx.restore();
  }

  function tick(now) {
    if (!active) return;
    const canvas = document.getElementById('arkhangel-canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      draw(ctx, now);
    }
    raf = requestAnimationFrame(tick);
  }

  function start(callbacks = {}) {
    load();
    onRetry = callbacks.onRetry || null;
    onMenu = callbacks.onMenu || null;
    active = true;
    startTime = performance.now();
    lastBurstL = -1;
    lastBurstR = -1;
    const screen = document.getElementById('arkhangel-screen');
    if (screen) screen.hidden = false;
    const creditsEl = document.getElementById('arkhangel-credits');
    const trackEl = document.getElementById('arkhangel-credits-track');
    if (creditsEl) {
      const showCredits = Boolean(callbacks.credits);
      creditsEl.hidden = !showCredits;
      if (showCredits && trackEl) {
        trackEl.style.animation = 'none';
        void trackEl.offsetWidth;
        trackEl.style.animation = '';
      }
      if (showCredits) {
        const ht = document.getElementById('header-title');
        const mu = document.getElementById('matchup');
        if (ht) { ht.textContent = 'ФИНАЛ · ПАТЛАЧ'; ht.hidden = false; }
        if (mu) mu.textContent = 'ТИТРЫ';
      }
    }
    window.fightAudio?.setAmbient(false);
    window.fightAudio?.setArkhangelAudio?.(true);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    active = false;
    cancelAnimationFrame(raf);
    raf = 0;
    window.fightAudio?.setArkhangelAudio?.(false);
    const screen = document.getElementById('arkhangel-screen');
    if (screen) screen.hidden = true;
    const creditsEl = document.getElementById('arkhangel-credits');
    if (creditsEl) creditsEl.hidden = true;
  }

  function bindUi() {
    document.getElementById('arkhangel-retry')?.addEventListener('click', () => {
      stop();
      onRetry?.();
    });
    document.getElementById('arkhangel-menu')?.addEventListener('click', () => {
      stop();
      onMenu?.();
    });
  }

  function handleKey(event) {
    if (!active) return false;
    if (event.key === 'Escape') {
      event.preventDefault();
      stop();
      onMenu?.();
      return true;
    }
    return false;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindUi);
  } else {
    bindUi();
  }

  return { isActive: () => active, start, stop, draw, handleKey };
})();
