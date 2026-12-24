// Đo chỗ cầm của súng góc nhìn thứ nhất từ chính lưới 3D (công cụ dev, không vào bản build).
// /tools/hand-lab/fit.html?f=ak47_v3 → window.__fit = { tay cầm, cò, ốp tay / tay nắm trước, cổ tay FK lúc Idle } (hệ node Weapon_<tên>).
// Dùng bởi scripts/fp-grip-fit.mjs để sinh số cho src/game/fpGrips.ts.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Hộp biên dạng cò [z0, z1, y0, y1] (tools/weapon-rebuild/fix_trigger.mjs). */
const TRIG: Record<string, number[]> = {
  ak47: [0.02556, 0.03872, -0.02228, 0.00665], aug: [0.05561, 0.06872, -0.03528, -0.0065], awp: [0.0112, 0.02579, -0.02107, 0.02913],
  bizon: [0.02454, 0.03778, -0.0202, 0.01648], cz75: [0.01955, 0.03277, -0.0212, 0.01348], deagle: [0.01954, 0.03278, -0.0202, 0.01648],
  dual_berettas: [0.01955, 0.03277, -0.0212, 0.01348], famas: [0.02056, 0.03372, -0.02528, 0.00365], five_seven: [0.01955, 0.03277, -0.0212, 0.01348],
  g3sg1: [0.01954, 0.03278, -0.0202, 0.01648], galil: [0.02556, 0.03875, -0.02228, 0.00865], glock18: [0.01955, 0.03277, -0.0212, 0.01348],
  m249: [0.01959, 0.03276, -0.0222, 0.01148], m4a1s: [0.02156, 0.03472, -0.02628, 0.00265], m4a4: [0.02156, 0.03472, -0.02628, 0.00265],
  mac10: [0.01957, 0.03277, -0.0222, 0.01248], mag7: [0.03159, 0.04476, -0.0222, 0.01148], mp5sd: [0.00463, 0.01372, -0.02224, -0.00172],
  mp7: [0.01954, 0.03278, -0.0202, 0.01648], mp9: [0.01954, 0.03278, -0.0202, 0.01648], negev: [0.01959, 0.03276, -0.0222, 0.01148],
  nova: [0.01959, 0.03276, -0.0222, 0.01148], p2000: [0.01955, 0.03277, -0.0212, 0.01348], p250: [0.01955, 0.03277, -0.0212, 0.01348],
  p90: [0.00049, 0.00967, -0.03537, -0.01871], r8: [0.0184, 0.0328, -0.02105, 0.0252], sawedoff: [0.01959, 0.03276, -0.0222, 0.01148],
  scar20: [0.01954, 0.03278, -0.0202, 0.01648], sg553: [0.02055, 0.03376, -0.02128, 0.01148], ssg08: [0.0112, 0.02579, -0.02107, 0.02913],
  tec9: [0.0184, 0.0328, -0.02105, 0.0252], ump45: [0.01954, 0.03278, -0.0202, 0.01648], usp_s: [0.01955, 0.03277, -0.0212, 0.01348],
  xm1014: [0.01959, 0.03276, -0.0222, 0.01148],
};

const q = new URLSearchParams(location.search);
const file = q.get('f') ?? 'ak47_v3', outfit = q.get('o') ?? 'police';
const gunName = file.replace(/_v\d+$/, '');
const gltf = await new GLTFLoader().loadAsync(`/public/assets/fp/${outfit}/${file}.glb`);
const root = gltf.scene;
const mixer = new THREE.AnimationMixer(root);
const idle = gltf.animations.find((c) => c.name === 'Idle');
if (idle) { mixer.clipAction(idle).play(); mixer.update(0); }
root.updateMatrixWorld(true);

type Tri = { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; comp: number };
let compBase = 0;
/**
 * Tam giác (hệ của node `frame`) của các mesh tĩnh trong `node`, bỏ các nhánh có tên trong `skip`. Mỗi tam giác mang số
 * mảnh liền (gộp đỉnh trùng vị trí): mỗi khối lăng trụ của *_parts.py là một vỏ kín riêng.
 */
