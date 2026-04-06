import React, { useState } from 'react';
import { authAPI } from '../services/api';

const PINK = '#C2185B';

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await authAPI.login(email, password);
      localStorage.setItem('token', data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.logoWrap}>
          <div style={styles.logo}>🛡️</div>
          <h1 style={styles.appName}>ShieldHer</h1>
          <p style={styles.sub}>Guardian Dashboard</p>
        </div>

        <form onSubmit={handleLogin}>
          <div style={styles.field}>
            <label style={styles.label}>Email</label>
            <input style={styles.input} type="email" value={email}
              onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" required />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Password</label>
            <input style={styles.input} type="password" value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="••••••" required />
          </div>
          {error && <div style={styles.error}>{error}</div>}
          <button type="submit" style={styles.btn} disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={styles.strip}>
          Emergency? Call <strong style={{ color: PINK }}> 1091</strong>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#FCE4EC' },
  card: { background: '#fff', borderRadius: 20, padding: '40px 36px', width: 380, boxShadow: '0 8px 40px rgba(194,24,91,0.15)' },
  logoWrap: { textAlign: 'center', marginBottom: 32 },
  logo: { fontSize: 56, marginBottom: 8 },
  appName: { fontSize: 28, fontWeight: 900, color: PINK, margin: 0 },
  sub: { color: '#999', fontSize: 14, marginTop: 4 },
  field: { marginBottom: 16 },
  label: { display: 'block', fontSize: 13, fontWeight: 600, color: '#555', marginBottom: 6 },
  input: { width: '100%', border: '1.5px solid #eee', borderRadius: 10, padding: '12px 14px', fontSize: 15, color: '#333', outline: 'none', background: '#FAFAFA' },
  error: { color: '#E53935', fontSize: 13, marginBottom: 12, background: '#FFEBEE', borderRadius: 8, padding: '8px 12px' },
  btn: { width: '100%', background: PINK, color: '#fff', border: 'none', borderRadius: 12, padding: '14px', fontSize: 16, fontWeight: 700, cursor: 'pointer', marginTop: 8 },
  strip: { textAlign: 'center', marginTop: 24, fontSize: 13, color: '#999' },
};
