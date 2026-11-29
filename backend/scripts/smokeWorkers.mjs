#!/usr/bin/env node
/**
 * Smokes the worker entrypoints that production actually runs (`QUEUE_DRIVER=bullmq`), because no other
 * automated test does: the unit suite and the Playwright suite both run with `QUEUE_DRIVER=inline`, so a broken
 * BullMQ/Redis path would only surface on the VPS.
 *
 * Each worker is started, must log its `started` line, and is then terminated. Exit code 0 means every
 * entrypoint came up; 1 means at least one did not, and its output is printed.
 *
 *   QUEUE_DRIVER=bullmq REDIS_URL=redis://localhost:6379 node scripts/smokeWorkers.mjs
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STARTUP_TIMEOUT_MS = 20_000;

const WORKERS = [
  { file: 'dist/worker.js', expect: 'worker started' },
  { file: 'dist/videoWorker.js', expect: 'video worker started' },
];

function runWorker({ file, expect: expected }) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(BACKEND_ROOT, file)], {
      cwd: BACKEND_ROOT,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let output = '';
    let settled = false;
    const finish = (ok, reason) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.kill('SIGTERM');
      resolve({ file, ok, reason, output });
    };

    const timer = setTimeout(() => finish(false, `no "${expected}" within ${STARTUP_TIMEOUT_MS} ms`), STARTUP_TIMEOUT_MS);

    const onData = (chunk) => {
      output += chunk.toString();
      if (output.includes(expected)) finish(true, 'started');
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', (err) => finish(false, `spawn failed: ${err.message}`));
    child.on('exit', (code) => finish(false, `exited early with code ${code}`));
  });
}

const queueDriver = process.env.QUEUE_DRIVER ?? 'inline';
if (queueDriver !== 'bullmq') {
  console.error(`smokeWorkers: QUEUE_DRIVER is "${queueDriver}"; this smoke only means something with "bullmq".`);
  process.exit(1);
}

let failed = 0;
for (const worker of WORKERS) {
  const result = await runWorker(worker);
  if (result.ok) {
    console.log(`ok   ${result.file} (${result.reason})`);
    continue;
  }
  failed += 1;
  console.error(`FAIL ${result.file}: ${result.reason}`);
  console.error(result.output.trim());
}

process.exit(failed === 0 ? 0 : 1);
