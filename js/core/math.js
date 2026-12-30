/* ==========================================================================
   G0887: Harpoon Archimedes — js/core/math.js
   Pure deterministic math, geometry, angle wrapping & Mulberry32 PRNG helpers.
   ========================================================================== */
'use strict';

(function (HA) {
  const TAU = Math.PI * 2;
  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;

  function clamp(val, min, max) {
    if (Number.isNaN(val)) return min;
    return val < min ? min : val > max ? max : val;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function inverseLerp(a, b, val) {
    if (b === a) return 0;
    return clamp((val - a) / (b - a), 0, 1);
  }

  function damp(cur, target, lambda, dt) {
    return lerp(cur, target, 1 - Math.exp(-lambda * dt));
  }

  /**
   * Wrap an angle in radians to (-PI, PI].
   */
  function wrapAngle(rad) {
    let a = (rad + Math.PI) % TAU;
    if (a < 0) a += TAU;
    return a - Math.PI;
  }

  /**
   * Shortest signed angle delta from a -> b in (-PI, PI].
   */
  function angleDiff(a, b) {
    return wrapAngle(b - a);
  }

  function degToRad(deg) {
    return deg * DEG_TO_RAD;
  }

  function radToDeg(rad) {
    return rad * RAD_TO_DEG;
  }

  function distSq(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return dx * dx + dy * dy;
  }

  function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  function pointInCircle(px, py, cx, cy, r) {
    return distSq(px, py, cx, cy) <= r * r;
  }

  function pointInRect(px, py, x, y, w, h) {
    return px >= x && px <= x + w && py >= y && py <= y + h;
  }

  /**
   * Check whether point (px, py) falls inside a spotlight cone.
   */
  function pointInCone(px, py, ox, oy, dirRad, halfSpreadRad, reach) {
    const dx = px - ox;
    const dy = py - oy;
    if (dx * dx + dy * dy > reach * reach) {
      return false;
    }
    if (dx === 0 && dy === 0) {
      return true;
    }
    const pointAngle = Math.atan2(dy, dx);
    return Math.abs(angleDiff(dirRad, pointAngle)) <= halfSpreadRad;
  }

  /**
   * Deterministic Mulberry32 PRNG.
   */
  function createRng(seed) {
    let s = (seed >>> 0) || 1;
    return function next() {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function formatTimeMMSS(sec) {
    const clamped = Math.max(0, Math.ceil(sec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function formatMs(ms) {
    return `${Math.max(0, ms).toFixed(1)} ms`;
  }

  HA.register('math', Object.freeze({
    TAU,
    DEG_TO_RAD,
    RAD_TO_DEG,
    clamp,
    lerp,
    inverseLerp,
    damp,
    wrapAngle,
    angleDiff,
    degToRad,
    radToDeg,
    distSq,
    dist,
    pointInCircle,
    pointInRect,
    pointInCone,
    createRng,
    formatTimeMMSS,
    formatMs
  }));
})(window.HA);
