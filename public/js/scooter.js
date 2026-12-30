// The sea scooter model: held by its two handles, nose towards -Z.
import * as THREE from '../lib/three.module.min.js';
import { std, mergeGeos, tube, M } from './util.js?v=c5aa469595';

export const SPEED = [5.4, 6.6, 7.8, 9], QUIET = [2, 2, 1, .5]; // by upgrade level; anything over 1 carries to monsters
export const SIZE = .8, GRIP = .165 * SIZE; // handles sit this far either side of the middle
let G; function geo() {
  if (G) return G; const L = [], add = (g, m, c) => L.push([g, m, c]), Y = 0xf2b01e, O = 0xe2571e, D = 0x1d2327, S = 0xaab3b7, z90 = Math.PI / 2;
  const prof = [[.001, -.3], [.05, -.295], [.082, -.27], [.094, -.22], [.096, -.08], [.09, .02], [.07, .1], [.045, .155], [.001, .175]].map(p => new THREE.Vector2(...p)); add(new THREE.LatheGeometry(prof, 40).rotateX(z90), null, Y);
  for (const z of [-.2, -.06]) add(new THREE.TorusGeometry(.0965, .007, 8, 40), M(0, 0, z), D); add(new THREE.CylinderGeometry(.0985, .0985, .05, 40, 1, true).rotateX(z90), M(0, 0, -.13), O);
  add(new THREE.CylinderGeometry(.06, .066, .035, 28).rotateX(z90), M(0, 0, -.297), D);
  // shroud, stators, handles, rear display hood
  add(new THREE.TorusGeometry(.135, .013, 10, 44), M(0, 0, .1), D); add(new THREE.CylinderGeometry(.138, .128, .11, 44, 1, true).rotateX(-z90), M(0, 0, .155), O); add(new THREE.TorusGeometry(.128, .008, 8, 44), M(0, 0, .21), D); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + .3; add(tube([[Math.cos(a) * .05, Math.sin(a) * .05, .1, .008], [Math.cos(a) * .13, Math.sin(a) * .13, .115, .006]], 6, 2), null, D); }
  for (const m of [1, -1]) { add(tube([[m * .085, .01, -.17, .013], [m * .15, .02, -.14, .012], [m * .165, .015, -.06, .011], [m * .165, .005, .06, .011], [m * .125, 0, .1, .011]], 9, 5), null, S); add(new THREE.CapsuleGeometry(.0185, .085, 6, 14).rotateX(z90), M(m * .165, .01, 0), D); for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(.0188, .0022, 6, 16), M(m * .165, .01, -.036 + i * .024), 0x3a4349); add(new THREE.BoxGeometry(.012, .012, .024), M(m * .165, .032, -.03), O); }
  add(new THREE.BoxGeometry(.1, .03, .05), M(0, .098, -.02, .35), D); const fin = new THREE.BoxGeometry(.01, .06, .09); add(fin, M(0, -.115, -.05, -.25), O);
  const prop = mergeGeos([[new THREE.SphereGeometry(.024, 14, 10), null, S], ...[0, 1, 2].map(i => [new THREE.BoxGeometry(.042, .1, .006), new THREE.Matrix4().makeRotationZ(i * Math.PI * 2 / 3).multiply(M(0, .062, 0, 0, .65)), D])]);
  return G = { body: mergeGeos(L), prop, lens: new THREE.CircleGeometry(.05, 28), led: new THREE.BoxGeometry(.013, .005, .012) };
}
let mat; const col = new THREE.Color();
export class ScooterModel {
  constructor() {
    const g = geo(); mat ||= std({ vertexColors: true, roughness: .32, metalness: .2, side: THREE.DoubleSide }); this.group = new THREE.Group(); this.prop = new THREE.Mesh(g.prop, mat); this.prop.position.z = .165; this.lens = new THREE.Mesh(g.lens, new THREE.MeshBasicMaterial()); this.lens.position.z = -.3155; this.lens.rotation.y = Math.PI;
    this.leds = new THREE.InstancedMesh(g.led, new THREE.MeshBasicMaterial(), 5); for (let i = 0; i < 5; i++) { this.leds.setMatrixAt(i, M(-.034 + i * .017, .116, -.0135, .35)); this.leds.setColorAt(i, col.set(0xffffff)); } this.group.add(new THREE.Mesh(g.body, mat), this.prop, this.lens, this.leds); this.group.visible = false; this.group.scale.setScalar(SIZE);
  }
  // charge 0..1 lights the five boost LEDs
  set(power, charge, lamp, dt) { this.prop.rotation.z += dt * (4 + power * 46); this.lens.material.color.setRGB(...(lamp ? [3, 2.8, 2.4] : [.25, .28, .3])); for (let i = 0; i < 5; i++) this.leds.setColorAt(i, charge * 5 > i + .02 ? col.setRGB(...(charge < .35 ? [1, .06, .02] : [.02, .75, .22])) : col.setRGB(.05, .07, .07)); this.leds.instanceColor.needsUpdate = true; }
  dispose() { this.group.removeFromParent(); this.lens.material.dispose(); this.leds.material.dispose(); this.leds.dispose(); }
}
