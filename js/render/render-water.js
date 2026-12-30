/* ==========================================================================
   G0887: Harpoon Archimedes — js/render/render-water.js
   Cloud-wells, surge basin, diverter valve, clean/brine parcels & cisterns.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');

  function renderParcel(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);

    if (p.type === 'brine') {
      // Colorblind-safe jagged octagonal brine droplet with bold X crosshatch.
      ctx.rotate(p.spin * 0.4);
      const r = p.r;
      ctx.fillStyle = C.COLORS.BRINE_AMBER;
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * math.TAU;
        const rad = i % 2 === 0 ? r + 2 : r - 2.5;
        const vx = Math.cos(a) * rad;
        const vy = Math.sin(a) * rad;
        i === 0 ? ctx.moveTo(vx, vy) : ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4.5, -4.5); ctx.lineTo(4.5, 4.5);
      ctx.moveTo(4.5, -4.5); ctx.lineTo(-4.5, 4.5);
      ctx.stroke();
    } else {
      // Smooth glossy cyan water parcel with specular bubble glint.
      const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, p.r + 2);
      g.addColorStop(0, '#E0F2FE');
      g.addColorStop(0.35, C.COLORS.WATER_CYAN);
      g.addColorStop(1, C.COLORS.WATER_DEEP);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, math.TAU);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(-4.2, -4.2, 3.2, 0, math.TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function renderWell(ctx, well, time) {
    const hw = well.width * 0.5;
    ctx.save();
    ctx.translate(well.x, well.y);

    // Basin body
    ctx.fillStyle = '#0B1A30';
    ctx.strokeStyle = C.COLORS.BRASS_PRIMARY;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-hw, -16, well.width, 46, 12);
    ctx.fill();
    ctx.stroke();

    // Shimmering water surface inside well
    const wg = ctx.createLinearGradient(0, -8, 0, 26);
    wg.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
    wg.addColorStop(1, 'rgba(2, 132, 199, 0.85)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.roundRect(-hw + 4, -4, well.width - 8, 30, 8);
    ctx.fill();

    // Draw queued parcels peeking inside pool (so player spots brine early!)
    const maxShow = Math.min(well.queue.length, 6);
    for (let i = 0; i < maxShow; i += 1) {
      const p = well.queue[i];
      const spacing = Math.min(28, (well.width - 36) / Math.max(1, maxShow));
      const px = (i - (maxShow - 1) * 0.5) * spacing;
      const py = -12 + Math.sin(time * 2.5 + p.bobPhase) * 2.5;
      ctx.save();
      ctx.translate(-well.x + px, -well.y + py);
      renderParcel(ctx, { ...p, x: well.x, y: well.y, r: Math.min(10.5, p.r) });
      ctx.restore();
    }

    // Subtle label
    ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
    ctx.font = '700 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(well.label.toUpperCase(), 0, 42);
    ctx.restore();
  }

  function renderMidBasin(ctx, basin, time) {
    if (!basin) return;
    const hw = basin.width * 0.5;
    const ratio = math.clamp(basin.queue.length / Math.max(1, basin.cap), 0, 1);

    ctx.save();
    ctx.translate(basin.x, basin.y);

    ctx.fillStyle = '#0D1E36';
    ctx.strokeStyle = C.COLORS.BRASS_LIGHT;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-hw, -18, basin.width, 46, 10);
    ctx.fill();
    ctx.stroke();

    if (ratio > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.65)';
      const fillH = Math.max(8, 34 * ratio);
      ctx.beginPath();
      ctx.roundRect(-hw + 4, 24 - fillH, basin.width - 8, fillH, 6);
      ctx.fill();
    }

    ctx.fillStyle = C.COLORS.TEXT_MAIN;
    ctx.font = '700 11px "Cascadia Code", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${basin.queue.length}/${basin.cap}`, 0, 7 + Math.sin(time * 2) * 0.5);

    ctx.fillStyle = C.COLORS.BRASS_LIGHT;
    ctx.font = '700 9.5px "Trebuchet MS", sans-serif';
    ctx.fillText('SURGE BASIN', 0, 40);
    ctx.restore();
  }

  function renderDiverter(ctx, div) {
    if (!div) return;
    const isRight = div.activeIndex === 1;
    const angle = isRight ? -0.58 : -Math.PI + 0.58;

    ctx.save();
    ctx.translate(div.x, div.y);

    // Valve housing
    ctx.fillStyle = '#152742';
    ctx.strokeStyle = div.flashTimer > 0 ? '#7DD3FC' : C.COLORS.BRASS_LIGHT;
    ctx.lineWidth = div.flashTimer > 0 ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, math.TAU);
    ctx.fill();
    ctx.stroke();

    // Directional brass lever pointer
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle = C.COLORS.WATER_LIGHT;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(24, 0);
    ctx.stroke();
    ctx.fillStyle = C.COLORS.BRASS_LIGHT;
    ctx.beginPath();
    ctx.moveTo(29, 0);
    ctx.lineTo(20, -6);
    ctx.lineTo(20, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = C.COLORS.BRASS_LIGHT;
    ctx.font = '700 10px "Cascadia Code", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('[G] VALVE', 0, 44);
    ctx.restore();
  }

  function renderCistern(ctx, c) {
    const hw = c.width * 0.5;
    const hh = c.height * 0.5;
    const ratio = math.clamp(c.filled / Math.max(1, c.quota), 0, 1);
    const isFull = c.filled >= c.quota;

    ctx.save();
    ctx.translate(c.x, c.y);

    if (c.bonusActive) {
      ctx.shadowColor = 'rgba(244, 210, 133, 0.55)';
      ctx.shadowBlur = 18;
    } else if (isFull) {
      ctx.shadowColor = 'rgba(16, 185, 129, 0.5)';
      ctx.shadowBlur = 16;
    }

    // Glass tank body
    ctx.fillStyle = 'rgba(9, 20, 38, 0.86)';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, c.width, c.height, 14);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Clipped sloshing water fill
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-hw + 4, -hh + 4, c.width - 8, c.height - 8, 10);
    ctx.clip();

    if (ratio > 0) {
      const topY = hh - 4 - ratio * (c.height - 14);
      const wg = ctx.createLinearGradient(0, topY, 0, hh);
      if (isFull) {
        wg.addColorStop(0, '#34D399');
        wg.addColorStop(1, '#059669');
      } else {
        wg.addColorStop(0, '#7DD3FC');
        wg.addColorStop(1, '#0284C7');
      }
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(-hw, hh + 6);
      for (let x = -hw; x <= hw; x += 12) {
        const wave = Math.sin(c.sloshPhase + x * 0.08) * 3.5;
        ctx.lineTo(x, topY + wave);
      }
      ctx.lineTo(hw, hh + 6);
      ctx.closePath();
      ctx.fill();
    }

    // Glass vertical highlight stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(-hw + 10, -hh + 8, 10, c.height - 16);
    ctx.restore();

    // Brass rim frame & contamination flash
    ctx.strokeStyle = c.contaminatedTimer > 0
      ? C.COLORS.CABLE_CRIT
      : isFull
        ? C.COLORS.STATE_OK
        : c.bonusActive
          ? C.COLORS.BRASS_LIGHT
          : C.COLORS.BRASS_PRIMARY;
    ctx.lineWidth = (c.bonusActive || c.flashTimer > 0 || c.contaminatedTimer > 0) ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, c.width, c.height, 14);
    ctx.stroke();

    // Quota tick marks
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.25)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i < c.quota; i += 1) {
      const ty = hh - 4 - (i / c.quota) * (c.height - 14);
      ctx.beginPath();
      ctx.moveTo(hw - 10, ty);
      ctx.lineTo(hw - 4, ty);
      ctx.stroke();
    }

    // Clean counter readout
    ctx.fillStyle = C.COLORS.TEXT_MAIN;
    ctx.font = '800 18px "Cascadia Code", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${c.filled}/${c.quota}`, 0, 2);

    ctx.fillStyle = isFull ? '#6EE7B7' : C.COLORS.TEXT_SOFT;
    ctx.font = '700 10.5px "Trebuchet MS", sans-serif';
    ctx.fillText(c.label.toUpperCase(), 0, -hh - 12);

    // Level 5 bonus shutter crown badge
    if (c.bonusActive) {
      ctx.fillStyle = C.COLORS.BRASS_LIGHT;
      ctx.beginPath();
      ctx.roundRect(-20, -hh + 8, 40, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = '800 10px "Cascadia Code", monospace';
      ctx.fillText('2×', 0, -hh + 17.5);
    }

    ctx.restore();
  }

  HA.register('render-water', {
    renderParcel,
    renderWell,
    renderMidBasin,
    renderDiverter,
    renderCistern
  });
})(window.HA);
