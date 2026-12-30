/* ==========================================================================
   G0887: Harpoon Archimedes — js/ui/ui-menu.js
   Sleek, clutter-free Title Menu floating over live sky-whale diorama.
   ========================================================================== */
'use strict';

(function (HA) {
  const dom = HA.require('dom-helpers');
  const stateMod = HA.require('state');
  const C = HA.require('constants');

  function renderMenu(actions) {
    const p = stateMod.getState().persistent;
    let clearedCount = 0;
    let starSum = 0;
    for (let i = 1; i <= C.LEVEL_COUNT; i += 1) {
      if (p.levels[i] && p.levels[i].cleared) clearedCount += 1;
      starSum += (p.levels[i] && p.levels[i].stars) || 0;
    }

    const continueLevel = Math.min(C.LEVEL_COUNT, p.unlockedLevel);
    const primaryLabel = clearedCount === 0 ? 'Play Level 1' : `Continue Level ${continueLevel}`;

    const cornerTools = dom.el('div', { class: 'menu-corner-tools' }, [
      dom.el('button', {
        class: p.settings.muted ? 'btn btn-icon is-active' : 'btn btn-icon',
        type: 'button',
        title: 'Mute / Unmute (M)',
        'aria-label': p.settings.muted ? 'Unmute audio' : 'Mute audio',
        on: { click: actions.onToggleMute }
      }, p.settings.muted ? dom.ICONS.volumeOff() : dom.ICONS.volumeOn()),
      dom.el('button', {
        class: 'btn btn-icon',
        type: 'button',
        title: 'Diagnostics (F3)',
        'aria-label': 'Toggle diagnostics drawer',
        on: { click: actions.onToggleDiag }
      }, dom.ICONS.bug())
    ]);

    const shell = dom.el('div', { class: 'menu-shell' }, [
      dom.el('span', { class: 'menu-badge', text: 'G0887 · Educational Physics' }),
      dom.el('h1', { class: 'menu-title', text: 'Harpoon Archimedes' }),
      dom.el('p', {
        class: 'menu-subtitle',
        text: 'Anchor winch-tethered screw pumps across floating sky-whale docks. Lift cloud water under sweeping beacon beams.'
      }),
      dom.el('div', { class: 'menu-cta-row' }, [
        dom.el('button', {
          class: 'btn btn-primary btn-lg',
          type: 'button',
          on: { click: () => actions.onPlayLevel(continueLevel) }
        }, [dom.ICONS.play(), primaryLabel]),
        dom.el('button', {
          class: 'btn btn-secondary btn-lg',
          type: 'button',
          on: { click: actions.onOpenLevelSelect }
        }, 'Level Select')
      ]),
      dom.el('div', { class: 'menu-secondary-row' }, [
        dom.el('button', { class: 'btn btn-ghost btn-sm', type: 'button', on: { click: actions.onOpenHowToPlay } }, 'How To Play'),
        dom.el('button', { class: 'btn btn-ghost btn-sm', type: 'button', on: { click: actions.onOpenCodex } }, [dom.ICONS.book(), 'Science Codex']),
        dom.el('button', { class: 'btn btn-ghost btn-sm', type: 'button', on: { click: actions.onOpenSettings } }, [dom.ICONS.gear(), 'Settings'])
      ]),
      dom.el('div', { class: 'menu-progress-pill tnum' }, [
        dom.el('span', {}, ['Cleared ', dom.el('strong', { text: `${clearedCount} / ${C.LEVEL_COUNT}` })]),
        dom.el('span', { text: '·' }),
        dom.el('span', {}, ['Stars ', dom.el('strong', { text: `${starSum} / 15` })])
      ])
    ]);

    return dom.el('section', { class: 'screen-layer screen-layer--menu', 'aria-label': 'Main menu' }, [
      cornerTools,
      shell
    ]);
  }

  HA.register('ui-menu', { renderMenu });
})(window.HA);
