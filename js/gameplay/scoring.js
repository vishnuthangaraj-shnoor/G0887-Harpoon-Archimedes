/* ==========================================================================
   G0887: Harpoon Archimedes — js/gameplay/scoring.js
   Score multipliers, end-of-level bonuses, S/A/B/C grading & star ratings.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');

  function getStreakMultiplier(streak) {
    const tiers = C.SCORING.STREAK_TIERS;
    for (let i = 0; i < tiers.length; i += 1) {
      if (streak >= tiers[i].min) {
        return tiers[i].mult;
      }
    }
    return 1.0;
  }

  function calcParcelScore(streak, isShutterBonus) {
    const mult = getStreakMultiplier(streak);
    const base = C.SCORING.PARCEL_BASE * mult;
    return Math.round(isShutterBonus ? base * C.SCORING.SHUTTER_BONUS_MULT : base);
  }

  function calcLevelBonuses(session, world, levelId) {
    const timeRemaining = Math.max(0, Math.floor(session.remainingSec));
    const timeBonus = timeRemaining * C.SCORING.TIME_BONUS_PER_SEC;
    const zeroSnapBonus = (levelId >= 2 && session.snapsCount === 0) ? C.SCORING.ZERO_SNAP_BONUS : 0;
    const spoolBonus = Math.max(0, world.spoolsRemaining) * C.SCORING.SPARE_SPOOL_BONUS;
    const totalBonus = timeBonus + zeroSnapBonus + spoolBonus;
    return { timeBonus, zeroSnapBonus, spoolBonus, totalBonus };
  }

  function calcGrade(session) {
    const ratio = session.timeLimitSec > 0
      ? Math.max(0, session.remainingSec) / session.timeLimitSec
      : 0;

    if (session.snapsCount === 0 && ratio >= 0.35 && session.contaminations === 0) {
      return { grade: 'S', stars: 3 };
    }
    if (ratio >= 0.25 && session.snapsCount <= 1) {
      return { grade: 'A', stars: 3 };
    }
    if (ratio >= 0.10) {
      return { grade: 'B', stars: 2 };
    }
    return { grade: 'C', stars: 1 };
  }

  function getFailTip(reason, levelId) {
    if (reason === 'CABLES_DEPLETED') {
      return 'Ease off the crank when the cable turns amber (55%+) and especially during wind gusts.';
    }
    if (levelId >= 4) {
      return 'Keep the screw cruising smoothly near 1.5 rev/s and reverse-purge brine debris immediately.';
    }
    if (levelId === 3) {
      return 'Feed the mid surge basin steadily, then switch early (Tab) to keep the upper screw lifting.';
    }
    return 'Maintain a steady clockwise rhythm — holding full speed builds unnecessary tension spikes.';
  }

  HA.register('scoring', {
    getStreakMultiplier,
    calcParcelScore,
    calcLevelBonuses,
    calcGrade,
    getFailTip
  });
})(window.HA);
