// Core instrumentation inks, 3D scale mappings, physics constants, and expedition state enums.

export const SIM_STEP = 1 / 60;
export const SPACE_RADIUS = 2300;
export const SPACE_TO_3D = 0.085;
export const SURFACE_WIDTH = 2400;
export const SURFACE_HEIGHT = 1700;
export const SURFACE_TO_3D = 0.095;

export const PALETTE = {
  spaceVoid: '#04070f',
  spaceDeep: '#09111f',
  panelBg: 'rgba(7, 12, 24, 0.80)',
  cardBg: 'rgba(13, 21, 38, 0.88)',
  inkPrimary: '#f1f5f9',
  inkSecondary: '#9cb0cc',
  inkMuted: '#637894',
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
  baseThrust: 245,
  overdriveMult: 1.85,
  turnSpeed: 3.3,
  linearDrag: 0.985,
  maxSpeed: 355,
  fuelPerSecondThrust: 2.25,
  fuelPerSecondOverdrive: 6.0,
  energyRegenPerSec: 3.8,
  scanEnergyCost: 14,
  overdriveEnergyCostPerSec: 8.5,
  solarHarvestInnerR: 175,
  solarHarvestOuterR: 350,
  solarFuelPerSec: 6.8,
  solarEnergyPerSec: 20,
  solarBurnHullPerSec: 14,
  orbitRadiusMult: 1.9,
  slingshotMinDist: 70,
  slingshotMaxDist: 165,
  slingshotBoostVel: 65,
};

export const ROVER_TUNING = {
  baseAccel: 430,
  maxSpeed: 205,
  turnSpeed: 3.6,
  groundDrag: 0.89,
  iceDrag: 0.964,
  scanEnergyCost: 12,
  extractEnergyPerSec: 7.0,
  extractDurationSec: 0.9,
  roverRadius: 18,
};

export const MODE_TITLE = 'title';
export const MODE_SPACE = 'space';
export const MODE_SURFACE = 'surface';
export const MODE_VICTORY = 'victory';

export const SAVE_STORAGE_KEY = 'orbital_frontier_echoes_3d_v2';
