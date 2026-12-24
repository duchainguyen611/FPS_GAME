// Trang soi tay góc nhìn thứ nhất (công cụ dev, không vào bản build).
// /tools/hand-lab/?o=police&f=ak47_v3&clip=Idle&t=0  → 4 khung: mắt người chơi, bên phải, từ dưới, bên trái.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { fitFingerHands } from '../../src/game/fpHand';
import { FpHands, GRIP_BENT, WRAP_THUMB } from '../../src/game/fpHandRig';
import { FP_GRIPS } from '../../src/game/fpGrips';

const q = new URLSearchParams(location.search);
const outfit = q.get('o') ?? 'police', file = q.get('f') ?? 'ak47_v3', clipName = q.get('clip') ?? 'Idle', t = +(q.get('t') ?? 0);
const W = 1600, H = 900;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setScissorTest(true);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x6a7080);
scene.add(new THREE.HemisphereLight(0xffffff, 0x445, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(0.5, 1, 0.6); scene.add(sun);
const gltf = await new GLTFLoader().loadAsync(`/public/assets/fp/${outfit}/${file}.glb`);
const root = gltf.scene;
root.traverse((o) => { o.frustumCulled = false; const m = o as THREE.Mesh; if (m.isMesh) { const mt = m.material as THREE.MeshStandardMaterial; mt.side = THREE.DoubleSide; } });
fitFingerHands(root);
if (q.get('ghost') === '1') root.getObjectByName('Weapon_' + file.replace(/_v\d+$/, ''))?.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = (m.material as THREE.Material).clone(); Object.assign(m.material, { transparent: true, opacity: 0.35, depthWrite: false }); } });
if (q.get('noarm') === '1') root.traverse((o) => { const m = o as THREE.Mesh; if (m.isSkinnedMesh) m.visible = false; });
scene.add(root);
const mixer = new THREE.AnimationMixer(root);
const clip = gltf.animations.find((c) => c.name === clipName)!;
// Clip khác Idle: dựng FpHands ở khung đầu Idle (mốc cầm như trong game), rồi mới chuyển sang clip cần soi (xem dưới)
const idleClip = gltf.animations.find((c) => c.name === 'Idle');
const late = clipName !== 'Idle' && !!idleClip;
mixer.clipAction(late ? idleClip! : clip).play();
mixer.update(late ? 0 : t);
root.updateMatrixWorld(true);
root.updateMatrixWorld(true);
(globalThis as any).__handDbg = [];
if (q.get('fdbg') === '1') (globalThis as any).__fingerDbg = [];
// L=ax,ay,az,pitch,yaw[,roll] và LT=tx,ty,tz: thử chỗ cầm tay trái mà không sửa fpGrips.ts
{
  const sp = FP_GRIPS[file.replace(/_v\d+$/, '')], L = q.get('L'), LT = q.get('LT');
  if (sp && L) { const v = L.split(',').map(Number); sp.left = { thumb: [0, 0, 0], ...sp.left, at: [v[0], v[1], v[2]], pitch: v[3], yaw: v[4], roll: v[5] ?? 0, ...(q.get('LM') === 'pistol' ? { mode: 'pistol' as const } : q.get('LM') === 'mag' ? { mode: 'mag' as const } : {}) }; }
  if (sp?.left && LT) { const v = LT.split(',').map(Number); sp.left = { ...sp.left, thumb: [v[0], v[1], v[2]] }; }
  // LF=drop,back: thử hướng cẳng tay trái riêng (mode 'mag', cổ tay gập như tay thật đỡ ốp)
  if (sp?.left && q.get('LF')) { const v = q.get('LF')!.split(',').map(Number); sp.left = { ...sp.left, fore: [v[0], v[1]] }; }
  // Tay cầm đứng phía trước (foregrip, AUG): LF như trên, LD=rad độ chéo bàn tay trên tay cầm, LI=m khớp ngón trỏ theo trục
  if (sp?.foregrip && q.get('LF')) { const v = q.get('LF')!.split(',').map(Number); sp.foregrip = { ...sp.foregrip, fore: [v[0], v[1]] }; }
  if (sp?.foregrip && q.get('LD')) sp.foregrip = { ...sp.foregrip, down: +q.get('LD')! };
  if (sp?.foregrip && q.get('LI')) sp.foregrip = { ...sp.foregrip, index: +q.get('LI')! };
  // RI=index: thử khớp ngón trỏ tay phải thấp / cao hơn theo trục tay cầm
  if (sp?.right && q.get('RI')) sp.right = { ...sp.right, index: +q.get('RI')! };
  // RD=rad: thử độ chéo bàn tay phải trên báng của súng dài (GRIP_BENT.down)
  if (q.get('RD')) GRIP_BENT.down = +q.get('RD')!;
  if (q.get('RV')) GRIP_BENT.dev = +q.get('RV')!;
  // RR=x,y,z: thử vai thật tay phải của khẩu (GripSpec.realR, hệ Root) mà cánh tay trên chĩa về khi tay gập (súng dài)
  if (sp && q.get('RR')) { const v = q.get('RR')!.split(',').map(Number); sp.realR = [v[0], v[1], v[2]]; }
  // RTH=along,out,fwd,c0: thử ngón cái tay phải nắm vòng báng (súng dài)
  if (q.get('RTH')) { const v = q.get('RTH')!.split(',').map(Number); Object.assign(WRAP_THUMB, { along: v[0], out: v[1], fwd: v[2], c0: v[3] ?? 0 }); }
}
const t0 = performance.now();
const rig = q.get('rig') === '0' ? null : new FpHands(root, file.replace(/_v\d+$/, ''));
const solveMs = performance.now() - t0;
if (late) { mixer.stopAllAction(); mixer.clipAction(clip).play(); mixer.update(t); root.updateMatrixWorld(true); }
// rt=<giây>[&rd=<tổng>]: thử style nạp đạn thủ tục (fpReloadApi) ở thời điểm rt của lượt nạp dài rd (mặc định 2,5 s)
const rt = q.get('rt');
rig?.update({ fire: q.get('fire') === '1' ? 1 : 0, dt: 10, reload: rt !== null ? { t: +rt, dur: +(q.get('rd') ?? 2.5) } : undefined });
if (q.get('dbg') === '1') {
  const COL: Record<string, number> = { palm: 0xd03030, wrist: 0x902020, thenar: 0xff8080, thumb: 0x3050ff, f1: 0x30c040, f2: 0xe0d020, f3: 0x20d0d0, f4: 0xd040d0 };
  root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.name.startsWith('fp_arms_')) return; const k = Object.keys(COL).find((k) => m.name.slice(8).startsWith(k)); if (k) m.material = new THREE.MeshStandardMaterial({ color: COL[k] }); });
}
root.updateMatrixWorld(true);
// Tâm nhìn: giữa hai bàn tay
const hr = root.getObjectByName('Hand_R')!.getWorldPosition(new THREE.Vector3());
const hl = root.getObjectByName('Hand_L')!.getWorldPosition(new THREE.Vector3());
const c = hr.clone().add(hl).multiplyScalar(0.5);
const views: [string, THREE.PerspectiveCamera][] = [];
const eye = new THREE.PerspectiveCamera(62, (W / 2) / (H / 2), 0.01, 10); views.push(['mắt người chơi', eye]);
const mk = (name: string, at: THREE.Vector3, look: THREE.Vector3) => { const cam = new THREE.PerspectiveCamera(40, (W / 2) / (H / 2), 0.01, 10); cam.position.copy(at); cam.lookAt(look); views.push([name, cam]); };
const zoom = +(q.get('z') ?? 1);
// focus=T: nhìn sát cò (ngón trỏ tay phải)
const trigP = () => { const sp = FP_GRIPS[file.replace(/_v\d+$/, '')]; const g = root.getObjectByName('Weapon_' + file.replace(/_v\d+$/, ''))!; return new THREE.Vector3(...(sp?.right?.trigger ?? [0, 0, 0])).applyMatrix4(g.matrixWorld); };
const focus = q.get('focus') === 'L' ? hl : q.get('focus') === 'R' ? hr : q.get('focus') === 'T' ? trigP() : c;
const D = 0.5 / zoom;
const DIRS: Record<string, [number, number, number]> = { right: [1, 0.1, 0], left: [-1, 0.15, 0.05], below: [0.25, -1, 0.1], above: [0.2, 1, 0.2], back: [0.2, 0.25, 1], front: [0.2, 0.2, -1] };
const gunNode = root.getObjectByName('Weapon_' + file.replace(/_v\d+$/, ''))!;
const gq = gunNode.getWorldQuaternion(new THREE.Quaternion());
// Hướng trong hệ súng: +X trái người chơi, +Y lên, +Z nòng
// 'photo': chếch trước-phải ngang tầm súng, như ảnh tham khảo người cầm AK người dùng gửi
const GD: Record<string, [number, number, number]> = { right: [-1, 0.08, 0], left: [1, 0.1, 0], below: [-0.2, -1, 0.05], above: [-0.15, 1, -0.1], back: [-0.2, 0.2, -1], front: [-0.15, 0.15, 1], photo: [-0.8, 0.06, 0.6] };
for (const v of (q.get('v') ?? 'right,below,left').split(',')) {
  // 'cam': cùng hướng nhìn với mắt người chơi (gốc toạ độ), chỉ lại gần
  const d = v === 'cam' ? new THREE.Vector3(0.05, 0.012, 0.02).sub(focus).normalize() : new THREE.Vector3(...GD[v]).normalize().applyQuaternion(gq);
  const cam = new THREE.PerspectiveCamera(40, (W / 2) / (H / 2), 0.01, 10);
  cam.position.copy(focus).addScaledVector(d, D);
  cam.up.set(0, 1, 0).applyQuaternion(gq);
  if (v === 'below' || v === 'above') cam.up.set(0, 0, 1).applyQuaternion(gq);
  cam.lookAt(focus);
  views.push([v, cam]);
}
// full=1: chỉ khung mắt người chơi, cỡ màn hình (vị trí tay súng 'normal' trong cài đặt: x 0.05, y 0.012, z 0.02)
if (q.get('full') === '1') {
  root.position.set(0.05, 0.012, 0.02);
  root.updateMatrixWorld(true);
  eye.aspect = W / H; eye.updateProjectionMatrix();
  views.length = 0; views.push(['mắt người chơi', eye]);
}
views.forEach(([, cam], i) => {
  const full = views.length === 1;
  const x = full ? 0 : (i % 2) * (W / 2), y = full ? 0 : (1 - Math.floor(i / 2)) * (H / 2), w = full ? W : W / 2, hh = full ? H : H / 2;
  renderer.setViewport(x, y, w, hh); renderer.setScissor(x, y, w, hh);
  renderer.render(scene, cam);
});
// Độ thẳng tay: góc gập khuỷu (cánh tay trên ↔ cẳng tay) và cổ tay (cẳng tay ↔ trục bàn tay cổ tay → khớp ngón), độ
const bend: string[] = [];
for (const s of ['L', 'R']) {
  const p = (n: string) => root.getObjectByName(n + '_' + s)!.getWorldPosition(new THREE.Vector3());
  const up = p('LowerArm').sub(p('UpperArm')), fo = p('Hand').sub(p('LowerArm'));
  const ax = new THREE.Vector3(0, -1, 0).applyQuaternion(root.getObjectByName('Hand_' + s)!.getWorldQuaternion(new THREE.Quaternion()));
  const deg = (a: THREE.Vector3, b: THREE.Vector3) => THREE.MathUtils.radToDeg(a.angleTo(b)).toFixed(0);
  bend.push(`${s}: khuỷu ${deg(up, fo)}° cổ tay ${deg(fo, ax)}°`);
}
console.log('DBG BEND', file, clipName, t, bend.join(' '));
document.getElementById('lb')!.textContent = `${outfit}/${file} ${clipName}@${t} giải ${solveMs.toFixed(0)} ms · ${bend.join(' · ')} · ${views.map((v) => v[0]).join(' | ')}`;
console.log('DBG', JSON.stringify((globalThis as any).__handDbg));
if ((globalThis as any).__fingerDbg) console.log('DBG FINGER', JSON.stringify((globalThis as any).__fingerDbg));
(window as unknown as { __ready: boolean }).__ready = true;
