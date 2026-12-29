// The radar upgrade: a round scope with caves (cyan) and golden animals (gold). Up is where you are facing.
import * as THREE from '../lib/three.module.min.js';
import { std, mergeGeos, M } from './util.js?v=19e0901715';
import { S } from './state.js?v=19e0901715';
import { caves } from './world.js?v=19e0901715';
export const RANGE = [0, 60, 130, 300];
const N = 288, C = N / 2, RAD = C - 14;
export class Radar {
  constructor(scene, canvas) { this.cv = canvas; canvas.width = canvas.height = N; this.x = canvas.getContext('2d'); this.t = 0; this.blips = [];
    this.tex = new THREE.CanvasTexture(canvas); this.tex.colorSpace = THREE.SRGBColorSpace; const g = this.group = new THREE.Group(), face = new THREE.Mesh(new THREE.CircleGeometry(.043, 40), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false })); g.add(new THREE.Mesh(mergeGeos([[new THREE.CylinderGeometry(.049, .052, .014, 40).rotateX(Math.PI / 2), M(0, 0, -.008), 0x20262a], [new THREE.TorusGeometry(.046, .0035, 8, 44), M(0, 0, .0005), 0xe2571e]]), std({ vertexColors: true, roughness: .4 })), face); g.visible = false; scene.add(g); }
  get level() { return S.gear.RADAR || 0; }
  scan(p, f, animals) { // what is in range, relative to the way you face
    const R = RANGE[this.level], a = Math.atan2(f.x, -f.z), c = Math.cos(a), s = Math.sin(a), out = [], add = (x, y, z, k, done) => { const dx = x - p.x, dy = y - p.y, dz = z - p.z, d = Math.hypot(dx, dy, dz); if (d > R) return; const h = Math.hypot(dx, dz) || 1, q = Math.sqrt(Math.min(1, d / R)) / h; // stretched so near things spread out
      out.push({ x: (dx * c + dz * s) * q, y: (-dx * s + dz * c) * q, d, dy, k, done }); };
    caves.forEach((v, i) => add(...v.path[0], 'cave', S.found >> i & 1)); for (const e of animals) if (e.gold && !e.done) add(e.p.x, e.p.y, e.p.z, 'gold', false); return this.blips = out.sort((m, n) => n.d - m.d);
  }
  draw(dt, p, f, animals) {
    this.t += dt; if ((this.next = (this.next || 0) - dt) > 0) return false; this.next = .08; const b = this.scan(p, f, animals), x = this.x, sw = this.t * 1.9 % 6.283, was = this.sw || 0; x.clearRect(0, 0, N, N); x.save(); x.beginPath(); x.arc(C, C, RAD, 0, 7); x.fillStyle = 'rgba(4,34,36,.86)'; x.fill(); x.clip();
    const g = x.createConicGradient?.(sw - 1.571, C, C); if (g) { g.addColorStop(0, 'rgba(83,214,232,0)'); g.addColorStop(.8, 'rgba(83,214,232,0)'); g.addColorStop(1, 'rgba(83,214,232,.42)'); x.fillStyle = g; x.fillRect(0, 0, N, N); } x.strokeStyle = 'rgba(130,220,225,.3)'; x.lineWidth = 2; for (const k of [1 / 3, 2 / 3]) { x.beginPath(); x.arc(C, C, RAD * k, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(C, 0); x.lineTo(C, N); x.moveTo(0, C); x.lineTo(N, C); x.stroke();
    let ping = false; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const q of b) { const X = C + q.x * (RAD - 20), Y = C + q.y * (RAD - 20), an = (Math.atan2(q.x, -q.y) + 6.283) % 6.283, age = (sw - an + 6.283) % 6.283, br = q.done ? .35 : .55 + .45 * Math.max(0, 1 - age / 3); if (!q.done && (was <= sw ? an > was && an <= sw : an > was || an <= sw)) ping = q.k; x.globalAlpha = br; x.fillStyle = x.strokeStyle = q.k === 'gold' ? '#ffd23e' : '#6cf0ff'; x.lineWidth = 5;
      if (q.k === 'gold') { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 14, a = i * .6283; x[i ? 'lineTo' : 'moveTo'](X + Math.sin(a) * r, Y - Math.cos(a) * r); } x.fill(); } else { x.beginPath(); x.arc(X, Y + 5, 11, Math.PI, 0); x.lineTo(X + 11, Y + 11); x.lineTo(X - 11, Y + 11); x.closePath(); q.done ? x.stroke() : x.fill(); }
      if (Math.abs(q.dy) > 5) { const u = q.dy > 0 ? -1 : 1; x.beginPath(); x.moveTo(X + 20, Y + 7 * u); x.lineTo(X + 14, Y - 4 * u); x.lineTo(X + 26, Y - 4 * u); x.fill(); } if (!q.done) { x.font = '700 21px "Chakra Petch",sans-serif'; x.lineWidth = 5; x.strokeStyle = '#04262a'; const t = Math.round(q.d) + ' m', ty = Y + (Y > C + 60 ? -25 : 27); x.strokeText(t, X, ty); x.fillText(t, X, ty); } }
    x.globalAlpha = 1; x.fillStyle = '#f1faf7'; x.beginPath(); x.moveTo(C, C - 11); x.lineTo(C + 8, C + 9); x.lineTo(C, C + 4); x.lineTo(C - 8, C + 9); x.fill(); x.restore(); x.strokeStyle = '#e2571e'; x.lineWidth = 7; x.beginPath(); x.arc(C, C, RAD, 0, 7); x.stroke(); this.sw = sw; this.tex.needsUpdate = true; return ping;
  }
}
