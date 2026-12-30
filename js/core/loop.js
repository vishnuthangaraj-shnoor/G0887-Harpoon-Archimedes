/* ==========================================================================
   G0887: Harpoon Archimedes — js/core/loop.js
   Deterministic 60 Hz fixed-timestep rAF loop, delta clamp & visibility guard.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const logger = HA.require('logger');
  const events = HA.require('events');

  function createLoop(callbacks) {
    const onFixedUpdate = callbacks && callbacks.onFixedUpdate ? callbacks.onFixedUpdate : () => {};
    const onRender = callbacks && callbacks.onRender ? callbacks.onRender : () => {};
    const onSecondTick = callbacks && callbacks.onSecondTick ? callbacks.onSecondTick : () => {};
    const onAutoPause = callbacks && callbacks.onAutoPause ? callbacks.onAutoPause : () => {};

    let rafId = 0;
    let running = false;
    let paused = false;
    let lastTimestamp = 0;
    let accumulator = 0;
    let secondAccum = 0;
    let tickCount = 0;
    let droppedFrames = 0;

    // Frame metrics smoothing
    let fpsSmooth = 60;
    let frameMsSmooth = 16.6;
    let lastVisibilityBound = false;

    function handleFrame(timestamp) {
      if (!running) return;

      if (lastTimestamp === 0) {
        lastTimestamp = timestamp;
      }

      const rawDt = Math.max(0, (timestamp - lastTimestamp) / 1000);
      lastTimestamp = timestamp;
      const frameMs = rawDt * 1000;
      const clampedDt = Math.min(rawDt, C.MAX_FRAME_DT);

      if (rawDt > 0.001 && rawDt < 1.0) {
        const instFps = 1 / rawDt;
        fpsSmooth = fpsSmooth * 0.9 + instFps * 0.1;
        frameMsSmooth = frameMsSmooth * 0.9 + frameMs * 0.1;
      }

      if (!paused) {
        accumulator += clampedDt;
        let steps = 0;
        while (accumulator >= C.FIXED_DT && steps < C.MAX_STEPS_PER_FRAME) {
          onFixedUpdate(C.FIXED_DT, tickCount);
          accumulator -= C.FIXED_DT;
          tickCount += 1;
          steps += 1;
          secondAccum += C.FIXED_DT;
          if (secondAccum >= 1.0) {
            secondAccum -= 1.0;
            onSecondTick();
          }
        }
        if (steps >= C.MAX_STEPS_PER_FRAME && accumulator >= C.FIXED_DT) {
          droppedFrames += 1;
          accumulator = 0;
        }
      }

      const alpha = paused ? 0 : accumulator / C.FIXED_DT;
      onRender(alpha, fpsSmooth, frameMsSmooth);

      if (frameMsSmooth > 32 && !paused) {
        logger.throttled('slow-frame', 4000, logger.LEVELS.WARN, 'RENDER',
          `Slow frame average detected: ${frameMsSmooth.toFixed(1)} ms (${fpsSmooth.toFixed(0)} fps).`);
      }

      rafId = window.requestAnimationFrame(handleFrame);
    }

    function onVisibilityChange() {
      const hidden = document.hidden;
      events.emit(events.EVENTS.VISIBILITY_CHANGED, { hidden, reason: 'visibilitychange' });
      if (hidden) {
        lastTimestamp = 0;
        accumulator = 0;
        onAutoPause('tab-hidden');
      }
    }

    function onWindowBlur() {
      events.emit(events.EVENTS.VISIBILITY_CHANGED, { hidden: true, reason: 'blur' });
      onAutoPause('window-blur');
    }

    function bindLifecycle() {
      if (lastVisibilityBound) return;
      lastVisibilityBound = true;
      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('blur', onWindowBlur);
    }

    function unbindLifecycle() {
      if (!lastVisibilityBound) return;
      lastVisibilityBound = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
    }

    function start() {
      if (running) return;
      running = true;
      lastTimestamp = 0;
      accumulator = 0;
      bindLifecycle();
      rafId = window.requestAnimationFrame(handleFrame);
      logger.debug('BOOT', 'Fixed 60 Hz game loop started.');
    }

    function stop() {
      if (!running) return;
      running = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      unbindLifecycle();
      logger.debug('BOOT', 'Fixed 60 Hz game loop stopped.');
    }

    function setPaused(val) {
      paused = Boolean(val);
      if (paused) {
        accumulator = 0;
      } else {
        lastTimestamp = 0;
      }
    }

    function stepOnce() {
      onFixedUpdate(C.FIXED_DT, tickCount);
      tickCount += 1;
      secondAccum += C.FIXED_DT;
      if (secondAccum >= 1.0) {
        secondAccum -= 1.0;
        onSecondTick();
      }
      return C.FIXED_DT;
    }

    function resetMetrics() {
      tickCount = 0;
      droppedFrames = 0;
      secondAccum = 0;
      accumulator = 0;
    }

    return {
      start,
      stop,
      setPaused,
      stepOnce,
      resetMetrics,
      isRunning: () => running,
      isPaused: () => paused,
      getMetrics: () => ({
        fps: Math.round(fpsSmooth),
        avgFrameMs: Number(frameMsSmooth.toFixed(1)),
        droppedFrames,
        tickCount
      })
    };
  }

  HA.register('loop', { createLoop });
})(window.HA);
