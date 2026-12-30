/* ==========================================================================
   G0887: Harpoon Archimedes — js/physics/spotlight-logic.js
   Rotating beacon cones, player headlamp, lightning reveal & flare beacon.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');
  const logger = HA.require('logger');
  const events = HA.require('events');

  function createSpotlight(def, index) {
    return {
      id: def.id || `cone-${index + 1}`,
      originX: def.originX,
      originY: def.originY,
      mode: def.mode || 'pingpong', // 'sweep' | 'pingpong'
      baseAngleRad: math.degToRad(def.baseAngleDeg !== undefined ? def.baseAngleDeg : 90),
      amplitudeRad: math.degToRad(def.amplitudeDeg !== undefined ? def.amplitudeDeg : 48),
      speed: def.speed !== undefined ? def.speed : 0.4,
      phase: def.phase || 0,
      dirRad: math.degToRad(def.baseAngleDeg !== undefined ? def.baseAngleDeg : 90),
      halfSpreadRad: math.degToRad((def.spreadDeg || 50) * 0.5),
      reach: def.reach || 860,
      tintAlpha: def.tintAlpha !== undefined ? def.tintAlpha : 0.1
    };
  }

  function stepLighting(world, dt, pointer, aimNudge) {
    const t = world.time;

    // Rotating / oscillating lighthouse cones.
    for (let i = 0; i < world.spotlights.length; i += 1) {
      const sp = world.spotlights[i];
      if (sp.mode === 'sweep') {
        sp.dirRad = math.wrapAngle(sp.baseAngleRad + sp.speed * t + sp.phase);
      } else {
        sp.dirRad = math.wrapAngle(sp.baseAngleRad + sp.amplitudeRad * Math.sin(sp.speed * t + sp.phase));
      }
    }

    // Player Flare Beacon timers.
    if (world.flare.remaining > 0) {
      world.flare.remaining = Math.max(0, world.flare.remaining - dt);
      if (world.flare.remaining === 0) {
        events.emit(events.EVENTS.FLARE_ENDED, {});
      }
    }
    if (world.flare.cooldownRemaining > 0) {
      world.flare.cooldownRemaining = Math.max(0, world.flare.cooldownRemaining - dt);
    }

    // Lightning flash timer (Level 3).
    if (world.lightning.enabled) {
      if (world.lightning.flashRemaining > 0) {
        world.lightning.flashRemaining = Math.max(0, world.lightning.flashRemaining - dt);
      }
      world.lightning.nextAt -= dt;
      if (world.lightning.nextAt <= 0) {
        world.lightning.nextAt = world.lightning.interval;
        world.lightning.flashRemaining = world.lightning.duration;
        logger.debug('SPOTLIGHT', 'Lightning silhouette flash triggered.');
        events.emit(events.EVENTS.LIGHTNING_FLASH, { duration: world.lightning.duration });
      }
    }

    // Headlamp tracking (Levels 4-5).
    if (world.headlamp.enabled) {
      const activeScrew = world.screws.find((s) => s.id === world.activeScrewId) || world.screws[0];
      if (pointer && pointer.active && pointer.inside) {
        world.headlamp.targetRad = Math.atan2(pointer.y - world.headlamp.y, pointer.x - world.headlamp.x);
      } else if (activeScrew) {
        const midX = (activeScrew.intakeWorld.x + activeScrew.outletWorld.x) * 0.5;
        const midY = (activeScrew.intakeWorld.y + activeScrew.outletWorld.y) * 0.5;
        world.headlamp.targetRad = Math.atan2(midY - world.headlamp.y, midX - world.headlamp.x);
      }
      if (aimNudge) {
        world.headlamp.targetRad += aimNudge * dt * 1.4;
      }
      const diff = math.angleDiff(world.headlamp.dirRad, world.headlamp.targetRad);
      world.headlamp.dirRad = math.wrapAngle(world.headlamp.dirRad + diff * (1 - Math.exp(-9 * dt)));
    }

    // Darkness eclipse modulation (strictly capped at MAX_DARKNESS_ALPHA = 0.78).
    if (world.eclipse.enabled) {
      const wave = 0.5 + 0.5 * Math.sin((math.TAU * t) / world.eclipse.period);
      const minAlpha = Math.max(0.55, world.eclipse.baseAlpha - 0.08);
      const maxAlpha = Math.min(C.LIGHT.MAX_DARKNESS_ALPHA, world.eclipse.baseAlpha);
      world.eclipse.currentAlpha = math.lerp(minAlpha, maxAlpha, wave);
    } else {
      world.eclipse.currentAlpha = Math.min(C.LIGHT.MAX_DARKNESS_ALPHA, world.eclipse.baseAlpha);
    }
  }

  function triggerFlare(world) {
    if (!world || !world.flare) return false;
    if (world.flare.charges <= 0 || world.flare.remaining > 0 || world.flare.cooldownRemaining > 0) {
      return false;
    }
    world.flare.charges -= 1;
    world.flare.remaining = world.flare.duration;
    world.flare.cooldownRemaining = world.flare.cooldown;
    logger.info('SPOTLIGHT', `Flare triggered (${world.flare.charges} charge(s) left).`);
    events.emit(events.EVENTS.FLARE_TRIGGERED, {
      chargesLeft: world.flare.charges,
      duration: world.flare.duration
    });
    return true;
  }

  function isPointLit(world, x, y) {
    if (!world) return true;
    if (world.flare.remaining > 0.1 || world.lightning.flashRemaining > 0.05) {
      return true;
    }
    for (let i = 0; i < world.spotlights.length; i += 1) {
      const sp = world.spotlights[i];
      if (math.pointInCone(x, y, sp.originX, sp.originY, sp.dirRad, sp.halfSpreadRad, sp.reach)) {
        return true;
      }
    }
    if (world.headlamp.enabled) {
      const hl = world.headlamp;
      if (math.pointInCone(x, y, hl.x, hl.y, hl.dirRad, hl.halfSpreadRad, hl.reach)) {
        return true;
      }
    }
    return false;
  }

  function getEffectiveDarkness(world) {
    let alpha = Math.min(C.LIGHT.MAX_DARKNESS_ALPHA, world.eclipse.currentAlpha);
    if (world.flare.remaining > 0) {
      const fade = Math.min(1, world.flare.remaining / 0.6);
      alpha *= (1 - 0.92 * fade);
    }
    if (world.lightning.flashRemaining > 0) {
      const lf = Math.min(1, world.lightning.flashRemaining / world.lightning.duration);
      alpha *= (1 - 0.85 * lf);
    }
    return math.clamp(alpha, 0, C.LIGHT.MAX_DARKNESS_ALPHA);
  }

  HA.register('spotlight-logic', {
    createSpotlight,
    stepLighting,
    triggerFlare,
    isPointLit,
    getEffectiveDarkness
  });
})(window.HA);
