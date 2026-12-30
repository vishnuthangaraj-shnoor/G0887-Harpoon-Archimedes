/* ==========================================================================
   G0887: Harpoon Archimedes — js/core/state.js
   Single source of truth separating persistent, session & 60 Hz world state.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const storage = HA.require('storage');
  const fsm = HA.require('fsm');

  function createSessionState() {
    return {
      currentLevelId: 1,
      score: 0,
      streak: 0,
      maxStreak: 0,
      parcelsDelivered: 0,
      brinePurged: 0,
      contaminations: 0,
      snapsCount: 0,
      crispSplices: 0,
      elapsedSec: 0,
      remainingSec: 150,
      timeLimitSec: 150,
      failReason: null,
      lastResult: null,
      campaignRunScore: 0,
      diagnosticsOpen: false
    };
  }

  function createEmptyWorld() {
    return {
      tick: 0,
      time: 0,
      levelId: 0,
      levelConfig: null,
      dockTransform: { dy: 0, tiltRad: 0, phase: 0 },
      turret: { x: 640, y: 580, baseX: 640, baseY: 580, beamTimer: 0, targetX: 640, targetY: 580 },
      wells: [],
      midBasin: null,
      diverter: null,
      screws: [],
      cables: [],
      cisterns: [],
      parcels: [],
      spotlights: [],
      headlamp: { enabled: false, x: 640, y: 650, dirRad: -Math.PI / 2, targetRad: -Math.PI / 2, halfSpreadRad: 0.19, reach: 460 },
      flare: { charges: 0, maxCharges: 0, duration: C.LIGHT.FLARE_DURATION_SEC, cooldown: 20, remaining: 0, cooldownRemaining: 0 },
      lightning: { enabled: false, interval: 18, nextAt: 18, flashRemaining: 0, duration: C.LIGHT.LIGHTNING_DURATION_SEC },
      eclipse: { enabled: false, baseAlpha: 0.38, currentAlpha: 0.38, period: 16 },
      gust: { enabled: false, interval: 20, duration: 3, strength: 0, nextAt: 20, telegraphRemaining: 0, activeRemaining: 0, isTelegraph: false, isActive: false, intensity: 0 },
      shutterCycle: { enabled: false, interval: 14, timer: 0, activeIndex: 0, mode: 'OPEN_ALL' },
      spoolsRemaining: 5,
      maxSpools: 5,
      activeScrewId: null,
      spliceRing: null,
      particles: [],
      floatingTexts: [],
      shake: { mag: 0, x: 0, y: 0 },
      tutorial: { active: false, stepIndex: 0, steps: [], completed: false, skipped: false, revAccum: 0, deliveredAtStart: 0 },
      rng: null,
      victoryFxActive: false,
      waveClearTimer: 0,
      parcelSeq: 0,
      isTransitioning: false,
      refillTimers: {}
    };
  }

  const state = {
    persistent: storage.createDefaultSave(),
    session: createSessionState(),
    world: createEmptyWorld()
  };

  function initState(saveData) {
    state.persistent = saveData || storage.loadSave();
    state.session = createSessionState();
    state.world = createEmptyWorld();
    return state;
  }

  function resetSessionForLevel(levelId, timeLimitSec) {
    const keepDiag = state.session.diagnosticsOpen;
    const keepCampaignRun = state.session.campaignRunScore;
    state.session = createSessionState();
    state.session.currentLevelId = levelId;
    state.session.timeLimitSec = timeLimitSec;
    state.session.remainingSec = timeLimitSec;
    state.session.diagnosticsOpen = keepDiag;
    state.session.campaignRunScore = levelId === 1 ? 0 : keepCampaignRun;
    return state.session;
  }

  function setWorld(worldObj) {
    state.world = worldObj || createEmptyWorld();
    return state.world;
  }

  function getSnapshot() {
    return {
      screen: fsm.getScreen(),
      subState: fsm.getSubState(),
      levelId: state.session.currentLevelId,
      score: state.session.score,
      streak: state.session.streak,
      remainingSec: state.session.remainingSec,
      tick: state.world.tick,
      parcels: state.world.parcels.length,
      particles: state.world.particles.length,
      spools: state.world.spoolsRemaining,
      unlockedLevel: state.persistent.unlockedLevel
    };
  }

  HA.state = state;
  HA.register('state', {
    getState: () => state,
    initState,
    createSessionState,
    createEmptyWorld,
    resetSessionForLevel,
    setWorld,
    getSnapshot
  });
})(window.HA);
