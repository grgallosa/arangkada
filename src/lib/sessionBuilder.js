// Builds the list of questions for a session. Pure functions, no React.

export function shuffle(list, random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Removes repeated questions: if a question and the one it duplicates are both
 * in the list, only one is kept (the original, i.e. the one with no
 * `duplicate_of`). A duplicate whose original is not in the list stays.
 */
export function dedupe(list) {
  const index = new Map(list.map((q, i) => [q.id, i]));
  const parent = list.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  list.forEach((q, i) => {
    if (q.duplicate_of && index.has(q.duplicate_of)) {
      const a = find(i);
      const b = find(index.get(q.duplicate_of));
      if (a !== b) parent[a] = b;
    }
  });
  const keep = new Map();
  list.forEach((q, i) => {
    const root = find(i);
    const current = keep.get(root);
    if (current === undefined || (list[current].duplicate_of && !q.duplicate_of)) keep.set(root, i);
  });
  const keepIdx = new Set(keep.values());
  return list.filter((_, i) => keepIdx.has(i));
}

/** The exam's questions: one part or 'all', duplicates removed, optionally shuffled (order only). */
export function buildExam(questions, { part = 'all', shuffleOrder = true } = {}) {
  const pool = dedupe(part === 'all' ? questions : questions.filter((q) => q.part === part));
  return shuffleOrder ? shuffle(pool) : pool;
}
