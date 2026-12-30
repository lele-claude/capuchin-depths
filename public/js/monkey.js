// The capuchin: shell-fur body, two-bone arms, posable hands. Used for you, your reflection and other players.
import * as THREE from '../lib/three.module.min.js';
import { dress } from './cosmetics.js?v=e58696f903';
import { std, mergeGeos, M, tube, lerp, clamp, smooth, fbm } from './util.js?v=e58696f903';

const C = { dark: [.055, .033, .022], body: [.16, .09, .05], cream: [.74, .53, .3], face: [.72, .42, .3], pink: [.55, .3, .23], hand: [.12, .075, .06] };
const mixc = (a, b, t) => a.map((q, i) => lerp(q, b[i], t));
// Points in the same place get the same normal; otherwise the fur layers drift apart there and leave a slit
function weld(g) { const P = g.attributes.position, N = g.attributes.normal, m = new Map(); const key = i => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`; for (let i = 0; i < P.count; i++) { const k = key(i), a = m.get(k) || [0, 0, 0]; a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); m.set(k, a); } for (let i = 0; i < P.count; i++) { const a = m.get(key(i)), l = Math.hypot(...a); if (l > 1e-6) N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return g; }
// paint: (x,y,z) -> [colour, furLength]
function paint(g, fn) { weld(g); const P = g.attributes.position, c = [], f = []; for (let i = 0; i < P.count; i++) { const [k, l] = fn(P.getX(i), P.getY(i), P.getZ(i)); c.push(...k); f.push(l); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('fur', new THREE.Float32BufferAttribute(f, 1)); return g; }
function merge(list) { const furs = list.flatMap(g => [...g.attributes.fur.array]); const o = mergeGeos(list.map(g => [g])); o.setAttribute('fur', new THREE.Float32BufferAttribute(furs, 1)); return o; }
const ell = (rx, ry, rz, x = 0, y = 0, z = 0, a = 28, b = 20, rot) => { const g = new THREE.SphereGeometry(1, a, b); g.scale(rx, ry, rz); if (rot) g.applyMatrix4(M(0, 0, 0, ...rot)); g.translate(x, y, z); return g; };

// a tube with a rounded end on each side, so no limb, finger or tail is ever hollow
const limb = (pts, sides, sub, fn, a = 12, b = 9, both = true) => { const e = both ? [pts[0], pts[pts.length - 1]] : [pts[pts.length - 1]]; return [paint(tube(pts, sides, sub), fn), ...e.map(([x, y, z, r]) => paint(ell(r, r, r, x, y, z, a, b), fn))]; };

// Head faces -Z (camera convention)
export function headGeo() {
  const g = new THREE.SphereGeometry(1, 48, 34), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const f = smooth(.1, .95, -z); const brow = Math.exp(-(((y - .3) / .13) ** 2)) * f * .09, sock = [-.36, .36].reduce((s, e) => s + Math.exp(-(((x - e) / .2) ** 2) - ((y - .1) / .17) ** 2), 0) * f * .17, cheek = Math.exp(-(((Math.abs(x) - .62) / .3) ** 2) - ((y + .35) / .35) ** 2) * f * .1; const r = 1 + brow - sock + cheek; P.setXYZ(i, x * r * .118 * (y < 0 ? 1 - .12 * y * y : 1), y * r * .128 + .012, z * r * .128 * (z > 0 ? 1.08 : .92)); }
  g.computeVertexNormals();
  paint(g, (x, y, z) => {
    const X = x / .118, Y = (y - .012) / .128, Z = -z / .12, n = (fbm(X * 6 + 9, Y * 6 + Z * 4 + 9, 3) - .5) * .25, face = smooth(.28, .5, Z + n * .4) * smooth(.62, .4, Y + Math.abs(X) * -.12 + n + .35 * Math.exp(-((X / .16) ** 2)) * .8) * smooth(.95, .72, Math.abs(X));
    const cap = smooth(.36, .5, Y + n + .28 * Math.exp(-((X / .2) ** 2)) * Z), back = smooth(.15, -.25, Z + n), inner = smooth(.62, .82, Z) * smooth(.36, .22, Y) * smooth(.72, .5, Math.abs(X));
    let c = mixc(C.cream, C.dark, Math.max(cap, back * .92)); c = mixc(c, C.face, inner * face); const ring = Math.exp(-(((Math.hypot(Math.abs(X) - .36, Y - .1) - .2) / .07) ** 2)) * inner; c = mixc(c, C.pink, ring * .6);
    return [c, lerp(lerp(.8, 1.1, cap), .0, clamp(inner * 1.3)) + (Math.abs(X) > .7 ? .5 : 0)];
  });
  const skin = (g, c = C.face) => paint(g, () => [c, 0]), parts = [g];
  const muz = new THREE.SphereGeometry(1, 28, 20), Q = muz.attributes.position; for (let i = 0; i < Q.count; i++) { let x = Q.getX(i), y = Q.getY(i), z = Q.getZ(i); const slit = Math.exp(-(((y + .22 + x * x * .28) / .055) ** 2)) * smooth(.1, .6, -z); const k = 1 - slit * .13; Q.setXYZ(i, x * k * .052, y * k * .043 - .044, z * k * .046 - .1); } muz.computeVertexNormals();
  parts.push(paint(muz, (x, y, z) => { const X = x / .052, Y = (y + .044) / .043, s = Math.exp(-(((Y + .22 + X * X * .28) / .06) ** 2)) * smooth(-.09, -.13, z); return [mixc(mixc(C.face, C.pink, .35), [.12, .04, .035], s), Y < -.45 ? .35 : 0]; }));
  parts.push(skin(ell(.02, .014, .013, 0, -.018, -.137, 16, 12), mixc(C.face, C.pink, .7))); for (const m of [1, -1]) { parts.push(skin(ell(.0052, .0038, .004, m * .0105, -.0215, -.1475, 8, 6), [.02, .008, .007]));
    parts.push(paint(ell(.013, .034, .024, m * .116, .012, .006, 18, 14, [0, m * .5, m * -.15]), () => [C.body, .35]), skin(ell(.006, .023, .016, m * .1235, .012, -.006, 14, 10, [0, m * .6, m * -.15]), C.pink));
    parts.push(skin(ell(.0205, .0205, .0195, m * .042, .025, -.0905, 18, 12), [.7, .62, .55]));
    const iris = (r, d, c) => { const q = new THREE.SphereGeometry(.0212 + d, 20, 8, 0, 6.2832, 0, r); q.rotateX(-Math.PI / 2 + .02); q.rotateY(m * .06); q.translate(m * .042, .025, -.0905); return skin(q, c); }; parts.push(iris(.78, 0, [.16, .062, .018]), iris(.4, .0003, [.004, .003, .003]));
    const hl = new THREE.SphereGeometry(.0042, 8, 6); hl.translate(m * .042 - .006, .033, -.1105); parts.push(skin(hl, [3, 3, 3]));
    const lid = new THREE.SphereGeometry(.0232, 18, 7, 0, 6.2832, 0, .98); lid.rotateX(.12); lid.translate(m * .042, .025, -.09); parts.push(skin(lid, mixc(C.face, C.pink, .55))); }
  return merge(parts);
}
// Torso hangs from the neck (origin), fur body with haunches and feet
function torsoGeo() {
  const g = new THREE.SphereGeometry(1, 40, 36), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = .82 + .2 * smooth(.3, -.75, y) + .14 * Math.exp(-(((y - .45) / .28) ** 2)); P.setXYZ(i, x * .145 * k, y * .235 - .235, z * .118 * k + .02 * y * y); } g.computeVertexNormals();
  paint(g, (x, y, z) => { const n = (fbm(x * 40 + 9, y * 30 + z * 20 + 9, 3) - .5) * .12, ch = smooth(-.2, -.06, y + n) * smooth(.13, .0, z + n * .5), be = smooth(-.01, -.09, z) * .35; return [mixc(mixc(C.body, C.cream, be * .5), C.cream, ch), 1.15 + (y < -.35 ? .3 : 0)]; });
  const parts = [g], fur = (g, c = C.body, l = 1) => paint(g, () => [c, l]);
  for (const m of [1, -1]) { parts.push(fur(ell(.05, .046, .052, m * .112, -.068, .004, 14, 10), C.cream, 1)); }
  for (const m of [1, -1]) { const top = (x, y, z) => [mixc(C.cream, C.body, smooth(.0, .06, z)), 1]; parts.push(paint(ell(.092, .046, .058, m * .068, -.045, .004, 14, 10, [0, 0, m * -.42]), top), paint(ell(.044, .1, .058, m * .088, -.135, .012, 14, 10, [0, 0, m * .1]), (x, y, z) => [mixc(C.cream, C.body, Math.max(smooth(-.02, .05, z), smooth(-.12, -.2, y))), 1]), fur(ell(.078, .078, .085, m * .062, -.375, .004, 14, 10), C.body, 1.1)); }
  parts.push(paint(ell(.066, .088, .068, 0, .008, .006, 16, 12), (x, y, z) => [mixc(C.cream, C.body, smooth(-.045, -.005, z)), 1])); return merge(parts);
}
// Thigh and shin run along +Z from their joint; the foot sits at the ankle, toes towards -Z
const THIGH = .187, SHIN = .193;
function legGeos() {
  const shin = mixc(C.body, C.dark, .6), foot = [paint(ell(.024, .014, .058, 0, -.007, -.035, 16, 10), () => [C.hand, .1])];
  for (let t = 0; t < 4; t++) foot.push(...limb([[-.017 + t * .012, -.007, -.085, .0078], [-.021 + t * .014, -.003, -.107, .0072], [-.023 + t * .0155, -.015, -.125, .005]], 7, 3, () => [C.hand, 0], 6, 5, false)); foot.push(...limb([[-.023, -.007, -.03, .009], [-.045, -.007, -.055, .006]], 7, 3, () => [C.hand, 0], 6, 5, false), paint(ell(.0235, .02, .026, 0, 0, 0, 14, 10), () => [mixc(C.body, C.dark, .8), .4]));
  return { thigh: merge([...limb([[0, 0, -.012, .066], [0, 0, .03, .074], [0, 0, .11, .065], [0, 0, THIGH, .052]], 14, 3, () => [C.body, 1], 14, 10)]), shin: merge(limb([[0, 0, 0, .05], [0, 0, .09, .039], [0, 0, SHIN, .026]], 14, 4, (x, y, z) => [mixc(C.body, shin, smooth(-.02, .06, z)), 1 - .25 * smooth(0, .1, z)], 12, 9)), foot: merge(foot) };
}
const tailGeo = () => { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = Math.max(0, t - .5) * 2 * 5.2, r = .085 * (1 - Math.max(0, t - .5) * .9); pts.push(t < .5 ? [0, -.4 + .16 * Math.sin(t * 3.1), .08 + t * .78, .026 - t * .008] : [0, -.24 + r - r * Math.cos(a), .47 + r * Math.sin(a), .022 - (t - .5) * .024]); } return merge(limb(pts, 12, 3, (x, y, z) => [mixc(C.body, C.dark, smooth(.2, .5, z)), .95])); };
const armGeo = (rs, r0, r1, L, c0, c1) => merge(limb([[0, 0, 0, rs], [0, 0, L * .22, r0], [0, 0, L * .6, lerp(r0, r1, .5)], [0, 0, L, r1]], 14, 4, (x, y, z) => [mixc(c0, c1, smooth(L * .15, L * .75, z)), 1], 14, 10));
// Right hand: fingers along -Z, palm faces -X, thumb up
function handPose(cl) {
  const parts = [], add = (g, c = C.hand, f = 0) => parts.push(paint(g, () => [c, f]));
  parts.push(paint(ell(.0175, .035, .042, 0, 0, -.008, 20, 14), (x, y, z) => [x < -.006 ? mixc(C.hand, C.pink, .6) : C.hand, x > .002 ? .45 * smooth(-.045, .02, z) : 0])); const lim = (p, n, k, c = C.hand, f = 0) => parts.push(...limb(p, n, k, () => [c, f], 8, 6, false)); lim([[0, 0, .008, .021], [0, 0, .03, .0225], [0, 0, .056, .0225]], 12, 2, C.dark, .6);
  for (let k = 0; k < 4; k++) { const y = .024 - k * .0165, L = [.047, .053, .05, .04][k]; let p = [0, y, -.042], a = .12 + cl * .75; const pts = [[...p, .0092]], sg = [.5, .32, .26]; for (let s = 0; s < 3; s++) { p = [p[0] - Math.sin(a) * L * sg[s] * 1.55, p[1] + (1.5 - k) * .0022 * (1 - cl), p[2] - Math.cos(a) * L * sg[s] * 1.55]; pts.push([...p, [.0088, .0078, .0052][s]]); a += .14 + cl * 1.15; } lim(pts, 8, 3); const e = pts[3], nail = ell(.0025, .0042, .0055, e[0] + .0035 * (1 - cl), e[1], e[2] + .003, 8, 6); add(nail, [.05, .035, .03]); }
  lim([[-.004, .024, -.002, .0115], [-.012 - cl * .012, .045 - cl * .01, -.022, .0098], [-.016 - cl * .02, .052 - cl * .022, -.046, .0062]], 9, 4); return merge(parts);
}
const handGeo = () => { const a = handPose(0), b = handPose(1); a.morphAttributes.position = [b.attributes.position]; a.morphAttributes.normal = [b.attributes.normal]; return a; };
// how wide (a) and deep (b) the body is at a height, and how far its middle sits back (c)
const girth = y => { const t = clamp((y + .235) / .235, -.99, .99), k = (.82 + .2 * smooth(.3, -.75, t) + .14 * Math.exp(-(((t - .45) / .28) ** 2))) * Math.sqrt(1 - t * t); return [.145 * k, .118 * k, .02 * t * t]; };
const onBody = (x, y, back, off) => { const [a, b, c] = girth(y); return [x, y, (back ? 1 : -1) * (b + off) * Math.sqrt(Math.max(.02, 1 - (x / (a + off)) ** 2)) + c]; };
function gearGeo() {
  const L = [], w = 0xffffff, d = 0x15171a, s = 0x888c90, BY = -.24, off = .005, [a, b, c] = girth(BY), ring = Array.from({ length: 25 }, (_, i) => { const t = i / 24 * 6.28319 + 1.5708; return [Math.cos(t) * (a + off), BY, Math.sin(t) * (b + off) + c, .0125]; }); L.push([tube(ring, 9, 3), null, w]);
  for (const m of [1, -1]) { const x = m * .074, p = (y, k, o = off) => [...onBody(x, y, k, o), .0115]; L.push([tube([p(BY, 0), p(-.18, 0), p(-.115, 0), [x, -.052, -.071, .0115], [x, -.004, -.05, .0115], [x, .012, .002, .0115], [x, -.004, .058, .0115], [x, -.052, .08, .0115], p(-.115, 1), p(-.18, 1), p(BY, 1)], 9, 5), null, w]); for (const k of [0, 1]) L.push([new THREE.BoxGeometry(.03, .032, .014), M(...onBody(x, BY, k, off + .008)), 0xb9bdc2]);
    L.push([new THREE.CapsuleGeometry(.04, .17, 8, 20), M(m * .042, -.165, .151), w], [new THREE.CylinderGeometry(.015, .021, .035, 14), M(m * .042, -.034, .151), s], [new THREE.CylinderGeometry(.009, .009, .034, 12).rotateX(Math.PI / 2), M(m * .042, -.018, .163), d]); for (const y of [-.11, -.215]) L.push([new THREE.CylinderGeometry(.0418, .0418, .012, 22), M(m * .042, y, .151), d]); }
  L.push([new THREE.CylinderGeometry(.008, .008, .084, 10).rotateZ(Math.PI / 2), M(0, -.03, .151), s], [new THREE.BoxGeometry(.12, .15, .045), M(0, -.165, .112), d], [new THREE.BoxGeometry(.05, .036, .016), M(...onBody(0, BY, 0, off + .008)), 0xb9bdc2]);
  L.push([tube([[.05, -.024, .158, .007], [.092, .03, .118, .007], [.108, .03, .03, .007], [.1, .0, -.055, .007], [.06, -.055, -.09, .0075], [.03, -.082, -.088, .008]], 9, 6), null, d], [new THREE.SphereGeometry(.009, 10, 8), M(.05, -.024, .158), d], [new THREE.CylinderGeometry(.021, .023, .02, 22).rotateX(Math.PI / 2), M(.024, -.088, -.09, .25), d], [new THREE.CylinderGeometry(.013, .013, .004, 18).rotateX(Math.PI / 2), M(.024, -.0905, -.1015, .25), s]); return mergeGeos(L);
}

let G; const geos = () => G || (G = { head: headGeo(), torso: torsoGeo(), tail: tailGeo(), up: armGeo(.053, .047, .038, .29, C.cream, C.body), fore: armGeo(.0385, .038, .0225, .3, C.body, C.dark), hand: handGeo(), gear: gearGeo(), ...legGeos() });
const furMat = (len) => std({ vertexColors: true, roughness: .82, side: THREE.DoubleSide }, {
  key: 'fur', uniforms: { uFur: { value: len } }, vertPars: 'attribute float fur; attribute float layer; uniform float uFur; varying float vL; varying float vF; varying vec3 vB;',
  vert: 'vL=layer; vF=fur; vB=position; transformed+=objectNormal*uFur*fur*layer; transformed.y-=uFur*fur*layer*layer*.55; transformed.x+=sin(uTime*2.+position.y*30.)*.0012*layer*fur;',
  fragPars: 'varying float vL; varying float vF; varying vec3 vB; float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }',
  frag: `if(vL>.01){ if(vF<.05) discard; vec3 q=vB*430.,c=floor(q); float r=h3(c),d=length(fract(q)-.5); if(r<vL*.82||d>.78*(1.-vL*.75)) discard; diffuseColor.rgb*=(.55+.75*vL)*(.8+.4*r); } else if(vF>.05) diffuseColor.rgb*=.62;
   { float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.); diffuseColor.rgb*=1.+rim*.8; }` });
let mats; const materials = () => mats || (mats = { fur: furMat(.013), short: furMat(.008) });
function shells(geo, mat, n) { const g = new THREE.BufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); if (geo.morphAttributes.position) g.morphAttributes = geo.morphAttributes; g.setAttribute('layer', new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i / Math.max(1, n)), 1)); const m = new THREE.InstancedMesh(g, mat, n), I = new THREE.Matrix4(); for (let i = 0; i < n; i++) m.setMatrixAt(i, I); m.frustumCulled = false; return m; }

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), el = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), eu = new THREE.Euler();
export class Monkey {
  constructor(rgb, { n = 9, self = false, wear = 0, legs = true } = {}) {
    const g = geos(), m = materials(); this.group = new THREE.Group(); this.n = n; this.meshes = [];
    const mk = (geo, mat, k = n) => { const o = shells(geo, mat, k); this.meshes.push(o); this.group.add(o); return o; };
    this.head = mk(g.head, m.fur); this.torso = new THREE.Group(); this.group.add(this.torso); const t = mk(g.torso, m.fur); this.torso.add(t); this.tail = mk(g.tail, m.fur); this.torso.add(this.tail);
    this.leg = [-1, 1].map(s => { const l = { s, thigh: mk(g.thigh, m.fur), shin: mk(g.shin, m.fur), foot: mk(g.foot, m.short) }; this.torso.add(l.thigh, l.shin, l.foot); if (s < 0) l.foot.scale.x = -1; return l; }); this.kick = 0; this.kp = 0; this.legs(legs); this.gearMat = std({ vertexColors: true, roughness: .38, metalness: .25 }); this.torso.add(new THREE.Mesh(g.gear, this.gearMat)); this.color(rgb);
    this.arm = [-1, 1].map(s => { const h = shells(g.hand, m.short, Math.min(n, 5)); h.morphTargetInfluences = [0]; this.meshes.push(h); const hg = new THREE.Group(); hg.add(h); if (s < 0) h.scale.x = -1; this.group.add(hg); return { s, up: mk(g.up, m.fur), fore: mk(g.fore, m.fur), hand: hg, hm: h }; });
    this.face = new THREE.Group(); this.group.add(this.face); this.wear = dress(this.face, this.torso, self); this.wear(wear); this.self = self; if (self) this.head.visible = false; this.yaw = 0; this.pitch = 0; this.t = Math.random() * 9;
  }
  color(rgb) { this.gearMat.color.setRGB(...rgb.map(c => .04 + (c / 9) ** 1.6 * .9)); }
  legs(on) { for (const l of this.leg) l.thigh.visible = l.shin.visible = l.foot.visible = on; this.hasLegs = on; }
  // folded under when sitting; an alternating flutter from the hips when swimming, faster the faster you go
  poseLegs(swim, dt) {
    if (!this.hasLegs) return; this.kick += ((swim > .05 ? 1 : 0) - this.kick) * Math.min(1, dt * 5); this.kp += dt * (3.2 + swim * 9); const w = .22 + swim * .3;
    for (const l of this.leg) { const s = l.s, ph = this.kp + (s > 0 ? Math.PI : 0), a = Math.sin(ph) * w + .06, b = a - .16 - w * (.55 + .55 * Math.sin(ph - 1.25)), hip = v1.set(s * .072, -.38, .012);
      const k = v2.set(s * .078, .035, -.167).lerp(v3.set(s * .02, -Math.cos(a) * THIGH, -Math.sin(a) * THIGH), this.kick).setLength(THIGH); l.thigh.position.copy(hip); l.thigh.quaternion.setFromUnitVectors(Z, el.copy(k).normalize()); const knee = hip.add(k);
      const c = v2.set(-s * .003, -.146, .126).lerp(v3.set(0, -Math.cos(b) * SHIN, -Math.sin(b) * SHIN), this.kick).setLength(SHIN); l.shin.position.copy(knee); l.shin.quaternion.setFromUnitVectors(Z, el.copy(c).normalize()); l.foot.position.copy(knee).add(c); const pt = this.kick * (1.25 - b + .25 * Math.sin(ph - 1.9)); l.foot.rotation.set(-pt, 0, 0); }
  }
  lod(d) { const k = d < 3 ? this.n : d < 8 ? 5 : d < 16 ? 2 : 1; for (const m of this.meshes) m.count = Math.min(k, m.instanceMatrix.count); }
  // pose: {p:Vector3,q:Quaternion, l:{p,q,c}, r:{p,q,c}, swim:0..1}
  update(o, dt) {
    this.t += dt; this.head.position.copy(o.p); this.head.quaternion.copy(o.q); this.wear.helmet(o.p.y < -.05); this.face.position.copy(o.p); this.face.quaternion.copy(o.q); v1.set(0, 0, -1).applyQuaternion(o.q); const up = v2.set(0, 1, 0).applyQuaternion(o.q);
    const fy = Math.abs(v1.y) > .85 ? Math.atan2(up.x * Math.sign(v1.y), up.z * Math.sign(v1.y)) : Math.atan2(-v1.x, -v1.z); let d = fy - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 7); const tp = (o.swim || 0) * -1.05; this.pitch += (tp - this.pitch) * Math.min(1, dt * 3);
    this.torso.position.copy(o.p).add(v3.set(0, -.085, .045).applyQuaternion(o.q)); if (this.self) this.torso.position.add(v3.set(Math.sin(this.yaw) * .07, -.07, Math.cos(this.yaw) * .07)); eu.set(this.pitch, this.yaw, 0, 'YXZ'); this.torso.quaternion.setFromEuler(eu); this.tail.rotation.set(Math.sin(this.t * 1.1) * .08, Math.sin(this.t * .8) * .22, 0);
    this.poseLegs(o.swim || 0, dt);
    [o.l, o.r].forEach((h, i) => { const a = this.arm[i]; a.hand.position.copy(h.p); a.hand.quaternion.copy(h.q); a.hm.morphTargetInfluences[0] += ((h.c || 0) - a.hm.morphTargetInfluences[0]) * Math.min(1, dt * 14);
      const sh = v1.set(a.s * .13, -.075, 0).applyQuaternion(this.torso.quaternion).add(this.torso.position), wr = v2.set(0, 0, .055).applyQuaternion(h.q).add(h.p), D = sh.distanceTo(wr), k = Math.max(1, D / .575), A = .29 * k, B = .3 * k, x = (A * A - B * B + D * D) / (2 * D || 1), y = Math.sqrt(Math.max(0, A * A - x * x));
      const dir = v3.copy(wr).sub(sh).divideScalar(D || 1); el.set(a.s * .75, -.5, .55).applyQuaternion(this.torso.quaternion); el.addScaledVector(dir, -el.dot(dir)).normalize().multiplyScalar(y).add(sh).addScaledVector(dir, x);
      a.up.position.copy(sh); a.up.quaternion.setFromUnitVectors(Z, dir.copy(el).sub(sh).normalize()); a.up.scale.z = k; a.fore.position.copy(el); a.fore.quaternion.setFromUnitVectors(Z, dir.copy(wr).sub(el).normalize()); a.fore.scale.z = k; });
  }
  dispose() { this.group.removeFromParent(); this.gearMat.dispose(); for (const m of this.meshes) m.dispose(); }
}
export function label(text, color = '#fff') { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); let fs = 58; do x.font = `700 ${fs}px "Chakra Petch",sans-serif`; while (x.measureText(text).width > 490 && (fs -= 2) > 20); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = 'rgba(0,0,0,.7)'; x.strokeText(text, 256, 48); x.fillStyle = color; x.fillText(text, 256, 48); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(.64, .12, 1); return s; }
