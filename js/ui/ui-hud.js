/* ==========================================================================
   G0887: Harpoon Archimedes — js/ui/ui-hud.js
   Minimal, clutter-free throttled HUD pills & toast queue during gameplay.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const dom = HA.require('dom-helpers');
  const math = HA.require('math');
  const stateMod = HA.require('state');
  const screwKin = HA.require('screw-kinematics');
  const scoring = HA.require('scoring');
  const events = HA.require('events');

  let refs = null;
  let lastHudSyncMs = 0;
  let toastStackEl = null;

  function buildHud(actions) {
    const state = stateMod.getState();
    const w = state.world;
    const cfg = w.levelConfig;
    const muted = state.persistent.settings.muted;

    const timerPill = dom.el('div', { class: 'hud-pill hud-pill--brass' }, [
      dom.el('span', { class: 'hud-label', text: cfg ? cfg.code : 'L1' }),
      dom.el('span', { class: 'hud-timer tnum', text: math.formatTimeMMSS(state.session.remainingSec) })
    ]);

    const scoreVal = dom.el('span', { class: 'hud-value tnum', text: '0' });
    const streakBadge = dom.el('span', { class: 'streak-badge tnum', hidden: true, text: '1.25×' });
    const scorePill = dom.el('div', { class: 'hud-pill' }, [
      dom.el('span', { class: 'hud-label', text: 'Score' }),
      scoreVal,
      streakBadge
    ]);

    // Cistern chips
    const cisternEls = {};
    const cisternStrip = dom.el('div', { class: 'cistern-strip' }, w.cisterns.map((c) => {
      const countEl = dom.el('span', { class: 'tnum', text: `${c.filled}/${c.quota}` });
      const fillEl = dom.el('div', { class: 'cistern-chip__fill' });
      const chip = dom.el('div', { class: 'cistern-chip' }, [
        dom.el('div', { class: 'cistern-chip__head' }, [
          dom.el('span', { text: c.label }),
          countEl
        ]),
        dom.el('div', { class: 'cistern-chip__track' }, fillEl)
      ]);
      cisternEls[c.id] = { chip, countEl, fillEl };
      return chip;
    }));

    const topControls = dom.el('div', { class: 'hud-cluster' }, [
      dom.el('button', {
        class: muted ? 'btn btn-icon is-active' : 'btn btn-icon',
        type: 'button',
        title: 'Mute (M)',
        'aria-label': 'Toggle mute',
        on: { click: actions.onToggleMute }
      }, muted ? dom.ICONS.volumeOff() : dom.ICONS.volumeOn()),
      dom.el('button', {
        class: 'btn btn-icon',
        type: 'button',
        title: 'Retry (R)',
        'aria-label': 'Retry level',
        on: { click: actions.onRetry }
      }, dom.ICONS.retry()),
      dom.el('button', {
        class: 'btn btn-icon',
        type: 'button',
        title: 'Pause (P / Esc)',
        'aria-label': 'Pause game',
        on: { click: actions.onPause }
      }, dom.ICONS.pause())
    ]);

    // Bottom controls: Screw tabs, tension bar, spools, flare, diverter, optional compact telemetry
    const screwTabs = w.screws.length > 1
      ? dom.el('div', { class: 'screw-tabs' }, w.screws.map((s, idx) => dom.el('button', {
          class: 'screw-tab',
          type: 'button',
          dataset: { screwId: s.id },
          title: `Select ${s.label} (${idx + 1})`,
          text: String(idx + 1),
          on: { click: () => actions.onSelectScrew(s.id) }
        })))
      : null;

    const tensionFill = dom.el('div', { class: 'tension-fill' });
    const tensionText = dom.el('span', { class: 'tension-state tnum', text: '0%' });
    const tensionPill = dom.el('div', { class: 'tension-pill' }, [
      dom.el('span', { class: 'hud-label', text: 'Tension' }),
      dom.el('div', { class: 'tension-track' }, tensionFill),
      tensionText
    ]);

    const spoolDots = [];
    const spoolWrap = dom.el('div', { class: 'hud-pill' }, [
      dom.el('span', { class: 'hud-label', text: 'Spools' }),
      dom.el('div', { class: 'spool-dots' }, Array.from({ length: w.maxSpools }, () => {
        const dot = dom.el('span', { class: 'spool-dot' });
        spoolDots.push(dot);
        return dot;
      }))
    ]);

    const flareLabel = dom.el('span', { class: 'tnum', text: '' });
    const flareBtn = w.flare.maxCharges > 0
      ? dom.el('button', {
          class: 'flare-btn',
          type: 'button',
          title: 'Trigger Flare Beacon (F)',
          on: { click: actions.onTriggerFlare }
        }, [dom.ICONS.flare(), flareLabel])
      : null;

    const diverterBtn = w.diverter
      ? dom.el('button', {
          class: 'diverter-btn',
          type: 'button',
          title: 'Toggle Diverter Valve (G)',
          text: 'Valve: Port',
          on: { click: actions.onToggleDiverter }
        })
      : null;

    const telemetryEl = dom.el('div', { class: 'telemetry-pill tnum', hidden: !state.persistent.settings.showPhysicsOverlay });
    const gustBanner = dom.el('div', { class: 'gust-banner', hidden: true });
    toastStackEl = dom.el('div', { class: 'toast-stack', 'aria-live': 'polite' });

    const root = dom.el('div', { class: 'hud-layer' }, [
      dom.el('div', { class: 'hud-bar' }, [
        dom.el('div', { class: 'hud-cluster' }, [timerPill, scorePill]),
        cisternStrip,
        topControls
      ]),
      gustBanner,
      toastStackEl,
      dom.el('div', { class: 'hud-bar' }, [
        dom.el('div', { class: 'hud-cluster' }, [screwTabs, tensionPill, spoolWrap]),
        dom.el('div', { class: 'hud-cluster' }, [diverterBtn, flareBtn, telemetryEl])
      ])
    ]);

    refs = {
      root, timerPill, timerEl: timerPill.querySelector('.hud-timer'),
      scoreVal, streakBadge, cisternEls, screwTabs,
      tensionPill, tensionFill, tensionText,
      spoolDots, flareBtn, flareLabel, diverterBtn, telemetryEl, gustBanner
    };
    syncHud(true);
    return root;
  }

  function syncHud(force = false) {
    if (!refs) return;
    const now = performance.now ? performance.now() : Date.now();
    if (!force && now - lastHudSyncMs < 75) return; // <= ~13 Hz crisp throttled DOM updates
    lastHudSyncMs = now;

    const state = stateMod.getState();
    const s = state.session;
    const w = state.world;
    if (!w || !w.levelConfig) return;

    // Timer
    refs.timerEl.textContent = math.formatTimeMMSS(s.remainingSec);
    refs.timerPill.classList.toggle('hud-pill--warn', s.remainingSec <= 30 && s.remainingSec > 15);
    refs.timerPill.classList.toggle('hud-pill--crit', s.remainingSec <= 15);

    // Score & streak
    refs.scoreVal.textContent = String(s.score);
    const mult = scoring.getStreakMultiplier(s.streak);
    refs.streakBadge.hidden = mult <= 1.0;
    if (mult > 1.0) refs.streakBadge.textContent = `${mult.toFixed(2).replace(/\.00$/, '')}×`;

    // Cisterns
    for (let i = 0; i < w.cisterns.length; i += 1) {
      const c = w.cisterns[i];
      const entry = refs.cisternEls[c.id];
      if (!entry) continue;
      entry.countEl.textContent = `${c.filled}/${c.quota}`;
      entry.fillEl.style.width = `${Math.min(100, (c.filled / Math.max(1, c.quota)) * 100).toFixed(1)}%`;
      entry.chip.classList.toggle('is-full', c.filled >= c.quota);
      entry.chip.classList.toggle('is-open', Boolean(c.bonusActive));
      entry.chip.classList.toggle('is-contaminated', c.contaminatedTimer > 0);
    }

    // Active screw tabs
    if (refs.screwTabs) {
      const btns = refs.screwTabs.querySelectorAll('.screw-tab');
      btns.forEach((btn, idx) => {
        const sc = w.screws[idx];
        const cb = w.cables[idx];
        btn.classList.toggle('is-active', sc && sc.id === w.activeScrewId);
        btn.classList.toggle('is-snapped', cb && (cb.state === 'SNAPPED' || cb.state === 'SPLICING'));
      });
    }

    // Tension meter
    const activeIdx = Math.max(0, w.screws.findIndex((sc) => sc.id === w.activeScrewId));
    const activeCable = w.cables[activeIdx];
    const tVal = activeCable ? Math.round(activeCable.tension) : 0;
    refs.tensionFill.style.width = `${Math.min(100, tVal)}%`;
    refs.tensionText.textContent = `${tVal}%`;
    refs.tensionPill.classList.toggle('is-warn', tVal >= C.CABLE.WARN_THRESHOLD && tVal < C.CABLE.CRIT_THRESHOLD);
    refs.tensionPill.classList.toggle('is-crit', tVal >= C.CABLE.CRIT_THRESHOLD);

    // Spare spools
    refs.spoolDots.forEach((dot, idx) => {
      dot.classList.toggle('is-spent', idx >= w.spoolsRemaining);
    });

    // Flare
    if (refs.flareBtn) {
      const active = w.flare.remaining > 0;
      const cd = Math.ceil(w.flare.cooldownRemaining);
      refs.flareBtn.classList.toggle('is-active', active);
      refs.flareBtn.disabled = active || w.flare.charges <= 0 || cd > 0;
      refs.flareLabel.textContent = active
        ? `LIT ${Math.ceil(w.flare.remaining)}s`
        : cd > 0
          ? `${cd}s · (${w.flare.charges})`
          : `Flare [F] · ${w.flare.charges}`;
    }

    // Diverter
    if (refs.diverterBtn && w.diverter) {
      const lbl = w.diverter.routeLabels[w.diverter.activeIndex] || 'Port';
      refs.diverterBtn.textContent = `Valve [G]: ${lbl}`;
    }

    // Subtle compact physics readout
    refs.telemetryEl.hidden = !state.persistent.settings.showPhysicsOverlay;
    if (!refs.telemetryEl.hidden) {
      const tel = screwKin.computeTelemetry(w.screws[activeIdx]);
      dom.clear(refs.telemetryEl);
      refs.telemetryEl.appendChild(dom.el('span', {}, ['θ ', dom.el('b', { text: `${tel.angleDeg}°` })]));
      refs.telemetryEl.appendChild(dom.el('span', {}, ['ω ', dom.el('b', { text: `${tel.omega.toFixed(1)}` })]));
      refs.telemetryEl.appendChild(dom.el('span', {}, ['Q ', dom.el('b', { text: `${tel.flowRateQ}` })]));
    }

    // Gust banner
    if (w.gust && w.gust.isActive) {
      refs.gustBanner.hidden = false;
      refs.gustBanner.className = 'gust-banner gust-banner--active';
      refs.gustBanner.textContent = 'WIND GUST — FEATHER CRANK';
    } else if (w.gust && w.gust.isTelegraph) {
      refs.gustBanner.hidden = false;
      refs.gustBanner.className = 'gust-banner gust-banner--telegraph';
      refs.gustBanner.textContent = `GUST IN ${Math.ceil(w.gust.telegraphRemaining)}s`;
    } else {
      refs.gustBanner.hidden = true;
    }
  }

  function showToast(text, tone = 'info', durationMs = 2000) {
    if (!toastStackEl) return;
    const node = dom.el('div', { class: `toast toast--${tone}`, text });
    toastStackEl.appendChild(node);
    while (toastStackEl.children.length > 3) {
      toastStackEl.removeChild(toastStackEl.firstChild);
    }
    window.setTimeout(() => {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, durationMs);
  }

  function destroyHud() {
    refs = null;
    toastStackEl = null;
  }

  events.on(events.EVENTS.TOAST_REQUESTED, (p) => {
    showToast(p.text, p.tone || 'info', p.durationMs || 2000);
  }, 'global');

  HA.register('ui-hud', {
    buildHud,
    syncHud,
    showToast,
    destroyHud
  });
})(window.HA);
