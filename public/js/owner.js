// The owner tag. Only someone who knows the owner's secret code can sign for it; everyone else can only check the signature.
// The two numbers below are the public half and are useless for wearing the tag.
import { S, save } from './state.js?v=e58696f903';
const PUB = { x: '-pao3214Dduc3eCyUBEBO0VcwyiR1zu8dHGSfa465aA', y: 'hf1CC28rruIxDQBK_ODq9yjLlC0oxhXVo1PtXbJcptE' }, ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' }, enc = s => new TextEncoder().encode(s), url = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const jwk = { kty: 'EC', crv: 'P-256', ...PUB }, tidy = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), minute = () => Math.floor(Date.now() / 60000), text = (k, t) => `owner|${k}|${t}`;
let pub = null, key = null; const pubKey = () => pub ||= crypto.subtle.importKey('jwk', jwk, ALG, false, ['verify']);
const keyFrom = async code => { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc('capuchin-depths-owner:' + code))), k = await crypto.subtle.importKey('jwk', { ...jwk, d: url(d) }, ALG, false, ['sign']), m = enc('check'); if (!await crypto.subtle.verify(SIG, await pubKey(), await crypto.subtle.sign(SIG, k, m), m)) throw 0; return k; };
export const owner = { get is() { return !!key; }, get on() { return !!key && S.ownerTag !== false; }, sig: null };
// true if the code is right; it is then remembered on this device
export async function unlock(code) { code = tidy(code); if (code.length !== 20 || !crypto.subtle) return false; try { key = await keyFrom(code); S.owner = code; S.ownerTag = true; save(); return true; } catch { return false; } }
export function forget() { key = null; owner.sig = null; delete S.owner; save(); }
if (S.owner) unlock(S.owner).then(ok => { if (!ok) key = null; });
// What is signed: the room, the id the room gave this connection, the time, and a one-time number from every player who is looking.
// A copy is useless on another connection, for anyone who was not there, and after they rejoin.
let made = '', busy = false; export function sign(net) {
  const n = [...net.peers.values()].map(p => p.m).filter(Boolean).sort().join(','), k = `${net.room}|${net.myId}|${n}`; if (!owner.on || !net.room || !net.myId || !n) { owner.sig = null; made = ''; return; }
  if (busy || (made === k && minute() - owner.sig[0] < 10)) return; busy = true; const t = minute(); crypto.subtle.sign(SIG, key, enc(text(k, t))).then(b => { owner.sig = [t, btoa(String.fromCharCode(...new Uint8Array(b))), n]; made = k; }).catch(() => { }).finally(() => busy = false);
}
const seen = new Map(); export function check(p, net) { // is this player really the owner?
  if (!p.s || !net.nonce || !crypto.subtle || !p.s[2].split(',').includes(net.nonce) || Math.abs(minute() - p.s[0]) > 180) return false; const m = text(`${net.room}|${p.id}|${p.s[2]}`, p.s[0]), k = m + p.s[1];
  if (!seen.has(k)) { if (seen.size > 200) seen.clear(); seen.set(k, false); pubKey().then(q => crypto.subtle.verify(SIG, q, Uint8Array.from(atob(p.s[1]), c => c.charCodeAt(0)), enc(m))).then(ok => seen.set(k, ok)).catch(() => { }); } return seen.get(k);
}
