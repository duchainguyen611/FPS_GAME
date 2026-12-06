import * as THREE from 'three';
import { bulletHoleTexture, muzzleFlashTexture } from './graphics';

/** Kiểu hạt khi đạn trúng từng loại vật liệu. */
interface ImpactStyle { color: number; count: number; speed: number; size: number; life: number; gravity: number; decal: boolean; spark?: number }
export const IMPACT: Record<string, ImpactStyle> = {
  wall: { color: 0xcab89a, count: 7, speed: 1.6, size: 0.06, life: 0.55, gravity: 3, decal: true },       // bụi gạch, vữa
  boundary: { color: 0xcab89a, count: 7, speed: 1.6, size: 0.06, life: 0.55, gravity: 3, decal: true },
  floor: { color: 0x8c8a85, count: 6, speed: 1.8, size: 0.05, life: 0.45, gravity: 5, decal: true },
  wood: { color: 0x9b6b3c, count: 7, speed: 3.2, size: 0.045, life: 0.6, gravity: 11, decal: true },     // mảnh gỗ
  crate: { color: 0x8a5a2b, count: 7, speed: 3.2, size: 0.045, life: 0.6, gravity: 11, decal: true },
  stall: { color: 0x8a5a2b, count: 6, speed: 2.8, size: 0.04, life: 0.5, gravity: 11, decal: true },
  planter: { color: 0x6b5a40, count: 6, speed: 2, size: 0.05, life: 0.5, gravity: 9, decal: true },    // đất
  car: { color: 0xffd27a, count: 7, speed: 6.5, size: 0.022, life: 0.28, gravity: 14, decal: true, spark: 0xfff0b0 }, // tia lửa kim loại
  truck: { color: 0xffd27a, count: 7, speed: 6.5, size: 0.022, life: 0.28, gravity: 14, decal: true, spark: 0xfff0b0 },
  moto: { color: 0xffd27a, count: 6, speed: 6, size: 0.022, life: 0.28, gravity: 14, decal: true, spark: 0xfff0b0 },
};

/** Vết dao: vài đường khía sẫm, mép sáng (vữa/gỗ lộ ra), hai đầu thon nhọn. */
function slashTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d')!;
  const line = (y0: number, y1: number, w: number, color: string) => {
    x.strokeStyle = color; x.lineCap = 'round';
    // Vẽ nhiều đoạn ngắn để nét dày ở giữa, thon ở hai đầu
    const N = 40;
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, tm = (t0 + t1) / 2;
      x.lineWidth = Math.max(0.5, w * Math.sin(tm * Math.PI));
      x.beginPath();
      x.moveTo(12 + t0 * 232, y0 + (y1 - y0) * t0 + Math.sin(t0 * 3) * 2);
      x.lineTo(12 + t1 * 232, y0 + (y1 - y0) * t1 + Math.sin(t1 * 3) * 2);
      x.stroke();
    }
  };
  line(30, 26, 9, 'rgba(235,225,205,0.55)');
  line(32, 28, 5, 'rgba(25,20,15,0.95)');
  line(41, 39, 4, 'rgba(235,225,205,0.4)');
  line(42, 40, 2.2, 'rgba(25,20,15,0.85)');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Vết đạn, tia lửa/mảnh vụn, đường đạn, lửa đầu nòng (gom pool để không tạo rác). */
export class Effects {
  /** Vết đạn: 1 InstancedMesh = 1 lệnh vẽ cho cả 150 vết. */
  private decals: THREE.InstancedMesh;
  private readonly D = 150;
  private decalIdx = 0;
  /** Vết chém dao (tối đa 40). */
  private slashes: THREE.InstancedMesh;
  private slashIdx = 0;
  private dummy = new THREE.Object3D();
  private particles: THREE.InstancedMesh;
  private pPos: Float32Array;
  private pVel: Float32Array;
  private pLife: Float32Array;
  private pSize: Float32Array;
  private pGrav: Float32Array;
  private pIdx = 0;
  private readonly P = 400;
  private tracers: { line: THREE.Line; life: number }[] = [];
  private tracerIdx = 0;
  private flashes: { mesh: THREE.Mesh; life: number }[] = [];
  private flashIdx = 0;
  private light: THREE.PointLight;
  private lightLife = 0;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private v = new THREE.Vector3();
  private col = new THREE.Color();

