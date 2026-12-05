// Core constants, JPL-inspired deep-space palette inks, physics tuning, and world scales.

export const SIM_STEP = 1 / 60;
export const SPACE_RADIUS = 2250;
export const SURFACE_WIDTH = 2400;
export const SURFACE_HEIGHT = 1700;

export const PALETTE = {
  spaceVoid: '#050811',
  spaceDeep: '#091020',
  panelBg: '#0c1424',
  panelBorder: '#243652',
  inkPrimary: '#edf2f7',
  inkSecondary: '#94a8c4',
  inkMuted: '#5b6f8c',
  cyanSignal: '#38bdf8',
  cyanBright: '#7dd3fc',
  amberKapton: '#f59e0b',
  amberWarm: '#fbbf24',
  emeraldBio: '#34d399',
  coralAlert: '#f97316',
  crimsonHull: '#ef4444',
  violetNebula: '#6366f1',
};

export const SHIP_TUNING = {
  baseThrust: 235,
  overdriveMult: 1.85,
  turnSpeed: 3.1,
  linearDrag: 0.985,
  maxSpeed: 340,
  fuelPerSecondThrust: 2.35,
  fuelPerSecondOverdrive: 6.2,
  energyRegenPerSec: 3.4,
  scanEnergyCost: 14,
  overdriveEnergyCostPerSec: 9,
  solarHarvestInnerR: 175,
  solarHarvestOuterR: 350,
  solarFuelPerSec: 6.5,
  solarEnergyPerSec: 18,
  solarBurnHullPerSec: 14,
  orbitRadiusMult: 1.85,
};

export const ROVER_TUNING = {
  baseAccel: 420,
  maxSpeed: 195,
  turnSpeed: 3.4,
  groundDrag: 0.89,
  iceDrag: 0.965,
  scanEnergyCost: 12,
  extractEnergyPerSec: 7.5,
  extractDurationSec: 0.95,
  roverRadius: 18,
};

export const MODE_TITLE = 'title';
export const MODE_SPACE = 'space';
export const MODE_SURFACE = 'surface';
export const MODE_VICTORY = 'victory';

export const SAVE_STORAGE_KEY = 'orbital_frontier_echoes_save_v1';
