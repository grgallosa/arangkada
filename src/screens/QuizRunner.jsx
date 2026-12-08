import { useEffect, useMemo, useRef, useState } from 'react';
import QuestionCard from '../components/QuestionCard.jsx';
import { choiceLetters } from '../lib/loader.js';

/**
 * Runs an exam: one question at a time, no feedback while answering, then Finish.
 * The session (ids, answers, index) lives in useExamSession so it can be saved.
 */
export default function QuizRunner({ session, byId, onAnswer, onIndex, onFinish }) {
  const { code, coverage, partTotal } = session.config;
  const questions = useMemo(() => session.ids.map((id) => byId.get(id)).filter(Boolean), [session.ids, byId]);
  const headingRef = useRef(null);
  const [reviewing, setReviewing] = useState(false);
  const reviewRef = useRef(null);
  const idx = Math.min(session.index, questions.length - 1);
  const q = questions[idx];
  const chosen = q ? session.answers[q.id] : undefined;
  const answeredCount = questions.filter((x) => session.answers[x.id] !== undefined).length;
  const last = idx === questions.length - 1;

  const goNext = () => { if (last) setReviewing(true); else onIndex(idx + 1); };
  const pick = (letter) => { if (q) onAnswer(q, letter); };

  // Native radios own arrow keys; letter/number shortcuts work outside inputs.
  const latest = useRef();
  latest.current = { pick, q, reviewing };
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
      const cur = latest.current;
      if (!cur.q || cur.reviewing) return;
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
    const heading = reviewing ? reviewRef.current : headingRef.current;
    heading?.focus({ preventScroll: true });
  }, [idx, reviewing]);

  if (!q) return <p className="empty">No questions available for this exam.</p>;

  if (reviewing) {
    const unanswered = questions.map((question, index) => ({ question, index })).filter(({ question }) => !session.answers[question.id]);
    return (
      <section className="overview" aria-labelledby="finish-heading">
        <h1 className="h-hero" id="finish-heading" ref={reviewRef} tabIndex={-1}>Review before finishing</h1>
        <p>{answeredCount} of {questions.length} questions answered. {unanswered.length ? 'Unanswered questions count as incorrect.' : 'You have answered every question.'}</p>
        {!!unanswered.length && <>
          <h2 className="h-section">Unanswered questions ({unanswered.length})</h2>
          <div className="qgrid">
            {unanswered.map(({ question, index }) => (
              <button key={question.id} type="button" className="qdot" aria-label={`Question ${index + 1}, unanswered`} onClick={() => { onIndex(index); setReviewing(false); }}>{index + 1}</button>
            ))}
          </div>
        </>}
        <div className="actions">
          <button type="button" className="btn" onClick={() => setReviewing(false)}>Back to questions</button>
          <button type="button" className="btn finish" onClick={onFinish}>Finish exam</button>
        </div>
      </section>
    );
  }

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
        <button type="button" className="btn" disabled={idx === 0} onClick={() => onIndex(idx - 1)}>Previous</button>
        <button type="button" className={`btn grow ${last ? 'finish' : 'primary'}`} onClick={goNext}>
          {last ? 'Review and finish' : 'Next'}
        </button>
      </div>
    </div>
  );
}
