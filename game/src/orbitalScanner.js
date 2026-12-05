// Active interferometric pulse scanner for space exploration and anomaly telemetry.

import { SHIP_TUNING } from './config.js';
import { recordDiscovery } from './discoveryCodex.js';

export function triggerSpaceScan(spaceWorld, econ, upgrades, log, fx) {
  if (spaceWorld.state.scanPulse && spaceWorld.state.scanPulse.progress < 0.72) {
    return { triggered: false, reason: 'cooldown' };
  }
  if (econ.energy < SHIP_TUNING.scanEnergyCost) {
    if (fx) fx.spawnCallout(spaceWorld.state.ship.x, spaceWorld.state.ship.y - 28, 'LOW ENERGY FOR SCAN', '#f97316', '', 1.4);
    return { triggered: false, reason: 'energy' };
  }

  econ.energy -= SHIP_TUNING.scanEnergyCost;
  const scannerLvl = upgrades.scanner ?? 0;
  const maxRadius = 360 * (1 + scannerLvl * 0.35);
  const dataMult = 1 + scannerLvl * 0.2;
  const ship = spaceWorld.state.ship;

  spaceWorld.state.scanPulse = {
    x: ship.x,
    y: ship.y,
    radius: 24,
    maxRadius,
    progress: 0,
    hitIds: new Set(),
  };

  if (fx) {
    fx.spawnCallout(ship.x, ship.y - 32, 'INTERFEROMETER PULSE', '#38bdf8', `RANGE ${Math.round(maxRadius)} Gm`, 1.5);
  }

  return { triggered: true, maxRadius, dataMult };
}

export function stepSpaceScan(spaceWorld, econ, upgrades, log, fx, dt) {
  const pulse = spaceWorld.state.scanPulse;
  if (!pulse) return [];

  pulse.progress = Math.min(1, pulse.progress + dt * 1.15);
  pulse.radius = 24 + (pulse.maxRadius - 24) * pulse.progress;

  const scannerLvl = upgrades.scanner ?? 0;
  const dataMult = 1 + scannerLvl * 0.2;
  const newlyFound = [];

  for (const p of spaceWorld.state.planets) {
    if (pulse.hitIds.has(p.id)) continue;
    const dist = Math.hypot(p.x - pulse.x, p.y - pulse.y);
    if (dist <= pulse.radius + p.radius) {
      pulse.hitIds.add(p.id);
      if (!p.scanned) {
        p.scanned = true;
        const gainedData = Math.round(14 * dataMult);
        econ.data += gainedData;
        newlyFound.push({ kind: 'planet', id: p.id, name: p.name, gainedData });
        if (fx) {
          fx.spawnCallout(p.x, p.y - p.radius - 16, `ORBITAL SURVEY: ${p.name}`, '#7dd3fc', `+${gainedData} DATA · ${p.classification}`, 2.5);
        }
      } else if (fx) {
        fx.spawnCallout(p.x, p.y - p.radius - 14, `${p.name} TELEMETRY`, '#38bdf8', `${p.collectedSites}/${p.totalSites} SITES`, 1.7);
      }
    }
  }

  for (const a of spaceWorld.state.anomalies) {
    if (pulse.hitIds.has(a.id)) continue;
    const dist = Math.hypot(a.x - pulse.x, a.y - pulse.y);
    if (dist <= pulse.radius + a.radius) {
      pulse.hitIds.add(a.id);
      if (!a.scanned) {
        a.scanned = true;
        const gainedData = Math.round(a.rewardData * dataMult);
        econ.data += gainedData;
        econ.minerals += a.rewardMinerals;
        econ.fuel = Math.min(econ.maxFuel, econ.fuel + a.rewardFuel);
        a.salvaged = true;
        const entry = recordDiscovery(log, a.discoveryId, econ.cycles);
        newlyFound.push({ kind: 'anomaly', id: a.id, name: a.name, entry });
        if (fx) {
          fx.spawnCallout(a.x, a.y - 26, a.name, '#fbbf24', `+${a.rewardMinerals} MIN · +${gainedData} DATA · +${a.rewardFuel} FUEL`, 2.6);
        }
      }
    }
  }

  for (const ast of spaceWorld.state.asteroids) {
    if (!ast.rich || ast.mined || pulse.hitIds.has(`ast-${ast.id}`)) continue;
    const dist = Math.hypot(ast.x - pulse.x, ast.y - pulse.y);
    if (dist <= pulse.radius + ast.radius) {
      pulse.hitIds.add(`ast-${ast.id}`);
      ast.mined = true;
      const gain = 5 + (upgrades.drillRig ?? 0) * 2;
      econ.minerals += gain;
      econ.data += 4;
      if (fx) fx.spawnCallout(ast.x, ast.y - 14, 'ORE VEIN PINGED', '#34d399', `+${gain} MIN`, 1.6);
    }
  }

  if (pulse.progress >= 1) {
    spaceWorld.state.scanPulse = null;
  }
  return newlyFound;
}
