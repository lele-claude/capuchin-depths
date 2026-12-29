// The Trench sometimes shows you a friend who is not there. Only you see it.
import * as THREE from '../lib/three.module.min.js';
import { Monkey, label } from './monkey.js?v=506132d0f5';
import { height, sdf } from './world.js?v=506132d0f5';
import { smooth, clamp } from './util.js?v=506132d0f5';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), NAMES = ['MIKO', 'TATE', 'LULU', 'BONGO', 'PIP', 'NOVA'];
export class FakeFriend {
  constructor(scene) { this.scene = scene; this.wait = 25 + Math.random() * 30; this.st = 'none'; }
  tag(t, c) { this.lb?.removeFromParent(); this.lb = label(t, c); this.scene.add(this.lb); }
  gone() { this.m?.dispose(); this.lb?.removeFromParent(); this.m = this.lb = null; this.st = 'none'; this.wait = 80 + Math.random() * 70; }
  // o: {down: deep in the Trench and free to be scared, p, q, f, lamp, mates, scares}; tell(kind, name)
  update(dt, t, o, tell) {
    if (this.st === 'none') { if (!o.down || (this.wait -= dt) > 0) return; const a = Math.atan2(o.f.x, o.f.z) + (Math.random() - .5) * .9; for (let i = 0; i < 14; i++) { const d = 15 - i * .5, p = V(o.p.x + Math.sin(a + i * .25) * d, 0, o.p.z + Math.cos(a + i * .25) * d); p.y = Math.max(o.p.y + .4, height(p.x, p.z) + 1.4); if (sdf(p.x, p.y, p.z) > .8) { const w = o.mates[Math.random() * o.mates.length | 0]; this.name = w?.name || NAMES[Math.random() * 6 | 0]; this.m = new Monkey(w?.rgb || [Math.random() * 9 | 0, Math.random() * 9 | 0, Math.random() * 9 | 0], { n: 6, wear: w?.wear || 0, legs: w ? !!w.g : true }); this.scene.add(this.m.group); this.p = p; this.t = this.look = 0; this.st = 'lure'; this.tag(this.name, '#fff'); this.eyes = [1, -1].map(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(.0235, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3), fog: false })); e.position.set(s * .042, .025, -.0935); e.visible = false; this.m.face.add(e); return e; }); return; } } this.wait = 5; return; }
    this.t += dt; const to = o.p.clone().sub(this.p), d = to.length(); to.normalize(); if (!o.down || d > 40) { this.gone(); return; }
    const yaw = Math.atan2(-to.x, -to.z), q = new THREE.Quaternion().setFromAxisAngle(UP, yaw), ctr = -to.dot(o.f); let swim = .25, wave = 0, roll = Math.sin(t * .7) * .06;
    if (this.st === 'lure') { this.p.addScaledVector(to, dt * .55); this.p.y += Math.sin(t * 1.3) * dt * .08; wave = 1; if (ctr > .96 && o.lamp && d < 13) this.look += dt; if (d < 5 || this.look > 4 || this.t > 26) { this.st = o.scares ? 'turn' : 'fade'; this.t = 0; tell(this.st, this.name); this.tag(`NOT ${this.name}`, '#ff5a4a'); this.eyes.forEach(e => e.visible = true); } }
    else if (this.st === 'turn') { roll = smooth(0, .9, this.t) * Math.PI + Math.sin(t * 70) * .05; if (this.t > 1.25) { this.st = 'rush'; this.t = 0; tell('rush'); } }
    else if (this.st === 'rush') { roll = Math.PI; swim = 1; this.p.addScaledVector(to, Math.min(d, dt * (6 + this.t * 26))); if (d < .75 || this.t > 2) { tell('grab', this.name); this.gone(); return; } }
    else if (this.t > 1.4) { this.gone(); return; }
    const h = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll)), at = (x, y, z) => V(x, y, z).applyQuaternion(q).add(this.p), grab = this.st === 'rush' ? 1 : 0, w = Math.sin(t * 6) * .13;
    this.m.update({ p: this.p, q: h, l: { p: at(-.3 + grab * .14, -.32 + grab * .3, -.2 - grab * .35), q, c: .2 }, r: { p: wave ? at(.34 + w, .16, -.18) : at(.3 - grab * .14, -.32 + grab * .3, -.2 - grab * .35), q: q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), wave ? 1.4 : 0)), c: .05 }, swim }, dt); this.m.lod(d); if (this.st === 'fade') { const k = clamp(1 - this.t / 1.3); this.m.group.traverse(x => { if (x.isMesh) x.visible = Math.random() < k; }); }
    this.lb.position.copy(this.p).add(V(0, .34, 0)); if (this.st !== 'lure') this.lb.position.x += (Math.random() - .5) * .04;
  }
}
