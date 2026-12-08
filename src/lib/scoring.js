// Scoring. Pure functions, no React.

export const isCorrect = (q, choice) => choice === q.answer;

/** Correct answers needed to pass, e.g. 60 questions at 75% = 45. */
export const passMark = (total, passingPercent) => Math.ceil((total * passingPercent) / 100 - 1e-9);

/** Scores an exam. Unanswered questions count as wrong. */
export function scoreSession(questions, answers, { passingPercent = 75 } = {}) {
  const wrong = [];
  let correct = 0;
  for (const q of questions) {
    if (isCorrect(q, answers[q.id])) correct++;
    else wrong.push({ q, chosen: answers[q.id] });
  }
  const total = questions.length;
  const needed = passMark(total, passingPercent);
  return {
    correct,
    total,
    wrong,
    percent: total ? Math.round((correct / total) * 100) : 0,
    needed,
    passed: total > 0 && correct >= needed,
  };
}
