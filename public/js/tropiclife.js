// How the tropical animals behave. Each mind is given the nearest player and says where to go, how fast, and how sharply to turn.
// Followers of a school think on every player's screen; leaders and loners think on the captain's and are sent to the rest.
import * as THREE from '../lib/three.module.min.js';
import { height, TROP } from './world.js?v=c5aa469595';
import { clamp, lerp, smooth, noise } from './util.js?v=c5aa469595';
const UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), w = new THREE.Vector3(), rnd = (a, b) => a + (b - a) * Math.random();
const nearest = (L, p, skip = 0, max = 60) => { let b = null, bd = max; for (const q of L) { const d = Math.hypot(q[0] - p.x, q[2] - p.z); if (d < bd && d >= skip) { bd = d; b = q; } } return b; };
const inReef = p => p.z > TROP.split;
// swim with the leader, each at its own place in the group
function flock(F, e, dt, C, tight = 1, base = 0) { const l = e.lead, t = F.clock * .2 + l.idx; C.want.copy(l.p).addScaledVector(l.v, .5).add(v.copy(e.off).multiplyScalar(tight).applyAxisAngle(UP, Math.sin(t + e.seed * 6) * .5)).sub(e.p); const L = C.want.length(); if (L < .7) C.want.lerp(v.copy(l.v).multiplyScalar(1.5), .75); C.spd = Math.max(base, l.sp * clamp(.75 + L * .5, .7, 2.4), L > 2.5 ? Math.min(5, L * .9) : 0); C.turn = 3.5; return L; }
// drift from place to place; `pick` chooses the next one
function roam(F, e, C, pick, tMin = 9, tMax = 20) { if (!e.go || e.t < 0 || C.want.copy(e.tgt).sub(e.p).lengthSq() < 1) { e.go = 1; e.t = rnd(tMin, tMax); pick(); } C.want.copy(e.tgt).sub(e.p); }
const over = (e, q, lo, hi, r = 1) => { const x = q[0] + rnd(-r, r), z = q[2] + rnd(-r, r); e.tgt.set(x, Math.min(-.8, height(x, z) + rnd(lo, hi)), z); };
const some = (L, p, r) => { const N = L.filter(q => Math.hypot(q[0] - p.x, q[2] - p.z) < r); return N.length ? N[Math.random() * N.length | 0] : L[Math.random() * L.length | 0]; };
/* A frightened school bursts apart. r: how near is too near; hold(leader): seconds before it gathers again; away: the clock only runs once you are this far off */
function startle(e, dt, C, r, hold, away = 0, dive = 0) {
  const l = e.lead || e, scared = C.near && C.d < r + C.pad; if (scared) { l.al = C.clock + .5; if (!(e.fl > 0) || C.d < r * .7) e.sc = null; e.fl = hold(l); } else if (!(e.fl > 0) && (l.al > C.clock || (e.lead && l.st === 'scatter') || (e.lead && l.st === 'busy'))) { e.fl = hold(l); e.sc = null; }
  if (!(e.fl > 0)) { if (!e.lead) e.st = 'idle'; e.sc = null; return false; } if (!e.lead) e.st = 'scatter';
  if (!(away && C.near && C.d < away)) e.fl -= dt; if (e.lead && l.st === 'idle' && !(l.al > C.clock) && e.fl < 1) e.fl = 0;
  if (!e.sc) { v.copy(e.p).sub(C.p); v.y *= .3; if (v.lengthSq() < .01) v.set(1, 0, 0); v.normalize().applyAxisAngle(UP, (e.seed - .5) * 2.6); e.sc = e.p.clone().addScaledVector(v, 4 + e.seed * 5); const h = height(e.sc.x, e.sc.z); e.sc.y = clamp(e.sc.y - dive, h + .4 + e.seed, Math.max(h + .5, -.8)); }
  C.want.copy(e.sc).sub(e.p); const L = C.want.length(); C.spd = L > 1 ? 2.2 + Math.min(3.4, L) : .35; C.turn = L > 1 ? 9 : 2; if (L < .8) C.want.set(Math.sin(F0(e)), 0, Math.cos(F0(e))); return true;
}
const F0 = e => performance.now() / 2600 + e.seed * 20;
const shyStep = (e, C, r) => { if (C.near && C.d < r + C.pad) { C.want.copy(e.p).sub(C.p); C.want.y *= .4; C.spd = 2.4; C.turn = 7; return true; } return false; };
// find a customer, circle it and nibble
function clean(F, e, dt, C, list) {
  if (shyStep(e, C, .9)) return; if (!e.job || e.t < 0 || e.job.p.distanceTo(e.p) > 22) { e.t = rnd(14, 26); let b = null, bd = 1e9; for (const o of F.sp) if (list.includes(o.s.id)) for (const q of o.list) { const d = q.p.distanceTo(e.p) * (.8 + Math.random() * .6); if (d < bd && q !== e.job) { bd = d; b = q; } } e.job = b; }
  const q = e.job; if (!q || bdFar(q, e)) { roam(F, e, C, () => over(e, some(TROP.coral, e.p, 14), .7, 1.8)); C.spd = .8; return; }
  const r = q.sz * .32 + e.sz * .5 + .06, L = e.p.distanceTo(q.p); F.orbit(e, q.p, r, C.want); if (L > r + 1) C.want.copy(q.p).sub(e.p).normalize(); C.want.y = clamp((q.p.y - e.p.y) * 1.5, -.8, .8); C.steep = true; C.want.addScaledVector(q.v, q.sp * .6); C.spd = L > r + 1 ? 3.4 : .55 + q.sp * 1.15; C.turn = 6; q.served = .6; C.gape = L < r + .5 ? .5 + .5 * Math.sin(e.ph * 5) : 0; // a customer holds still for it
}
const bdFar = (q, e) => q.p.distanceTo(e.p) > 22;
const perch = (e, y) => { e.p.y = height(e.p.x, e.p.z) + y; };
const hopTo = (e, r) => { const a = Math.random() * 6.283, k = rnd(.5, 1) * r; e.tgt.set(clamp(e.p.x + Math.cos(a) * k, TROP.cx - 92, TROP.cx + 92), 0, clamp(e.p.z + Math.sin(a) * k, -130, 2)); };

