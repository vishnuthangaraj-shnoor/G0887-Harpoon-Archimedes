/* ==========================================================================
   G0887: Harpoon Archimedes — js/gameplay/hazard-scheduler.js
   Deterministic wind-gust telegraphs, squalls & Level 5 shutter rotation.
   ========================================================================== */
'use strict';

(function (HA) {
  const math = HA.require('math');
  const logger = HA.require('logger');
  const events = HA.require('events');

  const TELEGRAPH_SEC = 3.0;

  function stepGusts(world, dt) {
    const g = world.gust;
    if (!g || !g.enabled) return;

    if (g.isActive) {
      g.activeRemaining -= dt;
      // Smooth 0.4 s ramp-in & ramp-out envelope.
      const elapsed = g.duration - g.activeRemaining;
      const rampIn = math.clamp(elapsed / 0.4, 0, 1);
      const rampOut = math.clamp(g.activeRemaining / 0.4, 0, 1);
      g.intensity = Math.min(rampIn, rampOut);

      if (g.activeRemaining <= 0) {
        g.isActive = false;
        g.intensity = 0;
        g.nextAt = g.interval;
        logger.debug('HAZARD', 'Wind gust ended.');
        events.emit(events.EVENTS.GUST_ENDED, {});
      }
      return;
    }

    if (g.isTelegraph) {
      g.telegraphRemaining -= dt;
      if (g.telegraphRemaining <= 0) {
        g.isTelegraph = false;
        g.isActive = true;
        g.activeRemaining = g.duration;
        g.intensity = 0.05;
        logger.info('HAZARD', `Wind gust started (strength=${g.strength}, dur=${g.duration}s).`);
        events.emit(events.EVENTS.GUST_STARTED, { strength: g.strength, duration: g.duration });
      }
      return;
    }

    g.nextAt -= dt;
    if (g.nextAt <= TELEGRAPH_SEC) {
      g.isTelegraph = true;
      g.telegraphRemaining = Math.max(0.5, g.nextAt);
      logger.info('HAZARD', `Wind gust telegraph (${g.telegraphRemaining.toFixed(1)}s warning).`);
      events.emit(events.EVENTS.GUST_TELEGRAPH, { warnSec: g.telegraphRemaining });
      events.emit(events.EVENTS.TOAST_REQUESTED, {
        text: 'Wind gust incoming — ease off the crank!',
        tone: 'warn',
        durationMs: 2600
      });
    }
  }

  function stepShutters(world, dt) {
    const sc = world.shutterCycle;
    if (!sc || !sc.enabled || world.cisterns.length < 2) return;

    sc.timer += dt;
    if (sc.timer < sc.interval) return;
    sc.timer -= sc.interval;

    // Cycle bonus open window across unfinished cisterns; open all if <=1 left.
    const unfinished = world.cisterns
      .map((c, idx) => ({ c, idx }))
      .filter((entry) => entry.c.filled < entry.c.quota);

    if (unfinished.length <= 1) {
      world.cisterns.forEach((c) => {
        c.shutterOpen = true;
        c.bonusActive = c.filled < c.quota;
      });
      return;
    }

    sc.activeIndex = (sc.activeIndex + 1) % unfinished.length;
    const bonusCistern = unfinished[sc.activeIndex].c;

    world.cisterns.forEach((c) => {
      c.shutterOpen = true; // Players can always deliver; bonus window highlights 2x!
      c.bonusActive = (c.id === bonusCistern.id);
    });

    logger.info('HAZARD', `Crown bonus shutter shifted to "${bonusCistern.label}".`);
    events.emit(events.EVENTS.SHUTTER_CHANGED, {
      cisternId: bonusCistern.id,
      label: bonusCistern.label
    });
    events.emit(events.EVENTS.TOAST_REQUESTED, {
      text: `2× Bonus window: ${bonusCistern.label}`,
      tone: 'info',
      durationMs: 2200
    });
  }

  function stepHazards(world, dt) {
    stepGusts(world, dt);
    stepShutters(world, dt);
  }

  HA.register('hazard-scheduler', {
    TELEGRAPH_SEC,
    stepHazards
  });
})(window.HA);
