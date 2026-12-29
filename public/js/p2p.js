// Rooms without a server. Whoever opens a room code first hosts it and passes messages between the others.
// The PeerJS broker is only used to find the host; positions then travel directly between browsers.
// If the host leaves, the remaining players race to reopen the same code and carry on.
const MAX = 10, HOLD = 12000, prefix = 'capuchin-depths-v1-';
let lib; const load = () => lib || (lib = window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('../lib/peerjs.min.js', import.meta.url); s.onload = ok; s.onerror = () => { lib = null; no(new Error('script')); }; document.head.append(s); }));
export const loadPeer = load;
const wait = ms => new Promise(r => setTimeout(r, ms));
export class P2P {
  // on: {joined(room), status(text), hear(id, data) -> clean data or null, bye(id), full(room), voice(id, piece), animals(snapshot) from the host, ask(id, request) to the host}
  constructor(on) { this.on = on; this.gen = 0; this.conns = new Map(); addEventListener('pagehide', () => this.close()); setInterval(() => this.beat(), 2000); }
  close() { this.gen++; this.room = ''; this.host = null; this.conns.clear(); this.peer?.destroy(); this.peer = null; }
  async join(room) {
    this.close(); const g = this.gen; this.on.status(`Joining ${room}...`);
    try { await load(); } catch { if (g === this.gen) this.on.status('Could not load the lobby code. Check your connection.'); return; }
    for (let n = 0; g === this.gen; n++) {
      const r = await this.open(room, g); if (g !== this.gen || r === 'ok') return;
      if (r === 'full') { this.close(); this.on.full(room); return; }
      if (r === 'unsupported') { this.on.status('This browser does not support rooms. Playing solo.'); return; }
      this.on.status(r === 'offline' ? 'Cannot reach the lobby service. Trying again...' : `Joining ${room}...`); await wait(r === 'offline' ? Math.min(20000, 2000 * (n + 1)) : 300 + Math.random() * 900);
    }
  }
  make(id) { this.peer?.destroy(); const o = { debug: 0, ...window.PEER_OPTIONS }; return this.peer = id ? new window.Peer(id, o) : new window.Peer(o); }
  // Try to host the code; if someone already does, connect to them.
  async open(room, g) {
    const p = this.make(prefix + room.toLowerCase()), r = await new Promise(ok => { p.on('open', () => ok('host')); p.on('error', e => ok(e.type === 'unavailable-id' ? 'taken' : e.type === 'browser-incompatible' ? 'unsupported' : 'offline')); setTimeout(() => ok('offline'), 12000); });
    if (g !== this.gen) { p.destroy(); return; }
    if (r === 'host') { this.hosting(p, room, g); return 'ok'; }
    if (r !== 'taken') { p.destroy(); return r; }
    const q = this.make(), up = await new Promise(ok => { q.on('open', () => ok(true)); q.on('error', () => ok(false)); setTimeout(() => ok(false), 12000); }); if (g !== this.gen) { q.destroy(); return; } if (!up) return 'offline';
    return new Promise(ok => {
      const c = q.connect(prefix + room.toLowerCase(), { reliable: false, serialization: 'json' }); let inn = false; const t = setTimeout(() => ok('retry'), HOLD);
      q.on('error', () => { if (!inn) { clearTimeout(t); ok('retry'); } });
      c.on('data', m => { if (g !== this.gen || !m) return; this.heard = Date.now(); if (m.t === 'full') { clearTimeout(t); ok('full'); }
        if (m.t === 'in' && !inn) { inn = true; clearTimeout(t); this.host = c; this.room = room; this.on.joined(room, String(m.id || '')); ok('ok'); }
        if (m.t === 'p' && inn) this.on.hear(String(m.id), m.d); if (m.t === 'a' && inn) this.on.animals?.(m.d); if (m.t === 'v' && inn) this.on.voice?.(String(m.id), m.d); if (m.t === 'bye') this.on.bye(String(m.id)); });
      c.on('close', () => { if (inn) this.lost(room, g); else { clearTimeout(t); ok('retry'); } });
    });
  }
  lost(room, g) { if (g !== this.gen) return; this.on.status('The host left. Reopening the room...'); this.join(room); }
  hosting(p, room, g) {
    this.room = room; this.on.joined(room, 'host');
    p.on('connection', c => c.on('open', () => {
      if (g !== this.gen) return c.close(); if (this.conns.size >= MAX - 1) { c.send({ t: 'full' }); setTimeout(() => c.close(), 1000); return; }
      const id = [...crypto.getRandomValues(new Uint8Array(9))].map(b => (b % 36).toString(36)).join(''); /* chosen here, so nobody can pick someone else's */ let budget = 70, at = Date.now(); this.conns.set(id, c); c.at = Date.now(); c.send({ t: 'in', id });
      c.on('data', m => { const now = Date.now(); if (now - at > 1000) { at = now; budget = 70; } if (--budget < 0 || !this.conns.has(id) || !m) return; c.at = now; if (m.t === 'q') { this.on.ask?.(id, m.d); return; } if (m.t === 'v') { const d = m.d; if (typeof d?.b === 'string' && d.b.length <= 1100 && Number.isInteger(d.s)) { this.on.voice?.(id, d); this.tell({ t: 'v', id, d: { s: d.s, b: d.b } }, id); } return; } if (m.t !== 'p') return; const d = this.on.hear(id, m.d); if (d) this.tell({ t: 'p', id, d }, id); });
      c.on('close', () => this.drop(id));
    }));
    // Losing the broker does not cut off players already here; it only stops new ones finding us.
    p.on('disconnected', () => { if (g === this.gen) setTimeout(() => { if (g === this.gen && !p.destroyed && p.disconnected) p.reconnect(); }, 3000); });
    p.on('error', e => { if (g === this.gen && e.type === 'unavailable-id') this.join(room); });
  }
  drop(id) { if (this.conns.delete(id)) { this.on.bye(id); this.tell({ t: 'bye', id }); } }
  tell(m, not) { for (const [id, c] of this.conns) if (id !== not && c.open && (c.dataChannel?.bufferedAmount || 0) < 65536) c.send(m); }
  send(d) { if (this.host) { if (this.host.open) this.host.send({ t: 'p', d }); } else this.tell({ t: 'p', id: 'host', d }); }
  share(d) { if (!this.host) this.tell({ t: 'a', d }); }
  ask(d) { if (this.host?.open) this.host.send({ t: 'q', d }); }
  say(d) { if (this.host) { if (this.host.open) this.host.send({ t: 'v', d }); } else this.tell({ t: 'v', id: 'host', d }); }
  beat() {
    const now = Date.now(), froze = now - (this.last || now) > 5000; this.last = now; // after a stall or a sleeping tab, give everyone a fresh start
    if (froze) { this.heard = now; for (const c of this.conns.values()) c.at = now; }
    if (this.host) { if (this.host.open) this.host.send({ t: 'h' }); if (now - this.heard > HOLD) { this.heard = now; this.lost(this.room, this.gen); } return; }
    for (const [id, c] of this.conns) if (now - c.at > HOLD) { this.drop(id); c.close(); } this.tell({ t: 'h' });
  }
}
