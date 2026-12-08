import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bankSnapshot, isValidSession, sessionQuestions } from './session.js';
import { buildExam } from './sessionBuilder.js';
import { scoreSession } from './scoring.js';

function fixture() {
  const data = JSON.parse(fs.readFileSync(new URL('../../public/data/sets/b-en.json', import.meta.url), 'utf8'));
  const questions = buildExam(data.questions, { shuffleOrder: false });
  const session = {
    setId: data.set, ids: questions.map((q) => q.id), answers: {}, index: 0,
    startedAt: 123456, bankSnapshot: bankSnapshot(questions),
    config: { license: 'Non-Pro', code: 'B, B1, B2', lang: 'en', coverage: 'all', shuffle: false, passingPercent: 75, partTotal: 2 },
  };
  return { data, session };
}

test('restores and scores the complete saved exam with its original order', () => {
  const { data, session } = fixture();
  session.ids.reverse();
  session.bankSnapshot = bankSnapshot(session.ids.map((id) => data.questions.find((q) => q.id === id)));
  session.answers[session.ids[0]] = data.questions.find((q) => q.id === session.ids[0]).answer;
  const restored = JSON.parse(JSON.stringify(session));
  const questions = sessionQuestions(restored, data);
  assert.deepEqual(questions.map((q) => q.id), session.ids);
  assert.equal(questions.length, 118);
  const score = scoreSession(questions, restored.answers, restored.config);
  assert.equal(score.total, 118);
  assert.equal(score.correct, 1);
});

test('rejects malformed stored values before the UI accesses their fields', () => {
  const { session } = fixture();
  for (const value of [null, [], true, 'exam', {}, { ...session, config: null },
    { ...session, ids: [] }, { ...session, ids: ['same', 'same'] },
    { ...session, index: -1 }, { ...session, index: session.ids.length },
    { ...session, answers: [] }, { ...session, answers: { missing: 'A' } },
    { ...session, config: { ...session.config, passingPercent: 101 } }]) {
    assert.equal(isValidSession(value), false);
  }
});

test('missing questions cannot silently reduce the scoring denominator', () => {
  const { data, session } = fixture();
  data.questions = data.questions.filter((q) => q.id !== session.ids[0]);
  assert.throws(() => sessionQuestions(session, data), /missing or have changed/);
});

test('changed answers, wording, choices, and images invalidate a saved exam', () => {
  for (const update of [
    (q) => { q.answer = q.answer === 'A' ? 'B' : 'A'; },
    (q) => { q.question += ' Updated'; },
    (q) => { q.choices.A += ' Updated'; },
    (q) => { q.image_file = 'new-sign.svg'; },
  ]) {
    const { data, session } = fixture();
    update(data.questions[0]);
    assert.throws(() => sessionQuestions(session, data), /have changed/);
  }
});

test('unrelated additions and JSON choice-key reordering preserve compatibility', () => {
  const { data, session } = fixture();
  data.questions.push({ ...data.questions[0], id: 'new-question' });
  const q = data.questions[0];
  q.choices = { C: q.choices.C, B: q.choices.B, A: q.choices.A };
  assert.equal(sessionQuestions(session, data).length, session.ids.length);
});

test('invalid answer letters, duplicate bank IDs, and wrong sets are rejected', () => {
  const { data, session } = fixture();
  session.answers[session.ids[0]] = 'Z';
  assert.throws(() => sessionQuestions(session, data), /have changed/);
  session.answers = {};
  data.questions.push(data.questions[0]);
  assert.throws(() => sessionQuestions(session, data), /repeated question IDs/);
  assert.throws(() => sessionQuestions(session, { ...data, set: 'other' }), /unavailable/);
});

test('legacy sessions require an explicit restart rather than unverified scoring', () => {
  const { data, session } = fixture();
  delete session.bankSnapshot;
  assert.equal(isValidSession(session), true);
  assert.throws(() => sessionQuestions(session, data), /older app version/);
});
