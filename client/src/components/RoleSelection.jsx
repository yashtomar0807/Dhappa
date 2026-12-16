import { useState } from 'react';
import { Icon } from './Icon.jsx';

export function RoleSelection({ onChoose }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  return (
    <main className="role-select-screen">
      <div className="role-select-bg-orbs" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>
      <div className="role-select-content">
        <div className="role-header">
          <div className="role-logo-icon">
            <Icon name="shield-halved" />
          </div>
          <h1>AEGISPROCTOR AI</h1>
          <p>Next-Gen AI Exam Security & Code Integrity Suite</p>
        </div>
        <div className="role-cards">
          <section className="role-card">
            <div className="role-card-icon admin-icon">
              <Icon name="user-shield" />
            </div>
            <h2>Start as Admin</h2>
            <p>
              Send selected or custom questions to candidates, then review, download, or print their
              completed audit reports.
            </p>
            <ul className="role-features">
              {[
                'Question bank and custom questions',
                'Send questions to a candidate',
                'Completed assessment reports',
                'Printable session reports',
              ].map((text) => (
                <li key={text}>
                  <Icon name="check" /> {text}
                </li>
              ))}
            </ul>
            <button className="btn btn-primary role-btn" onClick={() => onChoose('admin')}>
              <Icon name="lock-open" /> Enter Admin Dashboard
            </button>
          </section>
          <section className="role-card">
            <div className="role-card-icon candidate-icon">
              <Icon name="user-graduate" />
            </div>
            <h2>Join as Candidate</h2>
            <p>
              Enter the assessment environment. Camera, microphone, and screen permissions are
              requested when you begin.
            </p>
            <form
              className="candidate-join-form"
              onSubmit={(event) => {
                event.preventDefault();
                onChoose('candidate', { name: name.trim(), email: email.trim() });
              }}
            >
              <div className="input-group">
                <label htmlFor="candidate-name">Full name</label>
                <input
                  id="candidate-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Enter your full name"
                  autoComplete="name"
                />
              </div>
              <div className="input-group">
                <label htmlFor="candidate-email">Email</label>
                <input
                  id="candidate-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  maxLength={254}
                  placeholder="your.email@example.com"
                  autoComplete="email"
                />
              </div>
              <button className="btn btn-accent role-btn">
                <Icon name="right-to-bracket" /> Join Assessment
              </button>
            </form>
          </section>
        </div>
        <p className="role-footer-text">
          <Icon name="shield-halved" /> AI detection runs locally in the candidate’s browser. Only
          audit data and submitted code are sent to the Node server.
        </p>
      </div>
    </main>
  );
}
