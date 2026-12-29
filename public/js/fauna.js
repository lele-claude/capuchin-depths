// Spawning, schooling, hunting and stealth for every animal.
import * as THREE from '../lib/three.module.min.js';
import { SPECIES } from './species.js?v=12708e532f';
import { buildFish, paintFish, fishMaterial, LOD } from './fishgeo.js?v=12708e532f';
import { height, sdf } from './world.js?v=12708e532f';
import { pack, unpack } from './shared.js?v=12708e532f';
import { clamp, lerp, smooth, rng, toMaps } from './util.js?v=12708e532f';

const R = rng(2024), rr = (a, b) => a + (b - a) * R(), AREA = [, { z: [-16, -104], x: 46 }, { z: [-126, -238], x: 48 }, { z: [-290, -412], x: 56 }, { z: [-470, -598], x: 34 }], CEIL = [, -.5, -24, -96, -174];
const a = new THREE.Vector3(), b = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(), Y = new THREE.Vector3(), mt = new THREE.Matrix4(), q0 = new THREE.Quaternion(), sc = new THREE.Vector3();
const VIS = 58;
// Hands skins to a few workers; any that a browser refuses to run fall back to painting here.
function painter() {
  const here = i => paintFish(SPECIES[i], i * 13 + 5), n = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 1)), ws = []; let next = 0, up = false;
  const feed = w => { if (next < SPECIES.length) { const i = next++; w.job = i; w.postMessage(i); } else w.terminate(); };
  const out = SPECIES.map(() => { let r; const p = new Promise(q => r = q); return { p, r }; });
  const fail = w => { w.dead = true; w.terminate(); if (w.job !== undefined) out[w.job].r(null); if (ws.every(q => q.dead)) out.forEach(o => o.r(null)); };
  try { for (let k = 0; k < n; k++) { const w = new Worker(new URL('./paint-worker.js?v=12708e532f', import.meta.url), { type: 'module' }); ws.push(w); w.onmessage = e => { if (e.data === 'up') up = true; else out[e.data.i].r(e.data.o); feed(w); }; w.onerror = () => fail(w); } } catch { out.forEach(o => o.r(null)); }
  setTimeout(() => { if (!up) { ws.forEach(w => w.terminate()); out.forEach(o => o.r(null)); } }, 6000);
  return async i => toMaps((await out[i].p) || here(i));
}
export class Fauna {
  constructor(scene) { this.scene = scene; this.sp = []; this.all = []; this.notice = 0; this.events = () => { }; this.out = []; this.feed = -99; this.clock = 0; }
  async build(progress) {
    const skin = painter();
    for (let i = 0; i < SPECIES.length; i++) { const s = SPECIES[i], make = k => { LOD.k = k; const f = s.build ? s.build() : buildFish(s); LOD.k = 1; return f; }, f = make(1), mat = fishMaterial(s, await skin(i), f.hinge);
      const mesh = geo => { const an = new THREE.InstancedBufferAttribute(new Float32Array(s.n * 4), 4); an.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('anim', an); const m = new THREE.InstancedMesh(geo, mat, s.n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; this.scene.add(m); return { m, an, k: 0 }; };
      const hi = mesh(f.geo), lo = s.kind === 'kraken' ? hi : mesh(make(.42).geo), o = { s, m: hi.m, L: [hi, lo], cut: 3.5 + s.size * 2.2, list: [] }; this.sp.push(o); this.spawn(o); progress((i + 1) / SPECIES.length, s.name); await new Promise(r => setTimeout(r)); }
    const g = new THREE.BufferGeometry(); this.gp = new THREE.BufferAttribute(new Float32Array(40 * 3), 3); this.gc = new THREE.BufferAttribute(new Float32Array(40 * 4), 4); g.setAttribute('position', this.gp); g.setAttribute('col', this.gc);
    this.uPx = { value: 900 }; this.glow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: this.uPx }, vertexShader: 'attribute vec4 col; varying vec4 vC; uniform float uPx; void main(){ vec4 q=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(uPx*col.a/max(-q.z,.3),500.); vC=vec4(col.rgb,exp(q.z*.045)); }', fragmentShader: 'varying vec4 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float k=pow(max(0.,1.-r),2.5); gl_FragColor=vec4(vC.rgb,k*vC.a); }' })); this.glow.frustumCulled = false; this.glow.renderOrder = 8; this.scene.add(this.glow);
    this.lureLight = new THREE.PointLight(0x7ff0ff, 0, 14, 1.6); this.scene.add(this.lureLight); this.gild(); this.gild();
  }
  place(s, v, far = 0) { if (s.den) return v.set(s.den.x + rr(-4, 4), s.den.y, s.den.z + rr(6, 9)); const A = AREA[s.zone]; let t = 0; do { v.set(rr(-A.x, A.x), 0, rr(...A.z)); const h = height(v.x, v.z); v.y = Math.min(CEIL[s.zone] - 1, h + (s.kind === 'bottom' ? s.size * .06 : rr(s.low ?? 1.5, s.high ?? (s.zone === 1 ? 2.6 : s.zone === 2 ? 12 : 9)))); v.h = h; } while (t++ < 60 && (v.y - v.h < (s.low ?? .3) * .8 || (s.zone === 1 && v.h > -2.6) || (far && v.distanceTo(this.pl?.p || v) < far && t < 40))); return v; }
  spawn(o) {
    const s = o.s; let lead = null; for (let i = 0; i < s.n; i++) { const e = { s, o, p: new THREE.Vector3(), v: new THREE.Vector3(R() - .5, 0, R() - .5).normalize(), q: new THREE.Quaternion(), tgt: new THREE.Vector3(), sz: s.size * rr(.85, 1.12), ph: R() * 9, seed: R(), sp: .5, op: 0, st: 'idle', t: rr(0, 5), n: 0, i };
      if (s.kind === 'school' && i % s.group) { e.lead = lead; e.off = new THREE.Vector3(rr(-1, 1), rr(-.5, .5), rr(-1.3, 1.3)).multiplyScalar(s.spread || 1.2); e.p.copy(lead.p).add(e.off); } else { this.place(s, e.p); this.place(s, e.tgt); if (s.kind === 'school') lead = e; }
      if (s.kind === 'kraken') { this.home(e); e.tgt.copy(e.p); } if (s.kind === 'bottom') e.tgt.copy(e.p); e.idx = this.all.length; o.list.push(e); this.all.push(e); }
  }
  // drop predators back into their routine, away from the player
  calm() { this.hunting = null; for (const e of this.all) if (e.s.see) { e.n = 0; e.st = 'idle'; e.op = 0; if (e.s.kind !== 'kraken') { this.place(e.s, e.p, 40); this.place(e.s, e.tgt); } else this.home(e); } }
  home(e) { const h = e.s.home; e.p.set(h.x, height(h.x, h.z) + h.lift[0] + 2, h.z); }
  // two golden animals are hiding somewhere at any time
  gild() { const t = this.sp.filter(o => o.s.kind !== 'kraken'), o = t[Math.random() * t.length | 0], c = o.list.filter(e => !e.lead), e = c[Math.random() * c.length | 0]; e.gold = true; e.spent = false; return e; }
  ungild() { let n = 0; for (const e of this.all) if (e.gold && e.done) { e.gold = false; e.spent = true; n++; } if (this.mirrored) return; this.due = (this.due || 0) + n; this.gt = 60 + Math.random() * 120; }
  blocked(p, q) { for (let i = 1; i < 9; i++) { const t = i / 9; if (sdf(lerp(p.x, q.x, t), lerp(p.y, q.y, t), lerp(p.z, q.z, t)) < -.05) return true; } return false; }
  // tell the player it happened to, here or across the room
  emit(k, e, pl) { if (pl.id) this.out.push([pl.id, k, e.idx]); else this.events(k, e); }
  reach(e, s, p) { const d = e.p.distanceTo(p); return s.head ? Math.min(d, a.set(0, 0, e.sz * .45).applyQuaternion(e.q).add(e.p).distanceTo(p)) : d; }
  // captain: everything near anybody, for the others to mirror
  snapshot(crew, me, v) { const ids = [me, ...crew.map(c => c.id)], L = this.all.filter(e => !e.lead && (e.gold || crew.some(c => this.reach(e, e.s, c.p) < (e.s.head ? 140 : 95)))), ev = this.out; this.out = []; return { v, u: ids, b: pack(L, ids), ev }; }
  mirror(d, me) { if (!d || typeof d.b !== 'string' || d.b.length > 11000 || !Array.isArray(d.u)) return; if (unpack(d.b, d.u, this.all, me, this.clock)) { this.feed = this.clock; for (const e of this.all) if (e.gold && e.net?.at !== this.clock) e.gold = false; } /* the captain names every golden one */ for (const x of Array.isArray(d.ev) ? d.ev.slice(0, 20) : []) if (x?.[0] === me && ['hunt', 'bite', 'strike', 'kill'].includes(x[1]) && this.all[x[2]]) this.events(x[1], this.all[x[2]]); }
  get mirrored() { return this.clock - this.feed < 3; }
  follow(e, s, dt) {
    const m = e.net; if (!m || this.clock - m.at > 2) return; m.x += m.vx * m.sp * dt; m.y += m.vy * m.sp * dt; m.z += m.vz * m.sp * dt; b.set(m.x, m.y, m.z); if (b.distanceTo(e.p) > 14) e.p.copy(b); else e.p.lerp(b, 1 - Math.exp(-dt * 7));
    e.v.lerp(b.set(m.vx, m.vy, m.vz), Math.min(1, dt * 8)).normalize(); e.sp = m.sp; e.op += (m.op - e.op) * Math.min(1, dt * 9); e.n = m.n; e.st = m.st; if (e.gold && !m.gold) e.spent = false; e.gold = m.gold && !e.spent; e.ph += dt * (s.kind === 'bottom' && m.sp < .1 ? .8 : 2.4 / Math.pow(e.sz, .45) + e.sp * 3.2 / (e.sz + .35)); this.orient(e, s, dt);
  }
  // crew: the other players, when this game is the one running the animals
  update(dt, pl, px, crew = [], all = crew) {
    this.clock += dt; const mir = this.mirrored;
    this.pl = pl; if (!mir && this.due > 0 && (this.gt -= dt) < 0) { this.due--; this.gt = 60; this.gild(); } if (this.hunting && this.hunting.near > 60) { this.hunting.st = 'idle'; this.hunting.n = 0; this.hunting = null; } let top = 0, gi = 0, best = 1e9; this.lureLight.intensity = 0; this.uPx.value = px;
    for (const o of this.sp) { const s = o.s, [hi, lo] = o.L; hi.k = lo.k = 0;
      for (const e of o.list) { const d = e.d = this.reach(e, s, pl.p); if (e.puppet > 0) e.puppet -= dt; else if (mir && !e.lead) this.follow(e, s, dt); else { let who = pl, dd = d; for (const c of e.lead ? all : crew) { const q = this.reach(e, s, c.p); if (q < dd && (c.alive || !pl.alive)) { dd = q; who = c; } } e.near = dd; if (dd < (s.head ? 130 : 85)) { if (e.foe !== who.uid) { e.foe = who.uid; } this.think(e, s, dt, who, dd); } } if (e.n > top && (mir || e.foe === pl.uid)) top = e.n; if (d > (pl.wet === false ? 32 : VIS) + s.size * .5) continue;
        mt.compose(e.p, e.q, sc.setScalar(e.sz)); const l = d < o.cut * (pl.xr ? .55 : 1) ? hi : lo, k = l.k++; l.m.setMatrixAt(k, mt); const an = l.an.array; an[k * 4] = e.ph; an[k * 4 + 1] = clamp(.35 + e.sp / (s.size * 1.5 + .6) * .5, .3, 1.5); an[k * 4 + 2] = e.op; an[k * 4 + 3] = e.seed + (e.gold ? 2 : 0); if (e.gold && gi < 38) { const tw = .5 + .5 * Math.sin(e.ph * 3 + e.seed * 9); this.gp.setXYZ(gi, e.p.x, e.p.y + e.sz * .1, e.p.z); this.gc.setXYZW(gi++, .5 * tw + .25, .32 * tw + .16, .06, .5 + e.sz * .5); }
        if (s.head && gi < 36) for (const m of [1, -1]) { a.set(m * .0405, .0275, .4625).applyMatrix4(mt); this.gp.setXYZ(gi, a.x, a.y, a.z); this.gc.setXYZW(gi++, .55, 1, .75, 1.5 + e.n * 1.3); }
        if (s.lure && gi < 38) { a.set(...s.lure).applyMatrix4(mt); const pul = .75 + .25 * Math.sin(e.ph * .6 + e.seed * 9), c = s.id === 'dragonfish' ? [1, .16, .1] : s.id === 'viperfish' ? [.25, .75, 1] : [.4, .95, 1]; this.gp.setXYZ(gi, a.x, a.y, a.z); this.gc.setXYZW(gi++, c[0] * pul, c[1] * pul, c[2] * pul, s.id === 'angler' ? 1.5 : .45); if (d < best && s.id === 'angler') { best = d; this.lureLight.position.copy(a); this.lureLight.intensity = 7 * pul; } } }
      for (const l of o.L) { l.m.count = l.k; l.m.visible = l.k > 0; if (l.k) { l.m.instanceMatrix.needsUpdate = true; l.an.needsUpdate = true; } } o.vis = hi.k + lo.k > 0; }
    for (let i = gi; i < 40; i++) this.gc.setXYZW(i, 0, 0, 0, 0); this.gp.needsUpdate = this.gc.needsUpdate = true; this.notice = top;
  }
  think(e, s, dt, pl, d) {
    e.t -= dt; e.cool = (e.cool || 0) - dt; const pad = pl.sub ? 1.3 : 0, near = pl.alive && pl.under, want = a.copy(e.tgt).sub(e.p); let spd = s.spd || .55 + s.size * .35, turn = 1.6, L = want.length(), attack = false, gape = 0;
    switch (s.kind) {
      case 'school': case 'solo': if (e.lead) { const l = e.lead, w = Date.now() / 1000 % 6283 * .2 + l.idx; want.copy(l.p).addScaledVector(l.v, .6).add(b.copy(e.off).applyAxisAngle(UP, Math.sin(w + e.seed * 6) * .5)).sub(e.p); L = want.length(); if (L < .9) want.lerp(b.copy(l.v).multiplyScalar(1.5), .7); spd = l.sp * clamp(.75 + L * .5, .7, 2.6); turn = 3.5; } else if (L < 1.4 || e.t < 0) { this.near(e, s, 16); e.t = rr(8, 18); }
        if (near && d < 1.7 + pad) { want.copy(e.p).sub(pl.p).addScaledVector(e.v, .4); want.y *= .4; spd = 3 + s.size * 2; turn = 9; } break;
      case 'bottom': { if (near && d < 1.7 + pad && e.st !== 'dart') { e.st = 'dart'; e.t = 1.6; e.tgt.copy(e.p).sub(pl.p).setY(0).normalize().multiplyScalar(9).add(e.p); } else if (e.t < 0) { if (e.st === 'idle') { e.st = 'move'; e.t = rr(2, 4); this.near(e, s, 6); } else { e.st = 'idle'; e.t = rr(6, 16); } } spd = e.st === 'dart' ? 4.5 : e.st === 'move' ? .6 : 0; want.copy(e.tgt).sub(e.p).setY(0); if (want.lengthSq() < .2) want.copy(e.v); break; }
      case 'hover': case 'cruise': if (L < 2 || e.t < 0) { this.near(e, s, s.kind === 'cruise' ? 34 : 12); e.t = rr(10, 24); } if (s.kind === 'hover') spd = .28 + s.size * .1; if (near && d < 1.4 + pad) { want.copy(e.p).sub(pl.p); spd = 1.6; turn = 4; } break;
      case 'curious': if (near && d < 11 && e.st === 'idle' && e.t < 0) { e.st = 'look'; e.t = rr(9, 15); } if (e.st === 'look') { if (e.t < 0 || !near) { e.st = 'idle'; e.t = 20; this.near(e, s, 30); } this.orbit(e, pl.p, 3.6 + pad, want); spd = 1.7; turn = 2.6; } else if (L < 2) this.near(e, s, 34); else spd = 1.2; break;
      case 'hunter': { const see = near && pl.p.y < -21 && pl.p.z < -118 && (!s.den || Math.hypot(pl.p.x - s.den.x, pl.p.z - s.den.z) < 19); if (e.st === 'idle') { if (L < 3) this.near(e, s, 45); const vis = see && (s.den || !this.hunting) && d < s.see * (pl.lamp ? 1.25 : 1) && e.t < 0 && !this.blocked(e.p, pl.p); e.n = clamp(e.n + (vis ? .5 : -.3) * dt); if (e.n > .75) { e.st = 'circle'; e.t = rr(6, 10); if (!s.den) this.hunting = e; this.emit('hunt', e, pl); } }
        else if (!see || d > s.see * 2.4) { e.st = 'idle'; e.t = 14; e.n = 0; if (this.hunting === e) this.hunting = null; this.near(e, s, 45); } else if (e.st === 'circle') { e.n = .8; this.orbit(e, pl.p, (s.den ? 4.5 : 7.5) + pad, want); spd = 3.2; turn = 2.4; if (e.t < 0) { e.st = 'charge'; e.t = 4.5; } } else if (e.st === 'charge') { e.n = 1; want.copy(pl.p).sub(e.p); spd = s.dash; turn = 3.4; gape = smooth(9, 3, d); if (d < s.size * .5 + .45 + pad) { this.emit('bite', e, pl); e.st = 'away'; e.t = 7; } else if (e.t < 0) { e.st = 'circle'; e.t = rr(3, 6); } } else { e.n = clamp(e.n - dt * .2, .3); want.copy(e.p).sub(pl.p).setY(-.5); spd = 4; if (e.t < 0) { e.st = 'circle'; e.t = rr(6, 10); } } break; }
      default: { // stalker, lurker, kraken: the ones that must not notice you
        const kr = s.kind === 'kraken', can = near && e.cool < 0 && pl.p.y < (s.zone === 4 ? -165 : -88) && pl.p.z < (s.zone === 4 ? -448 : -262); if (e.st !== 'strike') { if (s.kind === 'lurker') { spd = .12; if (e.t < 0) { this.near(e, s, 10); e.t = rr(14, 30); } } else if (kr) { spd = s.spd; if (L < 5 || e.t < 0) { e.t = 30; const w = R() * 6.28; const m = s.home; e.tgt.set(m.x + Math.cos(w) * m.rx, 0, m.z + Math.sin(w) * m.rz); e.tgt.y = height(e.tgt.x, e.tgt.z) + rr(...m.lift); } } else if (L < 2.5 || e.t < 0) { this.near(e, s, 36); e.t = rr(14, 30); }
          let g = -.22; const range = s.see * (pl.lamp ? 1.35 : .85) * (pl.noise > 1 ? 1.35 : 1); if (can && d < range) { b.copy(pl.p).sub(e.p).normalize(); const front = b.dot(e.v) > .1 ? 1 : .45; if (!this.blocked(e.p, pl.p)) g = Math.pow(1 - d / range, 1.2) * 1.5 * (pl.lamp ? 1.35 : .65) * (.35 + pl.speed * .32) * front; } e.n = clamp(e.n + g * dt); if (e.n > .35) { want.copy(pl.p).sub(e.p); turn = 1.1; spd *= .6; gape = (e.n - .35) * .5; }
          if (e.n >= 1) { e.st = 'strike'; e.t = kr ? 9 : 6; this.emit('strike', e, pl); } }
        else { attack = true; e.n = 1; want.copy(pl.p).sub(e.p); spd = s.dash; turn = s.head ? 2.6 : 7; gape = kr && !s.head ? 1 : smooth(12, 4, d); if (!can || e.t < 0) { e.st = 'idle'; e.n = 0; e.t = 12; this.near(e, s, 30); } else if (d < (s.head ? 3.6 : kr ? 8.5 : s.size * .5 + .5) + pad) { this.emit('kill', e, pl); e.cool = 7; e.st = 'idle'; e.n = 0; e.t = 14; this.near(e, s, 30); } } }
    }
    e.op += (gape - e.op) * Math.min(1, dt * (attack ? 9 : 4)); if (!attack && gape === 0 && s.zone < 3) e.op = Math.max(e.op, .1 + .1 * Math.sin(e.ph * .35));
    if (want.lengthSq() > 1e-4) { want.normalize(); if (s.kind !== 'hunter' || e.st === 'idle') want.y = clamp(want.y, attack ? -1 : -.45, attack ? 1 : .45); e.v.lerp(want, clamp(turn * dt)).normalize(); }
    e.sp += (spd - e.sp) * Math.min(1, dt * (attack ? 7 : 2.5)); e.p.addScaledVector(e.v, e.sp * dt); e.ph += dt * (s.kind === 'bottom' && !spd ? .8 : 2.4 / Math.pow(e.sz, .45) + e.sp * 3.2 / (e.sz + .35));
    const h = height(e.p.x, e.p.z), rad = s.head ? 3.4 : s.kind === 'kraken' ? 8 : s.kind === 'bottom' ? s.size * .05 : e.sz * .22 + .05; if (s.kind === 'bottom') e.p.y += (h + rad - e.p.y) * Math.min(1, dt * 8); else if (e.p.y < h + rad) { e.p.y = lerp(e.p.y, h + rad, Math.min(1, dt * 10)); if (e.v.y < .1) e.v.y += dt * 2; } const c = CEIL[s.zone] - e.sz * .15; if (e.p.y > c && h < c) { e.p.y = c; if (e.v.y > 0) e.v.y *= .5; }
    this.orient(e, s, dt);
  }
  orient(e, s, dt) {
    const h = s.kind === 'bottom' ? height(e.p.x, e.p.z) : 0; b.copy(e.v); if (s.kind === 'bottom') b.y = (height(e.p.x + e.v.x * .4, e.p.z + e.v.z * .4) - h) / .4; else if (s.kind === 'kraken' && !s.head && e.st === 'idle' && e.n < .35) b.negate(); // squid-style: cruises mantle first
    b.normalize(); X.crossVectors(UP, b).normalize(); Y.crossVectors(b, X); mt.makeBasis(X, Y, b); q0.setFromRotationMatrix(mt); e.q.slerp(q0, clamp(dt * (s.head ? 3 : s.kind === 'kraken' ? 1.6 : 9)));
  }
  orbit(e, c, r, w) { b.copy(e.p).sub(c); b.y *= .3; const l = b.length() || 1; b.divideScalar(l); w.set(-b.z, 0, b.x).multiplyScalar(e.seed > .5 ? 1 : -1).addScaledVector(b, (r - l) * .35); w.y = (c.y - e.p.y) * .18; }
  near(e, s, r) { if (s.den) { const w = R() * 6.28, q = s.den.r * (.55 + .45 * R()); e.tgt.set(s.den.x + Math.cos(w) * q, s.den.y + rr(-1.5, 3), s.den.z + Math.sin(w) * q); return; } const A = AREA[s.zone]; for (let i = 0; i < 12; i++) { const x = clamp(e.p.x + rr(-r, r), -A.x, A.x), z = clamp(e.p.z + rr(-r, r), A.z[1], A.z[0]), h = height(x, z); if (s.zone === 1 && h > -2.4) continue; e.tgt.set(x, Math.min(CEIL[s.zone] - .8, h + rr(s.low ?? 1.2, s.high ?? (s.zone === 1 ? 2.6 : s.zone === 2 ? 11 : 8))), z); return; } }
  // everything nearby loses track of the player for a while
  daze(p, r, t) { for (const e of this.all) if (e.s.see && e.p.distanceTo(p) < r) { e.cool = t; e.n = 0; e.st = 'idle'; e.t = t; if (this.hunting === e) this.hunting = null; this.near(e, e.s, 30); } }
  // best scan target along a ray
  aim(o, dir, range) { let best = null, bs = 1e9; for (const e of this.all) { if (e.d > range + e.sz || !e.o.vis) continue; a.copy(e.p).sub(o); const t = a.dot(dir); if (t < .2 || t > range + e.sz * .4) continue; const off = Math.sqrt(Math.max(0, a.lengthSq() - t * t)) - e.sz * (e.s.head ? .1 : e.s.kind === 'kraken' ? .22 : .32), ang = Math.max(0, off) / t; if (ang > .11) continue; const sc = ang * 3 + t * .012 + (e.done ? .6 : 0); if (sc < bs) { bs = sc; best = e; } } return best && !this.blocked(o, best.p) ? best : null; }
}
