import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import axios from 'axios';
import { jwtDecode } from 'jwt-decode';
import { useParams, useNavigate } from 'react-router-dom';

const API_URL = 'https://messageback-yub5.onrender.com';

function Chat() {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [users, setUsers] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [selectedUser, setSelectedUser] = useState('global');
  const [isRecording, setIsRecording] = useState(false);
  const socketRef = useRef();
  const messagesEndRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const { username: paramUser } = useParams();
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  let currentUser = 'Гость';
  try {
    currentUser = jwtDecode(token).username;
  } catch (e) {}

  const room = selectedUser === 'global' ? 'global' : [currentUser, selectedUser].sort().join('_');

  const stringToColor = (str) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    return `hsl(${hash % 360}, 70%, 50%)`;
  };

  // Звук уведомления
  const playNotificationSound = () => {
    const audio = new Audio('https://www.soundjay.com/buttons/sounds/button-09.mp3');
    audio.play().catch(() => {});
  };

  // Браузерное уведомление
  const showBrowserNotification = (from) => {
    if (Notification.permission === 'granted' && document.hidden) {
      new Notification('Новое сообщение', {
        body: `От ${from}`,
        icon: '/vite.svg'
      });
    }
  };

  useEffect(() => {
    // Запрос разрешения на уведомления
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }

    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

    const loadData = async () => {
      try {
        const [usersRes, requestsRes] = await Promise.all([
          axios.get(`${API_URL}/users`),
          axios.get(`${API_URL}/requests`)
        ]);
        const filteredUsers = usersRes.data.filter(u => u.username !== currentUser);
        setUsers(filteredUsers);
        setRequests(requestsRes.data);
      } catch (err) {
        console.error(err);
      }
    };

    loadData();

    if (paramUser && paramUser !== currentUser) {
      setSelectedUser(paramUser);
    }
  }, [paramUser, currentUser]);

  useEffect(() => {
    axios.get(`${API_URL}/messages?room=${room}`)
      .then(res => setMessages(res.data))
      .catch(() => setMessages([]));

    socketRef.current = io(API_URL, { auth: { token } });

    socketRef.current.on('message', (msg) => {
      if (
        (room === 'global' && msg.to === 'global') ||
        (room !== 'global' && (
          (msg.from === currentUser && msg.to === selectedUser) ||
          (msg.from === selectedUser && msg.to === currentUser)
        ))
      ) {
        setMessages(prev => [...prev, msg]);
        if (msg.from !== currentUser && document.hidden) {
          playNotificationSound();
          showBrowserNotification(msg.from);
        }
      }
    });

    socketRef.current.on('new_request', (request) => {
      if (request.to === currentUser) {
        setRequests(prev => [...prev, request]);
      }
    });

    socketRef.current.on('request_accepted', () => {
      loadUsers();
    });

    socketRef.current.on('online_users', (usersList) => {
      setOnlineUsers(usersList);
    });

    socketRef.current.on('notification', ({ from, type }) => {
      if (from !== currentUser && document.hidden) {
        playNotificationSound();
        showBrowserNotification(from);
      }
    });

    return () => socketRef.current.disconnect();
  }, [room, selectedUser, currentUser]);

  const loadUsers = async () => {
    try {
      const res = await axios.get(`${API_URL}/users`);
      const filtered = res.data.filter(u => u.username !== currentUser);
      setUsers(filtered);
    } catch (err) {}
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (type = 'text', content = text) => {
    if (type === 'text' && !content.trim()) return;
    if ((type === 'image' || type === 'voice') && !content) return;

    axios.post(`${API_URL}/messages`, {
      text: type === 'text' ? content.trim() : undefined,
      data: type !== 'text' ? content : undefined,
      type,
      to: selectedUser === 'global' ? 'global' : selectedUser
    }).then(() => {
      if (type === 'text') setText('');
    }).catch(console.error);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      sendMessage('image', reader.result);
    };
    reader.readAsDataURL(file);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          sendMessage('voice', reader.result);
        };
        reader.readAsDataURL(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
    } catch (err) {
      alert('Нет доступа к микрофону');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const openChat = (user) => {
    setSelectedUser(user);
    navigate(user === 'global' ? '/chat' : `/chat/${user}`);
  };

  const sendRequest = async (to) => {
    try {
      await axios.post(`${API_URL}/requests`, { to });
      alert('Запрос отправлен');
    } catch (err) {
      alert('Ошибка отправки запроса');
    }
  };

  const handleRequest = async (id, status) => {
    try {
      await axios.put(`${API_URL}/requests/${id}`, { status });
      setRequests(prev => prev.filter(r => r._id !== id));
      if (status === 'accepted') {
        await loadUsers();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="chat-page">
      <div className="sidebar">
        <h3>Пользователи</h3>
        <button onClick={() => openChat('global')} className={selectedUser === 'global' ? 'active' : ''}>
          🌍 Глобальный чат
        </button>
        {users.map(u => {
          const isOnline = onlineUsers.includes(u.username);
          const isFriend = Array.isArray(u.friends) && u.friends.includes(currentUser);

          return (
            <button 
              key={u.username} 
              onClick={() => isFriend ? openChat(u.username) : sendRequest(u.username)}
              className={selectedUser === u.username ? 'active' : ''}
            >
              <span className="avatar" style={{ backgroundColor: stringToColor(u.username) }}>
                {u.username[0].toUpperCase()}
              </span>
              {u.username} 
              {isOnline ? <span className="online">●</span> : <span className="offline">●</span>}
              {!isFriend && ' (запрос)'}
            </button>
          );
        })}
        {requests.length > 0 && (
          <div className="requests-section">
            <h3>Запросы на ЛС</h3>
            {requests.map(r => (
              <div key={r._id} className="request-item">
                От {r.from}
                <button onClick={() => handleRequest(r._id, 'accepted')}>Одобрить</button>
                <button className="reject" onClick={() => handleRequest(r._id, 'rejected')}>Отклонить</button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="chat-container">
        <div className="chat-header">
          <h2>{selectedUser === 'global' ? 'Глобальный чат' : `ЛС с ${selectedUser}`}</h2>
        </div>
        <div className="messages-list">
          {messages.map((msg, i) => {
            const isOwn = msg.from === currentUser;
            return (
              <div key={i} className={`message-wrapper ${isOwn ? 'own' : 'other'}`}>
                {!isOwn && selectedUser !== 'global' && (
                  <div className="avatar" style={{ backgroundColor: stringToColor(msg.from) }}>
                    {msg.from[0].toUpperCase()}
                  </div>
                )}
                <div className="message-bubble">
                  {selectedUser === 'global' && <div className="message-author">{msg.from}</div>}
                  {msg.type === 'text' && <div className="message-text">{msg.text}</div>}
                  {msg.type === 'image' && <img src={msg.data} alt="Фото" style={{ maxWidth: '300px', borderRadius: '12px' }} />}
                  {msg.type === 'voice' && <audio controls src={msg.data} />}
                  <div className="message-time">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); sendMessage(); }} className="message-form">
          <input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Напишите сообщение..."
            className="message-input"
          />
          <label style={{ cursor: 'pointer' }}>
            📷
            <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
          </label>
          {isRecording ? (
            <button type="button" onClick={stopRecording} style={{ background: '#e74c3c' }}>⏹</button>
          ) : (
            <button type="button" onClick={startRecording}>🎤</button>
          )}
          <button type="submit" className="send-button">Отправить</button>
        </form>
      </div>
    </div>
  );
}

export default Chat;