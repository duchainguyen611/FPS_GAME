import * as THREE from 'three';
import { clamp, span, type Khung } from './ty_rat_khung';

// Dùng chung hai lô hình học. Mọi vị trí đều tính theo thân Tý, kể cả lúc tua phim.
const maxMotes = 208;
const seed = (i: number) => (Math.sin(i * 118.29 + 7.18) * 361.61) % 1 * 0.5 + 0.5;

export class TyFx {
  private readonly rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),
    new THREE.MeshStandardMaterial({ color: 0x504943, flatShading: true }), 52);
  private readonly dummy = new THREE.Object3D();
  private readonly p = new THREE.Vector3();
  private readonly glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 point;
      varying vec3 tint;
      void main() {
        point = position.xy;
        tint = instanceColor;
        vec4 center = modelViewMatrix * instanceMatrix[3];
        center.xy += point * instanceMatrix[0].x;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      varying vec2 point;
      varying vec3 tint;
      void main() {
        float v = max(0., 1. - length(point));
        gl_FragColor = vec4(tint, v*v*v);
        #include <colorspace_fragment>
      }`,
  }), maxMotes);
  private readonly color = new THREE.Color();

  constructor(private readonly k: Khung) {
    this.glow.name = 'luaTy'; this.rocks.name = 'daTy';
    this.glow.setColorAt(0, this.color);
    for (const mesh of [this.glow, this.rocks]) {
      mesh.frustumCulled = false; mesh.visible = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      k.root.add(mesh);
    }
  }

  private mote(x: number, y: number, z: number, size: number, hex: number, power: number) {
    if (power <= 0 || size < 0.001) return;
    const i = this.glow.count++;
    this.glow.setMatrixAt(i, this.dummy.matrix.makeScale(size, size, size).setPosition(x, y, z));
    this.glow.setColorAt(i, this.color.setHex(hex).multiplyScalar(power));
  }

  update(t: number, intro: number, death: number, bell: number, magic: number, eye: number) {
    const { glow, rocks, dummy, p, k: { bone: b } } = this;
    glow.count = rocks.count = 0;
    for (const side of [-1, 1]) {
      p.set(side * 0.59, 0.24, -1.15).applyQuaternion(b.head.quaternion).add(b.head.position);
      this.mote(p.x, p.y, p.z, 0.46, 0x93ff23, eye * 0.24);
    }
    // Lửa âm từ miệng lư, thu dần khi lư đổ.
    if (bell > 0.01) {
      p.set(0, -1.31 * bell, 0).applyQuaternion(b.lu.quaternion).add(b.lu.position);
      const life = bell * (death < 0 ? 1 : 1 - span(death, 2.28, 3.78));
      this.mote(p.x, p.y, p.z, 2.06 * life, 0x09f296, 0.47 * life);
      for (let i = 0; i < 48; i++) {
        const u = (t * 0.74 + i / 48) % 1, a = 2.4 * i + 3 * u + t;
        const r = (0.19 + 0.56 * seed(i) + 0.41 * u) * life;
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        this.mote(x, Math.max(0.07, p.y + u * (death > 1.9 ? 2.8 : -1.38)), z,
          (0.08 + 0.35 * seed(i + 22)) * life, 0x39ffb5, (1 - u) * life);
      }
    }
    if (magic > 0.01) {
      for (let i = 0; i < 5; i++) {
        const h = b['hon' + i];
        this.mote(h.position.x, h.position.y, h.position.z, h.scale.x * 1.2, 0x11dc93, 0.44 * magic);
      }
      for (let i = 0; i < 48; i++) {
        const a = t * 0.17 + i * Math.PI / 24, u = (t * 0.78 + seed(i)) % 1;
        const r = b.anTy.scale.x * (3.24 + 0.71 * u);
        p.set(Math.sin(a) * r, Math.cos(a) * r, 0).add(b.anTy.position);
        this.mote(p.x, p.y, p.z, i % 4 ? 0.12 : 1.47, 0x22ffbf, b.anTy.scale.x * (1 - u) * 0.56);
      }
    }
    const emerging = intro >= 0 && intro < 1.85;
    const age = emerging ? intro + 0.19 : intro > 0 ? intro - 2.07 : death - 2.27;
    if (age >= 0 && age < 1.72) {
      const floor = Math.max(0, -this.k.root.position.y);
      for (let i = 0; i < 52; i++) {
        const s = seed(i), a = i * 2.4, dt = age - seed(i + 10) * (emerging ? 0.58 : 0.16);
        if (dt <= 0) continue;
        const d = (0.53 + dt * 3.8) * (0.53 + s), x = Math.cos(a) * d, z = -2.57 + Math.sin(a) * d * 0.53;
        const y = dt * ((emerging ? 5 : 2) + 5.6 * seed(i + 26) - dt * 8.3);
        const size = (0.047 + 0.147 * seed(i + 18)) * clamp(1 + 3 * y);
        if (size === 0) continue;
        dummy.position.set(x, floor + y, z); dummy.rotation.set(i + dt * 5, a + dt * 3, dt);
        dummy.scale.set(size * 1.4, size, size * 0.82); dummy.updateMatrix();
        rocks.setMatrixAt(rocks.count++, dummy.matrix);
        this.mote(x, floor + y + size, z, size * 2.8, 0x26ff9c, 0.44);
      }
    }
    for (const mesh of [glow, rocks]) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
    if (glow.visible) glow.instanceColor!.needsUpdate = true;
  }
}
