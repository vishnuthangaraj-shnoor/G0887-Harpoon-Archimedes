/* ==========================================================================
   G0887: Harpoon Archimedes — js/levels/level-schema.js
   Runtime schema validator, BFS cistern reachability & timer feasibility math.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');

  function estimateMinCompletionSec(cfg) {
    const totalQuota = (cfg.cisterns || []).reduce((sum, c) => sum + (c.quota || 0), 0);
    const avgLen = cfg.screws && cfg.screws.length
      ? cfg.screws.reduce((sum, s) => sum + s.length, 0) / cfg.screws.length
      : 250;
    const avgPitch = cfg.screws && cfg.screws.length
      ? cfg.screws.reduce((sum, s) => sum + s.pitch, 0) / cfg.screws.length
      : 48;
    const maxRevPerSec = 1.9;
    const transitSec = (avgLen / avgPitch) / maxRevPerSec;
    const parallelLanes = Math.max(1, (cfg.cisterns || []).length);
    const perLane = Math.ceil(totalQuota / parallelLanes);
    // Ideal steady-state fill time assuming zero stalls/gusts.
    return Number((transitSec + Math.max(0, perLane - 1) * 2.15 + 2.0).toFixed(1));
  }

  function validateLevel(cfg) {
    const errors = [];
    const prefix = `level[${cfg && cfg.id !== undefined ? cfg.id : '?'}]`;

    if (!cfg || typeof cfg !== 'object') {
      return { valid: false, errors: [`${prefix}: config must be an object`], minCompletionSec: 0 };
    }

    if (!Number.isInteger(cfg.id) || cfg.id < 1 || cfg.id > C.LEVEL_COUNT) {
      errors.push(`${prefix}.id must be integer 1..${C.LEVEL_COUNT}`);
    }
    if (!cfg.title || typeof cfg.title !== 'string') errors.push(`${prefix}.title missing`);
    if (!cfg.subtitle || typeof cfg.subtitle !== 'string') errors.push(`${prefix}.subtitle missing`);
    if (!cfg.timeLimit || cfg.timeLimit <= 0) errors.push(`${prefix}.timeLimit must be > 0`);
    if (!cfg.physicsInsight || !cfg.physicsInsight.formula) errors.push(`${prefix}.physicsInsight missing`);
    if (!cfg.turret || typeof cfg.turret.x !== 'number') errors.push(`${prefix}.turret missing`);

    const nodeIds = new Set();
    const wells = cfg.wells || [];
    const cisterns = cfg.cisterns || [];
    const screws = cfg.screws || [];

    if (wells.length === 0) errors.push(`${prefix}.wells must be non-empty`);
    if (cisterns.length === 0) errors.push(`${prefix}.cisterns must be non-empty`);
    if (screws.length === 0) errors.push(`${prefix}.screws must be non-empty`);

    wells.forEach((w, i) => {
      nodeIds.add(w.id);
      const ratio = w.brineRatio || 0;
      if (ratio < 0 || ratio > 0.4) {
        errors.push(`${prefix}.wells[${i}].brineRatio (${ratio}) must be in [0, 0.4]`);
      }
    });
    if (cfg.midBasin) nodeIds.add(cfg.midBasin.id);
    if (cfg.diverter) nodeIds.add(cfg.diverter.id);
    cisterns.forEach((c, i) => {
      nodeIds.add(c.id);
      if (!c.quota || c.quota < 1) errors.push(`${prefix}.cisterns[${i}].quota must be >= 1`);
      if (c.y < 120 || c.y > 600) errors.push(`${prefix}.cisterns[${i}].y (${c.y}) outside safe HUD bounds`);
    });

    const screwIds = new Set();
    screws.forEach((s, i) => {
      screwIds.add(s.id);
      if (s.x < 100 || s.x > 1180 || s.y < 120 || s.y > 620) {
        errors.push(`${prefix}.screws[${i}] anchor (${s.x},${s.y}) outside [100..1180]x[120..620]`);
      }
      if (!s.pitch || s.pitch <= 0) errors.push(`${prefix}.screws[${i}].pitch must be > 0`);
      if (!s.length || s.length < 120) errors.push(`${prefix}.screws[${i}].length must be >= 120`);
      const acute = Math.min(Math.abs(s.angleDeg), 180 - Math.abs(s.angleDeg));
      if (acute < 12 || acute > 60) {
        errors.push(`${prefix}.screws[${i}].angleDeg (${s.angleDeg}) acute angle (${acute}) outside [12,60]`);
      }
      if (!nodeIds.has(s.intakeSourceId)) {
        errors.push(`${prefix}.screws[${i}].intakeSourceId "${s.intakeSourceId}" not found`);
      }
      if (!nodeIds.has(s.outletTargetId)) {
        errors.push(`${prefix}.screws[${i}].outletTargetId "${s.outletTargetId}" not found`);
      }
    });

    // Check screw intake separation (avoid overlapping cranks/hubs).
    for (let i = 0; i < screws.length; i += 1) {
      for (let j = i + 1; j < screws.length; j += 1) {
        const d = Math.hypot(screws[i].x - screws[j].x, screws[i].y - screws[j].y);
        if (d < 85) {
          errors.push(`${prefix}.screws[${i}] and [${j}] overlap (dist=${d.toFixed(1)} < 85)`);
        }
      }
    }

    // BFS reachability from wells -> screws -> midBasin/diverter -> cisterns.
    const adj = new Map();
    const addEdge = (a, b) => {
      if (!adj.has(a)) adj.set(a, []);
      adj.get(a).push(b);
    };
    screws.forEach((s) => {
      addEdge(s.intakeSourceId, s.id);
      addEdge(s.id, s.outletTargetId);
    });
    if (cfg.diverter) {
      cfg.diverter.routes.forEach((targetScrewId) => {
        if (!screwIds.has(targetScrewId)) {
          errors.push(`${prefix}.diverter route "${targetScrewId}" is not a valid screw id`);
        }
        addEdge(cfg.diverter.id, targetScrewId);
      });
    }

    const visited = new Set();
    const queue = wells.map((w) => w.id);
    while (queue.length > 0) {
      const cur = queue.shift();
      if (visited.has(cur)) continue;
      visited.add(cur);
      const next = adj.get(cur) || [];
      next.forEach((n) => {
        if (!visited.has(n)) queue.push(n);
      });
    }
    cisterns.forEach((c) => {
      if (!visited.has(c.id)) {
        errors.push(`${prefix}.cistern "${c.id}" is unreachable from any well`);
      }
    });

    // Spotlights check.
    (cfg.spotlights || []).forEach((sp, i) => {
      if (!sp.reach || sp.reach <= 0) errors.push(`${prefix}.spotlights[${i}].reach must be > 0`);
      const half = (sp.spreadDeg || 0) * 0.5;
      if (half < 8 || half > 90) errors.push(`${prefix}.spotlights[${i}].spreadDeg (${sp.spreadDeg}) invalid`);
    });

    if (cfg.darknessAlpha !== undefined && cfg.darknessAlpha > C.LIGHT.MAX_DARKNESS_ALPHA) {
      errors.push(`${prefix}.darknessAlpha exceeds hard cap ${C.LIGHT.MAX_DARKNESS_ALPHA}`);
    }

    const minCompletionSec = estimateMinCompletionSec(cfg);
    if (cfg.timeLimit < minCompletionSec * 2.0) {
      errors.push(`${prefix}.timeLimit (${cfg.timeLimit}s) < 2.0x minCompletionSec (${minCompletionSec}s)`);
    }

    return { valid: errors.length === 0, errors, minCompletionSec };
  }

  HA.register('level-schema', {
    estimateMinCompletionSec,
    validateLevel
  });
})(window.HA);
