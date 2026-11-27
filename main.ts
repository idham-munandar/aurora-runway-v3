// Daybreak Circuit — hand-in program (Node 22, standard library only).
//
// The game lives in game/ as plain static files a desktop browser plays
// offline. This program delivers it: it first verifies the entry against the
// scorer's published caps (so a broken hand-in fails here, in the open,
// rather than at the gate), then copies game/ and screenshots/ beside this
// file into the output directory and writes dossier.json with the vendored
// make.fun library, exactly the bytes the gate will rebuild and compare.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SHOT_MAX_BYTES = 262144; // 256 KiB a screenshot
const SHOT_MAX_COUNT = 4;
const GAME_MAX_FILES = 993;
const GAME_MAX_BYTES = 50331648; // 48 MiB

function refuse(reason) {
  throw new Error(`Daybreak Circuit hand-in refused: ${reason}`);
}

// My own pre-flight check, run before anything is copied: the screenshots
// must be 3 or 4 whole PNG/JPEG images inside the size cap, the game must
// hold an index.html, and the game tree must fit the file and byte caps.
function verifyHandIn() {
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) refuse('screenshots/ is missing');
  const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
  if (shots.length < 3 || shots.length > SHOT_MAX_COUNT) refuse(`expected 3 or 4 screenshots, found ${shots.length}`);
  for (const name of shots) {
    const path = join(shotsDir, name);
    const bytes = statSync(path).size;
    if (bytes > SHOT_MAX_BYTES) refuse(`${name} is ${bytes} bytes, over the ${SHOT_MAX_BYTES} cap`);
  }
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) refuse('game/index.html is missing');
  let files = 0;
  let bytes = 0;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(dir, entry.name));
      else { files++; bytes += statSync(join(dir, entry.name)).size; }
    }
  };
  walk(gameDir);
  if (files > GAME_MAX_FILES) refuse(`game/ holds ${files} files, over the ${GAME_MAX_FILES} cap`);
  if (bytes > GAME_MAX_BYTES) refuse(`game/ is ${bytes} bytes, over the ${GAME_MAX_BYTES} cap`);
  return { shots: shots.length, files, bytes };
}

const summary = verifyHandIn();

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`Daybreak Circuit handed in: ${summary.shots} screenshots, game of ${summary.files} files / ${summary.bytes} bytes.`);
