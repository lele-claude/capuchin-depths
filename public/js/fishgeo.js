// Builds one animated, textured mesh per species from a compact description.
// Space: nose at z=+0.5, tail base at z=-0.5, y up, one unit = one body length.
import * as THREE from '../lib/three.module.min.js';
import { clamp, lerp, smooth, noise, fbm, pixels, std } from './util.js?v=e58696f903';

const CELL = { finA: [.01, .21, .01, .27], finB: [.24, .44, .01, .27], eye: [.56, .14, .095], mouth: [.70, .82, .02, .26], tooth: [.85, .98, .02, .12], glow: [.85, .98, .16, .26] };
const BV = v => .305 + .69 * v;

export const LOD = { k: 1 }; // <1 while building a cheaper distant copy
export class Builder {
  constructor() { this.p = []; this.uv = []; this.a = []; this.n = []; this.i = []; }
  // grid(nu,nv,fn) — fn(i,j) returns {p:[x,y,z],uv:[u,v],a:[jaw,flex,flap,sway]}
  grid(nu, nv, fn, flip = false) {
    if (LOD.k < 1) { nu = Math.max(1, Math.round(nu * LOD.k)); nv = Math.max(nv > 4 ? 4 : 1, Math.round(nv * LOD.k)); nv += nv & 1 && nv > 4; }
    const g = new THREE.BufferGeometry(), P = [], I = [], base = this.p.length / 3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const o = fn(i / nu, j / nv); P.push(...o.p); this.uv.push(...o.uv); this.a.push(...(o.a || [0, 0, 0, 0])); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; flip ? I.push(a, a + 1, b, b, a + 1, b + 1) : I.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    this.p.push(...P); this.n.push(...g.attributes.normal.array); for (const x of I) this.i.push(x + base);
    return base;
  }
  add(geo, m, cell, aux = [0, 0, 0, 0]) { // any three geometry, mapped into an atlas cell
    const g = geo.clone(); if (m) g.applyMatrix4(m); const base = this.p.length / 3, P = g.attributes.position, U = g.attributes.uv, c = CELL[cell];
    this.p.push(...P.array); this.n.push(...g.attributes.normal.array);
    for (let i = 0; i < P.count; i++) {
      if (cell === 'body') this.uv.push(clamp(.5 - P.getZ(i)), BV(clamp(.5 + P.getY(i) * 2)));
      else this.uv.push(lerp(c[0], c[1], clamp(U.getX(i), .05, .95)), lerp(c[2], c[3], clamp(U.getY(i), .05, .95)));
      this.a.push(...(typeof aux === 'function' ? aux(P.getX(i), P.getY(i), P.getZ(i)) : aux));
    }
    const ix = g.index ? g.index.array : [...Array(P.count).keys()]; for (const x of ix) this.i.push(x + base);
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aux', new THREE.Float32BufferAttribute(this.a, 4)); g.setIndex(this.i); return g;
  }
}

