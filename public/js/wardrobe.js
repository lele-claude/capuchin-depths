// Racks either side of the pod's mirror. Touch a cosmetic (or click it) to put it on or take it off.
import * as THREE from '../lib/three.module.min.js';
import { std, mergeGeos, M } from './util.js?v=7ce0ea55ec';
import { COSMETICS, display, SECRET, unlocked } from './cosmetics.js?v=7ce0ea55ec';
import { S } from './state.js?v=7ce0ea55ec';

const R = .125;
export class Wardrobe {
  // o: pod floor position of the mirror stand; the player faces +x to look into it
  constructor(scene, o) {
    this.items = []; const L = [], D = 0x2a3035, G = 0xd4d8da, group = new THREE.Group(); o = o.clone(); o.x -= .2; group.position.copy(o); scene.add(group);
    for (const s of [-1, 1, 1.95]) { const z = s * .67; L.push([new THREE.CylinderGeometry(.022, .026, 1.26, 14), M(-.02, .58, z), G], [new THREE.CylinderGeometry(.15, .18, .05, 28), M(-.02, -.07, z), D], [new THREE.SphereGeometry(.035, 16, 12), M(-.02, 1.22, z), 0xe2571e]); }
    COSMETICS.forEach((name, i) => {
      const far = i >= SECRET, z = far ? 1.95 * .67 : (i % 2 ? 1 : -1) * .67, y = .97 - (far ? i - SECRET : i >> 1) * .37, g = new THREE.Group(); g.position.set(-.13, y, z); group.add(g); L.push([new THREE.CylinderGeometry(.014, .014, .1, 10), M(-.06, y, z, 0, 0, Math.PI / 2), G], [new THREE.CylinderGeometry(R, R, .014, 44), M(-.104, y, z, 0, 0, Math.PI / 2), 0x5d8f8d]);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R, .007, 10, 56), new THREE.MeshBasicMaterial()); ring.rotation.y = Math.PI / 2; ring.position.x = .02; const hold = new THREE.Group(), m = display(i, .155); hold.rotation.y = Math.PI / 2; hold.position.x = -.055; hold.add(m); g.add(ring, hold);
      const c = document.createElement('canvas'); c.width = 512; c.height = 72; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const tag = new THREE.Mesh(new THREE.PlaneGeometry(.36, .0506), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); tag.rotation.y = -Math.PI / 2; tag.position.set(-.02, -R - .035, 0); g.add(tag);
      const it = { i, name, m, lock: null, g, ring, hold, c, t, on: null, pop: 0, p: o.clone().add(new THREE.Vector3(-.18, y, z)) }; this.items.push(it);
    });
    const b = new THREE.Mesh(mergeGeos(L), std({ vertexColors: true, roughness: .45, metalness: .3 })); b.castShadow = b.receiveShadow = true; group.add(b); this.group = group; this.hand = [-1, -1]; this.hover = -1; document.fonts?.ready.then(() => { for (const it of this.items) it.on = null; });
  }
  tag(it) { const x = it.c.getContext('2d'); x.clearRect(0, 0, 512, 72); x.font = '700 44px "Chakra Petch",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 9; x.lineJoin = 'round'; x.strokeStyle = '#06201f'; const name = it.lock ? '? ? ?' : it.name; x.strokeText(name, 256, 38, 500); x.fillStyle = it.on ? '#ffb066' : '#f1faf7'; x.fillText(name, 256, 38, 500); it.t.needsUpdate = true; }
  // a fingertip has to leave an item before it can press it again
  poke(h, p) { const was = this.hand[h]; if (was >= 0) { if (this.items[was].p.distanceTo(p) > R + .06) this.hand[h] = -1; return -1; } const it = this.items.find(q => q.p.distanceTo(p) < R * .85); if (!it) return -1; this.hand[h] = it.i; return it.i; }
  ray(r) { let best = -1, bd = r.far || 9; for (const it of this.items) { const v = it.p.clone().sub(r.ray.origin), t = v.dot(r.ray.direction); if (t > 0 && t < bd && v.lengthSq() - t * t < (R * 1.05) ** 2) { best = it.i; bd = t; } } return best; }
  update(dt, time) { for (const it of this.items) { const on = !!(S.wear >> it.i & 1), h = this.hover === it.i || this.hand.includes(it.i); const lock = !unlocked(it.i, S.found); if (lock !== it.lock) { it.lock = lock; it.on = null; it.m.visible = !lock; } if (it.on !== on) { if (it.on !== null) it.pop = 1; it.on = on; this.tag(it); } it.pop = Math.max(0, it.pop - dt * 2.6); it.ring.material.color.setRGB(...(on ? [1, .32, .06] : h ? [.35, .8, .85] : [.09, .12, .13])); it.hold.rotation.y = Math.PI / 2 + Math.sin(time * .8 + it.i) * .28 + it.pop * it.pop * 6.283; const k = 1 + (h ? .12 : 0) + Math.sin(it.pop * Math.PI) * .25; it.hold.scale.setScalar(it.hold.scale.x + (k - it.hold.scale.x) * Math.min(1, dt * 14)); } }
}
