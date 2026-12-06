// Scientific discovery codex (16 entries) + active next-move expedition perks when unlocked.

export const DISCOVERY_CATALOG = {
  'space-probe-k01': {
    id: 'space-probe-k01',
    title: 'Pioneer Relay K-01 Telemetry',
    category: 'SIGNAL',
    location: 'Inner Cygnus Orbit',
    summary: 'Recovered bearing carrier tracing three First Light monoliths across Helios-4, Vesper-9, and Aurelia.',
    rewardText: '+10 MIN · +20 DATA · +18 FUEL',
    perkKey: 'bearingLock',
    perkLabel: 'PERK: +15% Scan Reach',
  },
  'space-slingshot-buoy': {
    id: 'space-slingshot-buoy',
    title: 'Gravitational Slingshot Buoy',
    category: 'SIGNAL',
    location: 'Mid-Belt Corridor',
    summary: 'Precursor navigation buoy emitting phase-locked gravity impulses that amplify planetary slingshots.',
    rewardText: '+8 MIN · +22 DATA · +25 FUEL',
    perkKey: 'slingshotAmp',
    perkLabel: 'PERK: +35% Slingshot Boost',
  },
  'space-hyperion-hulk': {
    id: 'space-hyperion-hulk',
    title: 'USV Hyperion-III Black Box',
    category: 'RELIC',
    location: 'Outer Asteroid Belt',
    summary: 'Prior survey cruiser black box proving Thermal Hull Mk-I unlocks Nyx-17 and Archive shield frequencies.',
    rewardText: '+22 MIN · +30 DATA · +15 FUEL',
    perkKey: 'salvageEfficiency',
    perkLabel: 'PERK: -12% Asteroid Collisions',
  },
  'helios-obelisk': {
    id: 'helios-obelisk',
    title: 'Solar Harmonic Obelisk',
    category: 'FIRST LIGHT RELAY',
    location: 'Helios-4',
    summary: 'Vitreous basalt spire locked to Cygnus-Prime flares. Relay 1/3 transmitting harmonic beam across orbit.',
    rewardText: 'RELAY 1/3 · +40 DATA · +10 FUEL',
    perkKey: 'relayScanDiscount',
    perkLabel: 'PERK: -20% Scan Energy Cost',
  },
  'helios-fulgurite': {
    id: 'helios-fulgurite',
    title: 'Glass Meteorite Fulgurite',
    category: 'MINERAL',
    location: 'Helios-4',
    summary: 'Lightning-fused iron-titanium glass containing lattice signatures from primordial bombardment.',
    rewardText: '+14 MIN · +18 DATA',
    perkKey: 'mineralRefineBoost',
    perkLabel: 'PERK: +10% Cargo Refine Yield',
  },
  'helios-canyon-shrine': {
    id: 'helios-canyon-shrine',
    title: 'Sunken Heliodome Ruins',
    category: 'RELIC',
    location: 'Helios-4',
    summary: 'Half-buried stone astrolabe aligning the inner worlds with The Silent Archive orbital plane.',
    rewardText: '+8 MIN · +28 DATA',
    perkKey: 'solarHarvestBoost',
    perkLabel: 'PERK: +25% Coronal Harvest',
  },
  'vesper-relay-dome': {
    id: 'vesper-relay-dome',
    title: 'Sub-Glacial Relay Spire',
    category: 'FIRST LIGHT RELAY',
    location: 'Vesper-9',
    summary: 'Cryogenic resonator encased in deep nitrogen ice. Relay Lock 2/3 broadcasting phase harmonics.',
    rewardText: 'RELAY 2/3 · +45 DATA · +12 FUEL',
    perkKey: 'cryoEfficiency',
    perkLabel: 'PERK: +25% Overdrive Efficiency',
  },
  'vesper-methane-core': {
    id: 'vesper-methane-core',
    title: 'Fossilized Cryo-Vents',
    category: 'MINERAL',
    location: 'Vesper-9',
    summary: 'Deuterium-rich crystalline ice needles extracted beside active nitrogen geysers.',
    rewardText: '+16 MIN · +20 DATA · +14 FUEL',
    perkKey: 'fuelSynthBoost',
    perkLabel: 'PERK: +20% Field Fuel Yield',
  },
  'vesper-frozen-leviathan': {
    id: 'vesper-frozen-leviathan',
    title: 'Glacial Acoustic Fossil',
    category: 'BIO',
    location: 'Vesper-9',
    summary: 'Silicon-shelled pelagic organism preserved beneath two kilometers of ancient sea ice.',
    rewardText: '+6 MIN · +32 DATA',
    perkKey: 'seismicReveal',
    perkLabel: 'PERK: Deep-Seam Radar Reveal',
  },
  'aurelia-conduit': {
    id: 'aurelia-conduit',
    title: 'Living Conduit Monolith',
    category: 'FIRST LIGHT RELAY',
    location: 'Aurelia',
    summary: 'Bioluminescent mycelium threads weave around a precursor transmitter — Relay Lock 3/3 online.',
    rewardText: 'RELAY 3/3 · +50 DATA',
    perkKey: 'archiveUnlock',
    perkLabel: 'PERK: Archive Veil Synchronized',
  },
  'aurelia-amber-hive': {
    id: 'aurelia-amber-hive',
    title: 'Symbiotic Spore Sanctuary',
    category: 'BIO',
    location: 'Aurelia',
    summary: 'Resonant flora pulsing photoluminescent waves in phase with the rover spectrograph.',
    rewardText: '+10 MIN · +34 DATA',
    perkKey: 'passiveRegenBoost',
    perkLabel: 'PERK: +35% Energy Recharge',
  },
  'aurelia-xenofiber': {
    id: 'aurelia-xenofiber',
    title: 'Luminescent Crystal Reef',
    category: 'MINERAL',
    location: 'Aurelia',
    summary: 'Self-repairing photonic polymer veins gathered beside iridescent fungal terraces.',
    rewardText: '+18 MIN · +22 DATA',
    perkKey: 'hullPatchBoost',
    perkLabel: 'PERK: +25% Hull Patch Output',
  },
  'nyx-core-crystal': {
    id: 'nyx-core-crystal',
    title: 'Pyrite-Obsidian Harmonic Matrix',
    category: 'MINERAL',
    location: 'Nyx-17',
    summary: 'Room-temperature superconductor lattice forged under extreme magma pressure.',
    rewardText: '+28 MIN · +42 DATA',
    perkKey: 'drillBoost',
    perkLabel: 'PERK: +30% Extraction Rate',
  },
  'nyx-forge-altar': {
    id: 'nyx-forge-altar',
    title: 'Tidal Forge Calibration Vault',
    category: 'RELIC',
    location: 'Nyx-17',
    summary: 'Precursor metallurgical archive detailing the alloy architecture of The Silent Archive.',
    rewardText: '+18 MIN · +52 DATA',
    perkKey: 'armorResonance',
    perkLabel: 'PERK: +18% Hazard Resistance',
  },
  'archive-pylon-alpha': {
    id: 'archive-pylon-alpha',
    title: 'Archive Harmonic Pylon Alpha',
    category: 'ARCHIVE',
    location: 'The Silent Archive',
    summary: 'Ancient memory capacitor routing First Light phase modulation directly into the central Nexus.',
    rewardText: '+15 MIN · +65 DATA',
    perkKey: 'archiveCapacitor',
    perkLabel: 'PERK: Core Phase Charged',
  },
  'archive-core-nexus': {
    id: 'archive-core-nexus',
    title: 'The First Light Core Nexus',
    category: 'ARCHIVE',
    location: 'The Silent Archive',
    summary: 'Cygnus-Prime beacon ignited. Humanity’s archival horizon transmits cleanly across deep space.',
    rewardText: 'EXPEDITION COMPLETE · +150 DATA',
    perkKey: 'beaconIgnited',
    perkLabel: 'VICTORY: First Light Active',
  },
};

export function createDiscoveryLog() {
  return {
    entries: [],
    discoveredIds: new Set(),
    perks: new Set(),
  };
}

export function hasDiscoveryPerk(log, perkKey) {
  return Boolean(log && log.perks && log.perks.has(perkKey));
}

export function recordDiscovery(log, discoveryId, cycleStamp) {
  const def = DISCOVERY_CATALOG[discoveryId];
  if (!def || log.discoveredIds.has(discoveryId)) return null;
  log.discoveredIds.add(discoveryId);
  if (def.perkKey) log.perks.add(def.perkKey);
  const entry = {
    ...def,
    cycle: Number(cycleStamp.toFixed(1)),
  };
  log.entries.unshift(entry);
  return entry;
}
