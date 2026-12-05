// Surface rover physics, terrain collision, environmental hazards, spectrographic scanning, and excavation.

import { ROVER_TUNING } from './config.js';
import { recordDiscovery } from './discoveryCodex.js';
import { addSurfaceCargo, applyHazardDamage } from './resourceEconomy.js';

function normalizeAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function triggerSurfaceScan(surface, econ, upgrades, fx) {
  const rover = surface.rover;
  if (rover.scanWave && rover.scanWave.progress < 0.7) return false;
  if (econ.energy < ROVER_TUNING.scanEnergyCost) {
    if (fx) fx.spawnCallout(rover.x, rover.y - 26, 'LOW ENERGY FOR SCAN', '#f97316', '', 1.3);
    return false;
  }

  econ.energy -= ROVER_TUNING.scanEnergyCost;
  const maxRadius = 460 * (1 + (upgrades.scanner ?? 0) * 0.35);
  rover.scanWave = {
    x: rover.x,
    y: rover.y,
    radius: 20,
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
    fx.spawnCallout(rover.x - 24, rover.y - 86, 'SPECTROGRAPH PULSE', '#38bdf8', sub, 1.6);
  }
  return true;
}

export function stepSurface(surface, dt, inputVec, wantsBrake, wantsInteract, econ, upgrades, log, fx, callbacks = {}) {
  surface.time += dt;
  econ.cycles += dt * 0.05;
  econ.energy = Math.min(econ.maxEnergy, econ.energy + 4.2 * dt);

  const rover = surface.rover;
  rover.dishAngle += dt * 1.8;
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

  if (rover.driving) {
    const nx = ix / mag;
    const ny = iy / mag;
    const desired = Math.atan2(ny, nx);
    const diff = normalizeAngle(desired - rover.heading);
    rover.heading += diff * Math.min(1, dt * 10);
    rover.vx += nx * accel * dt;
    rover.vy += ny * accel * dt;
  }

  const drag = Math.pow(wantsBrake ? 0.72 : dragBase, dt * 60);
  rover.vx *= drag;
  rover.vy *= drag;

  const spd = Math.hypot(rover.vx, rover.vy);
  if (spd > maxSpeed) {
    rover.vx = (rover.vx / spd) * maxSpeed;
    rover.vy = (rover.vy / spd) * maxSpeed;
  }
  rover.speed = spd;

  rover.x += rover.vx * dt;
  rover.y += rover.vy * dt;

  // Keep inside planetary survey perimeter
  const pad = 42;
  if (rover.x < pad) { rover.x = pad; rover.vx *= -0.2; }
  if (rover.x > surface.width - pad) { rover.x = surface.width - pad; rover.vx *= -0.2; }
  if (rover.y < pad) { rover.y = pad; rover.vy *= -0.2; }
  if (rover.y > surface.height - pad) { rover.y = surface.height - pad; rover.vy *= -0.2; }

  // Obstacle & lander sliding collision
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

  // Leave tire tracks when rolling
  if (spd > 28 && fx) {
    rover.trackCooldown -= dt;
    if (rover.trackCooldown <= 0) {
      rover.trackCooldown = 0.085;
      const trackColor = isIce ? 'rgba(186, 230, 253, 0.35)' : 'rgba(15, 23, 42, 0.38)';
      fx.spawnTrack(rover.x, rover.y, rover.heading, trackColor);
    }
  }

  // Update hazards & check rover exposure
  for (const h of surface.hazards) {
    if (h.kind === 'dust-devil') {
      h.phase += h.speed * dt;
      h.x = h.anchorX + Math.cos(h.phase) * h.orbitR;
      h.y = h.anchorY + Math.sin(h.phase * 0.8) * h.orbitR * 0.72;
      if (Math.hypot(rover.x - h.x, rover.y - h.y) < h.radius && surface.hazardCooldown <= 0) {
        surface.hazardCooldown = 0.9;
        rover.hitFlash = 0.35;
        const dmg = Math.round(applyHazardDamage(econ, h.damage));
        if (fx) fx.spawnCallout(rover.x, rover.y - 26, `DUST SQUALL -${dmg} HULL`, '#f97316', '', 1.4);
      }
    } else if (h.kind === 'cryo-vent' || h.kind === 'spore-pod' || h.kind === 'magma-pool') {
      const cycle = ((surface.time + h.phase) % h.period) / h.period;
      h.activeNow = h.kind === 'magma-pool' ? cycle > 0.35 : cycle > 0.55;
      if (h.activeNow && Math.hypot(rover.x - h.x, rover.y - h.y) < h.radius * 0.85 && surface.hazardCooldown <= 0) {
        surface.hazardCooldown = 0.9;
        rover.hitFlash = 0.35;
        const dmg = Math.round(applyHazardDamage(econ, h.damage));
        const label =
          h.kind === 'cryo-vent' ? 'CRYO GEYSER' : h.kind === 'spore-pod' ? 'TOXIC SPORES' : 'THERMAL SURGE';
        if (fx) fx.spawnCallout(rover.x, rover.y - 26, `${label} -${dmg} HULL`, '#f97316', '', 1.4);
      }
    } else if (h.kind === 'laser-sweep') {
      h.angle += h.speed * dt;
      // Distance from rover to rotating laser segment
      const x2 = h.x + Math.cos(h.angle) * h.length;
      const y2 = h.y + Math.sin(h.angle) * h.length;
      const vx = x2 - h.x;
      const vy = y2 - h.y;
      const t = Math.max(0, Math.min(1, ((rover.x - h.x) * vx + (rover.y - h.y) * vy) / (vx * vx + vy * vy)));
      const px = h.x + vx * t;
      const py = h.y + vy * t;
      if (Math.hypot(rover.x - px, rover.y - py) < 22 && surface.hazardCooldown <= 0) {
        surface.hazardCooldown = 0.85;
        rover.hitFlash = 0.35;
        const dmg = Math.round(applyHazardDamage(econ, h.damage));
        if (fx) fx.spawnCallout(rover.x, rover.y - 26, `ARCHIVE BEAM -${dmg} HULL`, '#f97316', '', 1.4);
      }
    }
  }

  // Scan wave expansion
  if (rover.scanWave) {
    rover.scanWave.progress += dt * 1.45;
    rover.scanWave.radius = 20 + (rover.scanWave.maxRadius - 20) * Math.min(1, rover.scanWave.progress);
    if (rover.scanWave.progress >= 1) rover.scanWave = null;
  }

  // Nearest node / lander interaction detection
  rover.nearLander = Math.hypot(rover.x - surface.lander.x, rover.y - surface.lander.y) <= 74;
  rover.nearNodeId = null;
  let bestDist = 78;
  for (const node of surface.nodes) {
    if (node.collected) continue;
    const d = Math.hypot(rover.x - node.x, rover.y - node.y);
    if (d < bestDist) {
      bestDist = d;
      rover.nearNodeId = node.id;
    }
  }

  // Interactive extraction beam or instant completion when [E] triggered
  rover.extractingNodeId = null;
  if (wantsInteract && rover.nearNodeId) {
    const node = surface.nodes.find((n) => n.id === rover.nearNodeId);
    if (node && !node.collected) {
      if (node.cargoMass > 0 && econ.cargo >= econ.maxCargo && !node.isRelay && !node.isNexus) {
        if (fx) fx.spawnCallout(rover.x, rover.y - 30, 'CARGO BAY FULL', '#f97316', 'RETURN TO ORBIT TO REFINE', 1.5);
      } else {
        rover.extractingNodeId = node.id;
        const drillSpeed = 1 + (upgrades.drillRig ?? 0) * 0.38;
        node.extractProgress = Math.min(1, node.extractProgress + (dt / ROVER_TUNING.extractDurationSec) * drillSpeed);
        if (fx && Math.floor(surface.time * 60) % 3 === 0) {
          fx.spawnParticle(
            node.x + (Math.random() - 0.5) * 18,
            node.y + (Math.random() - 0.5) * 18,
            (Math.random() - 0.5) * 70,
            (Math.random() - 0.5) * 70,
            0.35,
            3,
            node.isNexus ? '#fde68a' : '#38bdf8',
          );
        }
        if (node.extractProgress >= 1) {
          completeNodeExtraction(surface, node, econ, upgrades, log, fx, callbacks);
        }
      }
    }
  }
}

