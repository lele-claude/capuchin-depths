// Serves the game and runs the lobbies. Start with: npm start
import http from 'node:http'; import https from 'node:https'; import { readFile } from 'node:fs/promises'; import { existsSync, readFileSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { randomBytes } from 'node:crypto'; import { WebSocketServer } from 'ws';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public'), PORT = process.env.PORT || 8080, MAX = 10;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
const handler = async (req, res) => {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  const f = path.join(root, p.endsWith('/') ? p + 'index.html' : p); if (!f.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  try { const b = await readFile(f); res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(b); } catch { res.writeHead(404).end('Not found'); }
};
// Headsets only allow VR over https. Put cert.pem and key.pem beside this file to serve https directly.
const tls = existsSync('cert.pem') && existsSync('key.pem'); const server = tls ? https.createServer({ cert: readFileSync('cert.pem'), key: readFileSync('key.pem') }, handler) : http.createServer(handler);
const rooms = new Map(), wss = new WebSocketServer({ server, path: '/ws', maxPayload: 12288 });
const tell = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
// whoever has been in a room longest runs its animals
const captain = r => { const c = r.values().next().value; if (c !== r.cap) { r.cap = c; for (const o of r) tell(o, { t: 'cap', you: o === c }); } };
const leave = ws => { const r = rooms.get(ws.room); if (r) { r.delete(ws); for (const o of r) tell(o, { t: 'bye', id: ws.id }); if (!r.size) rooms.delete(ws.room); else captain(r); } ws.room = null; };
wss.on('connection', ws => {
  ws.id = randomBytes(6).toString('hex'); ws.alive = true; ws.budget = 100; ws.on('pong', () => ws.alive = true); ws.on('close', () => leave(ws)); ws.on('error', () => { });
  ws.on('message', raw => {
    if (--ws.budget < 0) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'join') { const c = String(m.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); if (!c || c === ws.room) return; const r = rooms.get(c) || new Set(); if (r.size >= MAX) return tell(ws, { t: 'full', room: c }); leave(ws); r.add(ws); rooms.set(c, r); ws.room = c; tell(ws, { t: 'joined', room: c, id: ws.id }); captain(r); if (r.cap !== ws) tell(ws, { t: 'cap', you: false }); }
    else if (m.t === 'leave') leave(ws);
    else if (m.t === 'a' && ws.room && rooms.get(ws.room)?.cap === ws) { const s = JSON.stringify({ t: 'a', d: m.d }); for (const o of rooms.get(ws.room)) if (o !== ws && o.readyState === 1 && o.bufferedAmount < 65536) o.send(s); }
    else if (m.t === 'q' && ws.room) { const c = rooms.get(ws.room)?.cap; if (c && c !== ws) tell(c, { t: 'q', id: ws.id, d: m.d }); }
    else if (m.t === 'v' && ws.room) { const d = m.d; if (typeof d?.b !== 'string' || d.b.length > 1100 || !Number.isInteger(d.s)) return; const s = JSON.stringify({ t: 'v', id: ws.id, d: { s: d.s, b: d.b } }); for (const o of rooms.get(ws.room) || []) if (o !== ws && o.readyState === 1 && o.bufferedAmount < 65536) o.send(s); }
    else if (m.t === 'p' && ws.room) { const s = JSON.stringify({ t: 'p', id: ws.id, d: m.d }); for (const o of rooms.get(ws.room) || []) if (o !== ws && o.readyState === 1 && o.bufferedAmount < 65536) o.send(s); }
  });
});
setInterval(() => { for (const ws of wss.clients) ws.budget = 100; }, 1000); setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 20000);
server.listen(PORT, () => console.log(`Capuchin Depths is running at ${tls ? 'https' : 'http'}://localhost:${PORT}`));
