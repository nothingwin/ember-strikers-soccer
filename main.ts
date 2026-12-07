// Ember Strikers — entrypoint. Copies game/ and screenshots/ into the
// output directory and writes dossier.json with buildDossier from the kit's
// vendor library. Node 22 standard library only; no network, no install.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO = resolve(import.meta.dirname);
const OUT = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : '/output';

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function main() {
  const gameDir = join(REPO, 'game');
  const shotsDir = join(REPO, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    fail('game/index.html is missing');
  }
  if (!existsSync(shotsDir)) {
    fail('screenshots/ is missing');
  }
  const shots = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    fail(`screenshots/ holds ${shots.length} images, need 3 or 4`);
  }
  mkdirSync(OUT, { recursive: true });
  // Copy the playable game and its screenshots into the output directory.
  cpSync(gameDir, join(OUT, 'game'), { recursive: true });
  cpSync(shotsDir, join(OUT, 'screenshots'), { recursive: true });
  const dossier = buildDossier(OUT, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(OUT, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(OUT, 'dossier.json')} (${dossier.length} bytes)`);
  console.log(`main.ts: game + ${shots.length} screenshots copied to ${OUT}`);
}

main();
