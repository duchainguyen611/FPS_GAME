// Phần chạy trong trang của bomb-corpse-check.mjs: dựng nhân vật thật (GlbCharacterModel) trên sàn, cầu thang, cạnh tường
// không cần vào trận. Đo bằng chính đỉnh lưới đã theo xương (không đo bằng hộp ước lượng).
import * as THREE from 'three';
import { loadAssets, weaponModel } from '/src/game/assets.ts';
import { Character, newWeapon } from '/src/game/character.ts';
import { GlbCharacterModel } from '/src/game/glbCharacter.ts';
import { bombObject } from '/src/game/bombModel.ts';
import { poseDefusedBomb } from '/src/game/tpBomb.ts';
import { bodyWorld } from '/src/game/bodyGround.ts';
import { kneelSpot } from '/src/game/fpBombHands.ts';
import { kneelStep } from '/src/game/kneel.ts';
import { ROSTER } from '/src/game/roster.ts';

const S = { boxes: [], models: [], time: 10 };
window.__bc = S;
export async function init(w = 960, h = 720) {
  await loadAssets(undefined, 'sa_pa');
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(w, h); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.style.margin = '0'; document.body.append(r.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xb9c4cc);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.7));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.set(4, 9, 5); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 25 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.01;
  scene.add(sun, sun.target);
  Object.assign(S, { r, scene, sun, cam: new THREE.PerspectiveCamera(42, w / h, 0.05, 60), stage: new THREE.Group() });
  scene.add(S.stage);
  return ROSTER.length;
}
const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
const grid = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#9a958a'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#6f6a60'; g.lineWidth = 2; g.strokeRect(0, 0, 128, 128); return c; })();
/** Dọn cảnh. boxes: hộp va chạm {minX…, ramp?, shape:'stairs'|'none', color}. Bậc thang thật vẽ riêng (steps). */
export function stage(boxes = [], steps = []) {
  for (const m of S.models) { S.scene.remove(m.m.root); m.m.dispose(); }
  S.models = []; S.stage.clear(); S.boxes = boxes; S.steps = steps; bodyWorld.boxes = boxes; bodyWorld.surfaces = steps.length ? { under(o, max, n) { let t = null; for (const b of [...steps, ...boxes.filter((b) => !b.ramp)]) if (o.x > b.minX && o.x < b.maxX && o.z > b.minZ && o.z < b.maxZ && o.y >= b.maxY && o.y - b.maxY <= max && (t === null || o.y - b.maxY < t)) { t = o.y - b.maxY; n.set(0, 1, 0); } return t; } } : null;
  const tx = new THREE.CanvasTexture(grid); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(40, 40); tx.colorSpace = THREE.SRGBColorSpace;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tx, roughness: 1 })); fl.receiveShadow = true; S.stage.add(fl);
  for (const b of boxes) if (b.ramp && !steps.length) {   // mặt dốc phẳng
    const g = new THREE.PlaneGeometry(1, 1, 1, 1), P = [[b.minX, b.minZ], [b.maxX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.maxZ]].map(([x, z]) => [x, z === (b.ramp.up < 0 ? b.minZ : b.maxZ) ? b.maxY : b.minY, z]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat(b.color ?? 0xa9a294)); m.receiveShadow = true; S.stage.add(m);
  }
  for (const b of [...boxes.filter((b) => !b.ramp && !b.hidden), ...steps]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ), mat(b.color ?? 0xa9a294));
    m.position.set((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2); m.castShadow = m.receiveShadow = true; S.stage.add(m);
  }
  S.bomb = null; GlbCharacterModel.bombWorld = null;
  S.onStage?.();
}
export function add(side, variant, x, y, z, yaw, gun = side === 'attack' ? 'ak47' : 'm4a4') {
  const c = new Character('T' + S.models.length, side === 'attack' ? 'orange' : 'blue', false, 500 + S.models.length);
  c.prepareRound(side, false); c.slots.primary = newWeapon(gun); c.current = 'primary';
  c.pos.set(x, y, z); c.prevPos.copy(c.pos); c.yaw = yaw; c.onGround = true;
  const m = new GlbCharacterModel(variant); S.scene.add(m.root); S.models.push({ c, m });
  return S.models.length - 1;
}
export function step(sec, dt = 1 / 60) {
  for (let t = 0; t < sec - 1e-9; t += dt) { S.time += dt; for (const { c, m } of S.models) m.update(c, 1, dt, S.time); }
}
/** Vùng trúng đạn quỳ theo như game.ts (startAction, stepKneel). */
const kneelDown = (c, kind) => { c.kneelAt = kneelSpot(bodyWorld, c.pos, c.yaw, kind === 'defuse' ? S.bomb?.position ?? null : null); };
/** Ghim hành động của nhân vật i ở tiến độ p rồi chạy đủ lâu cho dáng đứng yên. */
export function pinAction(i, kind, p, kit = false, settle = 0.5) {
  const { c } = S.models[i], d = kind === 'plant' ? 3 : kit ? 5 : 10;
  c.kit = kit; if (kind === 'plant') { c.slots.bomb ??= newWeapon('bom'); c.current = 'bomb'; } else c.current = 'primary';
  for (let t = 0; t < settle; t += 1 / 60) { S.time += 1 / 60; c.action = { kind, start: S.time - d * p, end: S.time + d * (1 - p) }; if (S.bomb && kind === 'defuse') poseDefusedBomb(S.bomb, c, S.time); draw(); for (const o of S.models) o.m.update(o.c, 1, 1 / 60, S.time); }
  kneelDown(c, kind); c.kneel = 1;
}
/** Chạy đúng nhịp thật từ p0 tới p1 (để soi chuyển động liên tục). */
export function runAction(i, kind, p0, p1, kit = false) {
  const { c } = S.models[i], d = kind === 'plant' ? 3 : kit ? 5 : 10, t0 = S.time - d * p0;
  c.kit = kit; c.action = { kind, start: t0, end: t0 + d }; kneelDown(c, kind); c.kneel = 0;
  while ((S.time - t0) / d < p1) { S.time += 1 / 60; c.kneel = kneelStep(c.kneel, c.action, false, S.time, 1 / 60); for (const o of S.models) o.m.update(o.c, 1, 1 / 60, S.time); if (S.bomb && kind === 'defuse') poseDefusedBomb(S.bomb, c, S.time); }
}
export function endAction(i) { S.models[i].c.action = null; }
export function placeBomb(x, y, z, yaw) { S.bomb = bombObject(true); S.bomb.position.set(x, y, z); S.bomb.rotation.y = yaw; S.stage.add(S.bomb); GlbCharacterModel.bombWorld = S.bomb; }
export function kill(i) { const { c } = S.models[i]; c.alive = false; c.health = 0; c.deathTime = S.time; c.action = null; c.vel.set(0, 0, 0); }
export function look(px, py, pz, tx, ty, tz, fov = 42) { S.cam.fov = fov; S.cam.updateProjectionMatrix(); S.cam.position.set(px, py, pz); S.cam.lookAt(tx, ty, tz); S.sun.target.position.set(tx, 0, tz); S.sun.position.set(tx + 4, 9, tz + 5); }
export function draw() { S.r.render(S.scene, S.cam); }
export function shot() { draw(); return S.r.domElement.toDataURL('image/jpeg', 0.9); }

