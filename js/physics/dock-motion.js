/* ==========================================================================
   G0887: Harpoon Archimedes — js/physics/dock-motion.js
   Deterministic sky-whale bobbing & gentle pitch tilt keeping mounts locked.
   ========================================================================== */
'use strict';

(function (HA) {
  const math = HA.require('math');
  const screwKin = HA.require('screw-kinematics');

  function stepDockMotion(world, dt) {
    const cfg = world.levelConfig && world.levelConfig.dockMotion;
    const t = world.time;

    let dy = 0;
    let tiltRad = 0;
    let phase = 0;

    if (cfg && (cfg.bobAmp > 0 || cfg.tiltAmpDeg > 0)) {
      const bobPeriod = cfg.bobPeriod || 8.0;
      const tiltPeriod = cfg.tiltPeriod || 11.0;
      phase = (math.TAU * t) / bobPeriod;
      dy = (cfg.bobAmp || 0) * Math.sin(phase);
      tiltRad = math.degToRad(cfg.tiltAmpDeg || 0) * Math.sin((math.TAU * t) / tiltPeriod + 0.7);
    }

    world.dockTransform.dy = dy;
    world.dockTransform.tiltRad = tiltRad;
    world.dockTransform.phase = phase;

    // Move turret vertically with whale spine.
    world.turret.y = world.turret.baseY + dy;

    // Update screws deterministically so hitboxes & parcels never drift.
    for (let i = 0; i < world.screws.length; i += 1) {
      const s = world.screws[i];
      s.x = s.baseX;
      s.y = s.baseY + dy;
      s.angleRad = s.baseAngleRad + tiltRad * 0.65;
      screwKin.updateScrewEndpoints(s);
    }

    // Update wells, mid-basin, diverter & cisterns vertically in sync.
    for (let i = 0; i < world.wells.length; i += 1) {
      world.wells[i].y = world.wells[i].baseY + dy * 0.85;
    }
    if (world.midBasin) {
      world.midBasin.y = world.midBasin.baseY + dy;
    }
    if (world.diverter) {
      world.diverter.y = world.diverter.baseY + dy;
    }
    for (let i = 0; i < world.cisterns.length; i += 1) {
      world.cisterns[i].y = world.cisterns[i].baseY + dy * 0.75;
    }

    // Decay screen shake smoothly.
    if (world.shake.mag > 0.05) {
      world.shake.mag = math.damp(world.shake.mag, 0, 12, dt);
      world.shake.x = Math.sin(t * 73) * world.shake.mag;
      world.shake.y = Math.cos(t * 61) * world.shake.mag;
    } else {
      world.shake.mag = 0;
      world.shake.x = 0;
      world.shake.y = 0;
    }
  }

  HA.register('dock-motion', {
    stepDockMotion
  });
})(window.HA);
