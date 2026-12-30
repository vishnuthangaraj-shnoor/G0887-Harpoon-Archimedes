/* ==========================================================================
   G0887: Harpoon Archimedes — js/audio/audio-engine.js
   Safe lazy AudioContext bus graph, volume controls, mute & pause suspend.
   ========================================================================== */
'use strict';

(function (HA) {
  const logger = HA.require('logger');
  const events = HA.require('events');

  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let musicGain = null;
  let unlocked = false;
  let unsupportedWarned = false;

  const settingsCache = {
    masterVolume: 0.75,
    sfxVolume: 0.85,
    musicVolume: 0.45,
    muted: false
  };

  function applyGains() {
    if (!ctx || !masterGain) return;
    const t = ctx.currentTime;
    const m = settingsCache.muted ? 0 : settingsCache.masterVolume;
    masterGain.gain.setTargetAtTime(m, t, 0.02);
    sfxGain.gain.setTargetAtTime(settingsCache.sfxVolume, t, 0.02);
    musicGain.gain.setTargetAtTime(settingsCache.musicVolume, t, 0.04);
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      if (!unsupportedWarned) {
        unsupportedWarned = true;
        logger.warn('AUDIO', 'Web Audio API unsupported; continuing silently.');
      }
      return null;
    }
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain = ctx.createGain();
      sfxGain.connect(masterGain);
      musicGain.connect(masterGain);
      masterGain.connect(ctx.destination);
      applyGains();
      return ctx;
    } catch (err) {
      if (!unsupportedWarned) {
        unsupportedWarned = true;
        logger.warn('AUDIO', `AudioContext init blocked: ${err.message}`);
      }
      return null;
    }
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return false;
    if (c.state === 'suspended') {
      c.resume().then(() => {
        if (!unlocked) {
          unlocked = true;
          logger.info('AUDIO', 'AudioContext unlocked via user gesture.');
          events.emit(events.EVENTS.AUDIO_UNLOCKED, {});
        }
      }).catch((err) => {
        logger.warn('AUDIO', `AudioContext resume deferred: ${err.message}`);
      });
    } else if (!unlocked) {
      unlocked = true;
      events.emit(events.EVENTS.AUDIO_UNLOCKED, {});
    }
    return true;
  }

  function suspend() {
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  function resume() {
    if (ctx && ctx.state === 'suspended' && !settingsCache.muted) {
      ctx.resume().catch(() => {});
    }
  }

  function updateSettings(s) {
    if (!s) return;
    if (typeof s.masterVolume === 'number') settingsCache.masterVolume = s.masterVolume;
    if (typeof s.sfxVolume === 'number') settingsCache.sfxVolume = s.sfxVolume;
    if (typeof s.musicVolume === 'number') settingsCache.musicVolume = s.musicVolume;
    if (typeof s.muted === 'boolean') settingsCache.muted = s.muted;
    applyGains();
  }

  function getNoiseBuffer(seconds = 1.0) {
    const c = ensureContext();
    if (!c) return null;
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i += 1) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish tilt for pleasant water/wind textures.
      data[i] = (last + 0.08 * white) / 1.08;
      last = data[i];
    }
    return buf;
  }

  function init(initialSettings) {
    updateSettings(initialSettings);
    events.on(events.EVENTS.SETTINGS_CHANGED, (p) => {
      if (p && p.settings) updateSettings(p.settings);
    }, 'global');
    events.on(events.EVENTS.STATE_CHANGED, (p) => {
      if (p.to === 'PAUSED') suspend();
      else if (p.to === 'PLAYING') resume();
    }, 'global');
    events.on(events.EVENTS.VISIBILITY_CHANGED, (p) => {
      if (p.hidden) suspend();
    }, 'global');
  }

  HA.register('audio-engine', {
    init,
    unlock,
    suspend,
    resume,
    updateSettings,
    getContext: () => ctx,
    getSfxBus: () => sfxGain,
    getMusicBus: () => musicGain,
    getNoiseBuffer,
    getStateLabel: () => (ctx ? ctx.state : 'idle')
  });
})(window.HA);