const _v = new THREE.Vector3();
const boneOf = (o, k) => { const J = o.geometry.getAttribute('skinIndex'), W = o.geometry.getAttribute('skinWeight'); let bj = 0, bw = 0; for (let q = 0; q < 4; q++) if (W.getComponent(k, q) > bw) { bw = W.getComponent(k, q); bj = J.getComponent(k, q); } return o.skeleton.bones[bj].name; };
/** Khối tay cũ đã dồn về một điểm (bàn tay 5 ngón thay thế): không vẽ ra gì. */
const hidden = (o, k) => /^Hand_/.test(boneOf(o, k));
/** Đỉnh (thế giới) của một nhân vật theo từng lưới hiện ra (bỏ vỏ viền, bàn tay rời ở mức xa). */
export function verts(i) {
  const { m } = S.models[i], out = []; S.who = [];
  m.root.updateMatrixWorld(true);
  m.root.traverse((o) => {
    if (!o.isMesh || !o.visible || o.material?.side === THREE.BackSide || (o.parent?.isLOD && o !== o.parent.levels[0].object)) return;
    for (let p = o; p && p !== m.root.parent; p = p.parent) if (!p.visible) return;
    if (o.isSkinnedMesh) o.skeleton.update();
    const P = o.geometry.getAttribute('position');
    for (let k = 0; k < P.count; k++) { if (o.isSkinnedMesh && hidden(o, k)) continue; o.getVertexPosition(k, _v).applyMatrix4(o.matrixWorld); out.push(_v.x, _v.y, _v.z); S.who.push(o.isSkinnedMesh ? boneOf(o, k) : o.name || o.parent?.name || 'vật'); }
  });
  return out;
}
/** Độ cao mặt thật (sàn 0, hộp, bậc) ngay dưới điểm; chỉ mặt thấp hơn y + tol. */
const solids = () => [...S.boxes.filter((b) => !b.ramp && !b.hidden), ...S.steps];
export function measure(i) {
  const v = verts(i), bx = solids();
  let floor = 0, wall = 0, minGap = Infinity, at = '';
  const deeper = (d, k) => { if (d > floor) { floor = d; at = S.who[k / 3]; } };
  const sup = [];
  for (let k = 0; k < v.length; k += 3) {
    const x = v[k], y = v[k + 1], z = v[k + 2];
    deeper(-y, k);
    let top = 0;
    for (const b of bx) if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) {
      if (y < b.maxY && y > b.minY) { const d = Math.min(b.maxY - y, x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z); if (b.wall) wall = Math.max(wall, d); else deeper(d, k); }
      if (!b.wall && b.maxY <= y + 0.02) top = Math.max(top, b.maxY);
    }
    minGap = Math.min(minGap, y - top);
    sup.push(y - top);
  }
  return { sink: +(floor * 100).toFixed(1), at, wall: +(wall * 100).toFixed(1), gap: +(minGap * 100).toFixed(1) };
}
/** Độ xuyên giữa hai xác: đỉnh của a nằm trong hộp xương của b (hộp đo từ đỉnh thật), lấy sâu nhất (cm). */
export function boneBoxes(i) {
  const { m } = S.models[i], boxes = new Map();
  m.root.updateMatrixWorld(true);
  m.root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.visible || o.material?.side === THREE.BackSide) return;
    const P = o.geometry.getAttribute('position'), J = o.geometry.getAttribute('skinIndex'), W = o.geometry.getAttribute('skinWeight'), t = new THREE.Matrix4();
    for (let k = 0; k < P.count; k++) {
      let bj = 0, bw = 0; for (let q = 0; q < 4; q++) if (W.getComponent(k, q) > bw) { bw = W.getComponent(k, q); bj = J.getComponent(k, q); }
      if (bw < 0.6) continue;
      const b = o.skeleton.bones[bj];
      let e = boxes.get(b); if (!e) boxes.set(b, e = new THREE.Box3());
      e.expandByPoint(_v.fromBufferAttribute(P, k).applyMatrix4(t.multiplyMatrices(o.skeleton.boneInverses[bj], o.bindMatrix)));
    }
  });
  return boxes;
}
export function overlap(a, b) {
  const v = verts(a), bb = [...boneBoxes(b)].map(([bone, box]) => ({ inv: new THREE.Matrix4().copy(bone.matrixWorld).invert(), box, name: bone.name }));
  let deep = 0, at = '';
  for (let k = 0; k < v.length; k += 3) for (const { inv, box, name } of bb) {
    _v.set(v[k], v[k + 1], v[k + 2]).applyMatrix4(inv);
    if (!box.containsPoint(_v)) continue;
    const d = Math.min(_v.x - box.min.x, box.max.x - _v.x, _v.y - box.min.y, box.max.y - _v.y, _v.z - box.min.z, box.max.z - _v.z);
    if (d > deep) { deep = d; at = name; }
  }
  return { cm: +(deep * 100).toFixed(1), at };
}
/**
 * Bắn vào hình có trúng hộp trúng đạn không: từ 8 hướng ngang, ngắm mọi đỉnh lưới đang nhìn thấy được, đếm phần tia trúng ít nhất
 * một hộp của nhân vật (chỉ đo độ lệch giữa hình và hộp). `far`: đỉnh xa hộp nhất (cm, theo phương ngang).
 */
