// Resource economy, cargo refining, emergency fabrication, and hazard damage calculations.

export function createEconomyState() {
  return {
    fuel: 92,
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

export function refineCargoToShip(econ) {
  const refinedMinerals = econ.cargoMinerals;
  econ.minerals += refinedMinerals;
  econ.cargo = 0;
  econ.cargoMinerals = 0;
  econ.cargoData = 0;
  return refinedMinerals;
}

export function synthesizeFieldFuel(econ) {
  if (econ.minerals < 6 || econ.energy < 22 || econ.fuel >= econ.maxFuel) return false;
  econ.minerals -= 6;
  econ.energy -= 22;
  econ.fuel = Math.min(econ.maxFuel, econ.fuel + 26);
  return true;
}

export function emergencyPatchHull(econ) {
  if (econ.minerals < 8 || econ.energy < 15 || econ.hull >= econ.maxHull) return false;
  econ.minerals -= 8;
  econ.energy -= 15;
  econ.hull = Math.min(econ.maxHull, econ.hull + 28);
  return true;
}

export function applyHazardDamage(econ, rawDamage) {
  const mitigation = Math.max(0.35, 1 - econ.shieldRating * 0.24);
  const actual = Math.max(1, rawDamage * mitigation);
  econ.hull = Math.max(12, econ.hull - actual);
  return actual;
}
