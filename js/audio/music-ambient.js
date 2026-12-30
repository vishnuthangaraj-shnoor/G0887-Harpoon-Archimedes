/* ==========================================================================
   G0887: Harpoon Archimedes — js/audio/music-ambient.js
   Gentle airy sky-sea drone bed & Level 5 brass-chime victory fanfare.
   ========================================================================== */
'use strict';

(function (HA) {
  const engine = HA.require('audio-engine');
  const events = HA.require('events');

  let wired = false;
  let droneGain = null;
  let droneOscs = [];

  function startAmbientDrone() {
    const ctx = engine.getContext();
    const bus = engine.getMusicBus();
    if (!ctx || !bus || droneOscs.length > 0) return;

    droneGain = ctx.createGain();
    droneGain.gain.value = 0.032;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    droneGain.connect(filter);
    filter.connect(bus);

    // Warm open fifth chord pad (D3 + A3)
    [146.83, 220.0].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(droneGain);
      osc.start();
      droneOscs.push(osc);
    });
  }

  function playVictoryFanfare() {
    const ctx = engine.getContext();
    const bus = engine.getMusicBus();
    if (!ctx || !bus || ctx.state !== 'running') return;

    const t = ctx.currentTime;
    // Uplifting maritime D-major fanfare arpeggio + warm chord resolve
    const melody = [
      { f: 293.66, at: 0.0, d: 0.22 },
      { f: 369.99, at: 0.16, d: 0.22 },
      { f: 440.00, at: 0.32, d: 0.24 },
      { f: 587.33, at: 0.52, d: 0.75 },
      { f: 440.00, at: 0.52, d: 0.75 },
      { f: 369.99, at: 0.52, d: 0.75 }
    ];

    melody.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, t + n.at);

      gain.gain.setValueAtTime(0.001, t + n.at);
      gain.gain.linearRampToValueAtTime(0.14, t + n.at + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + n.at + n.d);

      osc.connect(gain);
      gain.connect(bus);
      osc.start(t + n.at);
      osc.stop(t + n.at + n.d + 0.04);
    });
  }

  function init() {
    if (wired) return;
    wired = true;
    events.on(events.EVENTS.AUDIO_UNLOCKED, startAmbientDrone, 'global');
    events.on(events.EVENTS.CAMPAIGN_COMPLETED, playVictoryFanfare, 'global');
    events.on(events.EVENTS.LEVEL_CLEARED, () => {
      // Gentle single chime chord on regular level clear
      const ctx = engine.getContext();
      const bus = engine.getMusicBus();
      if (!ctx || !bus || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      [392.0, 493.88, 587.33].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0.001, t + idx * 0.06);
        gain.gain.linearRampToValueAtTime(0.1, t + idx * 0.06 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.6);
        osc.connect(gain);
        gain.connect(bus);
        osc.start(t + idx * 0.06);
        osc.stop(t + idx * 0.06 + 0.64);
      });
    }, 'global');
  }

  HA.register('music-ambient', {
    init,
    playVictoryFanfare
  });
})(window.HA);
