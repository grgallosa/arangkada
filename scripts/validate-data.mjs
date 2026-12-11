import fs from 'node:fs/promises';
import path from 'node:path';
import Ajv from 'ajv';
import sharp from 'sharp';
import { validateManifest, validateSet } from '../src/lib/dataValidation.js';
import { root, dataRoot, readJSON, revisionFor } from './data-tools.mjs';

const errors = [];
try {
  const manifest = validateManifest(await readJSON(path.join(dataRoot, 'manifest.json')));
  const schema = new Ajv({ allErrors: true }).compile(await readJSON(path.join(root, 'schemas/question-set.schema.json')));
  for (const entry of manifest.sets) {
    try {
      const data = await readJSON(path.join(dataRoot, entry.file));
      if (!schema(data)) throw new Error(JSON.stringify(schema.errors));
      validateSet(data, entry);
      for (const q of data.questions) {
        const images = [
          ...(q.image_file ? [{ file: q.image_file, width: q.image_width, height: q.image_height }] : []),
          ...(q.additional_image_file ? [{ file: q.additional_image_file, width: q.additional_image_width, height: q.additional_image_height }] : []),
          ...Object.values(q.choice_images || {}).map((img) => ({ file: img.file, width: img.width, height: img.height })),
        ];
        for (const image of images) {
          const file = path.join(dataRoot, 'images', image.file);
          const meta = await sharp(file).metadata();
          if (meta.width !== image.width || meta.height !== image.height) throw new Error(`${q.id}: image dimensions do not match ${image.file}`);
          const stat = await fs.stat(file);
          if (stat.size > 100 * 1024) console.warn(`${q.id}: image is ${(stat.size / 1024).toFixed(1)} KiB; review compression.`);
        }
      }
      if (await revisionFor(entry, data) !== entry.revision) throw new Error('Stale content revision: run npm run data:revise.');
    } catch (error) { errors.push(`${entry.set}: ${error.message}`); }
  }
} catch (error) { errors.push(error.message); }
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
else console.log('OK: all question sets, references, image dimensions, and revisions are valid.');
