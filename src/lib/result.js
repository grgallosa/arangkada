import { isValidSession } from './session.js';
import { passMark } from './scoring.js';

export function isValidResult(result) {
  if (!result || !isValidSession({ setId: result.setId, ids: ['result'], answers: {}, index: 0, startedAt: 1, config: result.config })) return false;
  const score = result.score;
  if (!score || !Number.isInteger(score.total) || score.total <= 0 || !Number.isInteger(score.correct)
      || score.correct < 0 || score.correct > score.total || !Array.isArray(score.wrong)
      || score.wrong.length !== score.total - score.correct
      || score.needed !== passMark(score.total, result.config.passingPercent)
      || score.percent !== Math.round(score.correct / score.total * 100)
      || score.passed !== (score.correct >= score.needed)) return false;
  return score.wrong.every((item) => {
    const q = item?.q;
    return q && typeof q.id === 'string' && typeof q.question === 'string'
      && Number.isInteger(q.part) && Number.isInteger(q.number)
      && q.choices && ['A', 'B', 'C'].every((key) => typeof q.choices[key] === 'string')
      && ['A', 'B', 'C'].includes(q.answer)
      && (item.chosen === undefined || ['A', 'B', 'C'].includes(item.chosen))
      && (q.image_file === null || typeof q.image_file === 'string')
      && (q.image_description === null || typeof q.image_description === 'string');
  });
}
