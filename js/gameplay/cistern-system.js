/* ==========================================================================
   G0887: Harpoon Archimedes — js/gameplay/cistern-system.js
   Cistern quotas, shutter bonus windows, brine contamination & completion.
   ========================================================================== */
'use strict';

(function (HA) {
  const logger = HA.require('logger');
  const events = HA.require('events');

  function createCistern(def, index) {
    return {
      id: def.id,
      label: def.label || `Cistern ${index + 1}`,
      x: def.x,
      baseY: def.y,
      y: def.y,
      width: def.width || 92,
      height: def.height || 126,
      quota: def.quota,
      filled: 0,
      shutterOpen: true,
      bonusActive: Boolean(def.bonusStart),
      sloshPhase: index * 1.4,
      flashTimer: 0,
      contaminatedTimer: 0,
      fullCelebrated: false
    };
  }

  function receiveParcel(cistern, parcel, world) {
    if (!cistern || !parcel) return { outcome: 'ignored' };

    if (parcel.type === 'brine') {
      cistern.filled = Math.max(0, cistern.filled - 1);
      cistern.contaminatedTimer = 0.65;
      world.shake.mag = Math.max(world.shake.mag, 6);
      logger.warn('CISTERN', `Brine contaminated "${cistern.label}" (${cistern.filled}/${cistern.quota}).`);
      events.emit(events.EVENTS.PARCEL_CONTAMINATED, {
        cisternId: cistern.id,
        label: cistern.label,
        x: cistern.x,
        y: cistern.y - cistern.height * 0.45
      });
      events.emit(events.EVENTS.CISTERN_UPDATED, {
        cisternId: cistern.id,
        filled: cistern.filled,
        quota: cistern.quota
      });
      return { outcome: 'contaminated' };
    }

    // Clean parcel delivery!
    const wasBonus = Boolean(cistern.bonusActive && cistern.filled < cistern.quota);
    if (cistern.filled < cistern.quota) {
      cistern.filled += 1;
    }
    cistern.flashTimer = 0.32;

    const justCompleted = cistern.filled >= cistern.quota && !cistern.fullCelebrated;
    if (justCompleted) {
      cistern.fullCelebrated = true;
      cistern.bonusActive = false;
      logger.info('CISTERN', `Cistern "${cistern.label}" FULL (${cistern.filled}/${cistern.quota})!`);
      events.emit(events.EVENTS.CISTERN_FILLED, {
        cisternId: cistern.id,
        label: cistern.label,
        x: cistern.x,
        y: cistern.y - cistern.height * 0.5
      });
    }

    events.emit(events.EVENTS.PARCEL_DELIVERED, {
      cisternId: cistern.id,
      filled: cistern.filled,
      quota: cistern.quota,
      bonus: wasBonus,
      x: cistern.x,
      y: cistern.y - cistern.height * 0.4
    });

    events.emit(events.EVENTS.CISTERN_UPDATED, {
      cisternId: cistern.id,
      filled: cistern.filled,
      quota: cistern.quota
    });

    return { outcome: 'delivered', bonus: wasBonus, justCompleted };
  }

  function stepCisterns(world, dt) {
    for (let i = 0; i < world.cisterns.length; i += 1) {
      const c = world.cisterns[i];
      c.sloshPhase += dt * 2.4;
      if (c.flashTimer > 0) c.flashTimer = Math.max(0, c.flashTimer - dt);
      if (c.contaminatedTimer > 0) c.contaminatedTimer = Math.max(0, c.contaminatedTimer - dt);
    }
  }

  function areAllCisternsFull(world) {
    if (!world || !world.cisterns || world.cisterns.length === 0) return false;
    for (let i = 0; i < world.cisterns.length; i += 1) {
      if (world.cisterns[i].filled < world.cisterns[i].quota) return false;
    }
    return true;
  }

  function getTotalProgress(world) {
    let filled = 0;
    let quota = 0;
    for (let i = 0; i < world.cisterns.length; i += 1) {
      filled += world.cisterns[i].filled;
      quota += world.cisterns[i].quota;
    }
    return { filled, quota };
  }

  HA.register('cistern-system', {
    createCistern,
    receiveParcel,
    stepCisterns,
    areAllCisternsFull,
    getTotalProgress
  });
})(window.HA);
