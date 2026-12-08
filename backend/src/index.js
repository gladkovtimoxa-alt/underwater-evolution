import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Загрузка переменных окружения
dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;

// Мидлвары
app.use(cors());
app.use(express.json());

// Базовый маршрут
app.get('/', (req, res) => {
  res.json({
    message: 'Underwater Evolution API',
    version: '1.0.0',
    status: 'running'
  });
});

// Подключение роутов
import dnaRoutes from './routes/dna.js';
import questRoutes from './routes/quests.js';
import battleRoutes from './routes/battles.js';
import userRoutes from './routes/users.js';

app.use('/api/dna', dnaRoutes);
app.use('/api/quests', questRoutes);
app.use('/api/battles', battleRoutes);
app.use('/api/users', userRoutes);

// Обработка ошибок
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 API endpoints:`);
  console.log(`   GET / - Health check`);
  console.log(`   POST /api/dna/save - Save player DNA`);
  console.log(`   GET /api/dna/:address - Get player DNA`);
  console.log(`   POST /api/quests/accept - Accept quest`);
  console.log(`   POST /api/battles/enqueue - Join PvP queue`);
});

export default app;
