/* ==========================================================================
   G0887: Harpoon Archimedes — js/core/fsm.js
   Strict screen & gameplay sub-state FSM with adjacency matrix validation.
   ========================================================================== */
'use strict';

(function (HA) {
  const logger = HA.require('logger');
  const events = HA.require('events');

  const SCREENS = Object.freeze({
    BOOT: 'BOOT',
    PRELOAD: 'PRELOAD',
    MENU: 'MENU',
    LEVEL_SELECT: 'LEVEL_SELECT',
    SETTINGS: 'SETTINGS',
    HOW_TO_PLAY: 'HOW_TO_PLAY',
    SCIENCE_CODEX: 'SCIENCE_CODEX',
    LEVEL_INTRO: 'LEVEL_INTRO',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_CLEAR: 'LEVEL_CLEAR',
    LEVEL_FAIL: 'LEVEL_FAIL',
    CAMPAIGN_VICTORY: 'CAMPAIGN_VICTORY'
  });

  const SUBSTATES = Object.freeze({
    NONE: 'NONE',
    RUNNING: 'RUNNING',
    HARPOON_AIM: 'HARPOON_AIM',
    CABLE_SNAP_RECOVERY: 'CABLE_SNAP_RECOVERY',
    WAVE_CLEAR_DELAY: 'WAVE_CLEAR_DELAY'
  });

  const ALLOWED_SCREEN_TRANSITIONS = Object.freeze({
    BOOT:             Object.freeze(['PRELOAD']),
    PRELOAD:          Object.freeze(['MENU']),
    MENU:             Object.freeze(['LEVEL_SELECT', 'SETTINGS', 'HOW_TO_PLAY', 'SCIENCE_CODEX', 'LEVEL_INTRO']),
    LEVEL_SELECT:     Object.freeze(['MENU', 'LEVEL_INTRO', 'SETTINGS']),
    SETTINGS:         Object.freeze(['MENU', 'LEVEL_SELECT', 'PAUSED']),
    HOW_TO_PLAY:      Object.freeze(['MENU', 'PAUSED']),
    SCIENCE_CODEX:    Object.freeze(['MENU', 'LEVEL_CLEAR', 'CAMPAIGN_VICTORY']),
    LEVEL_INTRO:      Object.freeze(['PLAYING', 'LEVEL_SELECT', 'MENU']),
    PLAYING:          Object.freeze(['PAUSED', 'LEVEL_CLEAR', 'LEVEL_FAIL', 'CAMPAIGN_VICTORY', 'LEVEL_INTRO', 'LEVEL_SELECT', 'MENU']),
    PAUSED:           Object.freeze(['PLAYING', 'LEVEL_INTRO', 'LEVEL_SELECT', 'MENU', 'SETTINGS', 'HOW_TO_PLAY']),
    LEVEL_CLEAR:      Object.freeze(['LEVEL_INTRO', 'LEVEL_SELECT', 'MENU', 'SCIENCE_CODEX']),
    LEVEL_FAIL:       Object.freeze(['LEVEL_INTRO', 'LEVEL_SELECT', 'MENU']),
    CAMPAIGN_VICTORY: Object.freeze(['LEVEL_SELECT', 'MENU', 'LEVEL_INTRO', 'SCIENCE_CODEX'])
  });

  let currentScreen = SCREENS.BOOT;
  let previousScreen = null;
  let returnScreenForModal = SCREENS.MENU;
  let currentSubState = SUBSTATES.NONE;

  const enterHooks = new Map();
  const exitHooks = new Map();

  function canTransition(fromScreen, toScreen) {
    const allowed = ALLOWED_SCREEN_TRANSITIONS[fromScreen];
    return Array.isArray(allowed) && allowed.includes(toScreen);
  }

  function transition(nextScreen, reason = 'unspecified', meta = {}) {
    if (!Object.prototype.hasOwnProperty.call(SCREENS, nextScreen)) {
      logger.error('FSM', `Invalid target screen "${nextScreen}" (${reason}).`);
      return false;
    }

    if (nextScreen === currentScreen) {
      logger.debug('FSM', `Ignored self-transition ${currentScreen} -> ${nextScreen} (${reason}).`);
      return true;
    }

    if (!canTransition(currentScreen, nextScreen)) {
      logger.warn('FSM', `Blocked illegal transition ${currentScreen} -> ${nextScreen} (${reason}).`);
      return false;
    }

    const from = currentScreen;
    const isModalTarget =
      nextScreen === SCREENS.SETTINGS ||
      nextScreen === SCREENS.HOW_TO_PLAY ||
      nextScreen === SCREENS.SCIENCE_CODEX;

    if (isModalTarget &&
        from !== SCREENS.SETTINGS &&
        from !== SCREENS.HOW_TO_PLAY &&
        from !== SCREENS.SCIENCE_CODEX) {
      returnScreenForModal = from;
    }

    const exitFn = exitHooks.get(from);
    if (typeof exitFn === 'function') {
      try {
        exitFn(nextScreen, reason, meta);
      } catch (err) {
        logger.error('FSM', `onExit hook error for ${from}: ${err.message}`, err);
      }
    }

    previousScreen = from;
    currentScreen = nextScreen;

    if (nextScreen === SCREENS.PLAYING) {
      if (currentSubState === SUBSTATES.NONE) {
        currentSubState = SUBSTATES.RUNNING;
      }
    } else if (nextScreen !== SCREENS.PAUSED) {
      currentSubState = SUBSTATES.NONE;
    }

    logger.info('FSM', `${from} -> ${nextScreen} (${reason})`);

    events.emit(events.EVENTS.STATE_CHANGED, {
      from,
      to: nextScreen,
      reason,
      subState: currentSubState,
      meta
    });

    const enterFn = enterHooks.get(nextScreen);
    if (typeof enterFn === 'function') {
      try {
        enterFn(from, reason, meta);
      } catch (err) {
        logger.error('FSM', `onEnter hook error for ${nextScreen}: ${err.message}`, err);
      }
    }

    return true;
  }

  function setSubState(nextSub, reason = 'unspecified') {
    if (!Object.prototype.hasOwnProperty.call(SUBSTATES, nextSub)) {
      logger.error('FSM', `Invalid sub-state "${nextSub}" (${reason}).`);
      return false;
    }
    if (currentScreen !== SCREENS.PLAYING) {
      logger.warn('FSM', `Blocked sub-state "${nextSub}" outside PLAYING (current=${currentScreen}).`);
      return false;
    }
    if (nextSub === currentSubState) {
      return true;
    }
    const prev = currentSubState;
    currentSubState = nextSub;
    logger.info('FSM', `SubState ${prev} -> ${nextSub} (${reason})`);
    events.emit(events.EVENTS.SUBSTATE_CHANGED, { from: prev, to: nextSub, reason });
    return true;
  }

  function resetForBoot() {
    currentScreen = SCREENS.BOOT;
    previousScreen = null;
    returnScreenForModal = SCREENS.MENU;
    currentSubState = SUBSTATES.NONE;
  }

  HA.register('fsm', {
    SCREENS,
    SUBSTATES,
    ALLOWED_SCREEN_TRANSITIONS,
    transition,
    setSubState,
    canTransition,
    getScreen: () => currentScreen,
    getPreviousScreen: () => previousScreen,
    getModalReturnScreen: () => returnScreenForModal,
    getSubState: () => currentSubState,
    isPlaying: () => currentScreen === SCREENS.PLAYING,
    isModalScreen: () =>
      currentScreen === SCREENS.SETTINGS ||
      currentScreen === SCREENS.HOW_TO_PLAY ||
      currentScreen === SCREENS.SCIENCE_CODEX,
    onEnter(screen, fn) { enterHooks.set(screen, fn); },
    onExit(screen, fn) { exitHooks.set(screen, fn); },
    resetForBoot
  });
})(window.HA);
