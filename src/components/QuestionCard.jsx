import Picture from './Picture.jsx';
import { choiceLetters } from '../lib/loader.js';

/** One question with A/B/C choices. `selected` is the letter picked so far. */
export default function QuestionCard({ q, selected, onSelect, headingRef, language }) {
  const headingId = `q-${q.id}`;
  const hasPicture = !!(q.image_file || q.image_description);
  return (
    <article className="qcard" lang={language}>
      <div className="qbox">
        <span className="qnum">Question</span>
        <h2 className="qtext" id={headingId} tabIndex={-1} ref={headingRef}>{q.question}</h2>
      </div>

      <div className={`qlayout${hasPicture ? ' has-pic' : ''}`}>
        <Picture q={q} />
        <div className="choices" role="radiogroup" aria-labelledby={headingId}>
          {choiceLetters(q).map((letter) => (
            <label
              key={letter}
              className="choice"
              data-state={selected === letter ? 'selected' : 'idle'}
            >
              <input className="radio-input" type="radio" name={`answer-${q.id}`} value={letter} checked={selected === letter} onChange={() => onSelect(letter)} />
              <span className="tile" aria-hidden="true">{letter}</span>
              <span className="ctext">
                <span className="sr-only">Choice {letter}: </span>
                {q.choices[letter]}
              </span>
            </label>
          ))}
        </div>
      </div>
    </article>
  );
}
