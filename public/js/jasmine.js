// Jasmine Shoulder Bud: a small blue-grey staffy lying on the right shoulder, front paws hanging over.
// Built in "dog units", nose towards -Z, then shrunk. uv.x marks the moving part: 0 body, .5 head, 1 tail.
import * as THREE from '../lib/three.module.min.js';
import { mergeGeos, tube, M, clamp, lerp, smooth, fbm, std } from './util.js?v=b4532e0ed5';

const U = .0305, HEAD = [0, 1.28, -1.3], TAIL = [0, .1, 2.45];
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
const ell = (x, y, z, c, r) => { const X = (x - c[0]) / r[0], Y = (y - c[1]) / r[1], Z = (z - c[2]) / r[2], k = Math.hypot(X, Y, Z); return (k - 1) * Math.min(...r); };
const cap = (x, y, z, a, b, r) => { const d = b.map((q, i) => q - a[i]), p = [x - a[0], y - a[1], z - a[2]], t = clamp((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)); return Math.hypot(p[0] - d[0] * t, p[1] - d[1] * t, p[2] - d[2] * t) - r; };
// Wraps a sphere of vertices onto a smooth blend of shapes
function wrap(sdf, c, nu, nv, far = 3.2) {
  const g = new THREE.SphereGeometry(1, nu, nv), P = g.attributes.position, d = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { d.fromBufferAttribute(P, i); let t = far; for (let k = 0; k < 70; k++) { const s = sdf(c[0] + d.x * t, c[1] + d.y * t, c[2] + d.z * t); if (s < .0015) break; t -= s * .7; if (t < .05) break; } P.setXYZ(i, c[0] + d.x * t, c[1] + d.y * t, c[2] + d.z * t); }
  g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } return g;
}
const headS = (X, y, z) => { const x = Math.abs(X); let d = ell(x, y, z, [0, .14, .12], [.84, .74, .82]); d = smin(d, ell(x, y, z, [.5, -.2, .02], [.46, .5, .58]), .22); d = smin(d, ell(x, y, z, [0, -.2, -.9], [.53, .42, .74]), .2); d = smin(d, ell(x, y, z, [.25, -.4, -1.1], [.31, .3, .46]), .12); d = smin(d, ell(x, y, z, [0, -.6, -.78], [.38, .22, .56]), .14); d = smin(d, ell(x, y, z, [.3, .36, -.5], [.24, .16, .2]), .16); d = -smin(-d, ell(x, y, z, [.43, .15, -.76], [.19, .13, .2]), .09); return -smin(-d, cap(x, y, z, [0, .62, -.42], [0, .22, -.86], .035), .08); };
const bodyS = (X, y, z) => { const x = Math.abs(X); let d = ell(x, y, z, [0, .02, .35], [.84, .78, 1.2]); d = smin(d, ell(x, y, z, [0, -.08, 1.75], [.74, .68, .86]), .35); d = smin(d, ell(x, y, z, [0, -.05, -.62], [.76, .72, .6]), .3); d = smin(d, cap(x, y, z, [0, .3, -.45], [0, 1.02, -1.05], .66), .3); d = smin(d, ell(x, y, z, [.62, -.32, 1.72], [.36, .5, .66]), .16); return smin(d, ell(x, y, z, [.62, -.05, -.45], [.28, .5, .5]), .16); };