function tris(node: THREE.Object3D, frame: THREE.Object3D, skip: string[] = []): Tri[] {
  const inv = frame.matrixWorld.clone().invert(), m = new THREE.Matrix4(), out: Tri[] = [];
  const walk = (o: THREE.Object3D) => {
    if (o !== node && skip.includes(o.name)) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !(mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      m.multiplyMatrices(inv, mesh.matrixWorld);
      const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.index;
      const n = idx ? idx.count : pos.count;
      const key = new Map<string, number>(), weld: number[] = [];
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < pos.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i);
        const k = `${Math.round(v.x * 1e5)},${Math.round(v.y * 1e5)},${Math.round(v.z * 1e5)}`;
        if (!key.has(k)) key.set(k, key.size);
        weld[i] = key.get(k)!;
        pts.push(v.applyMatrix4(m));
      }
      const par = Array.from({ length: key.size }, (_, i) => i);
      const find = (x: number) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
      const tri: number[][] = [];
      for (let i = 0; i < n; i += 3) {
        const t = [0, 1, 2].map((k) => (idx ? idx.getX(i + k) : i + k));
        tri.push(t);
        const r = find(weld[t[0]]);
        par[find(weld[t[1]])] = r; par[find(weld[t[2]])] = r;
      }
      for (const t of tri) {
        const [a, b, c] = t.map((i) => pts[i]);
        if (new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).lengthSq() < 1e-16) continue;
        out.push({ a, b, c, comp: compBase + find(weld[t[0]]) });
      }
      compBase += key.size;
    }
    o.children.forEach(walk);
  };
  walk(node);
  return out;
}

/**
 * Khoảng [t0, t1] trên đường o + t·d nằm TRONG vật: chẵn lẻ số lần cắt trong từng vỏ kín (không phụ thuộc chiều tam giác),
 * rồi hợp các vỏ chồng nhau.
 */
function inside(T: Tri[], o: THREE.Vector3, d: THREE.Vector3, tMin = -1, tMax = 1): [number, number][] {
  const byComp = new Map<number, number[]>();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3(), qq = new THREE.Vector3();
  for (const t of T) {
    e1.subVectors(t.b, t.a); e2.subVectors(t.c, t.a);
    p.crossVectors(d, e2);
    const det = e1.dot(p);
    if (Math.abs(det) < 1e-14) continue;
    s.subVectors(o, t.a);
    const u = s.dot(p) / det;
    if (u < 0 || u > 1) continue;
    qq.crossVectors(s, e1);
    const v = d.dot(qq) / det;
    if (v < 0 || u + v > 1) continue;
    const tt = e2.dot(qq) / det;
    const l = byComp.get(t.comp);
    if (l) l.push(tt); else byComp.set(t.comp, [tt]);
  }
  const iv: [number, number][] = [];
  for (const l of byComp.values()) {
    l.sort((x, y) => x - y);
    const u = l.filter((x, i) => i === 0 || x - l[i - 1] > 1e-7);   // cắt đúng cạnh chung → hai tam giác cùng t
    for (let i = 0; i + 1 < u.length; i += 2) {
      const a = Math.max(u[i], tMin), b = Math.min(u[i + 1], tMax);
      if (b > a) iv.push([a, b]);
    }
  }
  iv.sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const x of iv) {
    const last = out[out.length - 1];
    if (last && x[0] <= last[1] + 1e-5) last[1] = Math.max(last[1], x[1]); else out.push([x[0], x[1]]);
  }
  return out.filter(([a, b]) => b - a > 0.0015);
}
const r4 = (x: number) => Math.round(x * 10000) / 10000;
const v3 = (v: THREE.Vector3) => [r4(v.x), r4(v.y), r4(v.z)];

