import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { SETTINGS } from '../settings.js';
import { languageName, loadSet, getParts } from '../lib/loader.js';
import { buildExam } from '../lib/sessionBuilder.js';
import { passMark } from '../lib/scoring.js';

const STEPS = [
  { key: 'license', label: 'License', title: 'Select license type', hint: 'Which license are you applying for?' },
  { key: 'code', label: 'Code', title: 'Select exam code', hint: 'Codes in the same group take the same exam.' },
  { key: 'lang', label: 'Language', title: 'Select language', hint: 'The exam will be shown in this language.' },
  { key: 'coverage', label: 'Coverage', title: 'Select exam coverage', hint: 'Practise one part, or all of them in one exam.' },
  { key: 'start', label: 'Start', title: 'Ready to start', hint: 'Check your selections, then begin.' },
];

/** Native radio behavior supplies arrow keys and one Tab stop per group. */
function Option({ checked, onSelect, title, text, meta, disabled }) {
  return (
    <label className="opt">
      <input className="radio-input" type="radio" name="setup-option" checked={checked} disabled={disabled} onChange={onSelect} />
      <span className="opt-dot" aria-hidden="true" />
      <span className="opt-text">
        <strong>{title}</strong>
        {text && <span className="muted">{text}</span>}
      </span>
      {meta && <span className="badge soon">{meta}</span>}
    </label>
  );
}

