import { formatDuration } from '../utils/format.js';
import { Icon } from './Icon.jsx';

const labels = {
  idle: 'System Idle',
  calibrating: 'Calibrating',
  monitoring: 'Monitoring',
  suspended: 'Suspended',
  completed: 'Completed',
  interrupted: 'Interrupted',
};
export function Header({ candidate, snapshot, sessionId, onStart, onStop, onExit, notify }) {
  const active = ['monitoring', 'calibrating'].includes(snapshot.status);
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (error) {
      notify(error.message, 'error');
    }
  };
  return (
    <header className="app-header">
      <div className="logo-area">
        <div className="logo-icon">
          <Icon name="shield-halved" />
        </div>
        <div className="logo-text">
          <h1>AEGISPROCTOR AI</h1>
          <span>SECURE ASSESSMENT SESSION</span>
        </div>
      </div>
      <div className="session-info-badge">
        <div className="session-info-item">
          <Icon name="user-check" />
          <span>{candidate.name}</span>
        </div>
        <div className="session-divider" />
        <span className="font-mono" title={sessionId}>
          {sessionId ? `#${sessionId.slice(0, 8).toUpperCase()}` : 'NOT STARTED'}
        </span>
        <div className="session-divider" />
        <span className="font-mono">{formatDuration(snapshot.elapsedSeconds)}</span>
      </div>
      <div className="header-controls">
        <div
          className={`status-badge status-${snapshot.status === 'suspended' ? 'flagged' : snapshot.status}`}
        >
          <span className="status-dot" />
          <span className="status-label">{labels[snapshot.status]}</span>
        </div>
        <button className="btn btn-secondary" onClick={fullscreen} aria-label="Toggle fullscreen">
          <Icon name="expand" />
        </button>
        <button
          className={`btn ${active ? 'btn-secondary' : 'btn-primary'}`}
          onClick={active ? onStop : onStart}
        >
          <Icon name={active ? 'stop' : 'play'} />
          {active ? 'End Session' : 'Begin Assessment'}
        </button>
        <button className="btn btn-link" onClick={onExit}>
          Leave
        </button>
      </div>
    </header>
  );
}
