import React from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';

function Layout({ children }) {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const username = token ? jwtDecode(token).username : null;

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/');
  };

  return (
    <div className="layout">
      {token && (
        <header className="app-header">
          <h1>🚀 Мессенджер</h1>
          <div className="user-info">
            <span className="username">{username}</span>
            <span className="online-status">● В сети</span>
            <a href="/profile" style={{ color: '#667eea', margin: '0 1rem' }}>Профиль</a>
            <button onClick={handleLogout} className="logout-btn">Выйти</button>
          </div>
        </header>
      )}
      <main className="main-content">{children}</main>
    </div>
  );
}

export default Layout;