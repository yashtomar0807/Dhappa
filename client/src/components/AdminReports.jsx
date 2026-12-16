import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { formatDuration } from '../utils/format.js';
import { ReportModal } from './ReportModal.jsx';
import { Icon } from './Icon.jsx';
import { QuestionAssignmentForm } from './QuestionAssignmentForm.jsx';

export function AdminReports({ notify, onExit }) {
  const [reports, setReports] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState(null);
  const [error, setError] = useState('');
  const refresh = async () => {
    setLoading(true);
    try {
      setReports(await api.reports());
      setError('');
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    const controller = new AbortController();
    api
      .reports(controller.signal)
      .then(setReports)
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);
  const openReport = async (id) => {
    setOpeningId(id);
    try {
      setSelected(await api.report(id));
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setOpeningId(null);
    }
  };
  return (
    <>
      <header className="app-header">
        <div className="logo-area">
          <div className="logo-icon">
            <Icon name="shield-halved" />
          </div>
          <div className="logo-text">
            <h1>AEGISPROCTOR AI</h1>
            <span>ADMIN ASSESSMENTS & REPORTS</span>
          </div>
        </div>
        <div className="header-controls">
          <button className="btn btn-secondary" disabled={loading} onClick={refresh}>
            <Icon name="arrow-rotate-right" /> Refresh Reports
          </button>
          <button className="btn btn-link" onClick={onExit}>
            Leave
          </button>
        </div>
      </header>
      <main className="admin-reports">
        <QuestionAssignmentForm notify={notify} />
        <div className="reports-intro">
          <h2>Candidate Audit Reports</h2>
          <p>
            Reports are available after an assessment ends or is suspended. Refresh to retrieve
            newly saved reports.
          </p>
        </div>
        {error && (
          <div className="server-alert" role="alert">
            Could not load reports: {error}
          </div>
        )}
        <section className="glass-panel report-list" aria-label="Saved audit reports">
          {loading && !reports.length ? (
            <p className="load-state" role="status">
              Loading audit reports…
            </p>
          ) : reports.length ? (
            <div className="report-table-scroll">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th>Finished</th>
                    <th>Duration</th>
                    <th>Incidents</th>
                    <th>Status</th>
                    <th>Report</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((report) => (
                    <tr key={report.id}>
                      <td>
                        <strong>{report.candidate.name}</strong>
                        <span>{report.candidate.email}</span>
                      </td>
                      <td>{new Date(report.reportPublishedAt).toLocaleString()}</td>
                      <td className="font-mono">{formatDuration(report.elapsedSeconds)}</td>
                      <td>{report.incidentCount}</td>
                      <td>{report.status}</td>
                      <td>
                        <button
                          className="btn btn-outline-primary"
                          aria-label={`View audit report for ${report.candidate.name}`}
                          disabled={openingId === report.id}
                          onClick={() => openReport(report.id)}
                        >
                          <Icon name="file-invoice" />{' '}
                          {openingId === report.id ? 'Loading…' : 'View Audit Report'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="report-empty">
              <Icon name="file-invoice" />
              <h3>No audit reports yet</h3>
              <p>
                Finished candidate assessments will appear here. Active assessments remain on the
                candidate’s device.
              </p>
            </div>
          )}
        </section>
      </main>
      {selected && <ReportModal session={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