const GREY = [.2, .172, .164], DARK = [.105, .09, .088], TAN = [.27, .215, .185], WHITE = [.86, .83, .78], SKIN = [.4, .22, .21], NOSE = [.06, .052, .056];
const mix = (a, b, t) => a.map((q, i) => lerp(q, b[i], clamp(t)));
const coat = (x, y, z, dark = 0) => { const n = fbm(x * 5 + 20, z * 3 + y * 4 + 20, 4), f = fbm(x * 40 + 60, z * 11 + y * 30 + 60, 2) - .5; return mix(mix(GREY, TAN, (n - .42) * 1.8), DARK, dark).map(q => q * (1 + f * .5)); };
const paint = (g, part, fn) => { const P = g.attributes.position, u = g.attributes.uv, c = []; for (let i = 0; i < P.count; i++) { c.push(...fn(P.getX(i), P.getY(i), P.getZ(i))); u.setXY(i, part, 0); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };

function build() {
  const L = [], add = (g, part, fn, m) => { if (m) { g = g.clone().applyMatrix4(m); } L.push([paint(g, part, typeof fn === 'function' ? fn : () => fn)]); }, hm = M(HEAD[0], HEAD[1], HEAD[2], -.05, -.38, .06), H = (g, fn) => { paint(g, .5, typeof fn === 'function' ? fn : () => fn); L.push([g, hm]); };
  /* head */
  const lip = (x, y, z) => { const t = clamp((-z - .62) / .92), ly = -.42 - .1 * Math.sin(t * Math.PI) + .05 * smooth(.8, 1, t); return Math.exp(-(((y - ly) / .028) ** 2)) * smooth(-.6, -.72, z); };
  const hd = wrap(headS, [0, -.08, -.22], 74, 56), hp = hd.attributes.position, hn = hd.attributes.normal; for (let i = 0; i < hp.count; i++) { const k = lip(hp.getX(i), hp.getY(i), hp.getZ(i)) * .022; hp.setXYZ(i, hp.getX(i) - hn.getX(i) * k, hp.getY(i) - hn.getY(i) * k, hp.getZ(i) - hn.getZ(i) * k); }
  H(hd, (x, y, z) => { const X = Math.abs(x), sock = Math.exp(-((Math.hypot(X - .42, (y - .14) * 1.2, (z + .7) * .8) / .2) ** 2)), muz = smooth(-1.0, -1.35, z) * .35, bridge = smooth(.24, .1, X) * smooth(-.7, -.95, z) * smooth(-.1, .05, y); let c = mix(coat(x, y, z, .12 + sock * .55 + muz), TAN, bridge * .35 + smooth(.5, .8, X) * .12); const dots = Math.max(0, Math.sin(x * 46) * Math.sin(y * 46 + z * 20)); c = mix(c, DARK, dots * .5 * smooth(-1.0, -1.15, z) * smooth(-.15, -.25, y) * smooth(-.5, -.4, y)); return mix(c, [.02, .015, .016], lip(x, y, z) * .85); });
  const ns = new THREE.SphereGeometry(1, 30, 22), np = ns.attributes.position; for (let i = 0; i < np.count; i++) { const x = np.getX(i), y = np.getY(i), z = np.getZ(i), hole = Math.exp(-(((Math.abs(x) - .5) / .2) ** 2) - ((y + .12) / .2) ** 2) * smooth(-.2, -.7, z), gr = Math.exp(-((x / .07) ** 2)) * smooth(.1, -.4, y) * smooth(0, -.6, z), b = .03 * Math.sin(x * 40) * Math.sin(y * 40); np.setXYZ(i, x * .235 * (1 - .25 * smooth(.1, -1, y)), y * .165 - .03, z * .13 * (1 - hole * .55 - gr * .16 + b) - 1.555); } ns.computeVertexNormals(); H(ns, (x, y, z) => { const hole = Math.exp(-(((Math.abs(x) / .235 - .5) / .2) ** 2) - (((y + .03) / .165 + .12) / .2) ** 2); return mix(NOSE.map(q => q * 1.7), [.006, .004, .005], hole); });
  for (const m of [1, -1]) {
    H(new THREE.SphereGeometry(.122, 24, 18).applyMatrix4(M(m * .42, .135, -.665)), [.4, .36, .32]);
    const disc = (r, k) => new THREE.SphereGeometry(.1225 + k, 24, 10, 0, 6.2832, 0, r).rotateX(-Math.PI / 2).rotateY(m * -.55).applyMatrix4(M(m * .42, .135, -.665)); H(disc(.86, .001), (x, y) => mix([.3, .15, .05], [.13, .06, .025], fbm(x * 60 + 9, y * 60 + 9, 2))); H(disc(.4, .0025), [.004, .003, .004]); H(new THREE.SphereGeometry(.02, 10, 8).applyMatrix4(M(m * .42 + m * .045 - .025, .175, -.772)), [2.4, 2.4, 2.4]);
    H(new THREE.SphereGeometry(.137, 26, 12, 0, 6.2832, 0, 1.02).rotateX(-.12).applyMatrix4(M(m * .42, .137, -.66)), coat(.3, .2, m, .5)); H(new THREE.SphereGeometry(.134, 26, 10, 0, 6.2832, 0, .82).rotateX(Math.PI + .25).applyMatrix4(M(m * .42, .134, -.66)), coat(.2, .2, m, .55));
    // tall pointed ears, cupped forward, pink inside, with the little fold at the base
    const ear = (inner) => { const nu = 26, nv = 14, P = [], I = [], uv = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const t = i / nu, v = j / nv * 2 - 1, w = .43 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(.24 + t * .76), .85)), .72) * (1 - .12 * t) + .012 * (1 - t), cup = (1 - v * v) * .25 * (1 - t * .75), h = t * 1.16; let x = .57 + h * .24 + t * t * .07 + v * w, y = .52 + h * .97, z = .2 + cup - t * .06 + Math.abs(v) * .02; if (!inner) z += .035 * (1 - t * .7) * Math.sqrt(1 - v * v * .98); P.push(m * x, y, z); uv.push(0, 0); if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; ((m > 0) === inner) ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
    H(ear(false), (x, y, z) => coat(x, y, z, .12)); H(ear(true), (x, y, z) => { const t = clamp((y - .52) / 1.12), e = Math.abs(Math.abs(x) - (.57 + t * 1.16 * .24 + t * t * .07)); return mix(mix(SKIN, DARK, .12 + .3 * fbm(x * 9 + 9, y * 9 + 9, 2)), TAN, smooth(.22, .38, e) + smooth(.75, 1, t)); });
    H(tube([[m * .84, .5, .14, .05], [m * .89, .62, .1, .065], [m * .86, .76, .13, .03]], 8, 4), coat(.7, .3, m, .3));
  }
  /* body */
  add(wrap(bodyS, [0, .1, .45], 62, 46), 0, (x, y, z) => { const n = (fbm(x * 6 + 30, y * 6 + 30, 3) - .5) * .35, chest = smooth(.5, .28, Math.abs(x + .05) + n) * smooth(-.72, -.92, z) * smooth(.62, .4, y + n) * smooth(-.75, -.5, y), belly = smooth(-.3, -.7, y) * .5, ridge = smooth(.45, .1, Math.abs(x)) * smooth(.45, .75, y) * .4; return mix(mix(coat(x, y, z, ridge), TAN, belly), WHITE, chest); });
  for (const m of [1, -1]) {
    const white = m < 0, leg = (x, y, z) => { const c = mix(coat(x, y, z, .05), TAN, .2); return mix(c, WHITE, white ? smooth(-1.62, -1.86, z + (fbm(x * 8 + 9, y * 8 + 9, 2) - .5) * .3) : 0); };
    add(tube([[m * .52, -.1, -.5, .36], [m * .55, -.42, -.95, .27], [m * .52, -.58, -1.45, .2], [m * .5, -.78, -1.92, .18], [m * .49, -.98, -2.16, .175], [m * .49, -1.08, -2.25, .13]], 18, 6), 0, leg);
    const toe = white ? WHITE : TAN; add(ell3(.215, .15, .25), 0, white ? WHITE : leg, M(m * .49, -1.1, -2.2, .7)); for (let k = 0; k < 4; k++) { const x = m * .49 + (k - 1.5) * .102, up = Math.abs(k - 1.5) * .03; add(ell3(.062, .075, .115), 0, white ? WHITE : (a, b, c) => mix(coat(a, b, c), TAN, .5), M(x, -1.2, -2.36 + up, .8)); add(tube([[x, -1.21, -2.43 + up, .026], [x, -1.25, -2.475 + up, .02], [x, -1.28, -2.48 + up, .005]], 7, 3), 0, white ? [.55, .3, .22] : [.05, .04, .04]); }
    add(tube([[m * .78, -.5, 2.0, .24], [m * .92, -.62, 1.55, .19], [m * .94, -.68, 1.2, .16]], 14, 5), 0, (x, y, z) => coat(x, y, z)); add(ell3(.27, .27, .27), 0, (x, y, z) => coat(x, y, z), M(m * .78, -.48, 2.0)); add(ell3(.17, .11, .27), 0, (x, y, z) => mix(coat(x, y, z), WHITE, smooth(1.0, .86, z) * .8), M(m * .94, -.72, 1.05));
  }
  add(tube([[0, .12, 2.4, .17], [.08, .16, 2.75, .125], [.3, .26, 3.15, .09], [.62, .48, 3.42, .055], [.86, .74, 3.45, .018]], 12, 7), 1, (x, y, z) => coat(x, y, z, .2));
  return mergeGeos(L.map(([g, m]) => m ? [g, m] : [g])).scale(U, U, U);
}
const ell3 = (a, b, c) => new THREE.SphereGeometry(1, 14, 10).scale(a, b, c);
const v3 = p => `vec3(${p.map(q => (q * U).toFixed(5)).join()})`;
export const uBark = { value: 0 }; // 1 at the start of a bark
const VERT = `vB=position; { float t=uTime; vec2 id=uv; if(id.x>.75){ vec3 q=transformed-${v3(TAIL)}; float w=sin(t*9.)*(.35+.3*sin(t*.7))*smoothstep(0.,${(1.1 * U).toFixed(4)},q.z); transformed.x+=q.z*w; }
      else if(id.x>.25){ vec3 o=${v3([0, .95, -1])}, q=transformed-o; float ey=smoothstep(${(.75 * U).toFixed(4)},${(1.9 * U).toFixed(4)},q.y-${(.3 * U).toFixed(4)}); q.x+=ey*step(.985,sin(t*.9))*sin(t*42.)*${(.09 * U).toFixed(5)}; float a=.16*smoothstep(.2,.9,sin(t*.43)),b=.22*sin(t*.31); q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy; q.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*q.xz; { float c=uBark*.42; q.yz=mat2(cos(c),-sin(c),sin(c),cos(c))*q.yz; q.z-=uBark*.012; q.y+=uBark*.008; } transformed=o+q; }
      else { float br=sin(t*2.3)*.016*smoothstep(${(-1.2 * U).toFixed(4)},0.,position.z); transformed.xy*=1.+br+uBark*.05; } }`;
