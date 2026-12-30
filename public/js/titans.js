// The Kraken's arms and the Leviathan's tail: the shapes shared by the model, the shader and the collisions, and their two attacks.
import * as THREE from '../lib/three.module.min.js';
import { clamp, lerp, smooth } from './util.js?v=e58696f903';
const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);

/* ---------- Kraken arms: n = 0..9 (8 and 9 are the two long clubs), s = 0 at the mouth to 1 at the tip, one unit = its length ---------- */
export const armAngle = n => n > 7 ? (n === 8 ? .3 : Math.PI - .3) : (n + .5) / 8 * TAU, armLength = n => n > 7 ? .72 : .5 + .06 * Math.sin(n * 2.3);
export const armRadius = (n, s) => n > 7 ? (s > .82 ? .006 + .014 * Math.sin((s - .82) / .18 * Math.PI) : .009 - .003 * s) : .024 * Math.pow(1 - s, .8) + .0012;
export const armSpine = (n, s, out = new THREE.Vector3()) => { const club = n > 7, r = .042 + s * .2 * (club ? .7 : 1) + .05 * Math.sin(s * 4 + n), a = armAngle(n) + .5 * Math.sin(s * 3 + n * 1.7) * s; return out.set(Math.cos(a) * r, Math.sin(a) * r, -.01 + armLength(n) * s - .1 * s * s * (club ? 0 : 1)); };
// where that point is right now, waving about: the same sums as the shader below
export function armNow(n, s, time, open, out) { armSpine(n, s, out); const a = armAngle(n), q = s + .02, k = lerp(1, lerp(.35, 1, 1 - q), open * .8), u = Math.sin(q * 5 - time * .8 + a * 2) * .075 * q, w = Math.sin(q * 6.5 - time * .65 + a * 5) * .08 * q; out.x = out.x * k + Math.cos(a) * u - Math.sin(a) * w; out.y = out.y * k + Math.sin(a) * u + Math.cos(a) * w; out.z += open * q * .12 + Math.sin(q * 4 - time * .5 + a * 3) * .03 * q; return out; }
// uGrab: 0 = free, 1 = wound tight; uHold: hull radius, how far ahead its widest part starts
export const krakenU = { uGrab: { value: 0 }, uHold: { value: new THREE.Vector2(.09, .16) } };
export const KRAKEN_PARS = `uniform float uGrab; uniform vec2 uHold;
 vec3 kSpine(float n,float a,float s){ float c=step(7.5,n), r=.042+s*.2*mix(1.,.7,c)+.05*sin(s*4.+n), b=a+.5*sin(s*3.+n*1.7)*s; return vec3(cos(b)*r,sin(b)*r,-.01+mix(.5+.06*sin(n*2.3),.72,c)*s-.1*s*s*(1.-c)); }
 vec3 kWave(vec3 p,float a,float s,float o){ vec2 d=vec2(cos(a),sin(a)); p.xy=mix(p.xy,p.xy*mix(.35,1.,1.-s),o*.8); p.z+=o*s*.12; p.xy+=d*(sin(s*5.-uTime*.8+a*2.)*.075*s)+vec2(-d.y,d.x)*sin(s*6.5-uTime*.65+a*5.)*.08*s; p.z+=sin(s*4.-uTime*.5+a*3.)*.03*s; return p; }
 // the same arm wound around a hull lying straight ahead: over the glass, then spiralling along it, every other arm the other way
 vec3 kWrap(float n,float a,float s,float g){ float c=step(7.5,n), L=mix(.5+.06*sin(n*2.3),.72,c), w=mod(n,2.)*2.-1., R=(uHold.x+.013+.012*(w*.5+.5))*(1.+(1.-g)*1.5)+.006*sin(uTime*3.+s*9.+n)*(1.-g*.6), t=clamp(s/.3,0.,1.), v=max(0.,s-.3)*L, f=w*v*v/(v+.11)*1.02/uHold.x;
   return vec3(cos(a+f)*mix(.042,R,sin(t*1.5708)),sin(a+f)*mix(.042,R,sin(t*1.5708)),mix(-.01,uHold.y,t)+v*.56); }`;
export const KRAKEN_VERT = `{ float s=aux.y; if(s>0.){ float a=aux.z, n=aux.x-1.;
    if(uGrab<.001) transformed=kWave(transformed,a,s,anim.z); else { float q=s-.02, h=q>.97?-.02:.02, m=smoothstep(0.,.55,uGrab);
      vec3 c0=kSpine(n,a,q), t0=normalize((kSpine(n,a,q+h)-c0)*sign(h)), c1=mix(kWave(c0,a,s,anim.z),kWrap(n,a,q,uGrab),m), e1=mix(kWave(kSpine(n,a,q+h),a,s+h,anim.z),kWrap(n,a,q+h,uGrab),m), t1=normalize((e1-c1)*sign(h)), v=cross(t0,t1); float k=1./(1.+max(-.95,dot(t0,t1))); vec3 o=transformed-c0, N=objectNormal;
      transformed=c1+o+cross(v,o)+cross(v,cross(v,o))*k; N=N+cross(v,N)+cross(v,cross(v,N))*k;
      #ifdef USE_INSTANCING
      vNormal=normalize(normalMatrix*(mat3(instanceMatrix)*N));
      #endif
    } } else transformed.xy*=1.+.05*sin(anim.x)*smoothstep(-.1,-.35,position.z); }`;

