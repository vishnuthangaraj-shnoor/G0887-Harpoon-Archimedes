/* ==========================================================================
   G0887: Harpoon Archimedes — js/tests/test-levels.js
   Validates all 5 levels pass schema, BFS reachability & feasibility checks.
   ========================================================================== */
'use strict';

(function (HA) {
  const runner = HA.require('test-runner');
  const registry = HA.require('level-registry');
  const schema = HA.require('level-schema');
  const C = HA.require('constants');

  runner.registerSuite('Campaign-Levels', (s) => {
    const levels = registry.getAll();

    s.test('Exactly 5 sequential levels registered (1..5)', ({ assertEqual }) => {
      assertEqual(levels.length, 5);
      levels.forEach((lv, i) => assertEqual(lv.id, i + 1));
    });

    levels.forEach((cfg) => {
      s.test(`Level ${cfg.id} (${cfg.title}) passes schema, BFS & >=2x feasibility`, ({ assert }) => {
        const res = schema.validateLevel(cfg);
        assert(res.valid, res.errors.join('; '));
        assert(cfg.timeLimit >= res.minCompletionSec * 2.0, 'Timer feasibility margin < 2x');
      });
    });

    s.test('Only Level 5 sets isCampaignFinale=true', ({ assertEqual }) => {
      levels.forEach((lv) => assertEqual(Boolean(lv.isCampaignFinale), lv.id === 5));
    });

    s.test('All spotlights respect valid spread & positive reach', ({ assert }) => {
      levels.forEach((lv) => {
        lv.spotlights.forEach((sp) => {
          assert(sp.reach > 0 && sp.spreadDeg >= 16 && sp.spreadDeg <= 180);
        });
      });
    });

    s.test('All darkness values respect <= 0.78 readability cap', ({ assert }) => {
      levels.forEach((lv) => assert(lv.darknessAlpha <= C.LIGHT.MAX_DARKNESS_ALPHA));
    });

    s.test('Schema rejects bogus outletTargetId', ({ assertEqual }) => {
      const l1 = registry.getLevel(1);
      const bad = Object.assign({}, l1, {
        screws: [Object.assign({}, l1.screws[0], { outletTargetId: 'nonexistent-cistern' })]
      });
      assertEqual(schema.validateLevel(bad).valid, false);
    });

    s.test('Codex contains all 5 educational physics principles', ({ assertEqual }) => {
      assertEqual(registry.getCodexEntries().length, 5);
    });
  });
})(window.HA);
