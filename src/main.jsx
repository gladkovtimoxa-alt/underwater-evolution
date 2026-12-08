import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// Инициализация Telegram WebApp (если запущено в Telegram)
if (window.Telegram && window.Telegram.WebApp) {
  window.Telegram.WebApp.ready();
  if (window.Telegram.WebApp.expand) {
    window.Telegram.WebApp.expand();
  }
}

// Рендеринг приложения React.js
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
