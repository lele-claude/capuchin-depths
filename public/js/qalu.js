// The Qalupalik, from Inuit stories: she hums under the ice and takes whoever stays in one place too long.
// Everyone runs their own timer; a snatch in progress is sent to the room so the others see her too.
import * as THREE from '../lib/three.module.min.js';
import { clamp, lerp, smooth } from './util.js?v=4b33f8218e';
export const LIMIT = 8, HOLD = 2.6, SPOT = 2.4; // seconds in one place, seconds from bursting out to gone, how far counts as moving on
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
export class Qalu {
  constructor(scene, fauna) { this.scene = scene; this.src = fauna.sp.find(o => o.s.id === 'qalupalik'); this.e = this.src.list[0]; this.still = 0; this.at = new THREE.Vector3(); this.t = 0; this.bodies = new Map(); }
  body(id) { // one figure and one patch of broken ice per person being taken
    let b = this.bodies.get(id); if (b) return b; const g = new THREE.BufferGeometry(), s = this.src.m; g.index = s.geometry.index; for (const k of ['position', 'normal', 'uv', 'aux']) g.setAttribute(k, s.geometry.attributes[k]); g.setAttribute('anim', new THREE.InstancedBufferAttribute(new Float32Array(4), 4)); const her = new THREE.InstancedMesh(g, s.material, 1); her.frustumCulled = false;
    const ice = new THREE.Mesh(new THREE.CircleGeometry(1.7, 56).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { k: { value: 0 }, open: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=position.xz/1.7; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; uniform float k,open,t; float h(float n){ return fract(sin(n*91.7)*4375.5); }
      void main(){ float r=length(u),a=atan(u.y,u.x),c=0.; for(int i=0;i<11;i++){ float f=float(i),an=f*.5712+h(f)*.45,w=an+.16*sin(r*9.+f*3.)+.07*sin(r*23.+f),d=abs(mod(a-w+3.1416,6.2832)-3.1416)*r,len=k*(.55+.45*h(f+7.)); c=max(c,smoothstep(.022,.004,d)*smoothstep(len,len-.12,r)); }
        for(int j=1;j<4;j++){ float R=.2*float(j)+.04*sin(a*5.+float(j)*2.); c=max(c,smoothstep(.016,.004,abs(r-R))*smoothstep(R,R+.2,k)*step(.35,h(floor(a*3.)+float(j)*5.))); }
        float shade=smoothstep(.75,.1,length(u-vec2(.12*sin(t*1.3),.1*cos(t*.9))))*k*.62, hole=smoothstep(.46*open+.03,.46*open-.03,r+.04*sin(a*9.))*step(.01,open); vec3 col=mix(vec3(.02,.12,.2),vec3(.01,.05,.09),hole); gl_FragColor=vec4(col,max(max(c*.95,shade),hole)*smoothstep(1.,.85,r)); }` })); ice.renderOrder = 2; this.scene.add(her, ice); this.bodies.set(id, b = { her, ice }); return b;
  }
  // x, y, z: the ice under their feet; f: which way they face; t: seconds since she broke through (0 = still only cracks)
  show(id, x, y, z, f, t, k, time) {
    const b = this.body(id), u = b.ice.material.uniforms; b.used = true; b.ice.visible = k > .02 || t > 0; b.ice.position.set(x, y + .035, z); u.k.value = k; u.open.value = smooth(0, .25, t); u.t.value = time; b.her.visible = t > 0; if (!(t > 0)) return;
    const rise = smooth(0, .42, t), down = smooth(1.15, HOLD, t), S = this.e.s.size; Y.set(f.x, 0, f.z).normalize(); Z.copy(up).addScaledVector(Y, -.2 * rise).normalize(); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); m4.makeBasis(X, Y, Z); q.setFromRotationMatrix(m4); p.set(x, y - 2.4 + rise * 2.12 - down * 5.6 + Math.sin(time * 21) * .02 * (1 - down), z).addScaledVector(Y, 1.02 - .16 * smooth(.45, .9, t)); b.her.setMatrixAt(0, m4.compose(p, q, sc.setScalar(S))); b.her.instanceMatrix.needsUpdate = true; const a = b.her.geometry.attributes.anim; a.setXYZW(0, time * 7, 1, smooth(.25, .6, t), .3); a.needsUpdate = true;
  }
  tidy() { for (const [id, b] of this.bodies) { if (!b.used) { b.her.visible = b.ice.visible = false; } b.used = false; } }
  // out: on open ice and free to be taken. Returns 'hum' | 'warn' | 'crack' | 'snatch' when something should be heard or said
  tick(dt, head, out) {
    if (this.t > 0) return null; if (!out) { this.still = Math.max(0, this.still - dt * 4); this.at.copy(head); this.last = 0; return null; } if (Math.hypot(head.x - this.at.x, head.z - this.at.z) > SPOT) { this.at.copy(head); this.still = 0; this.last = 0; }
    this.still += dt; const s = this.still; if (s >= LIMIT) { this.still = 0; this.last = 0; this.t = .001; return 'snatch'; } const step = s > 6.4 ? 5 : s > 5 ? 4 : s > 4 ? 3 : s > 2.6 ? 2 : s > 1.4 ? 1 : 0; if (step === (this.last || 0)) return null; this.last = step; return ['', 'hum', 'hum', 'warn', 'crack', 'hum'][step] || null;
  }
  get cracks() { return clamp((this.still - 3.6) / (LIMIT - 3.6)); }
}
