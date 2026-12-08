import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initTelegram } from './telegram';

// Инициализация Telegram при старте
initTelegram();

// Рендеринг приложения React.js
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