let G, mat; // breathes, wags, tilts her head and flicks an ear
let HG, HM; // her diving bubble: glass and collar move with her head
export function helmet() {
  const g = new THREE.Group(), mk = geo => { const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .5, 0); return geo.applyMatrix4(M(HEAD[0], HEAD[1] + .22, HEAD[2] - .42)).scale(U, U, U); };
  HG ||= [mk(new THREE.SphereGeometry(1.98, 36, 26, 0, 6.2832, 0, 2.5)), mk(mergeGeos([[new THREE.TorusGeometry(1.2, .13, 10, 40).rotateX(Math.PI / 2), M(0, -1.6, .05), 0xd9a63a], [new THREE.TorusGeometry(1.36, .06, 8, 40).rotateX(Math.PI / 2), M(0, -1.42, .05), 0xe2571e], ...[0, 1, 2, 3, 4, 5].map(i => [new THREE.SphereGeometry(.09, 8, 6), M(Math.cos(i * 1.047) * 1.32, -1.6, Math.sin(i * 1.047) * 1.32 + .05), 0x8d6a20])]))];
  HM ||= [std({ color: 0xd8f4ff, transparent: true, opacity: 1, roughness: .04, depthWrite: false, side: THREE.DoubleSide }, { key: 'jasglass', uniforms: { uBark }, vertPars: 'varying vec3 vB; uniform float uBark;', vert: VERT, fragPars: 'varying vec3 vB;', frag: 'diffuseColor.a=.05+.5*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);' }), std({ vertexColors: true, roughness: .3, metalness: .5 }, { key: 'jasring', uniforms: { uBark }, vertPars: 'varying vec3 vB; uniform float uBark;', vert: VERT })];
  const gl = new THREE.Mesh(HG[0], HM[0]); gl.renderOrder = 9; g.add(gl, new THREE.Mesh(HG[1], HM[1])); return g;
}
export function jasmine() {
  G ||= build(); mat ||= std({ vertexColors: true, roughness: .62 }, { key: 'jasmine', uniforms: { uBark }, vertPars: 'varying vec3 vB; uniform float uBark;', fragPars: 'varying vec3 vB;',
    vert: VERT,
    frag: `{ vec3 q=vB*vec3(2600.,2600.,900.); float s=fract(sin(dot(floor(q),vec3(12.99,78.23,37.72)))*43758.5); diffuseColor.rgb*=.86+.28*s; float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.5); diffuseColor.rgb*=1.+rim*1.1; }` });
  return new THREE.Mesh(G, mat);
}
