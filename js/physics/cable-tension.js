/* ==========================================================================
   G0887: Harpoon Archimedes — js/physics/cable-tension.js
   Winch-tether cable tension, fatigue wear, gust spikes, grace timer & snap.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');
  const logger = HA.require('logger');
  const events = HA.require('events');

  function createCable(screw, turret) {
    return {
      screwId: screw.id,
      tension: 0,
      fatigue: 0,
      overLimitTimer: 0,
      state: screw.isTethered ? 'ATTACHED' : 'SNAPPED',
      prevTier: 'SAFE',
      anchorX: screw.anchorX,
      anchorY: screw.anchorY,
      turretX: turret.x,
      turretY: turret.y,
      sag: 24,
      vibrateAmp: 0,
      recoilTimer: 0
    };
  }

  function getTensionTier(tension) {
    if (tension >= C.CABLE.CRIT_THRESHOLD) return 'CRIT';
    if (tension >= C.CABLE.WARN_THRESHOLD) return 'WARN';
    return 'SAFE';
  }

  function stepCable(cable, screw, world, dt, onSnap) {
    cable.anchorX = screw.anchorX;
    cable.anchorY = screw.anchorY;
    cable.turretX = world.turret.x;
    cable.turretY = world.turret.y;

    if (cable.state === 'SNAPPED' || cable.state === 'SPLICING') {
      cable.tension = math.damp(cable.tension, 0, 8, dt);
      cable.vibrateAmp = 0;
      cable.recoilTimer = Math.max(0, cable.recoilTimer - dt);
      return;
    }

    const rpmRatio = Math.abs(screw.omega) / screw.maxOmega;
    const isGustActive = world.gust && world.gust.isActive;
    const gustStrength = isGustActive ? world.gust.strength * world.gust.intensity : 0;

    // Active stress buildup at higher speeds or during wind gusts.
    const speedStress = Math.pow(Math.max(0, rpmRatio - 0.5), 2) * 62;
    const massStress = screw.loadCount * 2.1;
    const gustBoost = gustStrength * (0.42 + 0.65 * rpmRatio);
    const wearMult = 1 + cable.fatigue * 0.42;

    let dT = 0;
    if (rpmRatio >= C.CABLE.IDLE_OMEGA_RATIO || gustStrength > 0.5) {
      dT = (speedStress + massStress + gustBoost) * wearMult;
      // Gentle natural dissipation keeps cruising at moderate speed safe.
      dT -= (rpmRatio < 0.78 && !isGustActive) ? 14 : 6;
    } else {
      dT = -C.CABLE.RELAX_RATE;
    }

    const floor = cable.fatigue > 0.2 ? C.CABLE.FRAY_FLOOR : 0;
    cable.tension = math.clamp(cable.tension + dT * dt, floor, C.CABLE.SNAP_THRESHOLD);

    // Accumulate subtle fatigue wear only in critical stress zone.
    if (cable.tension > C.CABLE.FATIGUE_START) {
      cable.fatigue = math.clamp(cable.fatigue + C.CABLE.FATIGUE_RATE * dt, 0, 1);
    }

    // Visual catenary sag & vibration amplitude.
    cable.sag = math.lerp(26, 2, cable.tension / 100);
    cable.vibrateAmp = cable.tension > C.CABLE.WARN_THRESHOLD
      ? ((cable.tension - C.CABLE.WARN_THRESHOLD) / 45) * 4.5
      : 0;

    // Threshold warning signals (rate-limited).
    const tier = getTensionTier(cable.tension);
    if (tier !== 'SAFE' && tier !== cable.prevTier) {
      logger.throttled(`tension-${cable.screwId}`, 800, logger.LEVELS.WARN, 'CABLE',
        `Cable ${cable.screwId} ${tier} (${Math.round(cable.tension)}%)`);
      events.emit(events.EVENTS.TENSION_WARNING, {
        screwId: cable.screwId,
        tier,
        tension: Math.round(cable.tension)
      });
    }
    cable.prevTier = tier;

    // Grace window prevents unfair 1-frame snap spikes.
    if (cable.tension >= C.CABLE.SNAP_THRESHOLD) {
      cable.overLimitTimer += dt;
      if (cable.overLimitTimer >= C.CABLE.GRACE_SEC) {
        triggerSnap(cable, screw, world, onSnap);
      }
    } else {
      cable.overLimitTimer = Math.max(0, cable.overLimitTimer - dt * 1.5);
    }
  }

  function triggerSnap(cable, screw, world, onSnap) {
    cable.state = 'SNAPPED';
    cable.overLimitTimer = 0;
    cable.recoilTimer = 0.5;
    cable.tension = 0;
    cable.vibrateAmp = 0;
    cable.prevTier = 'SAFE';
    screw.isTethered = false;
    screw.omega = Math.min(0, screw.omega);

    logger.warn('CABLE', `Cable snapped on ${screw.id} (spools left before dec=${world.spoolsRemaining}).`);
    events.emit(events.EVENTS.CABLE_SNAPPED, {
      screwId: screw.id,
      x: screw.anchorX,
      y: screw.anchorY
    });

    if (typeof onSnap === 'function') {
      onSnap(cable, screw);
    }
  }

  function completeSplice(cable, screw, isCrisp) {
    cable.state = 'ATTACHED';
    cable.tension = 0;
    cable.fatigue = 0;
    cable.overLimitTimer = 0;
    cable.prevTier = 'SAFE';
    cable.vibrateAmp = 0;
    screw.isTethered = true;

    logger.info('CABLE', `Cable spliced on ${screw.id} (crisp=${Boolean(isCrisp)}).`);
    events.emit(events.EVENTS.CABLE_SPLICED, {
      screwId: screw.id,
      crisp: Boolean(isCrisp),
      x: screw.anchorX,
      y: screw.anchorY
    });
  }

  HA.register('cable-tension', {
    createCable,
    getTensionTier,
    stepCable,
    triggerSnap,
    completeSplice
  });
})(window.HA);
