import { useEffect, useRef } from 'react';
import Icon from '../components/Icon.jsx';
import Picture from '../components/Picture.jsx';
import { imageUrl, languageName } from '../lib/loader.js';

function AnswerLine({ kind, label, q, letter }) {
  const img = letter ? q.choice_images?.[letter] : null;
  return (
    <p className={`answer-line ${kind}`}>
      <Icon name={kind === 'good' ? 'check' : 'x'} size={18} />
      {img && (
        <img
          className="choice-image"
          src={imageUrl(img.file)}
          alt=""
          aria-hidden="true"
          width={img.width}
          height={img.height}
          loading="lazy"
          decoding="async"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      )}
      <span>
        <strong>{label}: </strong>
        {letter ? `${letter}. ${q.choices[letter]}` : 'No answer'}
      </span>
    </p>
  );
}

export default function Results({ result, onNew, onRetake, busy }) {
  const { score, config } = result;
  const headingRef = useRef(null);
  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, []);
  const coverage = config.coverage === 'all' ? 'All parts' : `Part ${config.coverage}`;
  return (
    <div className="stack">
      <h1 className="h-hero" tabIndex={-1} ref={headingRef}>Exam results</h1>
      <section className={`scorecard ${score.passed ? 'pass' : 'fail'}`} aria-live="polite">
        <p className="eyebrow">Code {config.code} · {coverage} · {languageName(config.lang)}</p>
        <div className="ring-wrap">
          <div className="ring" style={{ '--p': score.percent }} aria-hidden="true" />
          <p className="ring-label">
            <span className="big-score">{score.correct}<span className="of"> / {score.total}</span></span>
            <span className="percent">{score.percent}%</span>
          </p>
        </div>
        <p className="verdict">
          <Icon name={score.passed ? 'check' : 'x'} />
          {score.passed ? 'Passed' : 'Not passed'}
        </p>
        <p className="verdict-note">You needed {score.needed} of {score.total} correct ({config.passingPercent}%).</p>
      </section>

      <div className="actions">
        <button type="button" className="btn" onClick={onNew}>New exam</button>
        <button type="button" className="btn primary" onClick={onRetake} disabled={busy}>Retake this exam</button>
      </div>

      {score.wrong.length === 0 ? (
        <p className="notice good">No mistakes. Nice work.</p>
      ) : (
        <section aria-labelledby="review-h">
          <h2 className="h-section" id="review-h">Review your mistakes ({score.wrong.length})</h2>
          <ol className="review">
            {score.wrong.map(({ q, chosen }) => (
              <li key={q.id} className="review-item" lang={config.lang}>
                <span className="qnum">Part {q.part} · Question {q.number}</span>
                <Picture q={q} loading="lazy" />
                <p className="qtext">{q.question}</p>
                <AnswerLine kind="bad" label="Your answer" q={q} letter={chosen} />
                <AnswerLine kind="good" label="Correct answer" q={q} letter={q.answer} />
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
