/* ==========================================================================
   G0887: Harpoon Archimedes — js/core/logger.js
   Structured ring-buffer logger with rate-limiting, JSON export & crash hook.
   ========================================================================== */
'use strict';

(function (HA) {
  const LEVELS = Object.freeze({
    DEBUG: 0,
    INFO: 1,
    WARN: 2,
    ERROR: 3,
    EVENT: 4,
    SILENT: 5
  });

  const LEVEL_NAMES = Object.freeze({
    0: 'DEBUG',
    1: 'INFO',
    2: 'WARN',
    3: 'ERROR',
    4: 'EVENT',
    5: 'SILENT'
  });

  const TAGS = new Set([
    'BOOT', 'FSM', 'EVENT', 'INPUT', 'PHYSICS', 'SCREW', 'PARCEL',
    'WINCH', 'CABLE', 'SPOTLIGHT', 'CISTERN', 'HAZARD', 'TUTORIAL',
    'LEVEL', 'AUDIO', 'STORAGE', 'RENDER', 'UI', 'TEST', 'CRASH'
  ]);

  const MAX_ENTRIES = 500;
  const startTimeMs = performance.now ? performance.now() : Date.now();
  const buffer = [];
  const throttleMap = new Map();
  const subscribers = new Set();

  let seq = 0;
  let errorCount = 0;
  let isHandlingCrash = false;
  let crashHooksInstalled = false;
  let lastCrashReport = null;

  function detectInitialLevel() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('debug') === '1') {
        return LEVELS.DEBUG;
      }
    } catch (_) {
      // Ignore malformed location query in restricted contexts.
    }
    return LEVELS.INFO;
  }

  let currentLevel = detectInitialLevel();

  function nowElapsedMs() {
    const now = performance.now ? performance.now() : Date.now();
    return Math.max(0, Math.round(now - startTimeMs));
  }

  function formatStamp(ms) {
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    const rem = ms % 1000;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(rem).padStart(3, '0')}`;
  }

  function safeSerialize(value) {
    const seen = new WeakSet();
    return JSON.stringify(value, (key, val) => {
      if (val instanceof Error) {
        return { name: val.name, message: val.message, stack: val.stack };
      }
      if (typeof val === 'object' && val !== null) {
        if (seen.has(val)) {
          return '[Circular]';
        }
        seen.add(val);
      }
      return val;
    }, 2);
  }

  function normalizeTag(tag) {
    const upper = String(tag || 'BOOT').toUpperCase();
    return TAGS.has(upper) ? upper : 'BOOT';
  }

  function shouldConsoleLog(level) {
    if (currentLevel === LEVELS.SILENT) return false;
    if (level === LEVELS.ERROR || level === LEVELS.WARN) return true;
    if (level === LEVELS.EVENT) return currentLevel <= LEVELS.DEBUG;
    return level >= currentLevel;
  }

  function write(level, tag, msg, data) {
    const normTag = normalizeTag(tag);
    const entry = {
      seq: ++seq,
      tMs: nowElapsedMs(),
      stamp: '',
      level: LEVEL_NAMES[level] || 'INFO',
      levelNum: level,
      tag: normTag,
      msg: String(msg),
      data: data === undefined ? null : data
    };
    entry.stamp = formatStamp(entry.tMs);

    if (level === LEVELS.ERROR) {
      errorCount += 1;
    }

    buffer.push(entry);
    if (buffer.length > MAX_ENTRIES) {
      buffer.shift();
    }

    if (shouldConsoleLog(level)) {
      const line = `[${entry.stamp}] [${entry.level}] [${entry.tag}] ${entry.msg}`;
      if (level === LEVELS.ERROR) {
        data !== undefined ? console.error(line, data) : console.error(line);
      } else if (level === LEVELS.WARN) {
        data !== undefined ? console.warn(line, data) : console.warn(line);
      } else if (level === LEVELS.DEBUG) {
        data !== undefined ? console.debug(line, data) : console.debug(line);
      } else {
        data !== undefined ? console.info(line, data) : console.info(line);
      }
    }

    if (subscribers.size > 0) {
      subscribers.forEach((cb) => {
        try {
          cb(entry);
        } catch (_) {
          // Never allow a UI subscriber to recurse into logger errors.
        }
      });
    }

    return entry;
  }

  function throttled(key, minIntervalMs, level, tag, msg, data) {
    const now = nowElapsedMs();
    const prev = throttleMap.get(key);
    if (prev !== undefined && now - prev < minIntervalMs) {
      return null;
    }
    throttleMap.set(key, now);
    return write(level, tag, msg, data);
  }

  function getEntries(filter) {
    if (!filter) return buffer.slice();
    const lvlFilter = filter.level && filter.level !== 'ALL' ? filter.level : null;
    const tagFilter = filter.tag && filter.tag !== 'ALL' ? filter.tag : null;
    return buffer.filter((e) => {
      if (lvlFilter && e.level !== lvlFilter) return false;
      if (tagFilter && e.tag !== tagFilter) return false;
      return true;
    });
  }

  function exportJson() {
    const payload = {
      game: `${HA.gameId} ${HA.title}`,
      version: HA.version,
      exportedAt: new Date().toISOString(),
      errorCount,
      entryCount: buffer.length,
      lastCrashReport,
      entries: buffer
    };
    return safeSerialize(payload);
  }

  function installGlobalErrorHooks(onCrash) {
    if (crashHooksInstalled) return;
    crashHooksInstalled = true;

    const handleCrash = (source, message, errObj) => {
      if (isHandlingCrash) return;
      isHandlingCrash = true;
      try {
        const entry = write(LEVELS.ERROR, 'CRASH', `${source}: ${message}`, errObj || null);
        lastCrashReport = {
          source,
          message: String(message),
          stack: errObj && errObj.stack ? String(errObj.stack) : '',
          timestamp: new Date().toISOString(),
          entrySeq: entry.seq,
          recentLogs: buffer.slice(-20)
        };
        if (typeof onCrash === 'function') {
          onCrash(lastCrashReport);
        }
      } finally {
        isHandlingCrash = false;
      }
    };

    window.addEventListener('error', (ev) => {
      handleCrash('window.error', ev.message || 'Unknown script error', ev.error || {
        filename: ev.filename,
        lineno: ev.lineno,
        colno: ev.colno
      });
    });

    window.addEventListener('unhandledrejection', (ev) => {
      const reason = ev.reason;
      const msg = reason && reason.message ? reason.message : String(reason || 'Unhandled promise rejection');
      handleCrash('unhandledrejection', msg, reason);
    });
  }

  const logger = {
    LEVELS,
    TAGS: Array.from(TAGS),
    debug: (tag, msg, data) => write(LEVELS.DEBUG, tag, msg, data),
    info: (tag, msg, data) => write(LEVELS.INFO, tag, msg, data),
    warn: (tag, msg, data) => write(LEVELS.WARN, tag, msg, data),
    error: (tag, msg, data) => write(LEVELS.ERROR, tag, msg, data),
    event: (tag, msg, data) => write(LEVELS.EVENT, tag, msg, data),
    throttled,
    setLevel(lvl) {
      if (typeof lvl === 'string' && Object.prototype.hasOwnProperty.call(LEVELS, lvl)) {
        currentLevel = LEVELS[lvl];
      } else if (typeof lvl === 'number' && lvl >= 0 && lvl <= 5) {
        currentLevel = lvl;
      }
    },
    getLevel: () => currentLevel,
    getLevelName: () => LEVEL_NAMES[currentLevel] || 'INFO',
    getErrorCount: () => errorCount,
    getLastCrashReport: () => lastCrashReport,
    getEntries,
    clear() {
      buffer.length = 0;
      throttleMap.clear();
    },
    subscribe(cb) {
      if (typeof cb === 'function') subscribers.add(cb);
      return () => subscribers.delete(cb);
    },
    exportJson,
    installGlobalErrorHooks
  };

  logger.info('BOOT', `Logger initialized (level=${logger.getLevelName()})`);
  HA.register('logger', logger);
})(window.HA);
