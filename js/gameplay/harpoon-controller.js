/* ==========================================================================
   G0887: Harpoon Archimedes — js/gameplay/harpoon-controller.js
   Screw selection, harpoon tether beam animation & splice timing ring logic.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');
  const logger = HA.require('logger');
  const events = HA.require('events');
  const fsm = HA.require('fsm');
  const cableTension = HA.require('cable-tension');

  function selectScrew(world, targetScrew, fireAnchorBeam = true) {
    if (!world || !targetScrew) return false;
    const prevId = world.activeScrewId;
    world.activeScrewId = targetScrew.id;

    for (let i = 0; i < world.screws.length; i += 1) {
      world.screws[i].active = world.screws[i].id === targetScrew.id;
    }

    if (fireAnchorBeam) {
      world.turret.targetX = targetScrew.anchorX;
      world.turret.targetY = targetScrew.anchorY;
      world.turret.beamTimer = 0.28;
      events.emit(events.EVENTS.HARPOON_FIRED, {
        screwId: targetScrew.id,
        x: targetScrew.anchorX,
        y: targetScrew.anchorY
      });
    }

    if (prevId !== targetScrew.id) {
      logger.debug('WINCH', `Selected screw "${targetScrew.id}".`);
      events.emit(events.EVENTS.SCREW_SELECTED, {
        screwId: targetScrew.id,
        index: targetScrew.index,
        label: targetScrew.label
      });
    }
    return true;
  }

  function cycleScrew(world) {
    if (!world || world.screws.length <= 1) return false;
    const idx = world.screws.findIndex((s) => s.id === world.activeScrewId);
    const nextIdx = (idx + 1) % world.screws.length;
    return selectScrew(world, world.screws[nextIdx], true);
  }

  function anchorActiveScrew(world) {
    const screw = world.screws.find((s) => s.id === world.activeScrewId) || world.screws[0];
    if (!screw) return false;
    world.turret.targetX = screw.anchorX;
    world.turret.targetY = screw.anchorY;
    world.turret.beamTimer = 0.34;
    events.emit(events.EVENTS.HARPOON_ANCHORED, {
      screwId: screw.id,
      x: screw.anchorX,
      y: screw.anchorY
    });
    return true;
  }

  function toggleDiverter(world) {
    if (!world || !world.diverter) return false;
    const d = world.diverter;
    d.activeIndex = (d.activeIndex + 1) % d.routes.length;
    const destId = d.routes[d.activeIndex];
    d.flashTimer = 0.28;
    logger.info('WINCH', `Diverter toggled -> ${destId}`);
    events.emit(events.EVENTS.DIVERTER_TOGGLED, {
      activeIndex: d.activeIndex,
      routeId: destId,
      label: d.routeLabels ? d.routeLabels[d.activeIndex] : destId
    });
    return true;
  }

  function beginSpliceRecovery(world, cable, screw) {
    cable.state = 'SPLICING';
    world.spliceRing = {
      screwId: screw.id,
      x: screw.anchorX,
      y: screw.anchorY,
      cursorAngle: Math.PI * 0.5, // start opposite sweet spot (-PI/2)
      sweetAngle: -Math.PI * 0.5,
      sweetHalfRad: math.degToRad(C.CABLE.SPLICE_ARC_DEG),
      speed: C.CABLE.SPLICE_SPEED_RAD,
      backupActive: false,
      backupRemaining: 0
    };
    fsm.setSubState(fsm.SUBSTATES.CABLE_SNAP_RECOVERY, `snap-${screw.id}`);
    events.emit(events.EVENTS.CABLE_SPLICE_STARTED, { screwId: screw.id });
    events.emit(events.EVENTS.TOAST_REQUESTED, {
      text: 'Cable snapped! Press SPACE on the green arc!',
      tone: 'crit',
      durationMs: 3000
    });
  }

  function stepSpliceRecovery(world, dt, onSpliceComplete) {
    if (world.turret.beamTimer > 0) {
      world.turret.beamTimer = Math.max(0, world.turret.beamTimer - dt);
    }
    if (world.diverter && world.diverter.flashTimer > 0) {
      world.diverter.flashTimer = Math.max(0, world.diverter.flashTimer - dt);
    }

    const ring = world.spliceRing;
    if (!ring) return;

    const screw = world.screws.find((s) => s.id === ring.screwId);
    if (screw) {
      ring.x = screw.anchorX;
      ring.y = screw.anchorY;
    }

    if (ring.backupActive) {
      ring.backupRemaining -= dt;
      if (ring.backupRemaining <= 0) {
        finishSplice(world, false, onSpliceComplete);
      }
      return;
    }

    ring.cursorAngle = math.wrapAngle(ring.cursorAngle + ring.speed * dt);
  }

  function attemptSplice(world, onSpliceComplete) {
    const ring = world.spliceRing;
    if (!ring || ring.backupActive) return false;

    const diff = Math.abs(math.angleDiff(ring.sweetAngle, ring.cursorAngle));
    const isCrisp = diff <= ring.sweetHalfRad;

    if (isCrisp) {
      finishSplice(world, true, onSpliceComplete);
      return true;
    }

    // Missed sweet spot: never soft-lock — start short backup splice timer!
    ring.backupActive = true;
    ring.backupRemaining = C.CABLE.BACKUP_SPLICE_SEC;
    world.shake.mag = Math.max(world.shake.mag, 4);
    events.emit(events.EVENTS.TOAST_REQUESTED, {
      text: 'Backup splice engaged (1.4s)...',
      tone: 'warn',
      durationMs: 1400
    });
    return false;
  }

  function finishSplice(world, isCrisp, onSpliceComplete) {
    const ring = world.spliceRing;
    if (!ring) return;
    const screw = world.screws.find((s) => s.id === ring.screwId);
    const cable = world.cables.find((c) => c.screwId === ring.screwId);
    world.spliceRing = null;

    if (cable && screw) {
      cableTension.completeSplice(cable, screw, isCrisp);
      world.turret.targetX = screw.anchorX;
      world.turret.targetY = screw.anchorY;
      world.turret.beamTimer = 0.35;
    }
    fsm.setSubState(fsm.SUBSTATES.RUNNING, isCrisp ? 'crisp-splice' : 'backup-splice');
    if (typeof onSpliceComplete === 'function') {
      onSpliceComplete(isCrisp, screw);
    }
  }

  HA.register('harpoon-controller', {
    selectScrew,
    cycleScrew,
    anchorActiveScrew,
    toggleDiverter,
    beginSpliceRecovery,
    stepSpliceRecovery,
    attemptSplice
  });
})(window.HA);