export const MIND = {
  /* ---------------- the reef ---------------- */
  clown(F, e, s, dt, C) { // a fright sends each one to the nearest anemone
    const was = e.fl > 0, hit = startle(e, dt, C, 2.6, () => 9 + e.seed * 4, 4.5); if (hit) { if (!was || !e.home) { const g = e.o.list.filter(q => q !== e && (q.lead || q) === (e.lead || e) && q.home).map(q => q.home), L = TROP.anem.map(q => [Math.hypot(q[0] - e.p.x, q[2] - e.p.z) + 60 * +(g.filter(h => h === q).length > 1) + 2 * g.filter(h => h === q).length, q]); e.home = L.reduce((a, b) => a[0] < b[0] ? a : b, [1e9, null])[1]; } const q = e.home; if (q) { const t = F.clock * 1.4 + e.seed * 30, r = .24 * q[3]; C.want.set(q[0] + Math.sin(t) * r, q[1] + (.56 + .09 * Math.sin(t * .7)) * q[3], q[2] + Math.cos(t * .8) * r).sub(e.p); const L = C.want.length(); C.spd = L > .6 ? 3.6 + L * .4 : .25 + L; C.turn = 8; e.low = .1; C.free = L < 3; } return; }
    e.home = null; if (e.lead) { flock(F, e, dt, C); return; } roam(F, e, C, () => over(e, some(TROP.anem, e.p, 26), .8, 1.7, .8), 8, 16); C.spd = .5;
  },
  parrot(F, e, s, dt, C) { // out by day; at night each one squeezes into a crack
    if (C.night > .55) { e.st = 'busy'; if (!e.bed) { const L = TROP.cracks.map(q => [Math.hypot(q[0] - e.p.x, q[2] - e.p.z), q]).sort((a, b) => a[0] - b[0]); e.bed = L[(e.i % 3) % L.length][1]; } const q = e.bed, k = (e.i % 2 - .5) * .5; C.want.set(q[0] + Math.sin(q[3]) * k, q[1] + .28 + (e.i % 3) * .22, q[2] + Math.cos(q[3]) * k).sub(e.p); const L = C.want.length(); C.spd = L > .25 ? 1.2 + Math.min(1.6, L * .3) : 0; C.turn = 4; C.free = L < 2; if (L < .3) C.want.set(Math.sin(q[3]), 0, Math.cos(q[3])); return; }
    e.bed = null; if (!e.lead) e.st = 'idle'; if (shyStep(e, C, 1.3)) return; if (e.lead) { flock(F, e, dt, C); return; } roam(F, e, C, () => over(e, some(TROP.coral, e.p, 34), .8, 2)); C.spd = .8;
  },
  butterfly(F, e, s, dt, C) { // alone at its coral, and now and then two or three keep company for a moment
    if (shyStep(e, C, 1.3)) return; e.mate = (e.mate ?? rnd(15, 110)) - dt; if (e.mate < 0 && !e.pal) { const L = e.o.list.filter(q => q !== e && !q.pal && q.p.distanceTo(e.p) < 18); e.pal = L.sort((a, b) => a.p.distanceTo(e.p) - b.p.distanceTo(e.p))[0] || null; e.mate = e.pal ? rnd(9, 15) : 10; e.with = e.pal ? 1 : 0; } if (e.mate < 0 && e.pal) { e.pal = null; e.mate = rnd(70, 130); e.t = -1; }
    if (e.pal) { C.want.copy(e.pal.p).addScaledVector(e.pal.v, -.5).sub(e.p); C.spd = Math.min(2, .3 + C.want.length() * .8); C.turn = 4; return; } roam(F, e, C, () => over(e, some(TROP.coral, e.p, 16), .5, 1.2, .5), 6, 13); C.spd = .45; C.turn = 3;
  },
  angel(F, e, s, dt, C) { if (startle(e, dt, C, 3.4, () => 2.2 + e.seed, 10)) return; if (e.lead) { flock(F, e, dt, C); return; } roam(F, e, C, () => over(e, some(TROP.coral, e.p, 30), 1, 2.4)); C.spd = .6; },
  trigger(F, e, s, dt, C) { if (shyStep(e, C, 1.4)) return; if (e.lead) { flock(F, e, dt, C); return; } roam(F, e, C, () => over(e, some(TROP.coral, e.p, 36), 1.1, 2.8)); C.spd = .75; },
  surgeon(F, e, s, dt, C) { // grazing: the whole group picks at the algae on one coral, then moves to the next
    if (shyStep(e, C, 1.2)) return; const l = e.lead || e; if (!e.lead && (!e.food || e.t < 0)) { e.food = some(TROP.coral, e.p, 22); e.t = rnd(14, 24); e.tgt.set(e.food[0], e.food[1], e.food[2]); }
    const q = l.food || nearest(TROP.coral, l.p, 0, 9); if (!q) { if (e.lead) flock(F, e, dt, C); return; } const a = e.seed * 6.283 + e.i, r = .35 + q[3] * .45 + (e.i % 3) * .28, bob = Math.sin(F.clock * 2.6 + e.seed * 40); C.want.set(q[0] + Math.cos(a) * r, q[1] + .3 + q[3] * .5 + (e.i % 4) * .14, q[2] + Math.sin(a) * r).sub(e.p); const L = C.want.length(); if (L > .5) { C.spd = .7 + Math.min(1.8, L * .35); C.turn = 3.5; return; }
    C.want.set(-Math.cos(a) * .7, -.85 - .3 * bob, -Math.sin(a) * .7); C.spd = .05 + .1 * Math.max(0, bob); C.turn = 5; C.steep = true; C.free = true; C.gape = bob > .5 ? .8 : .1;
  },
  moray(F, e, s, dt, C) { // tucked away below ground by day; at night its head comes out of a crack, and once in a while it moves house
    C.free = true; e.den ??= TROP.cracks[(e.i * 7 + 3) % TROP.cracks.length]; const q = e.den, out = C.night > .55 && !(C.near && C.d < 1.7 + C.pad), g = height(e.p.x, e.p.z);
    if (e.st === 'move') { C.want.set(q[0], height(q[0], q[2]) + .1, q[2]).sub(e.p); const L = Math.hypot(C.want.x, C.want.z); C.spd = 1.1; C.turn = 3; e.p.y += (g + .16 - e.p.y) * Math.min(1, dt * 4); C.want.y = 0; if (L < .4) { e.st = 'idle'; e.k = 0; e.t = rnd(40, 90); } return; }
    e.k = clamp((e.k ?? 0) + (out ? .35 : -1.6) * dt); if (out && e.t < 0 && e.k > .9 && !C.near) { e.den = some(TROP.cracks.filter(c => c !== q), e.p, 26); e.st = 'move'; return; } const sw = .22 * Math.sin(F.clock * .7 + e.seed * 9); C.want.set(Math.sin(q[3] + sw), .95, Math.cos(q[3] + sw)); C.steep = true; C.spd = 0; C.turn = 3; e.sp = 0; const x = q[0] - Math.sin(q[3]) * .3, z = q[2] - Math.cos(q[3]) * .3; e.p.set(lerp(e.p.x, x, Math.min(1, dt * 3)), height(x, z) + lerp(-1.75, -.42, smooth(0, 1, e.k)), lerp(e.p.z, z, Math.min(1, dt * 3))); C.gape = .25 + .25 * Math.sin(F.clock * 1.6 + e.seed * 7);
  },
  cleaner(F, e, s, dt, C) { clean(F, e, dt, C, s.zone === 6 ? ['clownfish', 'surgeonfish', 'parrotfish', 'angelfish', 'butterflyfish'] : ['giantseabass', 'kelpbass', 'opaleye', 'halfmoon']); },
  damsel(F, e, s, dt, C) { if (startle(e, dt, C, 2.4, l => 16 + 8 * ((l.seed * 7.3) % 1))) return; if (e.lead) { flock(F, e, dt, C); return; } roam(F, e, C, () => over(e, some(TROP.coral, e.p, 18), .8, 1.8)); C.spd = .55; },
  puffer(F, e, s, dt, C) { // blows itself up when you come close; main.js does the pushing
    if (C.near && C.d < 2.3 + C.pad) e.big = 3.2; e.big = (e.big || 0) - dt; if (e.big > 0) { C.gape = 1; e.st = 'busy'; C.want.copy(e.p).sub(C.p); C.want.y = .1; C.spd = .18; C.turn = 1; return; } e.st = 'idle'; roam(F, e, C, () => over(e, some(TROP.coral, e.p, 18), .6, 1.6)); C.spd = .4;
  },
  /* ---------------- the kelp forest ---------------- */
  soupfin(F, e, s, dt, C) { // it goes for the spot where it first saw you, not for you
    const seen = C.near && !inReef(C.p) && C.p.y < -.6 && C.d < s.see * (C.pl.lamp ? 1.2 : 1); C.pat = 1; e.t2 = (e.t2 || 0) - dt;
    if (e.st === 'lock') { e.n = 1; C.want.copy(e.mark).sub(e.p); C.spd = .4; C.turn = 9; C.steep = true; if (e.t2 < 0) { e.st = 'dash'; e.t2 = 3.2; e.bit = false; v.copy(e.mark).sub(e.p).setLength(2.5); e.mark.add(v); } return; }
    if (e.st === 'dash') { e.n = 1; C.want.copy(e.mark).sub(e.p); C.spd = s.dash; C.turn = 7; C.attack = true; C.steep = true; C.gape = smooth(6, 2, C.d); if (!e.bit && C.near && C.d < s.size * .5 + .4 + C.pad) { e.bit = true; F.emit('bite', e, C.pl); } if (C.want.length() < 1 || e.t2 < 0) { e.st = 'away'; e.t2 = 5.5; e.go = 0; } return; }
    if (e.st === 'away') { e.n = .3; if (C.near) { C.want.copy(e.p).sub(C.p); C.want.y *= .2; } C.spd = 2.6; if (e.t2 < 0) { e.st = 'idle'; e.t2 = 3; e.go = 0; } return; }
    e.st = 'idle'; e.n = 0; if (seen && e.t2 < 0 && !F.blocked(e.p, C.p)) { e.mark = C.p.clone(); e.st = 'lock'; e.t2 = .7; F.emit('hunt', e, C.pl); return; } roam(F, e, C, () => patrol(e, C)); C.spd = s.spd;
  },
  sevengill(F, e, s, dt, C) { // stalks from behind for two and a half seconds. Look at it and it comes at once, but slowly
    e.t2 = (e.t2 || 0) - dt; const safe = !C.near || inReef(C.p), f = C.pl.f, spotted = f && C.d < 17 && v.copy(e.p).sub(C.p).normalize().dot(f) > .8, bite = () => { if (C.near && C.d < s.size * .5 + .4 + C.pad) { F.emit('bite', e, C.pl); e.st = 'away'; e.t2 = 8; e.go = 0; return true; } };
    if (e.st === 'stalk') { e.n = 0; if (safe) { e.st = 'idle'; e.t2 = 4; return; } if (spotted && !F.blocked(e.p, C.p)) { e.st = 'slow'; e.t2 = 9; e.sp = Math.min(e.sp, 2); return; } if (e.t2 < 0) { e.st = 'rush'; e.t2 = 4.5; F.emit('ambush', e, C.pl); return; } v.copy(f || UP).setY(0); if (v.lengthSq() < .01) v.set(0, 0, 1); v.normalize(); C.want.copy(C.p).addScaledVector(v, -6.2).add(w.set(0, -.6, 0)).sub(e.p); const L = C.want.length(); C.spd = Math.min(6.5, .6 + L * 1.5); C.turn = 5; if (L < 1.4) C.want.copy(C.p).sub(e.p); return; }
    if (e.st === 'slow' || e.st === 'rush') { const slow = e.st === 'slow'; e.n = 1; if (safe || e.t2 < 0) { e.st = 'away'; e.t2 = 6; e.go = 0; return; } if (bite()) return; C.want.copy(C.p).sub(e.p); C.spd = s.dash * (slow ? .25 : 1); C.turn = slow ? 2 : 5; C.attack = true; C.steep = true; C.gape = smooth(8, 2.5, C.d); return; }
    if (e.st === 'away') { e.n = 0; if (C.near) { C.want.copy(e.p).sub(C.p); C.want.y *= .2; } C.spd = 2.8; if (e.t2 < 0) { e.st = 'idle'; e.t2 = 5; e.go = 0; } return; }
    e.st = 'idle'; e.n = 0; if (!safe && C.p.y < -.6 && e.t2 < 0 && C.d < s.see && !F.blocked(e.p, C.p)) { e.st = 'stalk'; e.t2 = 2.5; F.emit('stalk', e, C.pl); return; } roam(F, e, C, () => patrol(e, C)); C.spd = s.spd;
  },
  rockfish(F, e, s, dt, C) { // rests at the foot of the kelp by day, hunts along the bottom by night
    if (C.night < .5) { e.rest ??= nearest(TROP.kelp, e.p, .1) || [e.p.x, 0, e.p.z]; const a = e.seed * 6.283; C.want.set(e.rest[0] + Math.cos(a) * .55, height(e.rest[0], e.rest[2]) + .22, e.rest[2] + Math.sin(a) * .55).sub(e.p); const L = C.want.length(); C.spd = L > .3 ? .9 : 0; C.turn = 3; if (L < .35) C.want.set(-Math.cos(a), .12, -Math.sin(a)); if (C.near && C.d < 1 + C.pad) { e.rest = nearest(TROP.kelp, e.p, 4); C.spd = 2; } return; }
    e.rest = null; if (shyStep(e, C, 1.2)) return; roam(F, e, C, () => over(e, some(TROP.kelp, e.p, 18), .3, .8, 2)); C.spd = .7;
  },
  seabass(F, e, s, dt, C) { // a slow body with a quick head
    e.tw = (e.tw ?? rnd(2, 6)) - dt; if (C.near && C.d < 7 + C.pad) { C.want.copy(C.p).sub(e.p); C.want.y *= .5; C.spd = C.d < 2.4 ? 0 : .18; C.turn = 7; return; } roam(F, e, C, () => over(e, some(TROP.kelp, e.p, 26), 2, 6, 2), 16, 30); C.spd = .45; C.turn = 1; if (e.tw < 0) { e.tw = rnd(4, 9); e.look = rnd(-1, 1) > 0 ? 1 : -1; } if (e.tw > 0 && e.tw < 1.3 && e.look) { C.want.copy(e.v).applyAxisAngle(UP, e.look * .9); C.turn = 9; C.spd = .1; }
  },
  sunfish(F, e, s, dt, C) { // sunbathes on its side, half out of the water, then goes off at speed
    C.free = true; e.ceil = .4; const l = e.lead || e, run = e.lead ? e.lead.p.y < -1.3 : e.st === 'run'; if (!e.lead) { if (e.st === 'run' ? e.t < 0 || Math.hypot(e.tgt.x - e.p.x, e.tgt.z - e.p.z) < 3 : e.t < 0 || (C.near && C.d < 2 + C.pad)) { e.st = e.st === 'run' ? 'idle' : 'run'; e.t = e.st === 'run' ? 11 : rnd(28, 50); if (e.st === 'run') { const a = Math.random() * 6.283; e.tgt.set(clamp(e.p.x + Math.cos(a) * 34, TROP.cx - 80, TROP.cx + 80), -4 - Math.random() * 3, clamp(e.p.z + Math.sin(a) * 34, -120, -8)); } } }
    if (e.lead) { flock(F, e, dt, C); C.want.y = l.p.y - e.p.y + (run ? e.off.y : 0); C.spd = Math.min(C.spd, run ? 6 : .8); return; } if (run) { C.want.copy(e.tgt).sub(e.p); C.spd = 4.6; C.turn = 2; return; } const a = F.clock * .05 + e.seed * 9; C.want.set(Math.cos(a), clamp((-.12 - e.p.y) * 1.2, -.6, .9), Math.sin(a)); C.steep = true; C.spd = e.p.y < -.5 ? 1.1 : .14; C.turn = 1;
  },
  scorpion(F, e, s, dt, C) { // sits still and takes on the colours around it
    C.free = true; if (!e.set) { e.set = 1; const q = some(e.i % 2 ? TROP.rocks.filter(r => r[2] < 0) : TROP.kelp, e.p, 40), a = e.seed * 6.283, r = (q[3] || .3) * .9 + .3; e.p.set(q[0] + Math.cos(a) * r, 0, q[2] + Math.sin(a) * r); e.v.set(Math.sin(a), 0, Math.cos(a)); e.t = rnd(50, 140); }
    if (C.near && C.d < .8 + C.pad && e.st === 'idle') { hopTo(e, 3); e.st = 'busy'; e.t = 2; } else if (e.t < 0) { if (e.st === 'idle') { hopTo(e, 2.5); e.st = 'busy'; e.t = 3; } else { e.st = 'idle'; e.t = rnd(60, 160); } } C.want.copy(e.tgt).sub(e.p).setY(0); if (e.st === 'busy' && C.want.length() > .3) { C.spd = 1.5; C.turn = 5; perch(e, .3 * e.sz); } else { e.st = 'idle'; C.want.copy(e.v).setY(0); C.spd = 0; e.sp = 0; perch(e, .105 * e.sz); }
  },
  kelpbass(F, e, s, dt, C) { if (shyStep(e, C, 1.2)) return; if (e.lead) { flock(F, e, dt, C); C.spd = Math.min(C.spd, 1.3); return; } roam(F, e, C, () => over(e, some(TROP.kelp, e.p, 24), 1, 3.6, 1.5), 14, 28); C.spd = .32; },
  opaleye(F, e, s, dt, C) { if (startle(e, dt, C, 2.8, l => 8 + 4 * ((l.seed * 5.1) % 1))) return; if (e.lead) { flock(F, e, dt, C); return; } roam(F, e, C, () => over(e, some(TROP.kelp, e.p, 26), 1.4, 5.5, 2)); C.spd = .7; },
  halfmoon(F, e, s, dt, C) { // never breaks up: anyone whose place in the school is where you are moves over, which opens a way through
    if (!e.lead) { roam(F, e, C, () => over(e, some(TROP.kelp, e.p, 30), 2.2, 7, 2)); C.spd = .8; if (C.near && C.d < 1.6 + C.pad) shyStep(e, C, 1.6); return; } const l = e.lead, r = 2.5 + C.pad, t = F.clock * .2 + l.idx; w.copy(e.off).applyAxisAngle(UP, Math.sin(t + e.seed * 6) * .5).add(l.p).addScaledVector(l.v, .5); v.copy(w).sub(C.p);
    if (C.near && v.length() < r) { if (v.lengthSq() < .04) v.set(e.seed - .5, .3, .5 - e.seed); v.setLength(r); w.copy(C.p).add(v); C.want.copy(w).sub(e.p); if (C.d < r * .8) C.want.normalize().multiplyScalar(.5).add(v.copy(e.p).sub(C.p).normalize()); C.spd = .6 + Math.min(4.5, w.distanceTo(e.p) * 1.8 + Math.max(0, r - C.d) * 2.2); C.turn = 10; C.steep = true; return; } flock(F, e, dt, C);
  },
  goby(F, e, s, dt, C) { // digs in, but its bright fin gives it away
    C.free = true; e.dug = e.dug ?? 1; const run = e.st === 'busy'; if (run) { e.dug = Math.max(0, e.dug - dt * 3); C.want.copy(e.tgt).sub(e.p).setY(0); C.spd = 1.8; C.turn = 8; if (C.want.length() < .25 || e.t < 0) { e.st = 'idle'; e.t = rnd(9, 24); } } else { e.dug = Math.min(1, e.dug + dt * .8); C.want.copy(e.v).setY(0); C.spd = 0; e.sp *= .8; if (C.near && C.d < 1.1 + C.pad && !e.near1) { hopTo(e, 3); e.st = 'busy'; e.t = 2.4; e.near1 = 1; } else if (e.t < 0) { hopTo(e, 2.2); e.st = 'busy'; e.t = 2.5; } if (C.d > 2.5) e.near1 = 0; } perch(e, lerp(.075, -.05, e.dug) * e.sz + (e.dug > .05 && e.dug < .95 ? .012 * Math.sin(F.clock * 30) : 0));
  },
  blenny(F, e, s, dt, C) { // props itself on the bottom and hops about
    C.free = true; if (e.lead) { const l = e.lead; if (e.st === 'idle' && Math.hypot(l.p.x - e.p.x, l.p.z - e.p.z) > 1.6) { e.tgt.set(l.p.x + e.off.x * .7, 0, l.p.z + e.off.z * .7); e.st = 'busy'; e.t = 4; } } if (e.st === 'idle' && ((C.near && C.d < 1.2 + C.pad) || (e.t < 0 && !e.lead))) { hopTo(e, C.d < 2 ? 3 : 1.4); e.st = 'busy'; e.t = 2.5; } if (e.st === 'busy') { C.want.copy(e.tgt).sub(e.p).setY(0); C.spd = 1.7; C.turn = 7; if (C.want.length() < .2 || e.t < 0) { e.st = 'idle'; e.t = rnd(4, 14); } } else { C.want.copy(e.v).setY(.12); C.spd = 0; e.sp *= .7; } perch(e, .075 * e.sz + (e.st === 'busy' ? .05 : 0));
  }
};
// sharks go round the whole forest, and more often than not towards anyone swimming in it
function patrol(e, C) { const q = C.near && !inReef(C.p) && Math.random() < .65 ? [C.p.x, 0, C.p.z] : TROP.kelp[Math.random() * TROP.kelp.length | 0], x = clamp(q[0] + rnd(-12, 12), TROP.cx - 86, TROP.cx + 86), z = clamp(q[2] + rnd(-12, 12), -126, -6); e.tgt.set(x, Math.min(-2, height(x, z) + rnd(2, 6)), z); }
// where a tropical animal starts out
export function settleIn(e, s) { const Z = s.zone === 6 ? [12, 68] : [-124, -4]; for (let i = 0; i < 80; i++) { const x = TROP.cx + rnd(-84, 84), z = rnd(...Z), h = height(x, z); if (h > -2.4) continue; e.p.set(x, Math.min(-.9, h + rnd(s.low ?? .4, s.high ?? 1.4)), z); break; } e.tgt.copy(e.p); }
// the colour a scorpionfish borrows from its surroundings
const TINTS = { rock: [.62, .66, .6], kelp: [.86, .82, .42], sand: [1.05, .95, .78], weed: [.72, .84, .5] };
export const blend = p => { const r = nearest(TROP.rocks, p, 0, 4), k = nearest(TROP.kelp, p, 0, 1.6); return r && Math.hypot(r[0] - p.x, r[2] - p.z) < r[3] + .9 ? TINTS.rock : k ? TINTS.kelp : noise(p.x * .3, p.z * .3) > .5 ? TINTS.sand : TINTS.weed; };
