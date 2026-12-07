// 3D slope-aware rover kinematics, spectrograph scan, hazard collision, & extraction tether state.

import { ROVER_TUNING } from '../config.js';
import { evaluateSurfaceHeight, evaluateSurfaceNormal } from '../world/planetaryTerrain.js';
import { hasDiscoveryPerk, recordDiscovery } from '../world/discoveryCodex.js';
import { addSurfaceCargo, applyHazardDamage } from './resourceEconomy.js';
import { getWorldPayoutMult } from './routePlanner.js';

function normalizeAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function triggerSurfaceScan(surface, econ, upgrades, fx, log = null) {
  const rover = surface.rover;
  if (rover.scanWave && rover.scanWave.progress < 0.7) return false;
  const discount = hasDiscoveryPerk(log, 'relayScanDiscount') ? 0.8 : 1.0;
  const cost = Math.round(ROVER_TUNING.scanEnergyCost * discount);
  if (econ.energy < cost) {
    if (fx) fx.spawnCallout(rover.x, rover.y - 36, 'LOW ENERGY FOR SCAN', '#f97316', '', 1.3);
    return false;
  }

  econ.energy -= cost;
  const perkReach = hasDiscoveryPerk(log, 'bearingLock') ? 1.15 : 1.0;
  const maxRadius = 475 * (1 + (upgrades.scanner ?? 0) * 0.35) * perkReach;
  rover.scanWave = {
    x: rover.x,
    y: rover.y,
    radius: 22,
    maxRadius,
    progress: 0,
  };

  let newlyPinged = 0;
  for (const node of surface.nodes) {
    if (node.collected) continue;
    const dist = Math.hypot(node.x - rover.x, node.y - rover.y);
    if (dist <= maxRadius && !node.pinged) {
      node.pinged = true;
      newlyPinged += 1;
    }
  }

  const bonusData = newlyPinged > 0 ? newlyPinged * 4 : 0;
  if (bonusData > 0) econ.data += bonusData;
  if (fx) {
    const sub = newlyPinged > 0 ? `${newlyPinged} SITES LOCKED · +${bonusData} DATA` : 'TERRAIN SURVEY COMPLETE';
    fx.spawnCallout(rover.x, rover.y - 54, 'SPECTROGRAPH PULSE', '#38bdf8', sub, 1.7);
  }
  return true;
}

const _normalScratch = { x: 0, y: 1, z: 0 };

