import React, { useState, useEffect } from 'react';
import { authAPI } from './services/api';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      authAPI.me()
        .then(({ data }) => setUser(data.user))
        .catch(() => localStorage.removeItem('token'))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: '#FCE4EC' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🛡️</div>
          <div style={{ color: '#C2185B', fontWeight: 700, fontSize: 20 }}>Loading ShieldHer...</div>
        </div>
      </div>
    );
  }

  return user
    ? <DashboardPage user={user} onLogout={() => { localStorage.removeItem('token'); setUser(null); }} />
    : <LoginPage onLogin={(u) => setUser(u)} />;
}