export default function Setup({ groups, shuffleOrder, onShuffle, onStart, resume, busy }) {
  const [step, setStep] = useState(0);
  const [licenseId, setLicenseId] = useState(null);
  const [examId, setExamId] = useState(null);
  const [lang, setLang] = useState(null);
  const [coverage, setCoverage] = useState(null); // 'all' or a part number
  const [loaded, setLoaded] = useState(null);     // { entryId, counts, parts }
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const headingRef = useRef(null);
  const previousStep = useRef(null);
  useEffect(() => {
    if (previousStep.current !== null && previousStep.current !== step) {
      headingRef.current?.focus({ preventScroll: true });
    }
    previousStep.current = step;
  }, [step]);

  const license = SETTINGS.licenseTypes.find((l) => l.id === licenseId) || null;
  const codeOptions = useMemo(
    () => (license ? license.exams.map((id) => groups.find((g) => g.exam === id)).filter(Boolean) : []),
    [license, groups]
  );
  const group = codeOptions.find((g) => g.exam === examId) || null;
  const code = group ? group.codes.join(', ') : null;
  const languages = group ? Object.keys(group.sets) : [];
  const entry = group && lang ? group.sets[lang] : null;

  // Part list and counts come from the question file itself.
  useEffect(() => {
    if (!entry) { setLoaded(null); return undefined; }
    let cancelled = false;
    setLoadError(false);
    loadSet(entry)
      .then((d) => {
        if (cancelled) return;
        const counts = { all: buildExam(d.questions, { part: 'all', shuffleOrder: false }).length };
        const parts = getParts(d.questions).map((p) => p.part);
        for (const p of parts) counts[p] = buildExam(d.questions, { part: p, shuffleOrder: false }).length;
        setLoaded({ entryId: entry.set, counts, parts });
      })
      .catch(() => { if (!cancelled) setLoadError(true); });
    return () => { cancelled = true; };
  }, [entry, retryCount]);
  const ready = loaded && entry && loaded.entryId === entry.set;

  const pickLicense = (id) => { setLicenseId(id); setExamId(null); setLang(null); setCoverage(null); };
  const pickCode = (exam) => {
    if (exam !== examId) { setLang(null); setCoverage(null); }
    setExamId(exam);
  };
  const pickLang = (l) => { setLang(l); setCoverage(null); };

  const valid = [!!licenseId, !!group, !!lang, coverage != null && ready, true];
  const goTo = (i) => setStep(i);
  const next = () => { if (valid[step]) setStep((s) => Math.min(s + 1, STEPS.length - 1)); };
  const back = () => setStep((s) => Math.max(s - 1, 0));

  const coverageLabel = coverage === 'all' ? 'All parts' : `Part ${coverage}`;
  const total = ready && coverage != null ? loaded.counts[coverage] : 0;
  const summary = [
    { label: 'License type', value: license && license.name, at: 0 },
    { label: 'Exam code', value: code && `Code ${code}`, at: 1 },
    { label: 'Language', value: lang && languageName(lang), at: 2 },
    { label: 'Coverage', value: coverage != null && `${coverageLabel} · ${total} questions`, at: 3 },
  ];

  const start = () => onStart({
    licenseId, license: license.short, code, exam: group.exam, lang, entry, coverage,
    shuffle: shuffleOrder, passingPercent: SETTINGS.passingPercent, total,
  });

  const cur = STEPS[step];
  return (
    <div className="wizard">
      {resume}

      <nav aria-label="Progress">
        <ol className="stepper">
          {STEPS.map((s, i) => {
            const state = i < step ? 'done' : i === step ? 'current' : 'todo';
            const body = (
              <>
                <span className="step-dot">{state === 'done' ? <Icon name="check" size={14} /> : i + 1}</span>
                <span className="step-label">{s.label}</span>
              </>
            );
            return (
              <li key={s.key} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
                {state === 'done'
                  ? <button type="button" className="step" aria-label={`Step ${i + 1}: ${s.label}`} onClick={() => goTo(i)}>{body}</button>
                  : <span className="step">{body}</span>}
              </li>
            );
          })}
        </ol>
      </nav>

      <section className="step-body" aria-labelledby="step-h">
        <p className="eyebrow">Step {step + 1} of {STEPS.length}</p>
        <h1 className="h-hero" id="step-h" tabIndex={-1} ref={headingRef}>{cur.title}</h1>
        <p className="lead">{cur.hint}</p>

        <div className="step-content">
          {cur.key === 'license' && (
            <div className="opts" role="radiogroup" aria-labelledby="step-h">
              {SETTINGS.licenseTypes.map((l) => (
                <Option key={l.id} checked={licenseId === l.id} onSelect={() => pickLicense(l.id)} title={l.name} text={l.text}
                  disabled={!l.available} meta={l.available ? null : 'Coming soon'} />
              ))}
            </div>
          )}

          {cur.key === 'code' && (
            <div className="opts" role="radiogroup" aria-labelledby="step-h">
              {codeOptions.map((g) => (
                <Option key={g.exam} checked={examId === g.exam} onSelect={() => pickCode(g.exam)} title={`Code ${g.codes.join(', ')}`} text={g.name} />
              ))}
            </div>
          )}

          {cur.key === 'lang' && (
            <div className="opts" role="radiogroup" aria-labelledby="step-h">
              {languages.map((l) => (
                <Option key={l} checked={lang === l} onSelect={() => pickLang(l)} title={languageName(l)} text={`${group.sets[l].question_count} questions`} />
              ))}
            </div>
          )}

          {cur.key === 'coverage' && (
            loadError ? <div>
              <p className="notice bad" role="alert">Check your connection and tap Retry.</p>
              <button type="button" className="btn" onClick={() => setRetryCount((count) => count + 1)}>Retry</button>
            </div>
              : !ready ? <p className="empty" role="status">Loading questions…</p>
              : (
                <div className="opts" role="radiogroup" aria-labelledby="step-h">
                  {loaded.parts.map((p) => (
                    <Option key={p} checked={coverage === p} onSelect={() => setCoverage(p)} title={`Part ${p}`} text={`${loaded.counts[p]} questions`} />
                  ))}
                  <Option checked={coverage === 'all'} onSelect={() => setCoverage('all')} title="All parts" text={`${loaded.counts.all} questions`} />
                </div>
              )
          )}

          {cur.key === 'start' && (
            <>
              <dl className="summary">
                {summary.map((r) => (
                  <div className="summary-row" key={r.label}>
                    <dt>{r.label}</dt>
                    <dd>{r.value}</dd>
                    <button type="button" className="link" onClick={() => goTo(r.at)}>
                      Change<span className="sr-only"> {r.label}</span>
                    </button>
                  </div>
                ))}
              </dl>
              <div className="order-setting">
                <h2 className="h-section">Question order</h2>
                <label className="toggle">
                  <span className="opt-text">
                    <strong>Shuffle questions</strong>
                    <span className="muted">{shuffleOrder ? 'Questions appear in a random order.' : 'Questions follow the original order.'} Answer choices always stay A, B, C.</span>
                  </span>
                  <input type="checkbox" role="switch" checked={shuffleOrder} onChange={(e) => onShuffle(e.target.checked)} />
                  <span className="switch-ui" aria-hidden="true" />
                </label>
              </div>
              <p className="muted small">
                No answers are shown until you finish. You need {passMark(total, SETTINGS.passingPercent)} of {total} correct ({SETTINGS.passingPercent}%) to pass.
              </p>
            </>
          )}
        </div>
      </section>

      <div className="wizard-actions">
        {step > 0 && <button type="button" className="btn" onClick={back}>Back</button>}
        {step < STEPS.length - 1 ? (
          <button type="button" className="btn primary grow" disabled={!valid[step]} onClick={next}>Continue</button>
        ) : (
          <button type="button" className="btn primary big grow" disabled={busy || !valid.every(Boolean)} onClick={start}>
            {busy ? 'Starting…' : 'Start Exam'}
          </button>
        )}
      </div>
    </div>
  );
}
