'use strict';

window.fightAudio = (() => {
  const MUTE_KEY = 'kashchenko_muted_v1';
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
    master.gain.setTargetAtTime(active ? 0.88 : 0, now, 0.08);
    // Only the selected stage may be audible, including during menu transitions.
    for (const [id, bus, volume] of [
      ['park', parkGain, 0.85], ['peno', penoGain, 0.95],
      ['ozon', ozonGain, 0.9], ['arena', arenaGain, 0.9]
    ]) {
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(ambientActive && locationId === id ? volume : 0, now);
    }
    ambientGain.gain.setTargetAtTime(ambientActive ? 1 : 0, now, 0.08);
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
  let storyNodes = [];
  let storyTimers = [];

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
    const playChirp = (t) => {
      if (!ctx || ctx.state !== 'running' || muted) return;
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
    const src = makeLoop(pinkBuf, 0.7);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 250;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.25);
    src.connect(lp).connect(g).connect(fxGain);
    storyNodes.push(src, lp, g);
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

  function startSting1(now) {
    storyScene = 'sting1';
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
    playSwing(heavy = false) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = whiteBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.6;
      f.frequency.setValueAtTime(heavy ? 540 : 760, now);
      f.frequency.exponentialRampToValueAtTime(heavy ? 190 : 280, now + 0.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.1);
      src.connect(f).connect(g).connect(fxGain);
      src.start(now, Math.random() * 0.5, 0.11);
    },
    playHit(heavy = false, blocked = false) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = blocked ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(blocked ? 240 : heavy ? 135 : 165, now);
      osc.frequency.exponentialRampToValueAtTime(blocked ? 95 : 44, now + (heavy ? 0.16 : 0.12));
      og.gain.setValueAtTime(0.0005, now);
      og.gain.linearRampToValueAtTime(blocked ? 0.058 : heavy ? 0.088 : 0.072, now + 0.006);
      og.gain.exponentialRampToValueAtTime(0.0005, now + (heavy ? 0.17 : 0.13));
      osc.connect(og).connect(fxGain);
      osc.start(now);
      osc.stop(now + 0.18);

      const src = ctx.createBufferSource();
      src.buffer = whiteBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = blocked ? 520 : heavy ? 950 : 1350;
      f.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0005, now);
      ng.gain.linearRampToValueAtTime(blocked ? 0.036 : heavy ? 0.058 : 0.045, now + 0.005);
      ng.gain.exponentialRampToValueAtTime(0.0005, now + (blocked ? 0.055 : 0.085));
      src.connect(f).connect(ng).connect(fxGain);
      src.start(now, Math.random() * 0.4, 0.095);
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
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(780, now);
      osc.frequency.exponentialRampToValueAtTime(510, now + 0.28);
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.050, now + 0.022);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.28);
      osc.connect(g).connect(fxGain);
      osc.start(now);
      osc.stop(now + 0.29);
    },
    playCue(freq = 520, end = 780, dur = 0.13) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(end, now + dur);
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.062, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      osc.connect(g).connect(fxGain);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    },
    setAmbient(active) {
      ambientActive = Boolean(active);
      syncMix();
    },
    playCrowdOutcome(won, draw = false) {
      if (!isActiveAudio() || !ambientActive || locationId !== 'park') return;
      const now = ctx.currentTime;
      if (won) {
        // 5 joyful rising formant voices ("охи-ахи / ура!")
        for (let i = 0; i < 5; i++) {
          const base = 210 + i * 12 + Math.random() * 14;
          spawnFormantVoice(now + i * 0.055, parkGain, 0.95, base, base * 1.48, 520, 920, 980, 1520, 0.095, i % 2 ? 'triangle' : 'sawtooth');
        }
        // 9 staggered warm claps
        for (let i = 0; i < 9; i++) {
          triggerClap(now + i * 0.11 + Math.random() * 0.05, parkGain, 0.055 * (1 - i * 0.04));
        }
      } else {
        // 5 disappointed falling formant sighs ("оооу / эхх")
        const dur = draw ? 0.9 : 1.25;
        for (let i = 0; i < 5; i++) {
          const base = 245 + i * 8 + Math.random() * 12;
          spawnFormantVoice(now + i * 0.05, parkGain, dur, base, 140 + Math.random() * 28, 720, 350, 1200, 620, 0.088, i % 2 ? 'triangle' : 'sawtooth');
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
        src.connect(f).connect(g).connect(parkGain);
        src.start(now, Math.random() * 2, 1.58);
      }
    },
    setStoryScene(scene) {
      if (!scene) { stopStoryNodes(); return; }
      if (!ctx || ctx.state !== 'running' || muted) return;
      if ((scene === 'lake' || scene === 'city') && scene === storyScene) return;
      const now = ctx.currentTime;
      stopStoryNodes();
      if (scene === 'lake') startLake(now);
      else if (scene === 'city') startCity(now);
      else if (scene === 'sting1') startSting1(now);
      else if (scene === 'sting2') startSting2(now);
    },
    stopStoryAudio() {
      stopStoryNodes();
    },
  };
})();
