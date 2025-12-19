import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";

const API_URL = 'https://messageback-yub5.onrender.com';

function Profile() {
  const token = localStorage.getItem("token");
  const { username } = jwtDecode(token);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const handleUpdate = async (e) => {
    e.preventDefault();
    setMessage("");
    try {
      const res = await axios.put(
        `${API_URL}/profile`,
        {
          newUsername: newUsername.trim() || undefined,
          newPassword: newPassword || undefined,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.token) localStorage.setItem("token", res.data.token);
      setMessage("Профиль обновлён!");
      setNewUsername("");
      setNewPassword("");
    } catch (err) {
      setMessage(err.response?.data?.msg || "Ошибка");
    }
  };

  return (
    <div className="auth-container" style={{ maxWidth: "500px" }}>
      <h2>Профиль</h2>
      <p>
        <strong>Текущий логин:</strong> {username}
      </p>
      <form onSubmit={handleUpdate}>
        <input
          type="text"
          value={newUsername}
          onChange={(e) => setNewUsername(e.target.value)}
          placeholder="Новый логин"
        />
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Новый пароль"
        />
        <button type="submit">Сохранить</button>
      </form>
      {message && (
        <p style={{ color: message.includes("обновлён") ? "green" : "red" }}>
          {message}
        </p>
      )}
      <button
        onClick={() => navigate("/chat")}
        style={{ marginTop: "1rem", background: "#666" }}
      >
        Назад в чат
      </button>
    </div>
  );
}

export default Profile;
