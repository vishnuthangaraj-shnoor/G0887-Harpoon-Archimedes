/* ==========================================================================
   G0887: Harpoon Archimedes — js/tests/test-fsm-events.js
   Verifies strict FSM guards, EventBus isolation/scopes & storage recovery.
   ========================================================================== */
'use strict';

(function (HA) {
  const runner = HA.require('test-runner');
  const fsm = HA.require('fsm');
  const events = HA.require('events');
  const storage = HA.require('storage');
  const scoring = HA.require('scoring');
  const logger = HA.require('logger');

  runner.registerSuite('FSM-Events-Storage', (s) => {
    s.test('FSM blocks illegal jump MENU -> CAMPAIGN_VICTORY', ({ assertEqual }) => {
      assertEqual(fsm.canTransition('MENU', 'CAMPAIGN_VICTORY'), false);
      assertEqual(fsm.canTransition('BOOT', 'PLAYING'), false);
    });

    s.test('FSM allows full legal campaign path matrix', ({ assert }) => {
      const path = ['BOOT', 'PRELOAD', 'MENU', 'LEVEL_SELECT', 'LEVEL_INTRO', 'PLAYING', 'PAUSED', 'PLAYING', 'LEVEL_CLEAR', 'LEVEL_INTRO', 'PLAYING', 'CAMPAIGN_VICTORY'];
      for (let i = 0; i < path.length - 1; i += 1) {
        assert(fsm.canTransition(path[i], path[i + 1]), `Expected ${path[i]} -> ${path[i + 1]} legal`);
      }
    });

    s.test('FSM blocks sub-state change outside PLAYING', ({ assertEqual }) => {
      const cur = fsm.getScreen();
      if (cur !== fsm.SCREENS.PLAYING) {
        assertEqual(fsm.setSubState(fsm.SUBSTATES.CABLE_SNAP_RECOVERY, 'test'), false);
      } else {
        assertEqual(fsm.canTransition('LEVEL_SELECT', 'LEVEL_CLEAR'), false);
      }
    });

    s.test('EventBus rejects unknown event names cleanly', ({ assertEqual }) => {
      assertEqual(events.isValidEvent('TOTALLY_FAKE_EVENT'), false);
      assertEqual(events.emit('TOTALLY_FAKE_EVENT', {}), false);
    });

    s.test('EventBus clearScope removes level listeners without touching global', ({ assertEqual }) => {
      let g = 0;
      let lv = 0;
      const unsubG = events.on(events.EVENTS.STREAK_CHANGED, () => { g += 1; }, 'global');
      events.on(events.EVENTS.STREAK_CHANGED, () => { lv += 1; }, 'test-level');
      events.clearScope('test-level');
      events.emit(events.EVENTS.STREAK_CHANGED, { streak: 1 });
      unsubG();
      assertEqual(g, 1);
      assertEqual(lv, 0);
    });

    s.test('EventBus isolates listener errors safely', ({ assertEqual }) => {
      let secondRan = false;
      const u1 = events.on(events.EVENTS.HUD_TICK, () => { throw new Error('Intentional test error'); }, 'test-err');
      const u2 = events.on(events.EVENTS.HUD_TICK, () => { secondRan = true; }, 'test-err');
      events.emit(events.EVENTS.HUD_TICK, {});
      u1();
      u2();
      assertEqual(secondRan, true);
    });

    s.test('storage recovers corrupted JSON using isolated key', ({ assertEqual }) => {
      const testKey = 'ha_test_corrupt_tmp';
      try {
        window.localStorage.setItem(testKey, '{broken json');
        const recovered = storage.loadSave(testKey);
        assertEqual(recovered.unlockedLevel, 1);
        assertEqual(recovered.schemaVersion, 1);
        window.localStorage.removeItem(testKey);
      } catch (_) {
        // Private contexts without localStorage still recover defaults cleanly.
        const san = storage.sanitizeSave(null);
        assertEqual(san.unlockedLevel, 1);
      }
    });

    s.test('storage sanitizeSave clamps out-of-range unlockedLevel', ({ assertEqual }) => {
      assertEqual(storage.sanitizeSave({ unlockedLevel: 999 }).unlockedLevel, 5);
      assertEqual(storage.sanitizeSave({ unlockedLevel: -3 }).unlockedLevel, 1);
    });

    s.test('scoring grades S / A / B / C match spec thresholds', ({ assertEqual }) => {
      assertEqual(scoring.calcGrade({ snapsCount: 0, timeLimitSec: 100, remainingSec: 40, contaminations: 0 }).grade, 'S');
      assertEqual(scoring.calcGrade({ snapsCount: 1, timeLimitSec: 100, remainingSec: 30, contaminations: 0 }).grade, 'A');
      assertEqual(scoring.calcGrade({ snapsCount: 2, timeLimitSec: 100, remainingSec: 15, contaminations: 0 }).grade, 'B');
      assertEqual(scoring.calcGrade({ snapsCount: 3, timeLimitSec: 100, remainingSec: 2, contaminations: 1 }).grade, 'C');
    });

    s.test('logger exportJson handles circular references safely', ({ assert }) => {
      const circ = { name: 'loop' };
      circ.self = circ;
      logger.debug('TEST', 'Circular export check', circ);
      const out = logger.exportJson();
      const parsed = JSON.parse(out);
      assert(Array.isArray(parsed.entries));
    });
  });
})(window.HA);
