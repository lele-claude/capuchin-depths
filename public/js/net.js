// Lobbies. Uses the bundled Node server when there is one, the claude.ai artifact room when published there,
// and otherwise (GitHub Pages, itch.io) direct connections between players.
import { P2P } from './p2p.js';
import { S, save } from './state.js';
import { wearBits } from './cosmetics.js';
const num = (x, m = 2000) => typeof x === 'number' && isFinite(x) ? Math.max(-m, Math.min(m, x)) : 0;
const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'DIVER';
export class Net {
  constructor() { this.peers = new Map(); this.room = ''; this.status = 'Connecting...'; this.kind = null; this.t = 0; this.want = 'PUBLIC1'; this.start(); }
  list() { return [S.name, ...[...this.peers.values()].map(p => p.name)]; }
  async start() {
    if (window.claude?.use) {
      this.status = 'Playing solo while the lobby connects.';
      const r = await window.claude.use('room').catch(() => null);
      if (r) { this.cr = r; this.kind = 'claude'; this.join(this.want); } else this.status = 'No lobby service here. Playing solo.'; return;
    }
    const set = new URLSearchParams(location.search).get('server') || window.LOBBY_SERVER; if (!set && /\.(github|itch|netlify|pages)\.|itch\.zone|\.vercel\.app$/.test(location.hostname)) return this.direct();
    this.set = set; const url = set || location.origin.replace(/^http/, 'ws') + '/ws';
    try { this.dial(url); } catch { this.direct(); }
  }
  direct() {
    this.kind = 'p2p'; this.want = ''; this.status = 'Rooms are ready. Players in a room connect to each other directly.'; this.p2p = new P2P({ joined: r => { this.room = r; this.peers.clear(); this.status = 'Online. Friends can type this code.'; }, status: t => { this.room = ''; this.peers.clear(); this.status = t; }, full: r => this.full(r), bye: id => this.peers.delete(id), hear: (id, d) => this.hear(id, d) });
  }
  full(r) { const n = /^PUBLIC(\d)$/.exec(r); if (n && +n[1] < 9) this.join('PUBLIC' + (+n[1] + 1)); else this.status = `Room ${r} is full.`; }
  dial(url) {
    const w = this.ws = new WebSocket(url);
    w.onopen = () => { this.kind = 'ws'; this.met = true; this.fails = 0; this.join(this.want); };
    w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'joined') { this.room = m.room; this.peers.clear(); this.status = 'Online. Friends can type this code.'; }
      if (m.t === 'full') this.full(m.room);
      if (m.t === 'p') this.hear(m.id, m.d); if (m.t === 'bye') this.peers.delete(m.id); };
    w.onclose = () => { if (!this.met && !this.set) return this.direct(); this.kind = null; this.room = ''; this.peers.clear(); this.fails = (this.fails || 0) + 1; this.status = this.fails > 3 ? 'No lobby server found. Playing solo.' : 'Reconnecting...'; if (this.fails < 8) setTimeout(() => this.dial(url), Math.min(30000, 2000 * this.fails)); };
  }
  hear(id, d) {
    if (!d || !Array.isArray(d.a) || d.a.length < 24) return null; const o = this.peers.get(id) || { id }; if (!this.peers.has(id) && this.peers.size >= 11) return null;
    o.name = clean(d.n); o.rgb = [0, 1, 2].map(i => Math.max(0, Math.min(9, Math.round(num(d.c?.[i]))))); o.wear = wearBits(d.w); o.k = d.k ? 1 : 0; o.v = Array.isArray(d.v) && d.v.length === 6 ? d.v.map(x => num(x)) : null; o.a = d.a.slice(0, 24).map(x => num(x)); o.at = performance.now(); this.peers.set(id, o); return { n: o.name, c: o.rgb, w: o.wear, v: o.v, k: o.k, a: o.a };
  }
  async join(code) {
    code = clean(code); this.want = code;
    if (this.kind === 'ws') this.ws.send(JSON.stringify({ t: 'join', room: code }));
    else if (this.kind === 'p2p') { this.room = ''; this.peers.clear(); this.p2p.join(code); }
    else if (this.kind === 'claude') {
      this.off?.(); await this.nr?.leave().catch(() => { }); this.nr = null; this.peers.clear(); this.status = `Joining ${code}...`;
      try { const n = await this.cr.join('mf-' + code.toLowerCase()); if (this.want !== code) return n.leave(); this.nr = n; this.room = code; this.status = 'Online. Friends with this page open can type this code.';
        this.off = n.onPeers(ch => { for (const p of ch.left) this.peers.delete(p.peer); for (const p of [...ch.joined, ...ch.updated]) if (!p.sameTab && p.kind === 'viewer') this.hear(p.peer, p.presence); }, () => { this.nr = null; this.room = ''; this.peers.clear(); this.status = 'Lobby closed. Playing solo.'; });
      } catch { this.room = ''; this.status = 'Could not join that room. Playing solo.'; }
    } else this.status = 'No lobby server connected, so you are playing solo.';
  }
  leave() { this.want = ''; if (this.kind === 'ws') this.ws.send('{"t":"leave"}'); this.p2p?.close(); this.off?.(); this.nr?.leave().catch(() => { }); this.nr = null; this.room = ''; this.peers.clear(); this.status = 'You left the room. Playing solo.'; }
  send(a, dt, sub, k) { this.t -= dt; if (this.t > 0 || !this.room) return; this.t = 1 / 14; const d = { n: S.name, c: S.rgb, w: S.wear, v: sub, k, a: a.map(x => Math.round(x * 1000) / 1000) }; if (this.kind === 'ws' && this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'p', d })); else if (this.kind === 'p2p') this.p2p.send(d); else this.nr?.presence(d).catch(() => { }); for (const [id, p] of this.peers) if (this.kind !== 'claude' && performance.now() - p.at > 15000) this.peers.delete(id); }
}
