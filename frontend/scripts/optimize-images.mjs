#!/usr/bin/env node
/**
 * Converts the images served by the public pages (and copied into seed storage) to WebP at 1400 px wide.
 *
 *   node scripts/optimize-images.mjs          # write missing .webp files
 *   node scripts/optimize-images.mjs --force  # reconvert even if the .webp is newer
 *
 * The JPGs stay on disk on purpose: backend/src/seed copies them into storage by filename, and a browser
 * without WebP can still be served the original. Only the references in src/ and the seed data move.
 *
 * sharp is resolved from backend/, where it is already installed for the compositor: no second copy in
 * this package, and no build step needed to regenerate the images.
 */
import { readdir, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// Originals live outside public/ on purpose: Vite copies public/ verbatim into dist, and shipping both the
// JPG and its WebP doubled the deployed image budget.
const SOURCE = path.resolve(HERE, '..', 'assets', 'originals');
const OUTPUT = path.resolve(HERE, '..', 'public');
const DIRS = ['posters', 'desa', 'features', 'avatars', '.'];
const WIDTH = 1400;
const QUALITY = 80;

const require = createRequire(import.meta.url);
const sharp = require(path.resolve(HERE, '..', '..', 'backend', 'node_modules', 'sharp'));

const force = process.argv.includes('--force');

const main = async () => {
  let converted = 0;
  let skipped = 0;
  let before = 0;
  let after = 0;

  for (const dir of DIRS) {
    const abs = path.join(SOURCE, dir);
    let entries;
    try {
      entries = await readdir(abs, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isFile() || !/\.(jpe?g)$/i.test(entry.name)) continue;
      const src = path.join(abs, entry.name);
      const dst = path.join(OUTPUT, dir, entry.name.replace(/\.jpe?g$/i, '.webp'));
      const srcStat = await stat(src);
      // A .webp newer than its source is already up to date.
      const dstStat = await stat(dst).catch(() => null);
      if (!force && dstStat && dstStat.mtimeMs >= srcStat.mtimeMs) {
        skipped += 1;
        before += srcStat.size;
        after += dstStat.size;
        continue;
      }
      await sharp(src)
        .rotate()
        .resize({ width: WIDTH, withoutEnlargement: true })
        .webp({ quality: QUALITY, effort: 5 })
        .toFile(dst);
      const out = await stat(dst);
      converted += 1;
      before += srcStat.size;
      after += out.size;
      console.log(
        `${path.relative(PUBLIC, src).padEnd(42)} ${(srcStat.size / 1024).toFixed(0).padStart(5)} KB → ${(out.size / 1024).toFixed(0).padStart(4)} KB`,
      );
    }
  }

  console.log(
    `\n${converted} converted, ${skipped} up to date · ${(before / 1048576).toFixed(2)} MB → ${(after / 1048576).toFixed(2)} MB`,
  );
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
