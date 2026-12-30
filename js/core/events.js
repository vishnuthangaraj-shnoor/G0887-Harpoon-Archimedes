/* ==========================================================================
   G0887: Harpoon Archimedes — js/core/events.js
   Allowlisted, leak-free publish-subscribe Event Bus with scoped cleanup.
   ========================================================================== */
'use strict';

(function (HA) {
  const logger = HA.require('logger');

  const EVENTS = Object.freeze({
    // Lifecycle & FSM
    BOOT_READY: 'BOOT_READY',
    STATE_CHANGED: 'STATE_CHANGED',
    SUBSTATE_CHANGED: 'SUBSTATE_CHANGED',
    VISIBILITY_CHANGED: 'VISIBILITY_CHANGED',
    ERROR_CAPTURED: 'ERROR_CAPTURED',

    // Campaign & Level
    LEVEL_LOADING: 'LEVEL_LOADING',
    LEVEL_LOADED: 'LEVEL_LOADED',
    LEVEL_STARTED: 'LEVEL_STARTED',
    LEVEL_PAUSED: 'LEVEL_PAUSED',
    LEVEL_RESUMED: 'LEVEL_RESUMED',
    LEVEL_RETRY: 'LEVEL_RETRY',
    LEVEL_CLEARED: 'LEVEL_CLEARED',
    LEVEL_FAILED: 'LEVEL_FAILED',
    CAMPAIGN_COMPLETED: 'CAMPAIGN_COMPLETED',
    LEVEL_UNLOCKED: 'LEVEL_UNLOCKED',

    // Gameplay & Mechanics
    SCREW_SELECTED: 'SCREW_SELECTED',
    SCREW_ROTATED: 'SCREW_ROTATED',
    HARPOON_FIRED: 'HARPOON_FIRED',
    HARPOON_ANCHORED: 'HARPOON_ANCHORED',
    PARCEL_SPAWNED: 'PARCEL_SPAWNED',
    PARCEL_TRAPPED: 'PARCEL_TRAPPED',
    PARCEL_DELIVERED: 'PARCEL_DELIVERED',
    PARCEL_PURGED: 'PARCEL_PURGED',
    PARCEL_CONTAMINATED: 'PARCEL_CONTAMINATED',
    CISTERN_UPDATED: 'CISTERN_UPDATED',
    CISTERN_FILLED: 'CISTERN_FILLED',
    SHUTTER_CHANGED: 'SHUTTER_CHANGED',
    DIVERTER_TOGGLED: 'DIVERTER_TOGGLED',

    // Hazards & Visibility
    TENSION_WARNING: 'TENSION_WARNING',
    CABLE_SNAPPED: 'CABLE_SNAPPED',
    CABLE_SPLICE_STARTED: 'CABLE_SPLICE_STARTED',
    CABLE_SPLICED: 'CABLE_SPLICED',
    GUST_TELEGRAPH: 'GUST_TELEGRAPH',
    GUST_STARTED: 'GUST_STARTED',
    GUST_ENDED: 'GUST_ENDED',
    LIGHTNING_FLASH: 'LIGHTNING_FLASH',
    FLARE_TRIGGERED: 'FLARE_TRIGGERED',
    FLARE_ENDED: 'FLARE_ENDED',

    // Scoring & UI
    SCORE_CHANGED: 'SCORE_CHANGED',
    STREAK_CHANGED: 'STREAK_CHANGED',
    TUTORIAL_STEP_DONE: 'TUTORIAL_STEP_DONE',
    TOAST_REQUESTED: 'TOAST_REQUESTED',
    SETTINGS_CHANGED: 'SETTINGS_CHANGED',
    AUDIO_UNLOCKED: 'AUDIO_UNLOCKED',
    HUD_TICK: 'HUD_TICK'
  });

  const VALID_EVENTS = new Set(Object.values(EVENTS));
  const QUIET_EVENTS = new Set([EVENTS.HUD_TICK, EVENTS.SCREW_ROTATED]);
  const listeners = new Map();

  let emitSeq = 0;

  function assertValidEvent(eventName, action) {
    if (!VALID_EVENTS.has(eventName)) {
      logger.error('EVENT', `Unknown event "${eventName}" passed to ${action}().`);
      return false;
    }
    return true;
  }

  function addListener(eventName, handler, scope, once) {
    if (!assertValidEvent(eventName, once ? 'once' : 'on')) {
      return () => {};
    }
    if (typeof handler !== 'function') {
      logger.error('EVENT', `Non-function handler passed for "${eventName}".`);
      return () => {};
    }

    const record = { handler, scope: scope || 'global', once: Boolean(once) };
    if (!listeners.has(eventName)) {
      listeners.set(eventName, []);
    }
    listeners.get(eventName).push(record);

    return function unsubscribe() {
      const list = listeners.get(eventName);
      if (!list) return;
      const idx = list.indexOf(record);
      if (idx !== -1) {
        list.splice(idx, 1);
      }
    };
  }

  function on(eventName, handler, scope = 'global') {
    return addListener(eventName, handler, scope, false);
  }

  function once(eventName, handler, scope = 'global') {
    return addListener(eventName, handler, scope, true);
  }

  function off(eventName, handler) {
    const list = listeners.get(eventName);
    if (!list) return;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      if (list[i].handler === handler) {
        list.splice(i, 1);
      }
    }
  }

  function emit(eventName, payload = {}) {
    if (!assertValidEvent(eventName, 'emit')) {
      return false;
    }

    emitSeq += 1;
    if (!QUIET_EVENTS.has(eventName)) {
      logger.event('EVENT', `${eventName} (#${emitSeq})`, payload);
    }

    const list = listeners.get(eventName);
    if (!list || list.length === 0) {
      return true;
    }

    // Snapshot array so mid-emit unsubscribes never skip siblings.
    const snapshot = list.slice();
    for (let i = 0; i < snapshot.length; i += 1) {
      const rec = snapshot[i];
      if (rec.once) {
        const idx = list.indexOf(rec);
        if (idx !== -1) list.splice(idx, 1);
      }
      try {
        rec.handler(payload, eventName);
      } catch (err) {
        logger.error('EVENT', `Listener threw during "${eventName}": ${err.message}`, err);
      }
    }
    return true;
  }

  function clearScope(scope) {
    if (!scope) return 0;
    let removed = 0;
    listeners.forEach((list) => {
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if (list[i].scope === scope) {
          list.splice(i, 1);
          removed += 1;
        }
      }
    });
    if (removed > 0) {
      logger.debug('EVENT', `Cleared ${removed} listener(s) in scope "${scope}".`);
    }
    return removed;
  }

  function getListenerCount(scope) {
    let count = 0;
    listeners.forEach((list) => {
      for (let i = 0; i < list.length; i += 1) {
        if (!scope || list[i].scope === scope) count += 1;
      }
    });
    return count;
  }

  const bus = {
    EVENTS,
    on,
    once,
    off,
    emit,
    clearScope,
    getListenerCount,
    isValidEvent: (name) => VALID_EVENTS.has(name)
  };

  HA.EVENTS = EVENTS;
  HA.register('events', bus);
})(window.HA);
