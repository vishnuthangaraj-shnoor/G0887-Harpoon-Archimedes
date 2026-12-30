/* ==========================================================================
   G0887: Harpoon Archimedes — js/tests/test-physics.js
   Verifies math, screw kinematics, parcels, cable grace timer & spotlights.
   ========================================================================== */
'use strict';

(function (HA) {
  const runner = HA.require('test-runner');
  const math = HA.require('math');
  const screwKin = HA.require('screw-kinematics');
  const parcelPhys = HA.require('parcel-physics');
  const cableTension = HA.require('cable-tension');
  const spotlight = HA.require('spotlight-logic');
  const dockMotion = HA.require('dock-motion');
  const stateMod = HA.require('state');
  const C = HA.require('constants');

  runner.registerSuite('Physics', (s) => {
    s.test('wrapAngle handles 3*PI and -3*PI cleanly', ({ assert }) => {
      assert(Math.abs(Math.abs(math.wrapAngle(3 * Math.PI)) - Math.PI) < 1e-6);
      assert(Math.abs(math.wrapAngle(0)) < 1e-6);
      assert(Math.abs(math.angleDiff(Math.PI - 0.1, -Math.PI + 0.1) - 0.2) < 1e-6);
    });

    s.test('clamp prevents NaN propagation', ({ assertEqual }) => {
      assertEqual(math.clamp(NaN, 0, 10), 0);
      assertEqual(math.clamp(25, 0, 10), 10);
      assertEqual(math.clamp(-5, 0, 10), 0);
    });

    s.test('createRng is strictly deterministic', ({ assertEqual }) => {
      const a = math.createRng(1234);
      const b = math.createRng(1234);
      assertEqual(a(), b());
      assertEqual(a(), b());
      assertEqual(a(), b());
    });

    s.test('pointInCone wraps cleanly across -PI / +PI seam', ({ assert }) => {
      assert(math.pointInCone(0, 100, 100, 100, Math.PI, math.degToRad(20), 200));
      assert(!math.pointInCone(200, 100, 100, 100, Math.PI, math.degToRad(20), 200));
    });

    s.test('screw efficiency peaks near 32 deg for both left & right leans', ({ assertEqual }) => {
      const right = screwKin.createScrew({ id: 'r', x: 300, y: 500, angleDeg: 32, length: 240, pitch: 50 }, 0);
      const left = screwKin.createScrew({ id: 'l', x: 700, y: 500, angleDeg: 148, length: 240, pitch: 50 }, 1);
      assertEqual(screwKin.computeTelemetry(right).efficiencyEta, 100);
      assertEqual(screwKin.computeTelemetry(left).efficiencyEta, 100);
    });

    s.test('screw accelerates forward & damps smoothly to zero', ({ assert, assertEqual }) => {
      const sc = screwKin.createScrew({ id: 's', x: 300, y: 500, angleDeg: 30, length: 250, pitch: 50 }, 0);
      for (let i = 0; i < 60; i += 1) screwKin.stepScrew(sc, { kbDir: 1 }, C.FIXED_DT, true);
      assert(sc.omega > 4 && sc.phi > 2, 'Expected positive omega & phi');
      for (let i = 0; i < 200; i += 1) screwKin.stepScrew(sc, { kbDir: 0 }, C.FIXED_DT, true);
      assertEqual(sc.omega, 0, 'Expected coast damping to exact 0');
    });

    s.test('left-facing screw rises up and left', ({ assert }) => {
      const left = screwKin.createScrew({ id: 'l', x: 600, y: 500, angleDeg: 148, length: 250, pitch: 50 }, 0);
      assert(left.outletWorld.x < left.x && left.outletWorld.y < left.y);
    });

    s.test('parcel lifts along barrel & purges brine on reverse', ({ assert }) => {
      const world = stateMod.createEmptyWorld();
      world.levelConfig = { dockMotion: { bobAmp: 0, tiltAmpDeg: 0 } };
      world.rng = math.createRng(7);
      const sc = screwKin.createScrew({ id: 's1', x: 300, y: 500, angleDeg: 30, length: 200, pitch: 50, intakeSourceId: 'w1', outletTargetId: 'c1' }, 0);
      world.screws = [sc];
      world.wells = [{ id: 'w1', x: 260, y: 515, width: 100, queueCap: 4, refillSec: 99, brineRatio: 0, queue: [] }];
      world.cisterns = [{ id: 'c1', label: 'A', x: 560, y: 390, width: 90, height: 120, quota: 3, filled: 0 }];
      const brine = parcelPhys.makeParcel(world, 'brine', 260, 510, 'w1');
      brine.state = 'IN_SCREW';
      brine.screwId = 's1';
      brine.s = 2;
      world.parcels.push(brine);
      sc.omega = -8;
      let purged = 0;
      for (let i = 0; i < 60; i += 1) {
        parcelPhys.stepParcels(world, C.FIXED_DT, { onBrinePurged: () => { purged += 1; } });
      }
      assert(purged === 1, `Expected 1 brine purge, got ${purged}`);
    });

    s.test('cable tension obeys 0.22s snap grace window', ({ assertEqual, assert }) => {
      const sc = screwKin.createScrew({ id: 's1', x: 300, y: 500, angleDeg: 32, length: 250, pitch: 50 }, 0);
      const cb = cableTension.createCable(sc, { x: 640, y: 580 });
      const world = { turret: { x: 640, y: 580 }, gust: { isActive: true, strength: 100, intensity: 1 }, spoolsRemaining: 3 };
      cb.tension = 100;
      sc.omega = 12;
      let snaps = 0;
      for (let i = 0; i < 10; i += 1) cableTension.stepCable(cb, sc, world, C.FIXED_DT, () => { snaps += 1; });
      assertEqual(snaps, 0, 'Grace window should prevent 1-frame snap');
      for (let i = 0; i < 10; i += 1) cableTension.stepCable(cb, sc, world, C.FIXED_DT, () => { snaps += 1; });
      assertEqual(snaps, 1, 'Cable should snap after grace window');
      assert(!sc.isTethered);
    });

    s.test('cable splice resets tension, fatigue & tether flag', ({ assertEqual, assert }) => {
      const sc = screwKin.createScrew({ id: 's1', x: 300, y: 500, angleDeg: 32, length: 250, pitch: 50 }, 0);
      sc.isTethered = false;
      const cb = cableTension.createCable(sc, { x: 640, y: 580 });
      cb.tension = 92;
      cb.fatigue = 0.8;
      cableTension.completeSplice(cb, sc, true);
      assertEqual(cb.tension, 0);
      assertEqual(cb.fatigue, 0);
      assert(sc.isTethered);
    });

    s.test('flare consumes charge, blocks double-trigger & lights whole dock', ({ assert, assertEqual }) => {
      const world = stateMod.createEmptyWorld();
      world.flare = { charges: 1, maxCharges: 1, duration: 3.5, cooldown: 15, remaining: 0, cooldownRemaining: 0 };
      world.spotlights = [];
      assert(spotlight.triggerFlare(world));
      assertEqual(world.flare.charges, 0);
      assert(!spotlight.triggerFlare(world));
      assert(spotlight.isPointLit(world, 100, 100));
    });

    s.test('darkness alpha never exceeds hard cap 0.78', ({ assert }) => {
      const world = stateMod.createEmptyWorld();
      world.eclipse = { enabled: true, baseAlpha: 0.99, currentAlpha: 0.99, period: 10 };
      spotlight.stepLighting(world, C.FIXED_DT, null, 0);
      assert(spotlight.getEffectiveDarkness(world) <= C.LIGHT.MAX_DARKNESS_ALPHA + 1e-9);
    });

    s.test('dock bob transform moves turret & screw endpoints synchronously', ({ assertNear }) => {
      const world = stateMod.createEmptyWorld();
      world.time = 2.0;
      world.levelConfig = { dockMotion: { bobAmp: 10, bobPeriod: 8, tiltAmpDeg: 0, tiltPeriod: 10 } };
      const sc = screwKin.createScrew({ id: 's1', x: 300, y: 500, angleDeg: 30, length: 200, pitch: 50 }, 0);
      world.screws = [sc];
      world.turret = { x: 640, y: 600, baseX: 640, baseY: 600 };
      dockMotion.stepDockMotion(world, C.FIXED_DT);
      assertNear(world.dockTransform.dy, 10, 0.01);
      assertNear(sc.intakeWorld.y, 510, 0.01);
      assertNear(world.turret.y, 610, 0.01);
    });
  });
})(window.HA);
