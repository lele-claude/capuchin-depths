// Proximity voice chat, in private and public rooms. Off until the player turns it on, and anyone can be silenced.
// Sound travels directly between the players.
import { audioGraph } from './audio.js?v=b50d6baa63';
import { loadPeer } from './p2p.js?v=b50d6baa63';
export class Voice {
  constructor() { this.on = false; this.status = 'Voice is off.'; this.id = null; this.calls = new Map(); this.wait = new Map(); this.level = new Map(); this.muted = false; this.silenced = new Set(); this.me = 0; }
  mute(v) { this.muted = v; this.mic?.getAudioTracks().forEach(t => t.enabled = !v); }
  async enable() {
    if (this.on || this.busy) return; this.busy = true; this.status = 'Asking for your microphone...';
    try {
      if (window.claude) throw new Error('Voice only works on the game\'s own web address.'); if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot use a microphone here.');
      const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch(() => { throw new Error('The microphone was not allowed. Check the browser\'s permission for this page.'); }); this.mic = mic; await loadPeer();
      this.id = await new Promise((ok, no) => { const p = this.peer = new window.Peer({ debug: 0, ...window.PEER_OPTIONS }); const t = setTimeout(() => no(new Error('Cannot reach the voice service.')), 12000); p.on('open', id => { clearTimeout(t); ok(id); }); p.on('error', e => { if (e.type !== 'peer-unavailable') no(new Error('Cannot reach the voice service.')); }); p.on('call', c => { this.wait.set(c.peer, { c, at: Date.now() }); c.on('close', () => this.wait.delete(c.peer)); }); p.on('disconnected', () => setTimeout(() => { if (this.on && !p.destroyed && p.disconnected) p.reconnect(); }, 3000)); });
      this.on = true; this.mute(false); this.status = 'Voice is on.'; const { C } = audioGraph(); if (C) { this.mySrc = C.createMediaStreamSource(mic); this.myAn = C.createAnalyser(); this.myAn.fftSize = 256; this.mySrc.connect(this.myAn); this.myBuf = new Uint8Array(128); }
    } catch (e) { this.disable(); this.status = e.message; } finally { this.busy = false; }
    return this.on;
  }
  disable() { for (const id of [...this.calls.keys()]) this.hang(id); this.wait.clear(); this.mySrc?.disconnect(); this.mySrc = this.myAn = null; this.me = 0; this.mic?.getTracks().forEach(t => t.stop()); this.mic = null; this.peer?.destroy(); this.peer = null; this.id = null; this.on = false; this.status = 'Voice is off.'; }
  hang(id) { const c = this.calls.get(id); if (!c) return; this.calls.delete(id); this.level.delete(id); try { c.call.close(); } catch { } c.src?.disconnect(); c.gain?.disconnect(); if (c.el) c.el.srcObject = null; }
  hook(id, call) {
    const c = { call, at: Date.now() }; this.calls.set(id, c); const gone = () => { if (this.calls.get(id) === c) this.hang(id); }; call.on('close', gone); call.on('error', gone);
    call.on('stream', st => { const { C, out } = audioGraph(); if (!C || c.src) return; c.el = new Audio(); c.el.muted = true; c.el.srcObject = st; c.el.play().catch(() => { }); // Chrome only feeds a remote stream to WebAudio while an element plays it
      c.src = C.createMediaStreamSource(st); c.an = C.createAnalyser(); c.an.fftSize = 256; c.buf = new Uint8Array(128); c.lp = C.createBiquadFilter(); c.lp.type = 'lowpass'; c.lp.frequency.value = 9000; c.pan = C.createPanner(); c.pan.panningModel = 'HRTF'; c.pan.distanceModel = 'inverse'; c.pan.refDistance = 2.5; c.pan.rolloffFactor = 1.1; c.pan.maxDistance = 80; c.gain = C.createGain(); c.gain.gain.value = 2; c.src.connect(c.an); c.src.connect(c.lp); c.lp.connect(c.pan); c.pan.connect(c.gain); c.gain.connect(out); });
  }
  // friends: [{x: voice id, p: position}] for everyone in the room; ear: {p, f, u}
  update(room, friends, ear, under) {
    if (!this.on) return; if (this.myAn) { this.myAn.getByteFrequencyData(this.myBuf); let s = 0; for (let i = 1; i < 24; i++) s += this.myBuf[i]; this.me = this.muted ? 0 : s / 23 / 255; } const ids = new Map(room ? friends.filter(f => f.x).map(f => [f.x, f]) : []); for (const id of [...this.calls.keys()]) if (!ids.has(id)) this.hang(id);
    for (const [id, w] of this.wait) if (ids.has(id)) { this.wait.delete(id); this.hang(id); w.c.answer(this.mic); this.hook(id, w.c); } else if (Date.now() - w.at > 8000) { this.wait.delete(id); try { w.c.close(); } catch { } }
    for (const [id] of ids) if (!this.calls.has(id) && this.id < id && !this.peer.disconnected && Date.now() > (this.next || 0)) { this.next = Date.now() + 1500; const c = this.peer.call(id, this.mic); if (c) this.hook(id, c); }
    for (const [id, c] of this.calls) if (!c.src && Date.now() - c.at > 12000) this.hang(id);
    const { C } = audioGraph(); if (!C) return; const L = C.listener, set = (q, v) => q && (q.value = v); if (L.positionX) { set(L.positionX, ear.p.x); set(L.positionY, ear.p.y); set(L.positionZ, ear.p.z); set(L.forwardX, ear.f.x); set(L.forwardY, ear.f.y); set(L.forwardZ, ear.f.z); set(L.upX, ear.u.x); set(L.upY, ear.u.y); set(L.upZ, ear.u.z); } else { L.setPosition(ear.p.x, ear.p.y, ear.p.z); L.setOrientation(ear.f.x, ear.f.y, ear.f.z, ear.u.x, ear.u.y, ear.u.z); }
    for (const [id, c] of this.calls) if (c.pan) { const f = ids.get(id).p; if (c.pan.positionX) { c.pan.positionX.value = f.x; c.pan.positionY.value = f.y; c.pan.positionZ.value = f.z; } else c.pan.setPosition(f.x, f.y, f.z); c.gain.gain.value = this.silenced.has(id) ? 0 : 2; c.lp.frequency.value = under ? 2400 : 9000; c.an.getByteFrequencyData(c.buf); let s = 0; for (let i = 1; i < 24; i++) s += c.buf[i]; this.level.set(id, s / 23 / 255); }
    this.status = !room ? 'Voice is on. Join a room to talk.' : `Voice is on${this.muted ? ', you are muted' : ''}. Talking with ${[...this.calls.values()].filter(c => c.src).length}.`;
  }
}
