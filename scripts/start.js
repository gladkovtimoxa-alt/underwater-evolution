#!/usr/bin/env node
/**
 * Production-запуск одной командой: `npm start` (или двойной клик по start-game.bat).
 * 1. Проверяет/устанавливает зависимости
 * 2. Собирает фронтенд
 * 3. Поднимает backend (:8080) — раздаёт API + готовый фронтенд
 * 4. Открывает браузер на http://localhost:8080
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';
const PORT = process.env.PORT || 8080;

function hasDeps(dir) {
  return fs.existsSync(path.join(root, dir, 'node_modules'));
}

function npm(args, cwd) {
  // На Windows npm — это npm.cmd: запускаем через shell одной строкой команды
  const command = isWin ? `${npmCmd} ${args.join(' ')}` : npmCmd;
  const res = spawnSync(command, isWin ? [] : args, {
    cwd: path.join(root, cwd),
    stdio: 'inherit',
    shell: isWin,
  });
  if (res.status !== 0) {
    console.error(`npm ${args.join(' ')} failed (${res.status})`);
    process.exit(res.status ?? 1);
  }
}

// 1. Зависимости
if (!hasDeps('backend') || !hasDeps('frontend')) {
  console.log('Устанавливаю зависимости (первый запуск, зайёт пару минут)...');
  npm(['install'], 'backend');
  npm(['install'], 'frontend');
}

// 2. Сборка фронтенда (vite быстрый — пересобираем всегда, чтобы гарантия свежести)
console.log('Собираю фронтенд...');
npm(['run', 'build'], 'frontend');

// 3. Браузер через 1.5s (когда сервер поднимется)
function openBrowser(url) {
  try {
    if (isWin) spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true }).unref();
    else if (process.platform === 'darwin') spawn('open', [url], { stdio: 'ignore' }).unref();
    else spawn('xdg-open', [url], { stdio: 'ignore' }).unref();
  } catch { /* пользователь откроет сам */ }
}
setTimeout(() => openBrowser(`http://localhost:${PORT}`), 1500);

// 4. Backend (раздаёт API + dist)
console.log(`\nИгра: http://localhost:${PORT}  (остановка — Ctrl+C)\n`);
// На Windows npm — это npm.cmd: запускаем через shell одной строкой команды
const backendCommand = isWin ? `${npmCmd} start` : npmCmd;
const backend = spawn(backendCommand, isWin ? [] : ['start'], {
  cwd: path.join(root, 'backend'),
  stdio: 'inherit',
  shell: isWin,
});

function stopBackend() {
  try { backend.kill(); } catch { /* ignore */ }
  if (isWin) spawn('taskkill', ['/F', '/T', '/PID', String(process.pid)], { stdio: 'ignore' });
  process.exit(0);
}
process.on('SIGINT', stopBackend);
process.on('SIGTERM', stopBackend);
backend.on('exit', (code) => process.exit(code ?? 0));
