// Deep-space inertial physics, orbital mechanics, gravity-slingshot boosts, coronal harvesting & asteroid collisions.

import { SHIP_TUNING, SPACE_RADIUS } from '../config.js';
import { PLANET_DEFS, SPACE_ANOMALIES, STAR_DEF } from '../world/starSystemData.js';
import { hasDiscoveryPerk } from '../world/discoveryCodex.js';
import { applyHazardDamage } from './resourceEconomy.js';
import { ROUTE_MODE_BURN, ROUTE_MODE_DRIFT } from './routePlanner.js';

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
    slingshotCooldown: 0,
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
  for (let i = 0; i < 84; i += 1) {
    const band = i < 52 ? 1045 + rng() * 160 : 1620 + rng() * 195;
    const angle = (i / (i < 52 ? 52 : 32)) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const speed = (0.008 + rng() * 0.006) * (i % 2 === 0 ? 1 : 0.85);
    asteroids.push({
      id: i,
      orbitRadius: band,
      angle,
      orbitSpeed: speed,
      radius: 7 + rng() * 13,
      rot: rng() * Math.PI * 2,
      rotY: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 0.9,
      heightOffset: (rng() - 0.5) * 32,
      x: Math.cos(angle) * band,
      y: Math.sin(angle) * band,
      rich: i % 5 === 0,
      mined: false,
    });
  }

  const ship = {
    x: 340,
    y: -175,
    vx: 0,
    vy: 0,
    speed: 0,
    heading: -0.45,
    driftAngle: 0,
    turningDir: 0,
    rollBank: 0,
    thrusting: false,
    overdrive: false,
    solarCharging: false,
    solarDanger: false,
    rcsMode: false,
    slingshotTimer: 0,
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
    routeMode: ROUTE_MODE_DRIFT,
    autopilotActive: false,
    cameraX: ship.x,
    cameraY: ship.y,
    zoom: 1.0,
    cameraYaw: -0.42,
    cameraPitch: 0.72,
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
      p.slingshotCooldown = 0;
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
    ship.speed = 0;
    ship.heading = -0.45;
    ship.driftAngle = 0;
    ship.turningDir = 0;
    ship.rollBank = 0;
    ship.hitFlash = 0;
    ship.slingshotTimer = 0;
    state.selectedId = 'helios-4';
    state.routeMode = ROUTE_MODE_DRIFT;
    state.autopilotActive = false;
    state.cameraX = ship.x;
    state.cameraY = ship.y;
    state.zoom = 1.0;
    state.cameraYaw = -0.42;
    state.cameraPitch = 0.72;
    state.scanPulse = null;
  }

  function findTargetById(id) {
    return (
      state.planets.find((p) => p.id === id) ??
      state.anomalies.find((a) => a.id === id) ??
      null
    );
  }

  function stepSpace(dt, thrustVec, wantsOverdrive, econ, upgrades, fx, callbacks = {}, log = null) {
    state.time += dt;
    econ.cycles += dt * 0.05;
    if (ship.hitFlash > 0) ship.hitFlash = Math.max(0, ship.hitFlash - dt);
    if (ship.slingshotTimer > 0) ship.slingshotTimer = Math.max(0, ship.slingshotTimer - dt);
    if (state.damageCooldown > 0) state.damageCooldown = Math.max(0, state.damageCooldown - dt);

    const passiveRegenMult = hasDiscoveryPerk(log, 'passiveRegenBoost') ? 1.35 : 1.0;
    econ.energy = Math.min(econ.maxEnergy, econ.energy + SHIP_TUNING.energyRegenPerSec * passiveRegenMult * dt);

    for (const p of state.planets) {
      p.angle += p.orbitSpeed * dt;
      p.x = Math.cos(p.angle) * p.orbitRadius;
      p.y = Math.sin(p.angle) * p.orbitRadius;
      if (p.slingshotCooldown > 0) p.slingshotCooldown = Math.max(0, p.slingshotCooldown - dt);
      for (const m of p.moons) m.angle += m.speed * dt;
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

    let ax = thrustVec.x;
    let ay = thrustVec.y;
    let autoOverdrive = false;
    const manualMag = Math.hypot(ax, ay);
    if (manualMag > 0.08) {
      state.autopilotActive = false;
    } else if (state.autopilotActive) {
      const target = findTargetById(state.selectedId);
      if (target) {
        const dx = target.x - ship.x;
        const dy = target.y - ship.y;
        const dist = Math.hypot(dx, dy);
        if (dist < (target.radius ?? 40) * 1.45) {
          state.autopilotActive = false;
          ship.vx *= 0.5;
          ship.vy *= 0.5;
        } else {
          const curSpd = Math.hypot(ship.vx, ship.vy);
          const dirX = dx / dist;
          const dirY = dy / dist;
          const towardSpeed = ship.vx * dirX + ship.vy * dirY;
          if (state.routeMode === ROUTE_MODE_DRIFT && towardSpeed > 158 && dist > 110) {
            // Inertial coast phase: cut main engines to conserve propellant
            ax = 0;
            ay = 0;
          } else {
            ax = dirX;
            ay = dirY;
            autoOverdrive = state.routeMode === ROUTE_MODE_BURN && dist > 190 && econ.energy > 35;
          }
        }
      } else {
        state.autopilotActive = false;
      }
    }

    const inputMag = Math.hypot(ax, ay);
    ship.thrusting = inputMag > 0.05;
    ship.rcsMode = ship.thrusting && econ.fuel <= 0.1;
    ship.overdrive =
      ship.thrusting &&
      (wantsOverdrive || autoOverdrive) &&
      econ.fuel > 0.25 &&
      econ.energy >= SHIP_TUNING.overdriveEnergyCostPerSec * dt;

    const thrusterLvl = upgrades.thruster ?? 0;
    const thrustMult = 1 + thrusterLvl * 0.22;
    const fuelEfficiency = Math.max(0.42, 1 - thrusterLvl * 0.14);
    const overdriveDiscount = hasDiscoveryPerk(log, 'cryoEfficiency') ? 0.75 : 1.0;

    let targetRoll = 0;
    ship.turningDir = 0;
    if (ship.thrusting) {
      const nx = ax / inputMag;
      const ny = ay / inputMag;
      const desiredHeading = Math.atan2(ny, nx);
      const diff = normalizeAngle(desiredHeading - ship.heading);
      ship.turningDir = Math.abs(diff) > 0.12 ? Math.sign(diff) : 0;
      ship.heading += diff * Math.min(1, dt * SHIP_TUNING.turnSpeed * 2.3);
      targetRoll = Math.max(-0.55, Math.min(0.55, diff * 0.9));

      const power = ship.rcsMode
        ? 0.42
        : ship.overdrive
          ? SHIP_TUNING.overdriveMult
          : 1.0;
      const accel = SHIP_TUNING.baseThrust * thrustMult * power;
      ship.vx += nx * accel * dt;
      ship.vy += ny * accel * dt;

      if (!ship.rcsMode) {
        const fuelRate =
          (ship.overdrive
            ? SHIP_TUNING.fuelPerSecondOverdrive * overdriveDiscount
            : SHIP_TUNING.fuelPerSecondThrust) * fuelEfficiency;
        econ.fuel = Math.max(0, econ.fuel - fuelRate * dt);
        if (ship.overdrive) {
          econ.energy = Math.max(0, econ.energy - SHIP_TUNING.overdriveEnergyCostPerSec * dt);
        }
      }
    }
    ship.rollBank += (targetRoll - ship.rollBank) * Math.min(1, dt * 8);

    const drag = Math.pow(SHIP_TUNING.linearDrag, dt * 60);
    ship.vx *= drag;
    ship.vy *= drag;
    const spd = Math.hypot(ship.vx, ship.vy);
    const maxSpd = SHIP_TUNING.maxSpeed * (1 + thrusterLvl * 0.16) * (ship.overdrive ? 1.35 : 1.0);
    if (spd > maxSpd) {
      ship.vx = (ship.vx / spd) * maxSpd;
      ship.vy = (ship.vy / spd) * maxSpd;
    }
    ship.speed = Math.hypot(ship.vx, ship.vy);
    ship.driftAngle = ship.speed > 18 ? normalizeAngle(Math.atan2(ship.vy, ship.vx) - ship.heading) : 0;

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // Gentle orbital boundary containment
    const rFromStar = Math.hypot(ship.x, ship.y);
    if (rFromStar > SPACE_RADIUS) {
      const nx = ship.x / rFromStar;
      const ny = ship.y / rFromStar;
      ship.x = nx * SPACE_RADIUS;
      ship.y = ny * SPACE_RADIUS;
      ship.vx -= nx * 35;
      ship.vy -= ny * 35;
    }

    // Coronal plasma harvest vs inner flare danger
    ship.solarCharging =
      rFromStar >= STAR_DEF.dangerRadius && rFromStar <= STAR_DEF.coronaRadius;
    ship.solarDanger = rFromStar < STAR_DEF.dangerRadius;

    if (ship.solarCharging) {
      const coronaBonus = hasDiscoveryPerk(log, 'solarHarvestBoost') ? 1.25 : 1.0;
      econ.fuel = Math.min(econ.maxFuel, econ.fuel + SHIP_TUNING.solarFuelPerSec * coronaBonus * dt);
      econ.energy = Math.min(econ.maxEnergy, econ.energy + SHIP_TUNING.solarEnergyPerSec * coronaBonus * dt);
      state.harvestAccumulator += dt;
      if (state.harvestAccumulator > 1.8 && fx) {
        state.harvestAccumulator = 0;
        fx.spawnCallout(ship.x, ship.y - 42, 'CORONAL SIPHON', '#fbbf24', '+6.8 FUEL/s · FREE RECHARGE', 1.4);
      }
    } else if (ship.solarDanger) {
      const nx = ship.x / Math.max(1, rFromStar);
      const ny = ship.y / Math.max(1, rFromStar);
      ship.vx += nx * 130 * dt;
      ship.vy += ny * 130 * dt;
      applyHazardDamage(econ, SHIP_TUNING.solarBurnHullPerSec * dt, log);
      ship.hitFlash = 0.25;
      if (state.damageCooldown <= 0) {
        state.damageCooldown = 1.0;
        if (callbacks.onHazard) callbacks.onHazard('SOLAR FLARE OVERHEAT');
        if (fx) fx.spawnCallout(ship.x, ship.y - 46, 'SOLAR FLARE HEAT', '#f97316', 'PULL AWAY >175 Gm', 1.6);
      }
    }

    // Asteroid belt collisions (with salvaged Hyperion deflector mitigation)
    const deflectorMult = hasDiscoveryPerk(log, 'salvageEfficiency') ? 0.88 : 1.0;
    for (const ast of state.asteroids) {
      const dx = ship.x - ast.x;
      const dy = ship.y - ast.y;
      const minD = ast.radius + 17;
      if (dx * dx + dy * dy < minD * minD) {
        const d = Math.max(0.01, Math.hypot(dx, dy));
        const nx = dx / d;
        const ny = dy / d;
        ship.x = ast.x + nx * (minD + 2);
        ship.y = ast.y + ny * (minD + 2);
        ship.vx = nx * 72 + ship.vx * 0.35;
        ship.vy = ny * 72 + ship.vy * 0.35;
        if (state.damageCooldown <= 0) {
          state.damageCooldown = 0.7;
          ship.hitFlash = 0.32;
          const dmg = applyHazardDamage(econ, 8 * deflectorMult, log);
          if (callbacks.onHazard) callbacks.onHazard('DEBRIS IMPACT');
          if (fx) fx.spawnCallout(ship.x, ship.y - 34, 'ASTEROID IMPACT', '#f97316', `-${Math.round(dmg)} HULL`, 1.4);
        }
      }
    }

    // Nearest orbital destinations + Planetary Gravity Slingshot boost
    let nearestP = null;
    let nearestPDist = Infinity;
    let orbitCand = null;
    for (const p of state.planets) {
      const d = Math.hypot(ship.x - p.x, ship.y - p.y);
      if (d < nearestPDist) {
        nearestPDist = d;
        nearestP = p;
      }
      if (d <= p.radius * SHIP_TUNING.orbitRadiusMult) {
        orbitCand = p.id;
      }
      // Tangential high-speed flyby triggers a free gravity slingshot boost
      if (
        d >= p.radius * 1.45 &&
        d <= p.radius * 3.1 &&
        spd > 155 &&
        p.slingshotCooldown <= 0 &&
        !state.autopilotActive
      ) {
        const vxNorm = ship.vx / spd;
        const vyNorm = ship.vy / spd;
        const rx = (ship.x - p.x) / d;
        const ry = (ship.y - p.y) / d;
        const radialAlignment = Math.abs(rx * vxNorm + ry * vyNorm);
        if (radialAlignment < 0.45) {
          p.slingshotCooldown = 9.0;
          const mult = hasDiscoveryPerk(log, 'slingshotAmp') ? 1.35 : 1.0;
          const boost = SHIP_TUNING.slingshotBoostVel * mult;
          ship.vx += vxNorm * boost;
          ship.vy += vyNorm * boost;
          ship.slingshotTimer = 1.4;
          econ.slingshotCharges += 1;
          econ.energy = Math.min(econ.maxEnergy, econ.energy + 10);
          if (callbacks.onSlingshot) callbacks.onSlingshot();
          if (fx) fx.spawnCallout(ship.x, ship.y - 44, `${p.name} SLINGSHOT`, '#34d399', `+${Math.round(boost)} VEL · +10 ENR`, 1.7);
        }
      }
    }
    ship.nearestPlanetId = nearestPDist < 260 ? nearestP.id : null;
    ship.orbitCandidateId = orbitCand;

    let nearestA = null;
    let nearestADist = Infinity;
    for (const a of state.anomalies) {
      const d = Math.hypot(ship.x - a.x, ship.y - a.y);
      if (d < nearestADist) {
        nearestADist = d;
        nearestA = a;
      }
    }
    ship.nearestAnomalyId = nearestADist < 115 ? nearestA.id : null;

    state.cameraX += (ship.x - state.cameraX) * Math.min(1, dt * 6);
    state.cameraY += (ship.y - state.cameraY) * Math.min(1, dt * 6);
  }

  return {
    state,
    resetPositions,
    findTargetById,
    stepSpace,
  };
}
