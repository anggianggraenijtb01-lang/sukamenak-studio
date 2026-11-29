import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * The panel proxies every path to this process, so with SERVE_SPA_DIR set the app must answer client routes
 * with index.html and still hand /api back to the routers.
 */
describe('SERVE_SPA_DIR', () => {
  let dir: string;
  let app: import('express').Express;

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'spa-'));
    await mkdir(path.join(dir, 'assets'), { recursive: true });
    await writeFile(path.join(dir, 'index.html'), '<!doctype html><title>spa</title>');
    await writeFile(path.join(dir, 'assets', 'app.js'), 'console.log(1);');
    process.env.SERVE_SPA_DIR = dir;
    vi.resetModules();
    app = (await import('../../src/app.js')).createApp();
  });

  afterAll(() => {
    delete process.env.SERVE_SPA_DIR;
  });

  it('answers a client route with index.html', async () => {
    const res = await request(app).get('/creator/studio');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>spa</title>');
  });

  it('serves the built assets from disk', async () => {
    const res = await request(app).get('/assets/app.js');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('immutable');
  });

  it('never rewrites /api', async () => {
    const res = await request(app).get('/api/v1/no-such-route');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('json');
  });
});
