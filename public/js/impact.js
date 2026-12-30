// Animals against submarines: who touches whom, how far the submarine is thrown, and the anchor that holds it.
import * as THREE from '../lib/three.module.min.js';
import { armNow, armRadius } from './titans.js?v=e58696f903';
import { curve } from './fishgeo.js?v=e58696f903';
import { water, std, mergeGeos, tube, M, clamp, lerp, smooth } from './util.js?v=e58696f903';
const p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3(), best = new THREE.Vector3(), ax = new THREE.Vector3(), sd = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const EASE = 1.5; // a throw of D metres starts at D * EASE metres a second and dies away
// each hull is a rounded tube along its own Z: height, front, back, radius, and what it weighs as an animal's length
const HULLS = { big: { y: .35, z0: .9, z1: 13, r: 2.6, m: 16, a: [0, -2.15, 1.6] }, diver: { y: -.1, z0: 0, z1: 0, r: .42, m: .5 }, sub: { y: -.25, z0: 0, z1: 2.2, r: 1.25, m: 5, a: [0, -1.05, -.5] } };
export const hullOf = c => c.big ? HULLS.big : c.diver ? HULLS.diver : HULLS.sub, weight = s => s ** 2.2;
// how thick an animal is, as a share of its length
const girth = s => s.fat ??= Array.isArray(s.prof) ? clamp(Math.max(...s.prof.map(k => ((k[1] - k[2]) / 2 + k[3]) / 2)) * .9, .02, .3) : .13;
// Every animal is a string of balls. The Leviathan has one every two metres, bending as it swims; the Kraken has its body and all ten arms.
const probe = (c, H, C, S, r) => { const l = clamp((q.x - c.p.x) * S + (q.z - c.p.z) * C, H.z0, H.z1); p.set(c.p.x + S * l, c.p.y + H.y, c.p.z + C * l).sub(q); const d = p.length(), g = d - r - H.r; if (g < gap) { gap = g; d > .001 ? best.copy(p).divideScalar(d) : best.copy(UP); } };
let gap = 0; export function touch(c, e) { // the deepest contact: { gap, n } with n pointing from animal to hull
  const H = hullOf(c), s = e.s, z = e.sz; if (p.copy(e.p).sub(c.p).lengthSq() > (z * (s.kind === 'kraken' ? .75 : .6) + 17) ** 2) return null; const C = Math.cos(c.yaw), S = Math.sin(c.yaw); gap = 1e9; ax.set(0, 0, 1).applyQuaternion(e.q);
  if (s.head) { const w = s.swim, f = s.fat ??= curve(s.prof), a = clamp(.35 + e.sp / (s.size * 1.5 + .6) * .5, .3, 1.5) * w[0]; sd.set(1, 0, 0).applyQuaternion(e.q); for (let i = 0; i <= 26; i++) { const u = .02 + i / 26 * .97, [t, b, x] = f(u); q.copy(e.p).addScaledVector(ax, (.5 - u) * z).addScaledVector(sd, a * (w[2] + (1 - w[2]) * u * u) * Math.sin(u * w[1] * 6.2832 - e.ph) * z); probe(c, H, C, S, Math.max((t - b) / 2, x) * z); } }
  else if (s.kind === 'kraken') { for (let i = 0; i < 7; i++) { q.copy(e.p).addScaledVector(ax, (-.44 + i * .075) * z); probe(c, H, C, S, [.05, .085, .105, .11, .1, .08, .075][i] * z); } for (let k = 0; k < 10; k++) for (let i = 1; i <= 9; i++) { const t = i / 9; armNow(k, t, water.uTime.value, e.op, q).multiplyScalar(z).applyQuaternion(e.q).add(e.p); probe(c, H, C, S, armRadius(k, t) * z + .05); } }
  else { const k = z < 1.2 ? 1 : 5, r = girth(s) * z; for (let i = 0; i < k; i++) { q.copy(e.p).addScaledVector(ax, (k === 1 ? 0 : .46 - (i + .5) / k * .9) * z); probe(c, H, C, S, r); } }
  return gap < 0 ? { gap, n: n.copy(best) } : null;
}
export const held = c => c.anc?.state === 'down';
// throw the hull dist metres along dir; an anchored one only rocks on its chain. Returns how far it will go
export function shove(c, dir, dist, spin = 0, ease = EASE) { c.ease = held(c) ? EASE : ease; c.kick ||= new THREE.Vector3(); const D = held(c) ? Math.min(.8, dist * .1) : dist; q.copy(dir); q.y = clamp(q.y, -.25, .4); q.normalize(); c.kick.multiplyScalar(.4).addScaledVector(q, D * c.ease); c.spin = held(c) ? 0 : spin; c.hits = ((c.hits || 0) + 1) % 90; return held(c) ? 0 : D; }
export const thrown = c => (c.kick && c.kick.lengthSq() > .0004) || Math.abs(c.spin || 0) > .002;
// one step of being thrown; returns how much to turn
export function slide(c, dt) { if (c.kick) { c.p.addScaledVector(c.kick, dt); c.kick.multiplyScalar(Math.exp(-dt * (c.ease || EASE))); } if (held(c)) c.p.lerp(c.anc.home, 1 - Math.exp(-dt * 1.8)); const k = 1 - Math.exp(-dt * 2), t = (c.spin || 0) * k; c.spin = (c.spin || 0) - t; return t; }

