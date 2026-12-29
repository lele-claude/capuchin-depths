// Shared helpers: noise, procedural textures, and the underwater lighting patch every material uses.
import * as THREE from '../lib/three.module.min.js';

export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hash = (x, y, z = 0) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// Value noise. `per` makes it tile so textures repeat without seams.
export function noise(x, y, per = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const m = per ? (n => ((n % per) + per) % per) : (n => n);
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(m(xi), m(yi)), hash(m(xi + 1), m(yi)), u), lerp(hash(m(xi), m(yi + 1)), hash(m(xi + 1), m(yi + 1)), u), v);
}
export function fbm(x, y, oct = 4, per = 0) {
  let s = 0, a = .5, t = 0;
  for (let i = 0; i < oct; i++) { s += a * noise(x + i * 17.3 * (per ? 0 : 1), y, per); t += a; a *= .5; x *= 2; y *= 2; per *= 2; }
  return s / t;
}
export function worley(x, y, per) {
  const xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const a = ((xi + i) % per + per) % per, b = ((yi + j) % per + per) % per;
    const dx = xi + i + hash(a, b, 1) - x, dy = yi + j + hash(a, b, 2) - y, d = Math.hypot(dx, dy);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return [d1, d2];
}

// fn(u,v) -> [r,g,b,emission,height], colours 0..1 in sRGB. Emission travels in the alpha channel.
export function pixels(w, h, fn, { bump = 1, repeat = false, normal = true } = {}) {
  const col = new Uint8Array(w * h * 4), H = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = fn((x + .5) / w, (y + .5) / h), i = y * w + x;
    for (let k = 0; k < 3; k++) col[i * 4 + k] = clamp(c[k]) * 255;
    col[i * 4 + 3] = clamp(c[3] || 0) * 255; H[i] = c[4] || 0;
  }
  if (!normal) return { w, h, col };
  const n = new Uint8Array(w * h * 4), at = (x, y) => repeat ? H[((y + h) % h) * w + (x + w) % w] : H[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * bump * 4, dy = (at(x, y - 1) - at(x, y + 1)) * bump * 4, l = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    n[i] = (dx * l * .5 + .5) * 255; n[i + 1] = (dy * l * .5 + .5) * 255; n[i + 2] = (l * .5 + .5) * 255; n[i + 3] = 255;
  }
  return { w, h, col, n };
}
export function toMaps({ w, h, col, n }, repeat = false) {
  const finish = (data, srgb) => {
    const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  };
  return n ? { map: finish(col, true), normalMap: finish(n, false) } : { map: finish(col, true) };
}
export const makeMaps = (w, h, fn, o = {}) => toMaps(pixels(w, h, fn, o), o.repeat);

const causticTex = makeMaps(256, 256, (u, v) => {
  const wx = u * 6 + .35 * Math.sin(v * Math.PI * 4), wy = v * 6 + .35 * Math.sin(u * Math.PI * 4);
  const [a, b] = worley(wx, wy, 6), e = Math.pow(1 - clamp((b - a) * 1.5), 4);
  return [e, e, e, 0, 0];
}, { repeat: true, normal: false }).map;
causticTex.colorSpace = THREE.NoColorSpace;

// One set of uniforms shared by every material, so changing depth re-tints the whole world at once.
export const water = {
  uTime: { value: 0 }, uUnder: { value: 0 }, uAbs: { value: new THREE.Vector3(.09, .035, .03) },
  uFogC: { value: new THREE.Color() }, uFogUp: { value: new THREE.Color() }, uFogDn: { value: new THREE.Color() },
  uSun: { value: 1 }, uHaze: { value: new THREE.Color(.52, .68, .8) }, uZen: { value: new THREE.Color(.09, .27, .6) }, uDay: { value: 1 }, uStorm: { value: 0 }, uFlash: { value: 0 }, uShip: { value: new THREE.Vector4(0, 9999, 0, 0) }, uCaus: { value: causticTex }
};
export const WATER_PARS = `
uniform float uTime,uUnder,uSun,uDay,uStorm,uFlash; uniform vec3 uAbs,uFogC,uFogUp,uFogDn,uHaze,uZen; uniform sampler2D uCaus; varying vec3 vW;
vec3 waterFog(vec3 d){ return d.y>0. ? mix(uFogC,uFogUp,pow(d.y,1.3)) : mix(uFogC,uFogDn,pow(-d.y,.8)); }
float caustic(vec3 p){ vec2 q=(p.xz+p.y*vec2(.3,.2))*.11;
  return min(texture2D(uCaus,q+uTime*vec2(.013,.009)).r,texture2D(uCaus,q*1.31-uTime*vec2(.011,.014)).r); }
vec3 applyWater(vec3 c,float up){
  vec3 v=vW-cameraPosition; float d=length(v); vec3 dir=v/max(d,1e-4);
  if(vW.y<0.) c*=1.+caustic(vW)*5.*uSun*up*exp(vW.y*.07);
  if(uUnder>.5){ vec3 T=exp(-d*uAbs); c=c*T+waterFog(dir)*(1.-T); }
  else { if(vW.y<0.){ vec3 T=exp(vW.y/max(-dir.y,.18)*vec3(.16,.055,.045)); c=c*T+vec3(.012,.15,.19)*(uDay+.04)*(1.-T); }
    c=mix(c,uHaze,1.-exp(-d*(.0016+uStorm*.006))); }
  return c; }`;
