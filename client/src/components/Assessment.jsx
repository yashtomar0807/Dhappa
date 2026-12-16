import { useEffect, useRef, useState } from 'react';
import { useAssignedQuestions } from '../hooks/useAssignedQuestions.js';
import { runJavaScript } from '../services/codeRunner.js';
import { Icon } from './Icon.jsx';

const languages = { javascript: 'JavaScript', python: 'Python', cpp: 'C++', java: 'Java' };

export function Assessment({ candidate, monitor, notify }) {
  const {
    questions,
    assignment,
    error: loadError,
    connected,
    refresh,
  } = useAssignedQuestions(candidate.email);
  const [activeQuestionId, setActiveQuestionId] = useState(null),
    [language, setLanguage] = useState('javascript');
  const [drafts, setDrafts] = useState({});
  const [tab, setTab] = useState('description');
  const [output, setOutput] = useState(null),
    [busyKey, setBusyKey] = useState(null),
    [submitting, setSubmitting] = useState(false);
  const lineNumbers = useRef(null),
    execution = useRef(null),
    view = useRef('');
  const index = Math.max(
    0,
    questions.findIndex((question) => question.id === activeQuestionId),
  );
  const question = questions[index];
  const key = `${question?.id}:${language}`;
  view.current = key;
  const busy = busyKey === key;
  const code = drafts[key] ?? question?.starters[language] ?? '';
  const active = monitor.snapshot.status === 'monitoring';
  const hasTests = !!(question?.tests.length && question.functionName);
  const visibleOutput = output?.key === key ? output : null;

  useEffect(() => () => execution.current?.abort(), []);

  const changeView = (nextIndex, nextLanguage) => {
    execution.current?.abort();
    setActiveQuestionId(questions[nextIndex].id);
    setLanguage(nextLanguage);
    setOutput(null);
    setBusyKey(null);
    setTab('description');
  };
  const run = async () => {
    const runningKey = key;
    if (!hasTests) return;
    if (language !== 'javascript') {
      setOutput({ key, examples: true });
      return;
    }
    const controller = new AbortController();
    execution.current = controller;
    setBusyKey(key);
    setOutput(null);
    try {
      const results = await runJavaScript(code, question, controller.signal);
      if (view.current === runningKey && !controller.signal.aborted)
        setOutput({ key: runningKey, results });
    } catch (error) {
      if (view.current === runningKey && !controller.signal.aborted)
        setOutput({ key: runningKey, error: error.message });
    } finally {
      if (execution.current === controller) setBusyKey(null);
    }
  };
  const submit = async () => {
    setSubmitting(true);
    try {
      await monitor.submit({
        questionId: question.id,
        language,
        code,
        ...(assignment ? { assignmentId: assignment.id } : {}),
      });
      notify('Solution saved successfully.', 'success');
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };
  if (loadError && !question)
    return (
      <div className="glass-panel load-state" role="alert">
        Could not load questions: {loadError}
        <button className="btn btn-secondary" onClick={refresh}>
          Retry Questions
        </button>
      </div>
    );
  if (!question)
    return (
      <div className="glass-panel load-state" role="status">
        Loading assessment questions…
      </div>
    );
  return (
    <section className="interview-card glass-panel">
      <div className="assignment-notice" aria-live="polite">
        <div>
          <strong>{assignment ? assignment.title : 'Practice Question Bank'}</strong>
          <p>
            {assignment
              ? `Assigned by admin · ${questions.length} question(s)`
              : 'No questions assigned yet. Practice questions are available until the admin sends yours.'}
          </p>
          {(!connected || loadError) && (
            <p className="assignment-connection">
              {loadError || 'Question updates are reconnecting. You can also refresh manually.'}
            </p>
          )}
        </div>
        <button className="btn btn-link" onClick={refresh}>
          Refresh Questions
        </button>
      </div>
      <div className="card-header flex-between">
        <h3>
          <Icon name="code" /> Coding Integrity Assessment
        </h3>
        <div className="question-nav">
          <button
            className="btn btn-icon"
            aria-label="Previous question"
            disabled={index === 0}
            onClick={() => changeView(index - 1, language)}
          >
            <Icon name="chevron-left" />
          </button>
          <span>
            Question {index + 1} of {questions.length}
          </span>
          <button
            className="btn btn-icon"
            aria-label="Next question"
            disabled={index === questions.length - 1}
            onClick={() => changeView(index + 1, language)}
          >
            <Icon name="chevron-right" />
          </button>
        </div>
      </div>
      <div className="interview-content">
        <div className="question-box">
          <div className="prompt-tabs">
            {[
              ['description', 'Problem Statement'],
              ['constraints', 'Constraints & Examples'],
            ].map(([id, title]) => (
              <button
                key={id}
                className={`prompt-tab ${tab === id ? 'active' : ''}`}
                onClick={() => setTab(id)}
              >
                {title}
              </button>
            ))}
          </div>
          <h4>{question.title}</h4>
          {/* Admin-written prompts render as text. Only the static bank contains HTML. */}
          {question.contentFormat === 'text' ? (
            <div className="question-desc plain-question">
              {question[tab] || 'No additional constraints provided.'}
            </div>
          ) : (
            <div className="question-desc" dangerouslySetInnerHTML={{ __html: question[tab] }} />
          )}
          {tab === 'constraints' && (
            <ul className="example-list">
              {question.tests.map((test) => (
                <li key={test.input}>
                  <code>{test.input}</code> → <code>{test.expected}</code>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="code-editor-container">
          <div className="editor-header">
            <div className="lang-selector-group">
              {Object.entries(languages).map(([id, title]) => (
                <button
                  key={id}
                  className={`lang-tab ${language === id ? 'active' : ''}`}
                  aria-pressed={language === id}
                  onClick={() => changeView(index, id)}
                >
                  {title}
                </button>
              ))}
            </div>
            <div className="editor-telemetry">
              <span>
                Pastes: <strong>{monitor.snapshot.metrics.pastes}</strong>
              </span>
              <span>
                Keystrokes: <strong>{monitor.snapshot.metrics.keystrokes}</strong>
              </span>
            </div>
          </div>
          <div className="editor-body">
            <div className="line-numbers" ref={lineNumbers} aria-hidden="true">
              {Array.from({ length: Math.max(10, code.split('\n').length) }, (_, n) => (
                <div key={n}>{n + 1}</div>
              ))}
            </div>
            <textarea
              id="code-editor"
              aria-label={`${languages[language]} solution`}
              spellCheck={false}
              value={code}
              disabled={monitor.snapshot.status === 'suspended'}
              onChange={(event) =>
                setDrafts((values) => ({ ...values, [key]: event.target.value }))
              }
              onScroll={(event) => {
                if (lineNumbers.current)
                  lineNumbers.current.scrollTop = event.currentTarget.scrollTop;
              }}
              onKeyDown={() => {
                if (active) monitor.telemetry('keydown');
              }}
              onPaste={(event) => {
                if (active) monitor.telemetry('paste', event.clipboardData.getData('text'));
              }}
              onContextMenu={(event) => {
                if (active) {
                  event.preventDefault();
                  monitor.telemetry('contextmenu');
                }
              }}
            />
          </div>
          {visibleOutput && (
            <div className="test-cases-panel" aria-live="polite">
              {visibleOutput.error ? (
                <p role="alert" className="test-error">
                  {visibleOutput.error}
                </p>
              ) : visibleOutput.examples ? (
                <>
                  <strong>Example cases — code has not been executed</strong>
                  <p>
                    Python, C++, and Java can be edited and submitted. Execution needs an isolated
                    compiler service.
                  </p>
                  {question.tests.map((test) => (
                    <div className="test-case-item" key={test.input}>
                      <code>{test.input}</code>
                      <span>Expected: {test.expected}</span>
                    </div>
                  ))}
                </>
              ) : (
                <>
                  <strong>
                    {visibleOutput.results.filter((result) => result.passed).length} /{' '}
                    {visibleOutput.results.length} Passed
                  </strong>
                  {visibleOutput.results.map((result, n) => (
                    <div key={n} className={`test-case-item ${result.passed ? 'pass' : 'fail'}`}>
                      <span>
                        Test {n + 1}: {result.input}
                      </span>
                      <span>
                        Expected: {result.expected} · Actual: {result.actual} [
                        {result.passed ? 'PASSED' : 'FAILED'}]
                      </span>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
          <div className="editor-footer">
            <button className="btn btn-secondary" disabled={busy || !hasTests} onClick={run}>
              <Icon name={busy ? 'circle-notch' : 'play'} className={busy ? 'fa-spin' : ''} />{' '}
              {!hasTests
                ? 'No Automated Tests'
                : busy
                  ? 'Running…'
                  : language === 'javascript'
                    ? 'Run Test Cases'
                    : 'View Example Cases'}
            </button>
            <button
              className="btn btn-success"
              disabled={!active || submitting || !code.trim()}
              onClick={submit}
            >
              <Icon name="cloud-arrow-up" /> {submitting ? 'Saving…' : 'Submit Solution'}
            </button>
          </div>
          {!hasTests && (
            <p className="editor-hint">
              This question has no automated tests. Your submitted solution will be available for
              review.
            </p>
          )}
          {!active && (
            <p className="editor-hint">
              You can practice in the editor. Begin a monitored session to submit.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
