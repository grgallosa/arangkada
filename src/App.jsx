import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { KEYS, load, save } from './lib/storage.js';
import { buildGroups, loadManifest, languageName } from './lib/loader.js';
import useExamSession from './hooks/useExamSession.js';
import Icon from './components/Icon.jsx';
import Setup from './screens/Setup.jsx';

const loadQuizRunner = () => import('./screens/QuizRunner.jsx');
const loadResults = () => import('./screens/Results.jsx');
const QuizRunner = lazy(loadQuizRunner);
const Results = lazy(loadResults);

const coverageName = (c) => (c === 'all' ? 'All parts' : `Part ${c}`);

export default function App() {
  const [manifest, setManifest] = useState(null);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [shuffleOrder, setShuffleOrder] = useState(() => load(KEYS.shuffle, true) === true);
  const [screen, setScreen] = useState('setup');
  const [discarding, setDiscarding] = useState(false);

  useEffect(() => { save(KEYS.shuffle, shuffleOrder); }, [shuffleOrder]);

  // Prefetch lazy exam/result screens during idle time unless on Data Saver / 2G.
  useEffect(() => {
    const conn = typeof navigator !== 'undefined' ? navigator.connection : null;
    if (conn?.saveData || (typeof conn?.effectiveType === 'string' && conn.effectiveType.includes('2g'))) return undefined;
    const run = () => {
      loadQuizRunner().catch(() => {});
      loadResults().catch(() => {});
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 3000 });
      return () => window.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(run, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  // ---- navigation (browser back button works) ----
  useEffect(() => {
    try { window.history.replaceState({ s: 'setup' }, ''); } catch (_) { /* ignore */ }
    const onPop = (e) => setScreen((e.state && e.state.s) || 'setup');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = useCallback((next, { replace = false } = {}) => {
    setScreen(next);
    try {
      if (replace) window.history.replaceState({ s: next }, '');
      else window.history.pushState({ s: next }, '');
    } catch (_) { /* ignore */ }
    window.scrollTo(0, 0);
  }, []);

  const { exam, examData, result, sessionError, storageWarning, busy,
    begin, resume, retake, finish, answer, setIndex, discard } = useExamSession({ manifest, go });

  useEffect(() => {
    let cancelled = false;
    setError(null);
    loadManifest().then((m) => { if (!cancelled) setManifest(m); }).catch((e) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [reloadKey]);

  const groups = useMemo(() => (manifest ? buildGroups(manifest) : []), [manifest]);
  const byId = useMemo(() => new Map(((examData && examData.questions) || []).map((q) => [q.id, q])), [examData]);

  // ---- render ----
  const inExam = screen === 'exam' && exam && examData && examData.set === exam.setId;
  const view = inExam ? 'exam' : screen === 'result' && result ? 'result' : 'setup';

  let body;
  if (error) {
    body = (
      <div className="stack">
        <p className="notice bad">Could not load the question bank. {error}</p>
        <p>Check your connection and try again. An internet connection is needed the first time you load the question bank — once loaded, it works offline.</p>
        <button type="button" className="btn primary" onClick={() => { setError(null); setReloadKey((k) => k + 1); }}>Try again</button>
      </div>
    );
  } else if (!manifest) {
    body = <p className="empty" role="status">Loading questions…</p>;
  } else if (view === 'exam') {
    body = (
      <Suspense fallback={<p className="empty" role="status">Loading exam…</p>}>
        <QuizRunner
          key={exam.startedAt}
          session={exam}
          byId={byId}
          onAnswer={answer}
          onIndex={setIndex}
          onFinish={finish}
        />
      </Suspense>
    );
  } else if (view === 'result') {
    body = (
      <Suspense fallback={<p className="empty" role="status">Loading results…</p>}>
        <Results result={result} onNew={() => go('setup')} onRetake={retake} busy={busy} />
      </Suspense>
    );
  } else {
    const banner = exam && (
      <section className="resume" aria-label="Exam in progress">
        <div>
          <strong>Exam in progress</strong>
          <p className="muted small">
            Code {exam.config.code} · {coverageName(exam.config.coverage)} · {languageName(exam.config.lang)}.{' '}
            {Object.keys(exam.answers).length} of {exam.ids.length} answered.
          </p>
        </div>
        {!discarding ? (
          <div className="actions tight">
            <button type="button" className="btn" onClick={() => setDiscarding(true)} disabled={busy}>Discard</button>
            <button type="button" className="btn primary" onClick={resume} disabled={busy}>Resume</button>
          </div>
        ) : (
          <div className="actions tight">
            <button type="button" className="btn" onClick={() => setDiscarding(false)} disabled={busy}>Keep it</button>
            <button type="button" className="btn danger solid" disabled={busy} onClick={() => { discard(); setDiscarding(false); }}>Yes, discard</button>
          </div>
        )}
      </section>
    );
    body = (
      <Setup
        groups={groups}
        shuffleOrder={shuffleOrder}
        onShuffle={setShuffleOrder}
        onStart={begin}
        busy={busy}
        resume={<>{banner}{result && <button type="button" className="btn" onClick={() => go('result')}>View last results</button>}</>}
      />
    );
  }

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="topbar">
        <div className="topbar-inner">
          {view === 'setup' ? (
            <div className="brand">
              <img className="brand-logo" src="arangkada-logo.svg" alt="" width="1260" height="753" aria-hidden="true" />
              <span className="brand-text">
                <span className="brand-name">Arangkada</span>
              </span>
            </div>
          ) : (
            <>
              <button type="button" className="icon-btn" aria-label="Back to start" onClick={() => go('setup')}>
                <Icon name="back" />
              </button>
              <div className="top-title">
                <span className="top-main">{view === 'exam' ? 'Exam' : 'Results'}</span>
                {view === 'exam' && <span className="top-sub">{storageWarning ? 'Progress is not saved on this device' : 'Your progress is saved if you leave'}</span>}
              </div>
            </>
          )}
        </div>
      </header>
      <main className="content" id="main-content" tabIndex={-1}><div className="panel">
        {storageWarning && <p className="notice bad" role="alert">This device could not save your progress or results. Keep this tab open to continue studying.</p>}
        {sessionError && <p className="notice bad" role="alert">{sessionError}</p>}
        {body}
      </div></main>
    </div>
  );
}
