// All sound is synthesised, so there is nothing to download.
import { S } from './state.js?v=506132d0f5';
import { clamp, smooth } from './util.js?v=506132d0f5';
let C, out, nb, L = {};
const g = (v, to = out) => { const n = C.createGain(); n.gain.value = v; n.connect(to); return n; };
const flt = (type, f, to, q = .7) => { const n = C.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
const osc = (type, f, to) => { const o = C.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); return o; };
const loop = (to, rate = 1) => { const s = C.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * 3); return s; };
export const audioGraph = () => ({ C, out });
export const setVolume = () => { if (C) out.gain.setTargetAtTime((S.vol / 9) ** 1.5 * 1.2, C.currentTime, .03); };
export function startAudio() {
  if (C) { C.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; C = new A(); out = C.createGain(); const cp = C.createDynamicsCompressor(); out.connect(cp); cp.connect(C.destination);
  nb = C.createBuffer(1, C.sampleRate * 4, C.sampleRate); const d = nb.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .97 + (Math.random() * 2 - 1) * .12; d[i] = b * 2 + (Math.random() * 2 - 1) * .12; }
  L.surf = g(0); loop(flt('lowpass', 900, L.surf)); L.wash = g(0); loop(flt('bandpass', 1900, L.wash, .5), 1.3); L.under = g(0); loop(flt('lowpass', 240, L.under), .7); L.flow = g(0); L.flowF = flt('bandpass', 420, L.flow, .8); loop(L.flowF, .9);
  L.drone = g(0); const f = flt('lowpass', 160, L.drone); for (const [t, q] of [['sawtooth', 36.7], ['sawtooth', 37.1], ['sine', 55], ['triangle', 51.9]]) osc(t, q, f).start(); L.dread = g(0); const e = flt('bandpass', 700, L.dread, 5); for (const q of [311, 329, 349.5, 370]) osc('sawtooth', q, e).start();
  L.motor = g(0); const mf = L.motorF = flt('lowpass', 220, L.motor, 2); L.motorO = osc('sawtooth', 46, mf); L.motorO.start(); osc('triangle', 92.6, mf).start(); loop(mf, .5);
  L.whine = g(0); const wf = flt('lowpass', 1300, L.whine, .9); L.whineO = osc('sawtooth', 150, wf); L.whineP = osc('triangle', 302, wf); L.whineO.start(); L.whineP.start();
  L.rain = g(0); loop(flt('highpass', 2600, L.rain, .4), 1.6); L.wind = g(0); loop(flt('bandpass', 330, L.wind, 1.1), .8); L.bugs = g(0); osc('triangle', 4300, L.bugs).start(); osc('triangle', 4390, L.bugs).start();
  L.roar = g(0); loop(flt('lowpass', 210, L.roar, 1.2), .55); loop(flt('bandpass', 900, L.roar, .5), .8);
  L.scan = g(0); L.scanO = osc('triangle', 500, L.scan); L.scanO.start();
}
const env = (n, v, a, r) => { const t = C.currentTime; n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(v, t + a); n.gain.exponentialRampToValueAtTime(.0001, t + a + r); };
const tone = (type, f0, f1, v, a, r, delay = 0) => { const n = g(0), o = osc(type, f0, n), t = C.currentTime + delay; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + r); n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(v, t + a); n.gain.exponentialRampToValueAtTime(.0001, t + a + r); o.start(t); o.stop(t + a + r + .05); };
const burst = (type, f, v, a, r, q = .8) => { const n = g(0), s = C.createBufferSource(); s.buffer = nb; s.connect(flt(type, f, n, q)); env(n, v, a, r); s.start(0, Math.random() * 3); s.stop(C.currentTime + a + r + .1); };
let beat = 0, groan = 14;
export const sfx = {
  key: () => C && (burst('highpass', 2500, .25, .001, .04), tone('square', 190, 120, .05, .001, .03)), done: () => C && [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, .16, .01, .3, i * .08)), bank: () => C && [392, 523, 659, 784, 1047].forEach((f, i) => tone('sine', f, f, .2, .01, .5, i * .1)), no: () => C && tone('square', 170, 90, .12, .01, .25),
  hand: v => C && burst('lowpass', 500, clamp(v * .12, .02, .3), .002, .09), splash: v => C && (burst('bandpass', 900, clamp(v * .12, .1, .7), .01, .5), burst('lowpass', 300, .5, .01, .4)), stroke: v => C && burst('bandpass', 380, clamp(v * .1, .03, .3), .09, .4), lamp: () => C && burst('highpass', 1800, .3, .001, .03),
  brick: k => C && tone('square', 700 + k * 900 + Math.random() * 160, 420 + k * 500, .035, .001, .035), built: () => C && [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, .14, .01, .28, i * .07)), clang: v => C && (tone('triangle', 210, 150, .5 * v, .002, .9), tone('sine', 467, 440, .22 * v, .002, 1.1), burst('lowpass', 420, v, .002, .25)), hatch: () => C && (burst('bandpass', 700, .5, .02, .35), tone('sine', 140, 90, .3, .01, .2, .25)), boom: () => C && (burst('lowpass', 900, 2.2, .003, 1.1), burst('lowpass', 180, 2.4, .01, 2.6), tone('sine', 88, 20, 1.1, .004, 1.8)),
  scoot: on => C && (on ? tone('sawtooth', 70, 210, .1, .03, .3) : tone('sawtooth', 200, 60, .08, .01, .35)), boost: () => C && (burst('bandpass', 620, 1, .03, .7), tone('sawtooth', 160, 420, .12, .05, .45)),
  equip: () => C && [660, 880, 1320].forEach((f, i) => tone('sine', f, f * 1.02, .13, .01, .22, i * .06)),
  golden: () => C && [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => tone('sine', f, f * 1.01, .13, .01, .5, i * .07)),
  revive: () => C && [262, 330, 392, 523].forEach((f, i) => tone('sine', f, f, .2, .02, .6, i * .12)),
  bark: (side, near, happy) => { if (!C) return; const p = C.createStereoPanner?.(); if (p) { p.pan.value = clamp(side, -1, 1); p.connect(out); } const to = p || out, one = (dl, f) => { const t = C.currentTime + dl, n = C.createGain(); n.connect(flt('bandpass', f * 2.4, to, .9)); n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(.35 + near * .75, t + .012); n.gain.exponentialRampToValueAtTime(.0001, t + .17); for (const k of [1, 1.51]) { const o = osc('sawtooth', f, n); o.frequency.setValueAtTime(f * k * .8, t); o.frequency.linearRampToValueAtTime(f * k * 1.25, t + .03); o.frequency.exponentialRampToValueAtTime(f * k * .55, t + .16); o.start(t); o.stop(t + .2); } const s = C.createBufferSource(); s.buffer = nb; s.connect(n); s.start(t, Math.random() * 3); s.stop(t + .16); }; one(0, happy ? 620 : 330); one(.2, happy ? 700 : 300); if (near > .7 && !happy) one(.4, 340); },
  thunder: v => C && (burst('lowpass', 420, 2.4 * v, .02, 3.2), burst('lowpass', 1500, 1.1 * v, .003, .5), tone('sine', 62, 24, .7 * v, .05, 2.6)),
  shutter: () => C && (burst('highpass', 3000, .7, .001, .05), setTimeout(() => burst('highpass', 2200, .6, .001, .07), 70)), fake: () => C && [0, 1, 2, 3, 4].forEach(i => { tone('sawtooth', 180 + i * 37, 60 + i * 9, .1, .7, .5); tone('sine', 900 + i * 210, 320 + i * 60, .05, .9, .3); }),
  ping: gold => C && tone('sine', gold ? 1568 : 988, gold ? 1560 : 980, gold ? .05 : .03, .004, .5),
  siren: () => C && [0, 1].forEach(i => { const t = C.currentTime + i * 2.6, n = g(0), o = osc('sawtooth', 300, flt('bandpass', 760, n, 1.4)); o.frequency.setValueAtTime(290, t); o.frequency.linearRampToValueAtTime(680, t + 1.2); o.frequency.linearRampToValueAtTime(290, t + 2.5); n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(.34, t + .3); n.gain.setValueAtTime(.34, t + 2.1); n.gain.linearRampToValueAtTime(0, t + 2.55); o.start(t); o.stop(t + 2.6); }),
  bite: () => C && (burst('lowpass', 700, 1.2, .003, .3), tone('sine', 120, 35, .8, .005, .4)), scream: big => C && (tone('sawtooth', big ? 90 : 700, big ? 28 : 160, big ? .7 : .28, .03, big ? 2.4 : .9), tone('sawtooth', big ? 97 : 933, big ? 31 : 190, big ? .6 : .22, .02, big ? 2.4 : .8), burst('bandpass', big ? 300 : 2200, 1, .02, 1, 1.5)), death: () => C && (burst('lowpass', 1400, 1.6, .002, .5), tone('sine', 90, 24, 1, .005, 1.4)),
  groan: v => C && (tone('sawtooth', 52, 34, .16 * v, .9, 2.6), tone('sine', 78, 41, .3 * v, .7, 2.8))
};
export function mix(dt, { under, depth, z, speed, notice, scan, motor = -1, scoot = -1, storm = 0, night = 0, roar = 0 }) {
  if (!C) return; const t = C.currentTime, s = (n, v, k = .15) => n.gain.setTargetAtTime(v, t, k); out.gain.setTargetAtTime((S.vol / 9) ** 1.5 * 1.2, t, .1); const near = clamp(1 - Math.abs(z) / 60), w = .5 + .5 * Math.sin(t * .75);
  s(L.surf, under ? .02 : near * (.18 + .3 * w), .4); s(L.wash, under ? 0 : near * .1 * w * w, .4); s(L.under, under ? .5 : 0); s(L.flow, under ? clamp(speed * .05, 0, .3) : clamp(speed * .008, 0, .06)); L.flowF.frequency.setTargetAtTime(260 + speed * 70, t, .2);
  s(L.roar, roar * (under ? .75 : 1.1), .3); s(L.rain, under ? 0 : storm * .34, .5); s(L.wind, under ? storm * .05 * near : storm * (.16 + .1 * Math.sin(t * .7)), .5); s(L.bugs, under ? 0 : night * near * (1 - storm) * .012 * (.6 + .4 * Math.sin(t * 9)), .1); s(L.whine, scoot < 0 ? 0 : .012 + scoot * .03, .1); L.whineO.frequency.setTargetAtTime(150 + Math.max(0, scoot) * 230, t, .18); L.whineP.frequency.setTargetAtTime(302 + Math.max(0, scoot) * 466, t, .18); s(L.motor, motor < 0 ? 0 : .07 + motor * .16, .25); L.motorO.frequency.setTargetAtTime(44 + Math.max(0, motor) * 46, t, .3); const deep = smooth(40, 125, depth); s(L.drone, under ? .03 + deep * .24 : 0, 1.2); s(L.dread, notice * notice * .1, .2); s(L.scan, scan > 0 ? .05 : 0, .03); L.scanO.frequency.setTargetAtTime(420 + scan * 620, t, .03);
  beat -= dt * (1 + notice * 1.8); if (beat < 0) { beat = 1; const v = Math.max(notice, deep * .12); if (v > .1) { tone('sine', 62, 38, v * .9, .01, .14); tone('sine', 55, 34, v * .7, .01, .16, .2); } }
  if (deep > .3 && (groan -= dt) < 0) { groan = 16 + Math.random() * 22; sfx.groan(deep); }
}
