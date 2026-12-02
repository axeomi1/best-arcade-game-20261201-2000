// Ember Orbit — the hand-in program (Node 22, standard library only).
//
// The game is plain static files under game/ (game/index.html plus its ES
// modules, no library, no network request) and the screenshots under
// screenshots/ (the first by name is the cover). This program copies both
// into /output and writes /output/dossier.json, the summary the judge reads,
// with the vendored make.fun library — then checks its own work: the dossier
// is built twice and the two runs must agree byte for byte, so the grader's
// two runs can never disagree either.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// dossier's bytes; the rest refuse an entry the scorer would refuse — more
// than 4 screenshots or one over 256 KiB, more than 993 files in game/ or
// 48 MiB of game files in all, or a path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Walk a directory tree the way the dossier does: every file, directory and
// link counts as an entry, and plain files only — a symlink or special file
// under game/ would fail the gate, so it fails here first.
function walkTree(root: string): { files: { rel: string; bytes: number }[]; entries: number; problems: string[] } {
  const files: { rel: string; bytes: number }[] = [];
  const problems: string[] = [];
  let entries = 0;
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    let listing;
    try {
      listing = readdirSync(rel === '' ? root : join(root, rel), { withFileTypes: true });
    } catch {
      problems.push(`${root} cannot be read`);
      continue;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries++;
      if (Buffer.byteLength(path) > caps.game_path_max_bytes) {
        problems.push(`game/${path} is a path of ${Buffer.byteLength(path)} bytes (max ${caps.game_path_max_bytes})`);
      }
      const full = join(root, path);
      const st = lstatSync(full);
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) files.push({ rel: path, bytes: st.size });
      else problems.push(`game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  }
  return { files, entries, problems };
}

function checkGameTree(): string[] {
  const problems: string[] = [];
  const gameRoot = join(outDir, 'game');
  if (!existsSync(gameRoot) || !lstatSync(gameRoot).isDirectory()) {
    return ['game/ is missing or not a directory (it is a directory of static files, its index.html at its root)'];
  }
  const { files, entries, problems: walkProblems } = walkTree(gameRoot);
  problems.push(...walkProblems);
  if (entries > caps.game_max_files) problems.push(`game/ has ${entries} files and directories (max ${caps.game_max_files})`);
  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > caps.game_max_bytes) problems.push(`game/'s files come to ${total} bytes (max ${caps.game_max_bytes})`);
  const index = files.find((f) => f.rel === 'index.html');
  if (!index) problems.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (index.bytes > 1024 * 1024) problems.push(`game/index.html is ${index.bytes} bytes (max ${1024 * 1024})`);
  return problems;
}

function checkScreenshots(): string[] {
  const problems: string[] = [];
  const shotsRoot = join(outDir, 'screenshots');
  if (!existsSync(shotsRoot) || !lstatSync(shotsRoot).isDirectory()) {
    return ['screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)'];
  }
  const names = readdirSync(shotsRoot, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (names.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
  if (names.length > caps.screenshots.max) problems.push(`screenshots/ has ${names.length} files (max ${caps.screenshots.max}): ${names.join(', ')}`);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const full = join(shotsRoot, name);
    const bytes = lstatSync(full).size;
    if (bytes > caps.screenshots.max_bytes) problems.push(`screenshots/${name} is ${bytes} bytes (max ${caps.screenshots.max_bytes})`);
    const head = readFileSync(full).subarray(0, 8);
    const isPng = head.equals(PNG_MAGIC);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return problems;
}

function checkNoNetworkRefs(): string[] {
  const problems: string[] = [];
  const { files } = walkTree(join(outDir, 'game'));
  for (const f of files) {
    if (!/\.(html|js|mjs|css|json)$/.test(f.rel)) continue;
    const text = readFileSync(join(outDir, 'game', f.rel), 'utf8');
    for (const scheme of ['http://', 'https://']) {
      if (text.includes(scheme)) problems.push(`game/${f.rel} names a ${scheme} URL (the game must load nothing over the network)`);
    }
    if (/(?:src|href)\s*=\s*["']\/\//.test(text)) {
      problems.push(`game/${f.rel} names a protocol-relative URL (the game must load nothing over the network)`);
    }
  }
  return problems;
}

function handIn(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  const problems = [...checkGameTree(), ...checkScreenshots(), ...checkNoNetworkRefs()];
  if (problems.length > 0) {
    fail(`refused before writing a dossier (${problems.length} ${problems.length === 1 ? 'reason' : 'reasons'}):\n${problems.map((p) => `  ${p}`).join('\n')}`);
  }
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    fail(`no dossier.json written: buildDossier refuses this entry: ${err.message}`);
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  // The grader runs this program twice and demands identical bytes, so prove
  // it here: rebuild from the same output tree and compare the bytes
  // (buildDossier returns a fresh Uint8Array each call, so compare contents,
  // never object identity).
  const again = buildDossier(outDir, caps);
  if (!Buffer.from(again).equals(Buffer.from(dossier))) fail('dossier.json is not reproducible: two builds from the same files differ');
  const gameBytes = walkTree(join(outDir, 'game')).files.reduce((sum, f) => sum + f.bytes, 0);
  const shotCount = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).length;
  console.log(`main.ts: wrote ${outDir}/dossier.json (${dossier.length} bytes) for game/ (${gameBytes} bytes) and ${shotCount} screenshots; dossier reproducible across two builds.`);
}

handIn();
