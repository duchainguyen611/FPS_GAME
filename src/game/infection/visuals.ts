import * as THREE from 'three';
import type { Character } from '../character';
import { HEROES, SUPPLY, type HeroId } from './config';
import type { InfectionMode } from './mode';

/** Vệt chém của Hero: cung sáng nằm ngang trước mặt, tắt dần (đọc được tầm đòn, mục 12). */
interface Arc { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; at: number; life: number; hex: THREE.Color }

/** Hình thêm trong cảnh của Đại Dịch: hộp đạn tiếp tế và vệt chém. Chỉ đọc trạng thái, không đổi luật. */
export class InfectionVisuals {
  private group = new THREE.Group();
  private crates: THREE.Group[] = [];
  private arcs: Arc[] = [];

  constructor(scene: THREE.Scene) {
    this.group.name = 'infection_fx';
    const c = crate();
    for (let i = 0; i < SUPPLY.perWave * 2; i++) { const o = i ? c.clone() : c; o.visible = false; this.crates.push(o); this.group.add(o); }
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      mesh.visible = false; mesh.renderOrder = 5; mesh.userData.noBulletHoles = true;
      this.arcs.push({ mesh, at: -9, life: 0.2, hex: new THREE.Color() });
      this.group.add(mesh);
    }
    scene.add(this.group);
  }

  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); }

  slash(c: Character, hero: HeroId, kind: 'light' | 'heavy' | 'e', time: number, flip: boolean) {
    const a = this.arcs.reduce((x, y) => (x.at < y.at ? x : y)), d = HEROES[hero][kind];
    a.mesh.geometry = arcGeometry(d.range, d.arc);
    a.mesh.position.set(c.pos.x, c.pos.y + 1.15, c.pos.z);
    a.mesh.rotation.set(0, c.yaw, 0);
    a.mesh.rotateZ((kind === 'e' ? 0 : flip ? -0.4 : 0.4));
    a.hex.setHex(hero === 'guardian' ? 0xffb838 : 0x35e6a4);
    a.at = time + (kind === 'heavy' ? 0.3 : 0.1);
    a.life = kind === 'e' ? 0.3 : 0.2;
  }

  update(m: InfectionMode, time: number) {
    const list = m.rules.supplies;
    this.crates.forEach((o, i) => {
      const b = list[i];
      o.visible = !!b;
      if (b) { o.position.set(b.x, b.y, b.z); o.rotation.y = b.id * 1.3; o.children[1].position.y = 0.72 + Math.sin(time * 2.4 + i) * 0.05; o.children[1].rotation.y = time * 1.6; }
    });
    for (const a of this.arcs) {
      const k = (time - a.at) / a.life;
      a.mesh.visible = k >= 0 && k < 1;
      if (a.mesh.visible) a.mesh.material.color.copy(a.hex).multiplyScalar((1 - k) ** 2 * 1.3);
    }
  }
}

const arcs = new Map<string, THREE.BufferGeometry>();
/** Hình quạt mỏng trước mặt (−Z), mép ngoài sáng, đuôi mờ. */
function arcGeometry(range: number, half: number) {
  const key = `${range}:${half}`;
  let g = arcs.get(key);
  if (!g) {
    const v: number[] = [], c: number[] = [], n = 28, h = (half * Math.PI) / 180, r0 = range * 0.62;
    for (let i = 0; i < n; i++) {
      const p = (j: number, r: number) => { const a = -h + (2 * h * j) / n; return [Math.sin(a) * r, 0, -Math.cos(a) * r]; }, k0 = (i / n) ** 1.6, k1 = ((i + 1) / n) ** 1.6, q = [[p(i, r0), 0], [p(i, range), k0], [p(i + 1, range), k1], [p(i, r0), 0], [p(i + 1, range), k1], [p(i + 1, r0), 0]] as [number[], number][];
      for (const [x, k] of q) { v.push(...x); c.push(k, k, k); }
    }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    arcs.set(key, g);
  }
  return g;
}

/** Hộp đạn gỗ sơn xanh lính, dấu ngôi sao trống đồng và mũi tên sáng xoay phía trên. */
function crate(): THREE.Group {
  const g = new THREE.Group(), body = new THREE.Group(), cv = document.createElement('canvas');
  cv.width = 256; cv.height = 160;
  const x = cv.getContext('2d')!;
  x.fillStyle = '#5a6a3c'; x.fillRect(0, 0, 256, 160);
  for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#536338' : '#617242'; x.fillRect(0, i * 40, 256, 38); }
  x.strokeStyle = '#2e381e'; x.lineWidth = 12; x.strokeRect(6, 6, 244, 148);
  x.fillStyle = '#f0d27a'; x.font = '700 64px "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ĐẠN', 128, 84);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.18 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x3a3f42, roughness: 0.5, metalness: 0.5 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.4), mat); b.position.y = 0.18;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.44), steel); lid.position.y = 0.375;
  body.add(b, lid);
  for (const s of [-0.2, 0.2]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.37, 0.42), steel); k.position.set(s * 1.35, 0.185, 0); body.add(k); }
  body.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  const mark = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.3, 0.35) }));
  mark.rotation.x = Math.PI;
  const spin = new THREE.Group(); spin.add(mark);
  g.add(body, spin);
  return g;
}
