/* ==========================================================================
   G0887: Harpoon Archimedes — js/ui/ui-modals.js
   Clean Settings, How To Play & 5-card Science Codex modal views.
   ========================================================================== */
'use strict';

(function (HA) {
  const dom = HA.require('dom-helpers');
  const stateMod = HA.require('state');
  const storage = HA.require('storage');
  const registry = HA.require('level-registry');
  const logger = HA.require('logger');

  let activeCodexId = 1;
  let resetConfirmArmed = false;

  function makeToggle(label, desc, checked, onChange) {
    return dom.el('div', { class: 'setting-row' }, [
      dom.el('div', {}, [
        dom.el('span', { class: 'setting-row__label', text: label }),
        desc ? dom.el('span', { class: 'setting-row__desc', text: desc }) : null
      ]),
      dom.el('button', {
        class: 'toggle-btn',
        type: 'button',
        role: 'switch',
        'aria-checked': checked ? 'true' : 'false',
        'aria-label': label,
        on: {
          click: (ev) => {
            const next = ev.currentTarget.getAttribute('aria-checked') !== 'true';
            ev.currentTarget.setAttribute('aria-checked', next ? 'true' : 'false');
            onChange(next);
          }
        }
      })
    ]);
  }

  function makeSlider(label, val, onInput) {
    const valSpan = dom.el('span', { class: 'setting-slider-val tnum', text: `${Math.round(val * 100)}%` });
    const input = dom.el('input', {
      type: 'range',
      min: '0',
      max: '100',
      value: String(Math.round(val * 100)),
      'aria-label': label,
      on: {
        input: (ev) => {
          const pct = Number(ev.target.value);
          valSpan.textContent = `${pct}%`;
          onInput(pct / 100);
        }
      }
    });
    return dom.el('div', { class: 'setting-row' }, [
      dom.el('span', { class: 'setting-row__label', text: label }),
      dom.el('div', { class: 'setting-slider-wrap' }, [input, valSpan])
    ]);
  }

  function renderSettings(actions) {
    const p = stateMod.getState().persistent;
    const s = p.settings;
    resetConfirmArmed = false;

    const resetBtn = dom.el('button', {
      class: 'btn btn-danger btn-sm',
      type: 'button',
      text: 'Reset Progress',
      on: {
        click: () => {
          if (!resetConfirmArmed) {
            resetConfirmArmed = true;
            resetBtn.textContent = 'Click again to confirm';
            return;
          }
          stateMod.getState().persistent = storage.resetSave();
          resetConfirmArmed = false;
          resetBtn.textContent = 'Progress Reset';
          actions.onApplySettings();
        }
      }
    });

    return dom.el('div', { class: 'modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Settings' }, [
      dom.el('div', { class: 'modal-card' }, [
        dom.el('div', { class: 'modal-head' }, [
          dom.el('h2', { text: 'Settings' }),
          dom.el('button', { class: 'btn btn-icon', type: 'button', 'aria-label': 'Close', on: { click: actions.onCloseModal } }, dom.ICONS.close())
        ]),
        dom.el('div', { class: 'modal-body' }, [
          dom.el('div', { class: 'settings-group' }, [
            dom.el('span', { class: 'settings-group__title', text: 'Audio' }),
            makeSlider('Master Volume', s.masterVolume, (v) => storage.updateSettings(p, { masterVolume: v })),
            makeSlider('Sound Effects', s.sfxVolume, (v) => storage.updateSettings(p, { sfxVolume: v })),
            makeSlider('Ambient & Fanfare', s.musicVolume, (v) => storage.updateSettings(p, { musicVolume: v })),
            makeToggle('Muted', 'Silence all procedural Web Audio output (M)', s.muted, (v) => storage.updateSettings(p, { muted: v }))
          ]),
          dom.el('div', { class: 'settings-group' }, [
            dom.el('span', { class: 'settings-group__title', text: 'Accessibility & Display' }),
            makeToggle('High Contrast', 'Stronger brass outlines & solid HUD fills', s.highContrast, (v) => { storage.updateSettings(p, { highContrast: v }); actions.onApplySettings(); }),
            makeToggle('Reduced Motion', 'Disable screen shake and ambient confetti', s.reducedMotion, (v) => { storage.updateSettings(p, { reducedMotion: v }); actions.onApplySettings(); }),
            makeToggle('Physics Readout Pill', 'Show compact live θ / ω / Q telemetry', s.showPhysicsOverlay, (v) => storage.updateSettings(p, { showPhysicsOverlay: v })),
            makeToggle('Debug Console Logs', 'Enable verbose [DEBUG] logs', s.debugLogs, (v) => {
              storage.updateSettings(p, { debugLogs: v });
              logger.setLevel(v ? logger.LEVELS.DEBUG : logger.LEVELS.INFO);
            })
          ])
        ]),
        dom.el('div', { class: 'modal-foot', style: 'justify-content: space-between;' }, [
          resetBtn,
          dom.el('button', { class: 'btn btn-primary btn-sm', type: 'button', on: { click: actions.onCloseModal } }, 'Done')
        ])
      ])
    ]);
  }

  function renderHowToPlay(actions) {
    const items = [
      { title: 'Rotate Screw Forward', keys: ['D', '→', 'Drag CW', 'Scroll ↑'], desc: 'Lift smooth cyan water parcels up the helical barrel into upper cisterns.' },
      { title: 'Reverse & Purge Brine', keys: ['A', '←', 'Drag CCW', 'Scroll ↓'], desc: 'Drive spiky amber brine octagons (×) downward to purge for +60 pts.' },
      { title: 'Switch Screw & Anchor', keys: ['1', '2', '3', 'Tab', 'Space'], desc: 'Move the harpoon winch tether between screws or anchor the active hub.' },
      { title: 'Splice Snapped Cables', keys: ['Space', 'Click'], desc: 'Watch tension! If a cable snaps, hit Space on the green arc for a Crisp Splice.' },
      { title: 'Flare & Diverter', keys: ['F', 'G'], desc: 'Ignite a Flare Beacon (F) to reveal dark docks, or toggle the diverter valve (G).' },
      { title: 'System Controls', keys: ['P / Esc', 'R', 'M', 'F3'], desc: 'Pause, instant zero-reload retry, mute audio, or open the Diagnostics Drawer.' }
    ];

    return dom.el('div', { class: 'modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'How to play' }, [
      dom.el('div', { class: 'modal-card modal-card--wide' }, [
        dom.el('div', { class: 'modal-head' }, [
          dom.el('h2', { text: 'How To Play' }),
          dom.el('button', { class: 'btn btn-icon', type: 'button', 'aria-label': 'Close', on: { click: actions.onCloseModal } }, dom.ICONS.close())
        ]),
        dom.el('div', { class: 'modal-body' }, [
          dom.el('div', { class: 'guide-grid' }, items.map((it) => dom.el('div', { class: 'guide-item' }, [
            dom.el('span', { class: 'guide-item__title', text: it.title }),
            dom.el('div', { class: 'keycaps' }, it.keys.map((k) => dom.el('span', { class: 'kbd', text: k }))),
            dom.el('p', { class: 'guide-item__desc', text: it.desc })
          ])))
        ]),
        dom.el('div', { class: 'modal-foot' }, [
          dom.el('button', { class: 'btn btn-primary btn-sm', type: 'button', on: { click: actions.onCloseModal } }, 'Got It')
        ])
      ])
    ]);
  }

  function renderScienceCodex(actions) {
    const unlocked = stateMod.getState().persistent.codexUnlocked || [1];
    const entries = registry.getCodexEntries();
    if (!unlocked.includes(activeCodexId)) activeCodexId = 1;
    const panelWrap = dom.el('div', { class: 'codex-panel' });

    function fillPanel(id) {
      const entry = entries.find((e) => e.id === id) || entries[0];
      dom.clear(panelWrap);
      panelWrap.appendChild(dom.el('h3', { text: `${entry.id}. ${entry.title}` }));
      panelWrap.appendChild(dom.el('div', { class: 'codex-formula', text: entry.formula }));
      panelWrap.appendChild(dom.el('p', { text: entry.summary }));
    }

    const tabBtns = entries.map((entry) => {
      const isUnlocked = unlocked.includes(entry.id);
      return dom.el('button', {
        class: `codex-tab${entry.id === activeCodexId ? ' is-active' : ''}${isUnlocked ? '' : ' is-locked'}`,
        type: 'button',
        disabled: !isUnlocked,
        text: isUnlocked ? `Principle ${entry.id}` : `Locked L${entry.id}`,
        on: {
          click: (ev) => {
            if (!isUnlocked) return;
            activeCodexId = entry.id;
            tabBtns.forEach((b) => b.classList.remove('is-active'));
            ev.currentTarget.classList.add('is-active');
            fillPanel(entry.id);
          }
        }
      });
    });

    fillPanel(activeCodexId);

    return dom.el('div', { class: 'modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Science Codex' }, [
      dom.el('div', { class: 'modal-card modal-card--wide' }, [
        dom.el('div', { class: 'modal-head' }, [
          dom.el('h2', { text: 'Archimedes Science Codex' }),
          dom.el('button', { class: 'btn btn-icon', type: 'button', 'aria-label': 'Close', on: { click: actions.onCloseModal } }, dom.ICONS.close())
        ]),
        dom.el('div', { class: 'modal-body' }, [
          dom.el('div', { class: 'codex-tabs' }, tabBtns),
          panelWrap
        ]),
        dom.el('div', { class: 'modal-foot' }, [
          dom.el('button', { class: 'btn btn-primary btn-sm', type: 'button', on: { click: actions.onCloseModal } }, 'Close')
        ])
      ])
    ]);
  }

  HA.register('ui-modals', {
    renderSettings,
    renderHowToPlay,
    renderScienceCodex
  });
})(window.HA);
