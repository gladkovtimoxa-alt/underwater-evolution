import dotenv from 'dotenv';
import { createApp } from './app.js';

dotenv.config();

const PORT = Number(process.env.PORT || 8080);
const { app, store } = createApp(process.env);

const server = app.listen(PORT, () => {
  console.log(`🚀 Underwater Evolution API on http://localhost:${PORT}`);
  console.log(`   storage driver: ${store.driver}`);
  console.log(`   health: http://localhost:${PORT}/health`);
  if (store.driver === 'memory') {
    console.warn('⚠️  memory-драйвер: данные сбрасываются при рестарте. Для прода настройте Supabase (см. .env.example и supabase/schema.sql)');
  }
});

function shutdown(signal) {
  console.log(`\n${signal} — shutting down...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
