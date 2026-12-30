/* ==========================================================================
   G0887: Harpoon Archimedes — js/gameplay/input-manager.js
   Unified KB, mouse, wheel, touch & circular crank-drag input with hygiene.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');
  const logger = HA.require('logger');
  const events = HA.require('events');
  const fsm = HA.require('fsm');
  const stateMod = HA.require('state');

  const keysHeld = new Set();
  const actionQueue = [];

  const pointer = {
    x: C.LOGICAL_WIDTH / 2,
    y: C.LOGICAL_HEIGHT / 2,
    inside: false,
    down: false,
    active: false,
    draggingScrewId: null,
    lastAngle: 0,
    angularDeltaAccum: 0
  };

  let wheelDeltaAccum = 0;
  let initialized = false;
  let targetCanvas = null;
  let mapPointer = (cx, cy) => ({ x: cx, y: cy, inside: true });
  let uiCallbacks = {};
  let boundHandlers = {};

  function isKeyIn(code, list) {
    return list.indexOf(code) !== -1;
  }

  function clearInputs(reason) {
    keysHeld.clear();
    actionQueue.length = 0;
    pointer.down = false;
    pointer.draggingScrewId = null;
    pointer.angularDeltaAccum = 0;
    wheelDeltaAccum = 0;
    if (reason) {
      logger.debug('INPUT', `Cleared held inputs (${reason}).`);
    }
  }

  function pushAction(type, payload = {}) {
    actionQueue.push({ type, payload });
  }

  function shouldPreventDefault(code) {
    const screen = fsm.getScreen();
    if (screen === fsm.SCREENS.PLAYING) {
      return (
        code === 'Space' ||
        code === 'Tab' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      );
    }
    return false;
  }

  function onKeyDown(ev) {
    const code = ev.code;
    const screen = fsm.getScreen();

    // Diagnostics drawer works on any screen.
    if (isKeyIn(code, C.KEYS.DIAG)) {
      if (!ev.repeat) {
        ev.preventDefault();
        if (uiCallbacks.onToggleDiag) uiCallbacks.onToggleDiag();
      }
      return;
    }

    // Mute works on any screen (unless typing in an input field).
    if (code === C.KEYS.MUTE && !ev.repeat) {
      if (uiCallbacks.onToggleMute) uiCallbacks.onToggleMute();
      return;
    }

    // Pause / Back modal handling.
    if (isKeyIn(code, C.KEYS.PAUSE) && !ev.repeat) {
      if (screen === fsm.SCREENS.PLAYING) {
        ev.preventDefault();
        if (uiCallbacks.onPause) uiCallbacks.onPause();
        return;
      }
      if (screen === fsm.SCREENS.PAUSED && uiCallbacks.onResume) {
        ev.preventDefault();
        uiCallbacks.onResume();
        return;
      }
      if (fsm.isModalScreen() && code === 'Escape' && uiCallbacks.onCloseModal) {
        ev.preventDefault();
        uiCallbacks.onCloseModal();
        return;
      }
    }

    // Quick Retry on gameplay/pause/end screens.
    if (code === C.KEYS.RETRY && !ev.repeat) {
      if (
        screen === fsm.SCREENS.PLAYING ||
        screen === fsm.SCREENS.PAUSED ||
        screen === fsm.SCREENS.LEVEL_FAIL ||
        screen === fsm.SCREENS.LEVEL_CLEAR
      ) {
        if (uiCallbacks.onRetry) {
          ev.preventDefault();
          uiCallbacks.onRetry();
        }
        return;
      }
    }

    if (shouldPreventDefault(code)) {
      ev.preventDefault();
    }

    if (screen !== fsm.SCREENS.PLAYING) {
      return;
    }

    keysHeld.add(code);

    if (ev.repeat) {
      return;
    }

    if (isKeyIn(code, C.KEYS.ACTION)) {
      pushAction('ACTION');
      logger.debug('INPUT', `Action trigger (${code})`);
    } else if (code === C.KEYS.SCREW_1) {
      pushAction('SELECT_SCREW', { index: 0 });
    } else if (code === C.KEYS.SCREW_2) {
      pushAction('SELECT_SCREW', { index: 1 });
    } else if (code === C.KEYS.SCREW_3) {
      pushAction('SELECT_SCREW', { index: 2 });
    } else if (code === C.KEYS.SCREW_CYCLE) {
      pushAction('CYCLE_SCREW');
    } else if (code === C.KEYS.DIVERTER) {
      pushAction('TOGGLE_DIVERTER');
    } else if (code === C.KEYS.FLARE) {
      pushAction('TRIGGER_FLARE');
    }
  }

  function onKeyUp(ev) {
    keysHeld.delete(ev.code);
  }

  function findCrankUnderPointer(world, x, y) {
    for (let i = 0; i < world.screws.length; i += 1) {
      const s = world.screws[i];
      const grabR = (s.crankR || C.SCREW.DEFAULT_CRANK_R) + C.SCREW.CRANK_GRAB_PAD;
      if (math.pointInCircle(x, y, s.crankX, s.crankY, grabR)) {
        return s;
      }
    }
    return null;
  }

  function findScrewHubUnderPointer(world, x, y) {
    for (let i = 0; i < world.screws.length; i += 1) {
      const s = world.screws[i];
      const midX = (s.intakeWorld.x + s.outletWorld.x) * 0.5;
      const midY = (s.intakeWorld.y + s.outletWorld.y) * 0.5;
      if (math.pointInCircle(x, y, s.anchorX, s.anchorY, 34) ||
          math.pointInCircle(x, y, midX, midY, 44)) {
        return s;
      }
    }
    return null;
  }

  function onPointerDown(ev) {
    if (uiCallbacks.onUserGesture) uiCallbacks.onUserGesture();
    if (fsm.getScreen() !== fsm.SCREENS.PLAYING) return;
    if (ev.button !== undefined && ev.button !== 0) return;

    const pt = mapPointer(ev.clientX, ev.clientY);
    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.inside = pt.inside;
    pointer.down = true;
    pointer.active = true;

    const world = stateMod.getState().world;

    // During splice recovery, any click on stage attempts the splice ring!
    if (fsm.getSubState() === fsm.SUBSTATES.CABLE_SNAP_RECOVERY) {
      pushAction('ACTION', { source: 'pointer', x: pt.x, y: pt.y });
      return;
    }

    // Check diverter valve lever click (L4-L5).
    if (world.diverter && math.pointInCircle(pt.x, pt.y, world.diverter.x, world.diverter.y, 44)) {
      pushAction('TOGGLE_DIVERTER', { source: 'pointer' });
      return;
    }

    // Check crank drag start.
    const crankScrew = findCrankUnderPointer(world, pt.x, pt.y);
    if (crankScrew) {
      if (world.activeScrewId !== crankScrew.id) {
        pushAction('SELECT_SCREW', { id: crankScrew.id, source: 'crank' });
      }
      pointer.draggingScrewId = crankScrew.id;
      pointer.lastAngle = Math.atan2(pt.y - crankScrew.crankY, pt.x - crankScrew.crankX);
      pointer.angularDeltaAccum = 0;
      if (targetCanvas && targetCanvas.setPointerCapture && ev.pointerId !== undefined) {
        try { targetCanvas.setPointerCapture(ev.pointerId); } catch (_) { /* ignore */ }
      }
      return;
    }

    // Check screw anchor/hub click.
    const hubScrew = findScrewHubUnderPointer(world, pt.x, pt.y);
    if (hubScrew) {
      pushAction('SELECT_SCREW', { id: hubScrew.id, source: 'hub', anchor: true });
      return;
    }

    // Otherwise check flare / action only if explicitly clicked anchor ring.
    pushAction('CANVAS_CLICK', { x: pt.x, y: pt.y });
  }

  function onPointerMove(ev) {
    const pt = mapPointer(ev.clientX, ev.clientY);
    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.inside = pt.inside;
    pointer.active = true;

    if (!pointer.down || pointer.draggingScrewId === null) return;
    if (fsm.getScreen() !== fsm.SCREENS.PLAYING) {
      pointer.draggingScrewId = null;
      return;
    }

    const world = stateMod.getState().world;
    const screw = world.screws.find((s) => s.id === pointer.draggingScrewId);
    if (!screw) {
      pointer.draggingScrewId = null;
      return;
    }

    const angle = Math.atan2(pt.y - screw.crankY, pt.x - screw.crankX);
    const delta = math.angleDiff(pointer.lastAngle, angle);
    pointer.lastAngle = angle;

    // Ignore micro-jitter right at the crank pivot center.
    if (math.dist(pt.x, pt.y, screw.crankX, screw.crankY) > 6) {
      pointer.angularDeltaAccum += math.clamp(delta, -0.65, 0.65);
    }
  }

  function onPointerUp() {
    pointer.down = false;
    pointer.draggingScrewId = null;
  }

  function onWheel(ev) {
    if (fsm.getScreen() !== fsm.SCREENS.PLAYING) return;
    ev.preventDefault();
    // Scroll up lifts forward (+1), scroll down reverses (-1).
    const dir = ev.deltaY < 0 ? 1 : -1;
    wheelDeltaAccum += dir * Math.min(1.5, Math.abs(ev.deltaY) / 100);
  }

  function init(options) {
    if (initialized) return api;
    initialized = true;

    targetCanvas = options.canvas || null;
    if (typeof options.clientToLogical === 'function') {
      mapPointer = options.clientToLogical;
    }
    uiCallbacks = options.callbacks || {};

    boundHandlers = {
      keydown: onKeyDown,
      keyup: onKeyUp,
      pointerdown: onPointerDown,
      pointermove: onPointerMove,
      pointerup: onPointerUp,
      pointercancel: onPointerUp,
      wheel: onWheel,
      blur: () => clearInputs('window-blur')
    };

    window.addEventListener('keydown', boundHandlers.keydown, { passive: false });
    window.addEventListener('keyup', boundHandlers.keyup);
    window.addEventListener('blur', boundHandlers.blur);
    window.addEventListener('pointerup', boundHandlers.pointerup);
    window.addEventListener('pointercancel', boundHandlers.pointercancel);

    if (targetCanvas) {
      targetCanvas.addEventListener('pointerdown', boundHandlers.pointerdown);
      targetCanvas.addEventListener('pointermove', boundHandlers.pointermove);
      targetCanvas.addEventListener('wheel', boundHandlers.wheel, { passive: false });
    }

    events.on(events.EVENTS.STATE_CHANGED, (payload) => {
      if (payload.to !== fsm.SCREENS.PLAYING) {
        clearInputs(`screen-${payload.to}`);
      }
    }, 'global');

    events.on(events.EVENTS.VISIBILITY_CHANGED, (payload) => {
      if (payload.hidden) clearInputs('visibility-hidden');
    }, 'global');

    logger.info('INPUT', 'Input manager initialized (KB + mouse + crank drag + wheel).');
    return api;
  }

  function getRotationInput(dt) {
    let kbDir = 0;
    for (let i = 0; i < C.KEYS.ROTATE_FWD.length; i += 1) {
      if (keysHeld.has(C.KEYS.ROTATE_FWD[i])) { kbDir += 1; break; }
    }
    for (let i = 0; i < C.KEYS.ROTATE_REV.length; i += 1) {
      if (keysHeld.has(C.KEYS.ROTATE_REV[i])) { kbDir -= 1; break; }
    }

    const dragDelta = pointer.angularDeltaAccum;
    pointer.angularDeltaAccum = 0;

    const wheelDelta = wheelDeltaAccum;
    wheelDeltaAccum *= Math.exp(-8 * dt);
    if (Math.abs(wheelDeltaAccum) < 0.01) wheelDeltaAccum = 0;

    const aimNudge =
      (keysHeld.has('KeyW') || keysHeld.has('ArrowUp') ? -1 : 0) +
      (keysHeld.has('KeyS') || keysHeld.has('ArrowDown') ? 1 : 0);

    return {
      kbDir: math.clamp(kbDir, -1, 1),
      dragDelta,
      wheelImpulse: wheelDelta * 0.45,
      aimNudge,
      isDragging: pointer.draggingScrewId !== null,
      draggingScrewId: pointer.draggingScrewId
    };
  }

  function consumeActions() {
    if (actionQueue.length === 0) return [];
    return actionQueue.splice(0, actionQueue.length);
  }

  const api = {
    init,
    clearInputs,
    getRotationInput,
    consumeActions,
    getPointer: () => ({ x: pointer.x, y: pointer.y, inside: pointer.inside, active: pointer.active, down: pointer.down }),
    isKeyHeld: (code) => keysHeld.has(code)
  };

  HA.register('input-manager', api);
})(window.HA);
