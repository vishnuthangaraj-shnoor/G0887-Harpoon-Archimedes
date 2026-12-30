/* ==========================================================================
   G0887: Harpoon Archimedes — js/main.js
   Deterministic boot orchestrator wiring core, physics, render, audio & UI.
   ========================================================================== */
'use strict';

(function (HA) {
  const bootStart = performance.now ? performance.now() : Date.now();

  if (HA.__booted) return;
  HA.__booted = true;

  // 1. Assert all required modules are registered.
  const logger = HA.require('logger');
  const events = HA.require('events');
  const fsm = HA.require('fsm');
  const storage = HA.require('storage');
  const stateMod = HA.require('state');
  const loopMod = HA.require('loop');
  const canvasMgr = HA.require('canvas-manager');
  const inputMgr = HA.require('input-manager');
  const audioEngine = HA.require('audio-engine');
  const sfxMech = HA.require('sfx-mechanical');
  const sfxAlerts = HA.require('sfx-alerts');
  const musicAmbient = HA.require('music-ambient');
  const campaign = HA.require('campaign-controller');
  const registry = HA.require('level-registry');
  const renderOrch = HA.require('render-orchestrator');
  const uiOrch = HA.require('ui-orchestrator');
  const uiDiag = HA.require('ui-diagnostics');
  const testRunner = HA.require('test-runner');

  let gameLoop = null;

  // 2. Install global crash recovery hooks first.
  logger.installGlobalErrorHooks((report) => {
    if (gameLoop) gameLoop.setPaused(true);
    inputMgr.clearInputs('crash-recovery');
    events.emit(events.EVENTS.ERROR_CAPTURED, { message: report.message });
    uiOrch.showCrashBanner(report);
  });

  // 3. Load & sanitize persistent save, initialize central state & FSM.
  const save = storage.loadSave();
  stateMod.initState(save);
  fsm.resetForBoot();
  fsm.transition(fsm.SCREENS.PRELOAD, 'startup');

  // 4. Initialize Canvas, Audio, Render & UI layers.
  canvasMgr.init();
  audioEngine.init(save.settings);
  sfxMech.init();
  sfxAlerts.init();
  musicAmbient.init();
  renderOrch.init();
  const uiActions = uiOrch.init();

  // 5. Wire Input Manager (KB + mouse + circular crank drag + wheel).
  inputMgr.init({
    canvas: canvasMgr.getCanvas('world'),
    clientToLogical: canvasMgr.clientToLogical,
    callbacks: {
      onUserGesture: uiActions.onUserGesture,
      onPause: uiActions.onPause,
      onResume: uiActions.onResume,
      onRetry: uiActions.onRetry,
      onCloseModal: uiActions.onCloseModal,
      onToggleMute: uiActions.onToggleMute,
      onToggleDiag: uiActions.onToggleDiag
    }
  });

  // 6. Create & start fixed 60 Hz simulation loop.
  gameLoop = loopMod.createLoop({
    onFixedUpdate: (dt) => {
      if (fsm.isPlaying()) {
        campaign.stepGameplay(dt);
      }
    },
    onRender: (alpha, fps, frameMs) => {
      renderOrch.renderFrame(alpha, fps, frameMs);
      if (fsm.isPlaying()) {
        uiOrch.syncHud();
      }
    },
    onSecondTick: () => {
      if (fsm.isPlaying()) {
        events.emit(events.EVENTS.HUD_TICK, { remainingSec: stateMod.getState().session.remainingSec });
      }
    },
    onAutoPause: (reason) => {
      if (fsm.isPlaying()) {
        fsm.transition(fsm.SCREENS.PAUSED, `auto-pause:${reason}`);
      }
    }
  });

  // 7. Wire Diagnostics Drawer (` / F3).
  uiDiag.init({
    getLoopMetrics: () => gameLoop.getMetrics(),
    onRunTests: () => testRunner.runAll(true),
    onDebugJump: (levelId) => {
      audioEngine.unlock();
      campaign.loadLevel(levelId, { autoStart: true, debugBypass: true });
    }
  });

  // Pause simulation loop when paused (keep rendering alive for crisp overlays).
  events.on(events.EVENTS.STATE_CHANGED, (p) => {
    gameLoop.setPaused(p.to === fsm.SCREENS.PAUSED);
  }, 'global');

  // 8. Transition PRELOAD -> MENU and start rAF loop.
  fsm.transition(fsm.SCREENS.MENU, 'preload-complete');
  gameLoop.start();

  const elapsedMs = Math.max(0, Math.round((performance.now ? performance.now() : Date.now()) - bootStart));
  const moduleCount = HA.listModules().length;
  events.emit(events.EVENTS.BOOT_READY, { elapsedMs, moduleCount, levels: registry.getCount() });
  logger.info('BOOT', `Ready in ${elapsedMs} ms (${registry.getCount()} levels validated, ${moduleCount} modules registered).`);

  // 9. Auto-run zero-dependency test suite if URL contains ?test=1.
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('test') === '1') {
      window.setTimeout(() => testRunner.runAll(true), 120);
    }
  } catch (_) {
    // Ignore restricted location search.
  }
})(window.HA);
