import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const dataRoot = path.join(root, 'public/data');
export const readJSON = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));

export async function revisionFor(entry, data) {
  const hash = createHash('sha256').update(await fs.readFile(path.join(dataRoot, entry.file)));
  for (const image of [...new Set(data.questions.map((q) => q.image_file).filter(Boolean))].sort()) {
    hash.update(image).update(await fs.readFile(path.join(dataRoot, 'images', image)));
  }
  return hash.digest('hex');
}