// Monotone-ish cubic through [t, ...values] keys
export function curve(keys) {
  return t => {
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const a = keys[Math.max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[Math.min(keys.length - 1, i + 2)], h = c[0] - b[0], s = clamp((t - b[0]) / h), out = [];
    for (let k = 1; k < b.length; k++) {
      const m = (c[k] - b[k]) / h, l = i ? (b[k] - a[k]) / (b[0] - a[0]) : m, r = d !== c ? (d[k] - c[k]) / (d[0] - c[0]) : m;
      const m0 = i ? (l * m <= 0 ? 0 : 2 * l * m / (l + m)) : m, m1 = m * r <= 0 ? 0 : 2 * r * m / (r + m);
      out.push((1 + 2 * s) * (1 - s) ** 2 * b[k] + s * (1 - s) ** 2 * h * m0 + s * s * (3 - 2 * s) * c[k] + s * s * (s - 1) * h * m1);
    }
    return out;
  };
}

function finMesh(B, f, scale = 1) {
  const cell = CELL[f.cell || 'finA'], n = LOD.k < 1 ? 8 : f.n || 20, H = curve(f.h.map((v, i) => [i / (f.h.length - 1), v]));
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const side = (m, off) => B.grid(n, 5, (s, k) => {
    let h = H(s)[0]; if (f.spiny && s < f.spiny) h *= (Math.round(s * n) % 2 ? .8 : 1.06);
    const d = norm([0, 1, 2].map(i => lerp(f.d0[i], f.d1[i], s))), o = [0, 1, 2].map(i => lerp(f.p0[i], f.p1[i], s) + d[i] * h * k);
    o[2] -= (f.sweep || 0) * k * k * h; if (f.droop) o[1] -= f.droop * k * k * h;
    const th = (f.thick || 0) * (1 - k * .92) * Math.pow(Math.sin(Math.PI * clamp(s * .96 + .02)), .5) * off;
    if (f.flat) o[1] += th; else o[0] += th;
    o[0] *= m; return { p: o, uv: [lerp(cell[0], cell[1], s), lerp(cell[2], cell[3], k)], a: [0, k * (f.flex ?? 1) * (f.thick ? .25 : 1), (f.flap || 0) * k * h * (m || 1) * m, 0] };
  }, (off > 0) !== (m > 0) !== !!f.flat);
  for (const m of f.pair ? [1, -1] : [1]) { side(m, 1); if (f.thick) side(m, -1); }
}

export function buildFish(s) {
  const B = new Builder(), prof = curve(s.prof), mo = s.mouth || { m0: 0, m1: .06, y0: prof(0)[0], y1: prof(.05)[1] * .4 };
  const roof = t => lerp(mo.y0, mo.y1, clamp((t - mo.m0) / (mo.m1 - mo.m0)));
  const e = s.square || .85, NL = s.nl || 40, NR = s.nr || 11;
  const ring = (v, w, top, bot, ex, z) => { // v 0..1 goes belly -> back on +x, then back -> belly on -x
    const side = v <= .5 ? 1 : -1, ph = (v <= .5 ? v * 2 : 2 - v * 2) * Math.PI;
    return [[side * w * Math.pow(Math.max(0, Math.sin(ph)), ex), (top + bot) / 2 - (top - bot) / 2 * Math.cos(ph), z], ph / Math.PI];
  };
  // body
  B.grid(NL, NR * 2, (i, v) => {
    const t = Math.pow(i, 1.25); let [top, bot, w] = prof(t), ex = e;
    if (t >= mo.m0 && t < mo.m1) { const q = mo.m0 > 0 ? smooth(mo.m0 - .001, mo.m0 + .012, t) : 1; bot = Math.max(bot, lerp(bot, Math.min(roof(t), top - .001), q)); ex = lerp(e, .5, q); }
    const [p, bv] = ring(v, w, top, bot, ex, .5 - t), inside = t >= mo.m0 && t < mo.m1 && bv < .06;
    if (s.lump) { const k = 1 + s.lump * (fbm(t * 9 + 3, bv * 5 + (v > .5 ? 9 : 0), 3) - .5); p[0] *= k; p[1] *= k; }
    return { p, uv: inside ? [.76, .14] : [t * .985 + .007, BV(bv)] };
  });
  // lower jaw
  const jm = mo.m1 + .035, under = mo.under || 0;
  B.grid(12, 14, (i, v) => {
    const t = lerp(mo.m0 - under, jm, Math.pow(i, .8)), tt = Math.max(t, mo.m0), [, bot0, w0] = prof(Math.max(tt, .002)), q = clamp(i * 5);
    const top = Math.min(roof(tt), roof(mo.m1)) + (mo.m0 > 0 ? 0 : 0) - .001, rise = i === 0 ? 0 : 1, chin = mo.chin || .012;
    const w = w0 * (mo.jw || .97) * Math.pow(q, .5), bot = Math.min(bot0, top - chin * q) - (mo.drop || 0) * q * (1 - i);
    const [p, bv] = ring(v, w * rise, top - (1 - rise) * .001, lerp(top - .002, bot, Math.pow(q, .6)), .55, .5 - t);
    return { p, uv: bv > .9 ? [.76, .14] : [clamp(t * .985 + .007), BV(.04 + bv * .42)], a: [1, 0, 0, 0] };
  });
  // teeth
  if (s.teeth && (LOD.k === 1 || s.teeth.len > .03)) {
    const T = s.teeth;
    const row = (low) => { for (const m of [1, -1]) for (let k = 0; k < T.n; k++) {
      const q = (k + .5) / T.n, t = lerp(mo.m0 + (mo.m1 - mo.m0) * .03, mo.m1 * .93 + mo.m0 * .07, q), w = prof(Math.max(t, .004))[2] * .86;
      const L = T.len * (T.fang && k === (low ? T.fang[0] : T.fang[1]) ? T.fang[2] : lerp(.65, 1, Math.abs(Math.sin(k * 2.4 + (low ? 1 : 0))))) * lerp(1, .5, q), r = L * (T.r || .13);
      const x = m * (k === 0 ? w * .55 : w), y = roof(t) + (low ? -.004 : .004), z = .5 - t + (low ? under * (1 - q) : 0), dir = low ? 1 : -1;
      B.grid(4, 5, (i, j) => { const a = j * Math.PI * 2, rr = r * (1 - i) + .0002, c = T.curve ?? .25; return { p: [x + Math.cos(a) * rr - m * i * i * L * .08, y + dir * i * L, z + Math.sin(a) * rr * dir - i * i * L * c], uv: [lerp(.86, .97, j), lerp(.03, .11, i)], a: [low ? 1 : 0, 0, 0, 0] }; });
    } };
    if (T.where !== 'upper') row(true); if (T.where !== 'lower') row(false);
  }
  // eyes
  if (s.eye) {
    const [t, y, r, out = .35, fw = .15] = s.eye, [top, bot, w] = prof(t), c = (top + bot) / 2, sn = Math.sqrt(Math.max(.05, 1 - ((y - c) / ((top - bot) / 2)) ** 2));
    for (const m of [1, -1]) {
      const x = s.eyeX ?? w * Math.pow(sn, e), d = new THREE.Vector3(m, s.eyeUp || 0, fw).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
      B.grid(7, 18, (i, j) => {
        const a = j * Math.PI * 2, th = i * 1.6, v = new THREE.Vector3(Math.sin(th) * Math.cos(a), Math.sin(th) * Math.sin(a), Math.cos(th) * .75).multiplyScalar(r).applyQuaternion(q);
        return { p: [m * x + v.x - m * r * (1 - out) * .75, y + v.y, .5 - t + v.z], uv: [CELL.eye[0] + Math.cos(a) * CELL.eye[2] * i * .97, CELL.eye[1] + Math.sin(a) * CELL.eye[2] * i * .97] };
      });
    }
  }
  for (const f of s.fins || []) finMesh(B, f);
  if (s.extra) s.extra(B, prof);
  return { geo: B.done(), hinge: [roof(mo.m1), .5 - mo.m1] };
}

const hex = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255); };
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function paintFish(s, seed) {
  const k = s.skin, back = hex(k.back), side = hex(k.side || k.back), belly = hex(k.belly), fa = hex(k.finA || k.side || k.back), fb = hex(k.finB || k.finA || k.side || k.back), iris = hex(k.iris || '#c9a53a'), mouth = hex(k.mouth || '#5a1f22'), glow = hex(k.glow || '#7fe9ff'), pupil = hex(k.pupil || '#050608');
  const N = k.scales || 0, SZ = s.tex || 512;
  return pixels(SZ, SZ, k.all || ((u, v) => {
    if (v > .295) {
      const b = clamp((v - .305) / .69), wob = (fbm(u * 9 + seed, b * 6, 3) - .5);
      let c = b > .5 ? mix(side, back, smooth(k.b0 ?? .55, k.b1 ?? .85, b + wob * .12)) : mix(belly, side, smooth(k.s0 ?? .12, k.s1 ?? .45, b + wob * .1)), h = 0, em = 0;
      if (N) { // overlapping scale rows
        const y = b * N * (k.asp || .55), r = Math.floor(y * 2), x = u * N + (r % 2 ? .5 : 0), fx = x - Math.floor(x), fy = y * 2 - r, d = Math.hypot((fx - .15) * .95, (fy - .5) * .95);
        const f = smooth(.95, .45, d) * smooth(k.head || .2, (k.head || .2) + .06, u); h += f * .5; const sh = (k.shine ?? .22) * smooth(k.head || .2, (k.head || .2) + .06, u); c = c.map(q => q * (1 - sh * .7 + sh * 1.5 * f + (noise(Math.floor(x) * 3.1, r * 1.7) - .5) * sh * .7));
      } else { const g = fbm(u * 70, b * 50, 2) - .5; h += g * (k.rough || .35); c = c.map(q => q * (1 + g * (k.grain || .25))); }
      c = c.map(q => q * (1 + wob * (k.mottle || .15)));
      for (const p of k.marks || []) {
        const col = p.rgb || (p.rgb = hex(p.c)); let a = 0; const wv = (p.wave || 0) * (fbm(u * 8, b * 8 + 40, 3) - .5);
        if (p.h) a = smooth(p.h[1], p.h[1] * .55, Math.abs(b + wv - p.h[0] - (p.slope || 0) * (u - .4))) * smooth(p.u?.[0] ?? -.1, (p.u?.[0] ?? -.1) + .03, u) * (1 - smooth((p.u?.[1] ?? 1.1) - .03, p.u?.[1] ?? 1.1, u));
        if (p.bars) { const q = (u + wv + (p.lean || 0) * b - p.bars[0]) / (p.bars[1] - p.bars[0]); if (q > 0 && q < 1) a = smooth(1 - p.bars[3] * 2.4, 1 - p.bars[3] * 1.2, 1 - 2 * Math.abs((q * p.bars[2]) % 1 - .5)) * smooth(p.v?.[0] ?? 0, (p.v?.[0] ?? 0) + .15, b); }
        if (p.dot) a = smooth(p.dot[2], p.dot[2] * .6, Math.hypot(u - p.dot[0], (b - p.dot[1]) * (p.dot[3] || .7)));
        if (p.spots) { const gx = u * p.spots[0], gy = b * p.spots[0] * .6, ix = Math.floor(gx), iy = Math.floor(gy), rr = noise(ix * 7.7 + seed, iy * 5.3) * p.spots[1]; a = smooth(rr, rr * .5, Math.hypot(gx - ix - .5 + (noise(ix * 3.3, iy * 9.1) - .5) * .5, gy - iy - .5)) * smooth(p.v?.[0] ?? 0, (p.v?.[0] ?? 0) + .1, b) * (1 - smooth((p.v?.[1] ?? 1.1) - .1, p.v?.[1] ?? 1.1, b)); }
        if (p.region) a = smooth(p.region[0], p.region[0] + (p.region[4] || .05), u + wv) * (1 - smooth(p.region[1] - (p.region[4] || .05), p.region[1], u + wv)) * smooth(p.region[2] - .05, p.region[2], b + wv) * (1 - smooth(p.region[3], p.region[3] + .05, b + wv));
        a *= p.a ?? 1; c = mix(c, col, a); if (p.em) em = Math.max(em, a * p.em);
      }
      if (k.photo) { const q = u * k.photo[0], f = Math.hypot((q % 1) - .5, (b - k.photo[1]) * k.photo[0] * .7), a = smooth(.3, .12, f) * smooth(.1, .15, u); c = mix(c, glow, a); em = Math.max(em, a); }
      if (k.gill) { const g = u - k.gill - .035 * Math.sin(b * Math.PI) , a = smooth(.009, .001, Math.abs(g)) * smooth(.12, .2, b) * smooth(.88, .75, b); c = mix(c, c.map(q => q * .35), a); h -= a * .9; }
      if (k.slits) for (let i = 0; i < 5; i++) { const g = u - k.slits - i * .014 - (b - .5) * .03, a = smooth(.0035, .001, Math.abs(g)) * smooth(.28, .33, b) * smooth(.66, .6, b); c = mix(c, [.02, .015, .015], a * .85); h -= a; }
      if (k.lateral) { const a = smooth(.012, .003, Math.abs(b - k.lateral - .06 * Math.sin(u * 3))) * smooth(.22, .27, u); c = mix(c, c.map(q => q * .55), a * .6); h -= a * .25; }
      if (k.veins) { const q = Math.abs(fbm(u * 14 + 5, b * 10, 4) - .5), a = smooth(.03, .0, q); c = mix(c, hex(k.veins), a * .55); }
      if (k.custom) [c, h] = k.custom(u, b, c, h);
      if (k.wrinkle) h += Math.sin((u + wob * .12) * k.wrinkle) * .25;
      return [...c, em, h];
    }
    const inC = (c, m = .012) => u > c[0] - m && u < c[1] + m && v > c[2] - m && v < c[3] + m;
    for (const [c, f] of [[CELL.finA, fa], [CELL.finB, fb]]) if (inC(c)) {
      const s1 = (u - c[0]) / (c[1] - c[0]), q = clamp((v - c[2]) / (c[3] - c[2])), ray = .5 + .5 * Math.cos(s1 * (k.rays || 20) * Math.PI * 2), R = Math.pow(ray, 3), n = fbm(s1 * 8, q * 8 + seed, 3);
      let o = f.map(z => z * (k.flesh ? .85 + n * .3 : .85 + R * .4 + (n - .5) * .35)); if (k.finTip) o = mix(o, hex(k.finTip), smooth(k.tip ?? .7, (k.tip ?? .7) + .12, q)); if (k.finRoot) o = mix(hex(k.finRoot), o, smooth(0, .5, q));
      return [...o, 0, k.flesh ? n * .3 : R * .45];
    }
    const ex = (u - CELL.eye[0]) / CELL.eye[2], ey = (v - CELL.eye[1]) / CELL.eye[2], er = Math.hypot(ex, ey);
    if (er < 1.25) {
      const an = Math.atan2(ey, ex), P = k.pupilR ?? .42, py = k.slitEye ? Math.hypot(ex * 2.6, ey) : er, st = noise(an * 9 + 50, er * 5) * .4 + noise(an * 26 + 90, 3) * .3; let c = iris.map(z => z * (.55 + st + smooth(P, P + .2, er) * .25));
      c = mix(c, [.03, .03, .03], smooth(.66, .78, er)); c = mix(pupil, c, smooth(P - .03, P + .04, py)); c = mix(c, [1, 1, 1], smooth(.13, .06, Math.hypot(ex - .22, ey - .3)) * (k.catch ?? .95));
      return [...c, (k.eyeGlow || 0) * smooth(.75, .6, er), 0];
    }
    if (inC(CELL.mouth, .025)) { const n = fbm(u * 60, v * 40, 3); return [...mouth.map(z => z * (.6 + n * .7)), 0, n * .4]; }
    if (inC(CELL.tooth, .02)) { const q = clamp((v - .02) / .1); return [.93 - (1 - q) * .15, .9 - (1 - q) * .22, .8 - (1 - q) * .3, 0, 0]; }
    if (inC(CELL.glow, .02)) return [...glow, 1, 0];
    return [...side, 0, 0];
  }), { bump: k.bump ?? .9 });
}

