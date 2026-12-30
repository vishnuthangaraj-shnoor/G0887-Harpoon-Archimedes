/* ==========================================================================
   G0887: Harpoon Archimedes — js/render/render-fx.js
   Pooled particles (<=260), floating score callouts & L5 victory celebration.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');
  const events = HA.require('events');
  const stateMod = HA.require('state');

  let wired = false;

  function spawnParticle(world, p) {
    if (!world || !world.particles) return;
    if (world.particles.length >= C.FX.MAX_PARTICLES) {
      world.particles.shift();
    }
    world.particles.push(p);
  }

  function spawnBurst(world, x, y, count, color, speedMin, speedMax, size, gravity, life) {
    for (let i = 0; i < count; i += 1) {
      const a = (i / Math.max(1, count)) * math.TAU + (Math.random() - 0.5) * 0.4;
      const spd = math.lerp(speedMin, speedMax, Math.random());
      spawnParticle(world, {
        kind: 'dot',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: size * (0.7 + Math.random() * 0.6),
        color,
        gravity,
        age: 0,
        life: life * (0.75 + Math.random() * 0.5)
      });
    }
  }

  function spawnFloatingText(world, x, y, text, color) {
    if (!world || !world.floatingTexts) return;
    if (world.floatingTexts.length >= C.FX.MAX_FLOATING_TEXTS) {
      world.floatingTexts.shift();
    }
    world.floatingTexts.push({ x, y, text, color, age: 0, life: 1.05 });
  }

  function wireEvents() {
    if (wired) return;
    wired = true;

    events.on(events.EVENTS.PARCEL_DELIVERED, (p) => {
      const w = stateMod.getState().world;
      spawnBurst(w, p.x, p.y, 12, '#7DD3FC', 55, 165, 3.8, 280, 0.55);
      spawnFloatingText(w, p.x, p.y - 12, p.bonus ? '2× DELIVERED!' : '+WATER', p.bonus ? '#FDE68A' : '#7DD3FC');
    }, 'global');

    events.on(events.EVENTS.CISTERN_FILLED, (p) => {
      const w = stateMod.getState().world;
      spawnBurst(w, p.x, p.y, 26, '#34D399', 90, 240, 4.6, 220, 0.85);
      spawnFloatingText(w, p.x, p.y - 24, `${p.label.toUpperCase()} FULL!`, '#6EE7B7');
    }, 'global');

    events.on(events.EVENTS.PARCEL_PURGED, (p) => {
      const w = stateMod.getState().world;
      spawnBurst(w, p.x, p.y, 14, '#FCD34D', 45, 145, 4.0, 120, 0.65);
      spawnFloatingText(w, p.x, p.y - 10, `PURGED +${C.SCORING.BRINE_PURGE_BONUS}`, '#FCD34D');
    }, 'global');

    events.on(events.EVENTS.PARCEL_CONTAMINATED, (p) => {
      const w = stateMod.getState().world;
      spawnBurst(w, p.x, p.y, 16, '#EF4444', 60, 180, 4.2, 260, 0.65);
      spawnFloatingText(w, p.x, p.y - 18, `-${C.SCORING.CONTAMINATION_PENALTY} BRINE!`, '#FCA5A5');
    }, 'global');

    events.on(events.EVENTS.CABLE_SNAPPED, (p) => {
      const w = stateMod.getState().world;
      spawnBurst(w, p.x, p.y, 22, '#F59E0B', 90, 280, 3.2, 340, 0.6);
      spawnFloatingText(w, p.x, p.y - 18, 'SNAP!', '#FCA5A5');
    }, 'global');

    events.on(events.EVENTS.CABLE_SPLICED, (p) => {
      const w = stateMod.getState().world;
      spawnBurst(w, p.x, p.y, p.crisp ? 20 : 10, p.crisp ? '#34D399' : '#FCD34D', 60, 185, 3.5, 180, 0.6);
      if (p.crisp) spawnFloatingText(w, p.x, p.y - 20, `CRISP +${C.SCORING.CRISP_SPLICE_BONUS}`, '#6EE7B7');
    }, 'global');
  }

  function stepFx(world, dt, reducedMotion) {
    if (!world) return;

    // Campaign Victory fountain & golden lanterns!
    if (world.victoryFxActive && !reducedMotion) {
      if (Math.random() < 0.45) {
        const col = ['#FDE68A', '#7DD3FC', '#34D399', '#F4D285'][Math.floor(Math.random() * 4)];
        spawnParticle(world, {
          kind: 'confetti',
          x: 180 + Math.random() * 920,
          y: 660,
          vx: (Math.random() - 0.5) * 140,
          vy: -260 - Math.random() * 190,
          size: 5 + Math.random() * 4,
          color: col,
          gravity: 120,
          age: 0,
          life: 3.4,
          spin: Math.random() * math.TAU
        });
      }
      if (Math.random() < 0.08) {
        spawnParticle(world, {
          kind: 'lantern',
          x: 120 + Math.random() * 1040,
          y: 730,
          vx: (Math.random() - 0.5) * 24,
          vy: -42 - Math.random() * 28,
          size: 7,
          color: '#FFF3C4',
          gravity: 0,
          age: 0,
          life: 9.0
        });
      }
    }

    for (let i = world.particles.length - 1; i >= 0; i -= 1) {
      const p = world.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        world.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'confetti') p.spin += dt * 5;
    }

    for (let i = world.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = world.floatingTexts[i];
      ft.age += dt;
      ft.y -= 36 * dt;
      if (ft.age >= ft.life) {
        world.floatingTexts.splice(i, 1);
      }
    }
  }

  function renderFx(ctx, world) {
    ctx.save();
    for (let i = 0; i < world.particles.length; i += 1) {
      const p = world.particles[i];
      const alpha = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = p.color;

      if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
        ctx.restore();
      } else if (p.kind === 'lantern') {
        ctx.shadowColor = '#FDE68A';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect(p.x - 4, p.y - 6, 8, 12, 3);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, math.TAU);
        ctx.fill();
      }
    }

    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = '800 13px "Cascadia Code", monospace';
    for (let i = 0; i < world.floatingTexts.length; i += 1) {
      const ft = world.floatingTexts[i];
      const alpha = Math.max(0, 1 - ft.age / ft.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(7, 13, 25, 0.78)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  HA.register('render-fx', {
    wireEvents,
    stepFx,
    renderFx,
    spawnBurst,
    spawnFloatingText
  });
})(window.HA);
