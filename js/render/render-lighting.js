/* ==========================================================================
   G0887: Harpoon Archimedes — js/render/render-lighting.js
   Offscreen darkness buffer with smooth destination-out spotlight cones.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');
  const spotlight = HA.require('spotlight-logic');

  function punchCone(ctx, ox, oy, dirRad, halfSpreadRad, reach) {
    const grad = ctx.createRadialGradient(ox, oy, 20, ox, oy, reach);
    grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    grad.addColorStop(0.75, 'rgba(0, 0, 0, 0.92)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, reach, dirRad - halfSpreadRad, dirRad + halfSpreadRad);
    ctx.closePath();
    ctx.fill();
  }

  function punchSoftHalo(ctx, x, y, radius, strength = 0.85) {
    const grad = ctx.createRadialGradient(x, y, 4, x, y, radius);
    grad.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, math.TAU);
    ctx.fill();
  }

  function renderWarmBeamTint(ctx, ox, oy, dirRad, halfSpreadRad, reach, alpha) {
    const grad = ctx.createRadialGradient(ox, oy, 10, ox, oy, reach);
    grad.addColorStop(0, `rgba(255, 243, 196, ${(alpha * 1.6).toFixed(3)})`);
    grad.addColorStop(0.65, `rgba(255, 243, 196, ${(alpha * 0.55).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 243, 196, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, reach, dirRad - halfSpreadRad, dirRad + halfSpreadRad);
    ctx.closePath();
    ctx.fill();
  }

  function renderLighting(ctx, world, isGameplayActive) {
    const W = C.LOGICAL_WIDTH;
    const H = C.LOGICAL_HEIGHT;
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    // Light ambient vista on Title Menu / Level Select / Victory!
    if (!isGameplayActive || world.victoryFxActive) {
      ctx.restore();
      return;
    }

    const darkness = spotlight.getEffectiveDarkness(world);
    if (darkness > 0.02) {
      ctx.fillStyle = `rgba(6, 12, 24, ${darkness.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);

      // Punch clean visibility holes using destination-out.
      ctx.globalCompositeOperation = 'destination-out';

      for (let i = 0; i < world.spotlights.length; i += 1) {
        const sp = world.spotlights[i];
        punchCone(ctx, sp.originX, sp.originY, sp.dirRad, sp.halfSpreadRad, sp.reach);
      }

      if (world.headlamp && world.headlamp.enabled) {
        const hl = world.headlamp;
        punchCone(ctx, hl.x, hl.y, hl.dirRad, hl.halfSpreadRad, hl.reach);
      }

      // Soft brass lantern pools so key interactive points remain readable silhouettes.
      world.cisterns.forEach((c) => punchSoftHalo(ctx, c.x, c.y, 108, 0.72));
      world.wells.forEach((w) => punchSoftHalo(ctx, w.x, w.y, 105, 0.65));
      if (world.midBasin) punchSoftHalo(ctx, world.midBasin.x, world.midBasin.y, 85, 0.75);
      if (world.diverter) punchSoftHalo(ctx, world.diverter.x, world.diverter.y, 75, 0.78);
      punchSoftHalo(ctx, world.turret.x, world.turret.y, 92, 0.72);

      const activeScrew = world.screws.find((s) => s.id === world.activeScrewId);
      if (activeScrew) {
        punchSoftHalo(ctx, activeScrew.crankX, activeScrew.crankY, 72, 0.85);
      }
      if (world.spliceRing) {
        punchSoftHalo(ctx, world.spliceRing.x, world.spliceRing.y, 120, 1.0);
      }
    }

    // Switch back to source-over for subtle warm lighthouse cone tint & fixtures.
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < world.spotlights.length; i += 1) {
      const sp = world.spotlights[i];
      renderWarmBeamTint(ctx, sp.originX, sp.originY, sp.dirRad, sp.halfSpreadRad, sp.reach, sp.tintAlpha);

      // Small glowing beacon fixture at cone origin
      ctx.fillStyle = C.COLORS.LIGHT_WARM;
      ctx.beginPath();
      ctx.arc(sp.originX, sp.originY, 6, 0, math.TAU);
      ctx.fill();
    }

    if (world.headlamp && world.headlamp.enabled) {
      const hl = world.headlamp;
      renderWarmBeamTint(ctx, hl.x, hl.y, hl.dirRad, hl.halfSpreadRad, hl.reach, 0.08);
    }

    // Brief warm wash during Flare Beacon or crisp blue wash during lightning.
    if (world.flare && world.flare.remaining > 0) {
      const fa = Math.min(1, world.flare.remaining / 0.8) * 0.12;
      ctx.fillStyle = `rgba(253, 224, 71, ${fa.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    } else if (world.lightning && world.lightning.flashRemaining > 0) {
      const la = Math.min(1, world.lightning.flashRemaining / world.lightning.duration) * 0.22;
      ctx.fillStyle = `rgba(224, 242, 254, ${la.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  HA.register('render-lighting', {
    renderLighting
  });
})(window.HA);
