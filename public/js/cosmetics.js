// Wearables. Each is a bit in S.wear, so an outfit travels to other players as one small number.
import * as THREE from '../lib/three.module.min.js';
import { jasmine, helmet } from './jasmine.js?v=7dac30d8f9';
import { wet, std, mergeGeos, M, tube, lerp, smooth, fbm } from './util.js?v=7dac30d8f9';

export const COSMETICS = ['Glasses', 'Wizard hat', 'Scarf', 'Pickle', 'Octopus buddy', 'Jasmine Shoulder Bud', 'Pirate hat', 'Royal crown', 'Glowing halo'];
export const SECRET = 6; // from here on, hidden in the caves
export const unlocked = (i, found) => i < SECRET || !!(found >> (i - SECRET) & 1);
const HATS = 2 | 64 | 128 | 256; // one at a time
export const toggled = (w, i) => w >> i & 1 ? w & ~(1 << i) : (HATS >> i & 1 ? w & ~HATS : w) | 1 << i;
export const wearBits = x => Number.isInteger(x) ? x & (1 << COSMETICS.length) - 1 : 0;
const tint = (g, fn) => { const P = g.attributes.position, c = []; for (let i = 0; i < P.count; i++) c.push(...fn(P.getX(i), P.getY(i), P.getZ(i))); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };

