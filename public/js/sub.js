// The submarine: hull, cockpit, brick-by-brick rebuild and explosion. Driving lives in main.js.
// Local space: origin at the pilot's head, nose towards -Z.
import * as THREE from '../lib/three.module.min.js';
import { std, mergeGeos, makeMaps, tube, M, clamp, lerp, smooth, rng, fbm } from './util.js?v=e58696f903';
import { curve } from './fishgeo.js?v=e58696f903';

export const PAINTS = [['Yellow', 0xf2b01e], ['Orange', 0xe2571e], ['Red', 0xc41f2a], ['Pink', 0xf078b4], ['Purple', 0x6b3fb8], ['Blue', 0x1f63c9], ['Teal', 0x18a39b], ['Green', 0x3f9a3a], ['White', 0xe9ece8], ['Black', 0x1b1e22]];
export const SEATS = [[-.64, -.06, .1], [.64, -.06, .1]]; // passengers, either side of the pilot
export const HULL = 100, RESPAWN = 5, BUILD = 4.2;
export const YEL = 0xf2b01e, ORG = 0xe2571e; const DRK = 0x23292d, GRY = 0xaab3b7;
const CY = -.12, rear = curve([[.28, 1.1], [.7, 1.14], [1.3, 1.02], [2, .72], [2.7, .34], [3, .12]]);
export const panels = makeMaps(256, 256, (u, v) => { const px = Math.min((u * 4) % 1, 1 - (u * 4) % 1), py = Math.min((v * 3) % 1, 1 - (v * 3) % 1), s = Math.min(smooth(0, .03, px), smooth(0, .03, py)), riv = smooth(.03, .015, Math.hypot(((u * 24) % 1 - .5) / 6, py - .07)), n = fbm(u * 6, v * 6, 4, 6), c = .95 - (1 - s) * .5 - (n > .62 ? (n - .62) * 1.3 : 0); return [c, c, c, 0, s + riv * .6 + n * .1]; }, { repeat: true });

