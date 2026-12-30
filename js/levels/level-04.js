/* ==========================================================================
   G0887: Harpoon Archimedes — js/levels/level-04.js
   Level 4: Leviathan Drift — Breathing whale dock, diverter & brine purging.
   ========================================================================== */
'use strict';

(function (HA) {
  HA.register('level-04', Object.freeze({
    id: 4,
    code: 'L4',
    title: 'Leviathan Drift',
    subtitle: 'Ride the breathing sky-whale dock, flip the diverter valve, and reverse-purge spiky brine debris.',
    physicsTag: 'Reverse Purge',
    codexId: 4,
    timeLimit: 195,
    spareSpools: 4,
    darknessAlpha: 0.74,
    isCampaignFinale: false,
    turret: { x: 640, y: 605 },
    wells: [
      { id: 'well-brine', label: 'Salt Well', x: 205, y: 560, width: 128, queueCap: 6, refillSec: 1.75, brineRatio: 0.25 }
    ],
    diverter: {
      id: 'div-main',
      x: 640,
      y: 446,
      routes: ['s2', 's3'],
      routeLabels: ['Port Press.', 'Stbd Res.'],
      branchCap: 6
    },
    cisterns: [
      { id: 'cistern-p', label: 'Press. A', x: 215, y: 315, width: 92, height: 126, quota: 8, bonusStart: false },
      { id: 'cistern-r', label: 'Reserve B', x: 1065, y: 315, width: 92, height: 126, quota: 8, bonusStart: false }
    ],
    screws: [
      {
        id: 's1',
        label: 'Feed Screw',
        x: 258,
        y: 545,
        angleDeg: 22,
        length: 275,
        pitch: 44,
        radius: 22,
        intakeSourceId: 'well-brine',
        outletTargetId: 'div-main',
        startsTethered: true
      },
      {
        id: 's2',
        label: 'Port Upper',
        x: 575,
        y: 416,
        angleDeg: 144,
        length: 250,
        pitch: 44,
        radius: 22,
        intakeSourceId: 'div-main',
        outletTargetId: 'cistern-p',
        startsTethered: true
      },
      {
        id: 's3',
        label: 'Stbd Upper',
        x: 705,
        y: 416,
        angleDeg: 36,
        length: 250,
        pitch: 44,
        radius: 22,
        intakeSourceId: 'div-main',
        outletTargetId: 'cistern-r',
        startsTethered: true
      }
    ],
    spotlights: [
      { id: 'beacon-1', originX: 640, originY: 42, mode: 'pingpong', baseAngleDeg: 90, amplitudeDeg: 62, speed: 0.78, spreadDeg: 38, reach: 940, tintAlpha: 0.1 }
    ],
    headlamp: { enabled: true, halfSpreadDeg: 11, reach: 480 },
    flare: { charges: 3, duration: 3.5, cooldown: 18 },
    lightning: { enabled: false },
    eclipse: { enabled: false },
    gust: { enabled: true, firstAt: 15, interval: 16, duration: 4.0, strength: 38 },
    dockMotion: { bobAmp: 10, bobPeriod: 8, tiltAmpDeg: 3, tiltPeriod: 11 },
    shutterCycle: { enabled: false },
    tutorialSteps: [
      { trigger: 'diverter_toggled', label: 'VALVE', text: 'Press G (or click the brass diverter valve) to route lifted parcels to Reserve B. Hold A/← to purge spiky brine!' }
    ],
    physicsInsight: Object.freeze({
      title: 'Reversible Helical Transport',
      formula: 'sgn(Δs) = sgn(ω)',
      body: 'Because the Archimedes screw is kinematically symmetric, reversing rotation (−ω) cleanly drives debris backward down the trough without harming clean water stored below.'
    })
  }));
})(window.HA);
