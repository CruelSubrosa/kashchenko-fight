'use strict';

window.fightAudio = (() => {
  const MUTE_KEY = 'kashchenko_muted_v1';
  let ctx = null;
  let master = null;
  let parkGain = null;
  let penoGain = null;
  let ozonGain = null;
  let arenaGain = null;
  let crowdBoost = null;
  let pinkBuf = null;
  let whiteBuf = null;
  let locationId = 'park';
  let muted = false;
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
    parkGain.connect(master);

    // Warm wind through trees
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.Q.value = 1.1;
    addLfo(0.09, 160, windFilter.frequency, 360);
    const windVol = ctx.createGain();
    addLfo(0.13, 0.055, windVol.gain, 0.11);
    makeLoop(pinkBuf, 0.3).connect(windFilter).connect(windVol).connect(parkGain);

    // Rustling leaves
    const leafFilter = ctx.createBiquadFilter();
    leafFilter.type = 'bandpass';
    leafFilter.Q.value = 2.0;
    addLfo(0.17, 650, leafFilter.frequency, 2450);
    const leafVol = ctx.createGain();
    addLfo(0.21, 0.022, leafVol.gain, 0.032);
    makeLoop(pinkBuf, 1.7).connect(leafFilter).connect(leafVol).connect(parkGain);

    // Subtle distant crowd murmur
    crowdBoost = ctx.createGain();
    crowdBoost.gain.value = 0.045;
    crowdBoost.connect(parkGain);
    for (const [freq, q] of [[460, 3.2], [1080, 3.8]]) {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      const flutter = ctx.createGain();
      addLfo(0.37 + freq * 0.0002, 0.25, flutter.gain, 0.85);
      makeLoop(pinkBuf, freq * 0.003).connect(f).connect(flutter).connect(crowdBoost);
    }
  }

  function buildPenoBus() {
    penoGain = ctx.createGain();
    penoGain.gain.value = 0;
    penoGain.connect(master);

    // Soft forest & grass breeze
    const breeze = ctx.createBiquadFilter();
    breeze.type = 'bandpass';
    breeze.Q.value = 1.3;
    addLfo(0.14, 340, breeze.frequency, 1280);
    const breezeVol = ctx.createGain();
    addLfo(0.11, 0.018, breezeVol.gain, 0.038);
    makeLoop(pinkBuf, 0.8).connect(breeze).connect(breezeVol).connect(penoGain);

    // Continuous gentle lake wash
    const shore = ctx.createBiquadFilter();
    shore.type = 'lowpass';
    addLfo(0.24, 150, shore.frequency, 360);
    const shoreVol = ctx.createGain();
    addLfo(0.28, 0.028, shoreVol.gain, 0.052);
    makeLoop(pinkBuf, 2.5).connect(shore).connect(shoreVol).connect(penoGain);
  }

  function buildOzonBus() {
    ozonGain = ctx.createGain();
    ozonGain.gain.value = 0;
    ozonGain.connect(master);

    // Warm indoor room tone & soft TV static pulse
    const room = ctx.createBiquadFilter();
    room.type = 'lowpass';
    room.frequency.value = 260;
    const roomVol = ctx.createGain();
    roomVol.gain.value = 0.042;
    makeLoop(pinkBuf, 0.5).connect(room).connect(roomVol).connect(ozonGain);

    const tvFilter = ctx.createBiquadFilter();
    tvFilter.type = 'bandpass';
    tvFilter.frequency.value = 1800;
    tvFilter.Q.value = 2.6;
    const tvVol = ctx.createGain();
    addLfo(0.18, 0.008, tvVol.gain, 0.011);
    makeLoop(whiteBuf, 0.1).connect(tvFilter).connect(tvVol).connect(ozonGain);

    const hum = ctx.createOscillator();
    const humVol = ctx.createGain();
    hum.type = 'sine';
    hum.frequency.value = 100;
    addLfo(0.18, 0.004, humVol.gain, 0.008);
    hum.connect(humVol).connect(ozonGain);
    hum.start();
  }

  function buildArenaBus() {
    arenaGain = ctx.createGain();
    arenaGain.gain.value = 0;
    arenaGain.connect(master);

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

  function scheduleWaveLap() {
    clearTimeout(waveTimer);
    if (!ctx) return;
    waveTimer = setTimeout(() => {
      if (isActiveAudio() && locationId === 'peno') {
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = pinkBuf;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = 1.6;
        f.frequency.setValueAtTime(280, now);
        f.frequency.exponentialRampToValueAtTime(760, now + 0.16);
        f.frequency.exponentialRampToValueAtTime(240, now + 0.58);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.075, now + 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
        src.connect(f).connect(g).connect(penoGain);
        src.start(now, Math.random() * 2.5, 0.65);

        if (Math.random() < 0.45) {
          const drop = ctx.createOscillator();
          const dg = ctx.createGain();
          const base = 900 + Math.random() * 550;
          drop.frequency.setValueAtTime(base, now + 0.12);
          drop.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.18);
          dg.gain.setValueAtTime(0.001, now + 0.12);
          dg.gain.linearRampToValueAtTime(0.015, now + 0.13);
          dg.gain.exponentialRampToValueAtTime(0.0005, now + 0.19);
          drop.connect(dg).connect(penoGain);
          drop.start(now + 0.12);
          drop.stop(now + 0.2);
        }
      }
      scheduleWaveLap();
    }, 1700 + Math.random() * 1900);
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
      const startF = kind === 2 ? 1950 + i * 240 : 2500 + Math.random() * 1200;
      const endF = kind === 0 ? startF * 1.28 : kind === 1 ? startF * 0.78 : startF * 1.14;
      osc.frequency.setValueAtTime(startF, t);
      osc.frequency.exponentialRampToValueAtTime(endF, t + dur);
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(0.028, t + dur * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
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
      if (isActiveAudio() && locationId === 'peno') {
        triggerBird(ctx.currentTime + 0.02);
      }
      scheduleBird();
    }, 1500 + Math.random() * 2800);
  }

  function syncMix() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const active = !muted && !document.hidden;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(active ? 1 : 0, now, 0.08);
    parkGain.gain.cancelScheduledValues(now);
    penoGain.gain.cancelScheduledValues(now);
    ozonGain.gain.cancelScheduledValues(now);
    arenaGain.gain.cancelScheduledValues(now);
    parkGain.gain.setTargetAtTime(locationId === 'park' ? 0.85 : 0, now, 0.22);
    penoGain.gain.setTargetAtTime(locationId === 'peno' ? 0.95 : 0, now, 0.22);
    ozonGain.gain.setTargetAtTime(locationId === 'ozon' ? 0.9 : 0, now, 0.22);
    arenaGain.gain.setTargetAtTime(locationId === 'arena' ? 0.9 : 0, now, 0.22);
  }

  function unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!ctx) {
      ctx = new AudioCtx();
      const comp = ctx.createDynamicsCompressor();
      comp.connect(ctx.destination);
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(comp);
      createNoiseBuffers(ctx);
      buildParkBus();
      buildPenoBus();
      buildOzonBus();
      buildArenaBus();
      scheduleWaveLap();
      scheduleBird();
    }
    if (ctx.state === 'suspended') ctx.resume().then(syncMix).catch(() => {});
    else syncMix();
    return true;
  }

  document.addEventListener('visibilitychange', syncMix);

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
      f.Q.value = 1.8;
      f.frequency.setValueAtTime(heavy ? 520 : 780, now);
      f.frequency.exponentialRampToValueAtTime(heavy ? 180 : 280, now + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(f).connect(g).connect(master);
      src.start(now, Math.random() * 0.5, 0.1);
    },
    playHit(heavy = false, blocked = false) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = blocked ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(blocked ? 240 : heavy ? 135 : 165, now);
      osc.frequency.exponentialRampToValueAtTime(blocked ? 95 : 42, now + (heavy ? 0.16 : 0.12));
      og.gain.setValueAtTime(blocked ? 0.11 : heavy ? 0.22 : 0.16, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.17 : 0.13));
      osc.connect(og).connect(master);
      osc.start(now);
      osc.stop(now + 0.18);

      const src = ctx.createBufferSource();
      src.buffer = whiteBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = blocked ? 520 : heavy ? 950 : 1350;
      f.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(blocked ? 0.06 : heavy ? 0.16 : 0.12, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (blocked ? 0.05 : 0.08));
      src.connect(f).connect(ng).connect(master);
      src.start(now, Math.random() * 0.4, 0.09);
    },
    playChase() {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      if (crowdBoost && locationId === 'park') {
        crowdBoost.gain.cancelScheduledValues(now);
        crowdBoost.gain.setValueAtTime(0.045, now);
        crowdBoost.gain.linearRampToValueAtTime(0.11, now + 0.2);
        crowdBoost.gain.exponentialRampToValueAtTime(0.045, now + 1.3);
      }
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.27);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      osc.connect(g).connect(master);
      osc.start(now);
      osc.stop(now + 0.28);
    },
    playCue(freq = 520, end = 780, dur = 0.13) {
      if (!isActiveAudio()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(end, now + dur);
      g.gain.setValueAtTime(0.075, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g).connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    },
  };
})();
