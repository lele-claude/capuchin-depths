// Terrain, water surface, sky, scenery and the collision field.
import * as THREE from '../lib/three.module.min.js';
import { clamp, lerp, smooth, rng, noise, fbm, worley, makeMaps, water, WATER_PARS, wet, std, mergeGeos, M, tube } from './util.js?v=c5aa469595';
import { curve } from './fishgeo.js?v=c5aa469595';

export const POD = { x: 0, z: 25, floor: 3, half: 5.2, R: 3.7, y0: 1, th: .2 }; // z range = z +- half
export const HUB = { x: 14, z: 11, f: 1.75 }; // the travel building
const X0 = -140, Z0 = -640, CELL = 2, NX = 140, NZ = 350;
const depthCurve = curve([[-640, -170], [-618, -205], [-590, -230], [-540, -240], [-500, -236], [-474, -218], [-455, -184], [-440, -156], [-425, -146], [-390, -141], [-330, -138], [-300, -130], [-278, -108], [-258, -82], [-236, -68], [-200, -64], [-168, -59], [-148, -48], [-126, -28], [-106, -15], [-70, -9.5], [-34, -4.6], [-12, -1.7], [0, -.05], [12, 1.3], [20, 2.6], [32, 3.2], [45, 6.5], [60, 13]]);
export const CITY = { x: -56, z: -196, y: -60 };
function rawHeight(x, z) {
  let h = depthCurve(z)[0]; const d = -h, a = Math.abs(x + 8 * Math.sin(z * .03));
  h += (fbm(x * .05 + 50, z * .05 + 90, 3) - .5) * lerp(.8, 9, smooth(10, 60, d)) * smooth(0, 6, d + 1.2);
  const rid = 1 - Math.abs(fbm(x * .028 + 9, z * .028 + 200, 3) * 2 - 1); h += Math.pow(rid, 6) * lerp(0, 9, smooth(6, 60, d)) * (1 - .6 * smooth(-300, -340, z));
  const tr = smooth(-440, -480, z), wall = smooth(92 - tr * 46, 134 - tr * 62, a + (noise(z * .06, 4) - .5) * 22), rim = z > -60 ? 9 + 7 * noise(x * .1, z * .1) : lerp(lerp(9, -7, smooth(-60, -110, z)), -135 + 20 * noise(x * .08, z * .08), tr); h = lerp(h, Math.max(h, rim), wall);
  h = lerp(CITY.y, h, smooth(24, 36, Math.hypot(x - CITY.x, z - CITY.z)));
  h = lerp(HUB.f - .03, h, smooth(0, 5, Math.max(Math.abs(x - HUB.x) - 5.5, Math.abs(z - HUB.z + .8) - 6)));
  const px = Math.max(0, Math.abs(x - POD.x) - 5), pz = Math.max(0, Math.abs(z - POD.z) - 6.5); return lerp(POD.floor - .12, h, smooth(0, 5, Math.hypot(px, pz)));
}
const H = new Float32Array((NX + 1) * (NZ + 1));
for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) H[j * (NX + 1) + i] = rawHeight(X0 + i * CELL, Z0 + j * CELL);
/* the polar sea is a second, separate map far behind the beach */
export const ICE = { x0: -120, z0: 230, n: 120, base: { x: 0, z: 441 }, isles: [[-40, 392, 13], [36, 368, 11], [-14, 322, 15], [58, 316, 9]] };
export const polar = z => z > 160;
const iceCurve = curve([[230, -30], [250, -44], [290, -42], [340, -31], [385, -17], [410, -7.5], [422, -2], [428, .5], [434, 1.3], [446, 1.7], [456, 4], [470, 10]]);
const iceRaw = (x, z) => {
  let h = iceCurve(z)[0]; const d = -h; h += (fbm(x * .06 + 20, z * .06 + 11, 4) - .5) * lerp(.5, 11, smooth(3, 30, d)) + Math.pow(1 - Math.abs(fbm(x * .035 + 3, z * .035, 3) * 2 - 1), 6) * 9 * smooth(12, 34, d);
  for (const [X, Z, r] of ICE.isles) { const a = Math.atan2(z - Z, x - X), t = Math.hypot(x - X, z - Z) - r - (noise(Math.cos(a) * 2 + X + 60, Math.sin(a) * 2 + 40) - .5) * 5, top = lerp(1 + noise(x * .2 + 50, z * .2) * .5, -1.3, smooth(-2, 4.5, t)); h = lerp(top, h, smooth(4, 11, t)); }
  h = lerp(1.75, h, smooth(10, 17, Math.hypot(x, z - 442))); h = lerp(1.75, h, smooth(0, 4.5, Math.max(Math.abs(x) - 12.4, Math.abs(z - 455) - 9)));
  const e = Math.max(Math.abs(x) - 88 - 10 * noise(z * .05, 3), 262 - z - 8 * noise(x * .06 + 40, 9)), rim = 12 + 8 * noise(x * .09 + 70, z * .09); return lerp(h, Math.max(h, rim), smooth(0, 14, e));
};
const HI = new Float32Array((ICE.n + 1) ** 2); for (let j = 0; j <= ICE.n; j++) for (let i = 0; i <= ICE.n; i++) HI[j * (ICE.n + 1) + i] = iceRaw(ICE.x0 + i * 2, ICE.z0 + j * 2);
/* the Tropical Sea is a third map, far off to the side: an island, a reef (sea 6) and a kelp forest (sea 7) */
export const TROP = { x0: 310, z0: -150, nx: 120, nz: 140, cx: 430, split: 6, base: { x: 430, z: 103 }, hut: { x: 416, z: 107 }, relay: [430, 3], anem: [], coral: [], cracks: [], rocks: [], kelp: [] };
export const tropic = x => x > 200;
const tropCurve = curve([[-150, -30], [-125, -27.5], [-90, -24], [-50, -19.5], [-15, -15.5], [8, -12.8], [26, -10], [46, -6.6], [64, -3.4], [76, -1.3], [83, 0], [90, 1.1], [98, 1.9], [112, 2.5], [122, 5], [130, 9]]);
const tropRaw = (x, z) => {
  const X = x - TROP.cx, a = Math.abs(X), zz = z - 36 * smooth(34, 84, a) + 5 * (noise(x * .05, 7) - .5); let h = tropCurve(clamp(zz, -150, 130))[0]; const d = -h; h += (fbm(x * .06 + 11, z * .06 + 70, 4) - .5) * lerp(.4, 5.5, smooth(4, 24, d)) + 1.9 * smooth(.54, .74, fbm(x * .075 + 5, z * .075 + 31, 3)) * smooth(3, 7, d) * smooth(17, 11, d);
  const ch = Math.exp(-(((X - 9 * Math.sin(z * .045)) / 7) ** 2)); h -= 1.1 * ch * smooth(2, 6, d) * smooth(20, 12, d); // a sandy lane through the reef
  h = lerp(2.1, h, smooth(6, 12, Math.hypot(X, z - TROP.base.z))); h = lerp(2.1, h, smooth(0, 5, Math.max(Math.abs(x - TROP.hut.x) - 6.4, Math.abs(z - TROP.hut.z) - 5.6))); h = lerp(-13, h, smooth(3, 9, Math.hypot(x - TROP.relay[0], z - TROP.relay[1])));
  const e = Math.max(a - 98 - 9 * noise(z * .06, 5), -134 - z + 7 * noise(x * .07, 3)), rim = 5 + 8 * noise(x * .1 + 20, z * .1); return lerp(h, Math.max(h, rim), smooth(0, 13, e));
};
const HT = new Float32Array((TROP.nx + 1) * (TROP.nz + 1)); for (let j = 0; j <= TROP.nz; j++) for (let i = 0; i <= TROP.nx; i++) HT[j * (TROP.nx + 1) + i] = tropRaw(TROP.x0 + i * 2, TROP.z0 + j * 2);
export function height(x, z) { // matches the rendered triangles exactly
  if (x > 200) { const u = clamp((x - TROP.x0) / 2, 0, TROP.nx - .001), v = clamp((z - TROP.z0) / 2, 0, TROP.nz - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, w = TROP.nx + 1, k = j * w + i, p = HT[k], q = HT[k + 1], r = HT[k + w], s = HT[k + w + 1]; return a + b < 1 ? p + a * (q - p) + b * (r - p) : s + (1 - a) * (r - s) + (1 - b) * (q - s); }
  if (z > 160) { const n = ICE.n, u = clamp((x - ICE.x0) / 2, 0, n - .001), v = clamp((z - ICE.z0) / 2, 0, n - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, w = n + 1, k = j * w + i, p = HI[k], q = HI[k + 1], r = HI[k + w], s = HI[k + w + 1]; return a + b < 1 ? p + a * (q - p) + b * (r - p) : s + (1 - a) * (r - s) + (1 - b) * (q - s); }
  const u = clamp((x - X0) / CELL, 0, NX - .001), v = clamp((z - Z0) / CELL, 0, NZ - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, w = NX + 1, k = j * w + i;
  const h00 = H[k], h10 = H[k + 1], h01 = H[k + w], h11 = H[k + w + 1];
  return a + b < 1 ? h00 + a * (h10 - h00) + b * (h01 - h00) : h11 + (1 - a) * (h01 - h11) + (1 - b) * (h10 - h11);
}

/* ---------- secret caves: winding tunnels into the cliffs, ending in a chamber ---------- */
export const caves = [[1, -72, -6.5], [-1, -158, -50], [1, -352, -127]].map(([s, z, y]) => { let x = 45; const roof = q => { for (let k = 2.5; k < 18; k += 1.5) for (const w of [-3, 0, 3]) if (height(s * (q + k), z + w) < y + (k > 9 ? 4.6 : 2.4)) return false; return true; }; while (x < 117 && !roof(x)) x += .5; const p = (dx, dy, dz) => [s * (x + dx), y + dy, z + dz]; return { s, r: 1.45, R: 3.1, path: [p(-2.5, .1, 0), p(1.5, 0, 0), p(5, -.5, 2.2), p(9, .5, -.6), p(14, .2, .4)] }; });
const segD = (x, y, z, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t); };
// how far inside a cave a point is (negative: outside)
export const inCave = (x, y, z) => { let d = -9; for (const c of caves) { if (Math.abs(z - c.path[0][2]) > 9 || x * c.s < 40) continue; const P = c.path; for (let i = 0; i < P.length - 1; i++) d = Math.max(d, c.r - segD(x, y, z, P[i], P[i + 1])); const e = P[P.length - 1]; d = Math.max(d, c.R - Math.hypot(x - e[0], y - e[1], z - e[2])); } return d; };

/* ---------- collision: signed distance to everything solid ---------- */
const buckets = new Map(), BS = 8;
export function solid(x, y, z, r, f) { // f(px,py,pz) -> distance; r = bounding radius
  const o = { f, x, y, z, r };
  for (let i = Math.floor((x - r - 1) / BS); i <= Math.floor((x + r + 1) / BS); i++) for (let j = Math.floor((z - r - 1) / BS); j <= Math.floor((z + r + 1) / BS); j++) { const k = i + ',' + j; (buckets.get(k) || buckets.set(k, []).get(k)).push(o); }
}
const ball = (x, y, z, r, sy = 1) => solid(x, y, z, r, (px, py, pz) => (Math.hypot(px - x, (py - y) / sy, pz - z) - r) * Math.min(1, sy));
export const boxSolid = (x, y, z, hx, hy, hz) => solid(x, y, z, Math.hypot(hx, hz), (px, py, pz) => { const a = Math.abs(px - x) - hx, b = Math.abs(py - y) - hy, c = Math.abs(pz - z) - hz; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0); });
const capsule = (a, b, r) => { const d = b.clone().sub(a), l = d.lengthSq(); solid((a.x + b.x) / 2, 0, (a.z + b.z) / 2, Math.hypot(d.x, d.z) / 2 + r, (x, y, z) => { const t = clamp(((x - a.x) * d.x + (y - a.y) * d.y + (z - a.z) * d.z) / l); return Math.hypot(x - a.x - d.x * t, y - a.y - d.y * t, z - a.z - d.z * t) - r; }); };
export function sdf(x, y, z) {
  const h = height(x, z), sx = height(x + .5, z) - height(x - .5, z), sz = height(x, z + .5) - height(x, z - .5);
  let d = (y - h) / Math.sqrt(1 + sx * sx + sz * sz);
  d = x > 200 ? Math.min(d, x - 314, 546 - x, z + 146, 127 - z) : z > 160 ? Math.min(d, 116 - Math.abs(x), z - 234, 467 - z) : Math.min(d, 137 - Math.abs(x), z + 636, 57 - z);
  const L = buckets.get(Math.floor(x / BS) + ',' + Math.floor(z / BS)); if (L) for (const o of L) d = Math.min(d, o.f(x, y, z));
  d = Math.max(d, inCave(x, y, z));
  if (hullSolid.on) { const h = hullSolid, dx = x - h.x, dz = z - h.z, t = clamp(dx * h.s + dz * h.c, 0, 2); d = Math.min(d, Math.hypot(dx - h.s * t, y - h.y + .12, dz - h.c * t) - 1.12); }
  for (const h of hulls) if (h.on && Math.abs(x - h.x) < 18 && Math.abs(z - h.z) < 18) { const dx = x - h.x, dz = z - h.z; const X = dx * h.c - dz * h.s, Y = y - h.y, Z = dx * h.s + dz * h.c, k = h.f(X, Y, Z); if (h.inside(X, Y, Z)) return k; /* aboard, only the ship matters */ d = Math.min(d, k); }
  return d;
}
export const hulls = []; // big submarines you can walk around in: {on,x,y,z,c,s,f(local x,y,z)}
export const hullSolid = { on: false, x: 0, y: 0, z: 0, c: 1, s: 0 }; // the parked submarine
const E = .02;
export function push(p, r, n) { // pushes sphere p out of the world; returns true if it was touching
  let hit = false;
  for (let k = 0; k < 3; k++) {
    const d = sdf(p.x, p.y, p.z) - r; if (d >= -1e-4) break; hit = true;
    let a = sdf(p.x + E, p.y, p.z) - sdf(p.x - E, p.y, p.z), b = sdf(p.x, p.y + E, p.z) - sdf(p.x, p.y - E, p.z), c = sdf(p.x, p.y, p.z + E) - sdf(p.x, p.y, p.z - E); const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    p.x -= a * d; p.y -= b * d; p.z -= c * d; if (n) n.set(a, b, c);
  }
  return hit;
}

/* ---------- textures ---------- */
const sandT = makeMaps(512, 512, (u, v) => { const g = noise(u * 256, v * 256, 256), n = fbm(u * 8, v * 8, 4, 8), r = Math.sin((v * 14 + (fbm(u * 4, v * 4, 3, 4) - .5) * 5) * Math.PI * 2), s = .8 + .16 * g + .16 * (n - .5) + r * .035, sp = g > .93 ? .75 : 1; return [.86 * s * sp, .77 * s * sp, .6 * s * sp, 0, r * .55 + g * .16]; }, { repeat: true, bump: .9 });
const rockT = makeMaps(512, 512, (u, v) => { const n = fbm(u * 6, v * 6, 6, 6), [a, b] = worley(u * 7 + n, v * 7, 7), cr = smooth(.12, 0, b - a), m = fbm(u * 12, v * 12, 4, 12), s = .42 + n * .5 - cr * .22; return [s * (.95 - m * .15), s * .93, s * (.84 - m * .05), 0, n * 3 - cr * 1.2 + m]; }, { repeat: true, bump: 1.1 });
const barkT = makeMaps(128, 256, (u, v) => { const r = (v * 14) % 1, n = fbm(u * 8, v * 40, 3, 8), s = .55 + .3 * n - smooth(.85, 1, r) * .3; return [s * .95, s * .82, s * .66, 0, r + n * .6]; }, { repeat: true });
const waveT = makeMaps(256, 256, (u, v) => [0, 0, 0, 0, fbm(u * 5, v * 5, 4, 5) * 2.4 + Math.sin((u * 3 + fbm(u * 3, v * 3, 2, 3)) * 6.283) * .22], { repeat: true, bump: 3 }).normalMap;
const cloudT = makeMaps(256, 256, (u, v) => { const n = fbm(u * 4, v * 4, 6, 4); return [n, n, n, 0, 0]; }, { repeat: true, normal: false }).map; cloudT.colorSpace = THREE.NoColorSpace;

// Swell: the same formula runs on the graphics card for the sea surface and here for swimmers
const wave = { amp: .05, t: 0, A: 0, F: -400, B: 0 }; // A tsunami height, F where its front is, B how far the sea has drawn back
export const tsunami = t => { const A = 9.5 * smooth(15, 19, t) * smooth(63, 42, t); return { A, F: -270 + Math.max(0, t - 15) * 20 > 95 ? 95 : -270 + Math.max(0, t - 15) * 20, B: -2.4 * smooth(3, 14, t) * smooth(64, 46, t) }; };
const surge = z => { if ((!wave.A && !wave.B) || z > 160) return 0; const k = smooth(wave.F + 8, wave.F - 12, z), g = (wave.F - z - 6) / 24; return wave.B * (1 - k) + wave.A * k * (.55 + .45 * Math.exp(-g * g)) * (1 - .4 * smooth(24, 48, z)); }; // it runs out of strength on the hill
export const waveY = (x, z) => { const t = wave.t; return surge(z) + wave.amp * smooth(.2, 7, -height(x, z)) * (Math.sin(x * .11 + t * .9) * .5 + Math.sin(z * .16 - t * 1.15 + x * .05) * .35 + Math.sin((x + z) * .27 + t * 1.7) * .15); };
const WAVE = `uniform float uAmp; uniform vec3 uTsu; uniform sampler2D uH; uniform vec4 uHR; float depthAt(vec2 p){ vec2 g=(p-uHR.xy)/uHR.zw; return (g.x>0.&&g.x<1.&&g.y>0.&&g.y<1.) ? 8.-texture2D(uH,g).r*10. : 8.; }
float surge(float z){ if(z>160.) return 0.; float k=smoothstep(uTsu.y+8.,uTsu.y-12.,z),g=(uTsu.y-z-6.)/24.; return uTsu.z*(1.-k)+uTsu.x*k*(.55+.45*exp(-g*g))*(1.-.4*smoothstep(24.,48.,z)); }
vec3 swell(vec2 p,float t){ float s0=surge(p.y); float a=p.x*.11+t*.9,b=p.y*.16-t*1.15+p.x*.05,c=(p.x+p.y)*.27+t*1.7,k=uAmp*smoothstep(.2,7.,depthAt(p)); return vec3(s0,0.,surge(p.y+.5)-surge(p.y-.5))+k*vec3(sin(a)*.5+sin(b)*.35+sin(c)*.15, cos(a)*.055+cos(b)*.0175+cos(c)*.04, cos(b)*.056+cos(c)*.04); }`;

export function buildWorld(scene) {
  const W = { HI,  sun: null, group: new THREE.Group() }, G = W.group; scene.add(G); const R = rng(77);
  /* lights */
  const sun = new THREE.DirectionalLight(0xfff1d8, 3.2), hemi = new THREE.HemisphereLight(0xbfe2ff, 0xa8946c, 1.5), sunDir = new THREE.Vector3(.45, .8, -.35).normalize();
  sun.position.set(0, 3, 14).addScaledVector(sunDir, 60); sun.target.position.set(0, 3, 14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 130 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun, sun.target, hemi);

  /* terrain */
  const TER = {
    key: 'terrain', uniforms: { uRock: { value: rockT.map }, uRockN: { value: rockT.normalMap } }, vertPars: 'attribute float rock; varying float vRock; varying vec3 vNW;', vert: 'vRock=rock; vNW=normal;',
    fragPars: 'uniform sampler2D uRock; varying float vRock; varying vec3 vNW;',
    frag: `{ vec3 an=abs(vNW); vec2 q=an.x>max(an.y,an.z)?vW.zy:(an.z>an.y?vW.xy:vW.xz); vec3 rk=texture2D(uRock,q*.13).rgb*.6+texture2D(uRock,q*.031).rgb*.5; float k=smoothstep(.35,.62,vRock+(rk.g-.4)*.7);
      vec3 vc=vColor; diffuseColor.rgb=mix(diffuseColor.rgb,rk*vc,k); roughnessFactor=mix(roughnessFactor,.8,k);
      float wetS=smoothstep(.75,.12,vW.y); diffuseColor.rgb*=mix(1.,.62,wetS*(1.-k)); if(vW.y>0.) roughnessFactor=mix(roughnessFactor,.35,wetS); }`
  };
  const terMat = std({ map: sandT.map, normalMap: sandT.normalMap, roughness: .95, vertexColors: true }, TER);;
  const cv = caves.flatMap(c => c.path.slice(0, -1).map((p, i) => [new THREE.Vector4(...p, c.r), new THREE.Vector4(...c.path[i + 1], 0)])), terCave = std({ map: sandT.map, normalMap: sandT.normalMap, roughness: .95, vertexColors: true }, { ...TER, key: 'terraincave', uniforms: { ...TER.uniforms, uCA: { value: cv.map(q => q[0]) }, uCB: { value: cv.map(q => q[1]) } }, fragPars: TER.fragPars + ` uniform vec4 uCA[${cv.length}]; uniform vec4 uCB[${cv.length}];`, frag: `for(int i=0;i<${cv.length};i++){ vec3 A=uCA[i].xyz,D=uCB[i].xyz-A,P=vW-A; if(length(P-D*clamp(dot(P,D)/dot(D,D),0.,1.))<uCA[i].w+.06) discard; }` + TER.frag });
  const CH = 25, col = new THREE.Color(); W.chunks = [];
  for (let cz = 0; cz < NZ / CH; cz++) for (let cx = 0; cx < NX / 28; cx++) {
    const nx = 28, P = [], N = [], U = [], C = [], K = [], I = [];
    for (let j = 0; j <= CH; j++) for (let i = 0; i <= nx; i++) {
      const gi = cx * 28 + i, gj = cz * CH + j, x = X0 + gi * CELL, z = Z0 + gj * CELL, h = (a, b) => H[clamp(b, 0, NZ) * (NX + 1) + clamp(a, 0, NX)], y = h(gi, gj), dx = (h(gi - 1, gj) - h(gi + 1, gj)) / 4, dz = (h(gi, gj - 1) - h(gi, gj + 1)) / 4, l = 1 / Math.hypot(dx, 1, dz);
      P.push(x, y, z); N.push(dx * l, l, dz * l); U.push(x * .22, z * .22); const n = fbm(x * .08, z * .08, 3);
      K.push(clamp((1 - l) * 2.6 + (n - .62) * 1.6 * smooth(-3, -9, y) + smooth(5, 8, y) * .4)); const s = .82 + n * .35;
      if (y > 3.4) col.setRGB(lerp(1, .5, smooth(3.4, 6, y + n * 2)) * s, lerp(1, .62, smooth(3.4, 6, y + n * 2)) * s, lerp(1, .36, smooth(3.4, 6, y + n * 2)) * s); else if (y > -22) col.setRGB(s, s, s); else if (y > -95) col.setRGB(s * .75, s * .8, s * .8); else col.setRGB(s * .5, s * .5, s * .55);
      C.push(col.r, col.g, col.b);
    }
    for (let j = 0; j < CH; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('rock', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
    const x0 = X0 + cx * 28 * CELL, z0 = Z0 + cz * CH * CELL, m = new THREE.Mesh(g, caves.some(c => c.path.some(p => p[0] > x0 - 3 && p[0] < x0 + 59 && p[2] > z0 - 3 && p[2] < z0 + 53)) ? terCave : terMat); m.receiveShadow = true; G.add(m); g.computeBoundingSphere(); W.chunks.push(m);
  }

  /* scattering — every group is one draw call and hides itself when far away */
  // plants are cut away inside the Goliath you are aboard (uShip: where it is and its heading)
  const DRY = { fragPars: 'uniform vec4 uShip;', frag: '{ vec3 q=vW-uShip.xyz; float c=cos(uShip.w),s=sin(uShip.w),z=q.x*s+q.z*c; if(length(vec3(q.x*c-q.z*s,q.y-.35,min(z-.9,0.)+max(z-10.2,0.)*9.))<2.42) discard; }' };
  const SWAY = k => ({ ...DRY, key: 'sway' + k, vert: `{ float hh=max(position.y,0.); vec2 ph=instanceMatrix[3].xz; transformed.xz+=vec2(sin(uTime*1.1+ph.x*.7+hh*.35),cos(uTime*.8+ph.y*.6+hh*.3))*${k.toFixed(3)}*hh*hh/(1.+hh*.35); }` });
  W.props = [];
  const coralMat = std({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }, { ...DRY, key: 'coral' }), fanMat = std({ vertexColors: true, roughness: .8 }, SWAY(.05)); // coral, fans, grass and leaves are thinned out in VR
  const grassMat = std({ vertexColors: true, side: THREE.DoubleSide, roughness: .7 }, SWAY(.22)), leafMat = std({ vertexColors: true, side: THREE.DoubleSide, roughness: .5 }, SWAY(.06));
  const scatter = (geo, mat, list, shadow) => { // list of [x,y,z,ry,scale,color?,tiltx?,tiltz?] split into areas for culling
    const areas = new Map(); for (const o of list) { const k = Math.floor(o[2] / 45) + ',' + (o[0] > 0); (areas.get(k) || areas.set(k, []).get(k)).push(o); }
    for (const L of areas.values()) {
      const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((o, i) => { m.setMatrixAt(i, M(o[0], o[1], o[2], o[6] || 0, o[3], o[7] || 0, o[4])); if (o[5]) m.setColorAt(i, col.set(o[5])); });
      m.computeBoundingSphere(); m.userData.full = L.length; m.userData.thin = !shadow && (mat === coralMat || mat === fanMat || mat === grassMat || mat === leafMat); if (shadow) m.castShadow = true; G.add(m); W.props.push(m);
    }
  };
  const clear = (x, z) => Math.hypot(x - CITY.x, z - CITY.z) > 27 && !caves.some(c => Math.abs(z - c.path[0][2]) < 4 && x * c.s > c.path[0][0] * c.s - 5);
  const spots = (n, z0, z1, xr, ok = () => true) => { const L = []; let t = 0; while (L.length < n && t++ < n * 40) { const x = (R() * 2 - 1) * xr, z = lerp(z0, z1, R()), y = height(x, z); if (clear(x, z) && ok(x, y, z)) L.push([x, y, z, R() * 6.28]); } return L; };
  const slope = (x, z) => Math.hypot(height(x + 1, z) - height(x - 1, z), height(x, z + 1) - height(x, z - 1)) / 2;
  const PICK = a => a[R() * a.length | 0], clus = s => (x, y, z) => noise(x * s + 31, z * s + 7) > .5;

  const rockGeo = seed => { const g = new THREE.IcosahedronGeometry(1, 9), P = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = fbm(v.x * 1.6 + seed, v.y * 1.6 + v.z * 1.3 + 9, 4), q = Math.round((v.x + v.y * .6) * 2.2 + n * 2) * .06; v.multiplyScalar(.72 + n * .5 + q * .5); P.setXYZ(i, v.x, v.y * .8, v.z); } const U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) * .55 + P.getY(i) * .3, P.getZ(i) * .55 + P.getY(i) * .4);
    // weld for smooth shading
    const key = new Map(), idx = [], np = [], nu = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(q => q.toFixed(3)).join(); if (!key.has(k)) { key.set(k, np.length / 3); np.push(P.getX(i), P.getY(i), P.getZ(i)); nu.push(U.getX(i), U.getY(i)); } idx.push(key.get(k)); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(np, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(nu, 2)); o.setIndex(idx); o.computeVertexNormals(); return o; };
  const rockMat = std({ map: rockT.map, normalMap: rockT.normalMap, roughness: .85 }); const rocks = [rockGeo(1), rockGeo(7)];
  rocks.forEach((g, k) => { const L = [];
    const put = (x, z, s, c) => { const y = height(x, z); L.push([x, y + s * .15, z, R() * 6.28, s, c]); if (s > .35) ball(x, y + s * .15, z, s * .93, .85); };
    for (let i = 0; i < 9; i++) { const sd = i % 2 ? 1 : -1; put(sd * (13 + R() * 14), 2 - R() * 14, .8 + R() * 1.7, '#d8cdb8'); }
    for (const [x, , z] of spots(28, -18, -105, 80, (x, y, z) => Math.abs(x) > 5 && noise(x * .06 + 31, z * .06 + 7) > .45)) put(x, z, .5 + R() * R() * 2.6, '#cfc6b0');
    for (const [x, , z] of spots(24, -115, -250, 85)) put(x, z, 1 + R() * R() * 5, '#8f9a98'); for (const [x, , z] of spots(24, -285, -420, 85, (x, y, z) => Math.hypot(x, z + 385) > 26)) put(x, z, 1 + R() * R() * 5, '#6d6c74'); for (const [x, , z] of spots(26, -462, -606, 46)) put(x, z, 1 + R() * R() * 5, '#4b4a55');
    scatter(g, rockMat, L, true); });

  /* corals */
  const branch = (seed, n, spread, flat, r0, len) => { const q = rng(seed), out = []; const grow = (p, d, r, L, k) => { const e = p.clone().addScaledVector(d, L), m = p.clone().lerp(e, .5).add(new THREE.Vector3((q() - .5) * L * .3, 0, (q() - .5) * L * .3 * flat)); out.push([tube([[p.x, p.y, p.z, r], [m.x, m.y, m.z, r * .88], [e.x, e.y, e.z, r * .74]], k > 1 ? 6 : 4, 1), null, new THREE.Color().setScalar(lerp(1.25, .7, k / n))]);
      if (!k) { const s = new THREE.SphereGeometry(r * .76, 5, 3); out.push([s, M(e.x, e.y, e.z), 0xffffff]); return; } const c = k === n ? 4 : 2 + (q() > .6); for (let i = 0; i < c; i++) { const a = q() * 6.28 + i * 6.28 / c; grow(e, d.clone().add(new THREE.Vector3(Math.cos(a) * spread, .25, Math.sin(a) * spread * flat)).normalize(), r * .74, L * (.7 + q() * .25), k - 1); } }; grow(new THREE.Vector3(0, -.05, 0), new THREE.Vector3(0, 1, 0), r0, len, n); return mergeGeos(out); };
  const brainG = () => { const g = new THREE.SphereGeometry(1, 56, 30, 0, 6.2832, 0, 1.75), P = g.attributes.position, C = [], v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = fbm(v.x * 2.6 + 5, v.z * 2.6 + v.y * 2 + 8, 3), w = .5 + .5 * Math.sin(n * 42 + v.y * 3), s = 1 + (fbm(v.x + 3, v.z + 9, 2) - .5) * .3 + w * .035; P.setXYZ(i, v.x * s, v.y * .72 * s, v.z * s); const c = .5 + w * .65; C.push(c, c, c); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; };
  const tableG = () => { const L = [[tube([[0, -.1, 0, .16], [0, .25, 0, .1], [0, .5, 0, .2]], 8, 3), null, 0x999999]]; for (let k = 0; k < 3; k++) { const g = new THREE.CylinderGeometry(1, .82, .05, 48, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), s = 1 + .16 * Math.sin(a * 5 + k) + .07 * Math.sin(a * 17); P.setXYZ(i, x * s, P.getY(i) + r * r * .12 + noise(x * 9 + 20, z * 9 + 20) * .05, z * s); } g.computeVertexNormals(); L.push([g, M(k * .28 - .2, .5 + k * .16, k * .2 - .2, 0, k, 0, .95 - k * .25), [0xffffff, 0xdddddd, 0xeeeeee][k]]); } return mergeGeos(L); };
  const spongeG = () => { const L = [], q = rng(5); for (let i = 0; i < 7; i++) { const h = .5 + q() * .8, r = .09 + q() * .06, pts = [[r * .7, 0], [r, h * .3], [r * .9, h * .7], [r * 1.12, h], [r * .85, h * 1.01], [r * .7, h * .75], [r * .6, h * .4]].map(p => new THREE.Vector2(...p)); L.push([new THREE.LatheGeometry(pts, 14), M((q() - .5) * .6, -.03, (q() - .5) * .6, (q() - .5) * .5, 0, (q() - .5) * .5), new THREE.Color().setScalar(.75 + q() * .4)]); } return mergeGeos(L); };
  const reef = (n, xr = 78) => spots(n, -20, -112, xr, (x, y, z) => noise(x * .06 + 31, z * .06 + 7) > .48 && Math.abs(x) > 3), put = (L, a, b, cs) => L.map(o => [...o, lerp(a, b, R()), PICK(cs)]);
  scatter(branch(3, 3, .85, 1, .075, .4), coralMat, put(reef(70), .7, 1.7, ['#e8794a', '#d9a441', '#c85a8a', '#8c6bd1', '#e3c9a2', '#4fa3b8']));
  scatter(branch(9, 3, .95, 1, .1, .22), coralMat, put(reef(70), .7, 1.5, ['#d6708f', '#e2b04e', '#b9d06b', '#e6e0cf']));
  scatter(brainG(), coralMat, put(reef(46), .3, 1.1, ['#b08a4e', '#7f9a55', '#c08a78', '#a39a6a'])); scatter(tableG(), coralMat, put(reef(40), .8, 2, ['#a77f5a', '#6f9c8b', '#8a78b0', '#c9a06a'])); scatter(spongeG(), coralMat, put(reef(36), .7, 1.4, ['#e0b32f', '#7a4fc0', '#d8663c']));
  scatter(branch(21, 5, .7, .06, .035, .3), fanMat, put(reef(40), .8, 1.6, ['#b1277a', '#e06a2c', '#6d35b0', '#e8c23c']));
  /* seagrass, kelp, broad-leaf plants */
  const blade = (h, w, lean, a, n = 5, c0 = [.12, .25, .08], c1 = [.45, .62, .2], off = 0) => { const P = [], C = [], I = [], U = []; for (let i = 0; i <= n; i++) { const t = i / n, ww = w * Math.pow(Math.sin(Math.PI * clamp(.12 + t * .86)), .7), x = off + lean * t * t, y = h * (t - .12 * lean * t * t); for (const s of [-1, 0, 1]) { const lx = x + (s ? 0 : -.18 * ww), lz = s * ww; P.push(Math.cos(a) * lx - Math.sin(a) * lz, y, Math.sin(a) * lx + Math.cos(a) * lz); const k = s ? 1 : .75; C.push(...c0.map((q, j) => lerp(q, c1[j], t) * k)); U.push(0, 0); } if (i < n) for (const o of [0, 1]) { const b = i * 3 + o; I.push(b, b + 3, b + 1, b + 1, b + 3, b + 4); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const kelpMat = std({ vertexColors: true, side: THREE.DoubleSide, roughness: .5 }, SWAY(.012));
  { const q = rng(4), L = []; for (let i = 0; i < 16; i++) L.push([blade(.45 + q() * .5, .016, .12 + q() * .25, q() * 6.28, 4), M((q() - .5) * .55, -.02, (q() - .5) * .55)]); const near = spots(420, -14, -85, 70, (x, y, z) => noise(x * .06 + 31, z * .06 + 7) < .43 && Math.abs(x) > 2); scatter(mergeGeos(L), grassMat, near.map(o => [...o, .8 + R() * .8])); }
  { const q = rng(8), L = []; for (let i = 0; i < 15; i++) L.push([blade(.7 + q() * 1, .1 + q() * .07, .3 + q() * .5, i * 2.4, 6, [.1, .22, .07], [.36, .6, .22]), M(Math.cos(i * 2.4) * .06, 0, Math.sin(i * 2.4) * .06)]); scatter(mergeGeos(L), leafMat, spots(190, -128, -250, 80, (x, y, z) => slope(x, z) < 1 && noise(x * .05 + 3, z * .05 + 70) > .4).map(o => [...o, 1 + R() * 1.6, PICK(['#ffffff', '#ffb39a', '#d9ffd0', '#ff8f7a'])])); }
  { const q = rng(6), L = [[tube([[0, -.3, 0, .035], [.15, 5, .1, .028], [-.1, 10, .15, .022], [.1, 15, 0, .012]], 6, 5), null, 0x5d5a1e]]; for (let i = 0; i < 46; i++) { const y = .8 + i * .31, a = i * 2.4; L.push([blade(.42, .09, .85, a, 4, [.2, .2, .04], [.52, .46, .12]), M(0, y, 0)]); if (i % 3 === 0) L.push([new THREE.SphereGeometry(.045, 6, 5), M(Math.cos(a) * .06, y, Math.sin(a) * .06, 0, 0, 0, 1, 1.6, 1), 0x8a7a2c]); }
    const K = spots(90, -108, -172, 80, (x, y, z) => Math.abs(x) > 6 && noise(x * .05 + 60, z * .05 + 7) > .46); scatter(mergeGeos(L), kelpMat, K.map(o => [...o, Math.min(.7 + R() * .8, (-o[1] - 1.2) / 15.2)])); }

  /* beach */
  const palmL = []; { const q = rng(12), trunk = [[0, -.4, 0, .26], [.1, 1.4, 0, .17], [.45, 3.4, 0, .14], [1.05, 5.4, 0, .115], [1.5, 6.6, 0, .12]], top = new THREE.Vector3(1.5, 6.6, 0), leaves = [];
    for (let i = 0; i < 15; i++) { const a = i * 2.4, el = i < 6 ? .75 : .15 + q() * .3, L = 2.7 + q() * .7, pt = t => new THREE.Vector3(Math.cos(a) * L * t, el * L * t - 1.75 * t * t, Math.sin(a) * L * t); leaves.push([tube([0, .35, .7, 1].map(t => [...pt(t).toArray(), .03 * (1.1 - t)]), 4, 3), M(...top.toArray()), 0x8a9a45]);
      for (let k = 2; k < 22; k++) for (const s of [1, -1]) { const t = k / 22, p = pt(t).add(top), g = blade(.62 * Math.sin(Math.PI * Math.pow(t, .7)) + .12, .034, .1, 0, 1, [.13, .26, .06], [.36, .5, .14]); g.applyMatrix4(M(p.x, p.y, p.z, s * (1.75 + q() * .25), -a + s * .45, 0, 1, 1, 1)); leaves.push([g]); } }
    for (let i = 0; i < 5; i++) leaves.push([new THREE.SphereGeometry(.13, 10, 8), M(1.5 + Math.cos(i * 1.3) * .2, 6.4, Math.sin(i * 1.3) * .2, 0, 0, 0, 1, 1.2, 1), 0x6b4a24]);
    for (const [x, z, s] of [[-9, 17, 1], [-13, 23, 1.15], [9.5, 19, 1.05], [14, 25, 1.2], [-19, 20, .95], [20, 17, 1], [-8, 34, 1.2], [9, 35, 1.1], [-25, 30, 1.2], [27, 28, 1.1], [1, 40, 1.3], [-16, 38, 1.1], [18, 40, 1.2]]) { const ry = R() * 6.28, y = height(x, z); palmL.push([x, y, z, ry, s]); const m = M(x, y, z, 0, ry, 0, s), p = trunk.map(t => new THREE.Vector3(t[0], t[1], t[2]).applyMatrix4(m)); for (let i = 0; i < 4; i++) capsule(p[i], p[i + 1], .15 * s); }
    const tg = tube(trunk, 12, 6); { const U = tg.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getY(i), U.getX(i) * 2.5); } const tm = std({ map: barkT.map, normalMap: barkT.normalMap, roughness: .9 }), lm = std({ vertexColors: true, side: THREE.DoubleSide, roughness: .55 }), lg = mergeGeos(leaves); scatter(tg, tm, palmL, true); scatter(lg, lm, palmL, true); W.palm = { tg, tm, lg, lm, trunk }; }
  { const L = [], q = rng(3); for (let i = 0; i < 22; i++) L.push([blade(.3 + q() * .5, .012, .2 + q() * .3, q() * 6.28, 4, [.3, .36, .14], [.66, .66, .34]), M((q() - .5) * .4, 0, (q() - .5) * .4)]); scatter(mergeGeos(L), std({ vertexColors: true, side: THREE.DoubleSide }, SWAY(.05)), spots(170, 13, 55, 75, (x, y, z) => y > 1.9 && !(Math.abs(x) < 6.5 && z > 8 && z < 34) && !(Math.abs(x - HUB.x) < 5 && Math.abs(z - HUB.z) < 5)).map(o => [...o, .8 + R()])); }
  { const star = new THREE.CircleGeometry(1, 50), P = star.attributes.position; for (let i = 1; i < P.count; i++) { const a = Math.atan2(P.getY(i), P.getX(i)), r = .4 + .6 * Math.pow(Math.abs(Math.cos(a * 2.5)), 2.2); P.setXYZ(i, Math.cos(a) * r, 0, -Math.sin(a) * r); } P.setXYZ(0, 0, .3, 0); star.computeVertexNormals(); scatter(star, std({ roughness: .9 }), [...spots(16, 1, -30, 28), ...spots(24, -30, -100, 70)].map(o => [o[0], o[1] + .015, o[2], o[3], .1 + R() * .12, PICK(['#d8643a', '#c23b4a', '#d9a04a', '#5569c4'])]));
    const sh = new THREE.SphereGeometry(1, 20, 10, 0, 6.28, 0, 1.4), Q = sh.attributes.position; for (let i = 0; i < Q.count; i++) { const a = Math.atan2(Q.getZ(i), Q.getX(i)); Q.setXYZ(i, Q.getX(i) * (.8 + .06 * Math.cos(a * 14)), Q.getY(i) * .4, Q.getZ(i)); } sh.computeVertexNormals(); scatter(sh, std({ roughness: .4 }), spots(70, 11, -20, 30).map(o => [...o, .03 + R() * .05, PICK(['#f3e6d2', '#e7bfae', '#d9d3c7', '#c99a7c'])]));
    const lg = tube([[-1.7, .05, 0, .16], [-.6, .12, .12, .15], [.6, .1, -.05, .12], [1.8, .3, .15, .05]], 9, 5); scatter(mergeGeos([[lg], [tube([[.3, .1, 0, .06], [.6, .5, .3, .04], [.7, .8, .5, .015]], 6, 3)]]), std({ map: barkT.map, normalMap: barkT.normalMap, color: 0xcfc4b2 }), [[-8, height(-8, 6), 6, .5, 1], [25, height(25, 7), 7, 2.2, 1.2]], true); }

  /* the abyss: vents, tube worms, whale fall, wreck */
  const vents = []; { const pr = [[1.1, -1], [.8, .4], [.62, 1.4], [.66, 2.1], [.4, 3], [.45, 3.7], [.26, 4.6], [.17, 4.7], [.1, 4.2]].map(p => new THREE.Vector2(...p)), g = new THREE.LatheGeometry(pr, 22), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), y = P.getY(i), k = 1 + (fbm(Math.cos(a) * 2 + 9, y * 1.6 + Math.sin(a) * 2, 3) - .5) * .9; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } g.computeVertexNormals();
    const L = []; for (const [cx, cz] of [[-42, -330], [46, -318], [-30, -400], [58, -392]]) for (let i = 0; i < 4; i++) { const x = cx + (R() - .5) * 9, z = cz + (R() - .5) * 9, s = .7 + R() * .9, y = height(x, z); L.push([x, y, z, R() * 6, s]); vents.push([x, y + 4.7 * s, z]); capsule(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 4.4 * s, z), .62 * s); } scatter(g, std({ map: rockT.map, normalMap: rockT.normalMap, color: 0x8a7668, roughness: .9 }), L);
    const q = rng(2), T = []; for (let i = 0; i < 18; i++) { const x = (q() - .5) * .9, z = (q() - .5) * .9, h = .6 + q() * .9, lx = (q() - .5) * .3; T.push([tube([[x, -.1, z, .03], [x + lx * .5, h * .5, z, .028], [x + lx, h, z, .03]], 6, 3), null, 0xe8e2d4], [new THREE.SphereGeometry(.055, 8, 6), M(x + lx, h + .1, z, 0, 0, 0, 1, 2.4, 1), 0xd3121c]); } const wl = []; for (const [x, , z] of vents) for (let i = 0; i < 4; i++) { const a = R() * 6.28, r = 1.3 + R() * 1.8, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; wl.push([X, height(X, Z), Z, a, .7 + R() * .6]); } scatter(mergeGeos(T), std({ vertexColors: true, roughness: .4 }, SWAY(.03)), wl); }
  { const L = [], bone = 0xd9d2bf; for (let i = 0; i < 26; i++) { const z = i * .5 - 5, s = 1 - Math.abs(i - 9) / 26; L.push([new THREE.CylinderGeometry(.16 * s + .05, .16 * s + .05, .34, 10), M(0, 1.1 * s, z, Math.PI / 2), bone], [new THREE.BoxGeometry(.05, .6 * s, .16), M(0, 1.1 * s + .35 * s, z, .3), bone], [new THREE.BoxGeometry(.8 * s, .05, .14), M(0, 1.1 * s, z), bone]); if (i < 13) for (const m of [1, -1]) { const w = 1.25 * Math.sin((i + 2) / 15 * 3), lie = i % 5 === 3 && m > 0; L.push([tube([[m * .1, 1.15 * s, z, .05], [m * w, 1.5 * s, z, .065], [m * w * 1.35, .7, z - .1, .055], [m * w * (lie ? 1.9 : 1), -.25, z - .2, .03]], 7, 4), null, bone]); } }
    const sk = new THREE.SphereGeometry(1, 24, 16), P = sk.attributes.position; for (let i = 0; i < P.count; i++) { const z = P.getZ(i); const k = z < 0 ? 1 : 1 - z * .78; P.setX(i, P.getX(i) * k * .85); P.setY(i, P.getY(i) * (z < 0 ? .75 : .75 - z * .5) + z * z * .1); P.setZ(i, z > 0 ? z * 2.6 : z); } sk.computeVertexNormals(); L.push([sk, M(0, .75, -6, 0, Math.PI, .12), bone]); for (const m of [1, -1]) L.push([tube([[m * .9, .3, -5.6, .11], [m * 1.05, .15, -7.4, .1], [m * .15, .12, -9.2, .06]], 7, 5), null, bone]);
    const x = -14, z = -322; scatter(mergeGeos(L), std({ vertexColors: true, map: rockT.map, normalMap: rockT.normalMap, roughness: .85 }), [[x, height(x, z), z, .7, 1.15, '#ffffff', 0, .06]]); }
  { const L = [], wood = [0x5b4a38, 0x4a3c2e, 0x6a5844], hull = t => Math.pow(Math.sin(Math.PI * clamp(.06 + t * .9)), .55), LEN = 24, sec = (t, a) => { const w = 3.6 * hull(t); return [Math.sin(a) * w, 3.4 - Math.cos(a) * 3.4 * (.7 + .3 * hull(t)) + Math.pow(Math.abs(t - .5) * 2, 3) * 1.6, (t - .5) * LEN]; }, q = rng(31);
    for (let i = 0; i < 25; i++) for (const m of [1, -1]) if (!(i > 14 && i < 19 && m > 0)) { const t = i / 24, p = []; for (let k = 0; k < 6; k++) p.push([...sec(t, m * k / 5 * 1.75), .11]); L.push([tube(p, 5, 3), null, wood[1]]); }
    for (let k = 0; k < 13; k++) for (const m of [1, -1]) for (let s = 0; s < 8; s++) { if (q() < .2 || (m > 0 && s > 4 && s < 7 && k > 2)) continue; const a0 = m * (.08 + k * .135), a1 = m * (.08 + k * .135 + .125), P = [], I = []; for (let i = 0; i <= 4; i++) { const t = (s + i / 4 * .985) / 8; P.push(...sec(t, a0), ...sec(t, a1)); if (i < 4) { const b = i * 2; m > 0 ? I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) : I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const U = []; for (let i = 0; i <= 4; i++) U.push(0, i * .6 + s, .25, i * .6 + s); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); L.push([g, null, wood[(q() * 3) | 0]]); }
    for (let i = 0; i < 16; i++) if (q() > .3) L.push([new THREE.BoxGeometry(6 * hull(i / 24 + .05), .1, .6), M(0, 3.9, -11 + i * .75, 0, (q() - .5) * .1), wood[(q() * 3) | 0]]);
    L.push([tube([[0, .3, -3, .3], [.4, 5, -3.2, .26], [1.6, 9.5, -3.6, .2]], 9, 4), null, wood[0]], [tube([[-2, 4.4, 5, .22], [2, 4.7, 8, .2], [7, 1.2, 12, .14]], 8, 4), null, wood[0]], [tube([[-3.4, 7.2, -3.5, .1], [1, 7.4, -3.4, .12], [4.4, 6.3, -3.2, .08]], 7, 4), null, wood[0]]);
    const x = 30, z = -356, y = height(x, z) - .9, ry = .6; scatter(mergeGeos(L), std({ vertexColors: true, map: barkT.map, normalMap: barkT.normalMap, side: THREE.DoubleSide, roughness: .95 }), [[x, y, z, ry, 1.15, '#ffffff', 0, .22]]); for (let i = -2; i <= 2; i++) ball(x + Math.sin(ry) * i * 5, y + 2.3, z + Math.cos(ry) * i * 5, 3.5); W.wreck = new THREE.Vector3(x, y, z); }

  /* the Trench: living lights, the only way to see where the ground is */
  { const q = rng(19), L = []; for (let i = 0; i < 9; i++) { const x = (q() - .5) * .7, z = (q() - .5) * .7, h = .25 + q() * .75, l = (q() - .5) * .3; L.push([tube([[x, -.1, z, .014], [x + l * .4, h * .5, z, .01], [x + l, h, z + l * .4, .008]], 5, 3), null, 0x0a1012], [new THREE.SphereGeometry(.03 + q() * .03, 8, 6), M(x + l, h, z + l * .4), 0xffffff]); }
    scatter(mergeGeos(L), wet(new THREE.MeshBasicMaterial({ vertexColors: true }), SWAY(.08)), spots(190, -432, -612, 50).map(o => [...o, .6 + R() * 1.5, PICK(['#2fe6ff', '#8a5cff', '#37ffa0', '#ff5cc8'])])); }

  /* the reef glows after dark */
  { const q = rng(23), L = []; for (let i = 0; i < 7; i++) { const x = (q() - .5) * .5, z = (q() - .5) * .5, h = .08 + q() * .3; L.push([tube([[x, -.05, z, .01], [x, h, z, .006]], 4, 2), null, 0x041012], [new THREE.SphereGeometry(.016 + q() * .02, 7, 5), M(x, h, z), 0xffffff]); }
    const n0 = W.props.length; scatter(mergeGeos(L), wet(new THREE.MeshBasicMaterial({ vertexColors: true }), SWAY(.09)), spots(380, -9, -118, 62).map(o => [...o, 1.1 + R() * 1.9, PICK(['#33e8ff', '#5f7bff', '#3dffb0', '#c06bff'])])); W.glow = W.props.slice(n0); for (const m of W.glow) m.userData.glow = true; }

  /* sky (doubles as the endless water colour below the surface) */
  const uPolar = { value: 0 }; const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...water, uCloud: { value: cloudT }, uPolar, uSunD: { value: sunDir } }, vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: WATER_PARS + `uniform sampler2D uCloud; uniform vec3 uSunD; uniform float uPolar; void main(){ vec3 d=normalize(vW-cameraPosition),c;
      if(uUnder>.5) c=waterFog(d); else { float y=max(d.y,0.); c=mix(uHaze*1.16,uZen,pow(y,.55)); float ng=1.-uDay; if(ng>.3){ vec3 sd=floor(d*170.); float st=fract(sin(dot(sd,vec3(12.9,78.2,37.7)))*43758.5); c+=vec3(.8,.9,1.)*step(.9965,st)*(.5+.5*sin(uTime*2.+st*900.))*smoothstep(.3,.9,ng)*smoothstep(0.,.2,y)*(1.-uStorm); float mo=max(dot(d,normalize(vec3(-.35,.42,-.8))),0.); c+=vec3(.75,.85,1.)*(smoothstep(.9988,.9992,mo)*1.6+pow(mo,60.)*.12)*ng*(1.-uStorm*.9); } if(uPolar>.5&&ng>.2){ vec2 a=d.xz/(y+.35); for(int i=0;i<3;i++){ float fi=float(i),w=a.y+.35*sin(a.x*1.7+uTime*.07+fi*2.1)+.16*sin(a.x*4.3-uTime*.11+fi),b=exp(-pow((w+.55-fi*.62)*(7.-fi),2.)),r=.55+.45*texture2D(uCloud,vec2(a.x*.9+uTime*.01,fi*.3+a.y*.05)).r; c+=mix(vec3(.08,1.,.45),vec3(.55,.2,.95),clamp(y*1.3+fi*.12-.25,0.,1.))*b*r*(.75-.18*fi)*smoothstep(.04,.3,y)*smoothstep(.2,.75,ng)*(1.-uStorm); } } vec2 q=d.xz/(y+.18); float n=texture2D(uCloud,q*.07+uTime*.0006).r*.65+texture2D(uCloud,q*.21-uTime*.0009).r*.35; float k=smoothstep(.5-uStorm*.42,.72-uStorm*.3,n)*smoothstep(.0,.16-uStorm*.12,y); c=mix(c,mix(vec3(.98,.97,.95),uHaze,.5+.5*uStorm)*(.75+.35*smoothstep(.75,.5,n))*(.06+.94*uDay)*(1.-.45*uStorm),k*.9); c+=vec3(.6,.7,1.)*uFlash*(.5+k); float s=max(dot(d,uSunD),0.); c+=vec3(1.,.85,.6)*uDay*(1.-uStorm)*(pow(s,900.)*9.*(1.-k)+pow(s,40.)*.22+pow(s,6.)*.08); }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  /* sea surface */
  const depthTex = (H, w, h) => { const d = new Uint8Array(w * h * 4); for (let i = 0; i < H.length; i++) d[i * 4] = clamp((H[i] + 8) / 10) * 255; const t = new THREE.DataTexture(d, w, h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }, hT = depthTex(H, NX + 1, NZ + 1), hI = depthTex(HI, ICE.n + 1, ICE.n + 1), hTr = depthTex(HT, TROP.nx + 1, TROP.nz + 1), uH = { value: hT }, uHR = { value: new THREE.Vector4(X0, Z0, NX * CELL, NZ * CELL) };
  const surfG = new THREE.PlaneGeometry(2, 2, 110, 110).rotateX(-Math.PI / 2); { const p = surfG.attributes.position; for (let i = 0; i < p.count; i++) { const f = v => Math.sign(v) * (Math.abs(v) * 26 + Math.abs(v) ** 5 * 724); p.setXYZ(i, f(p.getX(i)), 0, f(p.getZ(i))); } } // fine near you, coarse at the horizon
  const uAmp = { value: .05 }, uTsu = { value: new THREE.Vector3(0, -400, 0) };
  const surf = new THREE.Mesh(surfG, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { ...water, uAmp, uTsu, uN: { value: waveT }, uH, uHR, uSunD: { value: sunDir } }, vertexShader: 'uniform float uTime; varying vec3 vW; varying vec3 vS;' + WAVE + ' void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; vS=swell(vW.xz,uTime); vW.y+=vS.x; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: WATER_PARS + `uniform sampler2D uN; uniform vec3 uSunD; varying vec3 vS;` + WAVE + ` void main(){ vec3 v=vW-cameraPosition; float d=length(v); vec3 dir=v/d; vec2 p=vW.xz;
      vec3 n=texture2D(uN,p*.045+uTime*vec2(.008,.012)).xyz+texture2D(uN,p*.13-uTime*vec2(.017,.006)).xyz*.8+texture2D(uN,p*.41+uTime*vec2(.02,.03)).xyz*.35-1.075; float at=1./(1.+d*.012); vec3 N=normalize(vec3(n.x*(.55+uStorm)*at-vS.y,1.,n.y*(.55+uStorm)*at-vS.z));
      float dep=depthAt(p)+surge(p.y);
      vec3 c; float a;
      if(uUnder>.5){ float ct=dir.y+(n.x+n.y)*(.09+uStorm*.1)-dot(dir.xz,vS.yz); float win=smoothstep(.60,.72,ct); vec3 T=exp(-d*uAbs); c=mix(uFogC*1.25+vec3(.02,.05,.05)*uSun,vec3(.75,.95,1.)*1.5*uSun+pow(max(dot(normalize(dir+vec3(n.x,0.,n.y)*.25),uSunD),0.),60.)*5.*uSun,win); c+=caustic(vec3(p.x,0.,p.y))*.7*uSun; c=c*T+waterFog(dir)*(1.-T); a=1.; }
      else { float f=.02+.98*pow(1.-max(dot(-dir,N),0.),5.); vec3 r=reflect(dir,N); r.y=abs(r.y); vec3 sk=mix(uHaze*1.16,uZen,pow(r.y,.55))+vec3(.6,.7,1.)*uFlash*.5; vec3 body=mix(vec3(.05,.42,.42),vec3(.008,.1,.17),smoothstep(.3,7.,dep))*(uDay*.96+.04)*(1.-.45*uStorm); c=mix(body,sk,f); c+=vec3(1.,.9,.7)*pow(max(dot(r,uSunD),0.),420.)*7.*uDay*(1.-uStorm);
        a=clamp(smoothstep(-.02,3.5,dep)*.72+f+.05,0.,1.); float w=sin(dep*7.-uTime*.9+n.x*2.5); float foam=smoothstep(.42,.0,dep+w*.1+n.y*.16)+smoothstep(.86,1.,w)*smoothstep(1.4,.2,dep)*.8; foam*=.55+.7*texture2D(uCaus,p*.5).r+.25*n.x; if(uTsu.x>.5){ float sl=smoothstep(.12,.45,abs(vS.z)),hi=surge(p.y)/uTsu.x,st=texture2D(uCaus,vec2(p.x*.09,vW.y*.05-uTime*.16)).r; c=mix(c,mix(vec3(.004,.07,.1),vec3(.05,.42,.42),smoothstep(.45,.95,hi))*(uDay*.9+.1),sl*.85); foam+=sl*(smoothstep(.8,.97,hi+n.x*.1)+st*.8*smoothstep(.1,.5,hi)+smoothstep(.12,.0,hi)*.8); } foam+=smoothstep(.35,.95,(vS.x-surge(p.y))/max(uAmp,.01)+n.x*.5)*uStorm*.7; c=mix(c,vec3(.95,.98,1.)*(uDay*.9+.1)*(1.-.35*uStorm),clamp(foam,0.,.92)); a=max(a,clamp(foam,0.,.92))*smoothstep(-.12,.03,dep+.05*w); c=mix(c,uHaze,1.-exp(-d*(.0016+uStorm*.006))); }
      gl_FragColor=vec4(c,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); surf.renderOrder = 5; surf.frustumCulled = false; scene.add(surf);

  /* rain */
  const uWet = { value: 0 }, RN = 1100, rp = new Float32Array(RN * 6), re = new Float32Array(RN * 2); for (let i = 0; i < RN; i++) { const x = R(), y = R(), z = R(); rp.set([x, y, z, x, y, z], i * 6); re[i * 2 + 1] = 1; } const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('e', new THREE.BufferAttribute(re, 1)); const rCam = { value: new THREE.Vector3() };
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...water, uWet, rCam, uPolar }, vertexShader: `attribute float e; uniform float uTime,uPolar; uniform vec3 rCam; varying float a; void main(){ vec3 L=vec3(26.,16.,26.),s=mix(vec3(1.6,-19.,.9),vec3(1.5,-1.9,.8)*(.7+position.y*.6),uPolar),q=position*L+s*uTime; q.xz+=uPolar*.4*vec2(sin(uTime*1.3+position.y*40.),cos(uTime+position.x*50.)); q=mod(q-rCam,L)-L*.5; vec3 w=q+rCam+s*e*.028; a=(1.-e*.7)*smoothstep(13.,6.,length(q.xz)); if(w.y<0.||(uPolar>.5&&abs(w.x)<11.4&&abs(w.z-456.)<7.1&&w.y<5.5&&(abs(w.x)<4.7||length(vec3(abs(w.x)-8.,w.y-1.8,w.z-456.))<3.5||w.y<4.))||(abs(w.x-${POD.x.toFixed(1)})<3.9&&abs(w.z-${POD.z.toFixed(1)})<${(POD.half + .1).toFixed(1)}&&w.y<${(POD.floor + POD.y0 + POD.R).toFixed(1)})) a=0.; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: 'uniform float uWet; uniform vec3 uHaze; varying float a; void main(){ gl_FragColor=vec4(uHaze*1.7+.25,a*uWet*.85); }' })); rain.frustumCulled = false; rain.renderOrder = 8; rain.visible = false; scene.add(rain);

  /* drifting particles that always surround the camera */
  const uCam = { value: new THREE.Vector3() }, uDeep = { value: 0 }, uDry = { value: 0 }, NP = 1500, pp = new Float32Array(NP * 3).map(() => R()), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); const uPx = { value: 900 };
  const snow = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...water, uCam, uDeep, uDry, uPx, uLamp: { value: 0 } }, vertexShader: `uniform float uTime,uDeep,uPx,uSun,uLamp,uDry; uniform vec3 uCam; varying float vA; varying vec3 vC; void main(){ float L=22.; vec3 p=position*L+vec3(sin(uTime*.2+position.y*40.)*.4,-uTime*.11*(.5+position.x),cos(uTime*.17+position.x*50.)*.4); p=mod(p-uCam,L)-L*.5; float d=length(p); vec4 q=viewMatrix*vec4(p+uCam,1.); gl_Position=projectionMatrix*q; float s=fract(position.x*91.7); float glow=step(.93,s)*uDeep*pow(.5+.5*sin(uTime*1.7+s*900.),4.);
      gl_PointSize=clamp(uPx*(.007+.012*s+glow*.02)/max(-q.z,.1),1.,14.); vA=smoothstep(L*.5,L*.2,d)*smoothstep(.25+uDry*1.1,1.+uDry*.9,d)*(.05+.3*uSun+uLamp*.22)+glow*.8; vC=mix(vec3(.75,.9,.95),vec3(.2,.75,1.),step(.01,glow)); if(p.y+uCam.y>-.05) vA=0.; }`, fragmentShader: 'varying float vA; varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vC,vA*smoothstep(.5,.1,r)); }' })); snow.frustumCulled = false; snow.renderOrder = 6; scene.add(snow);

  /* shafts of light */
  const ray = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, -.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...water, uCam }, vertexShader: `uniform float uTime; uniform vec3 uCam; varying vec2 vU; varying float vF; void main(){ vU=uv; vec3 b=instanceMatrix[3].xyz; float L=46.; vec2 c=mod(b.xz-uCam.xz,L)-L*.5; vF=smoothstep(L*.5,L*.25,length(c))*smoothstep(1.5,5.,length(c))*(.5+.5*sin(uTime*.35+b.x*3.)); float an=b.y; vec2 f=normalize(c+vec2(.001)); vec2 r=vec2(-f.y,f.x); vec3 p=vec3(uCam.x+c.x,0.,uCam.z+c.y)+vec3(r.x,0.,r.y)*position.x*(1.4+2.*fract(an*7.)*(1.-position.y*.6))+vec3(-.45,.8,.35)*position.y*24.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'uniform float uSun; varying vec2 vU; varying float vF; void main(){ float e=sin(vU.x*3.1416); gl_FragColor=vec4(vec3(.55,.9,.95),e*e*pow(vU.y,1.4)*vF*.12*uSun); }' }), 34); for (let i = 0; i < 34; i++) ray.setMatrixAt(i, M(R() * 46, R(), R() * 46)); ray.frustumCulled = false; ray.renderOrder = 7; scene.add(ray);

  /* vent smoke */
  const sN = vents.length * 26, sp = new Float32Array(sN * 3), sd = new Float32Array(sN); for (let i = 0; i < sN; i++) { sp.set(vents[i % vents.length], i * 3); sd[i] = R(); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
  const smoke = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...water, uPx }, vertexShader: 'attribute float seed; uniform float uTime,uPx; varying float vA; void main(){ float t=fract(seed+uTime*.07); vec3 p=position+vec3(sin(seed*50.+t*5.)*t*1.4,t*9.,cos(seed*70.+t*4.)*t*1.4); vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(uPx*(.35+t*2.4)/max(-q.z,.5),420.); vA=(1.-t)*smoothstep(0.,.08,t)*.4*exp(q.z*.05); }', fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.012,.012,.015),vA*smoothstep(.5,.0,r)); }' })); smoke.frustumCulled = false; smoke.renderOrder = 6; scene.add(smoke);

  /* how the light dies as you descend */
  const env = curve([ // depth, fog rgb, absorption rgb, sun, hemi
    [0, .035, .33, .40, .085, .034, .03, 1, 1.35], [12, .02, .25, .34, .09, .036, .031, .75, 1.1], [30, .008, .11, .2, .1, .042, .034, .42, 1.05], [60, .005, .055, .115, .1, .044, .035, .17, .95], [90, .0015, .018, .045, .1, .052, .042, .04, .4], [115, .0005, .005, .015, .08, .05, .042, .006, .2], [150, .0002, .0018, .006, .075, .046, .038, .0005, .13], [185, .00008, .0006, .0025, .078, .05, .042, 0, .06], [235, .00001, .0001, .0006, .08, .052, .044, 0, .032], [400, .00001, .0001, .0006, .08, .052, .044, 0, .032]]);
  const cA = new THREE.Color(), cB = new THREE.Color(), CLR = { day: new THREE.Color(.52, .68, .8), dusk: new THREE.Color(.78, .42, .28), night: new THREE.Color(.012, .022, .05), storm: new THREE.Color(.2, .24, .28), zD: new THREE.Color(.09, .27, .6), zK: new THREE.Color(.16, .17, .4), zN: new THREE.Color(.003, .006, .022), zS: new THREE.Color(.1, .13, .16) };
  W.update = (cam, t, px, lamp, xr, w) => {
    const rg = tropic(cam.x) ? 2 : polar(cam.z) ? 1 : 0, ts = w.tsu && rg !== 2 ? tsunami(w.tsu.t) : { A: 0, F: -400, B: 0 }; Object.assign(wave, ts); uTsu.value.set(ts.A, ts.F, ts.B); W.tsu = ts; wave.t = t; wave.amp = uAmp.value = .05 + w.storm * (xr ? .55 : 1.05); const dl = w.day * .97 + .03, sk = 1 - w.storm * .55;
    water.uHaze.value.copy(CLR.night).lerp(CLR.day, w.day).lerp(CLR.dusk, w.dusk * .75).lerp(cA.copy(CLR.storm).multiplyScalar(dl), w.storm * .85); water.uZen.value.copy(CLR.zN).lerp(CLR.zD, w.day).lerp(CLR.zK, w.dusk * .7).lerp(cB.copy(CLR.zS).multiplyScalar(dl), w.storm * .85); water.uDay.value = w.day; water.uStorm.value = w.storm; water.uFlash.value = w.flash;
    const under = cam.y < waveY(cam.x, cam.z), d = Math.max(0, -cam.y), e = env(Math.min(d, 399)), fk = (W.flood || 0) * smooth(25, 80, d), nk = smooth(120, 70, d), L6 = 1 - (1 - (.1 + .9 * w.day) * sk) * nk + w.flash * nk * .9; e[0] *= L6; e[1] *= L6; e[2] *= L6; e[6] *= Math.max(0, w.day * sk + w.flash * .6); e[7] *= 1 - (1 - (.26 + .74 * w.day) * sk) * nk + w.flash * nk; if (rg === 2) { const g = smooth(16, -14, cam.z); e[0] *= 1.1 - .5 * g; e[1] *= 1.2; e[2] *= 1.08 - .42 * g; e[3] *= .8; e[4] *= .72; e[5] *= .8 + .35 * g; } water.uTime.value = t; water.uUnder.value = under ? 1 : 0; uPx.value = px;
    water.uFogC.value.setRGB(e[0], e[1], e[2]); water.uFogUp.value.setRGB(e[0] * 2.6, e[1] * 2.1, e[2] * 1.8); water.uFogDn.value.setRGB(e[0] * .3, e[1] * .35, e[2] * .5); water.uAbs.value.set(e[3], e[4], e[5]).multiplyScalar(1 - .74 * fk); water.uSun.value = e[6];
    sun.intensity = under ? 2.6 * e[6] : 3.2 * (.05 + .95 * w.day) * (1 - w.storm * .75) + w.flash * 4; sun.color.set(0xfff1d8).lerp(cA.set(0xff8a48), w.dusk * .8).lerp(cB.set(0x86a8ff), w.night); hemi.intensity = under ? e[7] * 1.25 * (1 - .75 * smooth(.3, 1.2, inCave(cam.x, cam.y, cam.z) + .6)) : 1.5 * (.2 + .8 * w.day) * (1 - w.storm * .35) + w.flash * 2; if (under) hemi.intensity += .16 * fk; hemi.color.set(under ? 0x9fdcf0 : 0xcfe6ff); hemi.groundColor.set(under ? 0x35606a : polar(cam.z) ? 0xb8cfe0 : 0xa8946c);
    const po = W.polar = rg === 1; if (W.region !== rg) { W.region = rg; uPolar.value = +po; uH.value = [hT, hI, hTr][rg]; rg === 1 ? uHR.value.set(ICE.x0, ICE.z0, ICE.n * 2, ICE.n * 2) : rg === 2 ? uHR.value.set(TROP.x0, TROP.z0, TROP.nx * 2, TROP.nz * 2) : uHR.value.set(X0, Z0, NX * CELL, NZ * CELL); if (W.ice) W.ice.visible = po; if (W.trop) W.trop.visible = rg === 2; if (W.hub) W.hub.visible = !rg; sun.target.position.set(rg === 2 ? TROP.base.x - 5 : 0, po ? 1 : 3, po ? 436 : rg === 2 ? 98 : 14); sun.position.copy(sun.target.position).addScaledVector(sunDir, 60); W.moved = true; } uCam.value.copy(cam); uDeep.value = Math.max(smooth(80, 120, d), w.night * .9); uWet.value = po ? Math.max(.55, w.storm) : w.storm; rCam.value.copy(cam); rain.visible = (po || w.storm > .06) && !under; for (const m of W.glow) m.material.color.setScalar(w.night * 2.2); uDry.value = W.dry ? 1 : 0; snow.material.uniforms.uLamp.value = lamp ? 1 : 0; sky.position.copy(cam); surf.position.set(cam.x, 0, cam.z); surf.visible = d < 75; ray.visible = under && d < 45; snow.visible = under; smoke.visible = d > 85; W.under = under; if (po) for (const m of W.wetOnly) m.visible = under;
    const far = (under ? lerp(62, 48, smooth(80, 130, d)) + 110 * fk : 330) * (xr ? .75 : 1); for (const L of [W.chunks, W.props]) for (const m of L) { if (m.userData.thin) m.count = Math.ceil(m.userData.full * (xr ? .5 : 1)); const s = m.boundingSphere || m.geometry.boundingSphere; m.visible = !rg && Math.hypot(s.center.x - cam.x, s.center.y - cam.y, s.center.z - cam.z) - s.radius < (under || s.center.y > -3 || L === W.chunks ? far : 30) && (!m.userData.glow || w.night > .25); } if (rg === 2) { for (const f of W.fields) f.update(cam, under ? 60 : 34, xr); } if (rg === 2) for (const m of W.tropParts) { if (m.userData.thin) m.count = Math.ceil(m.userData.full * (xr ? .5 : 1)); const s = m.boundingSphere || m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - cam.x, s.center.y - cam.y, s.center.z - cam.z) - s.radius < (under ? far + 8 : m.userData.land ? 330 : 40); } return under;
  };
  W.HT = HT; W.kit = { SWAY, DRY, coralMat, fanMat, grassMat, leafMat, terMat, rockMat, rocks, blade, branch, brainG, tableG, spongeG, ball, capsule, barkT }; W.tropParts = []; W.wave = waveY; return W;
}