let G; function parts() {
  if (G) return G; const L = [], add = (g, m, c) => L.push([g, m, c]);
  const pts = [[1.06, .26]]; for (let i = 0; i <= 26; i++) { const z = .28 + i / 26 * 2.72; pts.push([rear(z)[0], z]); } pts.push([.001, 3.02]);
  add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 56).rotateX(Math.PI / 2), M(0, CY, 0), YEL);
  add(new THREE.CylinderGeometry(1.155, 1.155, .16, 60, 1, true).rotateX(Math.PI / 2), M(0, CY, 1.02), ORG);
  for (const z of [.2, .32]) add(new THREE.TorusGeometry(1.1, .055, 12, 64), M(0, CY, z), DRK); for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10; add(new THREE.CylinderGeometry(.022, .022, .05, 6).rotateX(Math.PI / 2), M(Math.cos(a) * 1.1, CY + Math.sin(a) * 1.1, .14), GRY); }
  // dome ribs, bulkhead, seat, floor, console
  for (const a of [-.62, .62]) { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI * .94 + .1; p.push([Math.sin(a) * Math.sin(t) * 1.08, CY + Math.cos(t) * 1.08, .16 - Math.cos(a) * Math.sin(t) * 1.13, .017]); } add(tube(p, 7, 3), null, DRK); }
  add(new THREE.CircleGeometry(1.06, 48), M(0, CY, .3, 0, Math.PI), 0x39434a); for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(.2, .13, .05), M(-.72 + (i % 3) * .72, .42 - (i / 3 | 0) * .26, .27), [0x56636b, 0x2f3a40, 0x6d4a2c][i % 3]);
  add(new THREE.CylinderGeometry(.86, .74, .06, 40), M(0, -.86, -.12), DRK); add(new THREE.BoxGeometry(.56, .12, .5), M(0, -.66, .02), 0x8a3a1c); add(new THREE.BoxGeometry(.56, .62, .12), M(0, -.32, .23, -.1), 0x8a3a1c);
  add(new THREE.BoxGeometry(.74, .16, .2), M(0, -.52, -.8, .5), DRK); add(new THREE.CylinderGeometry(.05, .08, .4, 12), M(0, -.72, -.78), GRY);
  for (const m of [1, -1]) { add(new THREE.BoxGeometry(.12, .07, .36), M(m * .4, -.44, -.2), DRK); add(new THREE.CylinderGeometry(.013, .017, .17, 10), M(m * .4, -.34, -.36, -.25), GRY); add(new THREE.SphereGeometry(.036, 14, 10), M(m * .4, -.25, -.385), ORG); for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(.012, .012, .02, 8), M(m * (.2 + i * .045), -.43, -.77, .5), [0xd8362a, 0x53d6e8, 0xf2cf62, 0x5fd3a4][i]); }
  for (const m of [1, -1]) { add(new THREE.BoxGeometry(.34, .09, .36), M(m * .64, -.64, .08), 0x8a3a1c); add(new THREE.BoxGeometry(.34, .42, .08), M(m * .64, -.42, .25, -.1), 0x8a3a1c); }
  // pontoons, struts, skids, thruster shrouds
  for (const m of [1, -1]) { add(new THREE.CapsuleGeometry(.29, 2.3, 10, 26).rotateX(Math.PI / 2), M(m * 1.12, -.78, .95), YEL); for (const z of [.1, 1.8]) { add(new THREE.CylinderGeometry(.297, .297, .1, 26, 1, true).rotateX(Math.PI / 2), M(m * 1.12, -.78, z), ORG); add(tube([[m * .8, -.62, z, .07], [m * 1.02, -.74, z, .07]], 8, 2), null, DRK); } add(tube([[m * 1.0, -1.05, -.35, .035], [m * 1.0, -1.18, -.1, .035], [m * 1.0, -1.18, 1.9, .035], [m * 1.0, -1.05, 2.15, .035]], 8, 5), null, DRK);
    add(new THREE.TorusGeometry(.3, .055, 10, 34), M(m * 1.12, -.1, 1.75), DRK); add(new THREE.CylinderGeometry(.31, .28, .34, 34, 1, true).rotateX(Math.PI / 2), M(m * 1.12, -.1, 1.9), ORG); add(new THREE.CapsuleGeometry(.09, .3, 6, 14).rotateX(Math.PI / 2), M(m * 1.12, -.1, 1.72), GRY); add(tube([[m * .85, -.1, 1.7, .06], [m * 1.12, -.1, 1.7, .05]], 8, 2), null, DRK); for (const a of [0, 1.57]) add(new THREE.BoxGeometry(.58, .02, .05), M(m * 1.12, -.1, 1.62, 0, 0, a), DRK);
    // folded claw arms
    add(tube([[m * .72, -.86, .1, .06], [m * .86, -.98, -.5, .055], [m * .66, -1.0, -1.02, .045]], 9, 5), null, GRY); add(new THREE.SphereGeometry(.08, 14, 10), M(m * .86, -.98, -.5), ORG); for (const s of [1, -1]) add(tube([[m * .66, -1, -1.02, .03], [m * .66 + s * .09, -1, -1.14, .026], [m * .66 + s * .025, -1, -1.27, .009]], 7, 4), null, DRK); }
  // hatch tower, lamp bar, tail fins
  add(new THREE.CylinderGeometry(.42, .52, .42, 34), M(0, 1.1, .85), YEL); add(new THREE.CylinderGeometry(.46, .46, .07, 34), M(0, 1.33, .85), ORG); add(new THREE.TorusGeometry(.17, .024, 8, 24), M(0, 1.42, .85, Math.PI / 2), GRY); add(new THREE.BoxGeometry(.32, .03, .03), M(0, 1.41, .85), GRY); add(new THREE.CylinderGeometry(.03, .04, .75, 10), M(.2, 1.6, 1.1), GRY); add(new THREE.CylinderGeometry(.045, .045, .16, 12).rotateX(Math.PI / 2), M(.2, 1.98, 1.05), DRK);
  add(tube([[-.8, .98, .16, .035], [0, 1.16, .12, .035], [.8, .98, .16, .035]], 8, 6), null, DRK); for (const x of [-.62, -.22, .22, .62]) add(new THREE.CylinderGeometry(.115, .075, .18, 20).rotateX(-Math.PI / 2), M(x, 1.14 - x * x * .25, .04), DRK);
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(.95, 0); fin.lineTo(1.05, .72); fin.lineTo(.6, .72); fin.closePath(); const fg = new THREE.ExtrudeGeometry(fin, { depth: .06, bevelEnabled: true, bevelSize: .02, bevelThickness: .015, bevelSegments: 2 }); for (const a of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) add(fg, new THREE.Matrix4().makeTranslation(0, CY, 0).multiply(new THREE.Matrix4().makeRotationZ(a)).multiply(M(.03, .32, 2.0, 0, -Math.PI / 2)), a ? YEL : ORG);
  const lamps = mergeGeos([-.62, -.22, .22, .62].map(x => [new THREE.CircleGeometry(.1, 20), M(x, 1.14 - x * x * .25, -.055, 0, Math.PI)]));
  const prop = mergeGeos([[new THREE.SphereGeometry(.07, 14, 10), null, ORG], ...[0, 1, 2, 3].map(i => [new THREE.BoxGeometry(.075, .24, .014), new THREE.Matrix4().makeRotationZ(i * Math.PI / 2).multiply(M(0, .14, 0, 0, .6)), GRY])]);
  const dome = new THREE.SphereGeometry(1.1, 56, 36, 0, Math.PI * 2, 0, 1.63).rotateX(-Math.PI / 2);
  return G = { body: mergeGeos(L), lamps, prop, dome, ...bricks() };
}
// Toy bricks that fill the same silhouette
function bricks() {
  const sx = .3, sy = .24, cap = (x, y, z, cx, cy, z0, z1, r) => Math.hypot(x - cx, y - cy, z - clamp(z, z0, z1)) < r;
  const kind = (x, y, z) => { if (z < .25 && Math.hypot(x, y - CY, z - .1) < 1.12) return 4; if (z >= .25 && z < 3 && Math.hypot(x, y - CY) < rear(z)[0]) return Math.abs(z - 1.02) < .16 ? 2 : 1; for (const m of [1, -1]) { if (cap(x, y, z, m * 1.12, -.78, -.2, 2.1, .33)) return 1; if (cap(x, y, z, m * 1.12, -.1, 1.75, 2, .3)) return 2; } if (y > .9 && y < 1.4 && Math.hypot(x, z - .85) < .5) return y > 1.2 ? 2 : 1; if (z > 2.1 && z < 3 && ((Math.abs(x) < .16 && y > .1 && y < .95) || (Math.abs(y - CY) < .13 && Math.abs(x) < 1.0))) return 3; return 0; };
  const cells = [], q = rng(9); for (let j = -6; j <= 7; j++) for (let k = -5; k <= 11; k++) for (let i = -5; i <= 5; i++) { const x = i * sx, y = j * sy, z = k * sx, c = kind(x, y, z); if (c && !(kind(x + sx, y, z) && kind(x - sx, y, z) && kind(x, y + sy, z) && kind(x, y - sy, z) && kind(x, y, z + sx) && kind(x, y, z - sx))) cells.push({ x, y, z, c, o: j + q() * 1.6 }); }
  cells.sort((a, b) => a.o - b.o); const L = [[new THREE.BoxGeometry(sx * .975, sy * .97, sx * .975), null, 0xffffff]]; for (const a of [-1, 1]) for (const b of [-1, 1]) L.push([new THREE.CylinderGeometry(.045, .045, .045, 10), M(a * .073, sy / 2 + .02, b * .073), 0xffffff]); return { cells, brick: mergeGeos(L) };
}
let mats; const M_ = () => mats || (mats = {
  dome: std({ color: 0xd6f1ff, transparent: true, opacity: 1, roughness: .04, side: THREE.DoubleSide, depthWrite: false }, { key: 'dome', frag: 'diffuseColor.a=.035+.5*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.5);' }), brick: std({ vertexColors: true, roughness: .24 })
});
// The merged hull marks its two paint colours; the shader swaps them for the owner's choice
export const lin = h => { const c = new THREE.Color(h); return `vec3(${[c.r, c.g, c.b].map(x => x.toFixed(5)).join()})`; };
const painted = (o, u) => std({ vertexColors: true, side: THREE.DoubleSide, ...o }, { key: 'subpaint' + !!o.map, uniforms: u, fragPars: 'uniform vec3 uPA,uPB;', frag: `{ vec3 k=diffuseColor.rgb/max(vColor,vec3(1e-4)); if(distance(vColor,${lin(YEL)})<.02) diffuseColor.rgb=k*uPA; else if(distance(vColor,${lin(ORG)})<.02) diffuseColor.rgb=k*uPB; }` });
const COLS = [0, YEL, ORG, 0x2f363b, 0x7fd0ee].map(c => new THREE.Color(c));

