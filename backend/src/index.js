import dotenv from 'dotenv';
import { createApp } from './app.js';

dotenv.config();

const PORT = Number(process.env.PORT || 8080);
const { app, store } = createApp(process.env);

const server = app.listen(PORT, () => {
  console.log(`\n  🌊 Underwater Evolution`);
  console.log(`  Игра:        http://localhost:${PORT}`);
  console.log(`  Health:      http://localhost:${PORT}/health`);
  console.log(`  Хранилище:   ${store.driver}${store.driver === 'file' ? ' (backend/data/*.json — переживает рестарт)' : ''}`);
  if (store.driver === 'memory') {
    console.warn('  ⚠️  memory-драйвер: данные сбрасываются при рестарте (только для тестов).');
  }
  console.log('');
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  ❌ Порт ${PORT} занят — игра, похоже, уже запущена.`);
    console.error(`     Откройте http://localhost:${PORT} в браузере или закройте прежнее окно.`);
    process.exit(1);
  }
  console.error('Ошибка сервера:', err.message);
  process.exit(1);
});

function stop(signal) {
  console.log(`\n${signal} — сохранение и остановка...`);
  // Файловый драйвер: гарантированно сбрасываем буфер записи на диск
  if (typeof store.flushSync === 'function') {
    try { store.flushSync(); } catch (err) { console.error('flush error:', err.message); }
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGTERM', () => stop('SIGTERM'));
