import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/modules/shared/settings.js', () => ({ getActivePolicy: async () => ({ blocked_terms: [] }) }));
vi.mock('../../src/providers/registry.js', () => ({ listActiveModels: async () => [], getProvider: () => undefined }));

const { researchSubject } = await import('../../src/modules/prompts/knowledge.js');

describe('subject research', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({ query: { pages: [
        { title: 'Kangkung, Kendal', index: 1, extract: 'Kecamatan di Jawa Tengah.' },
        { title: 'Kangkung', index: 2, extract: 'Kangkung adalah tanaman air dengan batang berongga.' },
      ] } }),
    })));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('prefers the exact subject page and returns a traceable source', async () => {
    const result = await researchSubject('kangkung');
    expect(result.source).toBe('encyclopedia');
    expect(result.answer).toContain('batang berongga');
    expect(result.sources[0]?.url).toBe('https://id.wikipedia.org/wiki/Kangkung');
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('reports source outages without inventing an answer', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    await expect(researchSubject('kangkung')).rejects.toMatchObject({ code: 'KNOWLEDGE_UNAVAILABLE' });
  });
});
