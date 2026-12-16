import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { Icon } from './Icon.jsx';

const emptyQuestion = () => ({
  title: '',
  description: '',
  constraints: '',
  functionName: '',
  casesText: '',
  starters: { javascript: '', python: '', cpp: '', java: '' },
});

export function QuestionAssignmentForm({ notify }) {
  const [bank, setBank] = useState([]),
    [sent, setSent] = useState([]);
  const [email, setEmail] = useState(''),
    [title, setTitle] = useState('Coding Assessment');
  const [selectedIds, setSelectedIds] = useState([]),
    [custom, setCustom] = useState([]);
  const [draft, setDraft] = useState(emptyQuestion),
    [starterLanguage, setStarterLanguage] = useState('javascript');
  const [error, setError] = useState(''),
    [sending, setSending] = useState(false);
  const [lastSent, setLastSent] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.all([api.questions(), api.assignments()])
      .then(([questions, assignments]) => {
        if (active) {
          setBank(questions);
          setSent(assignments);
        }
      })
      .catch((error) => {
        if (active) setError(error.message);
      });
    return () => {
      active = false;
    };
  }, []);
  const addCustom = () => {
    if (!draft.title.trim() || !draft.description.trim()) {
      setError('Give the custom question a title and problem statement.');
      return;
    }
    let cases = [];
    try {
      cases = draft.casesText.trim() ? JSON.parse(draft.casesText) : [];
      if (
        !Array.isArray(cases) ||
        cases.length > 20 ||
        cases.some((test) => !Array.isArray(test.arguments) || !Object.hasOwn(test, 'expected'))
      )
        throw new Error('Invalid cases');
      if (cases.length && !/^[$A-Z_a-z][$\w]*$/.test(draft.functionName.trim()))
        throw new Error('Function name required');
    } catch {
      setError(
        'For tests, provide a function name and a JSON array of {"arguments": [...], "expected": ...} cases (maximum 20).',
      );
      return;
    }
    setCustom((items) => [
      ...items,
      {
        id: crypto.randomUUID(),
        title: draft.title.trim(),
        description: draft.description.trim(),
        constraints: draft.constraints,
        ...(draft.functionName.trim() ? { functionName: draft.functionName.trim() } : {}),
        cases,
        starters: Object.fromEntries(
          Object.entries(draft.starters).filter(([, code]) => code.trim()),
        ),
      },
    ]);
    setDraft(emptyQuestion());
    setError('');
  };
  const send = async (event) => {
    event.preventDefault();
    if (!selectedIds.length && !custom.length) {
      setError('Select a bank question or add a custom question first.');
      return;
    }
    if (draft.title.trim() || draft.description.trim()) {
      setError('Add or clear your custom question draft before sending.');
      return;
    }
    setSending(true);
    setError('');
    try {
      const assignment = await api.sendQuestions({
        recipientEmail: email.trim(),
        title: title.trim(),
        bankQuestionIds: selectedIds,
        customQuestions: custom,
      });
      setSent((items) => [{ ...assignment, questionCount: assignment.questions.length }, ...items]);
      setLastSent(assignment);
      notify(`Questions sent to ${assignment.recipientEmail}.`, 'success');
    } catch (error) {
      setError(error.message);
    } finally {
      setSending(false);
    }
  };
  return (
    <section
      className="glass-panel question-assignment"
      aria-labelledby="question-assignment-heading"
    >
      <div className="card-header">
        <h2 id="question-assignment-heading">
          <Icon name="paper-plane" /> Send Questions
        </h2>
      </div>
      <form className="assignment-form" onSubmit={send}>
        <div className="assignment-fields">
          <div className="input-group">
            <label htmlFor="assignment-email">Candidate email</label>
            <input
              id="assignment-email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="candidate@example.com"
            />
          </div>
          <div className="input-group">
            <label htmlFor="assignment-title">Assessment title</label>
            <input
              id="assignment-title"
              required
              maxLength={200}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
        </div>
        <p className="assignment-help">
          The candidate must join with this email. Questions appear in their assessment view,
          including when you send an updated set.
        </p>
        <fieldset className="question-bank">
          <legend>Choose from the question bank</legend>
          {bank.map((question) => (
            <label key={question.id}>
              <input
                type="checkbox"
                checked={selectedIds.includes(question.id)}
                onChange={(event) =>
                  setSelectedIds((ids) =>
                    event.target.checked
                      ? [...ids, question.id]
                      : ids.filter((id) => id !== question.id),
                  )
                }
              />{' '}
              {question.title}
            </label>
          ))}
        </fieldset>
        <details className="custom-question-editor">
          <summary>Write a custom question</summary>
          <div className="input-group">
            <label htmlFor="custom-title">Question title</label>
            <input
              id="custom-title"
              maxLength={200}
              value={draft.title}
              onChange={(event) => setDraft((value) => ({ ...value, title: event.target.value }))}
            />
          </div>
          <div className="input-group">
            <label htmlFor="custom-description">Problem statement</label>
            <textarea
              id="custom-description"
              rows={4}
              maxLength={20000}
              value={draft.description}
              onChange={(event) =>
                setDraft((value) => ({ ...value, description: event.target.value }))
              }
            />
          </div>
          <div className="input-group">
            <label htmlFor="custom-constraints">Constraints (optional)</label>
            <textarea
              id="custom-constraints"
              rows={2}
              maxLength={5000}
              value={draft.constraints}
              onChange={(event) =>
                setDraft((value) => ({ ...value, constraints: event.target.value }))
              }
            />
          </div>
          <div className="assignment-fields">
            <div className="input-group">
              <label htmlFor="custom-function">JavaScript function name (optional)</label>
              <input
                id="custom-function"
                value={draft.functionName}
                onChange={(event) =>
                  setDraft((value) => ({ ...value, functionName: event.target.value }))
                }
                placeholder="sumNumbers"
              />
            </div>
            <div className="input-group">
              <label htmlFor="starter-language">Starter code language</label>
              <select
                id="starter-language"
                value={starterLanguage}
                onChange={(event) => setStarterLanguage(event.target.value)}
              >
                {[
                  ['javascript', 'JavaScript'],
                  ['python', 'Python'],
                  ['cpp', 'C++'],
                  ['java', 'Java'],
                ].map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="input-group">
            <label htmlFor="custom-starter">Starter code (optional)</label>
            <textarea
              id="custom-starter"
              rows={4}
              maxLength={100000}
              spellCheck={false}
              value={draft.starters[starterLanguage]}
              onChange={(event) =>
                setDraft((value) => ({
                  ...value,
                  starters: { ...value.starters, [starterLanguage]: event.target.value },
                }))
              }
            />
          </div>
          <div className="input-group">
            <label htmlFor="custom-cases">JavaScript test cases (optional JSON)</label>
            <textarea
              id="custom-cases"
              rows={3}
              spellCheck={false}
              value={draft.casesText}
              onChange={(event) =>
                setDraft((value) => ({ ...value, casesText: event.target.value }))
              }
              placeholder={'[{"arguments": [2, 3], "expected": 5}]'}
            />
            <span className="assignment-help">
              Leave empty for questions without automated tests. They can still be edited and
              submitted.
            </span>
          </div>
          <div className="custom-question-actions">
            <button type="button" className="btn btn-secondary" onClick={addCustom}>
              Add Custom Question
            </button>
            <button
              type="button"
              className="btn btn-link"
              onClick={() => setDraft(emptyQuestion())}
            >
              Clear Draft
            </button>
          </div>
        </details>
        {!!custom.length && (
          <ul className="custom-question-list">
            {custom.map((question, index) => (
              <li key={index}>
                <span>{question.title}</span>
                <button
                  type="button"
                  className="btn btn-link"
                  aria-label={`Remove ${question.title}`}
                  onClick={() => setCustom((items) => items.filter((_, n) => n !== index))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        {error && (
          <p className="test-error" role="alert">
            {error}
          </p>
        )}
        <div className="assignment-send">
          <span>{selectedIds.length + custom.length} question(s) selected</span>
          <button type="submit" className="btn btn-primary" disabled={sending}>
            <Icon name="paper-plane" /> {sending ? 'Sending…' : 'Send to Candidate'}
          </button>
        </div>
        {lastSent && (
          <p className="assignment-success" role="status">
            Sent {lastSent.questions.length} question(s) to {lastSent.recipientEmail}.
          </p>
        )}
      </form>
      {!!sent.length && (
        <details className="sent-assignments">
          <summary>Recently sent question sets</summary>
          <ul>
            {sent.slice(0, 10).map((item) => (
              <li key={item.id}>
                <strong>{item.title}</strong>
                <span>
                  {item.recipientEmail} · {item.questionCount} question(s) ·{' '}
                  {new Date(item.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
