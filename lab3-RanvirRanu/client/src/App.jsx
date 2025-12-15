import React, { useState, useEffect } from 'react';
import { api } from './api';
import StartPage from './components/StartPage';
import Login from './components/Login';
import TAConsole from './components/TAConsole';
import StudentConsole from './components/StudentConsole';
import ChangePasswordModal from './components/ChangePasswordModal';

export default function App() {
  const [auth, setAuth] = useState(() => {
    try {
      const token = localStorage.getItem('token');
      const user = JSON.parse(localStorage.getItem('user') || 'null');
      const mustChangePassword = localStorage.getItem('mustChangePassword') === 'true';
      if (!token || !user) return null;
      return { token, user, mustChangePassword };
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!auth) return;
    localStorage.setItem('token', auth.token);
    localStorage.setItem('user', JSON.stringify(auth.user));
    localStorage.setItem('mustChangePassword', auth.mustChangePassword ? 'true' : 'false');
  }, [auth]);

  function handleLogin(data) {
    const { token, role, username, mustChangePassword, firstName, lastName } = data;
    setAuth({
      token,
      mustChangePassword,
      user: { username, role, firstName, lastName }
    });
  }

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('mustChangePassword');
    setAuth(null);
  }

  if (!auth) {
    return (
      <div className="layout">
        <StartPage />
        <Login onLogin={handleLogin} />
      </div>
    );
  }

  const { user, mustChangePassword } = auth;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <strong>Sign-Up Sheets App</strong> — Logged in as {user.username} ({user.role})
        </div>
        <button onClick={handleLogout}>Logout</button>
      </header>

      {mustChangePassword && (
        <ChangePasswordModal
          onChanged={() => {
            alert('Password changed. Please log in again.');
            handleLogout();
          }}
        />
      )}

      {!mustChangePassword && (
        <main className="main">
          {user.role === 'ta' || user.role === 'admin' ? (
            <TAConsole />
          ) : (
            <StudentConsole />
          )}
        </main>
      )}
    </div>
  );
}