export function hitCover(i) {
  const { c } = S.models[i], v = verts(i), hb = c.hitboxes().map((h) => h.box); let n = 0, ok = 0, top = 0, out = 0;
  for (let k = 0; k < v.length; k += 3) top = Math.max(top, v[k + 1] - c.pos.y);
  for (let a = 0; a < 8; a++) {
    const dx = Math.sin(a * Math.PI / 4), dz = Math.cos(a * Math.PI / 4);
    for (let k = 0; k < v.length; k += 21) {
      const x = v[k], y = v[k + 1], z = v[k + 2]; n++;
      const hit = hb.some((b) => { if (y < b.minY || y > b.maxY) return false; let lo = -9, hi = 9; for (const [o, d, m, M] of [[x, dx, b.minX, b.maxX], [z, dz, b.minZ, b.maxZ]]) { if (Math.abs(d) < 1e-9) { if (o < m || o > M) return false; continue; } const p = (m - o) / d, q = (M - o) / d; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); } return hi >= lo; });
      if (hit) ok++;
    }
  }
  for (let k = 0; k < v.length; k += 3) out = Math.max(out, Math.hypot(v[k] - c.pos.x, v[k + 2] - c.pos.z));
  return { pct: Math.round(100 * ok / n), top: +top.toFixed(2), out: +out.toFixed(2) };
}
export const fallCost = () => GlbCharacterModel.fallCost;
export { S, THREE, weaponModel, newWeapon, hidden };
