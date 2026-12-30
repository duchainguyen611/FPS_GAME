/**
 * Dò mảnh rời (lơ lửng) trên mô hình súng: chia bề mặt thành ô 1,2 mm rồi gom các ô chạm nhau; nhóm nào không dính vào
 * nhóm lớn nhất là mảnh rời. In chỗ, cỡ, khoảng hở tới thân và "kín" nếu mảnh nằm lọt hẳn trong thân (không thấy được).
 * Dùng: node scripts/gun-loose-parts.mjs [fp|tp] [mã súng…]   (mặc định: cả hai, 17 khẩu của gunRigs.ts)
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const ALL = ['barrett', 'm200', 'kar98k', 'vsk94', 'scar_l', 'scar_h', 'xm8', 'ktr08', 'ar70', 'kriss', 'kriss_mk5', 'kriss_dual', 'thompson', 'gatling', 'm240b', 'm240_tesla', 'rpk'];
const args = process.argv.slice(2);
const views = ['fp', 'tp'].includes(args[0]) ? [args.shift()] : ['fp', 'tp'];
const guns = args.length ? args : ALL;
const S = 0.0012;
globalThis.self ??= globalThis;

function trisOf(root) {
  const out = [];
  root.updateMatrixWorld(true);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  root.traverse((o) => {
    if (!o.isMesh) return;
    let node = o; while (node.parent && !/^(Body|Magazine|Bolt|Barrels|Pump|Slide|Hammer|Cylinder)/.test(node.name) && node.parent !== root) node = node.parent;
    const p = o.geometry.getAttribute('position'), ix = o.geometry.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld);
      out.push({ a: v[0].clone(), b: v[1].clone(), c: v[2].clone(), node: node.name });
    }
  });
  return out;
}
function groups(tris) {
  const K = (x, y, z) => (x + 2048) * 16777216 + (y + 2048) * 4096 + (z + 2048), cells = new Map(), names = [];
  const p = new THREE.Vector3();
  for (const t of tris) {
    const n = Math.max(1, Math.ceil(Math.max(t.a.distanceTo(t.b), t.a.distanceTo(t.c), t.b.distanceTo(t.c)) / (S * 0.7)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.copy(t.a).multiplyScalar((n - i - j) / n).addScaledVector(t.b, i / n).addScaledVector(t.c, j / n);
      const k = K(Math.round(p.x / S), Math.round(p.y / S), Math.round(p.z / S));
      if (!cells.has(k)) cells.set(k, { x: Math.round(p.x / S), y: Math.round(p.y / S), z: Math.round(p.z / S), g: -1, node: t.node });
    }
  }
  const list = [];
  for (const c of cells.values()) {
    if (c.g >= 0) continue;
    const g = list.length, stack = [c], got = []; c.g = g;
    while (stack.length) {
      const q = stack.pop(); got.push(q);
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
        const o = cells.get(K(q.x + x, q.y + y, q.z + z));
        if (o && o.g < 0) { o.g = g; stack.push(o); }
      }
    }
    list.push(got);
  }
  return list.sort((a, b) => b.length - a.length);
}
const ray = new THREE.Ray(), hitP = new THREE.Vector3();
/** Mảnh nằm lọt trong khối khác: từ tâm bắn 6 hướng đều gặp mặt khác trong 6 cm. */
function enclosed(center, tris, own) {
  let n = 0;
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    ray.set(center, new THREE.Vector3(...d));
    if (tris.some((t) => { const h = ray.intersectTriangle(t.a, t.b, t.c, false, hitP); return h && h.distanceTo(center) < 0.06 && !own.has(`${Math.round(h.x / S)},${Math.round(h.y / S)},${Math.round(h.z / S)}`); })) n++;
  }
  return n;
}
/** Khe hở (mm) giữa mặt trên băng đạn và bụng súng: đo theo cột thẳng đứng, lấy trung vị; null = không có thân phía trên (hộp treo cạnh). */
function magGap(tris) {
  const col = (sel) => { const m = new Map(), p = new THREE.Vector3(); for (const t of tris) { if (!sel(t.node)) continue; const n = Math.max(1, Math.ceil(Math.max(t.a.distanceTo(t.b), t.a.distanceTo(t.c), t.b.distanceTo(t.c)) / (S * 0.7))); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { p.copy(t.a).multiplyScalar((n - i - j) / n).addScaledVector(t.b, i / n).addScaledVector(t.c, j / n); const k = Math.round(p.x / S) * 4096 + Math.round(p.z / S), l = m.get(k); if (l) l.push(p.y); else m.set(k, [p.y]); } } return m; };
  const mag = col((n) => /^Magazine/.test(n)), body = col((n) => !/^Magazine/.test(n)), gaps = []; let top = -1e9;
  for (const l of mag.values()) for (const y of l) top = Math.max(top, y);
  for (const [k, l] of mag) { const y = Math.max(...l), lo = Math.min(...l), b = body.get(k); if (y < top - 0.006 || !b) continue; const up = b.filter((v) => v > lo); if (up.length) gaps.push(Math.max(0, Math.min(...up) - y)); }
  return gaps.length > 30 ? gaps.sort((a, b) => a - b)[gaps.length >> 1] * 1000 : null;
}
let bad = 0;
for (const view of views) for (const id of guns) {
  const file = view === 'tp' ? `public/assets/weapons/${id}.glb` : `public/assets/fp/guns/${id}.glb`;
  const buf = readFileSync(file);
  const g = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  const root = g.scene.getObjectByName('Weapon_' + id) ?? g.scene, tris = trisOf(root), list = groups(tris), main = list[0];
  const out = [];
  for (const c of list.slice(1)) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    let gap = 1e9;
    for (const q of c) { [q.x, q.y, q.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); }
    const step = Math.max(1, Math.floor(c.length / 400));
    for (let i = 0; i < c.length; i += step) for (const m of main) { const d = (c[i].x - m.x) ** 2 + (c[i].y - m.y) ** 2 + (c[i].z - m.z) ** 2; if (d < gap) gap = d; }
    const mid = new THREE.Vector3(...lo.map((v, i) => (v + hi[i]) / 2 * S));
    const own = new Set(c.map((q) => `${q.x},${q.y},${q.z}`));
    const in6 = enclosed(mid, tris, own);
    out.push({ node: c[0].node, mm: hi.map((v, i) => +((v - lo[i]) * S * 1000).toFixed(0)), at: mid.toArray().map((v) => +v.toFixed(3)), gap: +(Math.sqrt(gap) * S * 1000).toFixed(1), in6 });
  }
  const loose = out.filter((o) => o.in6 < 6), mg = magGap(tris);
  bad += loose.length;
  if (mg !== null && mg > 1.5) { bad++; console.log(`${view} ${id}: BĂNG ĐẠN HỞ ${mg.toFixed(1)} mm so với bụng súng`); }
  console.log(`${view} ${id}: ${loose.length ? 'RỜI ' + loose.length : 'liền khối'}${out.length - loose.length ? ` (+${out.length - loose.length} mảnh kín trong thân)` : ''}`);
  for (const o of loose) console.log(`   ${o.node} cỡ ${o.mm.join('×')} mm tại ${o.at.join(', ')} hở ${o.gap} mm, che ${o.in6}/6`);
}
console.log(bad ? `TỔNG: ${bad} mảnh rời` : 'TỔNG: không có mảnh rời');