/** Đo một khẩu: gun = node Weapon_*, skip = nhánh bỏ qua (súng trái của dual_berettas). */
function measure(gun: THREE.Object3D, key: string, skip: string[]) {
  const inv = gun.matrixWorld.clone().invert();
  const fk = (n: string) => { const b = root.getObjectByName(n); return b ? v3(b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv)) : null; };
  const fkAxes = (n: string) => {
    const b = root.getObjectByName(n);
    if (!b) return null;
    const qg = gun.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(b.getWorldQuaternion(new THREE.Quaternion()));
    return { x: v3(new THREE.Vector3(1, 0, 0).applyQuaternion(qg)), y: v3(new THREE.Vector3(0, 1, 0).applyQuaternion(qg)), z: v3(new THREE.Vector3(0, 0, 1).applyQuaternion(qg)) };
  };
  const all = tris(gun, gun, skip);
  const noMag = tris(gun, gun, [...skip, 'Magazine']);
  const T = TRIG[key] ?? TRIG[key.replace(/_L$/, '')];
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const eps = 0.000137;
  // Cò: mặt trước (z lớn nhất) của lưỡi cò ở 36 % chiều cao tính từ mũi
  let trig: number[] | null = null;
  if (T) {
    const yt = T[2] + 0.36 * (T[3] - T[2]);
    const iv = inside(all, new THREE.Vector3(eps, yt, -0.2), Z, 0.2 + T[0] - 0.003, 0.2 + T[1] + 0.003).map(([a, b]) => [a - 0.2, b - 0.2]);
    if (iv.length) trig = [0, r4(yt), r4(Math.max(...iv.map((x) => x[1])))];
  }
  // Tay cầm: cắt ngang từng 4 mm dưới cò, lấy khúc liền ngay sau lưỡi cò (súng lục: băng đạn nằm trong tay cầm → đo cả băng)
  const gripRows = (src: Tri[]) => {
    const rows: { y: number; zb: number; zf: number; x0: number; x1: number }[] = [];
    if (!T) return rows;
    let miss = 0;
    for (let y = T[2] - 0.002; y > T[2] - 0.16; y -= 0.004) {
      const iv = inside(src, new THREE.Vector3(eps, y, -0.45), Z, 0, 0.45 + T[0] + 0.002).map(([a, b]) => [a - 0.45, b - 0.45])
        .filter(([a, b]) => b - a > 0.02 && b - a < 0.09);
      if (!iv.length) { if (rows.length && ++miss > 1) break; continue; }
      const [zb, zf] = iv.reduce((best, x) => (x[1] > best[1] ? x : best));
      if (rows.length && Math.abs(zf - rows[rows.length - 1].zf) > 0.02) { if (++miss > 1) break; continue; }
      miss = 0;
      const xm = inside(src, new THREE.Vector3(-0.1, y, (zb + zf) / 2 + eps), X, 0, 0.2).map(([a, b]) => [a - 0.1, b - 0.1]).find(([a, b]) => a < 0.002 && b > -0.002);
      rows.push({ y: r4(y), zb: r4(zb), zf: r4(zf), x0: r4(xm?.[0] ?? -0.015), x1: r4(xm?.[1] ?? 0.015) });
    }
    return rows;
  };
  const rows = gripRows(noMag), rowsAll = gripRows(all);
  // Ốp tay / tay nắm trước: cắt dọc (theo y) ở nhiều z quanh cổ tay trái FK
  const fkL = fk(key === 'dual_berettas_L' ? 'Hand_L' : 'Hand_L');
  const support: { z: number; y: [number, number][]; x: [number, number] | null; xLow: [number, number] | null }[] = [];
  if (fkL) {
    for (let dz = -0.06; dz <= 0.121; dz += 0.02) {
      const z = fkL[2] + dz;
      const iv = inside(all, new THREE.Vector3(eps, -0.4, z), Y, 0, 0.7).map(([a, b]) => [r4(a - 0.4), r4(b - 0.4)] as [number, number]);
      const low = iv.length ? iv[0] : null;
      const xs = low ? inside(all, new THREE.Vector3(-0.15, low[0] + 0.015, z + eps), X, 0, 0.3).map(([a, b]) => [a - 0.15, b - 0.15]).find(([a, b]) => a < 0.002 && b > -0.002) ?? null : null;
      const xl = low ? inside(all, new THREE.Vector3(-0.15, low[0] + 0.004, z + eps), X, 0, 0.3).map(([a, b]) => [a - 0.15, b - 0.15]).find(([a, b]) => a < 0.002 && b > -0.002) ?? null : null;
      support.push({ z: r4(z), y: iv, x: xs ? [r4(xs[0]), r4(xs[1])] : null, xLow: xl ? [r4(xl[0]), r4(xl[1])] : null });
    }
  }
  // Băng đạn: [y thấp nhất, y cao nhất, z mép trước ở 2 cm trên cùng]; fore: lát cắt dọc ngay trước băng đạn (tay trái súng
  // trường ôm sát trước băng đạn như cầm AK thật)
  const magNode = gun.getObjectByName('Magazine');
  let mag: number[] | null = null;
  const fore: typeof support = [];
  if (magNode) {
    const mt = tris(magNode, gun, skip);
    const mb = new THREE.Box3();
    for (const t of mt) mb.expandByPoint(t.a).expandByPoint(t.b).expandByPoint(t.c);
    let zf = -1;
    for (const t of mt) for (const p of [t.a, t.b, t.c]) if (p.y > mb.max.y - 0.02) zf = Math.max(zf, p.z);
    if (mt.length) {
      mag = [r4(mb.min.y), r4(mb.max.y), r4(zf)];
      for (let dz = 0.005; dz <= 0.206; dz += 0.01) {
        const z = zf + dz;
        const iv = inside(all, new THREE.Vector3(eps, -0.4, z), Y, 0, 0.7).map(([a, b]) => [r4(a - 0.4), r4(b - 0.4)] as [number, number]);
        const low = iv.length ? iv[0] : null;
        const xs = low ? inside(all, new THREE.Vector3(-0.15, low[0] + 0.015, z + eps), X, 0, 0.3).map(([a, b]) => [a - 0.15, b - 0.15]).find(([a, b]) => a < 0.002 && b > -0.002) ?? null : null;
        const xl = low ? inside(all, new THREE.Vector3(-0.15, low[0] + 0.004, z + eps), X, 0, 0.3).map(([a, b]) => [a - 0.15, b - 0.15]).find(([a, b]) => a < 0.002 && b > -0.002) ?? null : null;
        fore.push({ z: r4(z), y: iv, x: xs ? [r4(xs[0]), r4(xs[1])] : null, xLow: xl ? [r4(xl[0]), r4(xl[1])] : null });
      }
    }
  }
  const pump = gun.getObjectByName('Pump');
  const box = new THREE.Box3();
  for (const t of all) box.expandByPoint(t.a).expandByPoint(t.b).expandByPoint(t.c);
  return { key, fkR: fk('Hand_R'), fkL, axR: fkAxes('Hand_R'), axL: fkAxes('Hand_L'), trig, rows, rowsAll, support, mag, fore, pump: pump ? v3(pump.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv)) : null,
    box: [v3(box.min), v3(box.max)], tris: all.length };
}