export function wet(mat, { vert, vertPars = '', frag, fragPars = '', uniforms = {}, key = '', caustics = true } = {}) {
  const lit = !mat.isMeshBasicMaterial;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, water, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uTime;\n' + vertPars)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (vert || ''))
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wPos=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        wPos=instanceMatrix*wPos;
        #endif
        vW=(modelMatrix*wPos).xyz;`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WATER_PARS + fragPars)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.rgb=applyWater(gl_FragColor.rgb,${lit && caustics ? 'clamp(dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)*.8+.2,0.,1.)' : '0.'});`);
    if (frag) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + frag);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'wet' + key + lit;
  return mat;
}
export const std = (o, w) => wet(new THREE.MeshStandardMaterial({ roughness: .75, metalness: 0, ...o }), w);

export function mergeGeos(list) { // [geometry, matrix?, color?] -> one vertex-coloured geometry
  let nv = 0, ni = 0; const L = list.map(([g, m, c]) => { g = g.clone(); if (m) g.applyMatrix4(m); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); nv += g.attributes.position.count; ni += g.index.count; return [g, c, m && m.determinant() < 0]; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3).fill(1), I = new Uint32Array(ni);
  let v = 0, k = 0; const col = new THREE.Color();
  for (const [g, c, flip] of L) {
    const n = g.attributes.position.count; P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3);
    if (g.attributes.uv) U.set(g.attributes.uv.array, v * 2);
    if (g.attributes.color && c === undefined) C.set(g.attributes.color.array.subarray(0, n * 3), v * 3);
    else if (c !== undefined) { col.set(c); for (let i = 0; i < n; i++) C.set([col.r, col.g, col.b], (v + i) * 3); }
    const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { I[k++] = ix[i] + v; I[k++] = ix[i + (flip ? 2 : 1)] + v; I[k++] = ix[i + (flip ? 1 : 2)] + v; }
    v += n;
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setIndex(new THREE.BufferAttribute(I, 1)); return o;
}
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

// Tube along a list of [x,y,z,radius] points.
export function tube(pts, sides = 8, sub = 4) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), n = Math.max(2, (pts.length - 1) * sub);
  const g = new THREE.TubeGeometry(c, n, 1, sides), P = g.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n; c.getPointAt(t, q); const k = c.getUtoTmapping(t) * (pts.length - 1), a = Math.min(pts.length - 2, Math.floor(k)), r = lerp(pts[a][3], pts[a + 1][3], k - a);
    for (let j = 0; j <= sides; j++) { const id = i * (sides + 1) + j; v.fromBufferAttribute(P, id).sub(q).multiplyScalar(r).add(q); P.setXYZ(id, v.x, v.y, v.z); }
  }
  g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i <= n; i++) { const a = i * (sides + 1), b = a + sides; v.fromBufferAttribute(N, a).add(q.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } /* no seam along the side */ return g;
}

// a box with rounded edges, w by h by d
export function rbox(w, h, d, r = .04) {
  r = Math.min(r, w / 2, h / 2, d / 2); if (r < .016) return new THREE.BoxGeometry(w, h, d); const g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4), p = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2], q = [0, 0, 0], c = [0, 0, 0];
  for (let i = 0; i < p.count; i++) { let l = 0; for (let k = 0; k < 3; k++) { const t = p.getComponent(i, k), a = Math.abs(t), s = Math.sign(t), e = H[k] - r; c[k] = a < .1 ? 0 : s * e; q[k] = a < .1 ? 0 : a > .4 ? s : s * .42; } for (let k = 0; k < 3; k++) l += q[k] * q[k]; l = Math.sqrt(l) || 1; for (let k = 0; k < 3; k++) { N.setComponent(i, k, q[k] / l); p.setComponent(i, k, c[k] + q[k] / l * r); } } return g;
}
// texture coordinates from position, so one panel texture fits every part at the same size
export function worldUV(g, k = .17) { const p = g.attributes.position, n = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)); x > y && x > z ? U.setXY(i, p.getZ(i) * k, p.getY(i) * k) : y > z ? U.setXY(i, p.getX(i) * k, p.getZ(i) * k) : U.setXY(i, p.getX(i) * k, p.getY(i) * k); } return g; }
