// SLIPSTREAM SERENADE — hand-in program (Node 22, standard library only).
//
// The entry is the game/ folder beside this file: plain static files a desktop
// browser loads offline (game/index.html plus its ES modules, no library, no
// network request). This program copies game/ and screenshots/ to /output and
// writes /output/dossier.json with buildDossier from the vendored make.fun
// library, the summary the judge reads. The scorer rebuilds the dossier with
// the same library and compares it byte for byte, so the caps below are the
// scorer's own: only text_max_bytes shapes the bytes, the rest refuse an
// entry the scorer would refuse.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// /output is a mount point in the grader: this program only creates it with
// mkdirSync and writes files inside it, never removing or re-permissioning
// the directory itself. Both grader runs must write the same bytes, so
// nothing here reads a clock or a random source.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

/** The scorer's caps: 160 KiB of dossier text, 4 screenshots of 256 KiB, 993 game entries, 48 MiB. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal. The grader keeps a run's output
  // from the entrant, so a local run is where this line is read: it names the
  // refusal and the cap that made it, and the program exits 1 with no dossier.
  console.error(`main.ts: no dossier.json written: ${err.message}${err.limit ? ` (cap: ${err.limit})` : ''}`);
  process.exitCode = 1;
}
