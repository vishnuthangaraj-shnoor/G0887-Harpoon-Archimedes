/* ==========================================================================
   G0887: Harpoon Archimedes — js/render/render-sky.js
   Parallax twilight sky-sea, distant sky-whales, dock ribs & wind ribbons.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');

  // Deterministic star field & distant cloud silhouettes.
  const rng = math.createRng(8871);
  const STARS = Array.from({ length: 48 }, () => ({
    x: rng() * C.LOGICAL_WIDTH,
    y: rng() * 340,
    r: 0.8 + rng() * 1.4,
    phase: rng() * math.TAU,
    alpha: 0.25 + rng() * 0.5
  }));

  const CLOUDS = Array.from({ length: 12 }, (_, i) => ({
    x: (i / 12) * (C.LOGICAL_WIDTH + 340) - 170,
    y: 470 + (i % 4) * 58 + rng() * 18,
    rx: 120 + rng() * 110,
    ry: 32 + rng() * 24,
    speed: 6 + (i % 3) * 5,
    alpha: 0.08 + (i % 3) * 0.055
  }));

  const WHALES = [
    { x: 260, y: 215, scale: 0.72, speed: 9, phase: 0.2 },
    { x: 960, y: 295, scale: 0.48, speed: 6, phase: 2.1 }
  ];

  function drawWhaleSilhouette(ctx, x, y, scale, bob) {
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(20, 38, 66, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-95, 4);
    ctx.bezierCurveTo(-78, -32, -10, -40, 52, -18);
    ctx.bezierCurveTo(78, -9, 98, -24, 118, -30);
    ctx.bezierCurveTo(104, -6, 104, 10, 116, 26);
    ctx.bezierCurveTo(92, 16, 72, 12, 46, 22);
    ctx.bezierCurveTo(-10, 38, -74, 34, -95, 4);
    ctx.closePath();
    ctx.fill();

    // Subtle dorsal rim highlight
    ctx.strokeStyle = 'rgba(158, 192, 223, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-78, -10);
    ctx.bezierCurveTo(-30, -34, 24, -30, 58, -14);
    ctx.stroke();

    // Tiny flipper
    ctx.fillStyle = 'rgba(15, 29, 52, 0.5)';
    ctx.beginPath();
    ctx.moveTo(-22, 20);
    ctx.quadraticCurveTo(-40, 44, -62, 42);
    ctx.quadraticCurveTo(-44, 28, -34, 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function renderBackground(ctx, time, reducedMotion) {
    const W = C.LOGICAL_WIDTH;
    const H = C.LOGICAL_HEIGHT;

    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, C.COLORS.SKY_DEEP);
    skyGrad.addColorStop(0.45, C.COLORS.SKY_ZENITH);
    skyGrad.addColorStop(0.78, C.COLORS.SKY_HORIZON);
    skyGrad.addColorStop(1, '#1A3454');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle soft moon / horizon glow
    const glow = ctx.createRadialGradient(W * 0.5, 130, 30, W * 0.5, 180, 560);
    glow.addColorStop(0, 'rgba(255, 243, 196, 0.11)');
    glow.addColorStop(0.55, 'rgba(158, 192, 223, 0.06)');
    glow.addColorStop(1, 'rgba(14, 27, 51, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Stars
    for (let i = 0; i < STARS.length; i += 1) {
      const st = STARS[i];
      const twinkle = reducedMotion ? 1 : 0.72 + 0.28 * Math.sin(time * 1.6 + st.phase);
      ctx.fillStyle = `rgba(241, 245, 249, ${(st.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, math.TAU);
      ctx.fill();
    }

    // Distant gliding sky-whales
    const animT = reducedMotion ? 0 : time;
    for (let i = 0; i < WHALES.length; i += 1) {
      const wh = WHALES[i];
      const wx = ((wh.x + animT * wh.speed) % (W + 320)) - 160;
      const bob = Math.sin(animT * 0.65 + wh.phase) * 8;
      drawWhaleSilhouette(ctx, wx, wh.y, wh.scale, bob);
    }

    // Soft lower cloud sea layers
    for (let i = 0; i < CLOUDS.length; i += 1) {
      const cl = CLOUDS[i];
      const cx = ((cl.x + animT * cl.speed) % (W + 380)) - 190;
      ctx.fillStyle = `rgba(158, 192, 223, ${cl.alpha})`;
      ctx.beginPath();
      ctx.ellipse(cx, cl.y, cl.rx, cl.ry, 0, 0, math.TAU);
      ctx.fill();
    }
  }

  function renderDockHull(ctx, world) {
    const dy = world.dockTransform ? world.dockTransform.dy : 0;
    const tilt = world.dockTransform ? world.dockTransform.tiltRad : 0;

    ctx.save();
    ctx.translate(640, 622 + dy * 0.85);
    ctx.rotate(tilt * 0.35);

    // Curved floating sky-whale dorsal dock hull
    const hullGrad = ctx.createLinearGradient(0, -40, 0, 120);
    hullGrad.addColorStop(0, '#32455F');
    hullGrad.addColorStop(0.55, C.COLORS.WHALE_HULL);
    hullGrad.addColorStop(1, C.COLORS.WHALE_HULL_DARK);

    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(-590, 48);
    ctx.quadraticCurveTo(-500, -18, -320, -24);
    ctx.lineTo(320, -24);
    ctx.quadraticCurveTo(500, -18, 590, 48);
    ctx.quadraticCurveTo(420, 118, 0, 116);
    ctx.quadraticCurveTo(-420, 118, -590, 48);
    ctx.closePath();
    ctx.fill();

    // Crisp brass deck trim line
    ctx.strokeStyle = 'rgba(212, 162, 76, 0.52)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-565, 36);
    ctx.quadraticCurveTo(-480, -18, -318, -22);
    ctx.lineTo(318, -22);
    ctx.quadraticCurveTo(480, -18, 565, 36);
    ctx.stroke();

    // Subtle vertical deck ribs & rivets
    ctx.strokeStyle = 'rgba(15, 29, 52, 0.55)';
    ctx.lineWidth = 3;
    for (let x = -420; x <= 420; x += 140) {
      ctx.beginPath();
      ctx.moveTo(x, -20);
      ctx.lineTo(x * 1.06, 98);
      ctx.stroke();

      ctx.fillStyle = 'rgba(244, 210, 133, 0.42)';
      ctx.beginPath();
      ctx.arc(x, -10, 2.8, 0, math.TAU);
      ctx.fill();
    }

    ctx.restore();
  }

  function renderWindRibbons(ctx, world) {
    const g = world.gust;
    if (!g || (!g.isTelegraph && !g.isActive)) return;

    const strength = g.isActive ? Math.max(0.35, g.intensity) : 0.25;
    const count = g.isActive ? 14 : 6;
    const speed = g.isActive ? 760 : 280;

    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i += 1) {
      const y = 110 + ((i * 47) % 480);
      const len = g.isActive ? 110 + (i % 3) * 55 : 65;
      const x = ((world.time * speed + i * 213) % (C.LOGICAL_WIDTH + 260)) - 130;
      ctx.strokeStyle = g.isActive
        ? `rgba(224, 242, 254, ${(0.18 + strength * 0.24).toFixed(3)})`
        : `rgba(253, 230, 138, 0.16)`;
      ctx.lineWidth = g.isActive ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y - 6, x + len, y + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  HA.register('render-sky', {
    renderBackground,
    renderDockHull,
    renderWindRibbons
  });
})(window.HA);
