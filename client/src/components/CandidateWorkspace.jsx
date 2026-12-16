import { useState } from 'react';
import { useProctoring } from '../hooks/useProctoring.js';
import { Assessment } from './Assessment.jsx';
import { Header } from './Header.jsx';
import { CameraPanel } from './CameraPanel.jsx';
import { SessionModals } from './SessionModals.jsx';

// Candidate-only component: admin reports never mount the media lifecycle hook.
export function CandidateWorkspace({ candidate, notify, onExit }) {
  const monitor = useProctoring(candidate, notify);
  const [cameraId, setCameraId] = useState('');
  const leave = async () => {
    if (['monitoring', 'calibrating'].includes(monitor.snapshot.status)) {
      if ((await monitor.stop()) === false) return;
    }
    onExit();
  };
  return (
    <>
      <Header
        candidate={candidate}
        snapshot={monitor.snapshot}
        sessionId={monitor.session?.id}
        onStart={() => monitor.prepare(cameraId)}
        onStop={() => monitor.stop()}
        onExit={leave}
        notify={notify}
      />
      <main className="candidate-main-grid">
        <div className="candidate-code-panel">
          <Assessment candidate={candidate} monitor={monitor} notify={notify} />
        </div>
        <aside className="candidate-side-panel">
          <CameraPanel
            monitor={monitor}
            snapshot={monitor.snapshot}
            cameraId={cameraId}
            onCameraChange={setCameraId}
            notify={notify}
          />
          <section className="glass-panel candidate-rules">
            <h3>Session Rules</h3>
            <ul>
              <li>Keep your face visible and look at the assessment.</li>
              <li>Stay in fullscreen and keep screen sharing active.</li>
              <li>Three tab or window departures suspend the session.</li>
              <li>Large pastes and sustained loud audio are flagged.</li>
            </ul>
            <p>
              Camera, microphone, and screen access stay on this device. AI analysis and incident
              tracking run locally. Only the audit report and submitted code are saved on the Node
              server.
            </p>
          </section>
          {monitor.reportState !== 'idle' && (
            <section className="glass-panel report-save-status" aria-live="polite">
              <h3>Audit Report</h3>
              <p>
                {monitor.reportState === 'saving'
                  ? 'Saving your assessment report…'
                  : monitor.reportState === 'saved'
                    ? 'Your audit report has been saved for the admin.'
                    : 'Your audit report could not be saved. Retry while this page is open.'}
              </p>
              {monitor.reportState === 'error' && (
                <button className="btn btn-primary" onClick={monitor.publishReport}>
                  Retry Report Save
                </button>
              )}
            </section>
          )}
        </aside>
      </main>
      <SessionModals monitor={monitor} cameraId={cameraId} />
    </>
  );
}
