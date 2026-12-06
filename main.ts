/**
 * Orbital Frontier — Echoes of the First Light (v2 3D WebGL Edition).
 * Packages static game files, Three.js vendored runtime, fonts, and QA screenshots
 * into a verified make.fun game dossier inside MAKEFUN_OUTPUT_DIR.
 */
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, chmodSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/**
 * Recursively copy `src` into `dest` ensuring every directory has mode 0o755
 * and every regular file has mode 0o644 so sandbox readers with UID != 65534
 * can read all emitted outputs cleanly.
 */
function copyTreeReadable(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true, mode: 0o755 });
  chmodSync(dest, 0o755);
  const entries = readdirSync(src, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    const stat = lstatSync(srcPath);
    if (stat.isDirectory()) {
      copyTreeReadable(srcPath, destPath);
    } else if (stat.isFile()) {
      cpSync(srcPath, destPath);
      chmodSync(destPath, 0o644);
    }
  }
}

function main(): void {
  const gameSrc = join(ROOT_DIR, 'game');
  const shotsSrc = join(ROOT_DIR, 'screenshots');

  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyTreeReadable(gameSrc, join(OUTPUT_DIR, 'game'));

  const shotsDest = join(OUTPUT_DIR, 'screenshots');
  mkdirSync(shotsDest, { recursive: true, mode: 0o755 });
  chmodSync(shotsDest, 0o755);
  if (existsSync(shotsSrc)) {
    copyTreeReadable(shotsSrc, shotsDest);
  }

  try {
    const dossierBytes = buildDossier(OUTPUT_DIR, GATE_CAPS);
    const dossierPath = join(OUTPUT_DIR, 'dossier.json');
    writeFileSync(dossierPath, dossierBytes, { mode: 0o644 });
    chmodSync(dossierPath, 0o644);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`ORBITAL FRONTIER dossier validation failed (${err.limit ?? 'gate'}): ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
