// One player in a room (the captain) runs the animals; everyone else mirrors them, so you all see the same sea.
// A snapshot is a list of visitor ids plus 14 bytes per animal, sent a few times a second.
const B = 14, Q = 50;
export function pack(list, ids) {
  const u = new Uint8Array(list.length * B), d = new DataView(u.buffer); let o = 0;
  for (const e of list) { d.setUint16(o, e.idx); d.setInt16(o + 2, e.p.x * Q); d.setInt16(o + 4, e.p.y * Q); d.setInt16(o + 6, e.p.z * Q); const yaw = Math.atan2(e.v.x, e.v.z); d.setUint8(o + 8, (yaw / 6.28319 + 1) * 256 & 255); d.setInt8(o + 9, Math.max(-1, Math.min(1, e.v.y)) * 127); d.setUint8(o + 10, Math.min(255, e.sp * 12)); d.setUint8(o + 11, Math.min(1, e.op) * 255); d.setUint8(o + 12, Math.min(1, e.n) * 255); d.setUint8(o + 13, (Math.max(0, ids.indexOf(e.foe)) + 0 & 15) | (e.gold ? 16 : 0) | (e.st !== 'idle' ? 32 : 0)); o += B; }
  let s = ''; for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode(...u.subarray(i, i + 4096)); return btoa(s);
}
export function unpack(b, ids, all, me, now) {
  let r; try { r = atob(b); } catch { return false; } if (r.length % B) return false; const u = Uint8Array.from(r, c => c.charCodeAt(0)), d = new DataView(u.buffer);
  for (let o = 0; o < u.length; o += B) { const e = all[d.getUint16(o)]; if (!e || e.lead) continue; const m = e.net ||= {}, y = d.getUint8(o + 8) / 256 * 6.28319, vy = d.getInt8(o + 9) / 127, h = Math.sqrt(Math.max(.0001, 1 - vy * vy)), f = d.getUint8(o + 13); m.x = d.getInt16(o + 2) / Q; m.y = d.getInt16(o + 4) / Q; m.z = d.getInt16(o + 6) / Q; m.vx = Math.sin(y) * h; m.vy = vy; m.vz = Math.cos(y) * h; m.sp = d.getUint8(o + 10) / 12; m.op = d.getUint8(o + 11) / 255; m.n = ids[f & 15] === me ? d.getUint8(o + 12) / 255 : 0; m.st = f & 32 ? 'busy' : 'idle'; m.gold = !!(f & 16); m.at = now; }
  return true;
}
