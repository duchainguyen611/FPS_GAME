import * as THREE from 'three';
import { hash } from '../../../world/saPa/kit';
import type { BoarModel } from '../models';
import type { BossPose } from '../zodiac';
import { RAM, STAMP } from './thiet_giac_vao';

const { cos, sin, PI, max, min } = Math;
const clamp = (v: number) => min(1, max(0, v));
const matrix = new THREE.Matrix4(), color = new THREE.Color();
const HEAT = 70, SCATTER = 76;

/** Cờ xẻ ba đuôi. Phần gần cán đứng yên, sóng chạy dọc thớ vải ra xa cán. */
function pennant() {
  const pole = new THREE.Group();
  pole.name = 'coHoi'; pole.position.set(1.03, 3.87, 1.44);
  const bronze = new THREE.MeshStandardMaterial({color: 0x9f582c, roughness: 0.48, metalness: 0.52});
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.061, 2.47, 8).translate(0, 1.2, 0), bronze);
  const top = new THREE.Mesh(new THREE.OctahedronGeometry(0.126).scale(1, 2.16, 1).translate(0, 2.5, 0), bronze);
  const cols = 25, rows = 15, cloth = new THREE.PlaneGeometry(1, 1, cols, rows);
  const pos = cloth.getAttribute('position') as THREE.BufferAttribute, tint = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  const lengths: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const row = Math.floor(i / (cols + 1)), v = row / rows, u = (i % (cols + 1)) / cols;
    // Hai vết xé sâu chia cờ thành ba dải có đường chỉ vàng.
    const tear = Math.max(0, 1 - Math.min(Math.abs(row - 5), Math.abs(row - 11)) * 0.75);
    lengths[i] = u * (3.94 - (tear * 2.36 + hash(row, 19) * 0.71) * u * u);
    const trim = (row === 1 || row === rows - 1) || (u > 0.1 && u < 0.38 && Math.abs(Math.abs(v - 0.5) + 2.3 * Math.abs(u - 0.22) - 0.3) < 0.05);
    color.setHex(trim ? 0xe08838 : 0xb20d1c).multiplyScalar(0.61 + hash(i, 13) * 0.41);
    tint.setXYZ(i, color.r, color.g, color.b);
  }
  cloth.setAttribute('color', tint);
  const flag = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({vertexColors: true, side: THREE.DoubleSide, roughness: 0.91}));
  flag.frustumCulled = false;
  pole.add(rod, top, flag);
  return { pole, wave(t: number, speed: number, down: number) {
    pole.rotation.set(0.22 + 0.42 * down, 0, -0.33);
    for (let i = 0; i < pos.count; i++) {
      const v = Math.floor(i / (cols + 1)) / rows, d = lengths[i], a = d * 3.24 - t * 7 + v * 1.31;
      pos.setXYZ(i, d * (0.86 + 0.09 * sin(a)) + 0.061 * sin(a * 2) * d, 2.39 - v * 1.13 +
        d * (0.063 * sin(a - 1.12) + 0.16 * speed - 0.32 * down + 0.341), d * (0.65 + 0.062 * cos(a)));
    }
    pos.needsUpdate = true;
    cloth.computeVertexNormals();
  }};
}

/** Lửa bám thân, mảnh than và tia va chạm ở hệ sân để không chạy theo con vật. */
export function thietTruFX(m: BoarModel) {
  const { pole, wave } = pennant();
  m.body.add(pole);
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(), new THREE.MeshBasicMaterial({fog: false}), HEAT + SCATTER);
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(), new THREE.MeshStandardMaterial({ color: 0x372b2a, flatShading: true }), Math.ceil(SCATTER / 3));
  for (const mesh of [sparks, stones]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.count = 0; mesh.userData.noBulletHoles = true;
    m.root.add(mesh);
  }
  const scale = new THREE.Vector3();
  const flash = (i: number, x: number, y: number, z: number, r: number, angle: number) => {
    matrix.makeRotationZ(angle).scale(scale.set(r, r * 3.6, r)).setPosition(x, y, z);
    sparks.setMatrixAt(i, matrix);
    sparks.setColorAt(i, color.setHex(i % 4 ? 0xff5a0b : 0xffcc52).multiplyScalar(3.71));
  };
  return (b: BossPose, t: number, run: number, alive: number, heat: number) => {
    const el = t - b.at, intro = b.state === 'intro', dead = b.state === 'dead';
    const time = intro ? b.introT : dead ? t - max(0, el - 2.6) : t;
    wave(time, run, 1 - alive);
    let n = 0, rocks = 0;
    const count = Math.round(HEAT * min(1, 0.25 + 0.21 * b.phase + 0.27 * heat + run) * alive);
    for (let i = 0; i < count; i++) {
      const u = (time * (0.58 + hash(i, 5) * 0.41) + hash(i, 6)) % 1;
      const dir = i % 2 ? 1 : -1, up = i % 3 === 0 && b.phase > 0;
      const x = dir * ((up ? 0.35 : 1.81) + hash(i, 4) * u * 1.21);
      const y = (up ? 4.2 : 3.26) + u * (1.3 + hash(i, 7) * 2.25) - (dead ? el * 0.75 : 0);
      flash(n++, x, y, (up ? 0.11 : -1.62) + u * (hash(i, 2) * 1.87 + 3 * run), sin(u * PI) * 0.024, dir * -0.46);
    }
    const cart = intro && b.introT < 4;
    const age = cart ? b.introT - RAM : intro ? ((b.boast ?? 0) - STAMP) * 3.26 : dead ? el - 1.65 :
      b.state === 'shift' ? el - 1.53 : b.state === 'active' && b.action === 'B' ? t - b.beatFire : -1;
    if (age >= 0 && age < 1.33) {
      // Tâm tiếp xúc đứng yên trong hệ sân suốt quỹ đạo của từng viên than.
      const c = cos(b.yaw), s = sin(b.yaw), a = m.root.rotation.y, ca = cos(a), sa = sin(a);
      const dx = b.x - m.root.position.x, dz = b.z - m.root.position.z;
      for (let i = 0; i < SCATTER; i++) {
        const f = age - 0.083 * hash(i, 8);
        if (f < 0) continue;
        const theta = i * 2.39996, v = 1.8 + 6.3 * hash(i, 24);
        const x = (cart ? 1.15 - f * 3.7 : (i % 2 ? 1.23 : -1.23)) + f * v * sin(theta);
        const z = (cart ? -0.4 : -1.79) + f * v * cos(theta);
        const y = (cart ? 1.45 : 0.081) + f * ((cart ? 4.53 : 0) + 5.67 * hash(i, 5) - f * 10.42);
        if (y <= 0) continue;
        const wx = dx + c * x + s * z, wz = dz + c * z - s * x;
        const px = ca * wx - sa * wz, pz = sa * wx + ca * wz;
        if (i % 3) flash(n++, px, y, pz, 0.026 * (1 - f * 0.69), theta);
        else {
          const r = (0.043 + 0.093 * hash(i, 15)) * clamp(y * 6);
          stones.setMatrixAt(rocks++, matrix.makeRotationX(i * f).scale(scale.set(r, r * 0.71, 1.2 * r)).setPosition(px, y, pz));
        }
      }
    }
    sparks.count = n; stones.count = rocks;
    for (const mesh of [sparks, stones]) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
    if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
  };
}
