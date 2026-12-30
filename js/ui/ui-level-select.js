/* ==========================================================================
   G0887: Harpoon Archimedes — js/ui/ui-level-select.js
   Clean 5-level sequential progression grid with locks, stars & best grades.
   ========================================================================== */
'use strict';

(function (HA) {
  const dom = HA.require('dom-helpers');
  const stateMod = HA.require('state');
  const registry = HA.require('level-registry');
  const math = HA.require('math');

  function renderLevelSelect(actions) {
    const p = stateMod.getState().persistent;
    const levels = registry.getAll();

    const cards = levels.map((cfg) => {
      const rec = p.levels[cfg.id] || {};
      const unlocked = cfg.id <= p.unlockedLevel;
      const isCurrent = cfg.id === p.unlockedLevel && !rec.cleared;

      const classes = ['level-card'];
      if (!unlocked) classes.push('is-locked');
      else if (rec.cleared) classes.push('is-cleared');
      else if (isCurrent) classes.push('is-current');

      const top = dom.el('div', { class: 'level-card__top' }, [
        dom.el('span', { class: 'level-card__num', text: cfg.code }),
        unlocked ? dom.makeStarRow(rec.stars || 0, false) : dom.ICONS.lock()
      ]);

      const meta = unlocked
        ? dom.el('div', { class: 'level-card__meta tnum' }, [
            dom.el('div', { class: 'level-card__stats' }, [
              dom.el('span', { text: rec.cleared ? `Best ${rec.bestScore}` : `${cfg.timeLimit}s limit` }),
              rec.bestGrade ? dom.el('span', { class: 'level-card__grade', text: rec.bestGrade }) : null
            ]),
            dom.el('div', { class: 'level-card__stats' }, [
              dom.el('span', { text: rec.bestTimeSec !== null && rec.bestTimeSec !== undefined ? `${math.formatTimeMMSS(rec.bestTimeSec)}` : `${cfg.cisterns.reduce((a, c) => a + c.quota, 0)} parcels` }),
              dom.el('span', { text: rec.cleared ? 'Replay' : 'Ready' })
            ])
          ])
        : dom.el('div', { class: 'level-card__meta' }, [
            dom.el('div', { class: 'level-card__lock-note' }, [
              dom.el('span', { text: `Clear L${cfg.id - 1} to unlock` })
            ])
          ]);

      return dom.el('button', {
        class: classes.join(' '),
        type: 'button',
        'aria-disabled': unlocked ? 'false' : 'true',
        disabled: !unlocked,
        on: {
          click: () => {
            if (unlocked) actions.onSelectLevel(cfg.id);
          }
        }
      }, [
        top,
        dom.el('div', {}, [
          dom.el('h3', { class: 'level-card__name', text: cfg.title }),
          dom.el('span', { class: 'level-card__tag', text: cfg.physicsTag })
        ]),
        meta
      ]);
    });

    const header = dom.el('div', { class: 'screen-header' }, [
      dom.el('div', {}, [
        dom.el('h2', { class: 'screen-header__title', text: 'Sky-Whale Campaign' }),
        dom.el('p', { class: 'screen-header__sub', text: 'Complete each dock in sequence to unlock the next.' })
      ]),
      dom.el('button', {
        class: 'btn btn-secondary btn-sm',
        type: 'button',
        on: { click: actions.onBack }
      }, [dom.ICONS.back(), 'Menu'])
    ]);

    return dom.el('section', { class: 'screen-layer', 'aria-label': 'Level select' }, [
      dom.el('div', { class: 'surface-card surface-card--wide' }, [
        header,
        dom.el('div', { class: 'level-grid' }, cards)
      ])
    ]);
  }

  HA.register('ui-level-select', { renderLevelSelect });
})(window.HA);