/* ---------- the anchor ---------- */
let G; const steel = () => std({ vertexColors: true, roughness: .5, metalness: .55 });
function geos() {
  if (G) return G; const A = 0x3c464c, R = 0xc4481c, L = [[new THREE.CylinderGeometry(.075, .1, 1.7, 12), M(0, .95, 0), A], [new THREE.CylinderGeometry(.05, .05, 1.25, 10).rotateX(Math.PI / 2), M(0, 1.55, 0), A], [new THREE.TorusGeometry(.17, .042, 8, 22), M(0, 1.95, 0), A], [new THREE.CylinderGeometry(.104, .104, .12, 12), M(0, 1.25, 0), R]];
  for (const s of [1, -1]) { L.push([new THREE.SphereGeometry(.085, 10, 8), M(0, 1.55, s * .63), R], [tube([[0, .12, 0, .125], [s * .4, .16, 0, .11], [s * .72, .42, 0, .085], [s * .86, .78, 0, .03]], 10, 6), null, A]); const f = new THREE.Shape(); f.moveTo(0, .42); f.lineTo(.27, -.12); f.lineTo(0, -.24); f.lineTo(-.27, -.12); f.closePath(); L.push([new THREE.ExtrudeGeometry(f, { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 1 }).rotateY(Math.PI / 2), M(s * .74, .56, 0, 0, 0, -s * .42), R]); }
  const link = new THREE.TorusGeometry(.1, .03, 5, 10).scale(.72, 1.35, 1); return G = { anchor: mergeGeos(L), link: mergeGeos([[link, null, 0x59646b]]), mat: steel() };
}
const MAX = 220, mt = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), sc = new THREE.Vector3(), quarter = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2);
export class AnchorRig {
  constructor(scene) { const g = geos(); this.a = new THREE.Mesh(g.anchor, g.mat); this.c = new THREE.InstancedMesh(g.link, g.mat, MAX); this.c.frustumCulled = false; this.a.visible = this.c.visible = false; scene.add(this.a, this.c); }
  hide() { this.a.visible = this.c.visible = false; }
  // from the hull at v = [x, y, z, yaw] down to where the anchor is
  show(big, v, at, landed) {
    const o = HULLS[big ? 'big' : 'sub'].a, k = big ? 1 : .55; p.set(...o).applyAxisAngle(UP, v[3]); p.x += v[0]; p.y += v[1]; p.z += v[2]; this.a.visible = this.c.visible = true; this.a.scale.setScalar(k); this.a.position.copy(at); this.a.rotation.set(landed ? .5 : 0, v[3], landed ? .35 : 0);
    q.set(0, 2.05 * k, 0).applyEuler(this.a.rotation).add(at); n.copy(p).sub(q); const L = n.length(), N = Math.min(MAX, Math.max(1, Math.ceil(L / (.21 * k)))), st = L / N; n.divideScalar(L || 1); qa.setFromUnitVectors(UP, n); qb.copy(qa).multiply(quarter); const s = st / .21; for (let i = 0; i < N; i++) this.c.setMatrixAt(i, mt.compose(best.copy(q).addScaledVector(n, (i + .5) * st), i & 1 ? qa : qb, sc.set(k, Math.max(k, s), k))); this.c.count = N; this.c.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.a.removeFromParent(); this.c.removeFromParent(); this.c.dispose(); }
}
// states: up -> drop -> down -> raise -> up. Returns 'down' or 'up' at the moment it arrives
export function anchorTick(c, dt, floor) {
  const A = c.anc ||= { state: 'up', at: new THREE.Vector3(), home: new THREE.Vector3() }; if (A.state === 'up') return null; if (c.state !== 'ready') { A.state = 'up'; return null; } const o = hullOf(c).a; p.set(...o).applyAxisAngle(UP, c.yaw).add(c.p);
  if (A.state === 'drop') { A.at.x = p.x; A.at.z = p.z; const f = floor(p.x, p.z); A.v = Math.min(26, (A.v || 0) + dt * 20); A.at.y -= A.v * dt; if (A.at.y <= f) { A.at.y = f; A.state = 'down'; A.home.copy(c.p); return 'down'; } }
  if (A.state === 'raise') { A.v = Math.min(30, (A.v || 0) + dt * 25); const d = A.at.distanceTo(p); if (d < A.v * dt + .3) { A.state = 'up'; return 'up'; } A.at.lerp(p, A.v * dt / d); } return null;
}
export function heave(c) { const A = c.anc; if (A.state === 'up' || A.state === 'raise') { if (A.state === 'up') A.at.set(...hullOf(c).a).applyAxisAngle(UP, c.yaw).add(c.p); A.state = 'drop'; } else A.state = 'raise'; A.v = 0; return A.state; }
