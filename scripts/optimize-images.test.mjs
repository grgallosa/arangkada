import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// libvips' file cache can otherwise hold fixture files open on Windows.
sharp.cache(false);

test('image pipeline optimizes isolated SVG/raster fixtures without changing originals', async () => {
  const tempRoot = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Temp/opencode') : os.tmpdir();
  const temp = await fs.mkdtemp(path.join(tempRoot, 'lto-image-test-'));
  try {
    const input = path.join(temp, 'originals');
    const output = path.join(temp, 'optimized');
    await fs.mkdir(input);
    const original = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320"><rect width="320" height="320" fill="red"/></svg>';
    await fs.writeFile(path.join(input, 'stop.v1.svg'), original);
    await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#ff0000' } }).png().toFile(path.join(input, 'scene.v1.png'));
    execFileSync(process.execPath, [fileURLToPath(new URL('./optimize-images.mjs', import.meta.url)), '--input', input, '--output', output]);
    const metadata = JSON.parse(await fs.readFile(path.join(output, 'metadata.json'), 'utf8'));
    assert.equal(await fs.readFile(path.join(input, 'stop.v1.svg'), 'utf8'), original);
    assert.equal(metadata['scene.v1.webp'].image_width, 640);
    assert.equal(metadata['scene.v1.webp'].image_height, 427);
    assert.equal(metadata['stop.v1.svg'].image_width, 320);
    assert.equal((await sharp(path.join(output, 'scene.v1.webp')).metadata()).format, 'webp');
  } finally { await fs.rm(temp, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); }
});
