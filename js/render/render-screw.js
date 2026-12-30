/* ==========================================================================
   G0887: Harpoon Archimedes — js/render/render-screw.js
   Cutaway brass Archimedes screw barrel, animated helical vanes & crank wheel.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');

  function drawScrewSupportStrut(ctx, screw, dy) {
    const midX = (screw.intakeWorld.x + screw.outletWorld.x) * 0.5;
    const midY = (screw.intakeWorld.y + screw.outletWorld.y) * 0.5;
    const baseY = 605 + dy * 0.85;

    ctx.save();
    ctx.strokeStyle = '#3B4F6B';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(midX - 18, baseY);
    ctx.lineTo(midX, midY + 12);
    ctx.lineTo(midX + 18, baseY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(212, 162, 76, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(midX - 18, baseY);
    ctx.lineTo(midX, midY + 12);
    ctx.lineTo(midX + 18, baseY);
    ctx.stroke();
    ctx.restore();
  }

  function drawCrankWheel(ctx, screw, time) {
    const r = screw.crankR || C.SCREW.DEFAULT_CRANK_R;
    ctx.save();
    ctx.translate(screw.crankX, screw.crankY);

    // Subtle selection halo on active screw
    if (screw.active) {
      const pulse = 0.25 + 0.14 * Math.sin(time * 4.5);
      ctx.strokeStyle = screw.isTethered
        ? `rgba(244, 210, 133, ${pulse.toFixed(3)})`
        : 'rgba(239, 68, 68, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, 0, math.TAU);
      ctx.stroke();
    }

    // Wheel rim
    ctx.fillStyle = '#15243C';
    ctx.strokeStyle = screw.active ? C.COLORS.BRASS_LIGHT : C.COLORS.BRASS_PRIMARY;
    ctx.lineWidth = screw.active ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, math.TAU);
    ctx.fill();
    ctx.stroke();

    // Rotating spokes
    ctx.save();
    ctx.rotate(screw.phi);
    ctx.strokeStyle = C.COLORS.BRASS_PRIMARY;
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    // Crank handle knob
    ctx.fillStyle = C.COLORS.BRASS_LIGHT;
    ctx.strokeStyle = C.COLORS.BRASS_DARK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(r - 6, 0, 6.2, 0, math.TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Center hub + index label
    ctx.fillStyle = screw.active ? C.COLORS.BRASS_LIGHT : '#2B3B52';
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, math.TAU);
    ctx.fill();

    ctx.fillStyle = screw.active ? '#0F172A' : C.COLORS.TEXT_MAIN;
    ctx.font = '700 11px "Cascadia Code", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(screw.index + 1), 0, 0.5);

    ctx.restore();
  }

  function renderScrew(ctx, screw, dy, time) {
    drawScrewSupportStrut(ctx, screw, dy);

    const dx = screw.outletWorld.x - screw.intakeWorld.x;
    const dvy = screw.outletWorld.y - screw.intakeWorld.y;
    const angle = Math.atan2(dvy, dx);
    const L = screw.length;
    const R = screw.radius;

    ctx.save();
    ctx.translate(screw.intakeWorld.x, screw.intakeWorld.y);
    ctx.rotate(angle);

    // Outer ambient glow if active
    if (screw.active) {
      ctx.shadowColor = screw.isTethered ? 'rgba(244, 210, 133, 0.35)' : 'rgba(239, 68, 68, 0.45)';
      ctx.shadowBlur = 16;
    }

    // Dark cutaway barrel body
    const barrelGrad = ctx.createLinearGradient(0, -R, 0, R);
    barrelGrad.addColorStop(0, '#0D192E');
    barrelGrad.addColorStop(0.5, '#192E4C');
    barrelGrad.addColorStop(1, '#091322');
    ctx.fillStyle = barrelGrad;
    ctx.beginPath();
    ctx.roundRect(0, -R, L, R * 2, 8);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Animated internal helical screw shaft
    ctx.strokeStyle = 'rgba(212, 162, 76, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(L - 6, 0);
    ctx.stroke();

    // Animated helical vanes clipped inside barrel
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(2, -R + 2, L - 4, R * 2 - 4, 6);
    ctx.clip();

    const p = screw.pitch;
    const phaseOffset = ((screw.phi / math.TAU) * p) % p;
    const normOffset = phaseOffset < 0 ? phaseOffset + p : phaseOffset;

    for (let sx = -p + normOffset; sx < L + p; sx += p) {
      const vaneGrad = ctx.createLinearGradient(sx - 8, -R, sx + 14, R);
      vaneGrad.addColorStop(0, C.COLORS.BRASS_LIGHT);
      vaneGrad.addColorStop(0.5, C.COLORS.BRASS_PRIMARY);
      vaneGrad.addColorStop(1, C.COLORS.BRASS_DARK);

      ctx.strokeStyle = vaneGrad;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - 6, -R + 2);
      ctx.bezierCurveTo(sx + p * 0.16, -R * 0.2, sx + p * 0.26, R * 0.25, sx + p * 0.42, R - 2);
      ctx.stroke();

      // Subtle translucent back-vane for 3D depth
      ctx.strokeStyle = 'rgba(122, 85, 31, 0.42)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(sx + p * 0.42, -R + 2);
      ctx.quadraticCurveTo(sx + p * 0.22, 0, sx - 6, R - 2);
      ctx.stroke();
    }

    // Subtle flow chevron highlight when turning
    if (Math.abs(screw.omega) > 0.4) {
      const dir = screw.omega > 0 ? 1 : -1;
      const alpha = Math.min(0.45, Math.abs(screw.omega) / screw.maxOmega * 0.5);
      ctx.strokeStyle = dir > 0
        ? `rgba(125, 211, 252, ${alpha.toFixed(3)})`
        : `rgba(251, 191, 36, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2;
      const shift = ((time * 90 * dir) % 44 + 44) % 44;
      for (let cx = shift + 16; cx < L - 16; cx += 44) {
        ctx.beginPath();
        ctx.moveTo(cx - 5 * dir, -5);
        ctx.lineTo(cx + 4 * dir, 0);
        ctx.lineTo(cx - 5 * dir, 5);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Brass top & bottom cutaway rails
    ctx.strokeStyle = screw.active ? C.COLORS.BRASS_LIGHT : C.COLORS.BRASS_PRIMARY;
    ctx.lineWidth = screw.active ? 2.8 : 2.1;
    ctx.beginPath();
    ctx.roundRect(0, -R, L, R * 2, 8);
    ctx.stroke();

    // End flange collars
    ctx.fillStyle = C.COLORS.BRASS_PRIMARY;
    ctx.fillRect(-4, -R - 4, 10, R * 2 + 8);
    ctx.fillRect(L - 6, -R - 4, 10, R * 2 + 8);

    // Highlighted end rivets
    ctx.fillStyle = C.COLORS.BRASS_LIGHT;
    [1, L - 1].forEach((rx) => {
      ctx.beginPath(); ctx.arc(rx, -R, 2, 0, math.TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(rx, R, 2, 0, math.TAU); ctx.fill();
    });

    ctx.restore();

    // Draw crank wheel in world space so upright index number never flips!
    drawCrankWheel(ctx, screw, time);
  }

  HA.register('render-screw', {
    renderScrew
  });
})(window.HA);
