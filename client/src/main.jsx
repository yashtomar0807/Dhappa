import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fortawesome/fontawesome-free/css/all.min.css';
import './styles/base.css';
import './styles/app.css';
import App from './App.jsx';
import { DeploymentAccess } from './components/DeploymentAccess.jsx';

class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error)
      return (
        <main className="load-state" role="alert">
          <h1>Something went wrong</h1>
          <p>{this.state.error.message}</p>
          <button className="btn btn-primary" onClick={() => location.reload()}>
            Reload Application
          </button>
        </main>
      );
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <DeploymentAccess>
        <App />
      </DeploymentAccess>
    </ErrorBoundary>
  </React.StrictMode>,
);
