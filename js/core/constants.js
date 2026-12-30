/* ==========================================================================
   G0887: Harpoon Archimedes — js/core/constants.js
   Centralized frozen configuration matching css/00-tokens.css and game spec.
   ========================================================================== */
'use strict';

(function (HA) {
  const CONSTANTS = Object.freeze({
    GAME_ID: 'G0887',
    GAME_TITLE: 'Harpoon Archimedes',
    VERSION: '1.0.0',

    // Logical stage space (16:9)
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    MAX_DPR: 2.0,

    // Fixed-timestep simulation
    FIXED_DT: 1 / 60,
    MAX_FRAME_DT: 0.05,
    MAX_STEPS_PER_FRAME: 5,

    // Persistence
    SAVE_KEY: 'ha_save_v1',
    SCHEMA_VERSION: 1,
    LEVEL_COUNT: 5,

    // Archimedes Screw Physics
    SCREW: Object.freeze({
      MAX_OMEGA: 12.56637,       // 2.0 rev/s (rad/s)
      MIN_PICKUP_OMEGA: 0.35,    // minimum forward rad/s to trap a parcel
      MIN_PURGE_OMEGA: -0.25,    // minimum reverse rad/s to eject purge
      DRIVE_ACCEL: 24.0,         // rad/s^2 from keyboard input
      DRAG_COEFF: 3.2,           // viscous coast damping (s^-1)
      LOAD_TORQUE_K: 0.95,       // gravity load factor per carried parcel
      OPTIMAL_ANGLE_DEG: 32,     // peak Archimedes efficiency angle
      MIN_CHAMBER_SPACING: 0.72, // fraction of pitch between trapped parcels
      PURGE_EXIT_S: -6,          // axial distance where reverse parcel ejects
      POCKET_AREA: 18.0,         // nominal pocket cross-section for Q readout
      CRANK_GRAB_PAD: 30,        // extra px around crank wheel for pointer drag
      DEFAULT_CRANK_R: 28
    }),

    // Water & Brine Parcels
    PARCEL: Object.freeze({
      CLEAN_R: 13,
      BRINE_R: 14,
      MAX_AGE_SEC: 18,
      GRAVITY: 620,
      REFILL_INTERVAL_SEC: 2.15,
      MID_BASIN_LEAK_DELAY: 8.0,
      MID_BASIN_LEAK_RATE: 0.14
    }),

    // Winch-Tether Cable Tension
    CABLE: Object.freeze({
      WARN_THRESHOLD: 55,
      CRIT_THRESHOLD: 80,
      SNAP_THRESHOLD: 100,
      GRACE_SEC: 0.22,           // continuous time at 100% before snapping
      RELAX_RATE: 22.0,          // tension drop per second when below idle rpm
      FRAY_FLOOR: 8.0,           // minimum residual tension on fatigued cable
      FATIGUE_START: 78,
      FATIGUE_RATE: 0.08,        // fatigue per second when stressed
      IDLE_OMEGA_RATIO: 0.45,
      SPLICE_ARC_DEG: 28,        // half-width of green sweet-spot arc
      SPLICE_SPEED_RAD: 3.2,     // cursor angular speed (rad/s)
      BACKUP_SPLICE_SEC: 1.4     // guaranteed fallback splice duration
    }),

    // Spotlight & Visibility
    LIGHT: Object.freeze({
      MAX_DARKNESS_ALPHA: 0.78,
      FLARE_DURATION_SEC: 3.5,
      LIGHTNING_DURATION_SEC: 0.65,
      HEADLAMP_HALF_SPREAD_DEG: 11,
      HEADLAMP_REACH: 460,
      LANTERN_HALO_R: 50
    }),

    // Scoring & Grades
    SCORING: Object.freeze({
      PARCEL_BASE: 100,
      SHUTTER_BONUS_MULT: 2.0,
      BRINE_PURGE_BONUS: 60,
      CRISP_SPLICE_BONUS: 75,
      CONTAMINATION_PENALTY: 50,
      TIME_BONUS_PER_SEC: 10,
      ZERO_SNAP_BONUS: 300,
      SPARE_SPOOL_BONUS: 80,
      STREAK_TIERS: Object.freeze([
        Object.freeze({ min: 10, mult: 2.0 }),
        Object.freeze({ min: 6, mult: 1.5 }),
        Object.freeze({ min: 3, mult: 1.25 }),
        Object.freeze({ min: 0, mult: 1.0 })
      ])
    }),

    // FX pooling
    FX: Object.freeze({
      MAX_PARTICLES: 260,
      MAX_FLOATING_TEXTS: 36
    }),

    // Palette synced with css/00-tokens.css
    COLORS: Object.freeze({
      SKY_DEEP: '#081224',
      SKY_ZENITH: '#0E1B33',
      SKY_HORIZON: '#244166',
      CLOUD_MIST: '#9EC0DF',
      WHALE_HULL: '#2B3B52',
      WHALE_HULL_DARK: '#1A273B',
      BRASS_PRIMARY: '#D4A24C',
      BRASS_LIGHT: '#F4D285',
      BRASS_DARK: '#7A551F',
      WATER_CYAN: '#38BDF8',
      WATER_LIGHT: '#7DD3FC',
      WATER_DEEP: '#0284C7',
      BRINE_AMBER: '#D97706',
      BRINE_DARK: '#92400E',
      LIGHT_WARM: '#FFF3C4',
      CABLE_SAFE: '#2DD4BF',
      CABLE_WARN: '#F59E0B',
      CABLE_CRIT: '#EF4444',
      STATE_OK: '#10B981',
      TEXT_MAIN: '#F1F5F9',
      TEXT_MUTED: '#94A3B8'
    }),

    // Key bindings
    KEYS: Object.freeze({
      ROTATE_FWD: Object.freeze(['KeyD', 'ArrowRight', 'KeyE']),
      ROTATE_REV: Object.freeze(['KeyA', 'ArrowLeft', 'KeyQ']),
      AIM_UP: Object.freeze(['KeyW', 'ArrowUp']),
      AIM_DOWN: Object.freeze(['KeyS', 'ArrowDown']),
      ACTION: Object.freeze(['Space', 'Enter']),
      SCREW_1: 'Digit1',
      SCREW_2: 'Digit2',
      SCREW_3: 'Digit3',
      SCREW_CYCLE: 'Tab',
      DIVERTER: 'KeyG',
      FLARE: 'KeyF',
      PAUSE: Object.freeze(['Escape', 'KeyP']),
      RETRY: 'KeyR',
      MUTE: 'KeyM',
      DIAG: Object.freeze(['Backquote', 'F3'])
    })
  });

  HA.register('constants', CONSTANTS);
})(window.HA);
