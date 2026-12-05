// Scientific discovery codex & catalog across space anomalies, mineral sites, biology, and First Light relics.

export const DISCOVERY_CATALOG = {
  'space-probe-k01': {
    id: 'space-probe-k01',
    title: 'Pioneer Relay K-01 Telemetry',
    category: 'SIGNAL',
    location: 'Inner Cygnus Orbit',
    summary: 'Recovered directional bearing log pointing toward three synchronized harmonic monoliths on Helios-4, Vesper-9, and Aurelia.',
    rewardText: '+10 MIN · +20 DATA · +18 FUEL',
  },
  'space-slingshot-buoy': {
    id: 'space-slingshot-buoy',
    title: 'Gravitational Slingshot Buoy',
    category: 'SIGNAL',
    location: 'Mid-Belt Corridor',
    summary: 'Precursor orbital station still generating coherent magneto-gravity pulses; boosted ship capacitors on flyby.',
    rewardText: '+8 MIN · +22 DATA · +25 FUEL',
  },
  'space-hyperion-hulk': {
    id: 'space-hyperion-hulk',
    title: 'USV Hyperion-III Black Box',
    category: 'RELIC',
    location: 'Outer Asteroid Belt',
    summary: 'Humanity’s prior survey cruiser. Final crew logs confirm The Silent Archive is locked behind three planetary relays.',
    rewardText: '+22 MIN · +30 DATA · +15 FUEL',
  },
  'helios-obelisk': {
    id: 'helios-obelisk',
    title: 'Solar Harmonic Obelisk',
    category: 'FIRST LIGHT RELAY',
    location: 'Helios-4',
    summary: 'Vitreous basalt spire tuned to Cygnus-Prime flare oscillations. Calibration complete — Relay Lock 1/3 transmitting.',
    rewardText: 'RELAY 1/3 · +40 DATA',
  },
  'helios-fulgurite': {
    id: 'helios-fulgurite',
    title: 'Glass Meteorite Fulgurite',
    category: 'MINERAL',
    location: 'Helios-4',
    summary: 'Lightning-fused iron-titanium glass containing microscopic lattice memories from early orbital bombardment.',
    rewardText: '+14 MIN · +18 DATA',
  },
  'helios-canyon-shrine': {
    id: 'helios-canyon-shrine',
    title: 'Sunken Heliodome Ruins',
    category: 'RELIC',
    location: 'Helios-4',
    summary: 'Half-buried stone astrolabe aligning the inner planets with an outer orbital ring coordinate.',
    rewardText: '+8 MIN · +28 DATA',
  },
  'vesper-relay-dome': {
    id: 'vesper-relay-dome',
    title: 'Sub-Glacial Relay Spire',
    category: 'FIRST LIGHT RELAY',
    location: 'Vesper-9',
    summary: 'Cryogenic resonator encased in blue nitrogen ice. Resonance synchronized — Relay Lock 2/3 active.',
    rewardText: 'RELAY 2/3 · +45 DATA',
  },
  'vesper-methane-core': {
    id: 'vesper-methane-core',
    title: 'Fossilized Cryo-Vents',
    category: 'MINERAL',
    location: 'Vesper-9',
    summary: 'Deuterium-rich crystalline ice needles extracted beside active nitrogen geysers.',
    rewardText: '+16 MIN · +20 DATA · +12 FUEL',
  },
  'vesper-frozen-leviathan': {
    id: 'vesper-frozen-leviathan',
    title: 'Glacial Acoustic Fossil',
    category: 'BIO',
    location: 'Vesper-9',
    summary: 'Silicon-shelled pelagic organism preserved beneath two kilometers of ancient sea ice.',
    rewardText: '+6 MIN · +32 DATA',
  },
  'aurelia-conduit': {
    id: 'aurelia-conduit',
    title: 'Living Conduit Monolith',
    category: 'FIRST LIGHT RELAY',
    location: 'Aurelia',
    summary: 'Bioluminescent mycelium threads weave around a precursor crystal transmitter — Relay Lock 3/3 online.',
    rewardText: 'RELAY 3/3 · +50 DATA',
  },
  'aurelia-amber-hive': {
    id: 'aurelia-amber-hive',
    title: 'Symbiotic Spore Sanctuary',
    category: 'BIO',
    location: 'Aurelia',
    summary: 'Resonant flora emitting rhythmic cyan photoluminescence in reply to the rover spectrograph.',
    rewardText: '+10 MIN · +34 DATA',
  },
  'aurelia-xenofiber': {
    id: 'aurelia-xenofiber',
    title: 'Luminescent Crystal Reef',
    category: 'MINERAL',
    location: 'Aurelia',
    summary: 'Self-repairing photonic polymer clusters harvested from shallow iridescent pools.',
    rewardText: '+18 MIN · +22 DATA',
  },
  'nyx-core-crystal': {
    id: 'nyx-core-crystal',
    title: 'Pyrite-Obsidian Harmonic Matrix',
    category: 'MINERAL',
    location: 'Nyx-17',
    summary: 'Room-temperature superconductor lattice forged under extreme tidal pressure beside active magma vents.',
    rewardText: '+28 MIN · +42 DATA',
  },
  'nyx-forge-altar': {
    id: 'nyx-forge-altar',
    title: 'Tidal Forge Calibration Vault',
    category: 'RELIC',
    location: 'Nyx-17',
    summary: 'Precursor metallurgical archive detailing the alloy architecture of The Silent Archive’s central ring.',
    rewardText: '+18 MIN · +52 DATA',
  },
  'archive-pylon-alpha': {
    id: 'archive-pylon-alpha',
    title: 'Archive Harmonic Pylon Alpha',
    category: 'ARCHIVE',
    location: 'The Silent Archive',
    summary: 'Primary phase condenser stabilized; interstellar carrier wave amplification rising across sector.',
    rewardText: '+15 MIN · +45 DATA',
  },
  'archive-nexus-core': {
    id: 'archive-nexus-core',
    title: 'The First Light Core Nexus',
    category: 'ARCHIVE',
    location: 'The Silent Archive',
    summary: 'Ancient interstellar beacon restored! A coherent beam of First Light pierces deep space toward distant habitable worlds.',
    rewardText: 'EXPEDITION COMPLETE · +100 DATA',
  },
};

export function createDiscoveryLog() {
  return {
    entries: [],
    discoveredIds: new Set(),
  };
}

export function recordDiscovery(log, discoveryId, cycleStamp, customOverride = null) {
  if (log.discoveredIds.has(discoveryId)) return null;
  const template = customOverride ?? DISCOVERY_CATALOG[discoveryId];
  if (!template) return null;
  log.discoveredIds.add(discoveryId);
  const entry = {
    ...template,
    cycle: Number(cycleStamp.toFixed(1)),
  };
  log.entries.unshift(entry);
  return entry;
}
