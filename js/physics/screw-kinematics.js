/* ==========================================================================
   G0887: Harpoon Archimedes — js/physics/screw-kinematics.js
   Archimedes screw helix pitch, torque/drag, chamber mapping & telemetry.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');
  const logger = HA.require('logger');
  const events = HA.require('events');

  function createScrew(def, index) {
    const angleRad = math.degToRad(def.angleDeg);
    const screw = {
      id: def.id,
      index,
      label: def.label || `Screw ${index + 1}`,
      baseX: def.x,
      baseY: def.y,
      x: def.x,
      y: def.y,
      baseAngleRad: angleRad,
      angleRad,
      length: def.length,
      pitch: def.pitch,
      radius: def.radius || 22,
      crankR: def.crankR || C.SCREW.DEFAULT_CRANK_R,
      crankX: def.x,
      crankY: def.y,
      anchorX: def.x,
      anchorY: def.y,
      intakeWorld: { x: def.x, y: def.y },
      outletWorld: { x: def.x, y: def.y },
      purgeWorld: { x: def.x, y: def.y },
      intakeSourceId: def.intakeSourceId,
      outletTargetId: def.outletTargetId,
      maxOmega: def.maxOmega || C.SCREW.MAX_OMEGA,
      phi: 0,
      omega: 0,
      loadCount: 0,
      revTotal: 0,
      isTethered: def.startsTethered !== false,
      active: index === 0,
      ratchetAccum: 0,
      chambers: Math.max(2, Math.floor(def.length / def.pitch))
    };
    updateScrewEndpoints(screw);
    return screw;
  }

  /**
   * Recompute world-space intake, outlet, purge, crank & anchor coordinates.
   * Called after dock motion transform updates x, y, angleRad.
   */
  function updateScrewEndpoints(screw) {
    const cosA = Math.cos(screw.angleRad);
    const sinA = Math.sin(screw.angleRad);
    const dirX = cosA >= 0 ? 1 : -1;

    // Canvas y points down; inclined screw rises upward for angle in (0, PI).
    screw.intakeWorld.x = screw.x;
    screw.intakeWorld.y = screw.y;

    screw.outletWorld.x = screw.x + screw.length * cosA;
    screw.outletWorld.y = screw.y - screw.length * sinA;

    // Bottom purge chute drops slightly behind intake mouth.
    screw.purgeWorld.x = screw.x - 18 * cosA;
    screw.purgeWorld.y = screw.y + 18 * Math.abs(sinA) + 16;

    // Crank wheel mounted ergonomically below intake end.
    screw.crankX = screw.x - 34 * dirX;
    screw.crankY = screw.y + 22;

    // Winch harpoon anchor socket near upper mid-barrel (always on upper rim).
    const anchorS = screw.length * 0.62;
    screw.anchorX = screw.x + anchorS * cosA;
    screw.anchorY = screw.y - anchorS * sinA - 24;
  }

  /**
   * Map an axial coordinate s in [0, length] to world position inside trough.
   */
  function getBarrelPoint(screw, axialS, perpOffset = 0) {
    const cosA = Math.cos(screw.angleRad);
    const sinA = Math.sin(screw.angleRad);
    const dirX = cosA >= 0 ? 1 : -1;
    // Perpendicular upward normal independent of left/right lean.
    const nx = -sinA * dirX;
    const ny = -Math.abs(cosA);
    return {
      x: screw.x + axialS * cosA + perpOffset * nx,
      y: screw.y - axialS * sinA + perpOffset * ny
    };
  }

  /**
   * Advance screw angular kinematics by dt seconds.
   * @param {object} screw
   * @param {object} ctrl - { kbDir, dragDelta, wheelImpulse }
   * @param {number} dt
   * @param {boolean} isActiveScrew
   */
  function stepScrew(screw, ctrl, dt, isActiveScrew) {
    const prevPhi = screw.phi;

    let driveAccel = 0;
    let instantDelta = 0;

    if (isActiveScrew && ctrl) {
      if (ctrl.kbDir !== 0) {
        driveAccel += ctrl.kbDir * C.SCREW.DRIVE_ACCEL;
      }
      if (ctrl.dragDelta) {
        // Clockwise mouse drag rotates forward (lifts water up).
        const targetOmega = math.clamp(ctrl.dragDelta / Math.max(dt, 0.008), -screw.maxOmega, screw.maxOmega);
        screw.omega = math.lerp(screw.omega, targetOmega, 0.52);
        instantDelta = ctrl.dragDelta;
      }
      if (ctrl.wheelImpulse) {
        driveAccel += ctrl.wheelImpulse * 40;
      }
    }

    // If cable snapped, block strong forward lifting drive — allow gentle coast/purge only.
    if (!screw.isTethered && driveAccel > 0) {
      driveAccel = 0;
    }

    // Gravitational load from carried water parcels resists lifting.
    const loadTorque = screw.loadCount > 0 && screw.omega > 0
      ? C.SCREW.LOAD_TORQUE_K * screw.loadCount * Math.sin(Math.abs(screw.angleRad))
      : 0;

    // Viscous drag damps screw smoothly to rest.
    const drag = C.SCREW.DRAG_COEFF * screw.omega;

    screw.omega += (driveAccel - drag - loadTorque) * dt;
    screw.omega = math.clamp(screw.omega, -screw.maxOmega, screw.maxOmega);

    if (!screw.isTethered && screw.omega > 0) {
      screw.omega = math.max(0, screw.omega - 10 * dt);
    }

    // Dead-zone clamp to prevent endless microscopic floating-point drift.
    if (Math.abs(screw.omega) < 0.025 && Math.abs(driveAccel) < 0.01 && Math.abs(instantDelta) < 0.0001) {
      screw.omega = 0;
    }

    screw.phi += screw.omega * dt;
    const dPhi = screw.phi - prevPhi;
    if (dPhi > 0) {
      screw.revTotal += dPhi / math.TAU;
    }

    // Emit subtle rate-limited rotation event for audio ratchet & tutorials.
    if (Math.abs(screw.omega) > 0.25) {
      screw.ratchetAccum += Math.abs(dPhi);
      if (screw.ratchetAccum >= 0.78) {
        screw.ratchetAccum -= 0.78;
        events.emit(events.EVENTS.SCREW_ROTATED, {
          screwId: screw.id,
          omega: screw.omega,
          revTotal: screw.revTotal
        });
      }
      logger.throttled('screw-rot', 650, logger.LEVELS.DEBUG, 'SCREW',
        `${screw.id} omega=${screw.omega.toFixed(2)} rad/s load=${screw.loadCount}`);
    }

    return dPhi;
  }

  /**
   * Compute educational physics readout for HUD pill & Level Clear Insight.
   */
  function computeTelemetry(screw) {
    if (!screw) {
      return { rpm: 0, omega: 0, angleDeg: 0, pitchPx: 0, flowRateQ: 0, efficiencyEta: 0 };
    }
    const rawDeg = Math.abs(math.radToDeg(screw.angleRad)) % 180;
    const acuteDeg = Math.min(rawDeg, 180 - rawDeg);
    const acuteRad = math.degToRad(acuteDeg);
    const optRad = math.degToRad(C.SCREW.OPTIMAL_ANGLE_DEG);
    const eta = math.clamp(Math.sin(2 * acuteRad) / Math.sin(2 * optRad), 0.35, 1.0);
    const revPerSec = Math.abs(screw.omega) / math.TAU;
    const flowRateQ = revPerSec * C.SCREW.POCKET_AREA * (screw.pitch / 50) * eta;
    return {
      rpm: Math.round(revPerSec * 60),
      omega: Number(screw.omega.toFixed(2)),
      angleDeg: Math.round(acuteDeg),
      pitchPx: Math.round(screw.pitch),
      flowRateQ: Number(flowRateQ.toFixed(1)),
      efficiencyEta: Math.round(eta * 100)
    };
  }

  HA.register('screw-kinematics', {
    createScrew,
    updateScrewEndpoints,
    getBarrelPoint,
    stepScrew,
    computeTelemetry
  });
})(window.HA);
