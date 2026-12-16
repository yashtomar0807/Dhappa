import { CHECKS } from '../services/preflight.js';
import { MAX_TAB_SWITCHES } from '../../../shared/proctoring.js';
import { Modal } from './Modal.jsx';
import { Icon } from './Icon.jsx';

export function SessionModals({ monitor, cameraId }) {
  const { preflight, calibration, lockdown } = monitor;
  return (
    <>
      {preflight && (
        <Modal
          title="Pre-session environment check"
          className="preflight-modal-content"
          onClose={monitor.cancelPreflight}
        >
          <div className="modal-icon">
            <Icon name="shield-halved" />
          </div>
          <h2>Pre-Session Environment Check</h2>
          <p>Verify your camera, microphone, and screen sharing before beginning the assessment.</p>
          <div className="preflight-checklist">
            {CHECKS.map(([id, title, description]) => {
              const check = preflight.checks[id];
              return (
                <div key={id} className={`preflight-item ${check?.status || ''}`}>
                  <div className="preflight-item-icon">
                    <Icon
                      name={
                        id === 'camera'
                          ? 'video'
                          : id === 'mic'
                            ? 'microphone'
                            : id === 'screenshare'
                              ? 'desktop'
                              : 'shield-halved'
                      }
                    />
                  </div>
                  <div className="preflight-item-info">
                    <span className="preflight-item-title">{title}</span>
                    <span className="preflight-item-desc">{check?.description || description}</span>
                  </div>
                  <div className="preflight-item-status">
                    <Icon
                      name={
                        check?.status === 'pass'
                          ? 'circle-check'
                          : check?.status === 'fail'
                            ? 'circle-xmark'
                            : check?.status === 'warn'
                              ? 'triangle-exclamation'
                              : preflight.running
                                ? 'circle-notch'
                                : 'minus'
                      }
                      className={!check && preflight.running ? 'fa-spin' : ''}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div
            className={`preflight-status-bar ${preflight.running ? '' : preflight.passed ? 'success' : 'error'}`}
            role="status"
          >
            {preflight.running
              ? 'Running environment checks…'
              : preflight.passed
                ? 'Checks complete. Proceed to fullscreen and gaze calibration.'
                : 'Resolve the failed checks and retry.'}
          </div>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={monitor.cancelPreflight}>
              Cancel
            </button>
            {!preflight.running && !preflight.passed && (
              <button className="btn btn-secondary" onClick={() => monitor.prepare(cameraId)}>
                Retry Checks
              </button>
            )}
            <button
              className="btn btn-primary"
              disabled={!preflight.passed || preflight.running}
              onClick={monitor.proceed}
            >
              Proceed & Calibrate
            </button>
          </div>
        </Modal>
      )}
      {calibration && (
        <Modal title="Calibrating gaze tracking">
          <div className="modal-icon">
            <Icon name="crosshairs" />
          </div>
          <h2>Biometric Calibration</h2>
          <p>{calibration.message}</p>
          <div
            className="calibration-progress-bar"
            role="progressbar"
            aria-label="Calibration"
            aria-valuenow={calibration.progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div id="calibration-progress" style={{ width: `${calibration.progress}%` }} />
          </div>
          <button className="btn btn-secondary" onClick={() => monitor.stop()}>
            Cancel Session
          </button>
        </Modal>
      )}
      {lockdown && (
        <Modal title="Tab switch warning">
          <div className="modal-icon">
            <Icon name="triangle-exclamation" />
          </div>
          <h2>Return to Your Assessment</h2>
          <p>
            Switching tabs or windows is recorded as an integrity incident. The session is suspended
            after {MAX_TAB_SWITCHES} departures.
          </p>
          <div className="lockdown-strikes">
            {Array.from({ length: MAX_TAB_SWITCHES }, (_, index) => (
              <span
                key={index}
                className={`strike-dot ${index < monitor.snapshot.metrics.tabSwitches ? 'active' : ''}`}
              />
            ))}
            <strong>
              {monitor.snapshot.metrics.tabSwitches} of {MAX_TAB_SWITCHES}
            </strong>
          </div>
          <button className="btn btn-primary" onClick={monitor.acknowledge}>
            Acknowledge & Return
          </button>
        </Modal>
      )}
    </>
  );
}
