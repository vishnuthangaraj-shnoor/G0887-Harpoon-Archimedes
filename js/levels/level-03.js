/* ==========================================================================
   G0887: Harpoon Archimedes — js/levels/level-03.js
   Level 3: Gale Winchway — 2-stage cascade, dual beams, gusts & splice drills.
   ========================================================================== */
'use strict';

(function (HA) {
  HA.register('level-03', Object.freeze({
    id: 3,
    code: 'L3',
    title: 'Gale Winchway',
    subtitle: 'Cascade 14 parcels through a mid surge basin while riding high-altitude wind gusts.',
    physicsTag: 'Cable Stress',
    codexId: 3,
    timeLimit: 180,
    spareSpools: 4,
    darknessAlpha: 0.68,
    isCampaignFinale: false,
    turret: { x: 640, y: 605 },
    wells: [
      { id: 'well-low', label: 'Cloud Well', x: 220, y: 542, width: 124, queueCap: 6, refillSec: 1.85, brineRatio: 0 }
    ],
    midBasin: {
      id: 'mid-surge',
      label: 'Surge Basin',
      x: 580,
      y: 392,
      width: 112,
      cap: 8
    },
    cisterns: [
      { id: 'cistern-high', label: 'High Cistern', x: 1020, y: 295, width: 98, height: 132, quota: 14, bonusStart: false }
    ],
    screws: [
      {
        id: 's1',
        label: 'Lower Stage',
        x: 268,
        y: 515,
        angleDeg: 35,
        length: 265,
        pitch: 46,
        radius: 22,
        intakeSourceId: 'well-low',
        outletTargetId: 'mid-surge',
        startsTethered: true
      },
      {
        id: 's2',
        label: 'Upper Stage',
        x: 625,
        y: 382,
        angleDeg: 38,
        length: 265,
        pitch: 46,
        radius: 22,
        intakeSourceId: 'mid-surge',
        outletTargetId: 'cistern-high',
        startsTethered: true
      }
    ],
    spotlights: [
      { id: 'beacon-a', originX: 460, originY: 42, mode: 'pingpong', baseAngleDeg: 92, amplitudeDeg: 52, speed: 0.62, phase: 0, spreadDeg: 42, reach: 920, tintAlpha: 0.09 },
      { id: 'beacon-b', originX: 840, originY: 42, mode: 'pingpong', baseAngleDeg: 88, amplitudeDeg: 46, speed: -0.48, phase: 1.1, spreadDeg: 32, reach: 900, tintAlpha: 0.08 }
    ],
    headlamp: { enabled: false },
    flare: { charges: 3, duration: 3.5, cooldown: 20 },
    lightning: { enabled: true, interval: 18 },
    eclipse: { enabled: false },
    gust: { enabled: true, firstAt: 16, interval: 18, duration: 3.5, strength: 34 },
    dockMotion: { bobAmp: 6, bobPeriod: 8.5, tiltAmpDeg: 0, tiltPeriod: 11 },
    shutterCycle: { enabled: false },
    tutorialSteps: [
      { trigger: 'snapped_once', label: 'SPLICE', text: 'If a cable snaps in a gale, press Space / click on the green arc to execute a Crisp Splice!' }
    ],
    physicsInsight: Object.freeze({
      title: 'Staged Head & Cable Tension',
      formula: 'T ∝ ω² · sin(θ) + F_gust',
      body: 'Lifting water in two shorter stages prevents steep screws from overloading a single cable. Quadratic drag and tension rise steeply at top speed — feathering RPM during gusts preserves spools.'
    })
  }));
})(window.HA);
