/* ==========================================================================
   G0887: Harpoon Archimedes — js/physics/parcel-physics.js
   Clean water & spiky brine debris transport, launch arcs & reverse purging.
   ========================================================================== */
'use strict';

(function (HA) {
  const C = HA.require('constants');
  const math = HA.require('math');
  const screwKin = HA.require('screw-kinematics');
  const logger = HA.require('logger');
  const events = HA.require('events');

  function makeParcel(world, type, x, y, sourceId) {
    world.parcelSeq += 1;
    return {
      id: world.parcelSeq,
      type, // 'clean' | 'brine'
      state: 'WELL_WAITING', // 'WELL_WAITING' | 'IN_SCREW' | 'AIRBORNE_OUT' | 'PURGING'
      sourceId: sourceId || null,
      screwId: null,
      targetId: null,
      s: 0,
      x,
      y,
      vx: 0,
      vy: 0,
      r: type === 'brine' ? C.PARCEL.BRINE_R : C.PARCEL.CLEAN_R,
      age: 0,
      spin: 0,
      bobPhase: (world.parcelSeq * 1.13) % math.TAU
    };
  }

  function findSourceById(world, id) {
    for (let i = 0; i < world.wells.length; i += 1) {
      if (world.wells[i].id === id) return { kind: 'well', obj: world.wells[i] };
    }
    if (world.midBasin && world.midBasin.id === id) {
      return { kind: 'midBasin', obj: world.midBasin };
    }
    if (world.diverter && world.diverter.id === id) {
      return { kind: 'diverter', obj: world.diverter };
    }
    return null;
  }

  function resolveTargetPoint(world, targetId) {
    for (let i = 0; i < world.cisterns.length; i += 1) {
      const c = world.cisterns[i];
      if (c.id === targetId) return { kind: 'cistern', obj: c, x: c.x, y: c.y - c.height * 0.42 };
    }
    if (world.midBasin && world.midBasin.id === targetId) {
      return { kind: 'midBasin', obj: world.midBasin, x: world.midBasin.x, y: world.midBasin.y - 12 };
    }
    if (world.diverter && world.diverter.id === targetId) {
      return { kind: 'diverter', obj: world.diverter, x: world.diverter.x, y: world.diverter.y - 8 };
    }
    return null;
  }

  function chooseParcelType(world, well) {
    const ratio = well.brineRatio || 0;
    if (ratio <= 0 || !world.rng) return 'clean';
    // Guarantee clean parcels on the very first 2 pickups of a level for fair pacing.
    if (world.parcelSeq < 2) return 'clean';
    return world.rng() < ratio ? 'brine' : 'clean';
  }

  function refillSourceQueues(world, dt) {
    for (let i = 0; i < world.wells.length; i += 1) {
      const well = world.wells[i];
      const maxQueue = well.queueCap || 5;
      if (well.queue.length >= maxQueue) continue;

      const timer = (world.refillTimers[well.id] || 0) + dt;
      const interval = well.refillSec || C.PARCEL.REFILL_INTERVAL_SEC;
      if (timer >= interval) {
        world.refillTimers[well.id] = timer - interval;
        const type = chooseParcelType(world, well);
        const offset = (well.queue.length - 1) * 18;
        const parcel = makeParcel(world, type, well.x + offset, well.y - 6, well.id);
        well.queue.push(parcel);
        events.emit(events.EVENTS.PARCEL_SPAWNED, { parcelId: parcel.id, type, sourceId: well.id });
      } else {
        world.refillTimers[well.id] = timer;
      }
    }
  }

  function hasParcelNearIntake(world, screw) {
    const minDist = screw.pitch * C.SCREW.MIN_CHAMBER_SPACING;
    for (let i = 0; i < world.parcels.length; i += 1) {
      const p = world.parcels[i];
      if (p.state === 'IN_SCREW' && p.screwId === screw.id && p.s < minDist) {
        return true;
      }
    }
    return false;
  }

  function tryPickupFromSource(world, screw) {
    if (screw.omega < C.SCREW.MIN_PICKUP_OMEGA) return;
    if (!screw.isTethered) return;
    if (hasParcelNearIntake(world, screw)) return;

    const src = findSourceById(world, screw.intakeSourceId);
    if (!src) return;

    // For L4-L5 diverter branches, only feed the active selected branch.
    let parcel = null;
    if (src.kind === 'well' || src.kind === 'midBasin') {
      if (src.obj.queue.length > 0) {
        parcel = src.obj.queue.shift();
        if (src.kind === 'midBasin') {
          src.obj.idleSec = 0;
        }
      }
    } else if (src.kind === 'diverter') {
      const branchQueue = src.obj.branchQueues && src.obj.branchQueues[screw.id];
      if (branchQueue && branchQueue.length > 0) {
        parcel = branchQueue.shift();
      }
    }

    if (!parcel) return;

    parcel.state = 'IN_SCREW';
    parcel.screwId = screw.id;
    parcel.s = 2;
    parcel.age = 0;
    const pos = screwKin.getBarrelPoint(screw, parcel.s, 0);
    parcel.x = pos.x;
    parcel.y = pos.y;
    world.parcels.push(parcel);

    events.emit(events.EVENTS.PARCEL_TRAPPED, {
      parcelId: parcel.id,
      type: parcel.type,
      screwId: screw.id
    });
  }

  function launchAirborne(parcel, startX, startY, targetId, targetPos) {
    parcel.state = 'AIRBORNE_OUT';
    parcel.targetId = targetId;
    parcel.x = startX;
    parcel.y = startY;
    parcel.age = 0;

    // Compute clean ballistic arc hitting targetPos in ~0.46 s.
    const flightT = 0.46;
    parcel.vx = (targetPos.x - startX) / flightT;
    parcel.vy = (targetPos.y - startY - 0.5 * C.PARCEL.GRAVITY * flightT * flightT) / flightT;
    parcel.flightRemaining = flightT;
  }

  function returnCleanParcelToWell(world, parcel, screw) {
    const src = findSourceById(world, screw.intakeSourceId);
    if (src && (src.kind === 'well' || src.kind === 'midBasin')) {
      parcel.state = 'WELL_WAITING';
      parcel.screwId = null;
      parcel.s = 0;
      parcel.x = src.obj.x;
      parcel.y = src.obj.y - 6;
      src.obj.queue.unshift(parcel);
    }
  }

  function routeArrival(world, parcel, target, handlers) {
    if (target.kind === 'cistern') {
      if (handlers && handlers.onCisternArrival) {
        handlers.onCisternArrival(target.obj, parcel);
      }
      return;
    }

    if (target.kind === 'midBasin') {
      const basin = target.obj;
      parcel.state = 'WELL_WAITING';
      parcel.screwId = null;
      parcel.s = 0;
      parcel.x = basin.x + ((basin.queue.length % 3) - 1) * 14;
      parcel.y = basin.y - 8;
      if (basin.queue.length < (basin.cap || 8)) {
        basin.queue.push(parcel);
      } else {
        // Gentle overflow feedback: clean waits/drops oldest brine if present.
        const brineIdx = basin.queue.findIndex((p) => p.type === 'brine');
        if (brineIdx !== -1) basin.queue.splice(brineIdx, 1);
        basin.queue.push(parcel);
      }
      return;
    }

    if (target.kind === 'diverter') {
      const div = target.obj;
      const destScrewId = div.routes[div.activeIndex];
      if (!div.branchQueues[destScrewId]) {
        div.branchQueues[destScrewId] = [];
      }
      const bq = div.branchQueues[destScrewId];
      parcel.state = 'WELL_WAITING';
      parcel.screwId = null;
      parcel.s = 0;
      parcel.x = div.x;
      parcel.y = div.y - 6;
      if (bq.length < (div.branchCap || 6)) {
        bq.push(parcel);
      } else {
        bq.push(parcel);
      }
      logger.debug('PARCEL', `Diverter routed ${parcel.type} parcel #${parcel.id} -> ${destScrewId}`);
    }
  }

  function stepParcels(world, dt, handlers) {
    refillSourceQueues(world, dt);

    // Update screw load counts fresh every tick.
    const screwById = {};
    for (let i = 0; i < world.screws.length; i += 1) {
      world.screws[i].loadCount = 0;
      screwById[world.screws[i].id] = world.screws[i];
      tryPickupFromSource(world, world.screws[i]);
    }

    // Advance existing parcels in reverse so removals are safe.
    for (let i = world.parcels.length - 1; i >= 0; i -= 1) {
      const p = world.parcels[i];
      p.age += dt;
      p.spin += dt * (p.type === 'brine' ? 2.4 : 1.1);

      if (p.age > C.PARCEL.MAX_AGE_SEC || p.y > C.LOGICAL_HEIGHT + 90 || p.x < -80 || p.x > C.LOGICAL_WIDTH + 80) {
        world.parcels.splice(i, 1);
        continue;
      }

      if (p.state === 'IN_SCREW') {
        const screw = screwById[p.screwId];
        if (!screw) {
          world.parcels.splice(i, 1);
          continue;
        }
        screw.loadCount += 1;

        const ds = (screw.pitch / math.TAU) * screw.omega * dt;
        p.s += ds;

        // Subtle visual helix wave riding the bottom trough.
        const helixWave = Math.sin(screw.phi + (p.s / screw.pitch) * math.TAU) * 4.5;
        const pos = screwKin.getBarrelPoint(screw, Math.max(0, p.s), helixWave);
        p.x = pos.x;
        p.y = pos.y;

        // Forward exit at outlet!
        if (p.s >= screw.length) {
          const target = resolveTargetPoint(world, screw.outletTargetId);
          if (target) {
            launchAirborne(p, screw.outletWorld.x, screw.outletWorld.y, screw.outletTargetId, target);
          } else {
            world.parcels.splice(i, 1);
          }
          continue;
        }

        // Reverse purge at intake!
        if (screw.omega <= C.SCREW.MIN_PURGE_OMEGA && p.s <= C.SCREW.PURGE_EXIT_S) {
          if (p.type === 'brine') {
            p.state = 'PURGING';
            p.x = screw.purgeWorld.x;
            p.y = screw.purgeWorld.y;
            p.vx = -40;
            p.vy = 110;
            p.age = 0;
            if (handlers && handlers.onBrinePurged) {
              handlers.onBrinePurged(p);
            }
            events.emit(events.EVENTS.PARCEL_PURGED, { parcelId: p.id, screwId: screw.id, x: p.x, y: p.y });
          } else {
            // Return clean parcel harmlessly to intake pool.
            world.parcels.splice(i, 1);
            returnCleanParcelToWell(world, p, screw);
          }
        }
      } else if (p.state === 'AIRBORNE_OUT') {
        p.vy += C.PARCEL.GRAVITY * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.flightRemaining -= dt;
        if (p.flightRemaining <= 0) {
          const target = resolveTargetPoint(world, p.targetId);
          world.parcels.splice(i, 1);
          if (target) {
            routeArrival(world, p, target, handlers);
          }
        }
      } else if (p.state === 'PURGING') {
        p.vy += C.PARCEL.GRAVITY * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > C.LOGICAL_HEIGHT + 40) {
          world.parcels.splice(i, 1);
        }
      }
    }

    // Gentle idle leak on Level 3 mid-basin (never negative).
    if (world.midBasin && world.midBasin.queue.length > 0) {
      world.midBasin.idleSec = (world.midBasin.idleSec || 0) + dt;
      if (world.midBasin.idleSec > C.PARCEL.MID_BASIN_LEAK_DELAY) {
        world.midBasin.leakAccum = (world.midBasin.leakAccum || 0) + C.PARCEL.MID_BASIN_LEAK_RATE * dt;
        if (world.midBasin.leakAccum >= 1) {
          world.midBasin.leakAccum -= 1;
          world.midBasin.queue.pop();
        }
      }
    }
  }

  HA.register('parcel-physics', {
    makeParcel,
    stepParcels
  });
})(window.HA);
