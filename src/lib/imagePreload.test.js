import test from 'node:test';
import assert from 'node:assert/strict';
import { questionImageFiles, questionImageUrls } from './imagePreload.js';

test('collects main, additional, and choice images without duplicates', () => {
  const q = {
    id: 'X-1-01',
    image_file: 'road-signs/a.svg',
    additional_image_file: 'road-signs/a.svg',
    choice_images: {
      A: { file: 'road-signs/b.svg', width: 512, height: 512 },
      B: { file: 'road-signs/c.svg', width: 512, height: 512 },
    },
  };
  assert.deepEqual(questionImageFiles(q), ['road-signs/a.svg', 'road-signs/b.svg', 'road-signs/c.svg']);
  assert.deepEqual(questionImageUrls(q), [
    'data/images/road-signs/a.svg',
    'data/images/road-signs/b.svg',
    'data/images/road-signs/c.svg',
  ]);
});

test('handles questions without images', () => {
  assert.deepEqual(questionImageFiles(null), []);
  assert.deepEqual(questionImageFiles({ id: 'X-1-02', image_file: null }), []);
});
