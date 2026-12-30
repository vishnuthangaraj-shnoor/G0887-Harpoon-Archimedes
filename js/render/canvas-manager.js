/* ==========================================================================
   G0887: Harpoon Archimedes — js/render/canvas-manager.js
   DPR-scaled multi-layer canvas setup, resize handling & inverse pointer map.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const logger = HA.require('logger');

  let canvases = null;
  let contexts = null;
  let currentDpr = 1;
  let bgDirty = true;
  let resizeTimer = 0;
  let boundOnResize = null;

  function setupCanvas(el, dpr) {
    const bw = Math.round(C.LOGICAL_WIDTH * dpr);
    const bh = Math.round(C.LOGICAL_HEIGHT * dpr);
    if (el.width !== bw || el.height !== bh) {
      el.width = bw;
      el.height = bh;
    }
    const ctx = el.getContext('2d');
    if (!ctx) {
      throw new Error(`[RENDER] Failed to acquire 2D context for #${el.id}.`);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function resize() {
    if (!canvases) return;
    currentDpr = Math.min(window.devicePixelRatio || 1, C.MAX_DPR);
    contexts.bg = setupCanvas(canvases.bg, currentDpr);
    contexts.world = setupCanvas(canvases.world, currentDpr);
    contexts.light = setupCanvas(canvases.light, currentDpr);
    bgDirty = true;
    logger.debug('RENDER', `Resized canvases (dpr=${currentDpr.toFixed(2)}, logical=${C.LOGICAL_WIDTH}x${C.LOGICAL_HEIGHT}).`);
  }

  function init() {
    const bg = document.getElementById('canvas-bg');
    const world = document.getElementById('canvas-world');
    const light = document.getElementById('canvas-light');

    if (!bg || !world || !light) {
      logger.error('RENDER', 'Missing one or more required canvas layers (#canvas-bg, #canvas-world, #canvas-light).');
      throw new Error('[RENDER] Required canvas layers not found in DOM.');
    }

    canvases = { bg, world, light };
    contexts = { bg: null, world: null, light: null };
    resize();

    boundOnResize = () => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = 0;
        resize();
      }, 90);
    };
    window.addEventListener('resize', boundOnResize);

    logger.info('RENDER', `Canvas ready (dpr=${currentDpr.toFixed(2)}, logical=${C.LOGICAL_WIDTH}x${C.LOGICAL_HEIGHT}).`);
    return api;
  }

  /**
   * Convert viewport client coordinates into exact 1280x720 logical coordinates.
   */
  function clientToLogical(clientX, clientY) {
    if (!canvases || !canvases.world) {
      return { x: 0, y: 0, inside: false };
    }
    const rect = canvases.world.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: 0, y: 0, inside: false };
    }
    const x = ((clientX - rect.left) / rect.width) * C.LOGICAL_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * C.LOGICAL_HEIGHT;
    const inside = x >= 0 && x <= C.LOGICAL_WIDTH && y >= 0 && y <= C.LOGICAL_HEIGHT;
    return { x, y, inside };
  }

  function clearLayer(name) {
    if (!contexts || !contexts[name]) return;
    const ctx = contexts[name];
    ctx.save();
    ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
    ctx.clearRect(0, 0, C.LOGICAL_WIDTH, C.LOGICAL_HEIGHT);
    ctx.restore();
  }

  function destroy() {
    if (resizeTimer) {
      window.clearTimeout(resizeTimer);
      resizeTimer = 0;
    }
    if (boundOnResize) {
      window.removeEventListener('resize', boundOnResize);
      boundOnResize = null;
    }
    canvases = null;
    contexts = null;
  }

  const api = {
    init,
    resize,
    destroy,
    clientToLogical,
    clearLayer,
    getContext: (name) => (contexts ? contexts[name] : null),
    getCanvas: (name) => (canvases ? canvases[name] : null),
    getDpr: () => currentDpr,
    isBgDirty: () => bgDirty,
    markBgDirty: () => { bgDirty = true; },
    clearBgDirty: () => { bgDirty = false; }
  };

  HA.register('canvas-manager', api);
})(window.HA);
