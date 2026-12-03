import { useEffect, useState } from 'react';
import { api, type SessionState } from './api';
import { AdminApp } from './AdminApp';
import { MemberApp } from './MemberApp';
import { Onboarding } from './Onboarding';

export function App() {
  const [session, setSession] = useState<SessionState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    api.session()
      .then(setSession)
      .catch(() => setLoadError('The app could not reach the Ten15 service. Check that the Worker is running.'));
  }, []);

  if (loadError) {
    return <main className="center-shell"><p className="error-card">{loadError}</p></main>;
  }

  if (!session) {
    return <main className="center-shell"><div className="loading-mark" aria-label="Loading Ten15" /></main>;
  }

  if (session.authenticated && session.subjectType === 'admin') {
    return <AdminApp onLogout={() => setSession({ authenticated: false })} />;
  }

  if (session.authenticated && session.subjectType === 'member') {
    return <MemberApp onLogout={() => setSession({ authenticated: false })} />;
  }

  return <Onboarding onAuthenticated={() => void api.session().then(setSession)} />;
}
