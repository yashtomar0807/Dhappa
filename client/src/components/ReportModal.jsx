import { integrityRating } from '../../../shared/proctoring.js';
import { downloadFile, formatDuration, formatTime } from '../utils/format.js';
import { Modal } from './Modal.jsx';
import { Icon } from './Icon.jsx';

export function ReportModal({ session, onClose }) {
  const rating = integrityRating(session.suspicion);
  const report = {
    id: session.id,
    candidate: session.candidate,
    status: session.status,
    startedAt: session.startedAt,
    elapsedSeconds: session.elapsedSeconds,
    suspicion: session.suspicion,
    peakSuspicion: session.peakSuspicion,
    rules: session.rules,
    metrics: session.metrics,
    incidents: session.incidents,
    submissions: session.submissions || [],
    questions: session.questions || [],
    assignmentIds: session.assignmentIds || [],
    integrity: rating,
    generatedAt: new Date().toISOString(),
  };
  return (
    <Modal
      title="Session audit report"
      className="report-modal-content"
      onClose={onClose}
      id="report-modal"
    >
      <div className="report-header flex-between">
        <div>
          <span className="report-title-badge">AegisProctor AI</span>
          <h2>Session Integrity Report</h2>
        </div>
        <button className="btn btn-icon" aria-label="Close report" onClick={onClose}>
          <Icon name="xmark" />
        </button>
      </div>
      <div className="report-grid">
        <div className="report-box">
          <h4>Session Overview</h4>
          {[
            ['Candidate', session.candidate.name],
            ['Email', session.candidate.email],
            ['Session', session.id || 'Local preview'],
            ['Duration', formatDuration(session.elapsedSeconds)],
            ['Status', session.status],
            ['Recorded incidents', session.incidents.length],
            ['Peak suspicion', `${session.peakSuspicion}%`],
            ['Submissions', report.submissions.length],
          ].map(([label, value]) => (
            <div className="report-metric-row" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <div className={`report-score-banner ${rating.level}`}>
          <p>Current Integrity Rating</p>
          <div className="report-score-number">{rating.score}%</div>
          <strong>{rating.verdict}</strong>
          <p className="editor-hint">
            Automated signals require human review. A low suspicion score does not prove exam
            integrity.
          </p>
        </div>
      </div>
      <div className="report-box">
        <h4>Assessment Questions</h4>
        {report.questions.length ? (
          <ul>
            {report.questions.map((question) => (
              <li key={question.id}>{question.title}</li>
            ))}
          </ul>
        ) : (
          <p>No question snapshot was recorded for this older session.</p>
        )}
      </div>
      <div className="report-box">
        <h4>Security Audit Incident Summary</h4>
        {session.incidents.length ? (
          session.incidents.map((item) => (
            <div className="report-incident" key={item.id}>
              <div>
                <strong>{item.title}</strong>
                <p>{item.description}</p>
              </div>
              <span>{formatTime(item.time)}</span>
            </div>
          ))
        ) : (
          <p>No integrity incidents were recorded.</p>
        )}
      </div>
      <div className="modal-actions report-actions">
        <button
          className="btn btn-secondary"
          onClick={() =>
            downloadFile(
              `aegis-report-${session.id || 'preview'}.json`,
              JSON.stringify(report, null, 2),
            )
          }
        >
          <Icon name="download" /> Download JSON
        </button>
        <button className="btn btn-primary" onClick={() => window.print()}>
          <Icon name="print" /> Print / Save Report
        </button>
      </div>
    </Modal>
  );
}
