import * as THREE from 'three';
import { PREMULTIPLIED } from '../../world/flame';
import { ChopperModel } from './chopperModel';
import { openPath, rescuePath, type Fly } from './chopperPath';
import type { VucDaMode } from './mode';
import { opening } from './opening';
import { LADDER_DOWN, REST, restSpot } from './rest';

/** Vòng sáng trên sàn đúng tầm bấm F2 và luồng đèn rọi từ bụng máy bay xuống: một lưới, một lệnh vẽ. */
const VS = /* glsl */ `
attribute float aBeam; uniform vec3 uTop; varying vec2 vUv; varying float vBeam;
void main() {
  vUv = uv; vBeam = aBeam; vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
  if (aBeam > 0.5) { p = mix(p, uTop, uv.y); vec3 c = normalize(vec3(cameraPosition.x - p.x, 0.0, cameraPosition.z - p.z)); p += vec3(c.z, 0.0, -c.x) * (uv.x * 2.0 - 1.0) * mix(${(REST.reach * 0.8).toFixed(2)}, 0.12, uv.y); }
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FS = /* glsl */ `
uniform float uTime, uShow, uNear; varying vec2 vUv; varying float vBeam;
void main() {
  vec3 col; float r = length(vUv * 2.0 - 1.0) * ${(REST.reach + 0.5).toFixed(2)};
  if (vBeam > 0.5) { float x = 1.0 - abs(vUv.x * 2.0 - 1.0); col = vec3(1.0, 0.95, 0.82) * x * x * (0.035 + 0.13 * vUv.y * vUv.y) * smoothstep(0.0, 0.12, vUv.y); }
  else {
    const float R = ${REST.reach.toFixed(2)}; float w = fwidth(r) + 0.001, an = atan(vUv.x - 0.5, vUv.y - 0.5);
    float edge = smoothstep(0.035 + w, 0.035, abs(r - R)), ticks = smoothstep(0.05 + w, 0.05, abs(r - R + 0.2)) * step(0.6, fract((an + uTime * 0.12) * 24.0 / 6.28318));
    col = vec3(0.16, 1.0, 0.72) * (edge * 0.9 + ticks * 0.5) * (0.4 + 0.6 * uNear) + vec3(1.0, 0.95, 0.82) * pow(max(0.0, 1.0 - r / R), 1.4) * 0.2;
  }
  gl_FragColor = vec4(col * uShow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.a = 0.0;
}`;
function markMesh(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const P: number[] = [], U: number[] = [], B: number[] = [], R = REST.reach + 0.5, put = (k: number, x: number, y: number, z: number, u: number, v: number) => { P.push(x, y, z); U.push(u, v); B.push(k); };
  for (const [u, v] of [[0, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 0]]) { put(0, (u * 2 - 1) * R, 0.04, (v * 2 - 1) * R, u, v); }
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) put(1, 0, 0.05, 0, u, v);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aBeam', new THREE.Float32BufferAttribute(B, 1));
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, ...PREMULTIPLIED, uniforms: { uTime: { value: 0 }, uShow: { value: 0 }, uNear: { value: 0 }, uTop: { value: new THREE.Vector3() } } });
  m.name = 'vucda-thang-day'; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; o.userData.noBulletHoles = true; return o;
}

/** Bay đi xong thì cất (giây). Xa máy quay quá chừng này mét (đội đã sang khe khác) thì cất ngay. */
const GONE = 5, FAR = 150;
/** Hình máy bay dựng một lần, trận sau dùng lại: không dựng lưới, khung xương người kéo tời mới mỗi trận. */
let craft: ChopperModel | null = null;
/** Trực thăng cứu hộ: một chiếc dùng cho cả phim mở màn lẫn chuyến thả thang dây sau mỗi boss. Dựng sẵn từ màn chờ, hiện và cất theo trạng thái trận. */
export class RescueHeli {
  readonly root = new THREE.Group(); private body = (craft ??= new ChopperModel()); private mark = markMesh();
  /** Đang bay kiểu nào; `at`: đồng hồ của phim; `leave`: đã bay đi bao lâu; `stage`: sân đang thả thang. */
  private act: '' | 'open' | 'rescue' = ''; private at = 0; private leave = -1; private stage = 0; private wash = 0;
  constructor() { this.root.name = 'vucda-truc-thang'; this.root.userData.shared = true; this.root.add(this.body.root, this.mark); this.root.visible = false; }
  /** `dust`: thả một cụm bụi mềm ở chỗ này, do cánh quạt thổi. */
  update(m: VucDaMode, t: number, dt: number, near: boolean, eye: { x: number; z: number }, calm: boolean, dust: (x: number, y: number, z: number) => void) {
    const open = m.openT, l = m.ladder;
    if (open >= 0) { this.act = 'open'; this.at = open; this.leave = -1; this.stage = 0; }
    else if (l) { this.act = 'rescue'; this.at = l.t < LADDER_DOWN ? l.t : Math.max(LADDER_DOWN, this.at + dt); this.stage = l.stage; this.leave = -1; }
    else if (this.act === 'open') { if ((this.at += dt) > opening(m.openN).gone) this.act = ''; }
    else if (this.act) { this.leave = Math.max(0, this.leave) + dt; if (this.leave > GONE) this.act = ''; }
    const away = this.act === 'rescue' && !l && Math.abs(restSpot(this.stage).x - eye.x) > FAR; if (away) this.act = '';
    this.root.visible = !!this.act; this.root.position.y = 0; if (!this.act) return;
    const film = this.act === 'open', p: Fly = film ? openPath(this.at, m.openN) : rescuePath(this.stage, this.at, this.leave), b = this.body, o = b.root;
    o.position.set(p.x, p.y, p.z); o.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ');
    const spot = film ? null : restSpot(this.stage), y = l?.y ?? 0, ladder = film ? 0 : this.leave >= 0 ? Math.max(0, 1 - this.leave / 0.9) : Math.min(1, Math.max(0, (this.at - REST.come) / REST.drop));
    b.setSide(film ? -1 : spot!.side > 0 ? -1 : 1); b.update({ t, dt, ladder, drop: REST.height - REST.foot - y, crew: true, calm });
    // Vòng sáng, đèn rọi: chỉ khi thang đang ở đó
    const u = this.mark.material.uniforms; this.mark.visible = ladder > 0.01;
    if (spot && this.mark.visible) { this.mark.position.set(spot.x, y, spot.z); u.uTime.value = t % 3600; u.uShow.value = ladder; u.uNear.value += ((near ? 1 : 0) - u.uNear.value) * (1 - Math.exp(-dt * 6)); (u.uTop.value as THREE.Vector3).set(p.x, p.y - 0.4, p.z); }
    // Gió cánh quạt thổi bụi khi bay thấp
    const low = Math.max(0, 1 - (p.y - y) / 13); this.wash += dt * low * (film ? 20 : 5) * (calm ? 0.5 : 1);
    while (this.wash > 1) { this.wash--; const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 4.5; dust(p.x + Math.sin(a) * r, y + 0.2, p.z + Math.cos(a) * r); }
  }
}
