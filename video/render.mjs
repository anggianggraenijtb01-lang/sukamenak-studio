#!/usr/bin/env node
/**
 * Renders one StoryPromo reel for the backend.
 *
 *   node render.mjs --props /path/props.json --out /path/out.mp4
 *
 * The backend spawns this with VIDEO_RENDER_COMMAND (default: this file) and passes the props the API
 * already validated. Exit code 0 means the mp4 exists; any other code is a render failure, and stderr
 * is forwarded to the worker log (never to a user-facing response).
 *
 * Rendering runs in a child process on purpose: a Chrome crash or an OOM kill takes down this process,
 * not the worker that also writes job state to PostgreSQL.
 */
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENTRY = path.join(HERE, 'src', 'index.ts');
const COMPOSITION = process.env.VIDEO_COMPOSITION_ID ?? 'StoryPromo';

const argOf = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const propsPath = argOf('props');
const outPath = argOf('out');
if (!propsPath || !outPath) {
  process.stderr.write('Usage: node render.mjs --props <props.json> --out <out.mp4>\n');
  process.exit(2);
}

const progress = (percent) => {
  // The worker parses this line to update video_jobs.progress, so keep the format stable.
  process.stdout.write(`PROGRESS ${Math.max(0, Math.min(100, Math.round(percent)))}\n`);
};

const CACHE_DIR = process.env.REMOTION_BUNDLE_DIR ?? path.join(HERE, '.remotion-bundle');
const HASH_FILE = path.join(CACHE_DIR, 'bundle.hash');

/** SHA-256 over every file under src/ plus the lockfile: any edit invalidates the cached bundle. */
async function sourceHash() {
  const hash = createHash('sha256');
  const walk = async (dir) => {
    const entries = (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(abs);
      else if (entry.isFile()) {
        hash.update(path.relative(HERE, abs));
        hash.update(await readFile(abs));
      }
    }
  };
  await walk(path.join(HERE, 'src'));
  hash.update(await readFile(path.join(HERE, 'package-lock.json')).catch(() => Buffer.from('no-lock')));
  return hash.digest('hex');
}

/**
 * bundle() costs ~6 s and peaks around 700 MB, on every render. The server bundle is static between
 * deploys, so it is built once into `REMOTION_BUNDLE_DIR` (default `.remotion-bundle` next to this file)
 * and reused while the hash of src/ and the lockfile matches.
 */
async function cachedBundle() {
  const started = Date.now();
  const hash = await sourceHash();
  const cached = await readFile(HASH_FILE, 'utf8').catch(() => '');
  if (cached.trim() === hash && existsSync(path.join(CACHE_DIR, 'index.html'))) {
    process.stderr.write(`bundle bundleReused=true ms=${Date.now() - started}\n`);
    return CACHE_DIR;
  }
  await rm(CACHE_DIR, { recursive: true, force: true }).catch(() => undefined);
  await bundle({ entryPoint: ENTRY, outDir: CACHE_DIR });
  await writeFile(HASH_FILE, hash, 'utf8');
  process.stderr.write(`bundle bundleReused=false ms=${Date.now() - started}\n`);
  return CACHE_DIR;
}

const main = async () => {
  const inputProps = JSON.parse(await readFile(propsPath, 'utf8'));
  await mkdir(path.dirname(outPath), { recursive: true });

  progress(2);
  const serveUrl = await cachedBundle();

  progress(8);
  const composition = await selectComposition({ serveUrl, id: COMPOSITION, inputProps });

  await renderMedia({
    serveUrl,
    composition,
    codec: 'h264',
    outputLocation: outPath,
    inputProps,
    imageFormat: 'jpeg',
    jpegQuality: 90,
    crf: 23,
    overwrite: true,
    onProgress: ({ progress: p }) => progress(10 + p * 88),
  });

  progress(100);
};

main().catch((err) => {
  process.stderr.write(`render failed: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
