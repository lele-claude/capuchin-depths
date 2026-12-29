// Friends: both sides must agree, then each can see the other's room and join it.
// There is no account or list on a server. Each browser keeps its own list; friends who are online connect
// to each other through the PeerJS broker. A secret made when two people agree proves who is asking.
import { S, save } from './state.js?v=506132d0f5';
import { loadPeer } from './p2p.js?v=506132d0f5';
import { UID } from './net.js?v=506132d0f5';
const PRE = 'capuchin-depths-f-', ABC = 'abcdefghjkmnpqrstuvwxyz23456789', rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => ABC[b % ABC.length]).join('');
const CODE = /^[a-z2-9]{10}$/, KEY = /^[a-z2-9]{16}$/, nameOf = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'DIVER', b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const tidy = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''), pretty = c => `${c.slice(0, 5)}-${c.slice(5)}`.toUpperCase();
export class Friends {
  // host: {room(), count(), say(title, sub), changed()}
  constructor(host) { this.host = host; this.live = new Map(); this.asks = new Map(); this.sent = new Set(); this.hush = new Set(); this.status = ''; this.talk = null; if (!CODE.test(S.code || '')) { S.code = rnd(10); save(); } S.friends = (S.friends || []).filter(f => CODE.test(f?.c) && KEY.test(f?.k)).slice(0, 40); setInterval(() => this.tick(), 5000); this.tick(); }
  get list() { return S.friends.map(f => { const l = this.live.get(f.c); return { code: f.c, name: l?.name || f.n, on: !!l?.ok, room: l?.ok ? l.room : '', count: l?.count || 0, here: !!l?.ok && !!l.room && l.room === this.host.room() }; }).sort((a, b) => b.on - a.on || a.name.localeCompare(b.name)); }
  get requests() { return [...this.asks.values()]; }
  find(c) { return S.friends.find(f => f.c === c); }
  want() { return S.friends.length || this.sent.size || this.open; }
  async up() { // be reachable under your own friend code
    if (this.peer || this.busy || !this.want()) return; if (window.claude) { this.status = 'Friends only work on the game\'s own web address.'; return; } this.busy = true; try { await loadPeer(); } catch { this.busy = false; this.status = 'Cannot reach the friends service.'; return; }
    const p = this.peer = new window.Peer(PRE + S.code, { debug: 0, ...window.PEER_OPTIONS }); p.on('open', () => { this.busy = false; this.status = ''; this.tick(); }); p.on('connection', c => this.meet(c, c.peer.slice(PRE.length))); p.on('disconnected', () => setTimeout(() => { if (this.peer === p && !p.destroyed && p.disconnected) p.reconnect(); }, 4000));
    p.on('error', e => { if (e.type === 'peer-unavailable') return; this.busy = false; if (e.type === 'unavailable-id') this.status = 'Friends are already running in another tab.'; else this.status = 'Cannot reach the friends service.'; if (this.live.size === 0 || e.type === 'unavailable-id') { p.destroy(); if (this.peer === p) { this.peer = null; this.busy = true; setTimeout(() => this.busy = false, 15000); } } });
  }
  tick() {
    this.up(); const now = Date.now(); for (const [c, l] of this.live) if (now - l.at > 20000) this.drop(c, l); if (!this.peer?.open) return;
    for (const f of S.friends) if (!this.live.has(f.c) && (S.code < f.c || now - (f.try || 0) > 25000)) { f.try = now; this.dial(f.c); } for (const c of this.sent) if (!this.live.has(c)) this.dial(c); this.tell();
  }
  dial(code) { const c = this.peer.connect(PRE + code, { reliable: true, serialization: 'json' }); if (c) this.meet(c, code); }
  drop(c, l) { if (this.live.get(c) === l) this.live.delete(c); try { l.conn.close(); } catch { } this.host.changed(); }
  meet(conn, code) {
    if (!CODE.test(code) || code === S.code || this.hush.has(code)) { conn.close(); return; } let l;
    const go = () => { const old = this.live.get(code); l = { conn, at: Date.now(), ok: false, name: '', room: '' }; if (old && old.conn !== conn && old.ok) { l = old; return; } this.live.set(code, l); const f = this.find(code); conn.send(f ? { t: 'st', k: f.k, ...this.me() } : this.sent.has(code) ? { t: 'ask', n: S.name } : { t: 'who' }); }; conn.open ? go() : conn.on('open', go);
    let budget = 40; conn.on('data', m => { if (!m || typeof m !== 'object' || --budget < 0) return; setTimeout(() => budget++, 1500); if (l) l.at = Date.now(); this.hear(code, conn, m); }); conn.on('close', () => { if (l && this.live.get(code) === l) { this.live.delete(code); this.host.changed(); } });
  }
  me() { return { n: S.name, r: S.shareRoom ? this.host.room() : '', c: this.host.count() }; }
  tell() { const s = JSON.stringify(this.me()), now = Date.now(); for (const [c, l] of this.live) { const f = this.find(c); if (f && l.conn.open && (l.last !== s || now - (l.lastAt || 0) > 8000)) { l.last = s; l.lastAt = now; l.conn.send({ t: 'st', k: f.k, ...this.me() }); } } }
  hear(code, conn, m) {
    const f = this.find(code), l = this.live.get(code);
    if (m.t === 'st') { if (!f || m.k !== f.k || !l) return; const was = l.ok; l.ok = true; l.conn = conn; l.name = f.n = nameOf(m.n); l.room = String(m.r || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); l.count = Math.min(10, Math.max(0, m.c | 0)); if (!was) { save(); this.host.say(`${l.name} is online`, l.room ? 'Open Friends to join them.' : ''); this.tell(); } this.host.changed(); }
    if (m.t === 'ask') { if (f) { conn.send({ t: 'yes', k: f.k, n: S.name }); return; } if (!this.asks.has(code) && this.asks.size < 10) { this.asks.set(code, { code, name: nameOf(m.n), yes: () => { const k = rnd(16); this.add(code, nameOf(m.n), k); conn.send({ t: 'yes', k, n: S.name }); this.tell(); } }); this.host.say(`${nameOf(m.n)} wants to be friends`, 'Open Friends to say yes or no.'); this.host.changed(); } }
    if (m.t === 'yes' && this.sent.has(code) && KEY.test(m.k || '')) { this.sent.delete(code); this.add(code, nameOf(m.n), m.k); this.tell(); }
    if (m.t === 'bye' && f && m.k === f.k) { S.friends = S.friends.filter(q => q !== f); save(); this.live.delete(code); this.host.changed(); }
  }
  add(c, n, k) { if (!this.find(c)) S.friends.push({ c, n, k }); else Object.assign(this.find(c), { n, k }); this.asks.delete(c); save(); const l = this.live.get(c); if (l) { l.ok = true; l.name = n; l.last = ''; } this.host.say(`You and ${n} are friends`, 'You can join each other from Friends.'); this.host.changed(); }
  // by typed code
  request(code) { code = tidy(code); if (!CODE.test(code)) return 'A friend code has 10 letters and numbers.'; if (code === S.code) return 'That is your own code.'; if (this.find(code)) return 'You are already friends.'; this.sent.add(code); this.hush.delete(code); this.up(); if (this.peer?.open) this.dial(code); return 'Request sent. It arrives when they are in the game.'; }
  answer(id, yes) { const a = this.asks.get(id); if (!a) return; this.asks.delete(id); if (yes) a.yes(); else { this.hush.add(id); this.live.get(id)?.conn.close(); } this.host.changed(); }
  remove(code) { const f = this.find(code), l = this.live.get(code); if (!f) return; if (l?.conn.open) l.conn.send({ t: 'bye', k: f.k }); S.friends = S.friends.filter(q => q !== f); save(); setTimeout(() => l && this.drop(code, l), 500); this.host.changed(); }
  /* by meeting in a room: codes are swapped encrypted, so others in the room never learn them */
  async pair() { return this.keys ||= await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']); }
  async pub() { return this.pk ||= b64(await crypto.subtle.exportKey('raw', (await this.pair()).publicKey)); }
  async box(pk) { const o = await crypto.subtle.importKey('raw', un64(pk), { name: 'ECDH', namedCurve: 'P-256' }, false, []); return crypto.subtle.deriveKey({ name: 'ECDH', public: o }, (await this.pair()).privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  async seal(pk, o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.box(pk), new TextEncoder().encode(JSON.stringify(o))); return b64(iv) + '.' + b64(c); }
  async unseal(pk, s) { const [a, b] = s.split('.'); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(a) }, await this.box(pk), un64(b)))); }
  hold(uid, st, pk, c, ms) { this.talk = [uid, st, pk, c || '']; clearTimeout(this.tt); this.tt = setTimeout(() => this.talk = null, ms); }
  async meetAsk(uid) { if (!crypto.subtle) return; this.askUid = uid; this.hold(uid, 'ask', await this.pub(), '', 60000); }
  async room(p) { // called when someone in the room is speaking friend-talk to you
    const [to, st, pk, c] = p.j; if (to !== UID || p.jSeen === st + pk + c) return; p.jSeen = st + pk + c; try {
      if (st === 'ask' && !this.asks.has(p.u) && !this.hush.has(p.u)) { if (this.askUid === p.u) { this.askUid = null; } this.asks.set(p.u, { code: p.u, name: p.name, yes: async () => { this.k = rnd(16); this.hold(p.u, 'yes', await this.pub(), await this.seal(pk, { c: S.code, k: this.k, n: S.name }), 20000); this.waitOk = p.u; } }); this.host.say(`${p.name} wants to be friends`, 'Open Friends to say yes or no.'); this.host.changed(); }
      if (st === 'yes' && this.askUid === p.u) { const o = await this.unseal(pk, c); if (!CODE.test(o.c) || !KEY.test(o.k)) return; this.askUid = null; this.add(o.c, nameOf(o.n), o.k); this.hold(p.u, 'ok', await this.pub(), await this.seal(pk, { c: S.code, n: S.name }), 8000); this.up(); }
      if (st === 'ok' && this.waitOk === p.u) { const o = await this.unseal(pk, c); if (!CODE.test(o.c)) return; this.waitOk = null; this.talk = null; this.add(o.c, nameOf(o.n), this.k); this.up(); }
    } catch { }
  }
}
