import * as THREE from 'three';
import { fixZFighting } from './zFight';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mapModel } from '../game/assets';
import { CELL, GRID, MAP_SIZE, ORIGIN, cx, cz, type MapData, type MapId } from './mapData';
import { buildFlags, buildLandmarks, type FlagSpec } from './landmarks';
import { buildDecals } from './decals';
import { buildHueLanterns } from './hue';
import { buildNgoMon } from './hue/ngoMon';
import { buildHueMeshes } from './hue/build';
import { buildHueDecor, buildRowHouses } from './hue/decor';
import { fixHuePlates } from './hue/plates';
import { DAI_NOI_HOUSES, DAI_NOI_SHOPS } from './hue/frontage';
import { applyLakeWater } from './lakeWater';
import { buildMarketLights } from './marketLights';
import HUE_FLOAT_FIX from './hue/hueFloatFix.json';
import HUE_LANDMARK_FIX from './hue/hueLandmarkFix.json';
import type { MapProp } from './maps/mapProps';

const WALL_COLORS = [0xe8d3a8, 0xf1e6cc, 0xc9c3b8, 0xd9b98a, 0xbfc9b0, 0xe6c79c, 0xd6d0c4];
const SIGNS = ['Tạp Hóa Bình An', 'Cơm Tấm Ba Hưng', 'Phở Gánh', 'Cà Phê Sáng', 'Sửa Xe Hai Lúa', 'Bánh Mì Cô Ba', 'Thuốc Tây Hòa Bình', 'Điện Thoại Minh Phát', 'Bún Bò Dì Năm', 'Nhà Nghỉ Hoa Mai'];
const SIGN_COLORS = ['#1f7a3a', '#b3261e', '#1d4f9c', '#d98e04', '#6a1b9a'];

function hash(a: number, b: number) {
  let h = (a * 73856093) ^ (b * 19349663);
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Mặt tiền nhà ống: 1 ô = 4 m ngang × 3 m cao (1 tầng). Vẽ ở 512×384 cho cận cảnh sắc nét. */
function facadeDraw(g: CanvasRenderingContext2D, rough: boolean) {
  const S = 4;
  g.save();
  g.scale(S, S);
  // Vữa trát: nền + vệt loang nhẹ (màu tường lấy từ vật liệu, ảnh chỉ là độ sáng)
  g.fillStyle = rough ? '#e0e0e0' : '#ffffff'; g.fillRect(0, 0, 128, 96);
  if (!rough) {
    for (let i = 0; i < 260; i++) {
      const x = hash(i, 1) * 128, y = hash(i, 2) * 96, r = 1 + hash(i, 3) * 6;
      g.fillStyle = `rgba(${hash(i, 4) < 0.5 ? '120,110,95' : '255,255,255'},${0.03 + hash(i, 5) * 0.05})`;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  }
  // Gờ sàn giữa các tầng
  g.fillStyle = rough ? '#d0d0d0' : '#dcdcdc'; g.fillRect(0, 86, 128, 10);
  g.fillStyle = rough ? '#d0d0d0' : '#c4c4c4'; g.fillRect(0, 86, 128, 1.2);
  g.fillStyle = rough ? '#d0d0d0' : '#f4f4f4'; g.fillRect(0, 95, 128, 1);
  // Bóng đổ dưới bậu cửa và quanh khung (giả chiều sâu)
  if (!rough) { g.fillStyle = 'rgba(60,50,40,0.25)'; g.fillRect(28, 20, 72, 50); }
  // Khung cửa sổ
  g.fillStyle = rough ? '#a0a0a0' : '#5a4636'; g.fillRect(30, 22, 68, 46);
  // Kính: phản chiếu bầu trời (trên sáng xanh, dưới tối ấm) — nhẵn bóng trong roughness map
  for (const x0 of [34, 66]) {
    if (rough) { g.fillStyle = '#1c1c1c'; g.fillRect(x0, 26, 28, 38); continue; }
    const gr = g.createLinearGradient(x0, 26, x0 + 10, 64);
    gr.addColorStop(0, '#9fb4c4'); gr.addColorStop(0.45, '#56697a'); gr.addColorStop(1, '#2a2f36');
    g.fillStyle = gr; g.fillRect(x0, 26, 28, 38);
    // Vệt phản chiếu chéo
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.beginPath(); g.moveTo(x0 + 4, 26); g.lineTo(x0 + 12, 26); g.lineTo(x0 + 2, 50); g.lineTo(x0, 50); g.lineTo(x0, 34); g.fill();
    // Song cửa
    g.fillStyle = '#4a3a2c'; g.fillRect(x0 + 13, 26, 1.5, 38); g.fillRect(x0, 44, 28, 1.5);
  }
  // Bậu cửa
  g.fillStyle = rough ? '#c8c8c8' : '#eeeeee'; g.fillRect(27, 66, 74, 3);
  if (!rough) { g.fillStyle = 'rgba(40,30,20,0.35)'; g.fillRect(27, 69, 74, 1.5); }
  // Lan can ban công sắt
  g.fillStyle = rough ? '#707070' : '#262a2e';
  for (let x = 28; x <= 100; x += 4) g.fillRect(x, 68, 1.2, 14);
  g.fillRect(26, 67, 76, 2.2); g.fillRect(26, 80, 76, 1.6);
  // Vệt ố dưới bậu cửa
  if (!rough) {
    for (let i = 0; i < 6; i++) {
      const x = 30 + hash(i, 9) * 68;
      const gr = g.createLinearGradient(0, 82, 0, 82 + 4 + hash(i, 8) * 8);
      gr.addColorStop(0, 'rgba(70,60,45,0.22)'); gr.addColorStop(1, 'rgba(70,60,45,0)');
      g.fillStyle = gr; g.fillRect(x, 82, 1 + hash(i, 7) * 2, 12);
    }
  }
  g.restore();
}
function facadeTexture() {
  const t = canvasTex(512, 384, (g) => facadeDraw(g, false));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function facadeRoughness() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  facadeDraw(c.getContext('2d')!, true);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Cửa cuốn sắt (đóng) và mặt tiền quán đang mở. */
function shutterTexture() {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#9ea3a6'; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 4) { g.fillStyle = y % 8 ? '#b4b8ba' : '#868b8f'; g.fillRect(0, y, 64, 2); }
    g.fillStyle = '#5b5f62'; g.fillRect(0, 0, 64, 5); g.fillRect(0, 60, 64, 4);
    g.fillStyle = '#3a3d40'; g.fillRect(28, 54, 8, 3);
  });
}

function shopTexture() {
  return canvasTex(128, 96, (g) => {
    g.fillStyle = '#2a2622'; g.fillRect(0, 0, 128, 96);
    const goods = ['#d8463a', '#f2c230', '#3d8fd6', '#5fb34a', '#f08bb0', '#e8e0d0'];
    for (let row = 0; row < 3; row++) {
      g.fillStyle = '#6b4a2e'; g.fillRect(6, 20 + row * 24, 116, 3);
      for (let i = 0; i < 12; i++) {
        g.fillStyle = goods[(i * 7 + row * 3) % goods.length];
        g.fillRect(8 + i * 9.5, 8 + row * 24, 7, 12);
      }
    }
    g.fillStyle = '#c94f2a'; g.fillRect(0, 0, 128, 6);
    g.fillStyle = '#7d5a3a'; g.fillRect(10, 80, 108, 16);
  });
}

/** Quầng sáng mềm cho đèn đường. */
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,236,170,1)'); gr.addColorStop(0.25, 'rgba(255,200,110,0.55)'); gr.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function crateTexture() {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#a9773e'; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#6b4520'; g.lineWidth = 6; g.strokeRect(3, 3, 58, 58);
    g.beginPath(); g.moveTo(4, 4); g.lineTo(60, 60); g.stroke();
    g.strokeStyle = '#8f6230'; g.lineWidth = 2;
    for (let y = 16; y < 64; y += 16) { g.beginPath(); g.moveTo(6, y); g.lineTo(58, y); g.stroke(); }
  });
}

/** Ván gỗ dọc — vật mỏng, đạn xuyên được. */
function plankTexture() {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#9b6b3c'; g.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 16) {
      g.fillStyle = x % 32 ? '#8a5c30' : '#a87645'; g.fillRect(x + 1, 0, 14, 64);
      g.fillStyle = '#5a3a1c'; g.fillRect(x, 0, 1.5, 64);
    }
    g.fillStyle = '#4a2f16'; g.fillRect(0, 10, 64, 3); g.fillRect(0, 50, 64, 3);
  });
}

