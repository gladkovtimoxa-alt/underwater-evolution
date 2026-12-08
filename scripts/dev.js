#!/usr/bin/env node
/**
 * Dev-режим: поднимает backend (nodemon, :8080) и frontend (vite, :5173)
 * одной командой `npm run dev`. Остановка — Ctrl+C (убивает оба процесса).
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const children = [];
let stopping = false;

function run(name, cwd, args) {
  // На Windows npm — это npm.cmd: запускаем через shell одной строкой команды
  // (иначе Node предупреждает DEP0190 при args-массиве + shell:true)
  const command = isWin ? `${npmCmd} ${args.join(' ')}` : npmCmd;
  const child = spawn(command, isWin ? [] : args, {
    cwd: path.join(root, cwd),
    stdio: 'inherit',
    shell: isWin,
  });
  child.on('exit', (code) => {
    // Если один процесс упал — гасим второй и завершаемся
    if (code !== 0 && code !== null) {
      console.error(`[${name}] exited with code ${code}`);
      stopAll(code);
    }
  });
  children.push(child);
  return child;
}

function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) {
    try { c.kill(); } catch { /* ignore */ }
  }
  // На Windows kill() не всегда убивает дерево — добиваем по процессу
  if (isWin) {
    spawn('taskkill', ['/F', '/T', '/PID', String(process.pid)], { stdio: 'ignore' });
  }
  setTimeout(() => process.exit(code), 300);
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

console.log('Запуск в dev-режиме: backend :8080, frontend :5173 (Ctrl+C — выход)\n');
run('backend', 'backend', ['run', 'dev']);
run('frontend', 'frontend', ['run', 'dev']);
