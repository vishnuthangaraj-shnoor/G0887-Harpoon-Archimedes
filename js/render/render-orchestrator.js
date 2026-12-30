/* ==========================================================================
   G0887: Harpoon Archimedes — js/render/render-orchestrator.js
   Master draw order, menu ambient diorama & frame-time metric tracking.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const canvasMgr = HA.require('canvas-manager');
  const renderSky = HA.require('render-sky');
  const renderScrew = HA.require('render-screw');
  const renderWinch = HA.require('render-winch');
  const renderWater = HA.require('render-water');
  const renderLighting = HA.require('render-lighting');
  const renderFx = HA.require('render-fx');
  const fsm = HA.require('fsm');
  const stateMod = HA.require('state');

  let avgDrawMs = 0;
  let ambientTime = 0;

  // Atmospheric animated Archimedes screw silhouette for Title / Level Select screens.
  function renderMenuDiorama(ctx, t) {
    ctx.save();
    const bob = Math.sin(t * 0.9) * 5;
    const dockWorld = { dockTransform: { dy: bob, tiltRad: Math.sin(t * 0.5) * 0.015 } };
    renderSky.renderDockHull(ctx, dockWorld);

    const demoScrew = {
      id: 'demo', index: 0, active: false, isTethered: true,
      intakeWorld: { x: 470, y: 502 + bob },
      outletWorld: { x: 755, y: 342 + bob },
      crankX: 436, crankY: 526 + bob, crankR: 26,
      length: 326, pitch: 52, radius: 22, phi: t * 2.1, omega: 2.1, maxOmega: 12.5
    };
    renderScrew.renderScrew(ctx, demoScrew, bob, t);

    // Subtle rising water droplets riding the demo helix
    for (let i = 0; i < 4; i += 1) {
      const f = ((t * 0.22 + i * 0.25) % 1);
      const px = 470 + (755 - 470) * f;
      const py = (502 + bob) + (342 - 502) * f - Math.sin(t * 2.1 + i * 1.5) * 3;
      renderWater.renderParcel(ctx, { type: 'clean', x: px, y: py, r: 9.5, spin: t });
    }
    ctx.restore();
  }

  function renderFrame(alpha, fps, frameMs) {
    const t0 = performance.now ? performance.now() : Date.now();
    const state = stateMod.getState();
    const world = state.world;
    const screen = fsm.getScreen();
    const reducedMotion = Boolean(state.persistent.settings.reducedMotion);

    ambientTime += C.FIXED_DT;
    const drawTime = world && world.levelId ? world.time : ambientTime;

    const bgCtx = canvasMgr.getContext('bg');
    const worldCtx = canvasMgr.getContext('world');
    const lightCtx = canvasMgr.getContext('light');
    if (!bgCtx || !worldCtx || !lightCtx) return;

    // Step pooled FX smoothly even during pause/victory backdrop.
    if (screen === fsm.SCREENS.PLAYING || screen === fsm.SCREENS.CAMPAIGN_VICTORY) {
      renderFx.stepFx(world, C.FIXED_DT, reducedMotion);
    }

    // 1. Background sky layer
    canvasMgr.clearLayer('bg');
    renderSky.renderBackground(bgCtx, ambientTime, reducedMotion);

    // 2. Dynamic world layer
    canvasMgr.clearLayer('world');
    const inStage =
      screen === fsm.SCREENS.LEVEL_INTRO ||
      screen === fsm.SCREENS.PLAYING ||
      screen === fsm.SCREENS.PAUSED ||
      screen === fsm.SCREENS.LEVEL_CLEAR ||
      screen === fsm.SCREENS.LEVEL_FAIL ||
      screen === fsm.SCREENS.CAMPAIGN_VICTORY;

    if (!inStage || !world || !world.levelConfig) {
      renderMenuDiorama(worldCtx, ambientTime);
      canvasMgr.clearLayer('light');
    } else {
      worldCtx.save();
      if (!reducedMotion && world.shake && world.shake.mag > 0.1) {
        worldCtx.translate(world.shake.x, world.shake.y);
      }

      renderSky.renderDockHull(worldCtx, world);
      renderSky.renderWindRibbons(worldCtx, world);

      // Wells, mid-basin, diverter & cisterns
      for (let i = 0; i < world.wells.length; i += 1) {
        renderWater.renderWell(worldCtx, world.wells[i], drawTime);
      }
      if (world.midBasin) renderWater.renderMidBasin(worldCtx, world.midBasin, drawTime);
      if (world.diverter) renderWater.renderDiverter(worldCtx, world.diverter);
      for (let i = 0; i < world.cisterns.length; i += 1) {
        renderWater.renderCistern(worldCtx, world.cisterns[i]);
      }

      // Screws (back barrel drawn before parcels for crisp cutaway feel)
      const dy = world.dockTransform ? world.dockTransform.dy : 0;
      for (let i = 0; i < world.screws.length; i += 1) {
        renderScrew.renderScrew(worldCtx, world.screws[i], dy, drawTime);
      }

      // Moving water & brine parcels
      for (let i = 0; i < world.parcels.length; i += 1) {
        renderWater.renderParcel(worldCtx, world.parcels[i]);
      }

      // Winch cables, turret & flying harpoon beam
      renderWinch.renderTurret(worldCtx, world.turret);
      for (let i = 0; i < world.cables.length; i += 1) {
        renderWinch.renderCable(worldCtx, world.cables[i], world.screws[i], drawTime);
      }
      renderWinch.renderHarpoonBeam(worldCtx, world.turret);

      // Particles & floating callouts
      renderFx.renderFx(worldCtx, world);
      worldCtx.restore();

      // 3. Darkness / spotlight cone compositing
      const applyDark = screen === fsm.SCREENS.PLAYING || screen === fsm.SCREENS.PAUSED;
      renderLighting.renderLighting(lightCtx, world, applyDark);

      // 4. Splice timing ring drawn ABOVE darkness mask so it is always ultra-clear!
      if (world.spliceRing && (screen === fsm.SCREENS.PLAYING || screen === fsm.SCREENS.PAUSED)) {
        renderWinch.renderSpliceRing(worldCtx, world.spliceRing);
      }
    }

    const t1 = performance.now ? performance.now() : Date.now();
    avgDrawMs = avgDrawMs * 0.9 + (t1 - t0) * 0.1;
  }

  HA.register('render-orchestrator', {
    init: () => renderFx.wireEvents(),
    renderFrame,
    getAvgDrawMs: () => Number(avgDrawMs.toFixed(2))
  });
})(window.HA);
