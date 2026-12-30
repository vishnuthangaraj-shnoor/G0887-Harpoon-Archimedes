/* ==========================================================================
   G0887: Harpoon Archimedes — js/levels/level-02.js
   Level 2: Split Current — Dual V-split lanes, rotating cone & Flare intro.
   ========================================================================== */
'use strict';

(function (HA) {
  HA.register('level-02', Object.freeze({
    id: 2,
    code: 'L2',
    title: 'Split Current',
    subtitle: 'Balance twin angled screws feeding Port and Starboard cisterns under a sweeping beam.',
    physicsTag: 'Dual Flow',
    codexId: 2,
    timeLimit: 165,
    spareSpools: 4,
    darknessAlpha: 0.58,
    isCampaignFinale: false,
    turret: { x: 640, y: 600 },
    wells: [
      { id: 'well-center', label: 'Central Well', x: 640, y: 536, width: 156, queueCap: 6, refillSec: 1.9, brineRatio: 0 }
    ],
    cisterns: [
      { id: 'cistern-a', label: 'Port A', x: 210, y: 392, width: 92, height: 126, quota: 6, bonusStart: false },
      { id: 'cistern-b', label: 'Stbd B', x: 1070, y: 392, width: 92, height: 126, quota: 6, bonusStart: false }
    ],
    screws: [
      {
        id: 's1',
        label: 'Port Screw',
        x: 565,
        y: 500,
        angleDeg: 148,
        length: 260,
        pitch: 48,
        radius: 22,
        intakeSourceId: 'well-center',
        outletTargetId: 'cistern-a',
        startsTethered: true
      },
      {
        id: 's2',
        label: 'Stbd Screw',
        x: 715,
        y: 500,
        angleDeg: 32,
        length: 260,
        pitch: 48,
        radius: 22,
        intakeSourceId: 'well-center',
        outletTargetId: 'cistern-b',
        startsTethered: true
      }
    ],
    spotlights: [
      { id: 'beacon-1', originX: 640, originY: 42, mode: 'pingpong', baseAngleDeg: 90, amplitudeDeg: 58, speed: 0.55, spreadDeg: 52, reach: 920, tintAlpha: 0.1 }
    ],
    headlamp: { enabled: false },
    flare: { charges: 2, duration: 3.5, cooldown: 22 },
    lightning: { enabled: false },
    eclipse: { enabled: false },
    gust: { enabled: true, firstAt: 22, interval: 22, duration: 3.0, strength: 22 },
    dockMotion: { bobAmp: 4, bobPeriod: 9, tiltAmpDeg: 0, tiltPeriod: 12 },
    shutterCycle: { enabled: false },
    tutorialSteps: [
      { trigger: 'screw_switched', label: 'TIP 1', text: 'Press Tab or 1 / 2 to jump the harpoon tether between Port and Starboard screws.' },
      { trigger: 'flare_used', label: 'TIP 2', text: 'Press F to ignite a Flare Beacon when the sweeping cone leaves your active lane dark.' }
    ],
    physicsInsight: Object.freeze({
      title: 'Flow Continuity & Optimal Angle',
      formula: 'Q = (ω / 2π) · A · p · η(θ)',
      body: 'Splitting one supply across two screws halves the risk of stalling while doubling peak throughput. Both screws sit right at 32° — maximizing the balance between lift height and pocket capacity.'
    })
  }));
})(window.HA);