const out: unknown[] = [];
const gun = root.getObjectByName('Weapon_' + gunName);
if (gun) out.push(measure(gun, gunName, ['Weapon_dual_berettas_L']));
const left = root.getObjectByName('Weapon_dual_berettas_L');
if (left) out.push(measure(left, 'dual_berettas_L', []));
(window as unknown as { __fit: unknown }).__fit = { file, out };
document.getElementById('out')!.textContent = JSON.stringify(out, null, 1);

// img=1: ảnh nhìn ngang (từ bên trái súng, chiếu song song) + điểm đo: cò (đỏ), mép trước / sau tay cầm (vàng / cam),
// cổ tay FK phải (lam), trái (lục), đáy ốp tay đo được (tím)
if (q.get('img') === '1' && gun) {
  const W = 900, H = 520;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd8dce4);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x667, 2.2));
  const holder = new THREE.Group();
  scene.add(holder);
  const copy = gun.clone(true);
  copy.traverse((o) => { if (o.name === 'Weapon_dual_berettas_L') o.visible = false; });
  holder.add(copy);
  copy.position.set(0, 0, 0); copy.quaternion.identity(); copy.scale.set(1, 1, 1);
  const m0 = out[0] as ReturnType<typeof measure>;
  const dot = (p: number[] | null, c: number, r = 0.004) => { if (!p) return; const s = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ color: c, depthTest: false })); s.position.set(p[0] + 0.05, p[1], p[2]); s.renderOrder = 9; holder.add(s); };
  dot(m0.trig, 0xff0000);
  for (const r of m0.rows) { dot([0, r.y, r.zf], 0xffcc00, 0.0025); dot([0, r.y, r.zb], 0xff7700, 0.0025); }
  dot(m0.fkR, 0x2060ff, 0.006); dot(m0.fkL, 0x20b020, 0.006);
  for (const s of m0.support) if (s.y.length) dot([0, s.y[0][0], s.z], 0xa020ff, 0.003);
  const b = m0.box;
  const cz = (b[0][2] + b[1][2]) / 2, cy = (b[0][1] + b[1][1]) / 2, half = Math.max((b[1][2] - b[0][2]) / 2 * 1.08, (b[1][1] - b[0][1]) / 2 * 1.08 * W / H);
  const cam = new THREE.OrthographicCamera(-half, half, half * H / W, -half * H / W, 0.01, 5);
  cam.position.set(1, cy, cz); cam.up.set(0, 1, 0); cam.lookAt(0, cy, cz);
  renderer.render(scene, cam);
  (window as unknown as { __img: boolean }).__img = true;
}