export function completeNodeExtraction(surface, node, econ, upgrades, log, fx, callbacks = {}) {
  if (node.collected) return null;
  node.collected = true;
  node.extractProgress = 1;

  const drillBonus = 1 + (upgrades.drillRig ?? 0) * 0.3;
  const scanDataBonus = 1 + (upgrades.scanner ?? 0) * 0.2;
  const minYield = Math.round(node.minerals * drillBonus);
  const dataYield = Math.round(node.data * scanDataBonus);

  const cargoRes = addSurfaceCargo(econ, minYield, dataYield, node.cargoMass);
  if (node.fuelBonus > 0) {
    econ.fuel = Math.min(econ.maxFuel, econ.fuel + node.fuelBonus);
  }

  let logEntry = null;
  if (node.discoveryId) {
    logEntry = recordDiscovery(log, node.discoveryId, econ.cycles);
  }

  if (node.isRelay && Object.hasOwn(econ.relayLocks, surface.planetId)) {
    econ.relayLocks[surface.planetId] = true;
  }
  if (node.isNexus) {
    econ.archiveRestored = true;
  }

  if (fx) {
    const title = node.isRelay
      ? 'FIRST LIGHT RELAY LOCKED'
      : node.isNexus
        ? 'FIRST LIGHT NEXUS RESTORED'
        : node.name.toUpperCase();
    const rewardParts = [];
    if (cargoRes.gainedMinerals > 0) rewardParts.push(`+${cargoRes.gainedMinerals} MIN`);
    if (cargoRes.gainedData > 0) rewardParts.push(`+${cargoRes.gainedData} DATA`);
    if (node.fuelBonus > 0) rewardParts.push(`+${node.fuelBonus} FUEL`);
    fx.spawnCallout(node.x, node.y - node.radius - 46, title, node.isRelay || node.isNexus ? '#fbbf24' : '#34d399', rewardParts.join(' · '), 2.6);
  }

  if (callbacks.onCollect) callbacks.onCollect(node, logEntry, cargoRes);
  return { node, logEntry, cargoRes };
}
