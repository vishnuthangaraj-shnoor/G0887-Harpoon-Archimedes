/* ==========================================================================
   G0887: Harpoon Archimedes — js/ui/ui-overlays.js
   Level Intro, Pause, Level Clear (+ Physics Insight), Fail & Campaign Victory.
   ========================================================================== */
'use strict';

(function (HA) {
  const dom = HA.require('dom-helpers');
  const math = HA.require('math');
  const stateMod = HA.require('state');
  const registry = HA.require('level-registry');
  const C = HA.require('constants');

  function renderLevelIntro(actions) {
    const w = stateMod.getState().world;
    const cfg = w.levelConfig;
    const totalQuota = cfg.cisterns.reduce((sum, c) => sum + c.quota, 0);

    return dom.el('section', { class: 'screen-layer', 'aria-label': 'Level briefing' }, [
      dom.el('div', { class: 'surface-card' }, [
        dom.el('p', { class: 'eyebrow', text: `${cfg.code} · ${cfg.physicsTag}` }),
        dom.el('h2', { class: 'card-title', text: cfg.title }),
        dom.el('p', { class: 'card-lead', text: cfg.subtitle }),
        dom.el('div', { class: 'chip-grid tnum' }, [
          dom.el('div', { class: 'stat-chip' }, [dom.el('span', { class: 'stat-chip__label', text: 'Quota' }), dom.el('span', { class: 'stat-chip__val', text: `${totalQuota} parcels` })]),
          dom.el('div', { class: 'stat-chip' }, [dom.el('span', { class: 'stat-chip__label', text: 'Clock' }), dom.el('span', { class: 'stat-chip__val', text: `${cfg.timeLimit}s` })]),
          dom.el('div', { class: 'stat-chip' }, [dom.el('span', { class: 'stat-chip__label', text: 'Spools' }), dom.el('span', { class: 'stat-chip__val', text: String(cfg.spareSpools) })]),
          dom.el('div', { class: 'stat-chip' }, [dom.el('span', { class: 'stat-chip__label', text: 'Flares' }), dom.el('span', { class: 'stat-chip__val', text: cfg.flare ? String(cfg.flare.charges) : '0' })])
        ]),
        dom.el('div', { class: 'card-actions card-actions--spread' }, [
          dom.el('button', { class: 'btn btn-ghost btn-sm', type: 'button', on: { click: actions.onOpenLevelSelect } }, [dom.ICONS.back(), 'Levels']),
          dom.el('button', { class: 'btn btn-primary btn-lg', type: 'button', on: { click: actions.onLaunchLevel } }, [dom.ICONS.play(), 'Launch Dock'])
        ])
      ])
    ]);
  }

  function renderPause(actions) {
    const id = stateMod.getState().session.currentLevelId;
    return dom.el('div', { class: 'modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Paused' }, [
      dom.el('div', { class: 'modal-card modal-card--narrow' }, [
        dom.el('div', { class: 'modal-head' }, [
          dom.el('h2', { text: `Paused · L${id}` }),
          dom.el('button', { class: 'btn btn-icon', type: 'button', 'aria-label': 'Resume', on: { click: actions.onResume } }, dom.ICONS.close())
        ]),
        dom.el('div', { class: 'modal-body' }, [
          dom.el('div', { class: 'pause-actions' }, [
            dom.el('button', { class: 'btn btn-primary', type: 'button', on: { click: actions.onResume } }, [dom.ICONS.play(), 'Resume']),
            dom.el('button', { class: 'btn btn-secondary', type: 'button', on: { click: actions.onRetry } }, [dom.ICONS.retry(), 'Restart Level']),
            dom.el('button', { class: 'btn btn-secondary', type: 'button', on: { click: actions.onOpenHowToPlay } }, 'How To Play'),
            dom.el('button', { class: 'btn btn-secondary', type: 'button', on: { click: actions.onOpenSettings } }, [dom.ICONS.gear(), 'Settings']),
            dom.el('button', { class: 'btn btn-ghost', type: 'button', on: { click: actions.onOpenLevelSelect } }, 'Level Select'),
            dom.el('button', { class: 'btn btn-ghost', type: 'button', on: { click: actions.onOpenMenu } }, 'Title Menu')
          ])
        ])
      ])
    ]);
  }

  function renderLevelClear(actions) {
    const r = stateMod.getState().session.lastResult;
    if (!r) return dom.el('div');
    const b = r.bonuses || { timeBonus: 0, zeroSnapBonus: 0, spoolBonus: 0 };

    return dom.el('section', { class: 'screen-layer', 'aria-label': 'Level cleared' }, [
      dom.el('div', { class: 'surface-card' }, [
        dom.el('div', { class: 'result-hero' }, [
          dom.el('div', {}, [
            dom.el('p', { class: 'eyebrow', text: `Level ${r.levelId} Complete${r.unlockedNew ? ` · Unlocked L${r.levelId + 1}` : ''}` }),
            dom.el('h2', { class: 'card-title', text: r.title }),
            dom.makeStarRow(r.stars, true)
          ]),
          dom.el('div', { class: 'grade-crest', text: r.grade })
        ]),
        dom.el('div', { class: 'breakdown-list tnum' }, [
          dom.el('div', { class: 'breakdown-row' }, [dom.el('span', { text: `Time Bonus (${math.formatTimeMMSS(r.remainingSec)} left)` }), dom.el('span', { text: `+${b.timeBonus}` })]),
          dom.el('div', { class: 'breakdown-row' }, [dom.el('span', { text: 'Intact Spools Bonus' }), dom.el('span', { text: `+${b.spoolBonus}` })]),
          b.zeroSnapBonus > 0 ? dom.el('div', { class: 'breakdown-row' }, [dom.el('span', { text: 'Zero-Snap Mastery' }), dom.el('span', { text: `+${b.zeroSnapBonus}` })]) : null,
          dom.el('div', { class: 'breakdown-row breakdown-row--total' }, [dom.el('span', { text: 'Total Score' }), dom.el('span', { text: String(r.score) })])
        ]),
        r.physicsInsight ? dom.el('div', { class: 'insight-box' }, [
          dom.el('div', { class: 'insight-box__head' }, [
            dom.el('span', { text: r.physicsInsight.title }),
            dom.el('span', { class: 'insight-box__formula', text: r.physicsInsight.formula })
          ]),
          dom.el('p', { class: 'insight-box__body', text: r.physicsInsight.body })
        ]) : null,
        dom.el('div', { class: 'card-actions card-actions--spread' }, [
          dom.el('div', { class: 'menu-secondary-row' }, [
            dom.el('button', { class: 'btn btn-secondary btn-sm', type: 'button', on: { click: actions.onRetry } }, [dom.ICONS.retry(), 'Replay']),
            dom.el('button', { class: 'btn btn-ghost btn-sm', type: 'button', on: { click: actions.onOpenLevelSelect } }, 'Levels')
          ]),
          dom.el('button', { class: 'btn btn-primary btn-lg', type: 'button', on: { click: actions.onNextLevel } }, [
            r.levelId < C.LEVEL_COUNT ? `Next: Level ${r.levelId + 1}` : 'Level Select',
            dom.ICONS.play()
          ])
        ])
      ])
    ]);
  }

  function renderLevelFail(actions) {
    const r = stateMod.getState().session.lastResult;
    if (!r) return dom.el('div');
    const reasonText = r.reason === 'CABLES_DEPLETED' ? 'All Cables Depleted' : 'Clock Expired';

    return dom.el('section', { class: 'screen-layer', 'aria-label': 'Level failed' }, [
      dom.el('div', { class: 'surface-card' }, [
        dom.el('div', { class: 'result-hero' }, [
          dom.el('div', {}, [
            dom.el('p', { class: 'eyebrow', text: `Level ${r.levelId} · ${reasonText}` }),
            dom.el('h2', { class: 'card-title', text: r.title }),
            dom.el('p', { class: 'card-lead tnum', text: `Delivered ${r.delivered} / ${r.quota} water parcels` })
          ]),
          dom.el('div', { class: 'grade-crest grade-crest--fail', text: '!' })
        ]),
        dom.el('div', { class: 'insight-box' }, [
          dom.el('div', { class: 'insight-box__head' }, [dom.el('span', { text: 'Engineering Tip' })]),
          dom.el('p', { class: 'insight-box__body', text: r.tip })
        ]),
        dom.el('div', { class: 'card-actions card-actions--spread' }, [
          dom.el('button', { class: 'btn btn-ghost btn-sm', type: 'button', on: { click: actions.onOpenLevelSelect } }, [dom.ICONS.back(), 'Levels']),
          dom.el('button', { class: 'btn btn-primary btn-lg', type: 'button', on: { click: actions.onRetry } }, [dom.ICONS.retry(), 'Retry Dock'])
        ])
      ])
    ]);
  }

  function renderCampaignVictory(actions) {
    const s = stateMod.getState().session;
    const p = stateMod.getState().persistent;
    const codex = registry.getCodexEntries();
    let totalStars = 0;
    for (let i = 1; i <= C.LEVEL_COUNT; i += 1) totalStars += (p.levels[i] && p.levels[i].stars) || 0;

    return dom.el('section', { class: 'screen-layer screen-layer--victory', 'aria-label': 'Campaign victory' }, [
      dom.el('div', { class: 'surface-card surface-card--wide' }, [
        dom.el('div', { class: 'result-hero' }, [
          dom.el('div', {}, [
            dom.el('p', { class: 'eyebrow', text: 'All 5 Sky-Whale Docks Restored' }),
            dom.el('h2', { class: 'card-title', text: 'Master Sky-Whale Engineer' }),
            dom.el('p', { class: 'card-lead tnum', text: `Total Best Score: ${p.bestCampaignScore} · Run Score: ${s.campaignRunScore} · Stars: ${totalStars} / 15` })
          ]),
          dom.el('div', { class: 'grade-crest', text: 'S' })
        ]),
        dom.el('div', { class: 'codex-summary-grid' }, codex.map((entry) => dom.el('div', { class: 'codex-mini' }, [
          dom.el('strong', { text: `L${entry.id} · ${entry.formula}` }),
          dom.el('span', { text: entry.title })
        ]))),
        dom.el('div', { class: 'card-actions card-actions--spread' }, [
          dom.el('button', { class: 'btn btn-secondary', type: 'button', on: { click: actions.onOpenLevelSelect } }, 'Level Select'),
          dom.el('button', { class: 'btn btn-primary btn-lg', type: 'button', on: { click: () => actions.onPlayLevel(1) } }, [dom.ICONS.play(), 'Play Again'])
        ])
      ])
    ]);
  }

  HA.register('ui-overlays', {
    renderLevelIntro,
    renderPause,
    renderLevelClear,
    renderLevelFail,
    renderCampaignVictory
  });
})(window.HA);
