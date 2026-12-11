import { useEffect, useMemo, useRef } from 'react';
import QuestionCard from '../components/QuestionCard.jsx';
import { choiceLetters } from '../lib/loader.js';
import { preloadQuestionImages } from '../lib/imagePreload.js';

/**
 * Runs an exam: one question at a time, no feedback while answering, then Save.
 * The session (ids, answers, index) lives in useExamSession so it can be saved.
 */
export default function QuizRunner({ session, byId, onAnswer, onIndex, onFinish }) {
  const { code, coverage, partTotal } = session.config;
  const questions = useMemo(() => session.ids.map((id) => byId.get(id)).filter(Boolean), [session.ids, byId]);
  const headingRef = useRef(null);
  const idx = Math.min(session.index, questions.length - 1);
  const q = questions[idx];
  const chosen = q ? session.answers[q.id] : undefined;
  const answeredCount = questions.filter((x) => session.answers[x.id] !== undefined).length;
  const last = idx === questions.length - 1;
  const answered = chosen !== undefined;

  const goNext = () => { if (!answered) return; if (last) onFinish(); else onIndex(idx + 1); };
  const pick = (letter) => { if (q) onAnswer(q, letter); };

  // Native radios own arrow keys; letter/number shortcuts work outside inputs.
  const latest = useRef();
  latest.current = { pick, q };
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
      const cur = latest.current;
      if (!cur.q) return;
      const letters = choiceLetters(cur.q);
      const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
      if (letters.includes(key)) cur.pick(key);
      else if (/^[1-9]$/.test(key) && letters[Number(key) - 1]) cur.pick(letters[Number(key) - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Move to the top and put screen-reader focus on the new question.
  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [idx]);

  // Preload/decode upcoming (and previous) question images so fast Next clicks don't pop in.
  useEffect(() => {
    if (q) preloadQuestionImages(questions, idx);
  }, [idx, q, questions]);

  if (!q) return <p className="empty">No questions available for this exam.</p>;

  return (
    <div className="runner">
      <h1 className="sr-only">Exam</h1>
      <div className="examhead">
        <div className="examhead-row">
          <span className="examhead-q" aria-live="polite">
            <span>Question <span className="num">{idx + 1}</span> of <span className="num">{questions.length}</span></span>
            <small>{answeredCount} answered</small>
          </span>
          <span className="examhead-meta">
            <span>Code {code}</span>
            <span className="sep" aria-hidden="true" />
            <span>{coverage === 'all' ? `Part ${q.part} of ${partTotal}` : `Part ${coverage}`}</span>
          </span>
        </div>
        <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length}
             aria-valuenow={answeredCount} aria-label="Answered">
          <div className="bar-fill" style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
        </div>
      </div>

      <QuestionCard q={q} selected={chosen} onSelect={pick} headingRef={headingRef} language={session.config.lang} />

      <div className="bottom-bar">
        <button type="button" className={`btn grow ${last ? 'finish' : 'primary'}`} disabled={!answered} onClick={goNext}>
          {last ? 'Save' : 'Next'}
        </button>
      </div>
    </div>
  );
}
