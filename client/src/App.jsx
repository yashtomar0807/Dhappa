import { useState } from 'react';
import { useNotifications } from './hooks/useNotifications.js';
import { RoleSelection } from './components/RoleSelection.jsx';
import { CandidateWorkspace } from './components/CandidateWorkspace.jsx';
import { AdminReports } from './components/AdminReports.jsx';
import { Icon } from './components/Icon.jsx';

export default function App() {
  const [identity, setIdentity] = useState(null);
  const { notifications, notify } = useNotifications();
  const choose = (role, candidate) => {
    setIdentity({ role, candidate });
    window.scrollTo(0, 0);
  };
  const exit = () => {
    setIdentity(null);
    window.scrollTo(0, 0);
  };
  return (
    <>
      {identity ? (
        identity.role === 'admin' ? (
          <AdminReports notify={notify} onExit={exit} />
        ) : (
          <CandidateWorkspace candidate={identity.candidate} notify={notify} onExit={exit} />
        )
      ) : (
        <RoleSelection onChoose={choose} />
      )}
      <div id="toast-container" aria-live="polite">
        {notifications.map((item) => (
          <div key={item.id} className={`toast ${item.type}`}>
            <Icon
              name={
                item.type === 'error'
                  ? 'circle-xmark'
                  : item.type === 'warning'
                    ? 'triangle-exclamation'
                    : 'circle-info'
              }
            />
            <span>{item.message}</span>
          </div>
        ))}
      </div>
    </>
  );
}
