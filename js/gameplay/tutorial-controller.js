/* ==========================================================================
   G0887: Harpoon Archimedes — js/gameplay/tutorial-controller.js
   Non-blocking, action-gated interactive hints for Levels 1-4.
   ========================================================================== */
'use strict';

(function (HA) {
  const logger = HA.require('logger');
  const events = HA.require('events');

  function getActiveStep(world) {
    const tut = world && world.tutorial;
    if (!tut || !tut.active || tut.skipped || tut.completed) {
      return null;
    }
    return tut.steps[tut.stepIndex] || null;
  }

  function isStepSatisfied(step, world) {
    const screw = world.screws[0];
    switch (step.trigger) {
      case 'anchored':
        return Boolean(world.tutorial.anchoredDone);
      case 'rotated':
        return Boolean(screw && screw.revTotal >= (step.targetRev || 1.1));
      case 'parcel_halfway':
        return world.parcels.some((p) => p.state === 'IN_SCREW' && p.s >= (screw ? screw.length * 0.45 : 100)) ||
               world.tutorial.deliveredCount >= 1;
      case 'delivered_count':
        return world.tutorial.deliveredCount >= (step.target || 1);
      case 'screw_switched':
        return world.screws.length > 1 && world.activeScrewId !== world.screws[0].id;
      case 'flare_used':
        return world.flare.charges < world.flare.maxCharges;
      case 'diverter_toggled':
        return Boolean(world.diverter && world.diverter.activeIndex !== 0);
      case 'snapped_once':
        return Boolean(world.spliceRing !== null);
      default:
        return false;
    }
  }

  function stepTutorial(world) {
    const step = getActiveStep(world);
    if (!step) return;

    if (isStepSatisfied(step, world)) {
      const idx = world.tutorial.stepIndex;
      world.tutorial.stepIndex += 1;
      logger.info('TUTORIAL', `Completed hint step ${idx + 1}/${world.tutorial.steps.length} (${step.trigger}).`);
      events.emit(events.EVENTS.TUTORIAL_STEP_DONE, {
        levelId: world.levelId,
        stepIndex: idx,
        trigger: step.trigger,
        elapsedSec: Number(world.time.toFixed(1))
      });

      if (world.tutorial.stepIndex >= world.tutorial.steps.length) {
        world.tutorial.completed = true;
        world.tutorial.active = false;
      }
    }
  }

  function skipTutorial(world) {
    if (!world || !world.tutorial) return;
    world.tutorial.skipped = true;
    world.tutorial.active = false;
    logger.debug('TUTORIAL', `Skipped tutorial hints for Level ${world.levelId}.`);
  }

  HA.register('tutorial-controller', {
    getActiveStep,
    stepTutorial,
    skipTutorial
  });
})(window.HA);