/** Mặt đất: vẽ cả bản đồ lên 1 texture. */
function groundTexture(map: MapData) {
  const px = 16; // điểm ảnh mỗi mét / 4
  const size = GRID * px;
  return canvasTex(size * 2, size * 2, (g) => {
    g.scale(2, 2);
    for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
      const ch = map.grid[r][c];
      let col = '#6e6c68';
      if (ch === 'A') col = '#8b8477';
      else if (ch === 'B') col = '#5f6266';
      else if (ch === 'C') col = '#7a6f62';
      else if (ch === 'M') col = '#7d8a6a';
      else if (ch === 'D' || ch === 'T') col = '#77736b';
      else if (ch === '#') col = '#555';
      const n = hash(c, r) * 14 - 7;
      g.fillStyle = col;
      g.fillRect(c * px, r * px, px, px);
      g.fillStyle = `rgba(${n > 0 ? 255 : 0},${n > 0 ? 255 : 0},${n > 0 ? 255 : 0},${Math.abs(n) / 140})`;
      g.fillRect(c * px, r * px, px, px);
    }
    // "Lightmap" nướng sẵn: bóng tiếp đất sát chân tường và dưới đạo cụ (ambient occlusion giả)
    const isWall = (r: number, c: number) => r < 0 || c < 0 || r >= GRID || c >= GRID || map.grid[r][c] === '#';
    const ao = px * 0.4;
    for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
      if (isWall(r, c)) continue;
      const x0 = c * px, y0 = r * px;
      const edge = (x: number, y: number, w: number, h: number, gx0: number, gy0: number, gx1: number, gy1: number) => {
        const gr = g.createLinearGradient(gx0, gy0, gx1, gy1);
        gr.addColorStop(0, 'rgba(20,16,10,0.42)'); gr.addColorStop(1, 'rgba(20,16,10,0)');
        g.fillStyle = gr; g.fillRect(x, y, w, h);
      };
      if (isWall(r - 1, c)) edge(x0, y0, px, ao, 0, y0, 0, y0 + ao);
      if (isWall(r + 1, c)) edge(x0, y0 + px - ao, px, ao, 0, y0 + px, 0, y0 + px - ao);
      if (isWall(r, c - 1)) edge(x0, y0, ao, px, x0, 0, x0 + ao, 0);
      if (isWall(r, c + 1)) edge(x0 + px - ao, y0, ao, px, x0 + px, 0, x0 + px - ao, 0);
    }
    g.save();
    g.filter = 'blur(2px)';
    g.fillStyle = 'rgba(15,12,8,0.38)';
    const k = px / CELL;
    for (const b of map.shapes) {
      if (b.kind === 'wall' || b.kind === 'boundary') continue;
      const grow = b.kind === 'wood' ? 0.15 : 0.35;
      g.fillRect((b.minX - grow - ORIGIN) * k, (b.minZ - grow - ORIGIN) * k, (b.maxX - b.minX + grow * 2) * k, (b.maxZ - b.minZ + grow * 2) * k);
    }
    g.restore();
    // Vạch kẻ đường lớn
    g.strokeStyle = 'rgba(240,230,200,0.55)'; g.lineWidth = 1; g.setLineDash([6, 6]);
    g.beginPath(); g.moveTo(3.5 * px, 10 * px); g.lineTo(3.5 * px, 25 * px); g.stroke();
    g.setLineDash([]);
    // Bồn hoa giữa
    // Ô khu bom
    for (const s of map.sites) {
      const sc = map.siteCenters[s];
      const x = (sc.x - ORIGIN) / CELL * px, y = (sc.z - ORIGIN) / CELL * px;
      const r = map.bombsites[s];
      g.strokeStyle = 'rgba(220,70,40,0.6)'; g.lineWidth = 0.7;
      g.strokeRect((r.minX - ORIGIN) / CELL * px, (r.minZ - ORIGIN) / CELL * px, (r.maxX - r.minX) / CELL * px, (r.maxZ - r.minZ) / CELL * px);
      g.fillStyle = 'rgba(230,60,40,0.75)'; g.font = `bold ${px * 2}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(s, x, y);
    }
  });
}

function signTexture(text: string, bg: string) {
  return canvasTex(256, 64, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#f5e9c8'; g.lineWidth = 4; g.strokeRect(4, 4, 248, 56);
    g.fillStyle = '#fff6d8'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 34, 236);
  });
}

function boxGeoWorldUV(w: number, h: number, d: number, uScale: number, vScale: number) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  // Thứ tự mặt: +x, -x, +y, -y, +z, -z (mỗi mặt 4 đỉnh)
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * dims[f][0] / uScale, uv.getY(i) * dims[f][1] / vScale);
    }
  }
  return geo;
}

/** Vật liệu theo màu dùng chung → gộp được thành ít lệnh vẽ. */
const lamCache = new Map<number, THREE.MeshLambertMaterial>();
function lam(color: number, roughness?: number, metalness?: number) {
  let m = lamCache.get(color);
  if (!m) { m = new THREE.MeshLambertMaterial({ color }); lamCache.set(color, m); }
  // Thông số PBR dùng khi nâng vật liệu (sơn xe bóng, kính nhẵn)
  if (roughness !== undefined) m.userData.roughness = roughness;
  if (metalness !== undefined) m.userData.metalness = metalness;
  return m;
}

/**
 * Map từ .glb (Hà Nội, Sài Gòn): phần hình (Visual) thêm thẳng vào cảnh, ẩn hộp va chạm và điểm đánh dấu.
 * Vật cản game tự thêm: bảng quảng cáo gỗ vẽ thành tấm ván, thùng hàng trong Công viên vẽ thành thùng gỗ.
 */
function buildGlbMap(map: MapData, scene: THREE.Object3D, glb: THREE.Object3D) {
  const group = new THREE.Group();
  scene.add(group);
  for (const n of ['Collision', 'Markers']) { const o = glb.getObjectByName(n); if (o) o.visible = false; }
  glb.traverse((o) => { if (o.name.startsWith('col_')) o.visible = false; });
  removeGlbBoxes(glb, GLB_REMOVE[map.id] ?? []);
  tuneGlbMetal(glb);
  group.add(glb);
  fixGlbZFighting(glb);
  const ids = new Set(map.shapes.slice(0, map.glbShapes).map((_, i) => i));
  const plank = new THREE.MeshLambertMaterial({ map: plankTexture() });
  const crate = new THREE.MeshLambertMaterial({ map: crateTexture() });
  const propFrom = map.shapes.length - (map.props?.length ?? 0);
  map.shapes.forEach((b, i) => {
    if (ids.has(i) || i >= propFrom || (b.kind !== 'wood' && b.kind !== 'crate')) return;
    const w = b.maxX - b.minX, h = b.maxY - b.minY, d = b.maxZ - b.minZ;
    const m = b.kind === 'wood'
      ? new THREE.Mesh(boxGeoWorldUV(w, h, d, 1, 1), plank)
      : new THREE.Mesh(boxGeoWorldUV(w, h, d, 1.1, 1.1), crate);
    m.position.set((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  });
  // Vật cản thêm để cân bằng map (maps/mapProps.ts)
  for (const p of map.props ?? []) group.add(p.look === 'container' ? buildContainer(p) : buildCrateStack(p, crate));
  // Hà Nội: mặt hồ có đảo + cầu đỏ; Sài Gòn: kênh (vật liệu "water" của .glb) thành nước thật
  if (map.id === 'ha_noi' || map.id === 'sai_gon') applyLakeWater(glb);
  // Sài Gòn: đèn treo dưới mái chợ khu B (Cao / Cực cao)
  const lamps = buildMarketLights(map.id);
  if (lamps) group.add(lamps);
  // Vết dán đường / tường (bật ở mức Cao, Cực cao)
  group.add(buildDecals(map, glb.getObjectByName('Visual') ?? null));
  buildBackdrop(scene, map.id);
  return group;
}

/**
 * Container hàng: thân sóng tôn (gân đứng nhô 4 cm dọc hai mặt dài), khung + cửa hai cánh ở hai đầu, xà nóc / đáy.
 * Hình nằm trọn trong hộp va chạm (gân không nhô ra ngoài hộp: không có “diện tích ảo”).
 */
function buildContainer(p: MapProp): THREE.Mesh {
  const [x0, y0, z0] = p.min, [x1, y1, z1] = p.max;
  const alongX = x1 - x0 >= z1 - z0;
  const L = alongX ? x1 - x0 : z1 - z0, W = alongX ? z1 - z0 : x1 - x0, H = y1 - y0;
  const rib = 0.04, frame = 0.12;
  const geos: THREE.BufferGeometry[] = [];
  const col = new THREE.Color(p.color ?? 0x8a5a3a), dark = col.clone().multiplyScalar(0.62);
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, c: THREE.Color) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y, z);
    const a = new Float32Array(g.attributes.position.count * 3);
    for (let k = 0; k < a.length; k += 3) { a[k] = c.r; a[k + 1] = c.g; a[k + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    geos.push(g);
  };
  // Khung cục bộ: dài theo x, rộng theo z, gốc ở giữa đáy
  add(L - 2 * frame, H - 2 * frame, W - 2 * rib, 0, H / 2, 0, col);
  for (let x = -L / 2 + frame + 0.15; x < L / 2 - frame - 0.1; x += 0.3)
    for (const sz of [-1, 1]) add(0.12, H - 2 * frame, rib, x, H / 2, sz * (W / 2 - rib / 2), col);
  // Khung: xà nóc, xà đáy, cột góc; cửa hai đầu
  for (const sy of [frame / 2, H - frame / 2]) for (const sz of [-1, 1]) add(L, frame, frame, 0, sy, sz * (W / 2 - frame / 2), dark);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) add(frame, H, frame, sx * (L / 2 - frame / 2), H / 2, sz * (W / 2 - frame / 2), dark);
    add(frame * 0.6, H - 2 * frame, W - 2 * frame, sx * (L / 2 - frame * 0.3), H / 2, 0, col.clone().multiplyScalar(0.85));
    // Thanh khoá cửa
    for (const z of [-W / 4, -W / 12, W / 12, W / 4]) add(0.05, H - 2 * frame - 0.2, 0.05, sx * (L / 2 - 0.02), H / 2, z, dark);
  }
  const g = mergeGeometries(geos)!;
  if (!alongX) g.rotateY(Math.PI / 2);
  g.translate((x0 + x1) / 2, y0, (z0 + z1) / 2);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.castShadow = m.receiveShadow = true;
  m.name = 'map-prop';
  return m;
}

/** Chồng thùng gỗ phủ kín hộp va chạm. */
function buildCrateStack(p: MapProp, mat: THREE.Material): THREE.Mesh {
  const [x0, y0, z0] = p.min, [x1, y1, z1] = p.max;
  const m = new THREE.Mesh(boxGeoWorldUV(x1 - x0, y1 - y0, z1 - z0, 1.1, 1.1), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = m.receiveShadow = true;
  m.name = 'map-prop';
  return m;
}

/** Dựng toàn bộ hình của bản đồ (kể cả bầu trời, phố xa) trong một nhóm: đổi bản đồ chỉ cần gỡ nhóm này. */
export function buildMapMeshes(map: MapData, scene: THREE.Scene) {
  const root = new THREE.Group();
  root.name = 'map';
  scene.add(root);
  buildMapInto(map, root);
  return root;
}

function buildMapInto(map: MapData, scene: THREE.Object3D) {
  // Huế: hình từ map_hue.glb; không tải được file thì dựng bằng code từ world/hue/layout.ts như cũ
  if (map.id === 'hue') {
    const hue = mapModel('hue');
    if (hue) return buildHueGlb(scene, hue.scene, hue.animations, map);
    const group = buildHueMeshes(map);
    scene.add(group);
    group.add(buildHueLanterns(map));
    group.add(buildHueDecor(map));
    group.add(buildNgoMon());
    group.add(...buildRowHouses(DAI_NOI_HOUSES, DAI_NOI_SHOPS));
    group.add(buildDecals(map, null));
    buildBackdrop(scene, map.id);
    return group;
  }
  const glb = mapModel(map.id);
  if (glb) return buildGlbMap(map, scene, glb.scene);
  // Không tải được .glb: dựng phố bằng code từ lưới và hộp va chạm như cũ
  const group = new THREE.Group();
  scene.add(group);

  // Mặt đất
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE),
    new THREE.MeshLambertMaterial({ map: groundTexture(map) }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const facade = facadeTexture();
  const crateTex = crateTexture();
  const crateMat = new THREE.MeshLambertMaterial({ map: crateTex });
  const plankMat = new THREE.MeshLambertMaterial({ map: plankTexture() });
  const facadeRough = facadeRoughness();
  const wallMats = WALL_COLORS.map((color) => {
    const m = new THREE.MeshLambertMaterial({ color, map: facade, vertexColors: true });
    // Khi đổi sang PBR: kính nhẵn bóng, vữa nhám (đọc kênh G của roughness map)
    m.userData.roughness = 1; m.userData.roughnessMap = facadeRough;
    return m;
  });
  /** Tường tối dần xuống chân (ánh sáng nướng sẵn theo độ cao). */
  const shadeByHeight = (geo: THREE.BufferGeometry, h: number) => {
    const pos = geo.attributes.position;
    const arr = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) + h / 2;
      const v = 0.68 + 0.32 * Math.min(1, y / 5);
      arr[i * 3] = v; arr[i * 3 + 1] = v * 0.98; arr[i * 3 + 2] = v * 0.95;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  };

  const add = (m: THREE.Mesh) => { m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };
  const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  for (const b of map.shapes) {
    const w = b.maxX - b.minX, h = b.maxY - b.minY, d = b.maxZ - b.minZ;
    const center = new THREE.Vector3((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2);
    if (b.kind === 'wall') {
      const wm = wallMats[Math.floor(hash(b.minX, b.minZ) * wallMats.length)];
      // Mặt trên bị mái che phủ nên dùng chung 1 vật liệu (để gộp được)
      const m = add(new THREE.Mesh(shadeByHeight(boxGeoWorldUV(w, h, d, 4, 3), h), wm));
      m.position.copy(center);
      // Mái tôn nhô nhẹ
      const roof = add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.25, d + 0.3), lam(hash(b.minZ, b.minX) < 0.5 ? 0x9a5b3c : 0x6f7f86)));
      roof.position.set(center.x, b.maxY + 0.12, center.z);
    } else if (b.kind === 'wood') {
      const m = add(new THREE.Mesh(boxGeoWorldUV(w, h, d, 1.6, 1.6), plankMat));
      m.position.copy(center);
    } else if (b.kind === 'crate') {
      const m = add(new THREE.Mesh(boxGeoWorldUV(w, h, d, 1.1, 1.1), crateMat));
      m.position.copy(center);
    } else if (b.kind === 'car') {
      const colors = [0xb8352a, 0xe9e9e4, 0x9aa3ab, 0x2f4f7a];
      const col = colors[Math.floor(hash(b.minX, b.maxZ) * colors.length)];
      const along = d > w; // xe đỗ dọc theo Z
      const bodyH = h * 0.55;
      const body = add(new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), lam(col, 0.32, 0.35)));
      body.position.set(center.x, 0.25 + bodyH / 2, center.z);
      const cab = add(new THREE.Mesh(new THREE.BoxGeometry(along ? w * 0.9 : w * 0.55, h - bodyH - 0.25, along ? d * 0.55 : d * 0.9), lam(0x3a4652, 0.08, 0.2)));
      cab.position.set(center.x, 0.25 + bodyH + (h - bodyH - 0.25) / 2, center.z);
      const wheelMat = lam(0x1a1a1a, 0.85);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const wh = add(new THREE.Mesh(new THREE.BoxGeometry(along ? 0.2 : 0.6, 0.5, along ? 0.6 : 0.2), wheelMat));
        wh.position.set(center.x + sx * (w / 2 - (along ? 0.05 : 0.6)), 0.25, center.z + sz * (d / 2 - (along ? 0.6 : 0.05)));
      }
    } else if (b.kind === 'truck') {
      const cargo = add(new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h - 0.4, d), lam(0x2c6e8f)));
      cargo.position.set(b.minX + w * 0.35, 0.4 + (h - 0.4) / 2, center.z);
      const cab = add(new THREE.Mesh(new THREE.BoxGeometry(w * 0.3, h * 0.7, d), lam(0xe0dccf)));
      cab.position.set(b.maxX - w * 0.15, 0.4 + h * 0.35, center.z);
      const base = add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d * 0.9), lam(0x222222)));
      base.position.set(center.x, 0.2, center.z);
    } else if (b.kind === 'moto') {
      const along = d > w;
      const bodyCols = [0xb3261e, 0x1d1d1f, 0x2b5aa8, 0xe8e6df, 0x8a1c4a];
      const bc = bodyCols[Math.floor(hash(b.minX * 3, b.minZ * 5) * bodyCols.length)];
      const L = Math.max(w, d);
      // Dựng theo trục Z rồi xoay nếu đỗ dọc X
      const parts: [number, number, number, number, number, number, number][] = [
        [0x1a1a1a, 0.12, 0.56, 0.56, 0, 0.28, -L / 2 + 0.32],   // bánh trước
        [0x1a1a1a, 0.12, 0.56, 0.56, 0, 0.28, L / 2 - 0.32],    // bánh sau
        [bc, 0.34, 0.32, 1.0, 0, 0.62, 0.15],                   // thân, yếm
        [0x222222, 0.3, 0.12, 0.62, 0, 0.84, 0.3],              // yên
        [bc, 0.3, 0.5, 0.18, 0, 0.62, -0.5],                    // đầu xe
        [0x2a2a2a, 0.62, 0.05, 0.05, 0, 1.06, -0.55],           // ghi đông
        [0xd8d4c8, 0.14, 0.1, 0.06, 0, 0.9, -0.62],             // đèn
        [0x555555, 0.08, 0.1, 0.5, 0.12, 0.34, 0.5],            // ống pô
      ];
      const geos = parts.map(([color, sx, sy, sz, x, y, z]) => {
        const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
        g.translate(x, y, z);
        const c = new THREE.Color(color);
        const arr = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
        return g;
      });
      const bike = add(new THREE.Mesh(mergeGeometries(geos)!, vcMat));
      bike.position.set(center.x, 0, center.z);
      if (!along) bike.rotation.y = Math.PI / 2;
      bike.rotation.z = 0.06; // dựng chân chống, hơi nghiêng
    } else if (b.kind === 'planter') {
      const rim = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(0xb9b2a5)));
      rim.position.copy(center);
      const soil = add(new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.05, d - 0.4), lam(0x4e7d3a)));
      soil.position.set(center.x, h + 0.02, center.z);
      const flowerMats = [0xe8475f, 0xf2c230, 0xf07ac0].map((c) => lam(c));
      for (let i = 0; i < 14; i++) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.25), flowerMats[i % 3]);
        f.position.set(center.x + (hash(i, 3) - 0.5) * (w - 0.8), h + 0.15, center.z + (hash(3, i) - 0.5) * (d - 0.8));
        group.add(f);
      }
      const tree = add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 3, 6), lam(0x6b4a2e)));
      tree.position.set(center.x, h + 1.5, center.z);
      const crown = add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), new THREE.MeshLambertMaterial({ color: 0x4f8a3c, flatShading: true })));
      crown.position.set(center.x, h + 3.6, center.z);
    } else if (b.kind === 'stall') {
      const top = add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), lam(0x7a5a3a)));
      top.position.set(center.x, h - 0.05, center.z);
      const front = add(new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, h - 0.1, d * 0.9), lam(0x5c7f9e)));
      front.position.set(center.x, (h - 0.1) / 2, center.z);
      // Mái che bạt
      const tarp = add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.05, d + 0.8), lam(0xc23b2e)));
      tarp.position.set(center.x, 2.5, center.z);
      const poleMat = lam(0x444444);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.5, 0.06), poleMat);
        pole.position.set(center.x + sx * (w / 2 + 0.2), 1.25, center.z + sz * (d / 2 + 0.3));
        group.add(pole);
      }
    }
  }

  // Ghế nhựa đỏ quanh chợ (không có va chạm — đạo cụ nhỏ)
  const stoolMat = lam(0xd7261e);
  const stools = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.42, 0.35), stoolMat, 24);
  let si = 0;
  const m4 = new THREE.Matrix4();
  for (const [c, r] of [[6.5, 4.6], [7.2, 4.6], [5.4, 4.6], [4.3, 7.8], [6.3, 7.2], [13.6, 16.4], [16.6, 18.6], [12.8, 3.6], [25.2, 3.0], [21.0, 3.0], [24.6, 26.6], [11.2, 26.2]]) {
    for (let k = 0; k < 2; k++) {
      m4.makeTranslation(cx(c) + k * 0.5, 0.21, cz(r) + (k ? 0.3 : 0));
      stools.setMatrixAt(si++, m4);
    }
  }
  stools.count = si;
  stools.castShadow = true;
  group.add(stools);

  // Biển hiệu + dây điện trên các mặt nhà quay ra đường
  const signMats = SIGNS.map((s, i) => {
    const tex = signTexture(s, SIGN_COLORS[i % SIGN_COLORS.length]);
    // Biển hiệu hơi tự phát sáng → nổi bật trong nắng chiều
    return new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 });
  });
  const shutterMat = new THREE.MeshLambertMaterial({ map: shutterTexture() });
  const shopMat = new THREE.MeshLambertMaterial({ map: shopTexture(), emissive: 0x3a2a18, emissiveIntensity: 0.4 });
  const shutterGeo = new THREE.PlaneGeometry(3.0, 2.6);
  const acParts: [number, number, number, number, number, number, number][] = [
    [0xdedcd4, 0.8, 0.55, 0.3, 0, 0, 0], [0x55585a, 0.42, 0.42, 0.02, -0.12, 0, 0.155], [0x8a8d90, 0.04, 0.3, 0.32, 0.36, -0.35, -0.05],
  ];
  const potParts: [number, number, number, number, number, number, number][] = [
    [0x8b4a2b, 0.4, 0.38, 0.4, 0, 0.19, 0], [0x3f7d32, 0.5, 0.45, 0.5, 0, 0.6, 0], [0x5a9a45, 0.3, 0.3, 0.3, 0.05, 0.9, 0.02],
  ];
  const foamParts: [number, number, number, number, number, number, number][] = [
    [0xf2f2ee, 0.6, 0.4, 0.42, 0, 0.2, 0], [0xf2f2ee, 0.55, 0.36, 0.4, 0.03, 0.58, -0.02],
  ];
  const lampParts: [number, number, number, number, number, number, number][] = [
    [0x3a3c3e, 0.08, 0.08, 1.1, 0, 0, -0.55], [0x2f3133, 0.3, 0.12, 0.22, 0, -0.04, -1.1],
  ];
  const vcGeo = (parts: [number, number, number, number, number, number, number][]) => mergeGeometries(parts.map(([color, sx, sy, sz, x, y, z]) => {
    const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
    g.translate(x, y, z);
    const c = new THREE.Color(color);
    const arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }))!;
  const acGeo = vcGeo(acParts), potGeo = vcGeo(potParts), foamGeo = vcGeo(foamParts), lampGeo = vcGeo(lampParts);
  const glowPts: number[] = [];
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2a0).multiplyScalar(3) }); // HDR: bloom bắt sáng
  const bulbGeo = new THREE.BoxGeometry(0.2, 0.06, 0.16);
  const nearBox = (x: number, z: number, r: number) => map.shapes.some((b) => b.kind !== 'wall' && x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r);
  const inSite = (x: number, z: number) => map.sites.some((s) => Math.hypot(map.siteCenters[s].x - x, map.siteCenters[s].z - z) < 6);
  const signGeo = new THREE.PlaneGeometry(3.2, 0.8);
  const open = (r: number, c: number) => r >= 0 && c >= 0 && r < GRID && c < GRID && map.grid[r][c] !== '#';
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1a1a1a });
  const wirePts: THREE.Vector3[] = [];
  for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
    if (map.grid[r][c] !== '#') continue;
    const dirs: [number, number, number][] = [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]];
    for (const [dc, dr, rot] of dirs) {
      if (!open(r + dr, c + dc)) continue;
      const fx = cx(c + 0.5) + dc * (CELL / 2 + 0.03), fz = cz(r + 0.5) + dr * (CELL / 2 + 0.03);
      if (hash(c * 7 + dc, r * 13 + dr) < 0.18) {
        const s = new THREE.Mesh(signGeo, signMats[Math.floor(hash(r, c) * signMats.length)]);
        s.position.set(fx, 3.4, fz);
        s.rotation.y = rot;
        group.add(s);
      }
      // Tầng trệt: cửa cuốn hoặc quán đang mở
      const hs = hash(c * 11 + dc * 3, r * 5 + dr * 7);
      if (hs < 0.62) {
        const sh = new THREE.Mesh(shutterGeo, hs < 0.3 ? shopMat : shutterMat);
        sh.position.set(fx, 1.3, fz);
        sh.rotation.y = rot;
        group.add(sh);
      }
      // Cục nóng điều hòa trên tầng
      const ha = hash(c * 17 + dc, r * 19 + dr * 3);
      if (ha < 0.35) {
        const ac = new THREE.Mesh(acGeo, vcMat);
        const off = (hash(r, c * 5) - 0.5) * 2;
        ac.position.set(fx + dc * 0.15 + (dc === 0 ? off : 0), ha < 0.17 ? 4.6 : 7.4, fz + dr * 0.15 + (dr === 0 ? off : 0));
        ac.rotation.y = rot;
        group.add(ac);
      }
      // Đồ lặt vặt sát chân tường: chậu cây, thùng xốp
      const hp = hash(c * 23 + dc * 5, r * 29 + dr);
      const px2 = fx + dc * 0.35 + (dc === 0 ? (hash(c, r * 7) - 0.5) * 2.4 : 0);
      const pz2 = fz + dr * 0.35 + (dr === 0 ? (hash(c * 7, r) - 0.5) * 2.4 : 0);
      if (hp < 0.22 && !nearBox(px2, pz2, 0.8) && !inSite(px2, pz2)) {
        const o = new THREE.Mesh(hp < 0.12 ? potGeo : foamGeo, vcMat);
        o.position.set(px2, 0, pz2);
        o.rotation.y = rot + hp * 3;
        o.castShadow = true;
        group.add(o);
      }
      // Đèn đường gắn tường (vàng ấm)
      if (hash(c * 31 + dc, r * 37 + dr) < 0.09) {
        const lamp = new THREE.Mesh(lampGeo, vcMat);
        lamp.position.set(fx, 5.6, fz);
        lamp.rotation.y = rot + Math.PI;
        group.add(lamp);
        const bx = fx + dc * 1.1, bz = fz + dr * 1.1;
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(bx, 5.5, bz);
        bulb.rotation.y = rot;
        group.add(bulb);
        glowPts.push(bx, 5.45, bz);
      }
      // Dây điện võng giữa các nhà đối diện
      if (dr === 1 && hash(c, r * 3) < 0.25) {
        let rr = r + 1;
        while (rr < GRID && open(rr, c)) rr++;
        if (rr < GRID && rr - r <= 4) {
          const x = cx(c + 0.5) + (hash(r, c) - 0.5) * 2;
          const z0 = cz(r + 1), z1 = cz(rr);
          for (let k = 0; k < 2; k++) {
            const y = 5.2 + k * 0.4;
            const sag = 0.6 + k * 0.2;
            const N = 8;
            for (let i = 0; i < N; i++) {
              const t0 = i / N, t1 = (i + 1) / N;
              wirePts.push(new THREE.Vector3(x + k * 0.3, y - Math.sin(t0 * Math.PI) * sag, z0 + (z1 - z0) * t0));
              wirePts.push(new THREE.Vector3(x + k * 0.3, y - Math.sin(t1 * Math.PI) * sag, z0 + (z1 - z0) * t1));
            }
          }
        }
      }
    }
  }
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wirePts), wireMat));

  // Quầng sáng đèn: 1 lệnh vẽ cho tất cả
  if (glowPts.length) {
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(glowPts, 3));
    const glow = new THREE.Points(gg, new THREE.PointsMaterial({ map: glowTexture(), size: 2.4, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }));
    glow.renderOrder = 2;
    scene.add(glow);
  }

  buildBackdrop(scene, map.id);

  mergeStatic(group, ground);
  return group;
}

/** Bầu trời chuyển màu + dãy nhà cao tầng phía xa bao quanh bản đồ (không va chạm); Hà Nội / Sài Gòn có thêm các công trình nổi tiếng. */
/**
 * Huế từ map_hue.glb (xuất từ chính game bằng scripts/export-map-glb.mjs rồi sửa thêm bên ngoài): node "Visual" đã có
 * đủ nhà, đồ trang trí, biển hiệu, vết dán, công trình và dãy nhà phía xa → chỉ thêm bầu trời. Hoạt ảnh trong file
 * (cá koi, đèn lồng…) chạy bằng AnimationMixer gắn ở userData.mixer (game cập nhật mỗi khung).
 */
function buildHueGlb(scene: THREE.Object3D, glb: THREE.Object3D, clips: THREE.AnimationClip[], map: MapData) {
  const group = new THREE.Group();
  group.name = 'hue_glb';
  scene.add(group);
  for (const n of ['Collision', 'Markers']) { const o = glb.getObjectByName(n); if (o) o.visible = false; }
  glb.traverse((o) => {
    if (o.name.startsWith('col_')) o.visible = false;
    // Cờ "đã gắn chi tiết bề mặt" xuất theo vật liệu nhưng shader thì không → gắn lại trong game
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
      delete mt.userData.surfaceDetail;
      // Mái ngói hue2_* chỉ có một mặt (mặt trên): đứng dưới mái nhìn lên thì mái biến mất, đầu đao ở mép mái
      // trông như bay giữa trời → vẽ cả hai mặt
      if (mt.name === 'hue-roof' && m.name.startsWith('hue2_')) mt.side = THREE.DoubleSide;
    }
    // Vật thêm ngoài game (hue2_*) không có pháp tuyến: tính pháp tuyến phẳng (khối low-poly), không thì ánh sáng
    // và chi tiết bề mặt ra đen
    if (!m.geometry.getAttribute('normal') && !m.userData.flatDone) {
      if (m.geometry.index) m.geometry = m.geometry.toNonIndexed();
      m.geometry.computeVertexNormals();
      m.userData.flatDone = true;
    }
  });
  paintHueGlb(glb);
  const plinth = hueGatePlinthStyle(glb);
  removeHueGlb(glb);
  attachHueFloating(glb);
  hideHueLandmarkStrays(glb);
  replaceHueFlags(glb);
  liftHueSigns(glb, map);
  // Biển tên đường bị cột vữa của vỏ nhà mới che mất đầu chữ → trượt dọc tường tới chỗ thấy hết
  fixHuePlates(glb);
  // Bước 3 như Hà Nội / Sài Gòn: hồ sen và hào nước thành nước phản chiếu (Cao / Cực cao; Thấp / Trung bình giữ
  // mặt nước cũ của file)
  applyLakeWater(glb, { names: ['hue-water'], deep: HUE_WATER.deep, hqOnly: true });
  fixHueDecals(glb);
  group.add(glb);
  fixGlbZFighting(glb);
  // Dãy nhà phố trước tường bắc Đại Nội: nhà chỉnh màu cùng map; cửa hàng thêm sau gradeHue (ảnh biển quán tải
  // không đồng bộ, chỉnh màu lúc ảnh chưa tải sẽ chép ra ảnh đen)
  const [rowHouses, rowShops] = buildRowHouses(DAI_NOI_HOUSES, DAI_NOI_SHOPS);
  group.add(buildNgoMon(), rowHouses);
  fixZFighting(rowHouses);
  // Chân tường Cổng gỗ dựng lại: màu đọc từ hình gốc trước khi chỉnh màu → chỉnh cùng lượt với cả map
  if (plinth) group.add(buildHueGatePlinth(plinth));
  gradeHue(group);
  group.add(rowShops);
  if (clips.length) {
    const mixer = new THREE.AnimationMixer(glb);
    for (const c of clips) mixer.clipAction(c).play();
    group.userData.mixer = mixer;
  }
  buildBackdrop(scene, 'hue', true);
  return group;
}

/** Nước Huế (hồ sen giữa map, hào nước phía tây): màu nước sâu xanh ngọc, hợp lá sen hơn xanh lam hồ Hà Nội. */
export const HUE_WATER = { deep: 0x245a50 };

/**
 * Chỉnh màu Huế cho cùng tông với Hà Nội / Sài Gòn: file map_hue.glb vàng / cát đậm (đo ảnh mức Cao: độ bão hòa
 * ~0.6, R−B ~38 so với ~0.42 và ~24 ở hai map kia) → giảm bão hòa và bớt ngả vàng.
 * sat: giữ lại bao nhiêu phần sắc độ (1 = như cũ); tint: nhân R, G, B sau khi giảm; skip: vật liệu giữ nguyên màu
 * (nước, đèn, hoa, cá — điểm nhấn nhỏ).
 */
export const HUE_GRADE = {
  sat: 0.85,
  tint: [0.99, 1, 1.02] as const,
  skip: /water|glow|lamp|lotus|petal|koi|fin|gold|collision|decal|flag/i,
};

/** Điều chỉnh một màu tuyến tính (r, g, b) theo HUE_GRADE, ghi vào out. */
export function gradeHueRGB(r: number, g: number, b: number, out: number[]) {
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b, s = HUE_GRADE.sat, t = HUE_GRADE.tint;
  out[0] = Math.min(1, (L + (r - L) * s) * t[0]);
  out[1] = Math.min(1, (L + (g - L) * s) * t[1]);
  out[2] = Math.min(1, (L + (b - L) * s) * t[2]);
  return out;
}

function gradeHueTexture(tex: THREE.Texture) {
  const img = tex.image as CanvasImageSource & { width: number; height: number };
  if (!img?.width || typeof document === 'undefined') return;
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, cv.width, cv.height), px = d.data, o = [0, 0, 0];
  // Ảnh lưu sRGB: đổi gần đúng sang tuyến tính (mũ 2.2), chỉnh, rồi đổi lại
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) lut[i] = Math.pow(i / 255, 2.2);
  for (let i = 0; i < px.length; i += 4) {
    gradeHueRGB(lut[px[i]], lut[px[i + 1]], lut[px[i + 2]], o);
    px[i] = Math.round(Math.pow(o[0], 1 / 2.2) * 255);
    px[i + 1] = Math.round(Math.pow(o[1], 1 / 2.2) * 255);
    px[i + 2] = Math.round(Math.pow(o[2], 1 / 2.2) * 255);
  }
  ctx.putImageData(d, 0, 0);
  tex.image = cv;
  tex.needsUpdate = true;
}

function gradeHue(root: THREE.Object3D) {
  const doneGeo = new WeakSet<THREE.BufferAttribute>(), doneMat = new WeakSet<THREE.Material>(), doneTex = new WeakSet<THREE.Texture>();
  const o3 = [0, 0, 0];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (mats.every((mt) => HUE_GRADE.skip.test(mt.name))) return;
    const col = m.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (col && !doneGeo.has(col)) {
      doneGeo.add(col);
      for (let i = 0; i < col.count; i++) {
        gradeHueRGB(col.getX(i), col.getY(i), col.getZ(i), o3);
        col.setXYZ(i, o3[0], o3[1], o3[2]);
      }
      col.needsUpdate = true;
    }
    for (const mt of mats as THREE.MeshStandardMaterial[]) {
      if (doneMat.has(mt) || HUE_GRADE.skip.test(mt.name)) continue;
      doneMat.add(mt);
      if (mt.color) { gradeHueRGB(mt.color.r, mt.color.g, mt.color.b, o3); mt.color.setRGB(o3[0], o3[1], o3[2]); }
      if (mt.map && !doneTex.has(mt.map)) { doneTex.add(mt.map); gradeHueTexture(mt.map); }
    }
  });
}

/**
 * Vết dán trong map_hue.glb (xuất từ buildDecals) mất thiết lập vẽ khi qua file: không ghi chiều sâu, đẩy lên trước
 * mặt tường / đất (polygonOffset), vẽ sau → bị nhấp nháy, che nhau. Đặt lại như buildDecals.
 */
function fixHueDecals(glb: THREE.Object3D) {
  const m = glb.getObjectByName('decals') as THREE.Mesh | undefined;
  if (!m?.isMesh) return;
  for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
    mt.transparent = true;
    mt.depthWrite = false;
    mt.polygonOffset = true;
    mt.polygonOffsetFactor = -4;
    mt.polygonOffsetUnits = -4;
  }
  m.renderOrder = 1;
  m.receiveShadow = true;
  m.castShadow = false;
}

/**
 * Tô lại màu mặt trên (hướng lên) theo ảnh người dùng gửi, chỗ file xuất ra lệch màu: mỗi mục là vùng (hộp thế giới),
 * màu cũ (tuyến tính, sai lệch < tol) → màu mới (sRGB hex). Chỉ đụng tam giác có pháp tuyến hướng lên trong vùng.
 */
const HUE_PAINT = [
  // Cổng bình phong (trước khu xuất phát bên Tấn công): hai cánh mái phẳng + đỉnh hai cột góc màu hồng
  { box: [-13.5, 6.0, 11.5, 13.5, 6.8, 21.5], from: [0.26, 0.22, 0.16], to: 0xe27a7a },
  { box: [-13.5, 6.0, 19.5, 13.5, 6.5, 21.5], from: [0.39, 0.36, 0.31], to: 0xe27a7a },
];

function paintHueGlb(glb: THREE.Object3D) {
  const tol = 0.02, c = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3();
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.name.startsWith('hue2_')) return;
    const geo = m.geometry, pos = geo.getAttribute('position'), col = geo.getAttribute('color'), nor = geo.getAttribute('normal');
    if (!pos || !col || !nor || geo.index) return;
    m.updateWorldMatrix(true, false);
    for (const p of HUE_PAINT) {
      c.setHex(p.to, THREE.SRGBColorSpace);
      for (let i = 0; i < pos.count; i += 3) {
        n.fromBufferAttribute(nor, i);
        if (n.y < 0.9) continue;
        let inside = true;
        for (let k = 0; k < 3 && inside; k++) {
          v.fromBufferAttribute(pos, i + k).applyMatrix4(m.matrixWorld);
          inside = v.x > p.box[0] && v.y > p.box[1] && v.z > p.box[2] && v.x < p.box[3] && v.y < p.box[4] && v.z < p.box[5]
            && Math.abs(col.getX(i + k) - p.from[0]) < tol && Math.abs(col.getY(i + k) - p.from[1]) < tol && Math.abs(col.getZ(i + k) - p.from[2]) < tol;
        }
        if (inside) for (let k = 0; k < 3; k++) col.setXYZ(i + k, c.r, c.g, c.b);
      }
    }
    col.needsUpdate = true;
  });
}

/**
 * Bỏ hình thừa trong map_hue.glb theo yêu cầu người dùng: tam giác của vật hue2_* nằm trọn trong hộp thì bị dồn về
 * một điểm (không vẽ). Không có hộp va chạm đi kèm nên không đổi lối chơi.
 */
const HUE_REMOVE: { name: string; box: number[] }[] = [
  // Ngạch đá cao 0,8 m chắn ngang lối cổng bình phong (hai đầu cổng): nhìn như vật cản nhưng đi xuyên được
  { name: 'ngạch bắc cổng bình phong', box: [-12.2, -0.05, 11.8, 12.2, 0.85, 12.02] },
  { name: 'ngạch nam cổng bình phong', box: [-12.2, -0.05, 19.95, 12.2, 0.85, 20.2] },
  // Chân tường Cổng gỗ (Đường hào): dải đá cao 0,6 m chạy liền cả bức tường hai mặt, đoạn ngang lòng cổng trông như
  // ngạch chắn mà đi xuyên được → bỏ cả dải, dựng lại phần sát tường hai bên lòng cổng (HUE_GATE_PLINTH)
  { name: 'chân tường nam Cổng gỗ', box: [-56.65, -0.05, 12.55, -45.95, 0.65, 12.77] },
  { name: 'chân tường bắc Cổng gỗ', box: [-56.65, -0.05, 11.23, -45.95, 0.65, 11.45] },
  // Gờ ngang giữa tầng (cao 3,27–3,43 m, nhô 0,14 m) đi ngang qua biển quán: bỏ những đoạn cắt chữ trên biển
  ...([
    [-64.01, 3.26, -20.02, -59.99, 3.44, -19.86], [-64.01, 3.26, 39.86, -11.94, 3.44, 40.02],
    [-46.14, 3.26, -0.01, -45.98, 3.44, 32.01], [-46.01, 3.26, 31.98, -19.99, 3.44, 32.14],
    [-20.01, 3.26, 27.98, -5.99, 3.44, 28.14], [-6.02, 3.26, 3.99, -5.86, 3.44, 8.01],
    [-6.02, 3.26, 23.99, -5.86, 3.44, 28.01], [-8.01, 3.26, 47.86, 8.01, 3.44, 48.02],
    [5.86, 3.26, 3.99, 6.02, 3.44, 8.01], [5.86, 3.26, 23.99, 6.02, 3.44, 28.01],
    [5.99, 3.26, 27.98, 20.01, 3.44, 28.14], [19.99, 3.26, 31.98, 36.01, 3.44, 32.14],
    [11.94, 3.26, 39.86, 40.01, 3.44, 40.02], [27.98, 3.26, -47.01, 28.14, 3.44, -15.99],
    [35.99, 3.26, -56.02, 50.01, 3.44, -55.86], [31.86, 3.26, -20.01, 32.02, 3.44, -7.99],
    [33.98, 3.26, -20.01, 34.14, 3.44, -15.99], [41.99, 3.26, -12.14, 60.01, 3.44, -11.98],
    [41.86, 3.26, 15.99, 42.02, 3.44, 40.01], [59.86, 3.26, -56.01, 60.02, 3.44, -15.99],
  ].map((box) => ({ name: 'gờ ngang chắn biển quán', box }))),
];

/**
 * Dời hình trong map_hue.glb (không có hộp va chạm đi kèm): tam giác hue2_* nằm trọn trong hộp được dời thêm
 * move (m). Ban công đặt thấp, chân chống chéo và sàn che nửa trên biển quán bên dưới → nâng lên trên đỉnh biển.
 */
const HUE_MOVE: { name: string; box: number[]; move: [number, number, number] }[] = [
  { name: 'ban công trên biển Chè Hẻm / Cơm Hến', box: [-6.1, 3.0, 47.0, -1.9, 4.6, 48.02], move: [0, 0.42, 0] },
  { name: 'ban công phố đông (x 50–54)', box: [49.9, 3.0, -12.95, 54.1, 4.6, -11.98], move: [0, 0.42, 0] },
];

/**
 * Đặt lại độ cao từng đỉnh hue2_* nằm trong hộp. Bệ bát giác giữa cầu đá có mặt trên 1,81 m, cao hơn mặt dốc cầu
 * ở hai đầu bệ (1,69 m) → gờ nhô lên trên lối đi; hạ mép đầu bệ xuống dưới mặt dốc để mặt bệ chìm dưới mặt cầu.
 */
const HUE_SET_Y: { name: string; box: number[]; y: number }[] = [
  { name: 'mép bắc bệ giữa cầu', box: [-4.21, 1.79, -14.21, 4.21, 1.82, -14.19], y: 1.64 },
  { name: 'mép nam bệ giữa cầu', box: [-4.21, 1.79, -5.81, 4.21, 1.82, -5.79], y: 1.64 },
];

/**
 * Phần chân tường Cổng gỗ dựng lại (đã bỏ đoạn ngang lòng cổng x −52,9…−49,7): [x0, x1, z0, z1], cao 0,6 m.
 * Cùng vật liệu đá và màu đỉnh của dải gốc trong map_hue.glb (lấy từ chính mảnh hình đó lúc dựng).
 */
const HUE_GATE_PLINTH = { h: 0.6, segs: [[-56.6, -52.9, 12.6, 12.72], [-49.7, -46, 12.6, 12.72], [-56.6, -52.9, 11.28, 11.4], [-49.7, -46, 11.28, 11.4]] };

/** Màu đỉnh của dải chân tường Cổng gỗ trong khối hue2_static_1 (đọc trước khi bỏ) và vật liệu của nó. */
function hueGatePlinthStyle(glb: THREE.Object3D): { mat: THREE.Material; color: number[] } | null {
  const m = glb.getObjectByName('hue2_static_1') as THREE.Mesh | undefined;
  if (!m?.isMesh || m.geometry.index || Array.isArray(m.material)) return null;
  const pos = m.geometry.getAttribute('position'), col = m.geometry.getAttribute('color');
  if (!col) return null;
  m.updateWorldMatrix(true, false);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    let ok = true;
    for (let k = 0; k < 3 && ok; k++) {
      v.fromBufferAttribute(pos, i + k).applyMatrix4(m.matrixWorld);
      ok = Math.abs(v.z - 12.72) < 0.01 && v.y <= 0.61;
    }
    if (ok) return { mat: m.material, color: [col.getX(i), col.getY(i), col.getZ(i)] };
  }
  return null;
}

function buildHueGatePlinth(style: { mat: THREE.Material; color: number[] }): THREE.Mesh {
  const geos = HUE_GATE_PLINTH.segs.map(([x0, x1, z0, z1]) => {
    const g = new THREE.BoxGeometry(x1 - x0, HUE_GATE_PLINTH.h, z1 - z0).toNonIndexed();
    g.translate((x0 + x1) / 2, HUE_GATE_PLINTH.h / 2, (z0 + z1) / 2);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => style.color).flat(), 3));
    g.deleteAttribute('uv');
    return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos)!, style.mat);
  mesh.name = 'hue-gate-plinth';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/**
 * Ẩn mảnh lơ lửng giữa trời ở cảnh xa của map_hue.glb (khối "landmarks": đầu đao, mái lạc khỏi công trình, hở > 1,5 m
 * so với mọi phần đứng trên đất — danh sách do scripts/hue-landmark-fix.mjs tính, src/world/hue/hueLandmarkFix.json).
 * Ẩn bằng cách dồn 3 đỉnh tam giác về một điểm (không vẽ ra gì). Đỉnh đầu ghi kèm để chắc đúng file: file .glb đổi
 * mà chưa chạy lại script thì mảnh không khớp bị bỏ qua (báo trong console), không ẩn nhầm.
 */
function hideHueLandmarkStrays(glb: THREE.Object3D) {
  type Hide = { tris: [number, number][]; first: number[] };
  const list = (HUE_LANDMARK_FIX as unknown as { mesh: string; hide: Hide[] });
  const m = glb.getObjectByName(list.mesh) as THREE.Mesh | undefined;
  if (!m?.isMesh || m.geometry.index) return;
  const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
  let skipped = 0;
  for (const h of list.hide) {
    const i0 = h.tris[0][0] * 3;
    if (i0 >= pos.count || ![pos.getX(i0), pos.getY(i0), pos.getZ(i0)].every((x, k) => Math.abs(x - h.first[k]) < 0.01)) { skipped++; continue; }
    for (const [a, b] of h.tris) for (let t = a; t <= b; t++) for (let k = 0; k < 3; k++) pos.setXYZ(t * 3 + k, pos.getX(t * 3), pos.getY(t * 3), pos.getZ(t * 3));
  }
  pos.needsUpdate = true;
  m.geometry.computeBoundingSphere();
  m.geometry.computeBoundingBox();
  if (skipped) console.warn(`map_hue.glb: ${skipped} mảnh cảnh xa lơ lửng không khớp danh sách — chạy lại node scripts/hue-landmark-fix.mjs`);
}

/**
 * Cờ trong cảnh xa của map_hue.glb (cột cờ Kỳ Đài) là khối cứng dựng thẳng: tìm theo màu đỉnh (đỏ cờ, vàng sao,
 * xám cột — màu của world/landmarks.ts), ẩn đi (dồn tam giác về một điểm) rồi dựng lại bằng buildFlags: cột nghiêng,
 * cờ bay. Vị trí, chiều cao cột, chiều dài cờ đo từ chính hình trong file.
 */
const HUE_FLAG_COL = { red: [0.701, 0.019, 0.012], star: [1, 0.73, 0], pole: [0.687, 0.687, 0.687] };
function replaceHueFlags(glb: THREE.Object3D) {
  const m = glb.getObjectByName('landmarks') as THREE.Mesh | undefined;
  if (!m?.isMesh || m.geometry.index) return;
  const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute, col = m.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (!col) return;
  const near = (i: number, c: number[]) => Math.abs(col.getX(i) - c[0]) < 0.01 && Math.abs(col.getY(i) - c[1]) < 0.01 && Math.abs(col.getZ(i) - c[2]) < 0.01;
  const red: number[] = [], star: number[] = [], pole: number[] = [];
  for (let t = 0; t < pos.count / 3; t++) {
    const i = t * 3;
    if (near(i, HUE_FLAG_COL.red)) red.push(t); else if (near(i, HUE_FLAG_COL.star)) star.push(t); else if (near(i, HUE_FLAG_COL.pole)) pole.push(t);
  }
  if (!red.length) return;
  const v = new THREE.Vector3(), rc = new THREE.Vector3();
  for (const t of red) for (let k = 0; k < 3; k++) rc.add(v.fromBufferAttribute(pos, t * 3 + k));
  rc.divideScalar(red.length * 3);
  // Cột: tam giác xám cách tâm lá cờ < 15 m (theo mặt bằng)
  const poleT = pole.filter((t) => Math.hypot(pos.getX(t * 3) - rc.x, pos.getZ(t * 3) - rc.z) < 15);
  if (!poleT.length) return;
  const pc = new THREE.Vector3(); let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
  for (const t of poleT) for (let k = 0; k < 3; k++) {
    v.fromBufferAttribute(pos, t * 3 + k); pc.add(v);
    y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x);
  }
  pc.divideScalar(poleT.length * 3);
  const out = new THREE.Vector3(rc.x - pc.x, 0, rc.z - pc.z).normalize();
  let width = 0;
  for (const t of red) for (let k = 0; k < 3; k++) width = Math.max(width, v.fromBufferAttribute(pos, t * 3 + k).sub(pc).setY(0).dot(out));
  for (const t of [...red, ...star, ...poleT]) for (let k = 0; k < 3; k++) pos.setXYZ(t * 3 + k, pos.getX(t * 3), pos.getY(t * 3), pos.getZ(t * 3));
  pos.needsUpdate = true;
  m.geometry.computeBoundingSphere();
  const spec: FlagSpec = { base: new THREE.Vector3(pc.x, y0, pc.z), height: y1 - y0, out, width, poleR: (x1 - x0) / 2 * 0.6 };
  m.updateMatrix();
  spec.base.applyMatrix4(m.matrix); spec.out.transformDirection(m.matrix);
  const flags = buildFlags([spec]);
  flags.matrixAutoUpdate = false;
  m.parent?.add(flags);
}

/**
 * Gắn lại vật lơ lửng trong map_hue.glb (danh sách do scripts/hue-float.mjs tính, src/world/hue/hueFloatFix.json):
 * mỗi vật là các đoạn tam giác [đầu, cuối] của một khối hình hue2_*, dời theo `move` (m, toạ độ thế giới) — thả
 * xuống mặt đỡ, nâng lên trần (đồ treo) hoặc áp vào vật gần nhất (tán cây). Hộp bao ghi kèm để chắc đúng vật:
 * file .glb đổi mà chưa chạy lại script thì vật lệch hộp bị bỏ qua (báo trong console), không dời nhầm.
 */
function attachHueFloating(glb: THREE.Object3D) {
  // scripts/hue-float.mjs đặt cờ này khi tính danh sách (phải đo trên hình gốc chưa dời)
  if ((globalThis as { __hueRawFloat?: boolean }).__hueRawFloat) return;
  type Fix = { mesh: string; tris: [number, number][]; min: number[]; max: number[]; move: number[] };
  // Các lượt áp lần lượt: lượt sau gắn vật tựa lên vật lượt trước vừa dời (hộp bao đo sau lượt trước)
  const passes = (HUE_FLOAT_FIX as unknown as { passes: Fix[][] }).passes;
  const v = new THREE.Vector3();
  let skipped = 0;
  for (const fixes of passes) {
  const byMesh = new Map<string, Fix[]>();
  for (const f of fixes) byMesh.set(f.mesh, [...(byMesh.get(f.mesh) ?? []), f]);
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    const list = m.isMesh ? byMesh.get(m.name) : undefined;
    if (!list) return;
    const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute, idx = m.geometry.index;
    m.updateWorldMatrix(true, false);
    const inv = new THREE.Matrix4().copy(m.matrixWorld).invert();
    for (const f of list) {
      const verts = new Set<number>();
      for (const [a, b] of f.tris) for (let t = a; t <= b; t++) for (let k = 0; k < 3; k++) verts.add(idx ? idx.getX(t * 3 + k) : t * 3 + k);
      // Đúng vật không: hộp bao khớp (sai lệch ≤ 1 cm)
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (const i of verts) {
        if (i >= pos.count) { lo[0] = NaN; break; }
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v.getComponent(k)); hi[k] = Math.max(hi[k], v.getComponent(k)); }
      }
      if (![0, 1, 2].every((k) => Math.abs(lo[k] - f.min[k]) < 0.01 && Math.abs(hi[k] - f.max[k]) < 0.01)) { skipped++; continue; }
      for (const i of verts) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        v.x += f.move[0]; v.y += f.move[1]; v.z += f.move[2];
        v.applyMatrix4(inv);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
    }
    pos.needsUpdate = true;
    m.geometry.computeBoundingSphere();
    m.geometry.computeBoundingBox();
  });
  }
  if (skipped) console.warn(`Huế: ${skipped} vật lơ lửng không khớp map_hue.glb — chạy lại node scripts/hue-float.mjs`);
}

/**
 * Chống nhấp nháy mặt trùng nhau trong hình .glb (zFight.ts). Hình .glb được giữ lại khi đổi map → chỉ sửa lần
 * đầu (lần sau mặt đã tách nhau, quét lại chỉ tốn thời gian). Vết dán bỏ qua: đã có polygonOffset riêng.
 */
function fixGlbZFighting(glb: THREE.Object3D) {
  if (glb.userData.zFixed) return;
  glb.userData.zFixed = true;
  glb.updateWorldMatrix(true, true);
  fixZFighting(glb, (m) => m.name === 'decals' || m.name.startsWith('col_'));
}

/**
 * Vật liệu "metal" của map_ha_noi.glb / map_sai_gon.glb (trang sức bạc, khung treo tường, đồ đồng, xe, lan can):
 * phần lớn ánh sáng của kim loại là phản chiếu, mà môi trường chung của cảnh chỉ 0,24 (LIGHTING) → đồ bạc sáng
 * (màu đỉnh 0,66–0,76) trong bóng râm ra xám đen. Gắn môi trường riêng (applyMetalEnv) với cường độ envIntensity,
 * bỏ lớp ảnh bề mặt kim loại (vân + che khuất làm tối thêm vật nhỏ) — người dùng 2026-12-09.
 */
export const GLB_METAL = { names: ['metal'], metalness: 0.5, roughness: 0.35, envIntensity: 0.6 };

function isGlbMetal(mt: THREE.Material) { return GLB_METAL.names.includes(mt.name); }

function tuneGlbMetal(glb: THREE.Object3D) {
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mt of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
      if (!isGlbMetal(mt) || mt.userData.metalTuned) continue;
      mt.metalness = GLB_METAL.metalness;
      mt.roughness = GLB_METAL.roughness;
      mt.userData.metalTuned = true;
    }
  });
}

/**
 * Gắn ảnh môi trường riêng cho kim loại của map: vật liệu có envMap riêng thì three dùng envMapIntensity của nó
 * thay cho scene.environmentIntensity. Gọi lại khi ảnh môi trường được nướng lại (mất ngữ cảnh WebGL).
 */
export function applyMetalEnv(root: THREE.Object3D, env: THREE.Texture) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mt of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
      if (!mt.userData.metalTuned || mt.envMap === env) continue;
      mt.envMap = env;
      mt.envMapIntensity = GLB_METAL.envIntensity;
      mt.needsUpdate = true;
    }
  });
}

/**
 * Vật trong hình .glb của Hà Nội / Sài Gòn bị xóa: cột không có hộp va chạm (người đi xuyên qua, đạn bay qua) —
 * người dùng 2026-12-09. Mỗi hộp [minX, minY, minZ, maxX, maxY, maxZ]: tam giác nằm gọn trong hộp bị xóa.
 * Tìm các cột như vậy: hình mảnh (≤ 0,8 m) cao ≥ 2,2 m đứng từ mặt đất mà không chạm hộp va chạm nào.
 */
export const GLB_REMOVE: Partial<Record<MapId, number[][]>> = {
  // Hà Nội: cột lồng chim của quán trà đá có hộp va chạm ngay trong bộ sinh map từ bản thi đấu thử (2026-12-09)
  sai_gon: [
    // Cột biển tên phố + lồng chim treo
    [-39.0, -0.05, 49.75, -38.04, 2.7, 50.25],
    // Hai cột cao 7 m đứng trơ hai bên đường
    [41.98, -0.05, -18.12, 42.22, 7.05, -17.88],
    [49.78, -0.05, -18.12, 50.02, 7.05, -17.88],
  ],
};

/** Xóa (dồn về một điểm) mọi tam giác nằm gọn trong một trong các hộp. */
function removeGlbBoxes(glb: THREE.Object3D, boxes: number[][]) {
  if (!boxes.length) return;
  const v = new THREE.Vector3();
  glb.updateMatrixWorld(true);
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !o.visible || m.name.startsWith('col_')) return;
    const pos = m.geometry.getAttribute('position');
    if (!pos) return;
    const idx = m.geometry.index;
    const inside = (i: number, b: number[]) => {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      return v.x >= b[0] && v.y >= b[1] && v.z >= b[2] && v.x <= b[3] && v.y <= b[4] && v.z <= b[5];
    };
    const n = (idx ? idx.count : pos.count) / 3;
    let hit = false;
    for (let t = 0; t < n; t++) {
      const a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      if (!boxes.some((bx) => inside(a, bx) && inside(b, bx) && inside(c, bx))) continue;
      if (idx) { idx.setX(t * 3 + 1, a); idx.setX(t * 3 + 2, a); }
      else { pos.setXYZ(b, pos.getX(a), pos.getY(a), pos.getZ(a)); pos.setXYZ(c, pos.getX(a), pos.getY(a), pos.getZ(a)); }
      hit = true;
    }
    if (hit) {
      if (idx) idx.needsUpdate = true; else pos.needsUpdate = true;
      m.geometry.computeBoundingSphere();
    }
  });
}

function removeHueGlb(glb: THREE.Object3D) {
  const v = new THREE.Vector3();
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.name.startsWith('hue2_')) return;
    const pos = m.geometry.getAttribute('position');
    if (!pos || m.geometry.index) return;
    m.updateWorldMatrix(true, false);
    const inside = (i: number, b: number[]) => {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      return v.x >= b[0] && v.y >= b[1] && v.z >= b[2] && v.x <= b[3] && v.y <= b[4] && v.z <= b[5];
    };
    let hit = false;
    const inv = new THREE.Matrix4().copy(m.matrixWorld).invert();
    for (let i = 0; i < pos.count; i += 3) {
      const all = (b: number[]) => inside(i, b) && inside(i + 1, b) && inside(i + 2, b);
      if (HUE_REMOVE.some((r) => all(r.box))) {
        pos.setXYZ(i + 1, pos.getX(i), pos.getY(i), pos.getZ(i));
        pos.setXYZ(i + 2, pos.getX(i), pos.getY(i), pos.getZ(i));
        hit = true;
        continue;
      }
      const mv = HUE_MOVE.find((r) => all(r.box));
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(pos, i + k).applyMatrix4(m.matrixWorld);
        const sy = HUE_SET_Y.find((r) => inside(i + k, r.box));
        if (!mv && !sy) continue;
        if (mv) v.add(new THREE.Vector3(...mv.move));
        if (sy) v.y = sy.y;
        v.applyMatrix4(inv);
        pos.setXYZ(i + k, v.x, v.y, v.z);
        hit = true;
      }
    }
    if (hit) { pos.needsUpdate = true; m.geometry.computeBoundingSphere(); m.geometry.computeVertexNormals(); }
  });
}

/**
 * Biển hiệu cửa hàng (vật liệu hue-shop của .glb) nằm sát mặt tiền nhà cũ; vỏ nhà mới (hue2_*) đặt lồi ra trước
 * mặt tiền đó 0,1 m nên che mất nửa trên biển → đẩy tấm biển ra trước theo hướng mặt tiền.
 */
export const HUE_SIGN_LIFT = { out: 0.16, plane: 0.04, y0: 2.82, y1: 3.9, side: 0.3 };

function liftHueSigns(glb: THREE.Object3D, map: MapData) {
  const shops = map.shops ?? [];
  if (!shops.length) return;
  const L = HUE_SIGN_LIFT, v = new THREE.Vector3();
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (!mats.some((mt) => mt.name === 'hue-shop')) return;
    const geo = m.geometry;
    if (geo.userData.signsLifted) return;
    geo.userData.signsLifted = true;
    const pos = geo.getAttribute('position');
    m.updateWorldMatrix(true, false);
    const inv = new THREE.Matrix4().copy(m.matrixWorld).invert();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      for (const s of shops) {
        const dx = v.x - s.x, dz = v.z - s.z;
        const d = dx * s.nx + dz * s.nz, lat = Math.abs(dx * -s.nz + dz * s.nx);
        if (Math.abs(d) > L.plane || lat > s.w / 2 + L.side || v.y < s.y + L.y0 || v.y > s.y + L.y1) continue;
        v.x += s.nx * L.out; v.z += s.nz * L.out;
        v.applyMatrix4(inv);
        pos.setXYZ(i, v.x, v.y, v.z);
        break;
      }
    }
    pos.needsUpdate = true;
    geo.computeBoundingSphere();
  });
}

/** skyOnly: chỉ bầu trời (bản đồ .glb đã có sẵn công trình và dãy nhà phía xa). */
function buildBackdrop(scene: THREE.Object3D, mapId: MapId, skyOnly = false) {
  const lm = skyOnly ? null : buildLandmarks(mapId);
  if (lm) scene.add(lm.mesh, lm.flags);
  // Bỏ nhà chung chung nằm trong góc nhìn tới công trình (kể cả nhà đứng chắn phía trước)
  const free = (ang: number) => !lm || lm.keepout.every((p) => {
    const d = Math.hypot(p.x, p.z);
    let diff = Math.abs(Math.atan2(p.z, p.x) - ang) % (Math.PI * 2);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    return diff > Math.atan2(p.r, d) + 0.04;
  });
  // Bầu trời: hình cầu lớn, màu theo đỉnh (chân trời vàng cam → đỉnh xanh nhạt)
  const sky = new THREE.SphereGeometry(300, 24, 12);
  const pos = sky.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const top = new THREE.Color(0x8fb3d6), mid = new THREE.Color(0xf3d6a6), low = new THREE.Color(0xf6c58e), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i) / 300;
    if (h > 0.12) c.copy(mid).lerp(top, Math.min(1, (h - 0.12) / 0.6));
    else c.copy(low).lerp(mid, Math.max(0, (h + 0.1) / 0.22));
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  sky.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const skyMesh = new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  skyMesh.renderOrder = -1;
  // Bầu trời đi theo camera (luôn nằm trong tầm vẽ)
  const skyGroup = new THREE.Group();
  skyGroup.name = 'sky';
  skyGroup.add(skyMesh);
  scene.add(skyGroup);
  // Mặt trời chiều
  const sun = new THREE.Mesh(new THREE.CircleGeometry(14, 24), new THREE.MeshBasicMaterial({ color: 0xfff1c8, fog: false }));
  sun.position.set(-190, 150, 133);
  sun.lookAt(0, 0, 0);
  sun.renderOrder = -1;
  skyGroup.add(sun);
  if (skyOnly) return;
  // Dãy nhà phía xa: 1 lệnh vẽ, màu ngả theo sương
  const geos: THREE.BufferGeometry[] = [];
  const colsB = [0xc9b79a, 0xd8c7a8, 0xb9ae9c, 0xcdb892, 0xa9a69b];
  for (let i = 0; i < 70; i++) {
    const ang = (i / 70) * Math.PI * 2 + hash(i, 3) * 0.05;
    const r = 95 + hash(i, 7) * 60;
    const w = 6 + hash(i, 11) * 14, d = 6 + hash(i, 13) * 10;
    // Huế ít nhà cao tầng: nhà phía xa thấp hơn
    const h = mapId === 'hue' ? 7 + hash(i, 17) * (hash(i, 19) < 0.15 ? 16 : 8) : 10 + hash(i, 17) * (hash(i, 19) < 0.2 ? 45 : 18);
    if (!free(ang)) continue;   // chỗ đã có công trình / mặt nước
    if (mapId === 'hue' && Math.sin(ang) * r > 60) continue;   // Huế: phía nam là sông Hương
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.rotateY(-ang);
    g.translate(Math.cos(ang) * r, h / 2, Math.sin(ang) * r);
    const col = new THREE.Color(colsB[i % colsB.length]);
    const arr = new Float32Array(g.attributes.position.count * 3);
    for (let k = 0; k < arr.length; k += 3) { arr[k] = col.r; arr[k + 1] = col.g; arr[k + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    geos.push(g);
  }
  const city = new THREE.Mesh(mergeGeometries(geos)!, new THREE.MeshLambertMaterial({ vertexColors: true }));
  scene.add(city);
  // Mặt đất phía xa (dưới dãy nhà)
  const far = new THREE.Mesh(new THREE.RingGeometry(mapId === 'hue' ? MAP_SIZE * 0.5 : MAP_SIZE * 0.6, 400, 32), new THREE.MeshLambertMaterial({ color: 0x7a7266 }));
  far.rotation.x = -Math.PI / 2;
  far.position.y = -0.05;
  scene.add(far);
}

/** Gộp mọi khối tĩnh dùng chung vật liệu thành 1 lệnh vẽ. */
function mergeStatic(group: THREE.Group, keep: THREE.Object3D) {
  group.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; cast: boolean }>();
  const remove: THREE.Object3D[] = [];
  for (const o of group.children) {
    if (o === keep || !(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || Array.isArray(o.material)) continue;
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    const b = buckets.get(o.material) ?? { geos: [], cast: false };
    b.geos.push(g);
    b.cast ||= o.castShadow;
    buckets.set(o.material, b);
    remove.push(o);
  }
  for (const o of remove) group.remove(o);
  for (const [mat, b] of buckets) {
    const merged = mergeGeometries(b.geos);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = b.cast;
    m.receiveShadow = true;
    group.add(m);
  }
}
