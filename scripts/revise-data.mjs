import fs from 'node:fs/promises';
import path from 'node:path';
import { dataRoot, readJSON, revisionFor } from './data-tools.mjs';

const file = path.join(dataRoot, 'manifest.json');
const manifest = await readJSON(file);
for (const entry of manifest.sets) {
  const data = await readJSON(path.join(dataRoot, entry.file));
  entry.question_count = data.questions.length;
  entry.revision = await revisionFor(entry, data);
}
await fs.writeFile(file, JSON.stringify(manifest, null, 2) + '\n');
console.log('Updated set counts and content revisions.');
