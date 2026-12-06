// Resource economy, cargo refining, emergency fabrication, hazard damage, & discovery perks.

import { hasDiscoveryPerk } from '../world/discoveryCodex.js';

export function createEconomyState() {
  return {
    fuel: 94,
    maxFuel: 100,
    energy: 100,
    maxEnergy: 100,
    hull: 100,
    maxHull: 100,
    minerals: 18,
    data: 15,
    cargo: 0,
    maxCargo: 40,
    cargoMinerals: 0,
    cargoData: 0,
    cycles: 0.0,
    relayLocks: {
      'helios-4': false,
      'vesper-9': false,
      aurelia: false,
    },
    archiveRestored: false,
    shieldRating: 0,
    slingshotCharges: 0,
  };
}

export function countRelayLocks(econ) {
  let count = 0;
  for (const key of Object.keys(econ.relayLocks)) {
    if (econ.relayLocks[key]) count += 1;
  }
  return count;
}

export function addSurfaceCargo(econ, minerals, data, cargoMass) {
  const available = Math.max(0, econ.maxCargo - econ.cargo);
  const loadedMass = Math.min(available, cargoMass);
  const ratio = cargoMass > 0 ? loadedMass / cargoMass : 1;
  const gainedMinerals = Math.round(minerals * ratio);
  econ.cargo = Math.min(econ.maxCargo, econ.cargo + loadedMass);
  econ.cargoMinerals += gainedMinerals;
  econ.data += data;
  return {
    gainedMinerals,
    gainedData: data,
    cappedByCargo: loadedMass < cargoMass,
  };
}

export function refineCargoToShip(econ, log = null) {
  const bonus = hasDiscoveryPerk(log, 'mineralRefineBoost') ? 1.1 : 1.0;
  const refinedMinerals = Math.round(econ.cargoMinerals * bonus);
  econ.minerals += refinedMinerals;
  econ.cargo = 0;
  econ.cargoMinerals = 0;
  econ.cargoData = 0;
  return refinedMinerals;
}

export function synthesizeFieldFuel(econ, log = null) {
  if (econ.minerals < 6 || econ.energy < 22 || econ.fuel >= econ.maxFuel) return false;
  const mult = hasDiscoveryPerk(log, 'fuelSynthBoost') ? 1.2 : 1.0;
  econ.minerals -= 6;
  econ.energy -= 22;
  econ.fuel = Math.min(econ.maxFuel, econ.fuel + Math.round(26 * mult));
  return true;
}

export function emergencyPatchHull(econ, log = null) {
  if (econ.minerals < 8 || econ.energy < 15 || econ.hull >= econ.maxHull) return false;
  const mult = hasDiscoveryPerk(log, 'hullPatchBoost') ? 1.25 : 1.0;
  econ.minerals -= 8;
  econ.energy -= 15;
  econ.hull = Math.min(econ.maxHull, econ.hull + Math.round(28 * mult));
  return true;
}

export function applyHazardDamage(econ, rawDamage, log = null) {
  const perkMit = hasDiscoveryPerk(log, 'armorResonance') ? 0.82 : 1.0;
  const mitigation = Math.max(0.32, (1 - econ.shieldRating * 0.24) * perkMit);
  const actual = Math.max(1, rawDamage * mitigation);
  econ.hull = Math.max(12, econ.hull - actual);
  return actual;
}
