/* ==========================================================================
   G0887: Harpoon Archimedes — js/levels/level-01.js
   Level 1: Calm Shallows — Guided single-screw tutorial stage.
   ========================================================================== */
'use strict';

(function (HA) {
  HA.register('level-01', Object.freeze({
    id: 1,
    code: 'L1',
    title: 'Calm Shallows',
    subtitle: 'Anchor your first Archimedes screw and lift 6 clean cloud-water parcels.',
    physicsTag: 'Helix Pitch',
    codexId: 1,
    timeLimit: 150,
    spareSpools: 5,
    darknessAlpha: 0.38,
    isCampaignFinale: false,
    turret: { x: 640, y: 585 },
    wells: [
      { id: 'well-main', label: 'Cloud Well', x: 325, y: 522, width: 128, queueCap: 5, refillSec: 2.1, brineRatio: 0 }
    ],
    cisterns: [
      { id: 'cistern-a', label: 'Cistern A', x: 825, y: 392, width: 96, height: 128, quota: 6, bonusStart: false }
    ],
    screws: [
      {
        id: 's1',
        label: 'Main Screw',
        x: 385,
        y: 495,
        angleDeg: 28,
        length: 270,
        pitch: 54,
        radius: 23,
        intakeSourceId: 'well-main',
        outletTargetId: 'cistern-a',
        startsTethered: true
      }
    ],
    spotlights: [
      { id: 'beacon-1', originX: 640, originY: 44, mode: 'pingpong', baseAngleDeg: 90, amplitudeDeg: 40, speed: 0.22, spreadDeg: 72, reach: 900, tintAlpha: 0.09 }
    ],
    headlamp: { enabled: false },
    flare: { charges: 0, duration: 3.5, cooldown: 22 },
    lightning: { enabled: false },
    eclipse: { enabled: false },
    gust: { enabled: false },
    dockMotion: { bobAmp: 0, bobPeriod: 10, tiltAmpDeg: 0, tiltPeriod: 12 },
    shutterCycle: { enabled: false },
    tutorialSteps: [
      { trigger: 'anchored', label: '1/4', text: 'Press Space or click the brass screw hub to anchor your winch harpoon.' },
      { trigger: 'rotated', label: '2/4', targetRev: 1.0, text: 'Hold D / → (or drag the crank clockwise) to rotate the helix and lift water.' },
      { trigger: 'parcel_halfway', label: '3/4', text: 'Each full turn advances water pockets forward by one helix pitch (54 px).' },
      { trigger: 'delivered_count', label: '4/4', target: 1, text: 'Keep a smooth pace to fill Cistern A (6 parcels). Ease off if cable glows amber!' }
    ],
    physicsInsight: Object.freeze({
      title: 'Helix Pitch & Vertical Lift',
      formula: 'Δs = (p / 2π) · φ',
      body: 'Every full revolution (2π rad) of an Archimedes screw advances trapped water forward along the barrel by exactly one pitch (p). Tilted near 30°, gravity traps parcels cleanly inside each rotating pocket.'
    })
  }));
})(window.HA);
