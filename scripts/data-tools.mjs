import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const dataRoot = path.join(root, 'public/data');
export const readJSON = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));

export async function revisionFor(entry, data) {
  const hash = createHash('sha256').update(await fs.readFile(path.join(dataRoot, entry.file)));
  const images = [...new Set(data.questions.flatMap((q) => [q.image_file, q.additional_image_file,
    ...Object.values(q.choice_images || {}).map((img) => img.file)]).filter(Boolean))].sort();
  for (const image of images) {
    hash.update(image).update(await fs.readFile(path.join(dataRoot, 'images', image)));
  }
  return hash.digest('hex');
}
