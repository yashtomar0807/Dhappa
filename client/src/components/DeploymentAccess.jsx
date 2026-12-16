import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { accessHeaders, rememberAccessCode } from '../services/http.js';
import { Icon } from './Icon.jsx';

// Hosted demos can share one access code. Local development stays unchanged.
export function DeploymentAccess({ children }) {
  const [state, setState] = useState('loading');
  const [code, setCode] = useState(''),
    [error, setError] = useState('');
  const check = async () => {
    setState('loading');
    setError('');
    try {
      const { required } = await api.accessInfo();
      if (!required) {
        setState('ready');
        return;
      }
      const saved = accessHeaders()['X-Access-Code'];
      if (saved) {
        try {
          await api.verifyAccess(saved);
          setState('ready');
          return;
        } catch {
          /* Ask for the current code. */
        }
      }
      setState('locked');
    } catch (error) {
      setError(error.message);
      setState('error');
    }
  };
  useEffect(() => {
    check();
  }, []);
  const unlock = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await api.verifyAccess(code);
      rememberAccessCode(code);
      setState('ready');
    } catch (error) {
      setError(error.message);
    }
  };
  if (state === 'ready') return children;
  return (
    <main className="role-select-screen">
      <section className="role-card deployment-access">
        <div className="role-card-icon admin-icon">
          <Icon name="shield-halved" />
        </div>
        <h1>AegisProctor AI</h1>
        {state === 'loading' ? (
          <p role="status">Connecting to the assessment service…</p>
        ) : state === 'error' ? (
          <>
            <p role="alert">The assessment service is unavailable: {error}</p>
            <button className="btn btn-primary" onClick={check}>
              Retry Connection
            </button>
          </>
        ) : (
          <>
            <p>Enter the access code provided by the person hosting this assessment.</p>
            <form onSubmit={unlock} className="candidate-join-form">
              <div className="input-group">
                <label htmlFor="deployment-code">Access code</label>
                <input
                  id="deployment-code"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                />
              </div>
              {error && (
                <p role="alert" className="test-error">
                  {error}
                </p>
              )}
              <button className="btn btn-primary">Open Assessment App</button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
