/* ==========================================================================
   G0887: Harpoon Archimedes — js/ui/ui-diagnostics.js
   Collapsible Diagnostics Drawer (` / F3): live metrics, logs & JSON export.
   ========================================================================== */
'use strict';

(function (HA) {
  const dom = HA.require('dom-helpers');
  const logger = HA.require('logger');
  const stateMod = HA.require('state');
  const fsm = HA.require('fsm');

  let rootEl = null;
  let logListEl = null;
  let chipsEl = null;
  let isOpen = false;
  let feedPaused = false;
  let levelFilter = 'ALL';
  let tagFilter = 'ALL';
  let refreshTimer = 0;
  let getLoopMetrics = () => ({ fps: 0, avgFrameMs: 0, tickCount: 0 });
  let onRunTests = () => {};
  let onDebugJump = () => {};

  function isDebugParam() {
    try {
      return new URLSearchParams(window.location.search).get('debug') === '1';
    } catch (_) {
      return false;
    }
  }

  function renderChips() {
    if (!chipsEl) return;
    const snap = stateMod.getSnapshot();
    const lm = getLoopMetrics();
    const audioState = HA.has('audio-engine') ? HA.require('audio-engine').getStateLabel() : 'idle';
    const items = [
      `Screen: ${snap.screen}`,
      `Sub: ${snap.subState}`,
      `L${snap.levelId}`,
      `FPS: ${lm.fps}`,
      `Tick: ${lm.tickCount}`,
      `Parcels: ${snap.parcels}`,
      `FX: ${snap.particles}`,
      `Audio: ${audioState}`,
      `Errors: ${logger.getErrorCount()}`
    ];
    dom.clear(chipsEl);
    items.forEach((txt) => chipsEl.appendChild(dom.el('span', { class: 'diag-chip', text: txt })));
  }

  function appendLogRow(entry) {
    if (!logListEl) return;
    if (levelFilter !== 'ALL' && entry.level !== levelFilter) return;
    if (tagFilter !== 'ALL' && entry.tag !== tagFilter) return;

    const row = dom.el('div', { class: `diag-entry diag-entry--${entry.level}` }, [
      dom.el('span', { text: entry.stamp }),
      dom.el('span', { text: entry.level }),
      dom.el('span', { text: entry.tag }),
      dom.el('span', { text: entry.msg })
    ]);
    logListEl.appendChild(row);
    while (logListEl.children.length > 220) {
      logListEl.removeChild(logListEl.firstChild);
    }
    logListEl.scrollTop = logListEl.scrollHeight;
  }

  function rebuildLogList() {
    if (!logListEl) return;
    dom.clear(logListEl);
    const entries = logger.getEntries({ level: levelFilter, tag: tagFilter });
    entries.slice(-160).forEach(appendLogRow);
  }

  function init(opts = {}) {
    rootEl = document.getElementById('diag-root');
    if (!rootEl) return;
    if (opts.getLoopMetrics) getLoopMetrics = opts.getLoopMetrics;
    if (opts.onRunTests) onRunTests = opts.onRunTests;
    if (opts.onDebugJump) onDebugJump = opts.onDebugJump;

    const levelBtns = ['ALL', 'DEBUG', 'INFO', 'EVENT', 'WARN', 'ERROR'].map((lv) => dom.el('button', {
      class: lv === levelFilter ? 'is-active' : '',
      type: 'button',
      text: lv,
      on: {
        click: (ev) => {
          levelFilter = lv;
          levelBtns.forEach((b) => b.classList.remove('is-active'));
          ev.currentTarget.classList.add('is-active');
          rebuildLogList();
        }
      }
    }));

    const tagSelect = dom.el('select', {
      'aria-label': 'Filter by tag',
      on: {
        change: (ev) => {
          tagFilter = ev.target.value;
          rebuildLogList();
        }
      }
    }, [dom.el('option', { value: 'ALL', text: 'ALL TAGS' })].concat(
      logger.TAGS.map((t) => dom.el('option', { value: t, text: t }))
    ));

    const pauseBtn = dom.el('button', {
      type: 'button',
      text: 'Pause Feed',
      on: {
        click: () => {
          feedPaused = !feedPaused;
          pauseBtn.textContent = feedPaused ? 'Resume Feed' : 'Pause Feed';
          pauseBtn.classList.toggle('is-active', feedPaused);
        }
      }
    });

    const controls = dom.el('div', { class: 'diag-controls' }, levelBtns.concat([
      tagSelect,
      pauseBtn,
      dom.el('button', { type: 'button', text: 'Clear', on: { click: () => { logger.clear(); rebuildLogList(); } } }),
      dom.el('button', {
        type: 'button',
        text: 'Export JSON',
        on: {
          click: () => {
            const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
            dom.downloadTextFile(`ha-logs-${stamp}.json`, logger.exportJson());
          }
        }
      }),
      dom.el('button', { type: 'button', text: 'Self-Tests', on: { click: onRunTests } })
    ]));

    if (isDebugParam()) {
      const jumpSelect = dom.el('select', {
        'aria-label': 'QA jump to level',
        on: {
          change: (ev) => {
            const lv = Number(ev.target.value);
            if (lv >= 1 && lv <= 5) onDebugJump(lv);
            ev.target.value = '';
          }
        }
      }, [dom.el('option', { value: '', text: 'QA Jump...' })].concat(
        [1, 2, 3, 4, 5].map((n) => dom.el('option', { value: String(n), text: `Jump L${n}` }))
      ));
      controls.appendChild(jumpSelect);
    }

    chipsEl = dom.el('div', { class: 'diag-chips' });
    logListEl = dom.el('div', { class: 'diag-log-list' });

    dom.clear(rootEl);
    rootEl.appendChild(dom.el('div', { class: 'diag-head' }, [
      dom.el('span', { text: `G0887 Diagnostics · ${fsm.getScreen()}` }),
      dom.el('button', { class: 'btn btn-icon', type: 'button', 'aria-label': 'Close diagnostics', on: { click: () => setOpen(false) } }, dom.ICONS.close())
    ]));
    rootEl.appendChild(chipsEl);
    rootEl.appendChild(controls);
    rootEl.appendChild(logListEl);

    logger.subscribe((entry) => {
      if (isOpen && !feedPaused) appendLogRow(entry);
    });
  }

  function setOpen(val) {
    isOpen = Boolean(val);
    stateMod.getState().session.diagnosticsOpen = isOpen;
    if (!rootEl) return;
    rootEl.hidden = !isOpen;
    if (isOpen) {
      renderChips();
      rebuildLogList();
      if (!refreshTimer) {
        refreshTimer = window.setInterval(() => {
          if (isOpen) renderChips();
        }, 450);
      }
    } else if (refreshTimer) {
      window.clearInterval(refreshTimer);
      refreshTimer = 0;
    }
  }

  HA.register('ui-diagnostics', {
    init,
    toggle: () => setOpen(!isOpen),
    setOpen,
    isOpen: () => isOpen
  });
})(window.HA);
