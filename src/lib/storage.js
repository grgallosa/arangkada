import { SETTINGS } from '../settings.js';

// Every read and write is wrapped in try/catch: localStorage can be blocked,
// full, or disabled (private mode), and the app must keep working without it.
export const KEYS = {
  shuffle: 'shuffle',   // last shuffle choice
  exam: 'exam-in-progress', // saved exam so it can be resumed
  result: 'last-result',
};

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(SETTINGS.storagePrefix + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(SETTINGS.storagePrefix + key, JSON.stringify(value));
    return true;
  } catch (_) {
    return false;
  }
}

export function remove(key) {
  try {
    localStorage.removeItem(SETTINGS.storagePrefix + key);
    return true;
  } catch (_) { return false; }
}
