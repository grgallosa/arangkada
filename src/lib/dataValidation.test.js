import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateManifest, validateSet, safePath } from './dataValidation.js';

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../../public/data/${file}`, import.meta.url), 'utf8'));
function fixture() {
  const manifest = read('manifest.json');
  const entry = manifest.sets[0];
  return { manifest, entry, data: read(entry.file) };
}

test('all existing UTF-8 question sets match their catalog', () => {
  const manifest = validateManifest(read('manifest.json'));
  for (const entry of manifest.sets) assert.equal(validateSet(read(entry.file), entry).set, entry.set);
});

test('authoring permits new parts and question numbers beyond 60', () => {
  const { data, entry } = fixture();
  data.questions.push({ ...data.questions[0], id: `${data.set}-4-61`, part: 4, number: 61, duplicate_of: null, category: 'traffic-rules' });
  entry.question_count++;
  assert.doesNotThrow(() => validateSet(data, entry));
});

test('invalid categories, blank choices, and missing image metadata are rejected', () => {
  for (const change of [
    (q) => { q.category = 'made-up'; },
    (q) => { q.choices.B = ' '; },
    (q) => { q.image_file = 'road-signs/stop.v1.svg'; delete q.image_width; delete q.image_height; },
    (q) => { q.image_file = '../outside.svg'; },
  ]) {
    const { data, entry } = fixture();
    change(data.questions[0]);
    assert.throws(() => validateSet(data, entry));
  }
});

test('duplicate reference cycles and repeated numbers are rejected', () => {
  const { data, entry } = fixture();
  data.questions[0].duplicate_of = data.questions[1].id;
  data.questions[1].duplicate_of = data.questions[0].id;
  assert.throws(() => validateSet(data, entry), /duplicate reference/);
  data.questions[1] = { ...data.questions[0] };
  assert.throws(() => validateSet(data, entry), /repeated data/);
});

test('catalog rejects duplicate sets and unsafe paths', () => {
  const { manifest } = fixture();
  manifest.sets.push(manifest.sets[0]);
  assert.throws(() => validateManifest(manifest), /repeated set/);
  for (const file of ['../x.svg', '/x.svg', 'signs//x.svg', 'https://example.com/x.svg', 'signs/./x.svg', 'x.svg?new']) assert.equal(safePath(file), false);
  assert.equal(safePath('road-signs/warning/traffic-signals-ahead.v1.svg'), true);
});
