// Ship & Rover upgrade bay definitions and effect computations.

export const UPGRADE_DEFS = [
  {
    id: 'thruster',
    name: 'Ion Thruster Core',
    category: 'Spacecraft',
    maxLevel: 3,
    costs: [
      { minerals: 14, data: 20 },
      { minerals: 26, data: 45 },
      { minerals: 40, data: 80 },
    ],
    effectLabel: (lvl) => `+${lvl * 22}% thrust · -${lvl * 14}% propellant burn`,
    description: 'High-efficiency magnetoplasmadynamic nozzle reducing delta-V propellant cost on deep frontier arcs.',
  },
  {
    id: 'fuelTank',
    name: 'Cryo Propellant Tank',
    category: 'Spacecraft',
    maxLevel: 3,
    costs: [
      { minerals: 12, data: 15 },
      { minerals: 24, data: 35 },
      { minerals: 38, data: 70 },
    ],
    effectLabel: (lvl) => `Max Fuel: ${100 + lvl * 40}`,
    description: 'Pressurized auxiliary deuterium bladders extending safe round-trip jump radius.',
  },
  {
    id: 'scanner',
    name: 'Deep-Range Interferometer',
    category: 'Science',
    maxLevel: 3,
    costs: [
      { minerals: 12, data: 22 },
      { minerals: 22, data: 45 },
      { minerals: 36, data: 85 },
    ],
    effectLabel: (lvl) => `+${lvl * 35}% scan radius · +${lvl * 20}% data yield`,
    description: 'Tri-band harmonic array expanding scan wavefront reach and decrypting subtle First Light echoes.',
  },
  {
    id: 'hull',
    name: 'Thermal / Cryo Hull Plating',
    category: 'Survival',
    maxLevel: 3,
    costs: [
      { minerals: 16, data: 20 },
      { minerals: 28, data: 48 },
      { minerals: 44, data: 85 },
    ],
    effectLabel: (lvl) => `Max Hull: ${100 + lvl * 35} · -${lvl * 24}% hazard dmg`,
    description: 'Aerogel-ceramic ablative armor required for safe landings on extreme thermal worlds like Nyx-17.',
  },
  {
    id: 'roverDrive',
    name: 'Articulated Rover Drive',
    category: 'Rover',
    maxLevel: 3,
    costs: [
      { minerals: 14, data: 18 },
      { minerals: 25, data: 40 },
      { minerals: 38, data: 75 },
    ],
    effectLabel: (lvl) => `+${lvl * 18}% rover speed · enhanced ice grip`,
    description: 'Independent torque-vectoring wheel actuators improving speed and icy slope traction.',
  },
  {
    id: 'cargoBay',
    name: 'Modular Cargo Bay',
    category: 'Logistics',
    maxLevel: 3,
    costs: [
      { minerals: 12, data: 15 },
      { minerals: 22, data: 36 },
      { minerals: 34, data: 68 },
    ],
    effectLabel: (lvl) => `Cargo Cap: ${40 + lvl * 25} t`,
    description: 'Expands lander payload frame so surface expeditions haul richer mineral hauls per descent.',
  },
  {
    id: 'drillRig',
    name: 'Deep-Core Extraction Rig',
    category: 'Rover',
    maxLevel: 3,
    costs: [
      { minerals: 15, data: 25 },
      { minerals: 28, data: 50 },
      { minerals: 42, data: 90 },
    ],
    effectLabel: (lvl) => `+${lvl * 30}% mineral yield · faster extraction`,
    description: 'Resonant plasma core drill accelerating sample collection and boosting mineral purity.',
  },
];

export function createUpgradesState() {
  return {
    thruster: 0,
    fuelTank: 0,
    scanner: 0,
    hull: 0,
    roverDrive: 0,
    cargoBay: 0,
    drillRig: 0,
  };
}

export function getUpgradeCost(upgradeId, currentLevel) {
  const def = UPGRADE_DEFS.find((u) => u.id === upgradeId);
  if (!def || currentLevel >= def.maxLevel) return null;
  return def.costs[currentLevel];
}

export function canAffordUpgrade(econ, upgrades, upgradeId) {
  const cost = getUpgradeCost(upgradeId, upgrades[upgradeId] ?? 0);
  if (!cost) return false;
  return econ.minerals >= cost.minerals && econ.data >= cost.data;
}

export function purchaseUpgrade(econ, upgrades, upgradeId) {
  const level = upgrades[upgradeId] ?? 0;
  const cost = getUpgradeCost(upgradeId, level);
  if (!cost || econ.minerals < cost.minerals || econ.data < cost.data) return null;
  econ.minerals -= cost.minerals;
  econ.data -= cost.data;
  upgrades[upgradeId] = level + 1;
  syncEconomyFromUpgrades(econ, upgrades);
  return upgrades[upgradeId];
}

export function syncEconomyFromUpgrades(econ, upgrades) {
  const oldMaxFuel = econ.maxFuel;
  const oldMaxHull = econ.maxHull;
  econ.maxFuel = 100 + (upgrades.fuelTank ?? 0) * 40;
  econ.maxHull = 100 + (upgrades.hull ?? 0) * 35;
  econ.maxCargo = 40 + (upgrades.cargoBay ?? 0) * 25;
  econ.shieldRating = upgrades.hull ?? 0;
  if (econ.maxFuel > oldMaxFuel) econ.fuel = Math.min(econ.maxFuel, econ.fuel + (econ.maxFuel - oldMaxFuel));
  if (econ.maxHull > oldMaxHull) econ.hull = Math.min(econ.maxHull, econ.hull + (econ.maxHull - oldMaxHull));
}
