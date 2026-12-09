import { cp, copyFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve('frontend/dist');
const target = path.resolve('dist');
const index = path.join(source, 'index.html');
const stagedIndex = path.join(target, `.index-${process.pid}.html`);

await mkdir(target, { recursive: true });
// Keep earlier hashed files available to browser tabs opened before this release.
await cp(source, target, {
  recursive: true,
  filter: (entry) => entry !== index,
});
// Publish the new HTML only after every asset it references is in place.
await copyFile(index, stagedIndex);
await rename(stagedIndex, path.join(target, 'index.html'));
