import { SETTINGS } from '../settings.js';
import { validateManifest, validateSet } from './dataValidation.js';

const url = (path) => SETTINGS.dataFolder + path;

/** URL of a question image (file names come straight from `image_file`). */
export const imageUrl = (file) => url('images/' + file.split('/').map(encodeURIComponent).join('/'));

async function getJSON(path) {
  const res = await fetch(url(path));
  if (!res.ok) throw new Error(`Could not load ${path} (HTTP ${res.status})`);
  return res.json();
}

export async function loadManifest() {
  const manifest = await getJSON('manifest.json');
  return validateManifest(manifest);
}

const setCache = new Map();

/** Loads one question set (cached in memory). Questions are returned untouched. */
export function loadSet(entry) {
  const key = `${entry.set}:${entry.revision}`;
  if (!setCache.has(key)) {
    const promise = getJSON(`${entry.file}?rev=${encodeURIComponent(entry.revision)}`)
      .then((data) => ({ ...entry, questions: validateSet(data, entry).questions }));
    promise.catch(() => setCache.delete(key));
    setCache.set(key, promise);
  }
  return setCache.get(key);
}

/** Groups the manifest's sets by exam, e.g. { exam: 'A', name: 'Motorcycle', codes: [...], sets: { en, tl } }. */
export function buildGroups(manifest) {
  const groups = new Map();
  for (const entry of manifest.sets) {
    if (!groups.has(entry.exam)) {
      const title = entry.title || '';
      const cut = title.indexOf(' (');
      groups.set(entry.exam, {
        exam: entry.exam,
        name: cut > 0 ? title.slice(0, cut) : `Exam ${entry.exam}`,
        codes: entry.license_codes || [entry.exam],
        sets: {},
      });
    }
    groups.get(entry.exam).sets[entry.language] = entry;
  }
  return [...groups.values()];
}

// Names shown in the UI. Anything not listed falls back to the browser's own name.
const LANGUAGE_NAMES = { en: 'English', tl: 'Tagalog' };

export function languageName(code) {
  if (LANGUAGE_NAMES[code]) return LANGUAGE_NAMES[code];
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || code;
  } catch (_) {
    return code;
  }
}

/** Parts are derived from the data, never hard-coded. */
export function getParts(questions) {
  const counts = new Map();
  for (const q of questions) counts.set(q.part, (counts.get(q.part) || 0) + 1);
  return [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([part, count]) => ({ part, count }));
}

export const choiceLetters = (q) => Object.keys(q.choices).sort();
