import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const API_URL = 'https://messageback-yub5.onrender.com';

function Register() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (localStorage.getItem('token')) navigate('/chat');
  }, [navigate]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      await axios.post(`${API_URL}/register`, { username: username.trim(), password });
      const loginRes = await axios.post(`${API_URL}/login`, { username: username.trim(), password });
      localStorage.setItem('token', loginRes.data.token);
      setSuccess('Успешно! Переходим в чат...');
      setTimeout(() => navigate('/chat'), 1000);
    } catch (err) {
      setError(err.response?.data?.msg || 'Ошибка регистрации');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <h2>Регистрация</h2>
      {success && <p style={{ color: 'green' }}>{success}</p>}
      <form onSubmit={handleRegister}>
        <input type="text" value={username} onChange={e => setUsername(e.target.value)} placeholder="Логин" required disabled={loading} />
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Пароль" required disabled={loading} />
        <button type="submit" disabled={loading}>{loading ? 'Создаём...' : 'Зарегистрироваться'}</button>
      </form>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <p>Есть аккаунт? <a href="/login">Войти</a></p>
    </div>
  );
}

export default Register;