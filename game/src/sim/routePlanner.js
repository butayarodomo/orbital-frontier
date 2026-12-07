// Route decision engine: compares Direct Burn vs Gravity Drift fuel/time budgets, return-to-corona safety & outer-rim yield.

import { SHIP_TUNING } from '../config.js';
import { STAR_DEF } from '../world/starSystemData.js';

export const ROUTE_MODE_BURN = 'burn';
export const ROUTE_MODE_DRIFT = 'drift';

export const WORLD_PAYOUT_MULT = {
  'helios-4': 1.0,
  'vesper-9': 1.4,
  aurelia: 1.8,
  'nyx-17': 2.5,
  'silent-archive': 3.0,
};

export function getWorldPayoutMult(planetId) {
  return WORLD_PAYOUT_MULT[planetId] ?? 1.0;
}

function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-4) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

export function evaluateRouteOptions(ship, target, econ, upgrades, planets = []) {
  if (!target) {
    return {
      distGm: 0,
      burnFuel: 0,
      burnCycles: 0,
      driftFuel: 0,
      driftCycles: 0,
      returnToCoronaFuel: 0,
      burnReturnMargin: Math.round(econ.fuel),
      driftReturnMargin: Math.round(econ.fuel),
      payoutMult: 1.0,
      slingshotEnRoute: false,
    };
  }

  const distGm = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y));
  const thrusterLvl = upgrades.thruster ?? 0;
  const fuelEfficiency = Math.max(0.42, 1 - thrusterLvl * 0.14);
  const speedScale = 1 + thrusterLvl * 0.16;

  // Direct Burn: continuous thrust (~265 Gm/sec effective)
  const burnSecs = distGm / (265 * speedScale);
  const burnFuel = distGm <= 35 ? 0 : Math.max(1, Math.round(burnSecs * SHIP_TUNING.fuelPerSecondThrust * 1.15 * fuelEfficiency));
  const burnCycles = Number((burnSecs * 0.05).toFixed(1));

  // Gravity Drift: inertial coasting saves ~48% propellant at ~1.8x transit cycles
  const driftSecs = distGm / (148 * speedScale);
  const driftFuel = distGm <= 35 ? 0 : Math.max(1, Math.round(burnFuel * 0.52));
  const driftCycles = Number((driftSecs * 0.05).toFixed(1));

  const targetDistFromStar = Math.hypot(target.x, target.y);
  const returnDistToCorona = Math.max(0, targetDistFromStar - STAR_DEF.coronaRadius);
  const returnToCoronaFuel = Math.round((returnDistToCorona / (240 * speedScale)) * SHIP_TUNING.fuelPerSecondThrust * 0.72 * fuelEfficiency);

  const slingshotEnRoute = planets.some((p) => {
    if (p.id === target.id) return false;
    const dSeg = pointToSegmentDist(p.x, p.y, ship.x, ship.y, target.x, target.y);
    return dSeg > p.radius * 1.1 && dSeg < p.radius * 3.4;
  });

  return {
    distGm,
    burnFuel,
    burnCycles,
    driftFuel,
    driftCycles,
    returnToCoronaFuel,
    burnReturnMargin: Math.round(econ.fuel - burnFuel - returnToCoronaFuel),
    driftReturnMargin: Math.round(econ.fuel - driftFuel - returnToCoronaFuel),
    payoutMult: getWorldPayoutMult(target.id),
    slingshotEnRoute,
  };
}
