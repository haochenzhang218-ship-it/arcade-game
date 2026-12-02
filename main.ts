// Starlight Salvage, handed in: a Node 22 program (standard library only) that
// copies this repository's game/ and screenshots/ into /output and writes
// /output/dossier.json, the summary the judge reads, using the vendored make.fun
// library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The caps the gate enforces (reference/gate.json): the text cap shapes the
// dossier's bytes; the rest refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first problem; list every one this copy has, then
  // print its own words. A local run is where this is read, before submitting.
  console.error(checkEntry(outDir, caps, err));
  process.exitCode = 1;
}

/**
 * Every problem this entry has against the caps, one line each. It walks game/
 * and screenshots/ the way buildDossier does and names what is over a cap or
 * missing, so a failed local run says everything at once instead of one thing.
 */
function checkEntry(dir: string, limits: DossierCaps, err: Error): string {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  const fmt = (n: number): string => n.toLocaleString('en-US');

  const walk = (path: string, rel: string): { files: number; bytes: number; paths: string[] } => {
    let files = 0;
    let bytes = 0;
    const paths: string[] = [];
    let entries;
    try {
      entries = readdirSync(path, { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${rel} cannot be read`);
      return { files, bytes, paths };
    }
    for (const entry of entries) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(childRel) > (limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
        paths.push(childRel);
      }
      if (entry.isDirectory()) {
        const sub = walk(join(path, entry.name), childRel);
        files += sub.files;
        bytes += sub.bytes;
        paths.push(...sub.paths);
      } else if (entry.isFile()) {
        files += 1;
        bytes += statSync(join(path, entry.name)).size;
      } else {
        problems.push(`dossier: game/${childRel} is a link or special file, not a plain file`);
      }
    }
    return { files, bytes, paths };
  };

  if (!existsSync(gameDir)) {
    problems.push('dossier: game/ is missing (it holds the static files, index.html at its root)');
  } else {
    const tree = walk(gameDir, '');
    if (tree.paths.length > 0) {
      problems.push(`dossier cap: ${fmt(tree.paths.length)} paths under game/ are over ${fmt(limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)} bytes: ${tree.paths.slice(0, 3).join(', ')}`);
    }
    if (tree.files > (limits.game_max_files ?? Infinity)) {
      problems.push(`dossier cap: game/ has ${fmt(tree.files)} files (max ${fmt(limits.game_max_files ?? 0)})`);
    }
    if (tree.bytes > (limits.game_max_bytes ?? Infinity)) {
      problems.push(`dossier cap: game/ comes to ${fmt(tree.bytes)} bytes (max ${fmt(limits.game_max_bytes ?? 0)})`);
    }
    const indexPath = join(gameDir, 'index.html');
    if (!existsSync(indexPath)) {
      problems.push('dossier: game/index.html is missing (the page a browser opens)');
    } else if (statSync(indexPath).size > INDEX_HTML_MAX_BYTES) {
      problems.push(`dossier cap: game/index.html is ${fmt(statSync(indexPath).size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const maxShots = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir)) {
    problems.push('dossier: screenshots/ is missing (it holds the game screenshots)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) problems.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)})`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name} is not a valid screenshot name`);
      }
      const shotPath = join(shotsDir, name);
      const size = statSync(shotPath).size;
      if (size > maxShotBytes) problems.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
      const head = readFileSync(shotPath).subarray(0, 8);
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }

  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: ${problems.length === 1 ? '1 problem' : `${problems.length} problems`}:`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
