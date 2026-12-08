import { useEffect, useRef, useState } from 'react';
import { KEYS, load, remove, save } from '../lib/storage.js';
import { loadSet, getParts } from '../lib/loader.js';
import { buildExam } from '../lib/sessionBuilder.js';
import { bankSnapshot, isValidSession, sessionQuestions } from '../lib/session.js';
import { scoreSession } from '../lib/scoring.js';
import { isValidResult } from '../lib/result.js';

export default function useExamSession({ manifest, go }) {
  const [saved] = useState(() => {
    const value = load(KEYS.exam, null);
    return { exam: isValidSession(value) ? value : null, invalid: value !== null && !isValidSession(value) };
  });
  const [exam, setExam] = useState(saved.exam);
  const [examData, setExamData] = useState(null);
  const [result, setResult] = useState(() => {
    const value = load(KEYS.result, null);
    return isValidResult(value) ? value : null;
  });
  const [sessionError, setSessionError] = useState(saved.invalid ? 'The saved exam was invalid and could not be restored. Please start a new exam.' : null);
  const [storageWarning, setStorageWarning] = useState(false);
  const [busy, setBusy] = useState(false);
  const operation = useRef(false);

  useEffect(() => {
    const ok = exam ? save(KEYS.exam, exam) : remove(KEYS.exam);
    setStorageWarning(!ok);
  }, [exam]);
  useEffect(() => {
    if (result && !save(KEYS.result, result)) setStorageWarning(true);
  }, [result]);

  async function begin(config) {
    if (operation.current) return;
    if (exam && !window.confirm('Replace your exam in progress? Its saved answers will be discarded when the new exam starts.')) return;
    operation.current = true;
    setBusy(true); setSessionError(null);
    try {
      const data = await loadSet(config.entry);
      const questions = buildExam(data.questions, { part: config.coverage, shuffleOrder: config.shuffle });
      if (!questions.length) throw new Error('No questions are available for this selection.');
      const nextExam = {
        setId: data.set, ids: questions.map((q) => q.id), answers: {}, index: 0, startedAt: Date.now(),
        bankSnapshot: bankSnapshot(questions),
        config: {
          license: config.license, code: config.code, lang: config.lang, coverage: config.coverage,
          shuffle: config.shuffle, passingPercent: config.passingPercent, partTotal: getParts(data.questions).length,
        },
      };
      sessionQuestions(nextExam, data);
      setExamData(data); setExam(nextExam); go('exam');
    } catch (error) { setSessionError(error.message); }
    finally { operation.current = false; setBusy(false); }
  }

  async function resume() {
    if (operation.current || !exam) return;
    const entry = manifest.sets.find((s) => s.set === exam.setId);
    if (!entry) { setSessionError('This question set is no longer available. Your saved exam has been kept; discard it to start again.'); return; }
    operation.current = true; setBusy(true); setSessionError(null);
    try {
      const data = await loadSet(entry);
      sessionQuestions(exam, data);
      setExamData(data); go('exam');
    } catch (error) { setSessionError(error.message); }
    finally { operation.current = false; setBusy(false); }
  }

  function retake() {
    const entry = manifest.sets.find((s) => s.set === result.setId);
    if (entry) begin({ ...result.config, entry });
    else setSessionError('This question set is no longer available. Choose a new exam.');
  }
  function finish() {
    if (!exam) return;
    try {
      const questions = sessionQuestions(exam, examData);
      const score = scoreSession(questions, exam.answers, { passingPercent: exam.config.passingPercent });
      setResult({ score, config: exam.config, setId: exam.setId });
      setExam(null); go('result', { replace: true });
    } catch (error) { setSessionError(error.message); go('setup'); }
  }
  const answer = (q, letter) => setExam((s) => s && s.ids.includes(q.id) && Object.hasOwn(q.choices, letter)
    ? { ...s, answers: { ...s.answers, [q.id]: letter } } : s);
  const setIndex = (index) => setExam((s) => s && Number.isInteger(index) && index >= 0 && index < s.ids.length ? { ...s, index } : s);
  const discard = () => { if (!operation.current) { setExam(null); setSessionError(null); } };

  return { exam, examData, result, sessionError, storageWarning, busy, begin, resume, retake, finish, answer, setIndex, discard };
}