  constructor(scene: THREE.Scene) {
    const dGeo = new THREE.PlaneGeometry(0.14, 0.14);
    const dMat = new THREE.MeshBasicMaterial({ map: bulletHoleTexture(), transparent: true, opacity: 0.95, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    this.decals = new THREE.InstancedMesh(dGeo, dMat, this.D);
    this.decals.frustumCulled = false;
    this.decals.count = 0;
    scene.add(this.decals);
    const sMat = new THREE.MeshBasicMaterial({ map: slashTexture(), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    this.slashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), sMat, 40);
    this.slashes.frustumCulled = false;
    this.slashes.count = 0;
    scene.add(this.slashes);
    this.particles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), this.P);
    this.particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particles.frustumCulled = false;
    this.pPos = new Float32Array(this.P * 3);
    this.pVel = new Float32Array(this.P * 3);
    this.pLife = new Float32Array(this.P);
    this.pSize = new Float32Array(this.P);
    this.pGrav = new Float32Array(this.P);
    for (let i = 0; i < this.P; i++) {
      this.particles.setMatrixAt(i, this.m4.makeScale(0, 0, 0));
      this.particles.setColorAt(i, this.col.set(0xffffff));
    }
    scene.add(this.particles);

    const tMat = new THREE.LineBasicMaterial({ color: new THREE.Color(0xffe6a0).multiplyScalar(2.5), transparent: true, opacity: 0.6 });
    for (let i = 0; i < 40; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const line = new THREE.Line(g, tMat.clone());
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      this.tracers.push({ line, life: 0 });
    }
    const fMat = new THREE.MeshBasicMaterial({ map: muzzleFlashTexture(), color: new THREE.Color(1, 0.9, 0.75).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), fMat);
      mesh.visible = false;
      scene.add(mesh);
      this.flashes.push({ mesh, life: 0 });
    }
    this.light = new THREE.PointLight(0xffb050, 0, 8, 2);
    scene.add(this.light);
  }

  /** Đạn trúng vật: vết đạn + hạt theo vật liệu (bụi gạch, mảnh gỗ, tia lửa kim loại). */
  impact(p: THREE.Vector3, n: THREE.Vector3, kind: string, decal = true) {
    const st = IMPACT[kind] ?? IMPACT.wall;
    if (decal && st.decal) {
      const i = this.decalIdx++ % this.D;
      const d = this.dummy;
      d.position.copy(p).addScaledVector(n, 0.01);
      d.lookAt(this.v.copy(d.position).add(n));
      d.rotateZ(Math.random() * Math.PI);
      d.updateMatrix();
      this.decals.setMatrixAt(i, d.matrix);
      this.decals.count = Math.min(this.D, Math.max(this.decals.count, i + 1));
      this.decals.instanceMatrix.needsUpdate = true;
    }
    this.burst(p, n, st.color, st.count, st.speed, st.size, st.life, st.gravity);
    if (st.spark) this.burst(p, n, st.spark, 3, st.speed * 1.4, 0.015, 0.15, 6);
  }

  /** Dao chém vào tường: vết khía (nhẹ = vệt dài chéo, đâm = vết ngắn sâu) + vụn vật liệu. */
  slash(p: THREE.Vector3, n: THREE.Vector3, kind: string, heavy: boolean) {
    const i = this.slashIdx++ % 40;
    const d = this.dummy;
    d.position.copy(p).addScaledVector(n, 0.012);
    d.lookAt(this.v.copy(d.position).add(n));
    d.rotateZ(heavy ? (Math.random() - 0.5) * 0.6 + Math.PI / 2 : -0.35 + (Math.random() - 0.5) * 0.4);
    d.scale.set(heavy ? 0.14 : 0.42, heavy ? 0.06 : 0.1, 1);
    d.updateMatrix();
    this.slashes.setMatrixAt(i, d.matrix);
    this.slashes.count = Math.min(40, Math.max(this.slashes.count, i + 1));
    this.slashes.instanceMatrix.needsUpdate = true;
    d.scale.set(1, 1, 1);
    this.impact(p, n, kind, false);
  }

  burst(p: THREE.Vector3, n: THREE.Vector3, color: number, count: number, speed: number, size: number, life = 0.45, gravity = 12) {
    for (let k = 0; k < count; k++) {
      const i = this.pIdx++ % this.P;
      this.pPos[i * 3] = p.x; this.pPos[i * 3 + 1] = p.y; this.pPos[i * 3 + 2] = p.z;
      this.pVel[i * 3] = n.x * speed + (Math.random() - 0.5) * speed;
      this.pVel[i * 3 + 1] = n.y * speed + Math.random() * speed * 0.8;
      this.pVel[i * 3 + 2] = n.z * speed + (Math.random() - 0.5) * speed;
      this.pLife[i] = life * (0.75 + Math.random() * 0.5);
      this.pSize[i] = size;
      this.pGrav[i] = gravity;
      this.particles.setColorAt(i, this.col.set(color));
      this.s.setScalar(size);
      this.particles.setMatrixAt(i, this.m4.compose(this.v.copy(p), this.q, this.s));
    }
    if (this.particles.instanceColor) this.particles.instanceColor.needsUpdate = true;
  }

  tracer(a: THREE.Vector3, b: THREE.Vector3) {
    const t = this.tracers[this.tracerIdx++ % this.tracers.length];
    const arr = t.line.geometry.attributes.position.array as Float32Array;
    arr[0] = a.x; arr[1] = a.y; arr[2] = a.z; arr[3] = b.x; arr[4] = b.y; arr[5] = b.z;
    t.line.geometry.attributes.position.needsUpdate = true;
    t.line.visible = true;
    t.life = 0.07;
  }

  muzzleFlash(p: THREE.Vector3, camera: THREE.Camera) {
    const f = this.flashes[this.flashIdx++ % this.flashes.length];
    f.mesh.position.copy(p);
    f.mesh.quaternion.copy(camera.quaternion);
    f.mesh.rotateZ(Math.random() * Math.PI);
    f.mesh.visible = true;
    f.life = 0.05;
    this.light.position.copy(p);
    this.light.intensity = 6;
    this.lightLife = 0.05;
  }

  /** Chỉ ánh sáng đầu nòng (súng trên tay mình đã có chớp lửa riêng). */
  muzzleLight(p: THREE.Vector3) {
    this.light.position.copy(p);
    this.light.intensity = 6;
    this.lightLife = 0.05;
  }

  clearDecals() { this.decals.count = 0; this.decalIdx = 0; this.slashes.count = 0; this.slashIdx = 0; }

  update(dt: number) {
    let any = false;
    for (let i = 0; i < this.P; i++) {
      if (this.pLife[i] <= 0) continue;
      any = true;
      this.pLife[i] -= dt;
      const j = i * 3;
      this.pVel[j + 1] -= this.pGrav[i] * dt;
      // Bụi nhẹ bị cản không khí
      if (this.pGrav[i] < 6) { this.pVel[j] *= 1 - dt * 3; this.pVel[j + 2] *= 1 - dt * 3; }
      this.pPos[j] += this.pVel[j] * dt;
      this.pPos[j + 1] += this.pVel[j + 1] * dt;
      this.pPos[j + 2] += this.pVel[j + 2] * dt;
      const sc = this.pLife[i] > 0 ? this.pSize[i] * Math.min(1, this.pLife[i] * 4) : 0;
      this.s.setScalar(sc);
      this.particles.setMatrixAt(i, this.m4.compose(this.v.set(this.pPos[j], this.pPos[j + 1], this.pPos[j + 2]), this.q, this.s));
    }
    if (any) this.particles.instanceMatrix.needsUpdate = true;
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      (t.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, t.life / 0.07) * 0.6;
      if (t.life <= 0) t.line.visible = false;
    }
    for (const f of this.flashes) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) f.mesh.visible = false;
    }
    if (this.lightLife > 0) {
      this.lightLife -= dt;
      if (this.lightLife <= 0) this.light.intensity = 0;
    }
  }
}
