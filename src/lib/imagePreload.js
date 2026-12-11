import { imageUrl } from './loader.js';

const cache = new Map();

/** Image files attached to a question: main, additional (paired), and per-choice images. */
export function questionImageFiles(q) {
  if (!q) return [];
  const files = [];
  if (q.image_file) files.push(q.image_file);
  if (q.additional_image_file) files.push(q.additional_image_file);
  if (q.choice_images) {
    for (const img of Object.values(q.choice_images)) {
      if (img?.file) files.push(img.file);
    }
  }
  return [...new Set(files)];
}

export function questionImageUrls(q) {
  return questionImageFiles(q).map(imageUrl);
}

/** Fetch + decode an image off the render path so it is ready before its question shows. */
export function preloadImage(url) {
  if (!url || typeof window === 'undefined' || typeof Image === 'undefined') return Promise.resolve();
  if (cache.has(url)) return cache.get(url);
  const img = new Image();
  img.decoding = 'async';
  try { img.fetchPriority = 'low'; } catch (_) { /* older browsers */ }
  img.src = url;
  const pending = typeof img.decode === 'function'
    ? img.decode().catch(() => undefined)
    : Promise.resolve();
  cache.set(url, pending);
  return pending;
}

/** Preload the previous question and the next few ahead of the current index. */
export function preloadQuestionImages(questions, index, { before = 1, after = 3 } = {}) {
  if (!Array.isArray(questions) || questions.length === 0) return;
  const from = Math.max(0, index - before);
  const to = Math.min(questions.length - 1, index + after);
  for (let i = from; i <= to; i++) {
    for (const url of questionImageUrls(questions[i])) preloadImage(url);
  }
}
