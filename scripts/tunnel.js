#!/usr/bin/env node
/**
 * npm run tunnel — публичный HTTPS-адрес для игры (Cloudflare Quick Tunnel).
 *
 * Поднимает backend (:8080) и печатает внешний URL вида
 * https://<случайно>.trycloudflare.com — его можно открыть в любом
 * браузере (включая Яндекс) и в Telegram, и кошельки смогут
 * получить TON-манифест (это чинит «Ошибка манифеста»).
 *
 * ВАЖНО: URL Quick Tunnel СЛУЧАЙНЫЙ и меняется при каждом запуске.
 * Для постоянного адреса нужен свой домен (см. RELEASE_PLAN.md).
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const cf = path.join(root, 'tools', isWin ? 'cloudflared.exe' : 'cloudflared');

if (!fs.existsSync(cf)) {
  console.error('cloudflared не найден: ' + cf);
  console.error('Скачайте cloudflared-windows-amd64.exe с https://github.com/cloudflare/cloudflared/releases и положите в tools/');
  process.exit(1);
}

// 1. Игровой сервер (npm start из корня: ставит deps, собирает фронт, :8080)
const server = isWin
  ? spawn('npm.cmd start', [], { cwd: root, stdio: 'inherit', shell: true })
  : spawn('npm', ['start'], { cwd: root, stdio: 'inherit' });

// 2. Туннель: ловим внешний URL из лога cloudflared
const tunnel = spawn(cf, ['tunnel', '--url', 'http://localhost:8080', '--no-autoupdate'], {
  cwd: root,
  stdio: ['ignore', 'pipe', 'pipe'],
});

let printed = false;
function scan(chunk) {
  const text = chunk.toString();
  process.stderr.write(text);
  const m = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  if (m && !printed) {
    printed = true;
    const publicUrl = m[0];
    console.log('\n  ================================================');
    console.log('  ИГРА (локально):       http://localhost:8080');
    console.log('  ПУБЛИЧНЫЙ АДРЕС:        ' + publicUrl);
    console.log('  Откройте публичный адрес в браузере или Telegram —');
    console.log('  кошельки увидят манифест по этому адресу.');
    console.log('  (URL случайный, меняется при перезапуске)');
    console.log('  ================================================\n');
    // Пишем публичный URL на диск — бэкенд отдаёт его игре через /api/public-url,
    // чтобы игра сама подсказала пользователю правильный адрес (баннер на localhost).
    try {
      const dataDir = path.join(root, 'backend', 'data');
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(path.join(dataDir, 'public-url.txt'), publicUrl);
    } catch { /* не критично */ }
  }
}
tunnel.stdout.on('data', scan);
tunnel.stderr.on('data', scan);

let closing = false;
function stop() {
  if (closing) return;
  closing = true;
  try { tunnel.kill(); } catch { /* ignore */ }
  try { server.kill(); } catch { /* ignore */ }
  setTimeout(() => process.exit(0), 300);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

// Туннель упал — игра всё равно работает локально, не убиваем сервер.
tunnel.on('exit', (code) => {
  if (!closing) {
    console.warn(`\n  ⚠️  Публичный туннель остановлен (код ${code ?? 0}).`);
    console.warn('  Игра продолжает работать на http://localhost:8080');
    console.warn('  Запустите "npm run tunnel" заново, чтобы вернуть публичный адрес.\n');
  }
});
// Сервер упал — гасим туннель и завершаемся.
server.on('exit', (code) => { try { tunnel.kill(); } catch { /* ignore */ } process.exit(code ?? 0); });
