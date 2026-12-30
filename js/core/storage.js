/* ==========================================================================
   G0887: Harpoon Archimedes — js/core/storage.js
   Versioned localStorage persistence (ha_save_v1) with corruption recovery.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const logger = HA.require('logger');
  const events = HA.require('events');

  const VALID_GRADES = new Set(['S', 'A', 'B', 'C']);
  const GRADE_RANK = Object.freeze({ S: 4, A: 3, B: 2, C: 1 });

  let storageAvailable = true;
  let memoryFallback = null;
  let warnOnceDone = false;

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return n < min ? min : n > max ? max : n;
  }

  function createDefaultLevelRecord() {
    return {
      cleared: false,
      bestScore: 0,
      bestGrade: null,
      bestTimeSec: null,
      stars: 0,
      attempts: 0
    };
  }

  function createDefaultSave() {
    const levels = {};
    for (let i = 1; i <= C.LEVEL_COUNT; i += 1) {
      levels[i] = createDefaultLevelRecord();
    }
    return {
      schemaVersion: C.SCHEMA_VERSION,
      unlockedLevel: 1,
      bestCampaignScore: 0,
      totalParcelsDelivered: 0,
      codexUnlocked: [1],
      levels,
      settings: {
        masterVolume: 0.75,
        sfxVolume: 0.85,
        musicVolume: 0.45,
        muted: false,
        highContrast: false,
        reducedMotion: false,
        showPhysicsOverlay: true,
        debugLogs: false
      }
    };
  }

  function sanitizeSave(raw) {
    const clean = createDefaultSave();
    if (!raw || typeof raw !== 'object') {
      return clean;
    }

    clean.schemaVersion = C.SCHEMA_VERSION;
    clean.unlockedLevel = Math.round(clampNum(raw.unlockedLevel, 1, C.LEVEL_COUNT, 1));
    clean.bestCampaignScore = Math.max(0, Math.round(clampNum(raw.bestCampaignScore, 0, 1e8, 0)));
    clean.totalParcelsDelivered = Math.max(0, Math.round(clampNum(raw.totalParcelsDelivered, 0, 1e8, 0)));

    if (Array.isArray(raw.codexUnlocked)) {
      const ids = new Set([1]);
      raw.codexUnlocked.forEach((id) => {
        const n = Math.round(Number(id));
        if (n >= 1 && n <= C.LEVEL_COUNT) ids.add(n);
      });
      clean.codexUnlocked = Array.from(ids).sort((a, b) => a - b);
    }

    if (raw.levels && typeof raw.levels === 'object') {
      for (let i = 1; i <= C.LEVEL_COUNT; i += 1) {
        const src = raw.levels[i];
        if (!src || typeof src !== 'object') continue;
        const dst = clean.levels[i];
        dst.cleared = Boolean(src.cleared);
        dst.bestScore = Math.max(0, Math.round(clampNum(src.bestScore, 0, 1e7, 0)));
        dst.bestGrade = VALID_GRADES.has(src.bestGrade) ? src.bestGrade : null;
        dst.bestTimeSec = src.bestTimeSec === null || src.bestTimeSec === undefined
          ? null
          : Math.max(0, Number(clampNum(src.bestTimeSec, 0, 3600, 0).toFixed(1)));
        dst.stars = Math.round(clampNum(src.stars, 0, 3, 0));
        dst.attempts = Math.max(0, Math.round(clampNum(src.attempts, 0, 1e6, 0)));
      }
    }

    if (raw.settings && typeof raw.settings === 'object') {
      const s = raw.settings;
      clean.settings.masterVolume = clampNum(s.masterVolume, 0, 1, 0.75);
      clean.settings.sfxVolume = clampNum(s.sfxVolume, 0, 1, 0.85);
      clean.settings.musicVolume = clampNum(s.musicVolume, 0, 1, 0.45);
      clean.settings.muted = Boolean(s.muted);
      clean.settings.highContrast = Boolean(s.highContrast);
      clean.settings.reducedMotion = Boolean(s.reducedMotion);
      clean.settings.showPhysicsOverlay = s.showPhysicsOverlay !== false;
      clean.settings.debugLogs = Boolean(s.debugLogs);
    }

    return clean;
  }

  function warnStorageFallback(reason) {
    if (warnOnceDone) return;
    warnOnceDone = true;
    logger.warn('STORAGE', `localStorage unavailable (${reason}); using in-memory session save.`);
  }

  function loadSave(keyOverride) {
    const key = keyOverride || C.SAVE_KEY;
    try {
      const rawText = window.localStorage.getItem(key);
      if (!rawText) {
        const fresh = createDefaultSave();
        memoryFallback = fresh;
        logger.info('STORAGE', `No existing save for "${key}"; initialized defaults.`);
        return fresh;
      }
      const parsed = JSON.parse(rawText);
      if (!parsed || parsed.schemaVersion !== C.SCHEMA_VERSION) {
        logger.warn('STORAGE', `Save schema mismatch for "${key}"; migrating safely.`);
      }
      const sanitized = sanitizeSave(parsed);
      memoryFallback = sanitized;
      logger.info('STORAGE', `Loaded save "${key}" (unlocked=${sanitized.unlockedLevel}).`);
      return sanitized;
    } catch (err) {
      if (err instanceof SyntaxError) {
        logger.warn('STORAGE', `Corrupted JSON in "${key}"; recovering defaults.`);
        const recovered = createDefaultSave();
        writeSave(recovered, key);
        return recovered;
      }
      storageAvailable = false;
      warnStorageFallback(err.message);
      return memoryFallback || createDefaultSave();
    }
  }

  function writeSave(data, keyOverride) {
    const key = keyOverride || C.SAVE_KEY;
    const sanitized = sanitizeSave(data);
    memoryFallback = sanitized;
    if (!storageAvailable) return false;
    try {
      window.localStorage.setItem(key, JSON.stringify(sanitized));
      return true;
    } catch (err) {
      storageAvailable = false;
      warnStorageFallback(err.message);
      return false;
    }
  }

  function resetSave(keyOverride) {
    const key = keyOverride || C.SAVE_KEY;
    const fresh = createDefaultSave();
    writeSave(fresh, key);
    logger.info('STORAGE', `Reset save "${key}" to clean defaults.`);
    return fresh;
  }

  function updateSettings(saveObj, patch) {
    if (!saveObj || !patch || typeof patch !== 'object') return saveObj;
    const merged = Object.assign({}, saveObj.settings, patch);
    saveObj.settings = sanitizeSave({ settings: merged }).settings;
    writeSave(saveObj);
    events.emit(events.EVENTS.SETTINGS_CHANGED, { settings: Object.assign({}, saveObj.settings) });
    return saveObj;
  }

  function recordLevelResult(saveObj, levelId, result) {
    if (!saveObj || levelId < 1 || levelId > C.LEVEL_COUNT) return false;
    const rec = saveObj.levels[levelId] || createDefaultLevelRecord();
    rec.attempts += 1;

    let unlockedNew = false;
    if (result.delivered > 0) {
      saveObj.totalParcelsDelivered += result.delivered;
    }

    if (result.cleared) {
      rec.cleared = true;
      if (result.score > rec.bestScore) {
        rec.bestScore = Math.round(result.score);
      }
      if (!rec.bestGrade || (GRADE_RANK[result.grade] || 0) > (GRADE_RANK[rec.bestGrade] || 0)) {
        rec.bestGrade = result.grade;
      }
      if (result.timeSec !== null && result.timeSec !== undefined) {
        const t = Number(result.timeSec.toFixed(1));
        if (rec.bestTimeSec === null || t < rec.bestTimeSec) {
          rec.bestTimeSec = t;
        }
      }
      if (result.stars > rec.stars) {
        rec.stars = Math.min(3, result.stars);
      }

      if (!saveObj.codexUnlocked.includes(levelId)) {
        saveObj.codexUnlocked.push(levelId);
        saveObj.codexUnlocked.sort((a, b) => a - b);
      }

      if (levelId < C.LEVEL_COUNT && saveObj.unlockedLevel < levelId + 1) {
        saveObj.unlockedLevel = levelId + 1;
        unlockedNew = true;
      }
    }

    saveObj.levels[levelId] = rec;

    // Recompute best campaign score sum from cleared records.
    let totalBest = 0;
    for (let i = 1; i <= C.LEVEL_COUNT; i += 1) {
      totalBest += saveObj.levels[i].bestScore || 0;
    }
    if (totalBest > saveObj.bestCampaignScore) {
      saveObj.bestCampaignScore = totalBest;
    }

    writeSave(saveObj);

    if (unlockedNew) {
      logger.info('STORAGE', `Unlocked Level ${saveObj.unlockedLevel}.`);
      events.emit(events.EVENTS.LEVEL_UNLOCKED, { levelId: saveObj.unlockedLevel });
    }
    return unlockedNew;
  }

  HA.register('storage', {
    createDefaultSave,
    sanitizeSave,
    loadSave,
    writeSave,
    resetSave,
    updateSettings,
    recordLevelResult
  });
})(window.HA);
