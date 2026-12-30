/* ==========================================================================
   G0887: Harpoon Archimedes — js/levels/level-registry.js
   Ordered campaign registry (Levels 1-5) with automatic startup validation.
   ========================================================================== */
'use strict';

(function (HA) {
  const logger = HA.require('logger');
  const schema = HA.require('level-schema');

  const levels = [
    HA.require('level-01'),
    HA.require('level-02'),
    HA.require('level-03'),
    HA.require('level-04'),
    HA.require('level-05')
  ];

  const byId = Object.create(null);
  let validCount = 0;

  levels.forEach((cfg) => {
    const res = schema.validateLevel(cfg);
    if (!res.valid) {
      logger.error('LEVEL', `Level ${cfg.id} failed schema validation:`, res.errors);
    } else {
      validCount += 1;
      logger.debug('LEVEL', `Level ${cfg.id} OK (timeLimit=${cfg.timeLimit}s, min=${res.minCompletionSec}s).`);
    }
    byId[cfg.id] = cfg;
  });

  logger.info('LEVEL', `Validated ${validCount}/${levels.length} campaign levels.`);

  const CODEX_ENTRIES = Object.freeze([
    Object.freeze({
      id: 1,
      title: 'Helix Pitch & Vertical Lift',
      formula: 'Δs = (p / 2π) · φ',
      summary: 'An Archimedes screw traps water inside helical chambers. Each full rotation advances every pocket forward by exactly one pitch (p), transforming rotational motion into continuous upward lift.'
    }),
    Object.freeze({
      id: 2,
      title: 'Flow Continuity & Optimal Angle',
      formula: 'Q = (ω / 2π) · A · p · η(θ)',
      summary: 'Volumetric flow rate (Q) scales with angular speed (ω), pocket cross-section (A), pitch (p), and inclination efficiency (η). Near 28°–38°, screws balance high pocket fill against vertical lift head.'
    }),
    Object.freeze({
      id: 3,
      title: 'Staged Head & Cable Tension',
      formula: 'T ∝ ω² · sin(θ) + F_gust',
      summary: 'Chaining shorter screws with a mid surge basin prevents extreme angles and single-cable overload. Dynamic tension spikes steeply at high RPM and during wind gusts, making steady pacing faster overall.'
    }),
    Object.freeze({
      id: 4,
      title: 'Reversible Helical Transport',
      formula: 'sgn(Δs) = sgn(ω)',
      summary: 'Because helical motion is kinematically symmetric, reversing rotation (−ω) immediately drives unwanted debris back down the intake chute without disrupting clean cistern reserves above.'
    }),
    Object.freeze({
      id: 5,
      title: 'Coupled Hydraulic Power',
      formula: 'P_total = Σ (ρ · g · Q_i · H_i) / η_i',
      summary: 'Real pumping networks balance flow rate (Q), elevation head (H), density (ρ), gravity (g), and efficiency (η) across multiple parallel stages — just like lifting 21 sky-whale parcels into the Crown.'
    })
  ]);

  HA.register('level-registry', {
    getAll: () => levels.slice(),
    getLevel: (id) => byId[id] || null,
    getCount: () => levels.length,
    getCodexEntries: () => CODEX_ENTRIES
  });
})(window.HA);
