import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { optimize } from 'svgo';
import { root } from './data-tools.mjs';
import { safePath } from '../src/lib/dataValidation.js';

const { values } = parseArgs({ options: { input: { type: 'string', default: 'assets-source' }, output: { type: 'string', default: 'public/data/images' } } });
const input = path.resolve(root, values.input);
const output = path.resolve(root, values.output);
if (input === output || input.startsWith(output + path.sep) || output.startsWith(input + path.sep)) throw new Error('Input and output folders must be separate.');
const files = [];
async function walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) await walk(path.join(dir, entry.name));
    else if (entry.isFile() && /\.(svg|png|jpe?g|webp|avif)$/i.test(entry.name)) files.push(path.join(dir, entry.name));
  }
}
await walk(input);
const outputs = new Set();
const metadata = {};
for (const file of files.sort()) {
  const relative = path.relative(input, file).split(path.sep).join('/');
  const svg = relative.endsWith('.svg');
  const target = relative.replace(/\.[^.]+$/, svg ? '.svg' : '.webp');
  if (!safePath(target) || !/\.v[1-9][0-9]*\.(svg|webp)$/.test(target)) throw new Error(`Use lowercase names with a revision, e.g. road-signs/warning/traffic-signals-ahead.v1.svg: ${relative}`);
  if (outputs.has(target)) throw new Error(`Two originals would overwrite ${target}`);
  outputs.add(target);
  const destination = path.join(output, target);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  if (svg) {
    const source = await fs.readFile(file, 'utf8');
    if (/<(?:script|foreignObject)\b|\bon\w+\s*=|(?:href|src)\s*=\s*["']\s*(?:https?:|data:|\/\/)/i.test(source)) throw new Error(`SVG must be self-contained and contain no scripts: ${relative}`);
    await fs.writeFile(destination, optimize(source, { path: file, multipass: true }).data);
  } else {
    await sharp(file).rotate().resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true }).webp({ quality: 88, effort: 6 }).toFile(destination);
  }
  const meta = await sharp(destination).metadata();
  const { size } = await fs.stat(destination);
  metadata[target] = { image_file: target, image_width: meta.width, image_height: meta.height, bytes: size };
  console.log(`${target}: ${meta.width} × ${meta.height}, ${(size / 1024).toFixed(1)} KiB${size > 40 * 1024 ? ' — check legibility and size' : ''}`);
}
await fs.mkdir(output, { recursive: true });
await fs.writeFile(path.join(output, 'metadata.json'), JSON.stringify(metadata, null, 2) + '\n');
console.log(`Optimized ${files.length} images. Copy metadata fields into the matching questions, then run npm run data:revise and npm run validate.`);
