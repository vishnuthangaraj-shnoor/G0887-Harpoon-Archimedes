/* ==========================================================================
   G0887: Harpoon Archimedes — js/audio/sfx-mechanical.js
   Procedural screw ratchet, water chime, diverter clunk & bubble purge SFX.
   ========================================================================== */
'use strict';

(function (HA) {
  const engine = HA.require('audio-engine');
  const events = HA.require('events');

  let wired = false;

  function playRatchet(omega) {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const pitchBase = omega >= 0 ? 190 : 145;
    const freq = pitchBase + Math.min(240, Math.abs(omega) * 18);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, t + 0.032);

    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.036);

    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  function playCisternChime(ratio, isBonus) {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;

    const t = ctx.currentTime;
    const baseFreq = 440 * Math.pow(2, (ratio * 7) / 12);
    const notes = isBonus ? [baseFreq, baseFreq * 1.25, baseFreq * 1.5] : [baseFreq];

    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + idx * 0.045);

      gain.gain.setValueAtTime(0.001, t + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.14, t + idx * 0.045 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.42);

      osc.connect(gain);
      gain.connect(bus);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.44);
    });
  }

  function playCisternFull() {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;

    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.065);
      gain.gain.setValueAtTime(0.001, t + i * 0.065);
      gain.gain.linearRampToValueAtTime(0.15, t + i * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.52);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(t + i * 0.065);
      osc.stop(t + i * 0.065 + 0.55);
    });
  }

  function playValveClunk() {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(62, t + 0.08);
    gain.gain.setValueAtTime(0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 600;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  function playPurgePop() {
    const ctx = engine.getContext();
    const bus = engine.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.09);
    gain.gain.setValueAtTime(0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  function init() {
    if (wired) return;
    wired = true;
    events.on(events.EVENTS.SCREW_ROTATED, (p) => playRatchet(p.omega || 0), 'global');
    events.on(events.EVENTS.PARCEL_DELIVERED, (p) => {
      playCisternChime((p.filled || 1) / Math.max(1, p.quota || 1), Boolean(p.bonus));
    }, 'global');
    events.on(events.EVENTS.CISTERN_FILLED, playCisternFull, 'global');
    events.on(events.EVENTS.DIVERTER_TOGGLED, playValveClunk, 'global');
    events.on(events.EVENTS.PARCEL_PURGED, playPurgePop, 'global');
  }

  HA.register('sfx-mechanical', { init });
})(window.HA);
