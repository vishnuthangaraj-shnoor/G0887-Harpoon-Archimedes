/* ==========================================================================
   G0887: Harpoon Archimedes — js/ui/ui-orchestrator.js
   Wires FSM & EventBus -> active DOM screen, tutorial bubble & crash banner.
   ========================================================================== */
'use strict';

(function (HA) {
  const dom = HA.require('dom-helpers');
  const fsm = HA.require('fsm');
  const events = HA.require('events');
  const logger = HA.require('logger');
  const stateMod = HA.require('state');
  const storage = HA.require('storage');
  const campaign = HA.require('campaign-controller');
  const harpoon = HA.require('harpoon-controller');
  const spotlight = HA.require('spotlight-logic');
  const tutorialCtrl = HA.require('tutorial-controller');
  const audioEngine = HA.require('audio-engine');

  const uiMenu = HA.require('ui-menu');
  const uiLevelSelect = HA.require('ui-level-select');
  const uiHud = HA.require('ui-hud');
  const uiOverlays = HA.require('ui-overlays');
  const uiModals = HA.require('ui-modals');
  const uiDiag = HA.require('ui-diagnostics');

  let uiRoot = null;
  let tutRoot = null;
  let crashRoot = null;
  let lastTutStepKey = '';

  function applyBodySettingsClasses() {
    const s = stateMod.getState().persistent.settings;
    document.body.classList.toggle('high-contrast', Boolean(s.highContrast));
    document.body.classList.toggle('reduced-motion', Boolean(s.reducedMotion));
    logger.setLevel(s.debugLogs ? logger.LEVELS.DEBUG : logger.LEVELS.INFO);
  }

  function makeActions() {
    return {
      onUserGesture: () => audioEngine.unlock(),
      onPlayLevel: (id) => { audioEngine.unlock(); campaign.loadLevel(id, { autoStart: false }); },
      onSelectLevel: (id) => { audioEngine.unlock(); campaign.loadLevel(id, { autoStart: false }); },
      onLaunchLevel: () => { audioEngine.unlock(); campaign.startLevel(); },
      onNextLevel: () => { audioEngine.unlock(); campaign.nextLevel(); },
      onRetry: () => { audioEngine.unlock(); campaign.retryLevel(); },
      onPause: () => fsm.transition(fsm.SCREENS.PAUSED, 'user-pause'),
      onResume: () => fsm.transition(fsm.SCREENS.PLAYING, 'user-resume'),
      onOpenMenu: () => fsm.transition(fsm.SCREENS.MENU, 'open-menu'),
      onOpenLevelSelect: () => fsm.transition(fsm.SCREENS.LEVEL_SELECT, 'open-level-select'),
      onOpenSettings: () => fsm.transition(fsm.SCREENS.SETTINGS, 'open-settings'),
      onOpenHowToPlay: () => fsm.transition(fsm.SCREENS.HOW_TO_PLAY, 'open-how-to-play'),
      onOpenCodex: () => fsm.transition(fsm.SCREENS.SCIENCE_CODEX, 'open-codex'),
      onCloseModal: () => fsm.transition(fsm.getModalReturnScreen() || fsm.SCREENS.MENU, 'close-modal'),
      onBack: () => fsm.transition(fsm.SCREENS.MENU, 'back-to-menu'),
      onToggleMute: () => {
        audioEngine.unlock();
        const p = stateMod.getState().persistent;
        storage.updateSettings(p, { muted: !p.settings.muted });
        if (fsm.getScreen() === fsm.SCREENS.MENU) renderScreen(fsm.getScreen());
      },
      onToggleDiag: () => uiDiag.toggle(),
      onApplySettings: () => { applyBodySettingsClasses(); },
      onSelectScrew: (id) => {
        const w = stateMod.getState().world;
        const sc = w.screws.find((s) => s.id === id);
        if (sc) harpoon.selectScrew(w, sc, true);
      },
      onTriggerFlare: () => spotlight.triggerFlare(stateMod.getState().world),
      onToggleDiverter: () => harpoon.toggleDiverter(stateMod.getState().world)
    };
  }

  function renderScreen(screen) {
    if (!uiRoot) return;
    const actions = makeActions();
    uiHud.destroyHud();
    dom.clear(uiRoot);
    if (tutRoot) dom.clear(tutRoot);
    lastTutStepKey = '';

    const S = fsm.SCREENS;
    switch (screen) {
      case S.MENU:
        uiRoot.appendChild(uiMenu.renderMenu(actions));
        break;
      case S.LEVEL_SELECT:
        uiRoot.appendChild(uiLevelSelect.renderLevelSelect(actions));
        break;
      case S.LEVEL_INTRO:
        uiRoot.appendChild(uiOverlays.renderLevelIntro(actions));
        break;
      case S.PLAYING:
        uiRoot.appendChild(uiHud.buildHud(actions));
        syncTutorial();
        break;
      case S.PAUSED:
        uiRoot.appendChild(uiHud.buildHud(actions));
        uiRoot.appendChild(uiOverlays.renderPause(actions));
        break;
      case S.LEVEL_CLEAR:
        uiRoot.appendChild(uiOverlays.renderLevelClear(actions));
        break;
      case S.LEVEL_FAIL:
        uiRoot.appendChild(uiOverlays.renderLevelFail(actions));
        break;
      case S.CAMPAIGN_VICTORY:
        uiRoot.appendChild(uiOverlays.renderCampaignVictory(actions));
        break;
      case S.SETTINGS:
        uiRoot.appendChild(uiModals.renderSettings(actions));
        break;
      case S.HOW_TO_PLAY:
        uiRoot.appendChild(uiModals.renderHowToPlay(actions));
        break;
      case S.SCIENCE_CODEX:
        uiRoot.appendChild(uiModals.renderScienceCodex(actions));
        break;
      default:
        break;
    }

    // Move focus safely to primary interactive control on screen switch.
    const focusTarget = uiRoot.querySelector('button.btn-primary, button:not([disabled])');
    if (focusTarget && screen !== S.PLAYING) {
      window.setTimeout(() => { try { focusTarget.focus({ preventScroll: true }); } catch (_) { /* ignore */ } }, 15);
    }
  }

  function syncTutorial() {
    if (!tutRoot || fsm.getScreen() !== fsm.SCREENS.PLAYING) return;
    const w = stateMod.getState().world;
    const step = tutorialCtrl.getActiveStep(w);
    const key = step ? `${w.levelId}-${w.tutorial.stepIndex}` : '';
    if (key === lastTutStepKey) return;
    lastTutStepKey = key;
    dom.clear(tutRoot);
    if (!step) return;

    tutRoot.appendChild(dom.el('div', { class: 'tutorial-card', role: 'status' }, [
      dom.el('span', { class: 'tutorial-card__step', text: step.label || 'TIP' }),
      dom.el('span', { class: 'tutorial-card__body', text: step.text }),
      dom.el('button', {
        class: 'tutorial-card__skip',
        type: 'button',
        text: 'Skip',
        on: { click: () => { tutorialCtrl.skipTutorial(w); syncTutorial(); } }
      })
    ]));
  }

  function showCrashBanner(report) {
    if (!crashRoot) return;
    crashRoot.hidden = false;
    dom.clear(crashRoot);
    crashRoot.appendChild(dom.el('strong', { text: 'Unexpected Error Captured' }));
    crashRoot.appendChild(dom.el('span', { text: report.message }));
    crashRoot.appendChild(dom.el('div', { class: 'crash-actions' }, [
      dom.el('button', {
        class: 'btn btn-secondary btn-sm',
        type: 'button',
        text: 'Export Logs',
        on: { click: () => dom.downloadTextFile('ha-crash-report.json', logger.exportJson()) }
      }),
      dom.el('button', {
        class: 'btn btn-primary btn-sm',
        type: 'button',
        text: 'Restart Level',
        on: { click: () => { crashRoot.hidden = true; campaign.retryLevel(); } }
      })
    ]));
  }

  function init() {
    uiRoot = document.getElementById('ui-root');
    tutRoot = document.getElementById('tutorial-root');
    crashRoot = document.getElementById('crash-root');
    applyBodySettingsClasses();

    events.on(events.EVENTS.STATE_CHANGED, (p) => {
      renderScreen(p.to);
    }, 'global');

    events.on(events.EVENTS.SETTINGS_CHANGED, () => {
      applyBodySettingsClasses();
      if (fsm.getScreen() === fsm.SCREENS.PLAYING) {
        uiHud.syncHud(true);
      }
    }, 'global');

    events.on(events.EVENTS.TUTORIAL_STEP_DONE, () => syncTutorial(), 'global');
    events.on(events.EVENTS.SCORE_CHANGED, () => uiHud.syncHud(true), 'global');
    events.on(events.EVENTS.CISTERN_UPDATED, () => uiHud.syncHud(true), 'global');
    events.on(events.EVENTS.SCREW_SELECTED, () => uiHud.syncHud(true), 'global');
    events.on(events.EVENTS.DIVERTER_TOGGLED, () => uiHud.syncHud(true), 'global');

    return makeActions();
  }

  HA.register('ui-orchestrator', {
    init,
    renderScreen,
    syncHud: () => {
      if (fsm.getScreen() === fsm.SCREENS.PLAYING) {
        uiHud.syncHud(false);
        syncTutorial();
      }
    },
    showCrashBanner
  });
})(window.HA);
