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

/** Compact radio group: same native radio behavior, styled as segmented buttons. */
function Segmented({ name, label, options, value, onChange }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label className="seg" key={o.value} title={o.title}>
          <input
            className="seg-input"
            type="radio"
            name={`seg-${name}`}
            value={o.value}
            checked={value === o.value}
            disabled={o.disabled}
            onChange={() => onChange(o.value)}
          />
          <span>{o.label}</span>
          {o.note && <span className="seg-note">{o.note}</span>}
        </label>
      ))}
    </div>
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
    if (!entry) { setLoaded(null); setCoverage(null); setLoadError(false); return undefined; }
    let cancelled = false;
    setLoadError(false);
    loadSet(entry)
      .then((d) => {
        if (cancelled) return;
        const counts = { all: buildExam(d.questions, { part: 'all', shuffleOrder: false }).length };
        const parts = getParts(d.questions).map((p) => p.part);
        for (const p of parts) counts[p] = buildExam(d.questions, { part: p, shuffleOrder: false }).length;
        setLoaded({ entryId: entry.set, counts, parts });
        setCoverage((c) => (c == null || c === 'all' || parts.includes(c) ? c : null));
      })
      .catch(() => { if (!cancelled) setLoadError(true); });
    return () => { cancelled = true; };
  }, [entry, retryCount]);
  const ready = loaded && entry && loaded.entryId === entry.set;

  // Changing an earlier choice keeps later choices that are still valid.
  const pickLicense = (id) => {
    setLicenseId(id);
    const next = SETTINGS.licenseTypes.find((l) => l.id === id);
    const exams = next ? next.exams : [];
    const nextExam = examId && exams.includes(examId) ? examId : null;
    const nextGroup = nextExam ? groups.find((g) => g.exam === nextExam) : null;
    setExamId(nextExam);
    setLang((l) => (l && nextGroup && nextGroup.sets[l] ? l : null));
  };
  const pickCode = (exam) => {
    setExamId(exam);
    const nextGroup = codeOptions.find((g) => g.exam === exam);
    setLang((l) => (l && nextGroup && nextGroup.sets[l] ? l : null));
  };
  const pickLang = (l) => setLang(l);

  const valid = [!!licenseId, !!group, !!lang, coverage != null && ready, true];
  const goTo = (i) => setStep(i);
  const next = () => { if (valid[step]) setStep((s) => Math.min(s + 1, STEPS.length - 1)); };
  const back = () => setStep((s) => Math.max(s - 1, 0));

  const total = ready && coverage != null ? loaded.counts[coverage] : 0;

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
            const reachable = i > step && valid.slice(0, i).every(Boolean);
            const body = (
              <>
                <span className="step-dot">{state === 'done' ? <Icon name="check" size={14} /> : i + 1}</span>
                <span className="step-label">{s.label}</span>
              </>
            );
            return (
              <li key={s.key} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
                {state === 'done' || reachable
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
                <div className="summary-row">
                  <dt>License type</dt>
                  <dd className="summary-control">
                    <Segmented
                      name="license"
                      label="License type"
                      value={licenseId}
                      onChange={pickLicense}
                      options={SETTINGS.licenseTypes.map((l) => ({
                        value: l.id,
                        label: l.short,
                        title: l.name,
                        disabled: !l.available,
                        note: l.available ? null : 'Soon',
                      }))}
                    />
                  </dd>
                </div>
                <div className="summary-row">
                  <dt>Exam code</dt>
                  <dd className="summary-control">
                    <Segmented
                      name="code"
                      label="Exam code"
                      value={examId}
                      onChange={pickCode}
                      options={codeOptions.map((g) => ({
                        value: g.exam,
                        label: `Code ${g.codes.join(', ')}`,
                        title: g.name,
                      }))}
                    />
                  </dd>
                </div>
                <div className="summary-row">
                  <dt>Language</dt>
                  <dd className="summary-control">
                    <Segmented
                      name="lang"
                      label="Language"
                      value={lang}
                      onChange={pickLang}
                      options={languages.map((l) => ({ value: l, label: languageName(l) }))}
                    />
                  </dd>
                </div>
                <div className="summary-row">
                  <dt>Coverage</dt>
                  <dd className="summary-control">
                    {loadError ? (
                      <button type="button" className="btn" onClick={() => setRetryCount((count) => count + 1)}>Retry</button>
                    ) : !lang ? (
                      <span className="muted small">Choose a language first</span>
                    ) : !ready ? (
                      <span className="muted small" role="status">Loading questions…</span>
                    ) : (
                      <select
                        className="field-select"
                        aria-label="Coverage"
                        value={coverage == null ? '' : String(coverage)}
                        onChange={(e) => setCoverage(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                      >
                        {coverage == null && <option value="" disabled>Select coverage</option>}
                        {loaded.parts.map((p) => (
                          <option key={p} value={String(p)}>Part {p} · {loaded.counts[p]} questions</option>
                        ))}
                        <option value="all">All parts · {loaded.counts.all} questions</option>
                      </select>
                    )}
                  </dd>
                </div>
                <div className="summary-row">
                  <dt>Question order</dt>
                  <dd className="summary-control">
                    <label className="toggle">
                      <span className="opt-text">
                        <strong>Shuffle questions</strong>
                        <span className="muted">{shuffleOrder ? 'Random order' : 'Original order'}. Choices stay A, B, C.</span>
                      </span>
                      <input type="checkbox" role="switch" checked={shuffleOrder} onChange={(e) => onShuffle(e.target.checked)} />
                      <span className="switch-ui" aria-hidden="true" />
                    </label>
                  </dd>
                </div>
              </dl>
              {ready && coverage != null && (
                <p className="note">
                  <strong>Note</strong>
                  No answers are shown until you finish. You need {passMark(total, SETTINGS.passingPercent)} of {total} correct ({SETTINGS.passingPercent}%) to pass.
                </p>
              )}
            </>
          )}
        </div>
      </section>

      <div className="wizard-actions">
        {step > 0 && <button type="button" className="btn" onClick={back}>Back</button>}
        {step < STEPS.length - 1 ? (
          <button type="button" className="btn primary grow continue" disabled={!valid[step]} onClick={next}>Continue</button>
        ) : (
          <button type="button" className="btn primary big grow" disabled={busy || !valid.every(Boolean)} onClick={start}>
            {busy ? 'Starting…' : 'Start Exam'}
          </button>
        )}
      </div>
    </div>
  );
}
