// Everything the player owns or has chosen. Saved in this browser.
import { SPECIES, SEAS } from './species.js?v=4b33f8218e';
const KEY = 'capuchin-depths-v1', OLD = 'monkey-fathoms-v1'; // the game's first name; saves from then still load
export const S = { name: 'MONKEY' + (100 + Math.random() * 900 | 0), rgb: [2, 6, 9], turn: 'SNAP', turnAmt: 4, mode: 'RESEARCH', beam: 3, scares: true, vol: 7, mouse: 5, gold: {}, paint: [0, 1], voice: false, muted: false, hear: true, wear: 0, found: 0, radar: true, loot: {}, snaps: {}, code: '', friends: [], shareRoom: true, legs: true, points: 0, log: {}, gear: { LAMP: 0, SCANNER: 0, GLOVES: 0, SCOOTER: 0, RADAR: 0, GOLIATH: 0 }, room: '' };
try { const o = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLD)); if (o) { Object.assign(S, o); S.gear = { LAMP: 0, SCANNER: 0, GLOVES: 0, SCOOTER: 0, RADAR: 0, GOLIATH: 0, ...o.gear }; } } catch { }
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
export const GEAR = { LAMP: { txt: 'Brighter, longer dive lamp', cost: [80, 200, 400] }, SCANNER: { txt: 'Scan from further away', cost: [80, 220, 450] }, GLOVES: { txt: 'Webbed gloves: stronger strokes', cost: [60, 180, 360] }, SCOOTER: { txt: 'Faster sea scooter, longer boost. Quiet from level 2.', cost: [100, 250, 450] }, RADAR: { txt: 'Shows secret caves and golden animals: 60 m, 130 m, 300 m', cost: [120, 250, 450] }, GOLIATH: { txt: 'Giant unbreakable submarine to walk around in with friends. Pay once, call it at Relay 1.', cost: [5000] } };
export const pending = new Map(); // scanned on this dive, not yet uploaded
export const pendingGold = new Set(); // golden ones, also waiting to be banked
export const lockedSea = () => [2, 3, 4].find(z => !open(z));
export const found = z => SPECIES.filter(s => s.zone === z && S.log[s.id]).length;
export const open = z => S.mode === 'FREE' || z < 2 || z === 5 || (found(z - 1) >= SEAS[z].need && open(z - 1));
export const depthLimit = () => open(4) ? 999 : open(3) ? 158 : open(2) ? 88 : 19;
export function upload() {
  let pts = 0, fresh = 0; for (const [id, n] of pending) { const s = SPECIES.find(q => q.id === id); if (!S.log[id]) { S.log[id] = 0; pts += s.pts; fresh++; n > 1 && (pts += Math.round((n - 1) * s.pts * .2)); } else pts += Math.round(n * s.pts * .2); S.log[id] += n; }
  const gold = pendingGold.size; for (const id of pendingGold) { S.gold[id] = (S.gold[id] || 0) + 1; pts += SPECIES.find(q => q.id === id).pts * 10; } pendingGold.clear(); const n = pending.size; pending.clear(); S.points += pts; save(); return { n, pts, fresh, gold };
}
