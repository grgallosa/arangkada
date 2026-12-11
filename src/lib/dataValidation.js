export const CATEGORIES = ['uncategorized', 'road-signs', 'road-markings', 'traffic-rules', 'violations', 'safe-driving', 'vehicle-care'];
const record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v) => typeof v === 'string' && /\S/.test(v);
const integer = (v) => Number.isInteger(v) && v > 0;
export const safePath = (v) => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9./_-]*$/.test(v)
  && v.split('/').every((part) => part && part !== '.' && part !== '..');
const imageFile = (v) => v === null || (safePath(v) && /\.(svg|webp|avif|png|jpe?g)$/.test(v));
const validChoiceImages = (v) => v === undefined || (record(v)
  && Object.keys(v).every((key) => ['A', 'B', 'C'].includes(key))
  && Object.values(v).every((img) => record(img) && img.file !== null && imageFile(img.file)
    && integer(img.width) && integer(img.height)));

export function validateManifest(manifest) {
  if (!record(manifest) || !integer(manifest.version) || !Array.isArray(manifest.sets) || !manifest.sets.length) {
    throw new Error('The question catalog is invalid.');
  }
  const ids = new Set();
  const files = new Set();
  const languages = new Set();
  for (const entry of manifest.sets) {
    const pair = `${entry?.exam}:${entry?.language}`;
    if (!record(entry) || !/^[A-Z]+-[A-Z]+$/.test(entry.set) || !text(entry.exam)
        || !/^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(entry.language) || !text(entry.title)
        || !safePath(entry.file) || !entry.file.startsWith('sets/') || !entry.file.endsWith('.json')
        || !/^[a-f0-9]{64}$/.test(entry.revision) || !integer(entry.question_count)
        || !Array.isArray(entry.license_codes) || !entry.license_codes.length || !entry.license_codes.every(text)
        || ids.has(entry.set) || files.has(entry.file) || languages.has(pair)) {
      throw new Error('The question catalog contains an invalid or repeated set.');
    }
    ids.add(entry.set); files.add(entry.file); languages.add(pair);
  }
  return manifest;
}

// Small runtime checks complement the stricter authoring JSON Schema, without
// shipping the schema validator and image tooling to mobile browsers.
export function validateSet(data, entry) {
  if (!record(data) || data.set !== entry.set || data.exam !== entry.exam || data.language !== entry.language
      || JSON.stringify(data.license_codes) !== JSON.stringify(entry.license_codes)
      || !Array.isArray(data.questions) || data.questions.length !== entry.question_count) {
    throw new Error(`Question set ${entry.set} does not match its catalog entry.`);
  }
  const ids = new Map();
  const numbers = new Set();
  for (const q of data.questions) {
    if (!record(q) || !text(q.id) || !integer(q.part) || !integer(q.number)
        || !q.id.startsWith(`${data.set}-${q.part}-`) || Number(q.id.split('-').at(-1)) !== q.number
        || !text(q.question) || !record(q.choices) || Object.keys(q.choices).sort().join('') !== 'ABC'
        || !Object.values(q.choices).every(text) || !Object.hasOwn(q.choices, q.answer)
        || !CATEGORIES.includes(q.category ?? 'uncategorized') || ids.has(q.id) || numbers.has(`${q.part}:${q.number}`)
        || !(q.image_file === null || (safePath(q.image_file) && /\.(svg|webp|avif|png|jpe?g)$/.test(q.image_file)))
        || !(q.image_description === null || text(q.image_description))
        || (q.image_file && (!text(q.image_description) || !integer(q.image_width) || !integer(q.image_height)))
        || !(q.image_flip_horizontal === undefined || typeof q.image_flip_horizontal === 'boolean')
        || !(q.additional_image_file === undefined || imageFile(q.additional_image_file))
        || !(q.additional_image_flip_horizontal === undefined || typeof q.additional_image_flip_horizontal === 'boolean')
        || (q.additional_image_file && (!text(q.image_description) || !integer(q.additional_image_width)
          || !integer(q.additional_image_height)))
        || !validChoiceImages(q.choice_images)
        || !(q.duplicate_of === null || text(q.duplicate_of))) {
      throw new Error(`Question ${q?.id || '(unknown)'} has invalid or repeated data.`);
    }
    ids.set(q.id, q); numbers.add(`${q.part}:${q.number}`);
  }
  for (const q of data.questions) {
    const seen = new Set([q.id]);
    let parent = q.duplicate_of;
    while (parent) {
      if (!ids.has(parent) || seen.has(parent)) throw new Error(`Question ${q.id} has an invalid duplicate reference.`);
      seen.add(parent); parent = ids.get(parent).duplicate_of;
    }
  }
  return data;
}