export function stepSurface(surface, dt, inputVec, wantsBrake, wantsInteract, econ, upgrades, log, fx, callbacks = {}) {
  surface.time += dt;
  econ.cycles += dt * 0.05;
  const passiveRegenMult = hasDiscoveryPerk(log, 'passiveRegenBoost') ? 1.35 : 1.0;
  econ.energy = Math.min(econ.maxEnergy, econ.energy + 4.4 * passiveRegenMult * dt);

  // Seismic Reveal perk automatically pings undiscovered surface deposits when entering
  if (hasDiscoveryPerk(log, 'seismicReveal')) {
    for (const node of surface.nodes) {
      if (!node.pinged) node.pinged = true;
    }
  }

  const rover = surface.rover;
  rover.dishAngle += dt * 1.9;
  if (rover.hitFlash > 0) rover.hitFlash = Math.max(0, rover.hitFlash - dt);
  if (surface.hazardCooldown > 0) surface.hazardCooldown = Math.max(0, surface.hazardCooldown - dt);

  const driveLvl = upgrades.roverDrive ?? 0;
  const maxSpeed = ROVER_TUNING.maxSpeed * (1 + driveLvl * 0.18);
  const accel = ROVER_TUNING.baseAccel * (1 + driveLvl * 0.2);
  const isIce = surface.planetId === 'vesper-9';
  const dragBase = isIce ? Math.min(0.955, ROVER_TUNING.iceDrag - driveLvl * 0.015) : ROVER_TUNING.groundDrag;

  const ix = inputVec.x;
  const iy = inputVec.y;
  const mag = Math.hypot(ix, iy);
  rover.driving = mag > 0.05 && !wantsBrake;

  let targetSteer = 0;
  if (rover.driving) {
    const nx = ix / mag;
    const ny = iy / mag;
    const desired = Math.atan2(ny, nx);
    const diff = normalizeAngle(desired - rover.heading);
    rover.heading += diff * Math.min(1, dt * 10);
    targetSteer = Math.max(-0.42, Math.min(0.42, diff * 0.8));
    rover.vx += nx * accel * dt;
    rover.vy += ny * accel * dt;
  }
  rover.steerAngle += (targetSteer - rover.steerAngle) * Math.min(1, dt * 9);

  const drag = Math.pow(wantsBrake ? 0.72 : dragBase, dt * 60);
  rover.vx *= drag;
  rover.vy *= drag;

  const spd = Math.hypot(rover.vx, rover.vy);
  if (spd > maxSpeed) {
    rover.vx = (rover.vx / spd) * maxSpeed;
    rover.vy = (rover.vy / spd) * maxSpeed;
  }
  rover.speed = spd;
  rover.wheelSpin += (spd * dt) / 14;

  rover.x += rover.vx * dt;
  rover.y += rover.vy * dt;

  const pad = 48;
  if (rover.x < pad) { rover.x = pad; rover.vx *= -0.2; }
  if (rover.x > surface.width - pad) { rover.x = surface.width - pad; rover.vx *= -0.2; }
  if (rover.y < pad) { rover.y = pad; rover.vy *= -0.2; }
  if (rover.y > surface.height - pad) { rover.y = surface.height - pad; rover.vy *= -0.2; }

  for (const obs of surface.obstacles) {
    const dx = rover.x - obs.x;
    const dy = rover.y - obs.y;
    const minD = obs.r + ROVER_TUNING.roverRadius;
    const d2 = dx * dx + dy * dy;
    if (d2 < minD * minD && d2 > 0.01) {
      const d = Math.sqrt(d2);
      rover.x = obs.x + (dx / d) * minD;
      rover.y = obs.y + (dy / d) * minD;
      rover.vx *= 0.65;
      rover.vy *= 0.65;
    }
  }

  // Smoothly sample 3D terrain elevation + slope tilt for M.A.R.V. chassis
  const groundH = evaluateSurfaceHeight(surface, rover.x, rover.y);
  rover.height += (groundH - rover.height) * Math.min(1, dt * 16);
  const n = evaluateSurfaceNormal(surface, rover.x, rover.y, _normalScratch);
  const fxHeading = Math.cos(rover.heading);
  const fyHeading = Math.sin(rover.heading);
  const targetPitch = (n.x * fxHeading + n.z * fyHeading) * 0.65;
  const targetRoll = (n.z * fxHeading - n.x * fyHeading) * 0.65;
  rover.pitch += (targetPitch - rover.pitch) * Math.min(1, dt * 10);
  rover.roll += (targetRoll - rover.roll) * Math.min(1, dt * 10);

  // Leave persistent 3D tread tracks & wheel dust spray when rolling
  if (spd > 28 && fx) {
    rover.trackCooldown -= dt;
    if (rover.trackCooldown <= 0) {
      rover.trackCooldown = 0.095;
      fx.addTrack(rover.x, rover.y, rover.height, rover.heading, surface.planetId);
      fx.spawnWheelDust(rover.x, rover.y, rover.height, rover.heading, surface.planetId);
    }
  }

  // Advance hazards & check collision
  for (const haz of surface.hazards) {
    if (haz.kind === 'dust-devil') {
      haz.phase += haz.speed * dt;
      haz.x = haz.anchorX + Math.cos(haz.phase) * haz.orbitR;
      haz.y = haz.anchorY + Math.sin(haz.phase * 1.15) * haz.orbitR * 0.72;
    } else if (haz.kind === 'laser-sweep') {
      haz.angle += haz.speed * dt;
    }

    let triggered = false;
    if (haz.kind === 'cryo-vent' || haz.kind === 'spore-pod') {
      const cycle = (surface.time + haz.phase) % haz.period;
      const active = cycle > haz.period * 0.56;
      if (active && Math.hypot(rover.x - haz.x, rover.y - haz.y) < haz.radius + 12) {
        triggered = true;
      }
    } else if (haz.kind === 'laser-sweep') {
      const rx = rover.x - haz.x;
      const ry = rover.y - haz.y;
      const dist = Math.hypot(rx, ry);
      if (dist < haz.radius) {
        const beamX = Math.cos(haz.angle);
        const beamY = Math.sin(haz.angle);
        const proj = rx * beamX + ry * beamY;
        const perp = Math.abs(rx * -beamY + ry * beamX);
        if (proj > 0 && perp < 24) triggered = true;
      }
    } else if (Math.hypot(rover.x - haz.x, rover.y - haz.y) < haz.radius) {
      triggered = true;
    }

    if (triggered && surface.hazardCooldown <= 0) {
      surface.hazardCooldown = 0.85;
      rover.hitFlash = 0.38;
      const dmg = applyHazardDamage(econ, haz.damage, log);
      if (callbacks.onHazard) callbacks.onHazard(haz.kind);
      if (fx) fx.spawnCallout(rover.x, rover.y - 36, 'HAZARD EXPOSURE', '#f97316', `-${Math.round(dmg)} HULL`, 1.3);
    }
  }

  // Advance surface scan pulse
  if (rover.scanWave) {
    rover.scanWave.progress = Math.min(1, rover.scanWave.progress + dt * 1.25);
    rover.scanWave.radius = 22 + (rover.scanWave.maxRadius - 22) * rover.scanWave.progress;
    if (rover.scanWave.progress >= 1) rover.scanWave = null;
  }

  // Nearest node or lander check
  let nearNode = null;
  let minNodeDist = Infinity;
  for (const nItem of surface.nodes) {
    if (nItem.collected) continue;
    const d = Math.hypot(nItem.x - rover.x, nItem.y - rover.y);
    if (d <= nItem.radius + 46 && d < minNodeDist) {
      minNodeDist = d;
      nearNode = nItem;
    }
  }
  rover.nearNodeId = nearNode ? nearNode.id : null;
  rover.nearLander = Math.hypot(surface.lander.x - rover.x, surface.lander.y - rover.y) <= surface.lander.radius + 54;

  // Extraction channel
  if (wantsInteract && nearNode) {
    rover.extractingId = nearNode.id;
    const drillLvl = upgrades.drillRig ?? 0;
    const perkRate = hasDiscoveryPerk(log, 'drillBoost') ? 1.3 : 1.0;
    const rate = ((1 + drillLvl * 0.38) * perkRate) / ROVER_TUNING.extractDurationSec;
    rover.extractProgress = Math.min(1, rover.extractProgress + rate * dt);
    nearNode.extractProgress = rover.extractProgress;
    if (fx && Math.floor(surface.time * 18) !== Math.floor((surface.time - dt) * 18)) {
      const height = evaluateSurfaceHeight(surface, nearNode.x, nearNode.y);
      fx.spawnSpark(nearNode.x, nearNode.y, height + 1.8, nearNode.isRelay || nearNode.isNexus ? '#fbbf24' : '#38bdf8');
    }
    if (callbacks.onExtractTick) callbacks.onExtractTick();
    if (rover.extractProgress >= 1) {
      completeNodeExtraction(surface, nearNode, econ, upgrades, log, fx, callbacks);
      rover.extractProgress = 0;
      rover.extractingId = null;
    }
  } else {
    rover.extractingId = null;
    rover.extractProgress = Math.max(0, rover.extractProgress - dt * 1.5);
  }
}

