// Ember Strikers — local static server for playtesting.
// Serves game/ at http://localhost:8080 (open index.html?shot=1..4 for the
// staged screenshot scenes). Node 22 standard library only.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '127.0.0.1';
const GAME_DIR = resolve(import.meta.dirname, 'game');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer((req, res) => {
  const raw = (req.url || '/').split('?')[0];
  const rel = raw === '/' ? 'index.html' : decodeURIComponent(raw).replace(/^\/+/, '');
  const path = join(GAME_DIR, rel);
  if (!path.startsWith(GAME_DIR) || !existsSync(path)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('not found');
    return;
  }
  try {
    const data = readFileSync(path);
    res.writeHead(200, { 'Content-Type': MIME[extname(path)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('read error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Ember Strikers served at http://${HOST}:${PORT}/`);
  console.log(`Staged shots: ?shot=1 cover · ?shot=2 goal · ?shot=3 strike · ?shot=4 full-time`);
});
