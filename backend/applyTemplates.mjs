/**
 * Memasang template & item galeri baru ke database produksi tanpa menjalankan seeder penuh.
 *
 * Seeder penuh butuh JWT_ACCESS_SECRET / CORE_PROMPT_KEY yang hanya diinject panel ke proses aplikasi,
 * jadi skrip ini memakai modul data hasil build (`dist/seed/data/*`) dan hanya membutuhkan DATABASE_URL.
 * Preview/gallery image sudah disalin lebih dulu ke `storage/seed/...` dengan `cp`.
 *
 * Jalankan dari root situs:  node --env-file=backend/.env backend/applyTemplates.mjs
 */
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.resolve(HERE, '../frontend/public');
const STORAGE = path.resolve(HERE, 'storage');

const { SEED_TEMPLATES } = await import('./dist/seed/data/templates.js');
const { SEED_GALLERY } = await import('./dist/seed/data/gallery.js');
const { SEED_CORE_PROMPTS } = await import('./dist/seed/data/corePrompts.js');
const { resolveSlots } = await import('./dist/seed/templateSlots.js');
const { buildDisplayPrompt } = await import('./dist/engine/displayPrompt.js');

const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

async function ensureAsset(relFile, kind) {
  const source = path.join(PUBLIC, relFile);
  const info = await stat(source).catch(() => null);
  if (!info) throw new Error(`berkas hilang: ${relFile}`);
  const stored = path.join(STORAGE, 'seed', relFile);
  const storedInfo = await stat(stored).catch(() => null);
  if (!storedInfo) throw new Error(`belum disalin ke storage: seed/${relFile}`);
  const key = `seed/${relFile.replace(/\\/g, '/')}`;
  const { rows } = await client.query(
    `INSERT INTO assets (storage_key, mime, bytes, kind) VALUES ($1, $2, $3, $4)
     ON CONFLICT (storage_key) DO UPDATE SET deleted_at = NULL, bytes = excluded.bytes
     RETURNING id`,
    [key, MIME[path.extname(relFile).toLowerCase()] ?? 'application/octet-stream', info.size, kind],
  );
  return rows[0].id;
}

await client.connect();
await client.query('BEGIN');
try {
  const cores = new Map(SEED_CORE_PROMPTS.map((c) => [c.key, c]));
  const count = { templates: 0, refreshed: 0, slots: 0, zones: 0, refs: 0, gallery: 0 };

  for (const [index, t] of SEED_TEMPLATES.entries()) {
    const previewId = t.preview_file ? await ensureAsset(t.preview_file, 'preview') : null;
    const existing = await client.query('SELECT id, preview_asset_id FROM templates WHERE slug = $1', [t.slug]);

    let templateId;
    if (existing.rowCount) {
      templateId = existing.rows[0].id;
      if (previewId && previewId !== existing.rows[0].preview_asset_id) {
        await client.query('UPDATE templates SET preview_asset_id = $2, updated_at = now() WHERE id = $1', [templateId, previewId]);
        count.refreshed += 1;
      }
      continue;
    }

    const core = cores.get(t.core_prompt_key);
    if (!core) throw new Error(`core prompt tidak dikenal: ${t.core_prompt_key}`);
    const slots = resolveSlots(t, core);
    const { rows } = await client.query(
      `INSERT INTO templates (slug, name, description, category, mode, subject, aspect_ratio, core_prompt_key, status, preview_asset_id, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'published', $9, $10) RETURNING id`,
      [t.slug, t.name, t.description, t.category, t.mode, t.subject, t.aspect_ratio, t.core_prompt_key, previewId, (index + 1) * 10],
    );
    templateId = rows[0].id;
    count.templates += 1;

    for (const s of slots) {
      await client.query(
        `INSERT INTO template_slots (template_id, key, label, type, blank_index, required, default_value, options, max_length, vision_role, source_hint, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12)`,
        [templateId, s.key, s.label, s.type, s.blank_index, s.required ?? false, s.default_value ?? null,
         s.options ? JSON.stringify(s.options) : null, s.max_length ?? null, s.vision_role ?? null, s.source_hint ?? null, s.sort_order],
      );
      count.slots += 1;
      if (s.overlay) {
        const z = s.overlay.zone;
        await client.query(
          `INSERT INTO text_zones (template_id, slot_key, x, y, w, h, align, font_family, font_weight, font_size_ratio, color, max_lines)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [templateId, s.key, z.x, z.y, z.w, z.h, z.align, z.font_family ?? 'Inter', z.font_weight ?? 700,
           z.font_size_ratio, z.color ?? '#FFFFFF', z.max_lines],
        );
        count.zones += 1;
      }
    }

    for (const ref of t.example_references ?? []) {
      const assetId = await ensureAsset(ref.file, 'reference');
      await client.query(
        'INSERT INTO reference_assets (role, asset_id, template_id, label, is_library) VALUES ($1, $2, $3, $4, true)',
        [ref.role, assetId, templateId, ref.label],
      );
      count.refs += 1;
    }
  }

  for (const [index, item] of SEED_GALLERY.entries()) {
    const exists = await client.query('SELECT 1 FROM gallery_items WHERE title = $1', [item.title]);
    if (exists.rowCount) continue;
    const spec = SEED_TEMPLATES.find((t) => t.slug === item.template_slug);
    const core = spec ? cores.get(spec.core_prompt_key) : undefined;
    if (!spec || !core) throw new Error(`item galeri menunjuk template tak dikenal: ${item.title}`);
    const tpl = await client.query('SELECT id FROM templates WHERE slug = $1', [spec.slug]);
    const assetId = await ensureAsset(item.image_file, 'gallery');
    const displayPrompt = buildDisplayPrompt(resolveSlots(spec, core), item.slot_values, item.remarks);
    await client.query(
      `INSERT INTO gallery_items (template_id, image_asset_id, title, display_prompt, is_featured, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [tpl.rows[0].id, assetId, item.title, displayPrompt, item.is_featured ?? false, (index + 1) * 10],
    );
    count.gallery += 1;
  }

  await client.query('COMMIT');
  console.log('Selesai:', JSON.stringify(count));
} catch (err) {
  await client.query('ROLLBACK').catch(() => undefined);
  console.error('Gagal, tidak ada perubahan:', err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
