// Saved exams must be safe to render before any question data is loaded.
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const positiveInteger = (value) => Number.isInteger(value) && value > 0;

export function isValidSession(session) {
  if (!record(session) || !text(session.setId) || !Array.isArray(session.ids)
      || !session.ids.length || !session.ids.every(text)
      || new Set(session.ids).size !== session.ids.length) return false;
  if (!record(session.answers) || !Number.isInteger(session.index) || session.index < 0
      || session.index >= session.ids.length || !Number.isFinite(session.startedAt)
      || session.startedAt <= 0) return false;
  const config = session.config;
  if (!record(config) || !['license', 'code', 'lang'].every((key) => text(config[key]))
      || !(config.coverage === 'all' || positiveInteger(config.coverage))
      || typeof config.shuffle !== 'boolean' || !positiveInteger(config.partTotal)
      || !Number.isFinite(config.passingPercent) || config.passingPercent <= 0
      || config.passingPercent > 100) return false;
  if (session.bankSnapshot !== undefined && typeof session.bankSnapshot !== 'string') return false;
  return Object.entries(session.answers).every(([id, answer]) => session.ids.includes(id) && text(answer));
}

// Preserve the exact content used by this exam, including choice order and images.
// Unrelated additions to a question bank do not invalidate an exam in progress.
export function bankSnapshot(questions) {
  return JSON.stringify(questions.map((q) => [
    q.id, q.part, q.number, q.question, Object.entries(q.choices).sort(([a], [b]) => a.localeCompare(b)),
    q.answer, q.image_file ?? null, q.image_description ?? null,
  ]));
}

export function sessionQuestions(session, data) {
  if (!isValidSession(session)) throw new Error('This saved exam is invalid. Discard it and start a new exam.');
  if (!data || data.set !== session.setId || !Array.isArray(data.questions)) {
    throw new Error('The question set for this exam is unavailable. Your saved exam has been kept.');
  }
  const byId = new Map();
  for (const q of data.questions) {
    if (!q || !text(q.id) || byId.has(q.id)) throw new Error('The question bank contains invalid or repeated question IDs.');
    byId.set(q.id, q);
  }
  const questions = session.ids.map((id) => byId.get(id));
  if (questions.some((q) => !q || !text(q.question) || !record(q.choices)
      || !Object.keys(q.choices).length || !Object.values(q.choices).every(text)
      || !Object.hasOwn(q.choices, q.answer)
      || (session.config.coverage !== 'all' && q.part !== session.config.coverage))) {
    throw new Error('Questions in this saved exam are missing or have changed. Discard it and start a new exam.');
  }
  if (!session.bankSnapshot) {
    throw new Error('This exam was saved by an older app version and cannot be checked against the question bank. Discard it and start a new exam.');
  }
  if (bankSnapshot(questions) !== session.bankSnapshot
      || questions.some((q) => Object.hasOwn(session.answers, q.id) && !Object.hasOwn(q.choices, session.answers[q.id]))) {
    throw new Error('Questions in this saved exam have changed. Discard it and start a new exam.');
  }
  return questions;
}
