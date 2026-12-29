// Proximity voice chat. It rides on the room's own connection, so anyone you can see, you can hear.
// Hearing others needs no microphone; talking is off until the player turns it on. Anyone can be silenced.
import { audioGraph } from './audio.js?v=e66557a7a1';
const N = 800, SEC = .05, LAG = .13; // samples and seconds per piece; how long to buffer
const enc = f => { let s = ''; for (let i = 0; i < N; i++) { const v = Math.max(-1, Math.min(1, f[i])), m = Math.log(1 + 255 * Math.abs(v)) / Math.log(256); s += String.fromCharCode((v < 0 ? 128 : 0) | Math.round(m * 127)); } return btoa(s); };
const DEC = Float32Array.from({ length: 256 }, (_, b) => (b & 128 ? -1 : 1) * (Math.pow(256, (b & 127) / 127) - 1) / 255);
export class Voice {
  constructor(send) { this.send = send; this.on = false; this.muted = false; this.hear = true; this.status = ''; this.who = new Map(); this.silenced = new Set(); this.me = 0; this.seq = 0; this.hang = 0; this.sent = 0; }
  mute(v) { this.muted = v; this.mic?.getAudioTracks().forEach(t => t.enabled = !v); if (v) this.me = 0; }
  async enable() {
    if (this.on || this.busy) return this.on; this.busy = true; this.error = '';
    try {
      if (window.claude) throw new Error('Talking only works on the game\'s own web address.'); if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot use a microphone here.');
      const { C } = audioGraph(); if (!C) throw new Error('Sound has not started yet. Try again.'); C.resume?.();
      const mic = this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch(e => { throw new Error(e.name === 'NotFoundError' ? 'No microphone was found.' : e.name === 'NotReadableError' ? 'Another app is using the microphone.' : 'The microphone is blocked. Allow it for this page in your browser.'); });
      this.src = C.createMediaStreamSource(mic); const sink = this.sink = C.createGain(); sink.gain.value = 0; sink.connect(C.destination);
      if (C.audioWorklet) { if (!C.micReady) { await C.audioWorklet.addModule(new URL('./mic-worklet.js?v=e66557a7a1', import.meta.url)); C.micReady = true; } this.node = new AudioWorkletNode(C, 'mic'); this.node.port.onmessage = e => this.piece(e.data); }
      else { const st = C.sampleRate / 16000, out = new Float32Array(N); let i = 0, pos = 0, sum = 0, n = 0; this.node = C.createScriptProcessor(1024, 1, 1); this.node.onaudioprocess = e => { for (const v of e.inputBuffer.getChannelData(0)) { sum += v; n++; if (++pos >= st) { pos -= st; out[i++] = sum / n; sum = n = 0; if (i === N) { this.piece(out); i = 0; } } } }; }
      this.src.connect(this.node); this.node.connect(sink); this.on = true; this.mute(false);
    } catch (e) { this.disable(); this.error = e.message; } finally { this.busy = false; } return this.on;
  }
  disable() { this.src?.disconnect(); this.node?.disconnect(); this.sink?.disconnect(); if (this.node?.port) this.node.port.onmessage = null; this.src = this.node = this.sink = null; this.mic?.getTracks().forEach(t => t.stop()); this.mic = null; this.on = false; this.me = 0; }
  piece(f) { let s = 0; for (let i = 0; i < N; i++) s += f[i] * f[i]; const r = Math.sqrt(s / N); this.me = this.muted ? 0 : r; this.seq++; if (this.muted) return; if (r > .006) this.hang = 8; else if (--this.hang < 0) return; this.sent = performance.now(); this.send({ s: this.seq, b: enc(f) }); } // silence is not sent
  // one piece of someone's voice, from the room connection
  receive(id, m) {
    const { C } = audioGraph(); if (!this.hear || !C || typeof m?.b !== 'string' || m.b.length > 1100 || !Number.isInteger(m.s)) return; let raw; try { raw = atob(m.b); } catch { return; } if (raw.length !== N) return;
    if (!this.out) { const c = C.createDynamicsCompressor(); this.out = C.createGain(); this.out.gain.value = 1.9; this.out.connect(c); c.connect(C.destination); this.tap = C.createAnalyser(); c.connect(this.tap); }
    let w = this.who.get(id); if (!w) { w = { last: 0, level: 0 }; w.lp = C.createBiquadFilter(); w.lp.type = 'lowpass'; w.lp.frequency.value = 7500; w.pan = C.createPanner(); w.pan.panningModel = 'HRTF'; w.pan.distanceModel = 'inverse'; w.pan.refDistance = 4; w.pan.rolloffFactor = .8; w.gain = C.createGain(); w.lp.connect(w.pan); w.pan.connect(w.gain); w.gain.connect(this.out); this.who.set(id, w); }
    const now = C.currentTime; w.at = performance.now(); if (w.s0 === undefined || Math.abs(m.s - w.top) > 40 || now > w.end + .35) { w.s0 = m.s; w.t0 = now + LAG; w.top = m.s; w.last = 0; } let t = w.t0 + (m.s - w.s0) * SEC; if (t < now) { w.t0 += Math.min(.1, now - t + .03); t = w.t0 + (m.s - w.s0) * SEC; if (t < now) return; } if (t > now + .8) { w.t0 -= t - now - LAG; t = now + LAG; } w.top = Math.max(w.top, m.s); w.end = t + SEC;
    const len = Math.round(C.sampleRate * SEC), buf = C.createBuffer(1, len, C.sampleRate), o = buf.getChannelData(0); let s = 0, p = w.last; for (let i = 0; i < len; i++) { const x = (i + 1) * N / len, k = Math.min(N - 1, Math.ceil(x) - 1), a = k ? DEC[raw.charCodeAt(k - 1)] : p, b = DEC[raw.charCodeAt(k)]; o[i] = a + (b - a) * (x - k); s += o[i] * o[i]; } w.last = DEC[raw.charCodeAt(N - 1)]; w.level = Math.sqrt(s / len); const q = C.createBufferSource(); q.buffer = buf; q.connect(w.lp); q.start(t);
  }
  level(id) { const w = this.who.get(id); return w && performance.now() - w.at < 300 ? w.level : 0; }
  heard() { const n = performance.now(); return [...this.who].filter(([, w]) => n - w.at < 2500).map(([id]) => id); }
  // friends: Map of player id -> {x: visitor id, p: position}; ear: {p, f, u}
  update(friends, ear, under) {
    const { C } = audioGraph(); if (!C) return; if (C.state === 'suspended') C.resume(); for (const [id, w] of this.who) if (!friends.has(id)) { w.gain.disconnect(); this.who.delete(id); } if (!this.who.size) return;
    const L = C.listener; if (L.positionX) { L.positionX.value = ear.p.x; L.positionY.value = ear.p.y; L.positionZ.value = ear.p.z; L.forwardX.value = ear.f.x; L.forwardY.value = ear.f.y; L.forwardZ.value = ear.f.z; L.upX.value = ear.u.x; L.upY.value = ear.u.y; L.upZ.value = ear.u.z; } else { L.setPosition(ear.p.x, ear.p.y, ear.p.z); L.setOrientation(ear.f.x, ear.f.y, ear.f.z, ear.u.x, ear.u.y, ear.u.z); }
    for (const [id, w] of this.who) { const f = friends.get(id); if (w.pan.positionX) { w.pan.positionX.value = f.p.x; w.pan.positionY.value = f.p.y; w.pan.positionZ.value = f.p.z; } else w.pan.setPosition(f.p.x, f.p.y, f.p.z); w.gain.gain.value = this.hear && !this.silenced.has(f.x) ? 1 : 0; w.lp.frequency.value = under ? 3200 : 7500; }
  }
}
