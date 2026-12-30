/* ==========================================================================
   G0887: Harpoon Archimedes — js/audio/sfx-alerts.js
   Tension creaks, cable snap whip, gust howl, harpoon, flare & splice SFX.
   ========================================================================== */
'use strict';

(function (HA) {
  const engine = HA.require('audio-engine');
  const events = HA.require('events');

  let wired = false;
  let sharedNoise = null;

  function getNoise() {
    if (!sharedNoise) sharedNoise = engine.getNoiseBuffer(1.2);
    return sharedNoise;
  }

  function playCreak(tension) {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const freq = 140 + ((tension - 50) / 50) * 340;
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.linearRampToValueAtTime(freq * 1.12, t + 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq * 1.4;
    filter.Q.value = 5;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.06, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  function playSnapWhip() {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;
    const t = ctx.currentTime;

    const buf = getNoise();
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      src.connect(g);
      g.connect(bus);
      src.start(t);
      src.stop(t + 0.28);
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.28);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  function playHarpoonThwack() {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(92, t + 0.08);
    gain.gain.setValueAtTime(0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  function playFlarePop() {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const buf = getNoise();
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus);
    src.start(t);
    src.stop(t + 0.48);
  }

  function playSpliceBell(crisp) {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(crisp ? 880 : 392, t);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.38);
  }

  function playContaminationBuzz() {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.linearRampToValueAtTime(92, t + 0.25);
    gain.gain.setValueAtTime(0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  function playGustSwell(durSec = 1.6) {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;
    const buf = getNoise();
    if (!buf) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(240, t);
    filter.frequency.linearRampToValueAtTime(520, t + durSec * 0.5);
    filter.frequency.linearRampToValueAtTime(220, t + durSec);
    filter.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + durSec * 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, t + durSec);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus);
    src.start(t);
    src.stop(t + durSec + 0.05);
  }

  function init() {
    if (wired) return;
    wired = true;
    events.on(events.EVENTS.TENSION_WARNING, (p) => playCreak(p.tension || 60), 'global');
    events.on(events.EVENTS.CABLE_SNAPPED, playSnapWhip, 'global');
    events.on(events.EVENTS.CABLE_SPLICED, (p) => playSpliceBell(Boolean(p.crisp)), 'global');
    events.on(events.EVENTS.HARPOON_FIRED, playHarpoonThwack, 'global');
    events.on(events.EVENTS.HARPOON_ANCHORED, playHarpoonThwack, 'global');
    events.on(events.EVENTS.FLARE_TRIGGERED, playFlarePop, 'global');
    events.on(events.EVENTS.PARCEL_CONTAMINATED, playContaminationBuzz, 'global');
    events.on(events.EVENTS.GUST_TELEGRAPH, () => playGustSwell(1.8), 'global');
  }

  HA.register('sfx-alerts', { init });
})(window.HA);
