/* ==========================================================================
   G0887: Harpoon Archimedes — js/gameplay/campaign-controller.js
   Level loading, sequential unlocks (1->5), win/fail resolution & step wiring.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');
  const logger = HA.require('logger');
  const events = HA.require('events');
  const fsm = HA.require('fsm');
  const storage = HA.require('storage');
  const stateMod = HA.require('state');
  const screwKin = HA.require('screw-kinematics');
  const parcelPhys = HA.require('parcel-physics');
  const cableTension = HA.require('cable-tension');
  const spotlight = HA.require('spotlight-logic');
  const dockMotion = HA.require('dock-motion');
  const harpoon = HA.require('harpoon-controller');
  const cisternSys = HA.require('cistern-system');
  const hazards = HA.require('hazard-scheduler');
  const scoring = HA.require('scoring');

  function buildWorldFromConfig(cfg) {
    const world = stateMod.createEmptyWorld();
    world.levelId = cfg.id;
    world.levelConfig = cfg;
    world.rng = math.createRng((cfg.id * 9973) + 1337);
    world.spoolsRemaining = cfg.spareSpools;
    world.maxSpools = cfg.spareSpools;
    world.turret = { x: cfg.turret.x, y: cfg.turret.y, baseX: cfg.turret.x, baseY: cfg.turret.y, beamTimer: 0, targetX: cfg.turret.x, targetY: cfg.turret.y };

    world.wells = cfg.wells.map((w) => {
      const wellObj = { id: w.id, label: w.label || 'Cloud Well', x: w.x, baseY: w.y, y: w.y, width: w.width || 110, queueCap: w.queueCap || 5, refillSec: w.refillSec || C.PARCEL.REFILL_INTERVAL_SEC, brineRatio: w.brineRatio || 0, queue: [] };
      const initial = Math.min(3, wellObj.queueCap);
      for (let i = 0; i < initial; i += 1) {
        wellObj.queue.push(parcelPhys.makeParcel(world, 'clean', wellObj.x + (i - 1) * 18, wellObj.y - 6, wellObj.id));
      }
      return wellObj;
    });

    if (cfg.midBasin) {
      const mb = cfg.midBasin;
      world.midBasin = { id: mb.id, label: mb.label || 'Surge Basin', x: mb.x, baseY: mb.y, y: mb.y, width: mb.width || 104, cap: mb.cap || 8, queue: [], idleSec: 0, leakAccum: 0 };
    }

    if (cfg.diverter) {
      const d = cfg.diverter;
      const bq = {};
      d.routes.forEach((r) => { bq[r] = []; });
      world.diverter = { id: d.id, x: d.x, baseY: d.y, y: d.y, routes: d.routes.slice(), routeLabels: (d.routeLabels || d.routes).slice(), activeIndex: 0, branchCap: d.branchCap || 6, branchQueues: bq, flashTimer: 0 };
    }

    world.cisterns = cfg.cisterns.map((c, idx) => cisternSys.createCistern(c, idx));
    world.screws = cfg.screws.map((s, idx) => screwKin.createScrew(s, idx));
    world.cables = world.screws.map((s) => cableTension.createCable(s, world.turret));
    world.activeScrewId = world.screws[0] ? world.screws[0].id : null;
    world.spotlights = (cfg.spotlights || []).map((sp, idx) => spotlight.createSpotlight(sp, idx));

    const hl = cfg.headlamp || {};
    world.headlamp = { enabled: Boolean(hl.enabled), x: cfg.turret.x, y: cfg.turret.y - 14, dirRad: -Math.PI / 2, targetRad: -Math.PI / 2, halfSpreadRad: math.degToRad(hl.halfSpreadDeg || C.LIGHT.HEADLAMP_HALF_SPREAD_DEG), reach: hl.reach || C.LIGHT.HEADLAMP_REACH };
    const fl = cfg.flare || {};
    world.flare = { charges: fl.charges || 0, maxCharges: fl.charges || 0, duration: fl.duration || C.LIGHT.FLARE_DURATION_SEC, cooldown: fl.cooldown || 20, remaining: 0, cooldownRemaining: 0 };
    const ln = cfg.lightning || {};
    world.lightning = { enabled: Boolean(ln.enabled), interval: ln.interval || 18, nextAt: ln.interval || 18, flashRemaining: 0, duration: C.LIGHT.LIGHTNING_DURATION_SEC };
    const baseDark = Math.min(C.LIGHT.MAX_DARKNESS_ALPHA, cfg.darknessAlpha !== undefined ? cfg.darknessAlpha : 0.4);
    world.eclipse = { enabled: Boolean(cfg.eclipse && cfg.eclipse.enabled), baseAlpha: baseDark, currentAlpha: baseDark, period: (cfg.eclipse && cfg.eclipse.period) || 18 };
    const g = cfg.gust || {};
    world.gust = { enabled: Boolean(g.enabled), interval: g.interval || 20, duration: g.duration || 3, strength: g.strength || 0, nextAt: g.firstAt || g.interval || 20, telegraphRemaining: 0, activeRemaining: 0, isTelegraph: false, isActive: false, intensity: 0 };
    const sc = cfg.shutterCycle || {};
    world.shutterCycle = { enabled: Boolean(sc.enabled), interval: sc.interval || 14, timer: 0, activeIndex: 0 };

    if (cfg.tutorialSteps && cfg.tutorialSteps.length > 0) {
      world.tutorial = { active: true, stepIndex: 0, steps: cfg.tutorialSteps.slice(), completed: false, skipped: false, anchoredDone: false, revAtStart: 0, deliveredCount: 0 };
    }
    return world;
  }

  function loadLevel(levelId, options = {}) {
    const state = stateMod.getState();
    if (levelId < 1 || levelId > C.LEVEL_COUNT) {
      logger.error('LEVEL', `Invalid levelId=${levelId}.`);
      return false;
    }
    if (!options.debugBypass && levelId > state.persistent.unlockedLevel) {
      logger.warn('LEVEL', `Blocked attempt to load locked Level ${levelId} (unlocked=${state.persistent.unlockedLevel}).`);
      events.emit(events.EVENTS.TOAST_REQUESTED, { text: `Clear Level ${levelId - 1} to unlock Level ${levelId}.`, tone: 'warn' });
      return false;
    }
    const cfg = HA.require('level-registry').getLevel(levelId);
    if (!cfg) {
      logger.error('LEVEL', `Level ${levelId} missing from registry.`);
      return false;
    }
    events.clearScope('level');
    events.emit(events.EVENTS.LEVEL_LOADING, { levelId, title: cfg.title });
    stateMod.resetSessionForLevel(levelId, cfg.timeLimit);
    stateMod.setWorld(buildWorldFromConfig(cfg));
    if (HA.has('canvas-manager')) HA.require('canvas-manager').markBgDirty();
    events.emit(events.EVENTS.LEVEL_LOADED, { levelId, title: cfg.title });
    logger.info('LEVEL', `Loaded Level ${levelId}: ${cfg.title} (timeLimit=${cfg.timeLimit}s).`);

    if (options.autoStart) {
      if (!fsm.canTransition(fsm.getScreen(), fsm.SCREENS.PLAYING) &&
          fsm.canTransition(fsm.getScreen(), fsm.SCREENS.LEVEL_INTRO)) {
        fsm.transition(fsm.SCREENS.LEVEL_INTRO, `load-L${levelId}-prep`);
      }
      fsm.transition(fsm.SCREENS.PLAYING, `auto-start-L${levelId}`);
      events.emit(events.EVENTS.LEVEL_STARTED, { levelId });
    } else {
      fsm.transition(fsm.SCREENS.LEVEL_INTRO, `load-L${levelId}`);
    }
    return true;
  }

  function startLevel() {
    const s = stateMod.getState().session;
    if (fsm.transition(fsm.SCREENS.PLAYING, `start-L${s.currentLevelId}`)) {
      events.emit(events.EVENTS.LEVEL_STARTED, { levelId: s.currentLevelId });
      return true;
    }
    return false;
  }

  function retryLevel() {
    const s = stateMod.getState().session;
    events.emit(events.EVENTS.LEVEL_RETRY, { levelId: s.currentLevelId });
    return loadLevel(s.currentLevelId, { autoStart: true, debugBypass: true });
  }

  function nextLevel() {
    const s = stateMod.getState().session;
    const nextId = Math.min(C.LEVEL_COUNT, s.currentLevelId + 1);
    if (nextId === s.currentLevelId) {
      return fsm.transition(fsm.SCREENS.LEVEL_SELECT, 'campaign-done');
    }
    return loadLevel(nextId, { autoStart: false });
  }

  function addScore(delta, reason) {
    const s = stateMod.getState().session;
    s.score = Math.max(0, Math.round(s.score + delta));
    events.emit(events.EVENTS.SCORE_CHANGED, { score: s.score, delta, reason });
  }

  function setStreak(val) {
    const s = stateMod.getState().session;
    s.streak = Math.max(0, val);
    if (s.streak > s.maxStreak) s.maxStreak = s.streak;
    events.emit(events.EVENTS.STREAK_CHANGED, { streak: s.streak, mult: scoring.getStreakMultiplier(s.streak) });
  }

  function resolveWin() {
    const state = stateMod.getState();
    const s = state.session;
    const w = state.world;
    if (w.isTransitioning) return;
    w.isTransitioning = true;

    const bonuses = scoring.calcLevelBonuses(s, w, s.currentLevelId);
    addScore(bonuses.totalBonus, 'level-bonuses');
    s.campaignRunScore += s.score;

    const gradeInfo = scoring.calcGrade(s);
    const unlockedNew = storage.recordLevelResult(state.persistent, s.currentLevelId, {
      cleared: true, score: s.score, grade: gradeInfo.grade, timeSec: s.elapsedSec, stars: gradeInfo.stars, delivered: s.parcelsDelivered
    });

    s.lastResult = {
      cleared: true, levelId: s.currentLevelId, title: w.levelConfig.title, score: s.score, bonuses,
      grade: gradeInfo.grade, stars: gradeInfo.stars, elapsedSec: s.elapsedSec, remainingSec: s.remainingSec,
      snapsCount: s.snapsCount, crispSplices: s.crispSplices, brinePurged: s.brinePurged,
      contaminations: s.contaminations, unlockedNew, physicsInsight: w.levelConfig.physicsInsight
    };

    if (w.levelConfig.isCampaignFinale) {
      w.victoryFxActive = true;
      logger.info('LEVEL', `CAMPAIGN VICTORY! Final score=${s.score}, runTotal=${s.campaignRunScore}.`);
      events.emit(events.EVENTS.CAMPAIGN_COMPLETED, { result: s.lastResult, campaignRunScore: s.campaignRunScore });
      fsm.transition(fsm.SCREENS.CAMPAIGN_VICTORY, 'L5-cleared');
    } else {
      logger.info('LEVEL', `Cleared Level ${s.currentLevelId} (grade=${gradeInfo.grade}, score=${s.score}).`);
      events.emit(events.EVENTS.LEVEL_CLEARED, { result: s.lastResult });
      fsm.transition(fsm.SCREENS.LEVEL_CLEAR, `L${s.currentLevelId}-cleared`);
    }
  }

  function resolveFail(reason) {
    const state = stateMod.getState();
    const s = state.session;
    const w = state.world;
    if (w.isTransitioning) return;
    w.isTransitioning = true;

    s.failReason = reason;
    storage.recordLevelResult(state.persistent, s.currentLevelId, {
      cleared: false, score: s.score, grade: null, timeSec: s.elapsedSec, stars: 0, delivered: s.parcelsDelivered
    });

    const prog = cisternSys.getTotalProgress(w);
    s.lastResult = {
      cleared: false, levelId: s.currentLevelId, title: w.levelConfig.title, reason,
      score: s.score, delivered: prog.filled, quota: prog.quota, tip: scoring.getFailTip(reason, s.currentLevelId)
    };
    logger.warn('LEVEL', `Failed Level ${s.currentLevelId} (${reason}).`);
    events.emit(events.EVENTS.LEVEL_FAILED, { result: s.lastResult });
    fsm.transition(fsm.SCREENS.LEVEL_FAIL, `L${s.currentLevelId}-${reason}`);
  }

  function handleActions(world, actions) {
    const sub = fsm.getSubState();
    for (let i = 0; i < actions.length; i += 1) {
      const act = actions[i];
      if (sub === fsm.SUBSTATES.CABLE_SNAP_RECOVERY) {
        if (act.type === 'ACTION') {
          harpoon.attemptSplice(world, (isCrisp) => {
            if (isCrisp) {
              stateMod.getState().session.crispSplices += 1;
              addScore(C.SCORING.CRISP_SPLICE_BONUS, 'crisp-splice');
              events.emit(events.EVENTS.TOAST_REQUESTED, { text: `Crisp Splice! +${C.SCORING.CRISP_SPLICE_BONUS}`, tone: 'ok' });
            }
          });
        }
        continue;
      }
      if (act.type === 'ACTION') {
        harpoon.anchorActiveScrew(world);
        if (world.tutorial) world.tutorial.anchoredDone = true;
      } else if (act.type === 'SELECT_SCREW') {
        const target = act.payload.id ? world.screws.find((s) => s.id === act.payload.id) : world.screws[act.payload.index];
        if (target) {
          harpoon.selectScrew(world, target, true);
          if (act.payload.anchor && world.tutorial) world.tutorial.anchoredDone = true;
        }
      } else if (act.type === 'CYCLE_SCREW') {
        harpoon.cycleScrew(world);
      } else if (act.type === 'TOGGLE_DIVERTER') {
        harpoon.toggleDiverter(world);
      } else if (act.type === 'TRIGGER_FLARE') {
        spotlight.triggerFlare(world);
      }
    }
  }

  function stepGameplay(dt) {
    const state = stateMod.getState();
    const s = state.session;
    const w = state.world;
    if (!w || !w.levelConfig || w.isTransitioning) return;

    w.tick += 1;
    w.time += dt;

    if (fsm.getSubState() === fsm.SUBSTATES.WAVE_CLEAR_DELAY) {
      w.waveClearTimer -= dt;
      dockMotion.stepDockMotion(w, dt);
      cisternSys.stepCisterns(w, dt);
      if (w.waveClearTimer <= 0) resolveWin();
      return;
    }

    s.elapsedSec += dt;
    s.remainingSec = Math.max(0, s.timeLimitSec - s.elapsedSec);

    const input = HA.has('input-manager') ? HA.require('input-manager') : null;
    const actions = input ? input.consumeActions() : [];
    const rotCtrl = input ? input.getRotationInput(dt) : { kbDir: 0, dragDelta: 0, wheelImpulse: 0, aimNudge: 0 };
    const ptr = input ? input.getPointer() : null;

    handleActions(w, actions);
    dockMotion.stepDockMotion(w, dt);
    hazards.stepHazards(w, dt);
    spotlight.stepLighting(w, dt, ptr, rotCtrl.aimNudge);
    cisternSys.stepCisterns(w, dt);

    if (fsm.getSubState() === fsm.SUBSTATES.CABLE_SNAP_RECOVERY) {
      harpoon.stepSpliceRecovery(w, dt, (isCrisp) => {
        if (isCrisp) {
          s.crispSplices += 1;
          addScore(C.SCORING.CRISP_SPLICE_BONUS, 'crisp-splice');
        }
      });
      return;
    }

    if (w.turret.beamTimer > 0) w.turret.beamTimer = Math.max(0, w.turret.beamTimer - dt);
    if (w.diverter && w.diverter.flashTimer > 0) w.diverter.flashTimer = Math.max(0, w.diverter.flashTimer - dt);

    for (let i = 0; i < w.screws.length; i += 1) {
      const screw = w.screws[i];
      const cable = w.cables[i];
      screwKin.stepScrew(screw, rotCtrl, dt, screw.id === w.activeScrewId);
      cableTension.stepCable(cable, screw, w, dt, (snappedCable, snappedScrew) => {
        s.snapsCount += 1;
        w.spoolsRemaining = Math.max(0, w.spoolsRemaining - 1);
        w.shake.mag = Math.max(w.shake.mag, 9);
        if (w.spoolsRemaining <= 0) {
          resolveFail('CABLES_DEPLETED');
        } else {
          harpoon.beginSpliceRecovery(w, snappedCable, snappedScrew);
        }
      });
      if (w.isTransitioning) return;
    }

    parcelPhys.stepParcels(w, dt, {
      onCisternArrival: (cistern, parcel) => {
        const res = cisternSys.receiveParcel(cistern, parcel, w);
        if (res.outcome === 'delivered') {
          s.parcelsDelivered += 1;
          setStreak(s.streak + 1);
          addScore(scoring.calcParcelScore(s.streak, res.bonus), res.bonus ? 'parcel-bonus' : 'parcel');
          if (w.tutorial) w.tutorial.deliveredCount += 1;
          if (cisternSys.areAllCisternsFull(w)) {
            fsm.setSubState(fsm.SUBSTATES.WAVE_CLEAR_DELAY, 'all-cisterns-full');
            w.waveClearTimer = 0.85;
          }
        } else if (res.outcome === 'contaminated') {
          s.contaminations += 1;
          setStreak(0);
          addScore(-C.SCORING.CONTAMINATION_PENALTY, 'contamination');
          events.emit(events.EVENTS.TOAST_REQUESTED, { text: 'Brine contamination! Reverse to purge debris.', tone: 'crit', durationMs: 2200 });
        }
      },
      onBrinePurged: () => {
        s.brinePurged += 1;
        addScore(C.SCORING.BRINE_PURGE_BONUS, 'brine-purge');
        events.emit(events.EVENTS.TOAST_REQUESTED, { text: `Brine purged! +${C.SCORING.BRINE_PURGE_BONUS}`, tone: 'ok', durationMs: 1400 });
      }
    });

    if (HA.has('tutorial-controller')) {
      HA.require('tutorial-controller').stepTutorial(w);
    }
    if (s.remainingSec <= 0 && fsm.getSubState() !== fsm.SUBSTATES.WAVE_CLEAR_DELAY) {
      resolveFail('TIMEOUT');
    }
  }

  HA.register('campaign-controller', {
    buildWorldFromConfig,
    loadLevel,
    startLevel,
    retryLevel,
    nextLevel,
    resolveWin,
    resolveFail,
    stepGameplay
  });
})(window.HA);
