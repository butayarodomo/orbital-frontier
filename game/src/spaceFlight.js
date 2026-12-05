// Deep-space navigation, inertial spacecraft physics, orbital positioning, asteroid hazards, and autopilot routing.

import { SHIP_TUNING, SPACE_RADIUS } from './config.js';
import { PLANET_DEFS, SPACE_ANOMALIES, STAR_DEF } from './starSystemData.js';
import { applyHazardDamage } from './resourceEconomy.js';

function normalizeAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createSpaceWorld(rng) {
  const planets = PLANET_DEFS.map((def) => ({
    ...def,
    angle: def.initialAngle,
    x: Math.cos(def.initialAngle) * def.orbitRadius,
    y: Math.sin(def.initialAngle) * def.orbitRadius,
    scanned: def.id === 'helios-4',
    visited: false,
    collectedSites: 0,
    totalSites: def.id === 'silent-archive' ? 4 : 6,
    moons: def.moons.map((m) => ({ ...m })),
  }));

  const anomalies = SPACE_ANOMALIES.map((a) => ({
    ...a,
    x: Math.cos(a.angle) * a.orbitRadius,
    y: Math.sin(a.angle) * a.orbitRadius,
    scanned: false,
    salvaged: false,
  }));

  const asteroids = [];
  for (let i = 0; i < 68; i += 1) {
    const band = i < 42 ? 1050 + rng() * 145 : 1620 + rng() * 170;
    const angle = (i / (i < 42 ? 42 : 26)) * Math.PI * 2 + (rng() - 0.5) * 0.22;
    const speed = (0.008 + rng() * 0.006) * (i % 2 === 0 ? 1 : 0.85);
    asteroids.push({
      id: i,
      orbitRadius: band,
      angle,
      orbitSpeed: speed,
      radius: 7 + rng() * 13,
      rot: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 0.9,
      x: Math.cos(angle) * band,
      y: Math.sin(angle) * band,
      verts: Array.from({ length: 7 }, () => 0.68 + rng() * 0.45),
      rich: i % 5 === 0,
      mined: false,
    });
  }

  const ship = {
    x: 340,
    y: -175,
    vx: 0,
    vy: 0,
    heading: -0.45,
    thrusting: false,
    overdrive: false,
    solarCharging: false,
    solarDanger: false,
    rcsMode: false,
    hitFlash: 0,
    nearestPlanetId: null,
    nearestAnomalyId: null,
    orbitCandidateId: null,
  };

  const state = {
    time: 0,
    planets,
    anomalies,
    asteroids,
    ship,
    selectedId: 'helios-4',
    autopilotActive: false,
    cameraX: ship.x,
    cameraY: ship.y,
    zoom: 0.78,
    scanPulse: null,
    harvestAccumulator: 0,
    damageCooldown: 0,
  };

  function resetPositions() {
    state.time = 0;
    for (const p of state.planets) {
      p.angle = p.initialAngle;
      p.x = Math.cos(p.angle) * p.orbitRadius;
      p.y = Math.sin(p.angle) * p.orbitRadius;
      p.scanned = p.id === 'helios-4';
      p.visited = false;
      p.collectedSites = 0;
    }
    for (const a of state.anomalies) {
      a.x = Math.cos(a.angle) * a.orbitRadius;
      a.y = Math.sin(a.angle) * a.orbitRadius;
      a.scanned = false;
      a.salvaged = false;
    }
    ship.x = 340;
    ship.y = -175;
    ship.vx = 0;
    ship.vy = 0;
    ship.heading = -0.45;
    ship.hitFlash = 0;
    state.selectedId = 'helios-4';
    state.autopilotActive = false;
    state.cameraX = ship.x;
    state.cameraY = ship.y;
    state.scanPulse = null;
  }

  function findTargetById(id) {
    return (
      state.planets.find((p) => p.id === id) ??
      state.anomalies.find((a) => a.id === id) ??
      null
    );
  }

  function estimateRoute(targetId, econ, upgrades) {
    const target = findTargetById(targetId);
    if (!target) return null;
    const dx = target.x - ship.x;
    const dy = target.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const thrusterLvl = upgrades.thruster ?? 0;
    const effFactor = Math.max(0.55, 1 - thrusterLvl * 0.14);
    const speedEst = SHIP_TUNING.maxSpeed * (1 + thrusterLvl * 0.18) * 0.65;
    const travelSec = dist / speedEst;
    const fuelEst = Math.round(travelSec * SHIP_TUNING.fuelPerSecondThrust * 0.68 * effFactor);
    const cyclesEst = Number((travelSec * 0.18).toFixed(1));
    return {
      target,
      dist: Math.round(dist),
      fuelEst,
      cyclesEst,
      withinFuel: econ.fuel >= fuelEst,
    };
  }

  function stepOrbits(dt) {
    for (const p of state.planets) {
      p.angle += p.orbitSpeed * dt;
      p.x = Math.cos(p.angle) * p.orbitRadius;
      p.y = Math.sin(p.angle) * p.orbitRadius;
      for (const m of p.moons) {
        m.angle += m.speed * dt;
      }
    }
    for (const a of state.anomalies) {
      a.angle += a.orbitSpeed * dt;
      a.x = Math.cos(a.angle) * a.orbitRadius;
      a.y = Math.sin(a.angle) * a.orbitRadius;
    }
    for (const ast of state.asteroids) {
      ast.angle += ast.orbitSpeed * dt;
      ast.rot += ast.rotSpeed * dt;
      ast.x = Math.cos(ast.angle) * ast.orbitRadius;
      ast.y = Math.sin(ast.angle) * ast.orbitRadius;
    }
  }

  function stepSpace(dt, inputVec, wantsOverdrive, econ, upgrades, fx) {
    state.time += dt;
    econ.cycles += dt * 0.08;
    stepOrbits(dt);

    if (ship.hitFlash > 0) ship.hitFlash = Math.max(0, ship.hitFlash - dt);
    if (state.damageCooldown > 0) state.damageCooldown = Math.max(0, state.damageCooldown - dt);

    const thrusterLvl = upgrades.thruster ?? 0;
    const effFactor = Math.max(0.55, 1 - thrusterLvl * 0.14);
    const thrustBonus = 1 + thrusterLvl * 0.22;

    let ix = inputVec.x;
    let iy = inputVec.y;
    const manualInput = Math.abs(ix) > 0.05 || Math.abs(iy) > 0.05;
    if (manualInput) {
      state.autopilotActive = false;
    } else if (state.autopilotActive && state.selectedId) {
      const target = findTargetById(state.selectedId);
      if (target) {
        const dx = target.x - ship.x;
        const dy = target.y - ship.y;
        const dist = Math.hypot(dx, dy);
        if (dist < (target.radius ?? 30) + 28) {
          state.autopilotActive = false;
          ship.vx *= 0.65;
          ship.vy *= 0.65;
        } else {
          ix = dx / dist;
          iy = dy / dist;
        }
      } else {
        state.autopilotActive = false;
      }
    }

    const inputMag = Math.hypot(ix, iy);
    ship.thrusting = inputMag > 0.05;
    ship.rcsMode = ship.thrusting && econ.fuel <= 0.2;
    ship.overdrive = Boolean(wantsOverdrive && ship.thrusting && econ.fuel > 1 && econ.energy > 2);

    if (ship.thrusting) {
      const nx = ix / inputMag;
      const ny = iy / inputMag;
      const desiredHeading = Math.atan2(ny, nx);
      const diff = normalizeAngle(desiredHeading - ship.heading);
      ship.heading += diff * Math.min(1, dt * 8.5);

      let accel = SHIP_TUNING.baseThrust * thrustBonus;
      let fuelBurn = SHIP_TUNING.fuelPerSecondThrust * effFactor;
      if (ship.rcsMode) {
        accel *= 0.44;
        fuelBurn = 0;
      } else if (ship.overdrive) {
        accel *= SHIP_TUNING.overdriveMult;
        fuelBurn = SHIP_TUNING.fuelPerSecondOverdrive * effFactor;
        econ.energy = Math.max(0, econ.energy - SHIP_TUNING.overdriveEnergyCostPerSec * dt);
      }

      ship.vx += nx * accel * dt;
      ship.vy += ny * accel * dt;
      if (fuelBurn > 0) econ.fuel = Math.max(0, econ.fuel - fuelBurn * dt);

      if (fx && Math.floor(state.time * 60) % 2 === 0) {
        const tailX = ship.x - Math.cos(ship.heading) * 18;
        const tailY = ship.y - Math.sin(ship.heading) * 18;
        const jitter = (Math.random() - 0.5) * 28;
        const pColor = ship.overdrive ? '#fbbf24' : ship.rcsMode ? '#94a3b8' : '#38bdf8';
        fx.spawnParticle(
          tailX,
          tailY,
          ship.vx * 0.25 - Math.cos(ship.heading) * (ship.overdrive ? 155 : 95) + jitter,
          ship.vy * 0.25 - Math.sin(ship.heading) * (ship.overdrive ? 155 : 95) + jitter,
          ship.overdrive ? 0.42 : 0.3,
          ship.overdrive ? 4.2 : 3.0,
          pColor,
        );
      }
    }

    const drag = Math.pow(SHIP_TUNING.linearDrag, dt * 60);
    ship.vx *= drag;
    ship.vy *= drag;

    const maxSpd =
      SHIP_TUNING.maxSpeed *
      thrustBonus *
      (ship.overdrive ? 1.38 : ship.rcsMode ? 0.48 : 1);
    const spd = Math.hypot(ship.vx, ship.vy);
    if (spd > maxSpd) {
      ship.vx = (ship.vx / spd) * maxSpd;
      ship.vy = (ship.vy / spd) * maxSpd;
    }

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    const radialDist = Math.hypot(ship.x, ship.y);
    if (radialDist > SPACE_RADIUS) {
      const pull = SPACE_RADIUS / radialDist;
      ship.x *= pull;
      ship.y *= pull;
      ship.vx *= -0.35;
      ship.vy *= -0.35;
    }
    if (radialDist < STAR_DEF.radius + 14) {
      const push = (STAR_DEF.radius + 14) / Math.max(1, radialDist);
      ship.x *= push;
      ship.y *= push;
    }

    // Passive solar energy recharge + Coronal Harvest zone near Cygnus-Prime.
    econ.energy = Math.min(econ.maxEnergy, econ.energy + SHIP_TUNING.energyRegenPerSec * dt);
    ship.solarCharging = radialDist >= SHIP_TUNING.solarHarvestInnerR && radialDist <= SHIP_TUNING.solarHarvestOuterR;
    ship.solarDanger = radialDist < SHIP_TUNING.solarHarvestInnerR;

    if (ship.solarCharging) {
      const prevFuel = econ.fuel;
      econ.fuel = Math.min(econ.maxFuel, econ.fuel + SHIP_TUNING.solarFuelPerSec * dt);
      econ.energy = Math.min(econ.maxEnergy, econ.energy + SHIP_TUNING.solarEnergyPerSec * dt);
      state.harvestAccumulator += dt;
      if (fx && state.harvestAccumulator >= 1.6 && econ.fuel > prevFuel) {
        state.harvestAccumulator = 0;
        fx.spawnCallout(ship.x, ship.y - 26, 'CORONAL HARVEST', '#fbbf24', '+FUEL · +ENERGY', 1.5);
      }
    } else if (ship.solarDanger && state.damageCooldown <= 0) {
      state.damageCooldown = 0.85;
      ship.hitFlash = 0.35;
      const dmg = Math.round(applyHazardDamage(econ, SHIP_TUNING.solarBurnHullPerSec * 0.75));
      if (fx) fx.spawnCallout(ship.x, ship.y - 28, `SOLAR FLARE -${dmg} HULL`, '#f97316', 'PULL AWAY FROM STAR', 1.6);
    }

    // Asteroid collisions & grazing feedback
    for (let i = 0; i < state.asteroids.length; i += 1) {
      const ast = state.asteroids[i];
      const dx = ship.x - ast.x;
      const dy = ship.y - ast.y;
      const minD = ast.radius + 14;
      const d2 = dx * dx + dy * dy;
      if (d2 < minD * minD && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        ship.x = ast.x + nx * (minD + 2);
        ship.y = ast.y + ny * (minD + 2);
        ship.vx = ship.vx * -0.35 + nx * 70;
        ship.vy = ship.vy * -0.35 + ny * 70;
        if (state.damageCooldown <= 0) {
          state.damageCooldown = 0.7;
          ship.hitFlash = 0.3;
          const dmg = Math.round(applyHazardDamage(econ, 8));
          if (fx) {
            fx.spawnCallout(ship.x, ship.y - 24, `DEBRIS IMPACT -${dmg} HULL`, '#f97316', '', 1.4);
            for (let k = 0; k < 10; k += 1) {
              const a = (k / 10) * Math.PI * 2;
              fx.spawnParticle(ship.x, ship.y, Math.cos(a) * 90, Math.sin(a) * 90, 0.4, 2.5, '#fb923c');
            }
          }
        }
      }
    }

    // Proximity orbit & anomaly detection
    ship.orbitCandidateId = null;
    ship.nearestPlanetId = null;
    ship.nearestAnomalyId = null;

    let bestDist = Infinity;
    for (const p of state.planets) {
      const d = Math.hypot(ship.x - p.x, ship.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        ship.nearestPlanetId = p.id;
      }
      if (d <= p.radius * SHIP_TUNING.orbitRadiusMult + 26) {
        ship.orbitCandidateId = p.id;
      }
    }

    for (const a of state.anomalies) {
      const d = Math.hypot(ship.x - a.x, ship.y - a.y);
      if (d <= a.radius + 46) {
        ship.nearestAnomalyId = a.id;
      }
    }

    // Smooth camera follow with subtle velocity lead
    const targetCamX = ship.x + ship.vx * 0.22;
    const targetCamY = ship.y + ship.vy * 0.22;
    state.cameraX += (targetCamX - state.cameraX) * Math.min(1, dt * 6.5);
    state.cameraY += (targetCamY - state.cameraY) * Math.min(1, dt * 6.5);
  }

  return {
    state,
    resetPositions,
    findTargetById,
    estimateRoute,
    stepSpace,
    stepOrbits,
  };
}
