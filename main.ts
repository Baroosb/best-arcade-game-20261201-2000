// Perihelion — hand-in program for the make.fun arcade bounty.
// Copies the static game and its screenshots into the output directory
// and writes the dossier the judge reads, using the kit's own library.
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate rebuilds the dossier with these caps; only text_max_bytes
// shapes the bytes, the rest mirror the scorer's limits.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

// The output directory is a mount the grader owns: never remove or
// recreate it — clear only the entries inside it, then write fresh.
mkdirSync(out, { recursive: true });
for (const name of readdirSync(out)) rmSync(join(out, name), { recursive: true, force: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`perihelion: handed in game + screenshots, dossier ${dossier.length} bytes`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`perihelion: dossier refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