// Head space: the face looks down -Z, eyes at (+-.042, .025, -.09)
function glasses() {
  const L = [], frame = 0x16181b, gold = 0xc9973a;
  for (const m of [1, -1]) {
    L.push([new THREE.TorusGeometry(.0335, .0042, 10, 40), M(m * .043, .024, -.124, 0, m * -.14), frame]);
    L.push([tube([[m * .076, .03, -.119, .0036], [m * .112, .034, -.085, .0034], [m * .131, .034, -.02, .0032], [m * .131, .026, .022, .0032], [m * .127, .004, .04, .003]], 7, 5), null, frame]);
    L.push([new THREE.SphereGeometry(.0052, 10, 8), M(m * .077, .03, -.119), gold]);
  }
  L.push([tube([[-.0105, .028, -.128, .0036], [0, .034, -.131, .0036], [.0105, .028, -.128, .0036]], 7, 4), null, frame]);
  return mergeGeos(L);
}
const lenses = () => mergeGeos([1, -1].map(m => [new THREE.CircleGeometry(.032, 30), M(m * .043, .024, -.125, 0, Math.PI + m * -.14), 0xffffff]));
function hat() {
  const L = [], bend = y => y * y * 1.5, cone = new THREE.CylinderGeometry(.004, .106, .34, 40, 26, true).translate(0, .17, 0), P = cone.attributes.position;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), a = Math.atan2(P.getZ(i), P.getX(i)), k = 1 + .07 * Math.sin(y * 60 + Math.sin(a) * 2) * smooth(.03, .12, y); P.setXYZ(i, P.getX(i) * k + bend(y) * .35, y - bend(y) * .25, P.getZ(i) * k + bend(y)); }
  cone.computeVertexNormals(); const cloth = (x, y, z) => { const n = .75 + fbm(x * 50 + 9, y * 50 + z * 40 + 9, 3) * .5; return [.085 * n, .045 * n, .26 * n]; };
  L.push([tint(cone, cloth)]);
  for (const s of [1, -1]) { const brim = new THREE.RingGeometry(.09, .2, 56, 6).rotateX(-Math.PI / 2 * s), Q = brim.attributes.position; for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), z = Q.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), t = (r - .09) / .11; Q.setY(i, s * .0025 - t * .012 + t * t * (.02 * Math.sin(a * 3 + 1) + .008 * Math.sin(a * 5))); } brim.computeVertexNormals(); L.push([tint(brim, cloth)]); }
  L.push([new THREE.CylinderGeometry(.1, .107, .028, 40, 1, true), M(0, .016, 0), 0xb8862b], [new THREE.BoxGeometry(.032, .034, .006), M(0, .017, -.107), 0xf2cf62], [new THREE.BoxGeometry(.018, .02, .008), M(0, .017, -.107), 0x2a1a55]);
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .42 : 1; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const sg = new THREE.ExtrudeGeometry(star, { depth: .15, bevelEnabled: false }), O = new THREE.Vector3();
  for (let i = 0; i < 17; i++) { const y = .05 + (i / 17) * .23, a = i * 2.4 - 1.6, r = lerp(.106, .004, y / .34) + .002, d = O.set(Math.cos(a), .3, Math.sin(a)).normalize().clone(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d), s = .013 * (1 - y * 1.7) + (i % 3) * .002; L.push([sg, new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r + bend(y) * .35, y - bend(y) * .25, Math.sin(a) * r + bend(y)), q, new THREE.Vector3(s, s, s)), i % 4 ? 0xf2cf62 : 0xdfe8ff]); }
  return mergeGeos(L.map(([g, m, c]) => c === undefined ? [g, m] : [g, m, c]));
}
// Fat, warty, slightly curved, held sideways across the mouth
function pickle() {
  const g = tube([[-.001, -.0525, -.112, .001], [0, -.053, -.117, .0095], [.002, -.054, -.13, .0165], [.006, -.057, -.16, .0205], [.013, -.057, -.195, .0215], [.021, -.052, -.228, .0185], [.026, -.047, -.246, .01], [.027, -.046, -.251, .001]], 26, 12), P = g.attributes.position, N = g.attributes.normal, bump = (x, y, z) => { let b = 0; for (let i = 0; i < 64; i++) { const t = (i + .5) / 64, a = i * 2.4, cx = lerp(0, .024, t * t) + Math.cos(a) * .0205, cy = -.055 + Math.sin(a) * .0205, cz = -.125 - t * .118, d = ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (.0036 ** 2); b = Math.max(b, Math.exp(-d)); } return b; }, B = [];
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), b = bump(x, y, z); B.push(b); P.setXYZ(i, x + N.getX(i) * b * .0032, y + N.getY(i) * b * .0032, z + N.getZ(i) * b * .0032); }
  g.computeVertexNormals(); let i = 0; tint(g, (x, y, z) => { const b = B[i++], a = Math.atan2(y + .055, x - .008), s = .5 + .5 * Math.sin(a * 7 + z * 30), n = fbm(x * 160 + 9, z * 160 + 60, 3); return [lerp(.075, .2, s * .6 + n * .4) + b * .05, lerp(.17, .33, s * .6 + n * .4) + b * .07, .025 + b * .02]; });
  const across = M(0, -.056, -.151, 0, Math.PI / 2).multiply(M(-.012, .054, .183)); // turn the long axis from front-back to left-right
  return mergeGeos([[g, across], [tube([[.026, -.047, -.247, .0035], [.029, -.044, -.257, .003], [.033, -.043, -.262, .0036]], 8, 3), across, 0x6b6a2a]]);
}
// Torso space: neck at the origin
function scarf() {
  const wool = (t, v) => { const s = Math.floor(t) % 2, k = .72 + .4 * v; return s ? [.62 * k, .045 * k, .04 * k] : [.8 * k, .62 * k, .33 * k]; }, L = [];
  const wrap = (R, y, r, ph) => { const g = new THREE.TorusGeometry(R, r, 16, 110).rotateX(Math.PI / 2), P = g.attributes.position, c = []; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), q = Math.hypot(x, z) - R, t = Math.atan2(P.getY(i), q), kn = .5 + .5 * Math.sin(a * 46 + Math.abs(Math.sin(t * 4)) * 3), k = 1 + kn * .09; P.setXYZ(i, Math.cos(a) * (R + q * k) * 1.02, P.getY(i) * k * 1.15 + y + .013 * Math.sin(a * 2 + ph) - .012 * Math.max(0, -Math.sin(a)), Math.sin(a) * (R + q * k) * .98 + .004); c.push(...wool((a + Math.PI) * 2.6, kn)); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); L.push([g]); };
  wrap(.093, -.05, .026, 0); wrap(.088, -.018, .023, 2);
  const end = (x0, x1, len, lift) => { const nu = 44, nv = 8, P = [], c = [], I = [], U = []; for (const f of [1, -1]) { const b = P.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const t = i / nu, v = j / nv * 2 - 1, kn = .5 + .5 * Math.sin(t * 90 + Math.abs(Math.sin(v * 9)) * 3), y = -.055 - t * len; P.push(lerp(x0, x1, t) + v * lerp(.02, .031, smooth(0, .3, t)), y, -.118 - lift - .034 * smooth(0, .35, t) + .03 * smooth(.45, 1, t) - f * (.005 + kn * .0014) * Math.sqrt(1 - v * v * .9)); c.push(...wool(t * len * 34, kn)); U.push(0, 0); if (i < nu && j < nv) { const a = b + i * (nv + 1) + j, d = a + nv + 1; f > 0 ? I.push(a, a + 1, d, d, a + 1, d + 1) : I.push(a, d, a + 1, d, d + 1, a + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(I); g.computeVertexNormals(); L.push([g]);
    for (let i = 0; i < 9; i++) { const x = x1 + (i / 8 * 2 - 1) * .028, y = -.055 - len, z = -.122 - lift; L.push([tube([[x, y + .004, z, .0032], [x + .002 * Math.sin(i * 2), y - .016, z + .001, .003], [x + .004 * Math.sin(i * 3), y - .034, z + .003, .0014]], 5, 3), null, i % 2 ? 0xb5231c : 0xdcc08c]); } };
  end(.03, .046, .21, .004); end(.018, -.012, .15, .013); const knot = new THREE.SphereGeometry(1, 20, 14); L.push([tint(knot.applyMatrix4(M(.028, -.052, -.122, 0, 0, .3, .032, .027, .02)), (x, y) => wool(0, .5 + .5 * Math.sin(y * 700)))]);
  return mergeGeos(L);
}
// A small octopus sitting on the left shoulder; origin is where it sits
function octopus() {
  const L = [], skin = (x, y, z) => { const n = fbm(x * 90 + 20, y * 90 + z * 70 + 20, 3), sp = smooth(.58, .68, fbm(x * 210 + 50, z * 210 + y * 160 + 50, 2)); return [lerp(.72, .95, n) * (1 - sp * .25), lerp(.17, .3, n) * (1 - sp * .5), lerp(.13, .2, n) * (1 - sp * .4)]; };
  const h = new THREE.SphereGeometry(1, 34, 26), P = h.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = y < 0 ? 1 - .3 * Math.exp(-(((y + .55) / .3) ** 2)) : 1; P.setXYZ(i, x * .044 * k, y * .05 + .056 + (y > 0 ? y * .006 : 0), z * .043 * k + Math.max(0, y) * .013); } h.computeVertexNormals(); L.push([tint(h, skin)]);
  for (let n = 0; n < 8; n++) { const a = n * Math.PI / 4 + .39, ca = Math.cos(a), sa = Math.sin(a), len = .8 + .2 * Math.sin(n * 2.7), out = r => [ca * r, sa * r], pts = [[.014, .02, .0145], [.04, .013, .0125], [.064, -.004, .0098], [.078, -.03, .0074], [.084 + .008 * Math.sin(n * 3), -.054 * len, .0052], [.1, -.066 * len, .0036], [.108, -.056 * len, .0018]].map(([r, y, w]) => { const [x, z] = out(r); return [x + .012 * Math.sin(y * 60 + n), y, z + .012 * Math.cos(y * 60 + n), w]; }); L.push([tint(tube(pts, 9, 4), skin)]);
    for (let k = 1; k < 5; k++) { const q = pts[k], s = q[3]; L.push([new THREE.SphereGeometry(s * .5, 7, 5), M(q[0] + ca * s * .3, q[1] - s * .82, q[2] + sa * s * .3), 0xf6c9b4]); } }
  for (const m of [1, -1]) L.push([new THREE.SphereGeometry(.0155, 20, 14), M(m * .0205, .049, -.031), 0xfff6e6], [new THREE.SphereGeometry(.0108, 18, 12), M(m * .0212, .049, -.0375), 0x0b0a10], [new THREE.SphereGeometry(.0034, 8, 6), M(m * .0212 - .003, .0535, -.0468), 0xffffff], [new THREE.SphereGeometry(.006, 10, 8), M(m * .033, .034, -.029, 0, 0, 0, 1, .6, .5), 0xf08c8c]);
  L.push([tube([[-.0075, .0315, -.0375, .0013], [0, .028, -.039, .0015], [.0075, .0315, -.0375, .0013]], 6, 4), null, 0x4a0f12]); return mergeGeos(L);
}

function pirate() {
  const L = [], felt = (x, y, z) => { const n = .7 + fbm(x * 60 + 9, y * 60 + z * 50 + 9, 3) * .6; return [.022 * n, .02 * n, .026 * n]; }, dome = new THREE.SphereGeometry(.108, 36, 18, 0, 6.2832, 0, 1.6).scale(1, .82, 1); L.push([tint(dome, felt)]);
  const up = a => Math.pow(Math.abs(Math.cos(a * 1.5 + Math.PI / 4 + .785)), .8); for (const s of [0, 1]) { const g = new THREE.RingGeometry(.1, .2, 90, 8).rotateX(-Math.PI / 2 * (s ? -1 : 1)), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(x, -z), r = Math.hypot(x, z), t = (r - .1) / .1, k = up(a), R = .1 + t * (.1 - .085 * k); P.setXYZ(i, Math.sin(a) * R, t * t * .1 * k + (s ? 0 : .003), -Math.cos(a) * R); } g.computeVertexNormals(); L.push([tint(g, felt)]); }
  const trim = []; for (let i = 0; i <= 72; i++) { const a = i / 72 * 6.2832, k = up(a), R = .1 + (.1 - .085 * k); trim.push([Math.sin(a) * R, .1 * k + .003, -Math.cos(a) * R, .0035]); } L.push([tube(trim, 6, 1), null, 0xd9a63a]);
  L.push([new THREE.SphereGeometry(.021, 16, 12), M(0, .062, -.124, 0, 0, 0, 1, .95, .5), 0xf2eee0], [new THREE.BoxGeometry(.021, .013, .01), M(0, .043, -.123), 0xf2eee0]); for (const s of [1, -1]) L.push([new THREE.SphereGeometry(.0052, 8, 6), M(s * .008, .062, -.134), 0x0a0a0c], [new THREE.CapsuleGeometry(.0034, .056, 4, 8), M(0, .036, -.122, 0, 0, s * 1.05), 0xf2eee0]); L.push([tube([[.09, .04, .03, .004], [.15, .1, .07, .013], [.17, .16, .13, .012], [.14, .17, .19, .002]], 8, 5), null, 0xb5231c]); return mergeGeos(L);
}
function crown() { const L = [], G = 0xf0b92e, ring = new THREE.CylinderGeometry(.104, .098, .036, 48, 1, true); L.push([ring, null, G], [ring.clone().scale(.95, 1, .95), null, 0x9c6f14], [new THREE.TorusGeometry(.1, .006, 8, 48).rotateX(Math.PI / 2), M(0, -.018, 0), G], [new THREE.TorusGeometry(.106, .005, 8, 48).rotateX(Math.PI / 2), M(0, .017, 0), G]); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, x = Math.sin(a) * .106, z = -Math.cos(a) * .106, t = i % 2; L.push([new THREE.ConeGeometry(.024, t ? .05 : .075, 4), M(x, t ? .04 : .052, z, 0, -a, 0, 1, 1, .35), G], [new THREE.SphereGeometry(t ? .008 : .011, 12, 8), M(x * 1.02, t ? .067 : .093, z * 1.02), t ? 0xfff3d0 : [0xd81f3a, 0x1f63e0, 0x1fae5a, 0xb03fe0][i / 2]], [new THREE.OctahedronGeometry(.011, 0), M(x * 1.02, 0, z * 1.02), t ? 0x3fd0ff : 0xe0253f]); } L.push([new THREE.SphereGeometry(.097, 28, 14, 0, 6.2832, 0, 1.55).scale(1, .5, 1), M(0, -.005, 0), 0x6a1230]); return mergeGeos(L); }
const halo = () => mergeGeos([[new THREE.TorusGeometry(.098, .011, 14, 60).rotateX(Math.PI / 2), null, 0xffffff], ...Array.from({ length: 10 }, (_, i) => [new THREE.OctahedronGeometry(.0085, 0), M(Math.cos(i * .628) * .128, .012 * Math.sin(i * 2.1), Math.sin(i * .628) * .128), 0xffffff])]);
let A; const assets = () => A || (A = {
  geo: [glasses, hat, scarf, pickle, octopus].map(f => f()), lens: lenses(),
  mat: [std({ vertexColors: true, roughness: .25, metalness: .3 }), std({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }), std({ vertexColors: true, roughness: .95 }), std({ vertexColors: true, roughness: .22 }),
    std({ vertexColors: true, roughness: .28 }, { key: 'octo', vert: '{ float g=smoothstep(.03,.1,length(position.xz))*smoothstep(.02,-.03,position.y); transformed.x+=sin(uTime*2.1+position.z*50.)*.006*g; transformed.z+=cos(uTime*1.7+position.x*50.)*.006*g; float b=smoothstep(.01,.05,position.y); transformed.y+=sin(uTime*2.4)*.0025*b; transformed.xz*=1.-sin(uTime*2.4)*.03*b; }' })],
  extra: [pirate(), crown(), halo()], xmat: [std({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }), std({ vertexColors: true, roughness: .22, metalness: .7, side: THREE.DoubleSide }), wet(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 2.1, 1.9) }))],
  glass: std({ color: 0xcfe9ff, transparent: true, opacity: .16, roughness: .05, depthWrite: false })
});
// A shop-window copy of one item, centred and scaled to fit
export function display(i, size) {
  const a = assets(), g = new THREE.Group(), o = new THREE.Group(); o.add(i < 5 ? new THREE.Mesh(a.geo[i], a.mat[i]) : i === 5 ? jasmine() : new THREE.Mesh(a.extra[i - 6], a.xmat[i - 6])); if (!i) o.add(new THREE.Mesh(a.lens, a.glass));
  const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); o.position.copy(c).negate(); g.add(o); g.scale.setScalar(size / Math.max(s.x, s.y, s.z * .6)); if (i === 5) { g.rotation.y = .7; const w = new THREE.Group(); w.add(g); return w; } if (i === 3) g.rotation.x = .25; return g;
}
// Puts everything on a monkey, hidden; returns a function that shows the chosen ones. Your own head items stay hidden from your own eyes.
export function dress(head, torso, self) {
  const a = assets(), at = [head, head, torso, head, torso], items = a.geo.map((g, i) => { const o = new THREE.Group(), m = new THREE.Mesh(g, a.mat[i]); o.add(m); if (!i) o.add(new THREE.Mesh(a.lens, a.glass)); at[i].add(o); return o; }), dog = new THREE.Group();
  dog.add(jasmine()); dog.scale.setScalar(1.6); dog.position.set(.186, -.024, -.03); dog.rotation.set(0, -.12, -.1); torso.add(dog); at.push(torso); items.push(dog); const bubble = helmet(); bubble.visible = false; dog.add(bubble);
  [[.112, .012, .1], [.128, .014, .12], [.215, .012, 0]].forEach(([y, z, rx], i) => { const o = new THREE.Group(); o.add(new THREE.Mesh(a.extra[i], a.xmat[i])); o.position.set(0, y, z); o.rotation.x = rx; head.add(o); at.push(head); items.push(o); });
  items[1].position.set(0, .096, .012); items[1].rotation.x = .16; items[4].position.set(-.158, -.012, .012); items[4].rotation.y = .22;
  const show = bits => items.forEach((o, i) => o.visible = !!(bits >> i & 1) && !(self && at[i] === head)); show.helmet = v => bubble.visible = v; return show;
}
