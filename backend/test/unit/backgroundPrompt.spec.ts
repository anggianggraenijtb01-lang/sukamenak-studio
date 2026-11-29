import { describe, expect, it } from 'vitest';
import { NO_TEXT_DIRECTIVE, backgroundPrompt } from '../../src/pipeline/stages/generate.js';

/**
 * Measured on Cloudflare flux-1-schnell: asking for a "poster" or an "undangan" returns a finished layout
 * with gibberish lettering painted in ("Temp Tempen", "MENGAJJIAN"), and our compositor then draws the real
 * text on top of it. The image model gets a scene, not a design brief.
 */
describe('backgroundPrompt', () => {
  it('drops the words that ask for typography', () => {
    const out = backgroundPrompt('Poster promosi untuk UMKM: tempe goreng di piring bambu, latar meja kayu.');
    expect(out).not.toMatch(/\bposter\b/i);
    expect(out.toLowerCase()).toContain('tempe goreng di piring bambu');
  });

  it('keeps the subject and appends the no-text directive once', () => {
    const out = backgroundPrompt('Undangan pengajian masjid desa: karpet hijau, lentera, suasana malam.');
    expect(out).toContain('karpet hijau');
    expect(out.endsWith(NO_TEXT_DIRECTIVE)).toBe(true);
    expect(out.match(/tanpa teks/g)).toHaveLength(1);
  });

  it('collapses the whitespace left behind by the removed words', () => {
    const out = backgroundPrompt('Poster  spanduk   keripik tempe');
    expect(out).not.toMatch(/ {2}/);
    expect(out.startsWith('keripik tempe')).toBe(true);
  });
});
