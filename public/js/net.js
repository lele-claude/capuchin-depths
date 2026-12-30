// Lobbies. Uses the bundled Node server when there is one, the claude.ai artifact room when published there,
// and otherwise (GitHub Pages, itch.io) direct connections between players.
import { P2P } from './p2p.js?v=c5aa469595';
import { S, save } from './state.js?v=c5aa469595';
import { isBlocked } from './safety.js?v=c5aa469595';
import { wearBits } from './cosmetics.js?v=c5aa469595';
const num = (x, m = 2000) => typeof x === 'number' && isFinite(x) ? Math.max(-m, Math.min(m, x)) : 0;
export const UID = Math.random().toString(36).slice(2, 10).padEnd(8, 'x'); // names this visit to other players, nothing more
const idOk = (s, re) => typeof s === 'string' && re.test(s) ? s : null;
// Everything besides the pose: v submarine, o set when it is a Goliath (1 parked, 2 driven), q the tag used for blocking, t seconds since the Qalupalik took hold, s the owner's signature, m a one-time number for checking it, i the Goliath I am aboard and where it was, k scooter, y paint, u visitor id, x set while the mic is on, e hears voices, g has legs, z game version, j friend request (sealed), f speed, lamp, noise and whether inside a submarine, l whose voices arrived just now, r seat in someone's sub, h who I am reviving, d down, b explosions
const extras = d => { const pair = q => Array.isArray(q) && q.length === 2 && idOk(q[0], /^[a-z0-9]{8,10}$/) ? [q[0], Math.max(0, num(q[1], 1))] : null; return { w: wearBits(d.w), k: d.k ? 1 : 0, v: Array.isArray(d.v) && d.v.length === 7 ? d.v.map(x => num(x)) : null, p: Array.isArray(d.p) && d.p.length === 5 ? d.p.map(x => num(x)) : null, y: [0, 1].map(i => Math.max(0, Math.min(9, Math.round(num(d.y?.[i]))))), u: idOk(d.u, /^[a-z0-9]{8,10}$/), x: idOk(d.x, /^[\w-]{6,64}$/), r: pair(d.r), i: Array.isArray(d.i) && d.i.length === 5 && idOk(d.i[0], /^[a-z0-9]{8,10}$/) ? [d.i[0], ...d.i.slice(1).map(x => num(x))] : null, s: Array.isArray(d.s) && d.s.length === 3 && Number.isInteger(d.s[0]) && idOk(d.s[1], /^[A-Za-z0-9+/=]{86,90}$/) && idOk(d.s[2], /^[a-z0-9,]{8,110}$/) ? d.s.slice() : null, ac: Array.isArray(d.ac) && d.ac.length === 7 ? d.ac.map(x => num(x)) : null, t: Math.max(0, num(d.t, 9)), m: idOk(d.m, /^[a-z0-9]{8}$/), q: idOk(d.q, /^[a-z2-9]{10}$/), o: Math.max(0, Math.min(2, Math.round(num(d.o)))), h: pair(d.h), d: d.d ? 1 : 0, e: d.e ? 1 : 0, z: idOk(d.z, /^\w{10}$/), g: d.g === 0 ? 0 : 1, j: Array.isArray(d.j) && d.j.length === 4 && idOk(d.j[0], /^[a-z0-9]{8,10}$/) && ['ask', 'yes', 'ok'].includes(d.j[1]) && idOk(d.j[2], /^[A-Za-z0-9+/=]{80,100}$/) && typeof d.j[3] === 'string' && /^[A-Za-z0-9+/=.]{0,260}$/.test(d.j[3]) ? d.j : null, f: [0, 1, 2, 3].map(i => Math.max(0, num(d.f?.[i], 20))), l: idOk(d.l, /^[a-z0-9,]{8,110}$/), b: Math.round(Math.abs(num(d.b, 99))) }; };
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
    this.kind = 'p2p'; this.want = ''; this.status = 'Rooms are ready. Players in a room connect to each other directly.'; this.p2p = new P2P({ joined: (r, id) => { this.came(id); this.room = r; this.peers.clear(); this.status = 'Online. Friends can type this code.'; }, status: t => { this.room = ''; this.peers.clear(); this.status = t; }, full: r => this.full(r), voice: (id, d) => this.onVoice?.(id, d), animals: d => this.onAnimals?.(d), ask: (id, d) => this.onAsk?.(id, d), bye: id => this.peers.delete(id), hear: (id, d) => this.hear(id, d) });
  }
  // a fresh number every time we enter a room, and the id the room knows us by
  came(id) { this.myId = id || ''; this.nonce = [...crypto.getRandomValues(new Uint8Array(8))].map(b => (b % 36).toString(36)).join(''); }
  full(r) { const n = /^PUBLIC(\d)$/.exec(r); if (n && +n[1] < 9) this.join('PUBLIC' + (+n[1] + 1)); else this.status = `Room ${r} is full.`; }
  dial(url) {
    const w = this.ws = new WebSocket(url);
    w.onopen = () => { this.kind = 'ws'; this.met = true; this.fails = 0; this.join(this.want); };
    w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'joined') { this.came(m.id); this.room = m.room; this.peers.clear(); this.status = 'Online. Friends can type this code.'; }
      if (m.t === 'full') this.full(m.room);
      if (m.t === 'p') this.hear(m.id, m.d); if (m.t === 'v') this.onVoice?.(m.id, m.d); if (m.t === 'cap') this.cap = !!m.you; if (m.t === 'a') this.onAnimals?.(m.d); if (m.t === 'q') this.onAsk?.(m.id, m.d); if (m.t === 'bye') this.peers.delete(m.id); };
    w.onclose = () => { if (!this.met && !this.set) return this.direct(); this.kind = null; this.room = ''; this.peers.clear(); this.fails = (this.fails || 0) + 1; this.status = this.fails > 3 ? 'No lobby server found. Playing solo.' : 'Reconnecting...'; if (this.fails < 8) setTimeout(() => this.dial(url), Math.min(30000, 2000 * this.fails)); };
  }
  hear(id, d) {
    if (!d || !Array.isArray(d.a) || d.a.length < 24) return null; if (isBlocked({ q: d.q, u: d.u })) { this.peers.delete(id); const n = clean(d.n), rgb = [0, 1, 2].map(i => Math.max(0, Math.min(9, Math.round(num(d.c?.[i]))))); return { n, c: rgb, ...extras(d), a: d.a.slice(0, 24).map(x => num(x)) }; } /* hidden here, still passed on to the others */ const o = this.peers.get(id) || { id }; if (!this.peers.has(id) && this.peers.size >= 11) return null;
    o.name = clean(d.n); o.rgb = [0, 1, 2].map(i => Math.max(0, Math.min(9, Math.round(num(d.c?.[i]))))); const ex = extras(d); Object.assign(o, ex); o.wear = ex.w; o.a = d.a.slice(0, 24).map(x => num(x)); o.at = performance.now(); this.peers.set(id, o); return { n: o.name, c: o.rgb, ...ex, a: o.a };
  }
  async join(code) {
    code = clean(code); this.want = code;
    if (this.kind === 'ws') this.ws.send(JSON.stringify({ t: 'join', room: code }));
    else if (this.kind === 'p2p') { this.room = ''; this.peers.clear(); this.p2p.join(code); }
    else if (this.kind === 'claude') {
      this.off?.(); await this.nr?.leave().catch(() => { }); this.nr = null; this.peers.clear(); this.status = `Joining ${code}...`;
      try { const n = await this.cr.join('mf-' + code.toLowerCase()); if (this.want !== code) return n.leave(); this.nr = n; this.came(''); this.room = code; this.status = 'Online. Friends with this page open can type this code.';
        this.off = n.onPeers(ch => { for (const p of ch.left) this.peers.delete(p.peer); for (const p of [...ch.joined, ...ch.updated]) if (!p.sameTab && p.kind === 'viewer') { this.hear(p.peer, p.presence); const o = this.peers.get(p.peer), A = p.presence.A, Q = p.presence.Q; if (o && A && A !== o.A && p.peer === this.boss) { o.A = A; this.onAnimals?.(A); } if (o && Q && Q.n !== o.Q) { o.Q = Q.n; this.onAsk?.(p.peer, Q); } } const live = ch.peers.filter(p => p.kind === 'viewer' && (p.sameTab || p.presence.u)); this.self = this.myId = ch.peers.find(p => p.sameTab)?.peer; this.boss = live.map(p => p.peer).sort()[0]; }, () => { this.nr = null; this.room = ''; this.peers.clear(); this.status = 'Lobby closed. Playing solo.'; });
      } catch { this.room = ''; this.status = 'Could not join that room. Playing solo.'; }
    } else this.status = 'No lobby server connected, so you are playing solo.';
  }
  leave() { this.want = ''; if (this.kind === 'ws') this.ws.send('{"t":"leave"}'); this.p2p?.close(); this.off?.(); this.nr?.leave().catch(() => { }); this.nr = null; this.room = ''; this.peers.clear(); this.status = 'You left the room. Playing solo.'; }
  // the captain runs the animals for the whole room
  get captain() { return !this.room || (this.kind === 'p2p' ? !this.p2p.host : this.kind === 'ws' ? this.cap : !this.boss || this.boss === this.self); }
  share(d) { if (this.kind === 'claude') this.nr?.presence({ A: d }).catch(() => { }); else if (this.kind === 'ws' && this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'a', d })); else if (this.kind === 'p2p') this.p2p.share(d); }
  ask(d) { if (this.kind === 'claude') this.nr?.presence({ Q: { ...d, n: Math.random() } }).catch(() => { }); else if (this.kind === 'ws' && this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'q', d })); else if (this.kind === 'p2p') this.p2p.ask(d); }
  say(d) { if (!this.room) return; if (this.kind === 'ws' && this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'v', d })); else if (this.kind === 'p2p') this.p2p.say(d); }
  send(a, dt, more) { this.t -= dt; if (this.t > 0 || !this.room) return; this.t = 1 / 14; const d = { n: S.name, c: S.rgb, w: S.wear, g: S.legs ? 1 : 0, y: S.paint, u: UID, q: S.tag, m: this.nonce, ...more, a: a.map(x => Math.round(x * 1000) / 1000) }; if (this.kind === 'ws' && this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'p', d })); else if (this.kind === 'p2p') this.p2p.send(d); else this.nr?.presence(d).catch(() => { }); for (const [id, p] of this.peers) if (this.kind !== 'claude' && performance.now() - p.at > 15000) this.peers.delete(id); }
}
