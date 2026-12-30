/* ==========================================================================
   G0887: Harpoon Archimedes — js/render/render-winch.js
   Central harpoon turret, catenary tension cables, dart beam & splice ring.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');

  function getCableColor(tension) {
    if (tension >= C.CABLE.CRIT_THRESHOLD) return C.COLORS.CABLE_CRIT;
    if (tension >= C.CABLE.WARN_THRESHOLD) return C.COLORS.CABLE_WARN;
    return C.COLORS.CABLE_SAFE;
  }

  function renderTurret(ctx, turret) {
    ctx.save();
    ctx.translate(turret.x, turret.y);

    // Pedestal base
    ctx.fillStyle = '#1B2D47';
    ctx.strokeStyle = C.COLORS.BRASS_PRIMARY;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, Math.PI, 0);
    ctx.lineTo(28, 22);
    ctx.lineTo(-28, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brass drum spool
    ctx.fillStyle = C.COLORS.BRASS_PRIMARY;
    ctx.beginPath();
    ctx.arc(0, -6, 11, 0, math.TAU);
    ctx.fill();
    ctx.fillStyle = C.COLORS.BRASS_LIGHT;
    ctx.beginPath();
    ctx.arc(0, -6, 4.5, 0, math.TAU);
    ctx.fill();

    ctx.restore();
  }

  function renderCable(ctx, cable, screw, time) {
    const x1 = cable.turretX;
    const y1 = cable.turretY - 6;
    const x2 = cable.anchorX;
    const y2 = cable.anchorY;

    // Anchor socket ring on barrel
    ctx.save();
    ctx.fillStyle = '#102038';
    ctx.strokeStyle = screw.active ? C.COLORS.BRASS_LIGHT : C.COLORS.BRASS_PRIMARY;
    ctx.lineWidth = screw.active ? 2.8 : 2;
    ctx.beginPath();
    ctx.arc(x2, y2, screw.active ? 9.5 : 7.5, 0, math.TAU);
    ctx.fill();
    ctx.stroke();

    if (cable.state === 'SNAPPED' || cable.state === 'SPLICING') {
      // Recoiled frayed stub at turret
      ctx.strokeStyle = C.COLORS.CABLE_CRIT;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(x1 + (x2 - x1) * 0.25, y1 + 26, x1 + (x2 - x1) * 0.35, y1 - 8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    const col = getCableColor(cable.tension);
    const midX = (x1 + x2) * 0.5;
    const vib = cable.vibrateAmp > 0 ? Math.sin(time * 58) * cable.vibrateAmp : 0;
    const midY = (y1 + y2) * 0.5 + cable.sag + vib;

    // Glow halo under critical stress
    if (cable.tension >= C.CABLE.WARN_THRESHOLD) {
      ctx.strokeStyle = cable.tension >= C.CABLE.CRIT_THRESHOLD
        ? 'rgba(239, 68, 68, 0.36)'
        : 'rgba(245, 158, 11, 0.24)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(midX, midY, x2, y2);
      ctx.stroke();
    }

    // Main cable strand
    ctx.strokeStyle = col;
    ctx.lineWidth = screw.active ? 3.2 : 2.1;
    ctx.globalAlpha = screw.active ? 0.96 : 0.58;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();

    ctx.restore();
  }

  function renderHarpoonBeam(ctx, turret) {
    if (!turret.beamTimer || turret.beamTimer <= 0) return;
    const alpha = Math.min(1, turret.beamTimer / 0.28);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 243, 196, ${(alpha * 0.9).toFixed(3)})`;
    ctx.lineWidth = 3 * alpha;
    ctx.beginPath();
    ctx.moveTo(turret.x, turret.y - 6);
    ctx.lineTo(turret.targetX, turret.targetY);
    ctx.stroke();

    ctx.strokeStyle = `rgba(244, 210, 133, ${(alpha * 0.7).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(turret.targetX, turret.targetY, 12 + (1 - alpha) * 20, 0, math.TAU);
    ctx.stroke();
    ctx.restore();
  }

  function renderSpliceRing(ctx, ring) {
    if (!ring) return;
    const R = 48;

    ctx.save();
    ctx.translate(ring.x, ring.y);

    // Dark high-contrast backing ring
    ctx.fillStyle = 'rgba(7, 13, 25, 0.8)';
    ctx.beginPath();
    ctx.arc(0, 0, R + 12, 0, math.TAU);
    ctx.fill();

    // Base track
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, math.TAU);
    ctx.stroke();

    // Green sweet-spot arc
    ctx.strokeStyle = ring.backupActive ? C.COLORS.CABLE_WARN : C.COLORS.STATE_OK;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, R, ring.sweetAngle - ring.sweetHalfRad, ring.sweetAngle + ring.sweetHalfRad);
    ctx.stroke();

    if (ring.backupActive) {
      // Backup progress countdown arc
      const pct = Math.max(0, ring.backupRemaining / C.CABLE.BACKUP_SPLICE_SEC);
      ctx.strokeStyle = C.COLORS.CABLE_WARN;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, R - 14, -Math.PI / 2, -Math.PI / 2 + pct * math.TAU);
      ctx.stroke();

      ctx.fillStyle = '#FDE68A';
      ctx.font = '700 12px "Cascadia Code", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SPLICING...', 0, 0);
    } else {
      // Moving indicator needle
      const nx = Math.cos(ring.cursorAngle) * R;
      const ny = Math.sin(ring.cursorAngle) * R;
      ctx.fillStyle = '#FFF7DF';
      ctx.shadowColor = '#FFFFFF';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(nx, ny, 7.5, 0, math.TAU);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = C.COLORS.TEXT_MAIN;
      ctx.font = '700 12px "Cascadia Code", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SPACE', 0, -4);
      ctx.fillStyle = '#6EE7B7';
      ctx.font = '600 10px "Trebuchet MS", sans-serif';
      ctx.fillText('SPLICE', 0, 12);
    }

    ctx.restore();
  }

  HA.register('render-winch', {
    renderTurret,
    renderCable,
    renderHarpoonBeam,
    renderSpliceRing
  });
})(window.HA);
