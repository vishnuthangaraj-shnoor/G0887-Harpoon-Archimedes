/* ==========================================================================
   G0887: Harpoon Archimedes — js/levels/level-05.js
   Level 5: Crown of the Sky-Whale — Grand 3-cistern shuttered finale.
   ========================================================================== */
'use strict';

(function (HA) {
  HA.register('level-05', Object.freeze({
    id: 5,
    code: 'L5',
    title: 'Crown of the Sky-Whale',
    subtitle: 'Master squalls, eclipse dimming, brine purging, and 3 rotating crown shutters to complete the expedition.',
    physicsTag: 'Full Mastery',
    codexId: 5,
    timeLimit: 220,
    spareSpools: 5,
    darknessAlpha: 0.78,
    isCampaignFinale: true,
    turret: { x: 640, y: 610 },
    wells: [
      { id: 'well-sea', label: 'Crown Sea', x: 640, y: 556, width: 480, queueCap: 8, refillSec: 1.45, brineRatio: 0.30 }
    ],
    cisterns: [
      { id: 'cistern-port', label: 'Port', x: 145, y: 345, width: 88, height: 124, quota: 7, bonusStart: true },
      { id: 'cistern-crown', label: 'Crown', x: 640, y: 262, width: 92, height: 128, quota: 7, bonusStart: false },
      { id: 'cistern-stbd', label: 'Starboard', x: 1135, y: 345, width: 88, height: 124, quota: 7, bonusStart: false }
    ],
    screws: [
      {
        id: 's1',
        label: 'Port Lift',
        x: 430,
        y: 505,
        angleDeg: 142,
        length: 270,
        pitch: 42,
        radius: 22,
        intakeSourceId: 'well-sea',
        outletTargetId: 'cistern-port',
        startsTethered: true
      },
      {
        id: 's2',
        label: 'Crown Lift',
        x: 575,
        y: 488,
        angleDeg: 52,
        length: 245,
        pitch: 42,
        radius: 22,
        intakeSourceId: 'well-sea',
        outletTargetId: 'cistern-crown',
        startsTethered: true
      },
      {
        id: 's3',
        label: 'Stbd Lift',
        x: 850,
        y: 505,
        angleDeg: 38,
        length: 270,
        pitch: 42,
        radius: 22,
        intakeSourceId: 'well-sea',
        outletTargetId: 'cistern-stbd',
        startsTethered: true
      }
    ],
    spotlights: [
      { id: 'beacon-crown', originX: 640, originY: 36, mode: 'pingpong', baseAngleDeg: 90, amplitudeDeg: 66, speed: 0.95, spreadDeg: 34, reach: 960, tintAlpha: 0.1 }
    ],
    headlamp: { enabled: true, halfSpreadDeg: 11, reach: 500 },
    flare: { charges: 4, duration: 3.5, cooldown: 16 },
    lightning: { enabled: false },
    eclipse: { enabled: true, period: 18 },
    gust: { enabled: true, firstAt: 13, interval: 14, duration: 4.0, strength: 42 },
    dockMotion: { bobAmp: 12, bobPeriod: 7.5, tiltAmpDeg: 4, tiltPeriod: 10 },
    shutterCycle: { enabled: true, interval: 14 },
    tutorialSteps: [],
    physicsInsight: Object.freeze({
      title: 'Coupled Mechanical Systems Mastery',
      formula: 'P_total = Σ (ρ · g · Q_i · H_i) / η_i',
      body: 'Across all three sky-whale docks, optimal hydraulic power balances lift height (H), volumetric flow (Q), inclination efficiency (η), and dynamic structural tension under shifting external squalls.'
    })
  }));
})(window.HA);
