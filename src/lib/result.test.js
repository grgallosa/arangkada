import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isValidResult } from './result.js';
import { scoreSession } from './scoring.js';

function fixture() {
  const data = JSON.parse(fs.readFileSync(new URL('../../public/data/sets/a-en.json', import.meta.url), 'utf8'));
  const config = { license: 'Non-Pro', code: 'A, A1', lang: 'en', coverage: 1, shuffle: false, passingPercent: 75, partTotal: 2 };
  return { setId: data.set, config, score: scoreSession(data.questions, {}, config) };
}

test('saved results can be restored after JSON serialization', () => {
  assert.equal(isValidResult(JSON.parse(JSON.stringify(fixture()))), true);
});

test('malformed results and inconsistent scores cannot reach the results screen', () => {
  for (const value of [null, {}, { ...fixture(), score: null }]) assert.equal(isValidResult(value), false);
  const result = fixture(); result.score.total--;
  assert.equal(isValidResult(result), false);
  const broken = fixture(); broken.score.wrong[0].q.question = {};
  assert.equal(isValidResult(broken), false);
});
