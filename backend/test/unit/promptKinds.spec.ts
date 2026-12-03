import { describe, expect, it } from 'vitest';
import {
  PROMPT_KINDS,
  SYSTEM_PROMPT,
  buildScaffold,
  buildStaticPrompt,
  userPromptFor,
  type PromptGeneratorInput,
} from '../../src/engine/promptKinds.js';

const base: PromptGeneratorInput = {
  brief: 'keripik tempe renyah kemasan 250 gram',
  kind: 'image',
  language: 'id',
  model: 'veo3',
  platform: 'instagram',
  content_type: 'reels',
  duration_seconds: 8,
  aspect: '9:16',
  style: 'product',
  energy: 'hangat',
  with_audio: true,
};

describe('prompt generator instructions', () => {
  it('carries the task in the user turn, in the chosen language', () => {
    expect(userPromptFor({ ...base, kind: 'image' })).toMatch(/text-to-image/);
    expect(userPromptFor({ ...base, kind: 'social' })).toMatch(/caption media sosial/i);
    expect(userPromptFor({ ...base, kind: 'copy' })).toMatch(/iklan pendek/i);
    expect(userPromptFor({ ...base, kind: 'video' })).toMatch(/model video/);
    expect(userPromptFor({ ...base, kind: 'image', language: 'en' })).toMatch(/bahasa Inggris/);
  });

  it('repeats the brief and asks for the answer only, so the model does not restate the task', () => {
    const turn = userPromptFor(base);
    expect(turn).toContain('Brief dari pengguna: keripik tempe renyah kemasan 250 gram');
    expect(turn).toMatch(/Balas dengan satu paragraf prompt gambar saja\./);
    expect(SYSTEM_PROMPT).toMatch(/HANYA prompt siap tempel/);
  });

  it('mentions the video-only settings only for a video prompt', () => {
    expect(userPromptFor({ ...base, kind: 'video' })).toMatch(/durasi 8 detik/);
    expect(userPromptFor({ ...base, kind: 'image' })).not.toMatch(/durasi 8 detik/);
  });

  it('answers every kind without a provider, because the scaffold is all that is left', () => {
    for (const kind of PROMPT_KINDS) {
      const scaffold = buildScaffold({ ...base, kind });
      expect(scaffold.prompt.length).toBeGreaterThan(10);
      expect(scaffold.tips.length).toBeGreaterThan(0);
    }
  });

  it('reuses the video plan for kind=video and leaves the other kinds without one', () => {
    const video = buildScaffold({ ...base, kind: 'video' });
    expect(video.settings?.model).toBe('veo3');
    expect(video.shot_list.length).toBeGreaterThan(0);
    expect(video.negative_prompt).toMatch(/tanpa teks di layar/);

    const image = buildScaffold({ ...base, kind: 'image' });
    expect(image.settings).toBeNull();
    expect(image.shot_list).toEqual([]);
    expect(image.negative_prompt).toBe('');
  });

  it('keeps the caption and ad-copy fallbacks shaped like what they claim to be', () => {
    expect(buildStaticPrompt({ ...base, kind: 'social' })).toMatch(/#UMKM/);
    expect(buildStaticPrompt({ ...base, kind: 'copy' })).toMatch(/Pesan sekarang/);
    expect(buildStaticPrompt({ ...base, kind: 'image', language: 'en' })).toMatch(/^A 9:16/);
  });
});