/* ---------- Leviathan: the back half of the body can bend sideways into an arc ---------- */
export const BEND = .42, whipU = { uWhip: { value: 0 } };
export const LEVIATHAN_PARS = 'uniform float uWhip;';
export const LEVIATHAN_VERT = `if(abs(uWhip)>.01){ float u=max(0.,.5-position.z-${BEND}), h=uWhip*u, c=cos(h), s=sin(h); if(u>0.){ float x=transformed.x; transformed.x=(1.-c)/uWhip+x*c; transformed.z=${(.5 - BEND).toFixed(2)}-s/uWhip+x*s; vec3 N=vec3(objectNormal.x*c-objectNormal.z*s,objectNormal.y,objectNormal.x*s+objectNormal.z*c);
   #ifdef USE_INSTANCING
   vNormal=normalize(normalMatrix*(mat3(instanceMatrix)*N));
   #endif
 } }`;
const reach = (k, u) => Math.abs(k) < .01 ? 0 : (1 - Math.cos(k * u)) / k; // sideways distance of the tail at bend k

/* ---------- attacks: posed the same way on every screen from the hull, the clock and where the animal was ---------- */
const p = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), m4 = new THREE.Matrix4();
export const GRAB = { tight: 2.1, drag: 3.3, gone: 1.7 }, WHIP = { end: 3.4, along: .28 };
// Kraken: hull = [x, y, z, yaw]; A.t seconds since it took hold; A.free the moment it let go (0 = still holding)
export function poseGrab(e, A, hull) {
  const sz = e.sz, yaw = q.setFromAxisAngle(UP, hull[3]); A.from ||= e.p.clone().sub(v.set(hull[0], hull[1], hull[2])).applyQuaternion(yaw.clone().invert()); A.fq ||= yaw.clone().invert().multiply(e.q);
  const k = smooth(0, 1.25, A.t), out = A.free ? A.t - A.free : 0; p.copy(A.from).lerp(v.set(0, .35, -3.9), k); { const z = clamp(p.z, .9, 13), r = Math.hypot(p.x, p.y - .35, p.z - z), need = 5.6 * (1 - smooth(.8, 1, k)); if (r < need) { const f = need / (r || 1); p.x = (p.x || .01) * f; p.y = .35 + (p.y - .35 + (r ? 0 : 1)) * f; if (p.z < .9) p.z = z + (p.z - z) * f; } }
  if (A.free) { A.last ||= p.clone().applyQuaternion(yaw).add(v.set(hull[0], hull[1], hull[2])); p.copy(A.last); p.y += 15 * smooth(0, 1.5, out); p.z += 9 * smooth(.1, 1.7, out); } else { p.applyQuaternion(yaw); p.x += hull[0]; p.y += hull[1]; p.z += hull[2]; }
  e.p.copy(p); e.q.copy(yaw).multiply(A.fq.clone().slerp(q.identity(), k)); e.v.set(0, 0, 1).applyQuaternion(e.q); e.op = .4 * (1 - k); e.sp = 1; e.n = 1; krakenU.uGrab.value = smooth(.35, GRAB.tight, A.t) * (A.free ? 1 - smooth(0, .55, out) : 1); krakenU.uHold.value.set(2.62 / sz, 4.75 / sz); return !A.free || out < GRAB.gone;
}
// Leviathan: A.cc the point it aims at, A.f its heading (angle), A.side which side it passes on, A.off how far away. Returns how far its tail has swung towards the hull
export function poseWhip(e, A, floor) {
  const sz = e.sz, t = A.t; Z.set(Math.sin(A.f), 0, Math.cos(A.f)); X.set(Z.z, 0, -Z.x); if (!A.from) { v.copy(e.p).sub(A.cc); A.from = [v.dot(Z), v.dot(X), v.y]; A.fq = e.q.clone(); }
  const end = WHIP.along * sz, pace = (end - A.from[0]) / 1.9, go = t < 1.9 ? A.from[0] + pace * t : end + pace / 2 * (1 - Math.exp(-2 * (t - 1.9))), k = smooth(0, .7, t); p.copy(A.cc).addScaledVector(Z, go).addScaledVector(X, lerp(A.from[1], A.side * A.off, k)); p.y += lerp(A.from[2], .6, k); p.y = Math.max(p.y, floor(p.x, p.z) + 3.4); m4.makeBasis(X, UP, Z); q.setFromRotationMatrix(m4); e.p.copy(p); e.q.copy(A.fq).slerp(q, smooth(0, .6, t)); e.v.copy(Z); e.sp = 9 * (1 - smooth(.8, 1.4, t) * .8); e.op = 1 - smooth(.4, 1.2, t); e.n = 1; e.ph += .02;
  const bend = -A.side * (-1.5 * smooth(.85, 1.4, t) + 4.7 * smooth(1.48, 1.98, t) - 3.2 * smooth(2.3, 3.3, t)); whipU.uWhip.value = bend; return reach(bend, .43) * sz * -A.side;
}
export const letGo = () => { krakenU.uGrab.value = 0; whipU.uWhip.value = 0; };