const VP = `varying float vGold; attribute vec4 aux; attribute vec4 anim; uniform vec4 uSwim; uniform vec4 uJaw;`; // uSwim: amp, waves, headAmp, flutter; uJaw: hingeY, hingeZ, gape, sling
export const SWIM = `
 { float op=anim.z*aux.x; float cA=cos(op*uJaw.z), sA=sin(op*uJaw.z);
   vec2 q=transformed.yz-uJaw.xy; transformed.yz=mix(transformed.yz,uJaw.xy+vec2(q.x*cA-q.y*sA,q.x*sA+q.y*cA),step(.001,aux.x)); transformed.z+=uJaw.w*op;
   float s=clamp(.5-position.z,0.,1.8); float w=anim.y*uSwim.x*(uSwim.z+(1.-uSwim.z)*s*s);
   transformed.x+=w*sin(s*uSwim.y*6.2832-anim.x)+aux.y*uSwim.w*sin(anim.x*.8+position.y*14.+s*9.+anim.w*6.);
   transformed.y+=aux.z*sin(anim.x*.5+anim.w)*anim.y;
   transformed.xy+=aux.w*vec2(sin(uTime*1.3+anim.w*9.+position.z*4.),cos(uTime*.9+anim.w*5.)); }`;
export function fishMaterial(s, maps, hinge) {
  const w = s.swim || [.09, .9, .12, .006];
  return std({ ...maps, side: THREE.DoubleSide, roughness: s.skin.roughness ?? .42, metalness: s.skin.metal ?? .12, normalScale: new THREE.Vector2(.8, .8) }, {
    vertPars: VP + (s.vertPars || ''), vert: 'vGold=step(1.5,anim.w);' + (s.vert || SWIM), frag: `totalEmissiveRadiance+=diffuseColor.rgb*diffuseColor.a*uGlowK;diffuseColor.a=1.; if(vGold>.5){ float l=dot(diffuseColor.rgb,vec3(.3,.5,.2)); diffuseColor.rgb=mix(vec3(.5,.24,.02),vec3(1.,.72,.2),smoothstep(.0,.5,l)); metalnessFactor=.75; roughnessFactor=.24; totalEmissiveRadiance+=diffuseColor.rgb*(.16+.5*pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.)); }`, fragPars: 'uniform float uGlowK; varying float vGold;', key: 'fish' + (s.vert ? s.id : ''),
    uniforms: { uSwim: { value: new THREE.Vector4(...w) }, uJaw: { value: new THREE.Vector4(hinge[0], hinge[1], s.gape ?? .5, s.sling ?? 0) }, uGlowK: { value: s.glowK ?? 2.5 }, ...(s.uniforms || {}) }
  });
}
