// The big tank at the back of the pod. Every species you have banked lives in it, shrunk to fit.
import * as THREE from '../lib/three.module.min.js';
import { std, mergeGeos, M, tube, rng, clamp, lerp } from './util.js?v=c5aa469595';
import { S } from './state.js?v=c5aa469595';
import { SPECIES } from './species.js?v=c5aa469595';
import { label } from './monkey.js?v=c5aa469595';
import { boxSolid } from './world.js?v=c5aa469595';

const W = 4.1, H = 1.62, D = 1.12, Y0 = .36; // inside measurements
const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(), Y = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
export class Aquarium {
  constructor(scene, o) {
    const g = this.group = new THREE.Group(); g.position.copy(o); scene.add(g); this.o = o; this.live = new Map(); const R = rng(41), L = [], DK = 0x23292d, OR = 0xe2571e;
    L.push([new THREE.BoxGeometry(W + .14, Y0, D + .1), M(0, Y0 / 2, 0), DK], [new THREE.BoxGeometry(W + .18, .05, D + .14), M(0, Y0, 0), OR], [new THREE.BoxGeometry(W + .18, .14, D + .14), M(0, Y0 + H + .08, 0), DK], [new THREE.BoxGeometry(W + .19, .03, D + .15), M(0, Y0 + H + .02, 0), OR]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) L.push([new THREE.BoxGeometry(.05, H, .05), M(x * (W / 2 + .03), Y0 + H / 2, z * (D / 2 + .02)), DK]);
    const sand = new THREE.PlaneGeometry(W, D, 60, 18).rotateX(-Math.PI / 2), P = sand.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, .07 + .035 * Math.sin(P.getX(i) * 4 + P.getZ(i) * 3) + .012 * Math.sin(P.getX(i) * 31) * Math.sin(P.getZ(i) * 27)); sand.computeVertexNormals(); L.push([sand, M(0, Y0, 0), 0xcdb98f]);
    for (let i = 0; i < 15; i++) { const s = .06 + R() * R() * .22, r = new THREE.IcosahedronGeometry(s, 3), p = r.attributes.position; for (let k = 0; k < p.count; k++) { const n = 1 + .22 * Math.sin(p.getX(k) * 23 + i) * Math.cos(p.getY(k) * 19 + p.getZ(k) * 21); p.setXYZ(k, p.getX(k) * n, p.getY(k) * n * .75, p.getZ(k) * n); } r.computeVertexNormals(); L.push([r, M((R() - .5) * (W - .5), Y0 + .08, D * (.12 + R() * .28)), [0x59636a, 0x6d6a60, 0x47545a][i % 3]]); }
    for (let i = 0; i < 70; i++) { const c = Math.floor(R() * 9), x = (c / 8 - .5) * (W - .5) + (R() - .5) * .22, z = D * (-.1 + R() * .5), h = .25 + R() * .75, l = (R() - .5) * .22; L.push([tube([[x, Y0 + .05, z, .009], [x + l * .3, Y0 + .05 + h * .5, z, .012], [x + l, Y0 + .05 + h, z + l * .3, .002]], 4, 3), null, [0x3f8a35, 0x2c6d3a, 0x8b3b3f, 0x6d9a3a][c % 4]]); }
    const m = new THREE.Mesh(mergeGeos(L), std({ vertexColors: true, roughness: .7 })); m.receiveShadow = true; g.add(m);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor=vec4(mix(vec3(.01,.09,.14),vec3(.1,.5,.56),pow(u.y,1.4)),1.);\n#include <colorspace_fragment>\n}' })); back.rotation.y = Math.PI; back.position.set(0, Y0 + H / 2, D / 2); g.add(back);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(W * .94, .015, .3), new THREE.MeshBasicMaterial({ color: 0xe9fbff })); lamp.position.set(0, Y0 + H, -.1); g.add(lamp);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(W + .02, H, D), std({ color: 0x9fe6ee, transparent: true, opacity: 1, roughness: .05, depthWrite: false }, { key: 'tank', frag: 'diffuseColor.a=.07+.35*pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);' })); glass.position.y = Y0 + H / 2; glass.renderOrder = 4; g.add(glass);
    boxSolid(o.x, o.y + 1.05, o.z, W / 2 + .08, 1.05, D / 2 + .07); this.sign = null; this.n = -1;
  }
  // give newly banked species a home
  sync(fauna) {
    const have = SPECIES.filter((s, i) => S.log[s.id] && s.kind !== 'land' && s.id !== 'qalupalik' && fauna.sp[i].L), key = have.length + ':' + Object.keys(S.gold).length; if (key === this.key) return; this.key = key;
    for (const [id, f] of this.live) if (!S.log[id]) { f.m.removeFromParent(); f.m.dispose(); this.live.delete(id); }
    for (const s of have) { let f = this.live.get(s.id); if (!f) { const src = fauna.sp.find(o => o.s === s).L[1].m, geo = new THREE.BufferGeometry(); geo.index = src.geometry.index; for (const k of ['position', 'normal', 'uv', 'aux']) geo.setAttribute(k, src.geometry.attributes[k]); const n = s.kind === 'school' || (s.groups && s.size < 1) ? 4 : 1, an = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); geo.setAttribute('anim', an); const m = new THREE.InstancedMesh(geo, src.material, n); m.frustumCulled = false; this.group.add(m); const r = rng(SPECIES.indexOf(s) * 31 + 7); f = { s, m, an, n, len: .12 + .095 * Math.sqrt(s.size), w: .16 + r() * .16, ph: r() * 6.28, y: r(), z: r(), d: r() > .5 ? 1 : -1 }; this.live.set(s.id, f); } f.gold = !!S.gold[s.id]; }
    this.sign?.removeFromParent(); this.sign = label(have.length ? `AQUARIUM  ${have.length} OF ${SPECIES.filter(s => s.kind !== 'land' && s.id !== 'qalupalik').length}` : 'BANK AN ANIMAL TO FILL THE TANK', '#ffc891'); this.sign.position.set(0, Y0 + H + .32, -D / 2); this.sign.scale.multiplyScalar(2.6); this.group.add(this.sign);
  }
  at(f, i, t, out) { const lag = i * .32, u = (t * f.w + f.ph) * f.d - lag * f.d, rx = W / 2 - f.len * .6 - .08, rz = Math.max(.02, D / 2 - f.len * .5 - .08), low = f.s.kind === 'bottom' || f.s.kind === 'hover', y = low ? .14 + f.len * .22 + .03 * Math.sin(u * 2) : lerp(.35, H - .22, f.y) + .1 * Math.sin(u * 1.7 + f.ph) + (i % 2 ? .05 : -.03) * (i ? 1 : 0); return out.set(Math.sin(u) * rx, Y0 + clamp(y, .14 + f.len * .1, H - .1), (Math.cos(u) * .8 + (f.z - .5) * .3 + (i ? Math.sin(i * 2.4) * .18 : 0)) * rz * .8 - .06); }
  update(dt, t, d) {
    this.group.visible = d < 45; const show = d < 13; for (const f of this.live.values()) { f.m.visible = show; if (!show) continue; for (let i = 0; i < f.n; i++) { this.at(f, i, t, a); this.at(f, i, t + .06, b).sub(a).normalize(); b.y *= .5; b.normalize(); X.crossVectors(UP, b).normalize(); Y.crossVectors(b, X); mt.makeBasis(X, Y, b); q.setFromRotationMatrix(mt); f.m.setMatrixAt(i, mt.compose(a, q, sc.setScalar(f.len))); f.an.setXYZW(i, t * (f.s.size > 4 ? 2 : 5) + i, .6, f.s.zone > 2 ? .12 : .05, f.y + (f.gold ? 2 : 0)); } f.m.instanceMatrix.needsUpdate = f.an.needsUpdate = true; }
  }
}
