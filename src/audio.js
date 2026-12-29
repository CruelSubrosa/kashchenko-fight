'use strict';

window.fightAudio = (() => {
  const MUTE_KEY = 'kashchenko_muted_v1';
  // Master output lowered 15% globally from 0.88 -> 0.748 (covers all buses: ambient, FX, story, bonus, Arkhangel).
  const MASTER_VOLUME = 0.88 * 0.85;
  let ctx = null;
  let master = null;
  let ambientGain = null;
  let parkGain = null;
  let penoGain = null;
  let ozonGain = null;
  let arenaGain = null;
  let crowdBoost = null;
  let pinkBuf = null;
  let whiteBuf = null;
  let locationId = 'park';
  let muted = false;
  let ambientActive = false;
  let crowdTimer = 0;
  let trafficTimer = 0;
  let fxGain = null;
  let birdTimer = 0;
  let waveTimer = 0;

  try {
    muted = localStorage.getItem(MUTE_KEY) === '1';
  } catch {}

  function createNoiseBuffers(ac) {
    const pinkLen = ac.sampleRate * 4;
    pinkBuf = ac.createBuffer(1, pinkLen, ac.sampleRate);
    const p = pinkBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pinkLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    // Crossfade loop seam so 4s pink noise wraps seamlessly
    const fade = Math.floor(ac.sampleRate * 0.15);
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      p[i] = p[i] * k + p[pinkLen - fade + i] * (1 - k);
    }

    const whiteLen = ac.sampleRate;
    whiteBuf = ac.createBuffer(1, whiteLen, ac.sampleRate);
    const w = whiteBuf.getChannelData(0);
    for (let i = 0; i < whiteLen; i++) w[i] = Math.random() * 2 - 1;
  }

  function makeLoop(buffer, offset = 0) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.start(0, offset % buffer.duration);
    return src;
  }

  function addLfo(freq, depth, target, base = 0) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = depth;
    if (base) target.value = base;
    osc.connect(gain).connect(target);
    osc.start();
  }

  function buildParkBus() {
    parkGain = ctx.createGain();
    parkGain.gain.value = 0;
    parkGain.connect(ambientGain);

    // Warm wind through trees (softer)
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.Q.value = 1.1;
    addLfo(0.09, 140, windFilter.frequency, 360);
    const windVol = ctx.createGain();
    addLfo(0.13, 0.018, windVol.gain, 0.044);
    makeLoop(pinkBuf, 0.3).connect(windFilter).connect(windVol).connect(parkGain);

    // Rustling leaves
    const leafFilter = ctx.createBiquadFilter();
    leafFilter.type = 'bandpass';
    leafFilter.Q.value = 2.0;
    addLfo(0.17, 550, leafFilter.frequency, 2350);
    const leafVol = ctx.createGain();
    addLfo(0.21, 0.014, leafVol.gain, 0.028);
    makeLoop(pinkBuf, 1.7).connect(leafFilter).connect(leafVol).connect(parkGain);

    // Lively crowd murmur with 3 bands
    crowdBoost = ctx.createGain();
    crowdBoost.gain.value = 0.095;
    crowdBoost.connect(parkGain);
    const crowdBands = [
      [380, 3.0, 0.43],
      [760, 3.4, 0.67],
      [1220, 3.2, 0.91],
    ];
    for (const [freq, q, lfoFreq] of crowdBands) {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      const flutter = ctx.createGain();
      addLfo(lfoFreq, 0.22, flutter.gain, 0.8);
      makeLoop(pinkBuf, freq * 0.003).connect(f).connect(flutter).connect(crowdBoost);
    }
  }

  function buildPenoBus() {
    penoGain = ctx.createGain();
    penoGain.gain.value = 0;
    penoGain.connect(ambientGain);

    // Soft forest & grass breeze
    const breeze = ctx.createBiquadFilter();
    breeze.type = 'bandpass';
    breeze.Q.value = 1.2;
    addLfo(0.13, 300, breeze.frequency, 1150);
    const breezeVol = ctx.createGain();
    addLfo(0.11, 0.02, breezeVol.gain, 0.056);
    makeLoop(pinkBuf, 0.8).connect(breeze).connect(breezeVol).connect(penoGain);

    // Leaf & shore grass rustle
    const leafBand = ctx.createBiquadFilter();
    leafBand.type = 'bandpass';
    leafBand.Q.value = 1.5;
    addLfo(0.18, 480, leafBand.frequency, 2300);
    const leafVol = ctx.createGain();
    addLfo(0.22, 0.022, leafVol.gain, 0.056);
    makeLoop(pinkBuf, 1.2).connect(leafBand).connect(leafVol).connect(penoGain);

    // Water ripple at shore
    const ripple = ctx.createBiquadFilter();
    ripple.type = 'bandpass';
    ripple.Q.value = 2.0;
    addLfo(0.29, 240, ripple.frequency, 880);
    const rippleVol = ctx.createGain();
    addLfo(0.31, 0.022, rippleVol.gain, 0.064);
    makeLoop(pinkBuf, 2.0).connect(ripple).connect(rippleVol).connect(penoGain);
  }

  function buildOzonBus() {
    ozonGain = ctx.createGain();
    ozonGain.gain.value = 0;
    ozonGain.connect(ambientGain);

    // Warm indoor room tone (no wind)
    const room = ctx.createBiquadFilter();
    room.type = 'lowpass';
    room.frequency.value = 165;
    const roomVol = ctx.createGain();
    roomVol.gain.value = 0.022;
    makeLoop(pinkBuf, 0.5).connect(room).connect(roomVol).connect(ozonGain);

    // Soft distant city traffic bed behind glass
    const road = ctx.createBiquadFilter();
    road.type = 'bandpass';
    road.frequency.value = 210;
    road.Q.value = 0.9;
    const roadVol = ctx.createGain();
    addLfo(0.11, 0.006, roadVol.gain, 0.018);
    makeLoop(pinkBuf, 2.4).connect(road).connect(roadVol).connect(ozonGain);

    // Quiet TV hiss
    const tvFilter = ctx.createBiquadFilter();
    tvFilter.type = 'bandpass';
    tvFilter.frequency.value = 1550;
    tvFilter.Q.value = 2.2;
    const tvVol = ctx.createGain();
    addLfo(0.18, 0.006, tvVol.gain, 0.014);
    makeLoop(whiteBuf, 0.1).connect(tvFilter).connect(tvVol).connect(ozonGain);

    // Very quiet TV line whistle
    const tvLine = ctx.createOscillator();
    const tvLineVol = ctx.createGain();
    tvLine.type = 'sine';
    tvLine.frequency.value = 6400;
    tvLineVol.gain.value = 0.0005;
    tvLine.connect(tvLineVol).connect(ozonGain);
    tvLine.start();

    const hum = ctx.createOscillator();
    const humVol = ctx.createGain();
    hum.type = 'sine';
    hum.frequency.value = 100;
    addLfo(0.18, 0.003, humVol.gain, 0.009);
    hum.connect(humVol).connect(ozonGain);
    hum.start();
  }

  function buildArenaBus() {
    arenaGain = ctx.createGain();
    arenaGain.gain.value = 0;
    arenaGain.connect(ambientGain);

    // Steady ventilation and computer fans.
    const room = ctx.createBiquadFilter();
    room.type = 'lowpass';
    room.frequency.value = 620;
    const roomVol = ctx.createGain();
    roomVol.gain.value = 0.065;
    makeLoop(pinkBuf, 1.2).connect(room).connect(roomVol).connect(arenaGain);

    const fans = ctx.createBiquadFilter();
    fans.type = 'bandpass';
    fans.Q.value = 0.8;
    addLfo(0.08, 180, fans.frequency, 2200);
    const fansVol = ctx.createGain();
    addLfo(0.13, 0.003, fansVol.gain, 0.012);
    makeLoop(whiteBuf, 0.4).connect(fans).connect(fansVol).connect(arenaGain);

    // Quiet electrical hum under the fan noise.
    const hum = ctx.createOscillator();
    const humVol = ctx.createGain();
    hum.type = 'sine';
    hum.frequency.value = 100;
    humVol.gain.value = 0.005;
    hum.connect(humVol).connect(arenaGain);
    hum.start();
  }

  function isActiveAudio() {
    return ctx && ctx.state === 'running' && !muted && !document.hidden;
  }

  function triggerClap(t, bus, vol = 0.022) {
    const src = ctx.createBufferSource();
    src.buffer = whiteBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1150 + Math.random() * 600;
    f.Q.value = 1.3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.048);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = (Math.random() * 1.4) - 0.7;
      src.connect(f).connect(g).connect(pan).connect(bus);
    } else {
      src.connect(f).connect(g).connect(bus);
    }
    src.start(t, Math.random() * 0.3, 0.055);
  }

  function spawnFormantVoice(now, bus, dur, fStart, fEnd, v1Start, v1End, v2Start, v2End, vol, type = 'sawtooth') {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(fEnd, now + dur);

    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 3.2;
    f1.frequency.setValueAtTime(v1Start, now);
    f1.frequency.exponentialRampToValueAtTime(v1End, now + dur);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 3.8;
    f2.frequency.setValueAtTime(v2Start, now);
    f2.frequency.exponentialRampToValueAtTime(v2End, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.11, dur * 0.28));
    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);

    const warm = ctx.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = fEnd < fStart ? 1350 : 2000;

    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = (Math.random() * 1.4) - 0.7;
      g.connect(warm).connect(pan).connect(bus);
    } else {
      g.connect(warm).connect(bus);
    }
    osc.connect(f1).connect(g);
    osc.connect(f2).connect(g);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  const FIGHTER_WEIGHT = { flint: 0.62, brick: 0.78, urban: 1.0, maslo: 0.58 };
  const HIT_LEVEL = 1, SLAM_LEVEL = 1, GONG_LEVEL = 1;
  function weightOf(id) { return FIGHTER_WEIGHT[id] ?? 0.75; }
  function vary(v, pct) { return v * (1 + (Math.random() * 2 - 1) * pct); }
  function fxPan(spread = 0.3) {
    if (!ctx.createStereoPanner) return null;
    const p = ctx.createStereoPanner();
    p.pan.value = (Math.random() * 2 - 1) * spread;
    p.connect(fxGain);
    return p;
  }
  function noiseLayer(t, dest, o) {
    const src = ctx.createBufferSource();
    src.buffer = o.buf === 'pink' ? pinkBuf : whiteBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.Q.value = vary(o.q ?? 1, 0.1);
    const d = vary(o.d, 0.15);
    f.frequency.setValueAtTime(vary(o.f0, 0.06), t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(vary(o.f1, 0.06), t + (o.sweep ?? o.a + d));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(o.peak, t + o.a);
    g.gain.exponentialRampToValueAtTime(0.0005, t + o.a + d);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * (o.buf === 'pink' ? 3.2 : 0.7), o.a + d + 0.03);
  }
  function toneLayer(t, dest, o) {
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    const d = vary(o.d, 0.15);
    osc.frequency.setValueAtTime(vary(o.f0, 0.05), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, vary(o.f1, 0.05)), t + (o.sweep ?? o.a + d));
    let node = osc;
    if (o.lp) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = o.lp;
      osc.connect(lp);
      node = lp;
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(o.peak, t + o.a);
    g.gain.exponentialRampToValueAtTime(0.0005, t + o.a + d);
    node.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + o.a + d + 0.03);
  }

  function gong(t, dest, base, dur, peak) {
    const ratios = [1, 1.48, 2.13, 2.97, 4.16];
    const amps = [1, 0.55, 0.4, 0.28, 0.18];
    ratios.forEach((r, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = vary(base * r, 0.015);
      const g = ctx.createGain();
      const d = dur * (1 - i * 0.13);
      g.gain.setValueAtTime(0.0005, t);
      g.gain.linearRampToValueAtTime(peak * amps[i], t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0005, t + d);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + d + 0.03);
    });
    noiseLayer(t, dest, { buf: 'white', type: 'bandpass', q: 1, f0: 2600, a: 0.001, d: 0.03, peak: 0.05 });
    toneLayer(t, dest, { type: 'sine', f0: base / 2, f1: base / 2, a: 0.005, d: dur * 0.8, peak: 0.05 });
    noiseLayer(t, dest, { buf: 'pink', type: 'bandpass', q: 2, f0: 3200, a: 0.03, d: 0.9, peak: 0.02 });
  }

  function scheduleParkCrowd() {
    clearTimeout(crowdTimer);
    if (!ctx) return;
    crowdTimer = setTimeout(() => {
      if (isActiveAudio() && ambientActive && locationId === 'park') {
        const now = ctx.currentTime + 0.02;
        if (Math.random() < 0.55) {
          const n = 2 + Math.floor(Math.random() * 2);
          for (let i = 0; i < n; i++) {
            const pitch = 175 + Math.random() * 85;
            spawnFormantVoice(now + i * 0.06, parkGain, 0.35 + Math.random() * 0.25,
              pitch, pitch * (0.95 + Math.random() * 0.2),
              480, 720, 1050, 1380, 0.048, i % 2 ? 'triangle' : 'sawtooth');
          }
        } else {
          const claps = 2 + Math.floor(Math.random() * 3);
          for (let i = 0; i < claps; i++) triggerClap(now + i * 0.13 + Math.random() * 0.05, parkGain, 0.032);
        }
      }
      scheduleParkCrowd();
    }, 1400 + Math.random() * 1800);
  }

  function scheduleOzonTraffic() {
    clearTimeout(trafficTimer);
    if (!ctx) return;
    trafficTimer = setTimeout(() => {
      if (isActiveAudio() && ambientActive && locationId === 'ozon') {
        const now = ctx.currentTime + 0.02;
        const dur = 2.6 + Math.random() * 1.2;
        const src = ctx.createBufferSource();
        src.buffer = pinkBuf;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = 1.1;
        f.frequency.setValueAtTime(115, now);
        f.frequency.exponentialRampToValueAtTime(240, now + dur * 0.45);
        f.frequency.exponentialRampToValueAtTime(95, now + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(0.032, now + dur * 0.45);
        g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
        const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        if (pan) {
          const dir = Math.random() < 0.5 ? 1 : -1;
          pan.pan.setValueAtTime(-0.75 * dir, now);
          pan.pan.linearRampToValueAtTime(0.75 * dir, now + dur);
          src.connect(f).connect(g).connect(pan).connect(ozonGain);
        } else {
          src.connect(f).connect(g).connect(ozonGain);
        }
        src.start(now, Math.random() * 1.5, dur + 0.05);
      }
      scheduleOzonTraffic();
    }, 3000 + Math.random() * 3400);
  }

  function scheduleWaveLap() {
    clearTimeout(waveTimer);
    if (!ctx) return;
    waveTimer = setTimeout(() => {
      if (isActiveAudio() && ambientActive && locationId === 'peno') {
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = pinkBuf;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = 1.5;
        f.frequency.setValueAtTime(260, now);
        f.frequency.exponentialRampToValueAtTime(680, now + 0.2);
        f.frequency.exponentialRampToValueAtTime(220, now + 0.68);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(0.072, now + 0.2);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.72);
        src.connect(f).connect(g).connect(penoGain);
        src.start(now, Math.random() * 2.5, 0.75);

        if (Math.random() < 0.45) {
          const drop = ctx.createOscillator();
          const dg = ctx.createGain();
          const base = 820 + Math.random() * 780;
          drop.frequency.setValueAtTime(base, now + 0.14);
          drop.frequency.exponentialRampToValueAtTime(base * 1.4, now + 0.2);
          dg.gain.setValueAtTime(0.0005, now + 0.14);
          dg.gain.linearRampToValueAtTime(0.011, now + 0.155);
          dg.gain.exponentialRampToValueAtTime(0.0005, now + 0.22);
          drop.connect(dg).connect(penoGain);
          drop.start(now + 0.14);
          drop.stop(now + 0.23);
        }
      }
      scheduleWaveLap();
    }, 950 + Math.random() * 1200);
  }

  function triggerBird(now) {
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = (Math.random() * 1.3) - 0.65;
      pan.connect(penoGain);
    }
    const dest = pan || penoGain;
    const notes = 2 + Math.floor(Math.random() * 3);
    const kind = Math.floor(Math.random() * 3);
    let t = now;
    for (let i = 0; i < notes; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = kind === 2 ? 'triangle' : 'sine';
      const dur = kind === 1 ? 0.065 : 0.095;
      const startF = kind === 2 ? 1850 + i * 240 : 2400 + Math.random() * 600;
      const endF = kind === 0 ? startF * 1.24 : kind === 1 ? startF * 0.8 : startF * 1.12;
      osc.frequency.setValueAtTime(startF, t);
      osc.frequency.exponentialRampToValueAtTime(endF, t + dur);
      g.gain.setValueAtTime(0.0005, t);
      g.gain.linearRampToValueAtTime(0.013, t + dur * 0.28);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + dur + 0.01);
      t += dur + 0.04 + Math.random() * 0.05;
    }
  }

  function scheduleBird() {
    clearTimeout(birdTimer);
    if (!ctx) return;
    birdTimer = setTimeout(() => {
      if (isActiveAudio() && ambientActive && locationId === 'peno') {
        triggerBird(ctx.currentTime + 0.02);
      }
      scheduleBird();
    }, 1800 + Math.random() * 2800);
  }

  function syncMix() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const active = !muted && !document.hidden;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(active ? MASTER_VOLUME : 0, now, 0.08);
    // Only the selected stage may be audible, including during menu transitions.
    for (const [id, bus, volume] of [
      ['park', parkGain, 0.85], ['peno', penoGain, 0.95],
      ['ozon', ozonGain, 0.9], ['arena', arenaGain, 0.9]
    ]) {
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(ambientActive && locationId === id ? volume : 0, now);
    }
    if (crowdBoost && (!ambientActive || locationId !== 'park')) {
      crowdBoost.gain.cancelScheduledValues(now);
      crowdBoost.gain.setValueAtTime(0.095, now);
    }
    ambientGain.gain.setTargetAtTime(ambientActive ? 1 : 0, now, 0.08);
    if (active && ctx.state === 'running') {
      if (arkhangelActive && !arkhangelNodes.length) startArkhangelNodes();
      if (pendingStoryScene) {
        const nextScene = pendingStoryScene;
        pendingStoryScene = null;
        playStorySceneNow(nextScene, now);
      }
    }
  }

  function unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!ctx) {
      ctx = new AudioCtx();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 8;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;
      comp.connect(ctx.destination);
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(comp);
      ambientGain = ctx.createGain();
      ambientGain.gain.value = 0;
      ambientGain.connect(master);
      fxGain = ctx.createGain();
      fxGain.gain.value = 0.88;
      fxGain.connect(master);
      createNoiseBuffers(ctx);
      buildParkBus();
      buildPenoBus();
      buildOzonBus();
      buildArenaBus();
      scheduleParkCrowd();
      scheduleOzonTraffic();
      scheduleWaveLap();
      scheduleBird();
    }
    if (ctx.state === 'suspended') ctx.resume().then(syncMix).catch(() => {});
    else syncMix();
    return true;
  }

  document.addEventListener('visibilitychange', syncMix);

  let storyScene = null;
  let pendingStoryScene = null;
  let storyNodes = [];
  let storyTimers = [];
  let arkhangelNodes = [];
  let arkhangelActive = false;

  function playStorySceneNow(scene, now) {
    if ((scene === 'lake' || scene === 'city' || scene === 'sea' || scene === 'hum' || scene === 'overcast') && scene === storyScene) return;
    stopStoryNodes();
    if (scene === 'lake') startLake(now);
    else if (scene === 'city') startCity(now);
    else if (scene === 'sea') startSea(now);
    else if (scene === 'hum') startHum(now);
    else if (scene === 'notify') startNotify(now);
    else if (scene === 'overcast') startOvercast(now);
    else if (scene === 'sting1') startSting1(now);
    else if (scene === 'sting2') startSting2(now);
  }

  function stopArkhangelNodes() {
    arkhangelNodes.forEach(n => {
      try { n.stop && n.stop(); } catch {}
      try { n.disconnect && n.disconnect(); } catch {}
    });
    arkhangelNodes = [];
  }

  function startArkhangelNodes() {
    if (!ctx || ctx.state !== 'running' || muted || arkhangelNodes.length) return;
    const now = ctx.currentTime;
    // Soft twilight air over calm lake (breathing lowpass pink noise)
    const src = makeLoop(pinkBuf, 0.3);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 285;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.11;
    lfoGain.gain.value = 75;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start(now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.9);
    src.connect(lp).connect(g).connect(fxGain);

    // Very faint cool breeze shimmer above water
    const airSrc = makeLoop(pinkBuf, 1.9);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 0.9;
    const ag = ctx.createGain();
    ag.gain.setValueAtTime(0.0005, now);
    ag.gain.linearRampToValueAtTime(0.026, now + 1.1);
    airSrc.connect(bp).connect(ag).connect(fxGain);

    arkhangelNodes.push(src, lp, lfo, lfoGain, g, airSrc, bp, ag);
  }

  function stopStoryNodes() {
    storyTimers.forEach(t => clearInterval(t));
    storyTimers = [];
    storyNodes.forEach(n => {
      try { n.stop && n.stop(); } catch {}
      try { n.disconnect && n.disconnect(); } catch {}
    });
    storyNodes = [];
    storyScene = null;
  }

  function startLake(now) {
    storyScene = 'lake';
    // Gentle lake water & forest breeze: pink noise through breathing lowpass
    const src = makeLoop(pinkBuf, 0);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 380;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.2;
    lfoGain.gain.value = 170;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start();
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.35);
    src.connect(lp).connect(g).connect(fxGain);
    storyNodes.push(src, lp, lfo, lfoGain, g);
    // Immediate soft chirp + periodic distant forest bird
    const playChirp = (t) => {
      if (!isActiveAudio()) return;
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2350 + Math.random() * 250, t);
      osc.frequency.exponentialRampToValueAtTime(3250, t + 0.04);
      osc.frequency.exponentialRampToValueAtTime(2050, t + 0.09);
      og.gain.setValueAtTime(0.0005, t);
      og.gain.linearRampToValueAtTime(0.032, t + 0.02);
      og.gain.exponentialRampToValueAtTime(0.0005, t + 0.095);
      osc.connect(og).connect(fxGain);
      osc.start(t);
      osc.stop(t + 0.11);
      storyNodes.push(osc, og);
    };
    playChirp(now + 0.45);
    const birdTimer = setInterval(() => playChirp(ctx.currentTime + 0.02), 1400);
    storyTimers.push(birdTimer);
  }

  function startCity(now) {
    storyScene = 'city';
    // Muffled city hum
    const src = makeLoop(pinkBuf, 0.7);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 250;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.25);
    src.connect(lp).connect(g).connect(fxGain);
    storyNodes.push(src, lp, g);
    // Continuous muffled distant police siren starting immediately
    const sOsc = ctx.createOscillator();
    const sLfo = ctx.createOscillator();
    const sLfoGain = ctx.createGain();
    const sLp = ctx.createBiquadFilter();
    const sGain = ctx.createGain();
    sOsc.type = 'triangle';
    sOsc.frequency.value = 690;
    sLfo.frequency.value = 0.65;
    sLfoGain.gain.value = 130;
    sLfo.connect(sLfoGain).connect(sOsc.frequency);
    sLp.type = 'lowpass';
    sLp.frequency.value = 760;
    sGain.gain.setValueAtTime(0.0005, now);
    sGain.gain.linearRampToValueAtTime(0.042, now + 0.55);
    sOsc.connect(sLp).connect(sGain).connect(fxGain);
    sOsc.start(now);
    sLfo.start(now);
    storyNodes.push(sOsc, sLfo, sLfoGain, sLp, sGain);
  }

  function playBassChord(t, freqs, dur, peak, lpStart = 1200, lpEnd = 200) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(lpStart, t);
    lp.frequency.exponentialRampToValueAtTime(lpEnd, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    lp.connect(g).connect(fxGain);
    storyNodes.push(lp, g);
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i], t);
      osc.connect(lp);
      osc.start(t);
      osc.stop(t + dur + 0.03);
      storyNodes.push(osc);
    }
  }

  function startSea(now) {
    storyScene = 'sea';
    // Warm tropical surf & breeze for Vietnam sunset
    const src = makeLoop(pinkBuf, 1.1);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 520;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.24;
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start(now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.4);
    src.connect(lp).connect(g).connect(fxGain);
    storyNodes.push(src, lp, lfo, lfoGain, g);
  }

  function startRoomHum(now, sceneName) {
    storyScene = sceneName;
    // Cold dark apartment tone + quiet CRT monitor hum
    const src = makeLoop(pinkBuf, 0.4);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 155;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.2);
    src.connect(lp).connect(g).connect(fxGain);

    const buzz = ctx.createOscillator();
    const buzzG = ctx.createGain();
    buzz.type = 'sine';
    buzz.frequency.value = 100;
    buzzG.gain.setValueAtTime(0.0005, now);
    buzzG.gain.linearRampToValueAtTime(0.015, now + 0.25);
    buzz.connect(buzzG).connect(fxGain);
    buzz.start(now);

    const over = ctx.createOscillator();
    const overG = ctx.createGain();
    over.type = 'triangle';
    over.frequency.value = 150;
    overG.gain.setValueAtTime(0.0005, now);
    overG.gain.linearRampToValueAtTime(0.004, now + 0.25);
    over.connect(overG).connect(fxGain);
    over.start(now);

    storyNodes.push(src, lp, g, buzz, buzzG, over, overG);
  }

  function startHum(now) {
    startRoomHum(now, 'hum');
  }

  function startNotify(now) {
    startRoomHum(now, 'notify');
    // Dry flat two-note donation popup ping
    const t = now + 0.14;
    for (const [offset, freq, dur] of [[0, 620, 0.08], [0.075, 830, 0.14]]) {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      og.gain.setValueAtTime(0.0005, t + offset);
      og.gain.linearRampToValueAtTime(0.042, t + offset + 0.008);
      og.gain.exponentialRampToValueAtTime(0.0005, t + offset + dur);
      osc.connect(og).connect(fxGain);
      osc.start(t + offset);
      osc.stop(t + offset + dur + 0.02);
      storyNodes.push(osc, og);
    }
  }

  function startOvercast(now) {
    storyScene = 'overcast';
    // Flat gray coastal balcony air (no warmth, no birds)
    const src = makeLoop(pinkBuf, 1.5);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 0.85; bp.frequency.value = 300;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.13;
    lfoGain.gain.value = 85;
    lfo.connect(lfoGain).connect(bp.frequency);
    lfo.start(now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.35);
    src.connect(bp).connect(g).connect(fxGain);
    storyNodes.push(src, bp, lfo, lfoGain, g);
  }

  function startSting1(now) {
    storyScene = 'sting1';
    // Dramatic "ТУМ!"
    playBassChord(now, [55, 110, 165], 0.65, 0.24, 900, 160);
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(105, now);
    sub.frequency.exponentialRampToValueAtTime(46, now + 0.55);
    sg.gain.setValueAtTime(0.0005, now);
    sg.gain.linearRampToValueAtTime(0.28, now + 0.015);
    sg.gain.exponentialRampToValueAtTime(0.0005, now + 0.6);
    sub.connect(sg).connect(fxGain);
    sub.start(now); sub.stop(now + 0.63);
    storyNodes.push(sub, sg);
  }

  function startSting2(now) {
    storyScene = 'sting2';
    // Iconic "ТУУУМ — ту-дуум!"
    playBassChord(now, [41.2, 82.4, 123.5], 0.62, 0.23, 1200, 220);
    playBassChord(now + 0.64, [49.0, 98.0, 146.8], 0.20, 0.19, 950, 260);
    playBassChord(now + 0.86, [41.2, 82.4, 123.5, 164.8], 1.15, 0.26, 1500, 200);
    const noise = ctx.createBufferSource();
    noise.buffer = whiteBuf;
    const nlp = ctx.createBiquadFilter();
    nlp.type = 'bandpass'; nlp.frequency.value = 900; nlp.Q.value = 0.8;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0005, now + 0.86);
    ng.gain.linearRampToValueAtTime(0.06, now + 0.87);
    ng.gain.exponentialRampToValueAtTime(0.0005, now + 0.98);
    noise.connect(nlp).connect(ng).connect(fxGain);
    noise.start(now + 0.86, Math.random() * 0.3, 0.14);
    storyNodes.push(noise, nlp, ng);
  }

  return {
    unlock,
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch {}
      if (!muted) unlock();
      else syncMix();
      return muted;
    },
    setLocation(id) {
      locationId = id;
      syncMix();
    },
    playCue(f0 = 440, f1 = 660, dur = 0.12) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan() || fxGain;
      toneLayer(now, dest, { type: 'triangle', f0, f1, a: 0.004, d: dur, sweep: dur, peak: 0.09 });
      gong(now, dest, f0 * 0.5, dur * 2.2, 0.05 * GONG_LEVEL);
    },
    playSwing(heavy = false, fighterId = null) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const w = weightOf(fighterId);
      const dest = fxPan() || fxGain;
      const dur = heavy ? 0.14 : 0.1;
      noiseLayer(now, dest, { buf: 'white', type: 'bandpass', q: 1.2, f0: (heavy ? 620 : 900) * (1.15 - 0.3 * w), f1: heavy ? 210 : 320, a: 0.008, d: dur, sweep: dur, peak: heavy ? 0.11 : 0.09 });
      noiseLayer(now + 0.015, dest, { buf: 'pink', type: 'bandpass', q: 0.8, f0: 2400, f1: 900, a: 0.012, d: 0.09, sweep: 0.09, peak: 0.035 });
    },
    playHit(heavy = false, blocked = false, fighterId = null) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan() || fxGain;
      if (blocked) {
        noiseLayer(now, dest, { buf: 'white', type: 'bandpass', q: 1.1, f0: 750, a: 0.002, d: 0.045, peak: 0.07 * HIT_LEVEL });
        toneLayer(now, dest, { type: 'triangle', f0: 320, f1: 140, a: 0.002, d: 0.08, sweep: 0.06, lp: 1200, peak: 0.05 * HIT_LEVEL });
        toneLayer(now, dest, { type: 'sine', f0: 120, f1: 70, a: 0.002, d: 0.05, peak: 0.04 * HIT_LEVEL });
        return;
      }
      noiseLayer(now, dest, { buf: 'white', type: 'bandpass', q: 0.7, f0: 3200, a: 0.001, d: heavy ? 0.022 : 0.018, peak: (heavy ? 0.055 : 0.05) * HIT_LEVEL });
      toneLayer(now, dest, { type: 'sine', f0: heavy ? 150 : 190, f1: heavy ? 42 : 55, a: 0.003, d: heavy ? 0.16 : 0.12, sweep: heavy ? 0.14 : 0.09, peak: (heavy ? 0.10 : 0.09) * HIT_LEVEL });
      if (heavy) toneLayer(now + 0.004, dest, { type: 'sine', f0: 95, f1: 38, a: 0.004, d: 0.22, sweep: 0.14, peak: 0.13 * HIT_LEVEL });
      noiseLayer(now, dest, { buf: 'pink', type: 'lowpass', q: 0.7, f0: heavy ? 700 : 1400, a: 0.004, d: heavy ? 0.13 : 0.07, peak: (heavy ? 0.05 : 0.04) * HIT_LEVEL });
    },
    playDash(back = false, fighterId = null) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const w = weightOf(fighterId);
      const dest = fxPan() || fxGain;
      if (back) {
        noiseLayer(now, dest, { buf: 'pink', type: 'bandpass', q: 0.9, f0: 700 * (1.1 - 0.2 * w), f1: 1900, a: 0.02, d: 0.11, sweep: 0.11, peak: 0.055 });
        return;
      }
      noiseLayer(now, dest, { buf: 'pink', type: 'bandpass', q: 0.9, f0: 500 * (1.1 - 0.2 * w), f1: 1600, a: 0.02, d: 0.16, sweep: 0.09, peak: 0.07 + 0.03 * w });
      noiseLayer(now + 0.09, dest, { buf: 'pink', type: 'bandpass', q: 0.9, f0: 1600, f1: 700, a: 0.01, d: 0.07, sweep: 0.07, peak: 0.04 });
      noiseLayer(now, dest, { buf: 'white', type: 'lowpass', q: 0.8, f0: 1200, a: 0.002, d: 0.03, peak: 0.03 });
    },
    playLanding(fighterId = null, intensity = 1) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const w = weightOf(fighterId);
      const dest = fxPan() || fxGain;
      toneLayer(now, dest, { type: 'sine', f0: 150 - 60 * w, f1: 40, a: 0.002, d: 0.09 + 0.06 * w, sweep: 0.07, peak: (0.06 + 0.08 * w) * intensity });
      noiseLayer(now, dest, { buf: 'white', type: 'bandpass', q: 0.9, f0: 900 - 300 * w, a: 0.001, d: 0.04, peak: (0.03 + 0.03 * w) * intensity });
      noiseLayer(now, dest, { buf: 'pink', type: 'lowpass', q: 0.7, f0: 500, a: 0.004, d: 0.12, peak: 0.025 * w * intensity });
    },
    playBodySlam(fighterId = null) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const w = weightOf(fighterId);
      const dest = fxPan(0.15) || fxGain;
      toneLayer(now, dest, { type: 'sine', f0: 120 - 25 * w, f1: 30, a: 0.003, d: 0.32, sweep: 0.2, peak: 0.18 * SLAM_LEVEL });
      toneLayer(now, dest, { type: 'triangle', f0: 200, f1: 60, a: 0.003, d: 0.18, sweep: 0.12, lp: 800, peak: 0.09 * SLAM_LEVEL });
      noiseLayer(now, dest, { buf: 'white', type: 'bandpass', q: 0.7, f0: 450, a: 0.002, d: 0.09, peak: 0.10 * SLAM_LEVEL });
      noiseLayer(now + 0.015, dest, { buf: 'pink', type: 'lowpass', q: 0.7, f0: 1400, a: 0.015, d: 0.35, peak: 0.05 * (0.6 + 0.4 * w) * SLAM_LEVEL });
    },
    playBodyBounce(fighterId = null) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan() || fxGain;
      toneLayer(now, dest, { type: 'sine', f0: 130, f1: 48, a: 0.002, d: 0.12, sweep: 0.09, peak: 0.08 * SLAM_LEVEL });
      noiseLayer(now, dest, { buf: 'pink', type: 'lowpass', q: 0.7, f0: 600, a: 0.003, d: 0.07, peak: 0.045 * SLAM_LEVEL });
      noiseLayer(now + 0.02, dest, { buf: 'white', type: 'bandpass', q: 0.6, f0: 1800, a: 0.005, d: 0.09, peak: 0.015 * SLAM_LEVEL });
    },
    playCountdownDrum(step = 0) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan(0.1) || fxGain;
      const f0 = [150, 175, 205][step] ?? 150;
      toneLayer(now, dest, { type: 'sine', f0, f1: f0 * 0.4, a: 0.002, d: 0.14, sweep: 0.09, peak: 0.09 + 0.015 * step });
      noiseLayer(now, dest, { buf: 'white', type: 'bandpass', q: 1, f0: 1100, a: 0.001, d: 0.035, peak: 0.04 });
      noiseLayer(now, dest, { buf: 'pink', type: 'lowpass', q: 0.7, f0: 350, a: 0.003, d: 0.11, peak: 0.03 });
    },
    playFightGong() {
      if (!isActiveAudio()) return;
      gong(ctx.currentTime, fxPan(0.1) || fxGain, 140, 1.1, 0.16 * GONG_LEVEL);
    },
    playVictoryGong() {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan(0.1) || fxGain;
      gong(now, dest, 165, 1.6, 0.18 * GONG_LEVEL);
      gong(now + 0.18, dest, 165, 1.2, 0.108 * GONG_LEVEL);
    },
    playDrawDrum() {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan(0.1) || fxGain;
      toneLayer(now, dest, { type: 'sine', f0: 100, f1: 55, a: 0.002, d: 0.16, sweep: 0.12, peak: 0.10 });
      noiseLayer(now, dest, { buf: 'pink', type: 'lowpass', q: 0.7, f0: 400, a: 0.003, d: 0.1, peak: 0.05 });
    },
    playUiDrum(accent = false) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan(0.1) || fxGain;
      toneLayer(now, dest, { type: 'sine', f0: 130, f1: 65, a: 0.002, d: 0.09, sweep: 0.07, peak: accent ? 0.075 : 0.05 });
      noiseLayer(now, dest, { buf: 'white', type: 'bandpass', q: 1, f0: 1100, a: 0.001, d: 0.03, peak: 0.025 });
    },
    setAmbient(active) {
      ambientActive = Boolean(active);
      syncMix();
    },
    playChase() {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      if (crowdBoost && locationId === 'park') {
        crowdBoost.gain.cancelScheduledValues(now);
        crowdBoost.gain.setValueAtTime(0.095, now);
        crowdBoost.gain.linearRampToValueAtTime(0.165, now + 0.2);
        crowdBoost.gain.exponentialRampToValueAtTime(0.095, now + 1.3);
      }
      const dest = fxPan() || fxGain;
      toneLayer(now, dest, { type: 'triangle', f0: 520, f1: 310, a: 0.004, d: 0.18, sweep: 0.12, lp: 1400, peak: 0.06 });
      noiseLayer(now, dest, { buf: 'white', type: 'bandpass', q: 1.1, f0: 900, f1: 420, a: 0.006, d: 0.08, sweep: 0.08, peak: 0.045 });
      noiseLayer(now + 0.11, dest, { buf: 'pink', type: 'bandpass', q: 0.9, f0: 700, a: 0.004, d: 0.05, peak: 0.03 });
      noiseLayer(now + 0.22, dest, { buf: 'pink', type: 'bandpass', q: 0.9, f0: 640, a: 0.004, d: 0.05, peak: 0.028 });
    },
    playMetalHit(heavy = false) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan() || fxGain;
      toneLayer(now, dest, { type: 'triangle', f0: 190, f1: 75, a: 0.004, d: 0.18, sweep: 0.14, peak: heavy ? 0.12 : 0.08 });
      noiseLayer(now, dest, { buf: 'white', type: 'bandpass', q: 1.2, f0: 1200, a: 0.004, d: 0.06, peak: heavy ? 0.06 : 0.04 });
    },
    playGlassBreak() {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan() || fxGain;
      const notes = [2400, 3200, 4000, 4400, 5200];
      for (let i = 0; i < 5; i++) {
        const t = now + i * 0.08 + Math.random() * 0.12;
        toneLayer(t, dest, { type: i % 2 ? 'sine' : 'triangle', f0: notes[i], f1: notes[i] * 0.7, a: 0.002, d: 0.05, peak: 0.05 });
      }
      noiseLayer(now, dest, { buf: 'white', type: 'highpass', q: 0.8, f0: 3800, a: 0.002, d: 0.12, peak: 0.02 });
    },
    playCarAlarm(dead = false) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan() || fxGain;
      if (!dead) {
        toneLayer(now, dest, { type: 'square', f0: 880, f1: 1180, a: 0.002, d: 0.22, sweep: 0.2, peak: 0.045, lp: 1800 });
      } else {
        toneLayer(now, dest, { type: 'sawtooth', f0: 780, f1: 160, a: 0.004, d: 0.75, sweep: 0.6, peak: 0.05, lp: 1000 });
      }
    },
    playRingsScatter() {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan() || fxGain;
      const freqs = [1568, 2093, 2637, 2349, 3136, 2794];
      for (let i = 0; i < 6; i++) {
        toneLayer(now + i * 0.055, dest, { type: 'sine', f0: freqs[i], f1: freqs[i], a: 0.002, d: 0.04, peak: 0.045 });
      }
    },
    playSonicThud() {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxPan() || fxGain;
      toneLayer(now, dest, { type: 'sine', f0: 240, f1: 58, a: 0.004, d: 0.16, sweep: 0.12, peak: 0.07 });
      noiseLayer(now, dest, { buf: 'pink', type: 'lowpass', q: 0.8, f0: 320, a: 0.006, d: 0.14, peak: 0.04 });
    },
    playCrowdOutcome(won, draw = false) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const dest = fxGain;
      if (won) {
        // 5 joyful rising formant voices ("охи-ахи / ура!")
        for (let i = 0; i < 5; i++) {
          const base = 210 + i * 12 + Math.random() * 14;
          spawnFormantVoice(now + i * 0.055, dest, 0.95, base, base * 1.48, 520, 920, 980, 1520, 0.095, i % 2 ? 'triangle' : 'sawtooth');
        }
        // 9 staggered warm claps
        for (let i = 0; i < 9; i++) {
          triggerClap(now + i * 0.11 + Math.random() * 0.05, dest, 0.055 * (1 - i * 0.04));
        }
      } else {
        // 5 disappointed falling formant sighs ("оооу / эхх")
        const dur = draw ? 0.9 : 1.25;
        for (let i = 0; i < 5; i++) {
          const base = 245 + i * 8 + Math.random() * 12;
          spawnFormantVoice(now + i * 0.05, dest, dur, base, 140 + Math.random() * 28, 720, 350, 1200, 620, 0.088, i % 2 ? 'triangle' : 'sawtooth');
        }
        // crowd exhale from pinkBuf, filter 580
        const src = ctx.createBufferSource();
        src.buffer = pinkBuf;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 580;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(0.095, now + 0.32);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 1.55);
        src.connect(f).connect(g).connect(dest);
        src.start(now, Math.random() * 2, 1.58);
      }
    },
    setStoryScene(scene) {
      if (!scene) {
        pendingStoryScene = null;
        stopStoryNodes();
        return;
      }
      if (!ctx || ctx.state !== 'running' || muted || document.hidden) {
        pendingStoryScene = scene;
        if (!muted) unlock();
        return;
      }
      pendingStoryScene = null;
      playStorySceneNow(scene, ctx.currentTime);
    },
    stopStoryAudio() {
      pendingStoryScene = null;
      stopStoryNodes();
    },
    setArkhangelAudio(on) {
      arkhangelActive = Boolean(on);
      if (!arkhangelActive) {
        stopArkhangelNodes();
        return;
      }
      startArkhangelNodes();
    },
    getMasterVolume: () => MASTER_VOLUME,
    playHullSplash(pan = 0) {
      if (!isActiveAudio() || !arkhangelActive) return;
      const now = ctx.currentTime;
      const dest = ctx.createStereoPanner ? (() => {
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        p.connect(fxGain);
        return p;
      })() : fxGain;
      // Soft muffled water lap against wooden boat hull
      noiseLayer(now, dest, { buf: 'pink', type: 'bandpass', q: 1.15, f0: 460, f1: 230, a: 0.04, d: 0.34, sweep: 0.34, peak: 0.068 });
      // Tiny liquid hollow plop
      toneLayer(now + 0.03, dest, { type: 'sine', f0: 250, f1: 112, a: 0.008, d: 0.11, sweep: 0.09, peak: 0.022 });
      // Faint water droplet shimmer
      noiseLayer(now + 0.05, dest, { buf: 'white', type: 'bandpass', q: 2.0, f0: 1850, a: 0.006, d: 0.08, peak: 0.012 });
    },
  };
})();
