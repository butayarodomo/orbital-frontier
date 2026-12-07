// Active interferometer scan wave simulation in deep space.

import { SHIP_TUNING } from '../config.js';
import { hasDiscoveryPerk, recordDiscovery } from '../world/discoveryCodex.js';
import { getWorldPayoutMult } from './routePlanner.js';

export function triggerSpaceScan(spaceWorld, econ, upgrades, log, fx) {
  if (spaceWorld.state.scanPulse && spaceWorld.state.scanPulse.progress < 0.72) {
    return { triggered: false, reason: 'cooldown' };
  }
  const discount = hasDiscoveryPerk(log, 'relayScanDiscount') ? 0.8 : 1.0;
  const cost = Math.round(SHIP_TUNING.scanEnergyCost * discount);
  if (econ.energy < cost) {
    if (fx) fx.spawnCallout(spaceWorld.state.ship.x, spaceWorld.state.ship.y - 38, 'LOW ENERGY FOR SCAN', '#f97316', '', 1.4);
    return { triggered: false, reason: 'energy' };
  }

  econ.energy -= cost;
  const scannerLvl = upgrades.scanner ?? 0;
  const perkReach = hasDiscoveryPerk(log, 'bearingLock') ? 1.15 : 1.0;
  const maxRadius = 385 * (1 + scannerLvl * 0.35) * perkReach;
  const dataMult = 1 + scannerLvl * 0.2;
  const ship = spaceWorld.state.ship;

  spaceWorld.state.scanPulse = {
    x: ship.x,
    y: ship.y,
    radius: 26,
    maxRadius,
    progress: 0,
    hitIds: new Set(),
  };

  if (fx) {
    fx.spawnCallout(ship.x, ship.y - 44, 'INTERFEROMETER PULSE', '#38bdf8', `RANGE ${Math.round(maxRadius)} Gm`, 1.6);
  }

  return { triggered: true, maxRadius, dataMult };
}

export function stepSpaceScan(spaceWorld, econ, upgrades, log, fx, dt, callbacks = {}) {
  const pulse = spaceWorld.state.scanPulse;
  if (!pulse) return [];

  pulse.progress = Math.min(1, pulse.progress + dt * 1.15);
  pulse.radius = 26 + (pulse.maxRadius - 26) * pulse.progress;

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
        const mult = getWorldPayoutMult(p.id);
        const gainedData = Math.round(14 * dataMult * mult);
        econ.data += gainedData;
        newlyFound.push({ kind: 'planet', id: p.id, name: p.name, gainedData });
        if (callbacks.onScanHit) callbacks.onScanHit();
        if (fx) {
          fx.spawnEchoRing(p.x, p.y, p.radius * 1.15, p.isRelayTarget ? '#fbbf24' : '#38bdf8');
          fx.spawnCallout(p.x, p.y - p.radius - 28, `ORBITAL SURVEY: ${p.name}`, '#7dd3fc', `+${gainedData} DATA · ${mult.toFixed(1)}x YIELD`, 2.6);
        }
      } else if (fx) {
        fx.spawnEchoRing(p.x, p.y, p.radius * 1.08, '#38bdf8');
        fx.spawnCallout(p.x, p.y - p.radius - 26, `${p.name} TELEMETRY`, '#38bdf8', `${p.collectedSites}/${p.totalSites} SITES`, 1.7);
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
        if (callbacks.onDiscovery) callbacks.onDiscovery(false);
        if (fx) {
          fx.spawnEchoRing(a.x, a.y, a.radius * 1.4, '#fbbf24');
          fx.triggerDiscoveryBanner(entry, `+${a.rewardMinerals} MIN · +${gainedData} DATA · +${a.rewardFuel} FUEL`);
          fx.spawnCallout(a.x, a.y - 34, a.name, '#fbbf24', `+${a.rewardMinerals} MIN · +${gainedData} DATA · +${a.rewardFuel} FUEL`, 2.6);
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
      if (fx) fx.spawnCallout(ast.x, ast.y - 18, 'ORE VEIN PINGED', '#34d399', `+${gain} MIN`, 1.5);
    }
  }

  if (pulse.progress >= 1) {
    spaceWorld.state.scanPulse = null;
  }
  return newlyFound;
}