export function completeNodeExtraction(surface, node, econ, upgrades, log, fx, callbacks = {}) {
  if (!node || node.collected) return null;
  node.collected = true;
  node.pinged = true;
  node.extractProgress = 1;

  const drillLvl = upgrades.drillRig ?? 0;
  const scannerLvl = upgrades.scanner ?? 0;
  const worldMult = getWorldPayoutMult(surface.planetId);
  const rawMinerals = Math.round(node.minerals * (1 + drillLvl * 0.3) * worldMult);
  const rawData = Math.round(node.data * (1 + scannerLvl * 0.2) * worldMult);

  let res = { gainedMinerals: rawMinerals, gainedData: rawData, cappedByCargo: false };
  if (node.isRelay || node.isNexus) {
    econ.minerals += rawMinerals;
    econ.data += rawData;
  } else {
    res = addSurfaceCargo(econ, rawMinerals, rawData, node.cargoMass);
  }
  if (node.fuelBonus > 0) {
    econ.fuel = Math.min(econ.maxFuel, econ.fuel + node.fuelBonus);
  }

  let logEntry = null;
  if (node.discoveryId) {
    logEntry = recordDiscovery(log, node.discoveryId, econ.cycles);
  }

  if (node.isRelay) {
    econ.relayLocks[surface.planetId] = true;
    if (callbacks.onDiscovery) callbacks.onDiscovery(true);
    const rewardLine = `+${res.gainedMinerals} MIN · +${res.gainedData} DATA · +${node.fuelBonus} FUEL`;
    if (fx) {
      fx.triggerDiscoveryBanner(logEntry, rewardLine);
      fx.spawnCallout(
        node.x,
        node.y - 54,
        'FIRST LIGHT RELAY LOCKED',
        '#fbbf24',
        rewardLine,
        3.0,
      );
    }
  } else if (node.isNexus) {
    econ.archiveRestored = true;
    if (callbacks.onVictory) callbacks.onVictory();
    if (fx) {
      fx.triggerDiscoveryBanner(logEntry, 'EXPEDITION COMPLETE · +150 DATA');
      fx.spawnCallout(node.x, node.y - 58, 'FIRST LIGHT CORE AWAKENED', '#fbbf24', 'EXPEDITION COMPLETE', 3.4);
    }
  } else {
    if (callbacks.onDiscovery) callbacks.onDiscovery(false);
    const label = res.cappedByCargo
      ? `CARGO FULL · +${res.gainedData} DATA`
      : `+${res.gainedMinerals} MIN · +${res.gainedData} DATA`;
    if (fx) {
      if (logEntry) fx.triggerDiscoveryBanner(logEntry, label);
      fx.spawnCallout(node.x, node.y - 44, node.name.toUpperCase(), '#34d399', label, 2.3);
    }
  }

  if (fx) {
    const nh = evaluateSurfaceHeight(surface, node.x, node.y);
    for (let i = 0; i < 16; i += 1) {
      fx.spawnSpark(node.x, node.y, nh + 2.2, node.isRelay || node.isNexus ? '#fbbf24' : '#34d399');
    }
  }

  return { node, res, logEntry };
}