// Just the vehicle, also used for other players' subs
export class SubModel {
  constructor() { const g = parts(), m = M_(); this.group = new THREE.Group(); this.u = { uPA: { value: new THREE.Color(YEL) }, uPB: { value: new THREE.Color(ORG) } }; this.mats = [painted({ map: panels.map, normalMap: panels.normalMap, roughness: .36, metalness: .18 }, this.u), painted({ roughness: .35, metalness: .4 }, this.u)]; this.body = new THREE.Mesh(g.body, this.mats[0]); this.lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2d0, side: THREE.DoubleSide }); this.group.add(this.body, new THREE.Mesh(g.lamps, this.lampMat)); this.props = [1, -1].map(s => { const p = new THREE.Mesh(g.prop, this.mats[1]); p.position.set(s * 1.12, -.1, 1.93); this.group.add(p); return p; }); this.dome = new THREE.Mesh(g.dome, m.dome); this.dome.position.set(0, CY, .2); this.dome.renderOrder = 9; this.group.add(this.dome); this.spin = 0; }
  set(p, yaw, pitch, dt, power, lamp) { this.group.position.copy(p); this.group.rotation.set(pitch, yaw, 0, 'YXZ'); this.spin += dt * (1.5 + power * 26); this.props[0].rotation.z = this.spin; this.props[1].rotation.z = -this.spin; this.lampMat.color.setRGB(...(lamp ? [3, 2.7, 2.1] : [.12, .12, .11])); }
  paint(p) { this.u.uPA.value.set(PAINTS[p[0]][1]); this.u.uPB.value.set(PAINTS[p[1]][1]); }
  dispose() { this.group.removeFromParent(); this.mats.forEach(m => m.dispose()); this.lampMat.dispose(); }
}
const v = new THREE.Vector3(), q = new THREE.Quaternion(), mt = new THREE.Matrix4(), sc = new THREE.Vector3(), e = new THREE.Euler(), axis = new THREE.Vector3();
// state: ready -> (hull hits 0) -> gone for 5 s -> building -> ready
export class Submarine {
  constructor(scene, dock, on) {
    this.on = on; this.dock = dock; this.p = dock.p.clone(); this.yaw = dock.yaw; this.pitch = 0; this.hull = HULL; this.state = 'ready'; this.t = 0; this.in = false; this.power = 0; this.model = new SubModel(); scene.add(this.model.group);
    const g = parts(); this.cells = g.cells.map((c, i) => { const r = rng(i * 7 + 3), s = 4 + r() * 6; return { ...c, d: new THREE.Vector3(c.x, c.y + .1, c.z - .8).normalize().multiplyScalar(s).add(new THREE.Vector3(r() - .5, r() * .8, r() - .5).multiplyScalar(3)), ax: new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), sp: (r() - .5) * 14, from: new THREE.Vector3((r() - .5) * 5, 2.5 + r() * 2.5, (r() - .5) * 5), hit: false }; });
    this.bricks = new THREE.InstancedMesh(g.brick, M_().brick, this.cells.length); this.cells.forEach((c, i) => { this.bricks.setMatrixAt(i, mt.identity()); this.bricks.setColorAt(i, COLS[c.c]); }); this.bricks.frustumCulled = false; this.bricks.visible = false; scene.add(this.bricks);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying float f; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); f=abs(dot(normalize(normalMatrix*normal),normalize(m.xyz))); gl_Position=projectionMatrix*m; }', fragmentShader: 'varying float f; uniform float k; void main(){ gl_FragColor=vec4(mix(vec3(1.,.25,.04),vec3(1.,.85,.5),f*(1.-k)),pow(f,1.4)*pow(1.-k,2.)); }' })); this.ball.visible = false; this.ball.renderOrder = 10; scene.add(this.ball);
  }
  paint(p) { this.model.paint(p); const C = [0, ...p.map(i => new THREE.Color(PAINTS[i][1]))]; this.cells.forEach((c, i) => { if (c.c === 1 || c.c === 2) this.bricks.setColorAt(i, C[c.c]); }); this.bricks.instanceColor.needsUpdate = true; }
  get rebuildIn() { return this.state === 'gone' ? Math.max(0, RESPAWN - this.t) : 0; }
  hit(n) { if (this.state !== 'ready') return false; this.hull = Math.max(0, this.hull - n); if (this.hull > 0) return false; this.explode(); return true; }
  explode() { this.state = 'gone'; this.t = 0; this.in = false; this.base = new THREE.Matrix4().compose(this.p, new THREE.Quaternion().setFromEuler(e.set(this.pitch, this.yaw, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)); this.bricks.matrixAutoUpdate = false; this.bricks.matrix.copy(this.base); this.bricks.matrixWorldNeedsUpdate = true; this.model.group.visible = false; this.bricks.visible = this.ball.visible = true; this.ball.position.copy(this.p); }
  rebuild() { this.state = 'building'; this.t = 0; this.in = false; this.p.copy(this.dock.p); this.yaw = this.dock.yaw; this.pitch = 0; this.hull = HULL; for (const c of this.cells) c.hit = false; this.bricks.matrixAutoUpdate = false; this.bricks.matrix.compose(this.p, q.setFromEuler(e.set(0, this.yaw, 0, 'YXZ')), sc.setScalar(1)); this.bricks.matrixWorldNeedsUpdate = true; this.model.group.visible = false; this.ball.visible = false; this.bricks.visible = true; }
  update(dt, lamp) {
    this.t += dt; const N = this.cells.length, B = this.bricks;
    if (this.state === 'ready') { this.power += ((this.want || 0) - this.power) * Math.min(1, dt * 4); const w = 1 + .06 * Math.max(0, 1 - this.t / .35) * Math.sin(this.t * 30); this.model.group.scale.setScalar(w); this.model.set(this.p, this.yaw, this.pitch, dt, this.power, lamp); return; }
    if (this.state === 'gone') {
      const t = this.t, dr = (1 - Math.exp(-t * 1.7)) / 1.7, k = smooth(4.4, 2.6, t); for (let i = 0; i < N; i++) { const c = this.cells[i]; v.set(c.x, c.y, c.z).addScaledVector(c.d, dr); v.y -= t * t * .1; mt.compose(v, q.setFromAxisAngle(c.ax, c.sp * dr), sc.setScalar(Math.max(.0001, k))); B.setMatrixAt(i, mt); } B.instanceMatrix.needsUpdate = true; B.visible = t < 4.4;
      const b = clamp(t / .9); this.ball.visible = b < 1; this.ball.scale.setScalar(.6 + Math.pow(b, .4) * 5.5); this.ball.material.uniforms.k.value = b; if (t >= RESPAWN) { this.rebuild(); this.on('build'); } return;
    }
    let clicks = 0; for (let i = 0; i < N; i++) { const c = this.cells[i], k = clamp((this.t - i / N * (BUILD - .75)) / .42), u = 1 - Math.pow(1 - k, 3), drop = k < 1 ? Math.sin(k * Math.PI) * .12 : 0; if (k >= 1 && !c.hit) { c.hit = true; clicks++; } v.set(c.x + c.from.x * (1 - u), c.y + c.from.y * (1 - u) + drop, c.z + c.from.z * (1 - u)); mt.compose(v, q.setFromAxisAngle(c.ax, (1 - u) * 5), sc.setScalar(Math.max(.0001, Math.min(1, k * 4)))); B.setMatrixAt(i, mt); }
    B.instanceMatrix.needsUpdate = true; if (clicks) this.on('click', this.t / BUILD); if (this.t >= BUILD) { this.state = 'ready'; this.t = 0; B.visible = false; this.model.group.visible = true; this.on('built'); }
  }
}
