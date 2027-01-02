import * as THREE from 'three';
import { buildSiteLetters, buildSitePaint } from './sitePaint';
import { fixZFighting, fixZFightingSteps } from './zFight';
import { installThinFar, markThin, markThinSteps } from './thinFar';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mapModel } from '../game/assets';
import { CELL, GRID, MAP_SIZE, ORIGIN, cx, cz, type MapData, type MapId } from './mapData';
import { bareOutside, buildOutside } from './outside';
import { COAST } from './outside/coast';
import { rimDist, type Rim } from './outside/common';
import { buildDecals } from './decals';
import { buildHueLanterns } from './hue';
import { applySignRenames } from './signRename';
import { buildGates, fictionalizeHue } from './hue/fictional';
import { buildHueMeshes, buildHueWater } from './hue/build';
import { buildHueDecor, buildRowHouses } from './hue/decor';
import { DAI_NOI_HOUSES, DAI_NOI_SHOPS } from './hue/frontage';
import { applyLakeWater } from './lakeWater';
import { buildSaPaMeshes } from './saPa/build';
import { buildCoLangMeshes, coLangReady, coLangSteps } from './coLang/build';
import { buildKheVongMeshes } from './kheVong/build';
import { buildAimRangeMeshes } from './aimRange/build';
import { buildStallUmbrellas, buildCartHandles } from './daNangScenery';
import { buildDnStairs } from './dnStairs';
import { copyGlb, houseRowSteps, moveGlb, tuckGlb, type Drop } from './fiction/glbEdit';
import { HOUSE_FILLS, HOUSE_GONE } from './maps/houseRows';
import { HOUSE_TUCKS } from './maps/houseTuck';
import { buildQuayFoot } from './maps/quayFoot';
import { cutZones } from './maps/mapCuts';
import { MAP_MOVES } from './maps/mapMoves';
import { NORTH_COPIES } from './fiction/northBeach';
import { buildStreetPalms, OLD_PALMS } from './fiction/streetPalms';
import { buildTrees, oldTree } from './trees';
import { buildPhoBien, PHO_BIEN_REMOVE, retileWalls } from './fiction/phoBien';
import { buildThuDo, THU_DO_REMOVE } from './fiction/thuDo';
import { paintShopWalls } from './fiction/shopWalls';

import { buildMarketLights } from './marketLights';
import { buildMarketRoof } from './marketRoof';
import { buildMeshFlags, type MeshFlag } from './meshFlags';
import { buildWallFlags, hiddenPoles, onPole, shownMapFlags, shownWallFlags } from './wallFlags';
import type { MapProp } from './maps/mapProps';
import { hardSoftMeshes, soft } from './hue/waterside';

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
  prepGlb(map, glb);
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
  for (const p of map.props ?? []) group.add(p.look === 'container' ? buildContainer(p) : p.look === 'kiosk' ? buildKiosk(p) : p.look === 'sacks' ? buildSacks(p) : p.look === 'flowers' ? buildFlowers(p) : buildCrateStack(p, crate));
  // Hà Nội: mặt hồ có đảo + cầu đỏ; Sài Gòn, Đà Nẵng: kênh (vật liệu "water" của .glb) thành nước thật, cùng màu và cùng
  // độ phản chiếu (người dùng 2026-12-25: nước Đà Nẵng đẹp như Hà Nội)
  if (map.id !== 'hue') applyLakeWater(glb);
  if (map.id === 'ha_noi' || map.id === 'sai_gon') group.add(...buildTrees(map.id));   // cây phố, cây chậu dựng lại
  if (map.id === 'ha_noi') group.add(buildThuDo());   // tháp hồ, cầu, cổng: hình hư cấu
  // Đà Nẵng: cầu thang chữ L (nhà 2 tầng khu B: thép gấp khúc bậc gỗ; CẦU MÁI: đợt bậc đá bên hông) thay bậc của mô hình
  if (map.id === 'da_nang') {
    const mats = new Map<string, THREE.Material>();
    glb.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m) && !mats.has(m.name)) mats.set(m.name, m); });
    group.add(...buildStreetPalms());   // dừa trong phố cùng giống dừa ngoài bãi
    group.add(buildPhoBien());           // kỳ lân, đài cá chép, tháp gạch, tượng đá: hình hư cấu
    group.add(buildStallUmbrellas());   // ô trên các sạp trái cây còn cột trơ
    group.add(buildCartHandles());      // tay cầm cho xe đẩy bán hàng
    group.add(buildDnStairs(mats.get('wood') ?? new THREE.MeshStandardMaterial({ color: 0xa0703f, roughness: 0.7 }), mats.get('sandstone') ?? null));
  }
  // Sài Gòn: tôn, khung thép, tấm lấy sáng dưới mái chợ khu B (mọi mức); đèn treo (Cao / Cực cao)
  const roof = buildMarketRoof(map.id);
  if (roof) group.add(roof);
  const foot = map.id === 'sai_gon' ? buildQuayFoot(map) : null;   // chân tường đá dọc mép kênh
  if (foot) group.add(foot);
  const lamps = buildMarketLights(map.id);
  if (lamps) group.add(lamps);
  // Vết dán đường / tường (bật ở mức Cao, Cực cao)
  // (map từ mô hình có sẵn như Đà Nẵng: không có nhóm 'Visual', cả mô hình là phần hình)
  group.add(buildDecals(map, glb.getObjectByName('Visual') ?? (map.radarFromNav ? glb : null)));
  // Cờ đỏ sao vàng tách từ mô hình: cạnh ngắn bám dọc cột, bay theo gió
  const flags = map.flags ? shownMapFlags(map.id, map.flags) : [];
  if (flags.length) group.add(buildMeshFlags(flags));
  // Hà Nội và Sài Gòn treo cờ trên cán ngắn gắn mặt tiền trong khu chơi.
  // (đang tắt: FLAGS_IN_PLAY)
  group.add(buildWallFlags(shownWallFlags(map.id)));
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

/**
 * Quầy đặc sản (MapProp look 'kiosk'): quầy gỗ có hàng bày, kệ sau cao tới nóc hộp va chạm, cột, mái sọc và biển chữ.
 * Thân (quầy + kệ) phủ đúng hộp va chạm; cột, mái, biển phía trên hộp chỉ là hình.
 */
function buildKiosk(p: MapProp): THREE.Group {
  const [x0, y0, z0] = p.min, [x1, y1, z1] = p.max;
  const [fx, fz] = p.face ?? [0, 1];
  const alongX = Math.abs(fz) >= Math.abs(fx);           // mặt quầy nhìn theo z → quầy dài theo x
  const L = alongX ? x1 - x0 : z1 - z0, D = alongX ? z1 - z0 : x1 - x0, H = y1 - y0;
  const geos: THREE.BufferGeometry[] = [];
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y, z);
    const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3);
    for (let k = 0; k < a.length; k += 3) { a[k] = c.r; a[k + 1] = c.g; a[k + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    geos.push(g);
  };
  // Khung cục bộ: dài theo x, mặt quầy hướng +z, gốc giữa đáy
  const WOOD = 0x7a4a26, DARK = 0x4a2c16, rackD = 0.4, counterH = 1.0;
  add(L - 0.04, counterH, D - rackD - 0.01, 0, counterH / 2, rackD / 2 - 0.005, WOOD);                       // quầy
  add(L - 0.04, H - 0.01, rackD, 0, (H - 0.01) / 2, -D / 2 + rackD / 2, DARK);                                 // kệ sau (tới nóc hộp)
  // Hàng bày trên quầy: mẹt kín suốt chiều dài, mỗi mẹt một đống hàng (người dùng 2026-12-20: chỗ trống thêm hàng)
  const piles = [0xd8a040, 0x9a3a28, 0x3f7a3a, 0xc8b070, 0x8a5a30, 0xb8462e, 0xe0c890];
  const n = Math.max(3, Math.round(L / 0.5));
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (i + 0.5) * L / n, w = L / n;
    add(w - 0.06, 0.06, D - rackD - 0.1, x, counterH + 0.03, rackD / 2, 0x6a5a40);           // mẹt
    add(w - 0.16, 0.12, D - rackD - 0.3, x, counterH + 0.12, rackD / 2, piles[i % piles.length]);
    add(w - 0.28, 0.08, D - rackD - 0.5, x, counterH + 0.22, rackD / 2, piles[(i + 3) % piles.length]);
  }
  // Kệ sau: các tầng ván từ quầy tới sát mái, hàng xếp kín (hũ cao, gói dẹt, chai)
  const rowH = 0.3, shelfZ = -D / 2 + rackD;
  let row = 0;
  for (let y = counterH + 0.12; y + rowH < H - 0.05; y += rowH, row++) {
    add(L - 0.14, 0.03, 0.26, 0, y, shelfZ + 0.13, WOOD);                                    // ván kệ
    for (let x = -L / 2 + 0.2, k = 0; x < L / 2 - 0.15; k++) {
      const kind = (k + row) % 3, col = piles[(k * 2 + row) % piles.length];
      if (kind === 0) { add(0.14, 0.22, 0.14, x, y + 0.125, shelfZ + 0.1, col); add(0.15, 0.03, 0.15, x, y + 0.25, shelfZ + 0.1, 0xe8e0c8); x += 0.22; }   // hũ có nắp
      else if (kind === 1) { add(0.26, 0.16, 0.08, x + 0.05, y + 0.095, shelfZ + 0.1, col); x += 0.34; }                                                  // gói dẹt
      else { for (const dx of [0, 0.09]) add(0.06, 0.24, 0.06, x + dx, y + 0.135, shelfZ + 0.1, 0x3a6a4a); x += 0.24; }                                // chai
    }
  }
  // Xâu hàng treo dưới mái, phía trước quầy (chả, bánh tráng)
  for (let x = -L / 2 + 0.35, k = 0; x < L / 2 - 0.3; x += 0.42, k++) {
    add(0.015, 0.3, 0.015, x, H - 0.17, D / 2 - 0.25, DARK);
    add(k % 2 ? 0.1 : 0.18, k % 2 ? 0.2 : 0.02, k % 2 ? 0.1 : 0.18, x, H - 0.4, D / 2 - 0.25, k % 2 ? 0x9a3a28 : 0xe6dcc0);
  }
  // Cột và mái sọc (trên hộp va chạm)
  // Kín từ chân lên mái (người dùng 2026-12-20: không hở ở giữa): mái nằm đúng nóc hộp va chạm, vách kín hai đầu,
  // kệ sau cao tới mái; mặt trước chỉ để lộ hàng bày trên kệ phía sau quầy.
  const roofY = H, over = 0.45;
  for (const sx of [-1, 1]) add(0.07, H - 0.005, D + 0.02, sx * (L / 2 - 0.025), (H - 0.005) / 2 + 0.002, 0, WOOD);
  for (const sx of [-1, 1]) add(0.06, roofY - counterH, 0.06, sx * (L / 2 - 0.05), counterH + (roofY - counterH) / 2, D / 2 - 0.05, DARK);
  const stripes = 6;
  for (let i = 0; i < stripes; i++) add(L / stripes, i % 2 ? 0.06 : 0.07, D + over + 0.04, -L / 2 + (i + 0.5) * L / stripes, roofY, over / 2, i % 2 ? 0xf2e6c8 : 0xc0302a);
  const g = mergeGeometries(geos)!;
  const yaw = Math.atan2(fx, fz);
  g.rotateY(yaw);
  g.translate((x0 + x1) / 2, y0, (z0 + z1) / 2);
  const body = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  body.castShadow = body.receiveShadow = true;
  body.name = 'map-prop';
  const group = new THREE.Group();
  group.add(body);
  // Biển chữ ở mặt trước quầy, dưới chỗ bày hàng (người dùng 2026-12-20)
  const signW = L - 0.3, signH = Math.min(0.72, counterH - 0.2);
  const cv = document.createElement('canvas');
  cv.width = 2048; cv.height = Math.round(2048 * signH / signW);
  const c2 = cv.getContext('2d')!, CW = cv.width, CH = cv.height;
  c2.fillStyle = '#b3241e'; c2.fillRect(0, 0, CW, CH);
  c2.strokeStyle = '#f0c84a'; c2.lineWidth = CH * 0.05; c2.strokeRect(CH * 0.04, CH * 0.04, CW - CH * 0.08, CH * 0.92);
  c2.fillStyle = '#f6d65a'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
  c2.font = `bold ${Math.round(CH * 0.42)}px "Segoe UI", Arial, sans-serif`; c2.fillText(p.sign ?? 'ĐẶC SẢN', CW / 2, CH * 0.38);
  c2.fillStyle = '#fff4dc'; c2.font = `bold ${Math.round(CH * 0.22)}px "Segoe UI", Arial, sans-serif`; c2.fillText((p.goods ?? []).join(' · '), CW / 2, CH * 0.76);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), new THREE.MeshLambertMaterial({ map: tex }));
  const fwd = D / 2 + 0.03;
  sign.position.set((x0 + x1) / 2 + fx * fwd, y0 + counterH / 2, (z0 + z1) / 2 + fz * fwd);
  sign.rotation.y = yaw;
  sign.name = 'kiosk-sign';
  group.add(sign);
  return group;
}

/** Chồng thùng gỗ phủ kín hộp va chạm. */
/**
 * Đống bao gạo xếp trên pallet gỗ (MapProp look 'sacks'): chỉ dựng lớp bao nhìn thấy (bốn mặt và nóc), so le từng hàng, bên trong
 * là khối lót sẫm. Bao phình tối đa đúng mặt hộp va chạm.
 */
function buildSacks(p: MapProp): THREE.Mesh {
  const [x0, y0, z0] = p.min, [x1, y1, z1] = p.max, W = x1 - x0, H = y1 - y0, D = z1 - z0, pallet = 0.14;
  const geos: THREE.BufferGeometry[] = [];
  const rnd = (n: number) => { const v = Math.sin(n * 91.7 + x0 * 13.1) * 43758.5453; return v - Math.floor(v); };
  const push = (src: THREE.BufferGeometry, x: number, y: number, z: number, c: THREE.Color) => {
    src.computeVertexNormals();
    const g = src.toNonIndexed(), a = new Float32Array(g.attributes.position.count * 3);
    g.translate(x, y, z);
    for (let k = 0; k < a.length; k += 3) { a[k] = c.r; a[k + 1] = c.g; a[k + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    geos.push(g);
  };
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number) => push(new THREE.BoxGeometry(w, h, d), x, y, z, new THREE.Color(hex));
  // Pallet: ván mặt và các đà gỗ
  block(W, 0.05, D, 0, pallet - 0.025, 0, 0x8a6a42);
  for (let i = 0, n = Math.max(2, Math.round(W / 0.9)); i <= n; i++) block(0.1, pallet - 0.05, D, -W / 2 + 0.05 + (i * (W - 0.1)) / n, (pallet - 0.05) / 2, 0, 0x6b5030);
  block(W - 0.24, H - pallet - 0.12, D - 0.24, 0, pallet + (H - pallet - 0.12) / 2, 0, 0x5d4d36);
  const rows = Math.round((H - pallet) / 0.31), h = (H - pallet) / rows, COLS = [0xc9b184, 0xbfa676, 0xd2bd94, 0xc4ab7e, 0xe2ddcd];
  let n = 0;
  for (let r = 0; r < rows; r++) {
    // Hàng chẵn bao nằm dọc, hàng lẻ quay ngang: mạch so le như xếp thật
    const nx = Math.max(1, Math.round(W / (r % 2 ? 0.58 : 0.86))), nz = Math.max(1, Math.round(D / (r % 2 ? 0.86 : 0.58))), sx = W / nx, sz = D / nz;
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      if (r < rows - 1 && i > 0 && i < nx - 1 && k > 0 && k < nz - 1) continue;
      n++;
      const g = new THREE.BoxGeometry(sx, h * 1.06, sz, 4, 2, 4), v = g.attributes.position;
      for (let q = 0; q < v.count; q++) {
        // Bo tròn cạnh: càng gần góc càng thụt vào
        const a = Math.abs(v.getX(q)) / (sx / 2), b = Math.abs(v.getY(q)) / (h * 0.53), c = Math.abs(v.getZ(q)) / (sz / 2);
        v.setXYZ(q, v.getX(q) * (1 - 0.06 * b * b - 0.05 * c ** 4), v.getY(q) * (1 - 0.2 * a ** 4 - 0.2 * c ** 4), v.getZ(q) * (1 - 0.06 * b * b - 0.05 * a ** 4));
      }
      const col = new THREE.Color(COLS[Math.floor(rnd(n) * COLS.length)]).multiplyScalar(0.9 + rnd(n + 500) * 0.14);
      push(g, -W / 2 + (i + 0.5) * sx, pallet + (r + 0.5) * h - (r === rows - 1 ? h * 0.03 : 0), -D / 2 + (k + 0.5) * sz, col);
    }
  }
  const g = mergeGeometries(geos)!;
  g.translate((x0 + x1) / 2, y0, (z0 + z1) / 2);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.castShadow = m.receiveShadow = true;
  m.name = 'map-prop';
  return m;
}

/** Sạp hoa (MapProp look 'flowers'): thùng gỗ kín đúng hộp va chạm, nan đứng, trên mặt là các xô hoa (chỉ là hình, đạn xuyên qua). */
function buildFlowers(p: MapProp): THREE.Group {
  const [x0, y0, z0] = p.min, [x1, y1, z1] = p.max, alongX = x1 - x0 >= z1 - z0, L = alongX ? x1 - x0 : z1 - z0, W = alongX ? z1 - z0 : x1 - x0, H = y1 - y0;
  const geos: THREE.BufferGeometry[] = [];
  const add = (src: THREE.BufferGeometry, x: number, y: number, z: number, hex: number, flower = false) => {
    const g = src.index ? src.toNonIndexed() : src, c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3);
    g.translate(x, y, z);
    for (let k = 0; k < a.length; k += 3) { a[k] = c.r; a[k + 1] = c.g; a[k + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    geos.push(flower ? soft(g) : g);
  };
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number) => add(new THREE.BoxGeometry(w, h, d), x, y, z, hex);
  block(L - 0.06, H - 0.06, W - 0.06, 0, (H - 0.06) / 2, 0, 0x5a3a20);
  block(L, 0.06, W, 0, H - 0.03, 0, 0x8a5c32);
  for (let i = 0, n = Math.round(L / 0.2); i < n; i++) for (const s of [-1, 1]) block(0.15, H - 0.12, 0.03, -L / 2 + (i + 0.5) * L / n, (H - 0.12) / 2 + 0.03, s * (W / 2 - 0.015), i % 2 ? 0x7a4e2a : 0x865731);
  const PETAL = [0xe8557f, 0xf2c230, 0xf4efe4, 0xd8342e, 0xe88fb0, 0xf08a2c];
  const nx = Math.round(L / 0.42), nz = Math.max(1, Math.round(W / 0.45));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = -L / 2 + (i + 0.5) * L / nx, z = -W / 2 + (k + 0.5) * W / nz, col = PETAL[(i * 2 + k * 3) % PETAL.length];
    add(new THREE.CylinderGeometry(0.15, 0.12, 0.22, 10), x, H + 0.11, z, (i + k) % 2 ? 0x6d7f86 : 0x3d6b8a, true);
    add(new THREE.SphereGeometry(0.19, 7, 5), x, H + 0.29, z, 0x3f6b34, true);
    for (let q = 0; q < 8; q++) { const a = q * 2.4 + i, d = 0.05 + 0.13 * Math.sqrt(q / 8); add(new THREE.IcosahedronGeometry(0.06, 0), x + Math.cos(a) * d, H + 0.47 - d * 0.5, z + Math.sin(a) * d, col, true); }
  }
  for (const g of geos) {
    if (!alongX) g.rotateY(Math.PI / 2);
    g.translate((x0 + x1) / 2, y0, (z0 + z1) / 2);
  }
  // Xô hoa ở lưới riêng cùng tên vật liệu với tán cây: máy soát va chạm biết đạn xuyên qua là đúng
  return hardSoftMeshes(geos, 'map-prop', 'hue-leaf');
}

function buildCrateStack(p: MapProp, mat: THREE.Material): THREE.Mesh {
  const [x0, y0, z0] = p.min, [x1, y1, z1] = p.max;
  const m = new THREE.Mesh(boxGeoWorldUV(x1 - x0, y1 - y0, z1 - z0, 1.1, 1.1), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = m.receiveShadow = true;
  m.name = 'map-prop';
  return m;
}

installThinFar();

/** Dựng toàn bộ hình của bản đồ (kể cả bầu trời, phố xa) trong một nhóm: đổi bản đồ chỉ cần gỡ nhóm này. */
export function buildMapMeshes(map: MapData, scene: THREE.Scene) {
  const root = new THREE.Group();
  root.name = 'map';
  scene.add(root);
  buildMapInto(map, root);
  markThin(root);   // thanh mảnh ở xa được nới cho khỏi nháy (bản đồ .glb đã đánh dấu sẵn ở mapPrepSteps)
  if (map.bombless) return root;   // Đấu đội: không có khu đặt bom, không sơn vạch / chữ khu
  root.add(buildSitePaint(map));   // vạch sơn đỏ quanh khu đặt bom (cả 4 bản đồ)
  root.add(buildSiteLetters(map));   // chữ khu sơn giữa ô viền (cả 4 bản đồ; mô hình không vẽ chữ)
  return root;
}

function buildMapInto(map: MapData, scene: THREE.Object3D) {
  // Huế: nhà phố dựng bằng code, di tích từ map_hue.glb
  if (map.id === 'hue') return buildHue(scene, map);
  // Sa Pa: dựng hoàn toàn bằng code (saPa/)
  if (map.id === 'sa_pa') { buildBackdrop(scene, 'sa_pa', true); scene.add(buildSaPaMeshes()); return; }
  // Di Tích Cổ (Đại Dịch): cũng dựng bằng code (coLang/)
  if (map.id === 'co_lang') { buildBackdrop(scene, 'co_lang', true); scene.add(buildCoLangMeshes()); return; }
  // Khe Vọng (Vực Đá Thức Giấc): cũng dựng bằng code (kheVong/)
  if (map.id === 'khe_vong') { buildBackdrop(scene, 'khe_vong', true); scene.add(buildKheVongMeshes()); return; }
  // Thao Trường (Khởi động): cũng dựng bằng code (aimRange/)
  if (map.id === 'truong_ban') { buildBackdrop(scene, 'truong_ban', true); scene.add(buildAimRangeMeshes()); return; }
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
 * Huế bản thi đấu v4: nhà phố, sân, vật cản dựng bằng code (world/hue/layout.ts), di tích lấy hình từ map_hue.glb
 * (hồ sen, cầu đá, bình phong, Cổng Rồng, Chợ Mái, đình, cây cảnh, hào — đã dời sẵn tới chỗ mới, màu đã chỉnh), rồi
 * đổi thành hư cấu ở hue/fictional.ts. Không tải được file thì vẫn chơi được: thiếu hình di tích, mặt nước dựng bằng code.
 * Hoạt ảnh trong file (cá koi) chạy bằng AnimationMixer gắn ở userData.mixer (game cập nhật mỗi khung).
 */
function buildHue(scene: THREE.Object3D, map: MapData) {
  const group = new THREE.Group();
  group.name = 'hue_map';
  scene.add(group);
  const { city, shops, rowShops } = hueCity ?? runAll(hueCitySteps(map)), glb = mapModel('hue');
  hueCity = null;
  group.add(city);
  if (shops) group.add(shops);
  group.add(rowShops);
  group.add(buildDecals(map, null));
  group.add(buildWallFlags(shownWallFlags('hue')));
  if (glb) {
    const mon = glb.scene;
    fictionalizeHue(mon);
    group.add(...buildTrees('hue'));   // phượng, bonsai dựng lại
    mon.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const mt of Array.isArray(m.material) ? m.material : [m.material]) delete mt.userData.surfaceDetail;
    });
    // Hồ sen, hào: nước phản chiếu ở Cao / Cực cao (Thấp / Trung bình giữ mặt nước trong của file)
    applyLakeWater(mon, { names: ['hue-water'], deep: HUE_WATER.deep, opacity: HUE_WATER.opacity, hqOnly: true });
    group.add(mon);
    fixGlbZFighting(mon);
    if (glb.animations.length) {
      const mixer = new THREE.AnimationMixer(mon);
      for (const c of glb.animations) mixer.clipAction(c).play();
      group.userData.mixer = mixer;
    }
  } else group.add(buildHueWater());
  buildBackdrop(scene, 'hue');
  return group;
}

interface HueCity { city: THREE.Group; shops: THREE.Object3D | undefined; rowShops: THREE.Object3D }
/** Nhà cửa Huế đã dựng trước từng bước ({@link mapPrepSteps}), chờ buildHue lấy. */
let hueCity: HueCity | null = null;
function runAll<T>(it: Generator<void, T, void>): T { for (;;) { const r = it.next(); if (r.done) return r.value; } }
/** Nhà cửa Huế, chia bước để dựng ở sảnh không khựng. */
function* hueCitySteps(map: MapData): Generator<void, HueCity, void> {
  const city = buildHueMeshes(map);
  yield;
  city.add(buildHueLanterns(map));
  const decor = buildHueDecor(map);
  yield;
  const shops = decor.getObjectByName('hue-shops');
  if (shops) decor.remove(shops);
  city.add(decor);
  const [rowHouses, rowShops] = buildRowHouses(DAI_NOI_HOUSES, DAI_NOI_SHOPS);
  city.add(rowHouses);
  yield;
  if (mapModel('hue')) city.add(buildGates());
  yield* fixZFightingSteps(rowHouses);
  // Cùng tông màu với di tích (file đã chỉnh sẵn); cửa hàng thêm sau (ảnh biển quán tải không đồng bộ, chỉnh màu
  // lúc ảnh chưa tải sẽ chép ra ảnh đen)
  yield* gradeHueSteps(city);
  return { city, shops, rowShops };
}

/** Nước Huế (hồ sen giữa map, hào thành phía đông): màu nước sâu xanh ngọc, hợp lá sen hơn xanh lam hồ Hà Nội. */
export const HUE_WATER = { deep: 0x245a50, opacity: 0.55 };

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

/** Mỗi bước tối đa một lưới hoặc một ảnh. */
function* gradeHueSteps(root: THREE.Object3D): Generator<void, void, void> {
  const doneGeo = new WeakSet<THREE.BufferAttribute>(), doneMat = new WeakSet<THREE.Material>(), doneTex = new WeakSet<THREE.Texture>();
  const o3 = [0, 0, 0], all: THREE.Mesh[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) all.push(o as THREE.Mesh); });
  for (const m of all) {
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (mats.every((mt) => HUE_GRADE.skip.test(mt.name))) continue;
    const col = m.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (col && !doneGeo.has(col)) {
      doneGeo.add(col);
      for (let i = 0; i < col.count; i++) {
        gradeHueRGB(col.getX(i), col.getY(i), col.getZ(i), o3);
        col.setXYZ(i, o3[0], o3[1], o3[2]);
      }
      col.needsUpdate = true;
      yield;
    }
    for (const mt of mats as THREE.MeshStandardMaterial[]) {
      if (doneMat.has(mt) || HUE_GRADE.skip.test(mt.name)) continue;
      doneMat.add(mt);
      if (mt.color) { gradeHueRGB(mt.color.r, mt.color.g, mt.color.b, o3); mt.color.setRGB(o3[0], o3[1], o3[2]); }
      if (mt.map && !doneTex.has(mt.map)) { doneTex.add(mt.map); gradeHueTexture(mt.map); yield; }
    }
  }
}


/**
 * Chống nhấp nháy mặt trùng nhau trong hình .glb (zFight.ts). Hình .glb được giữ lại khi đổi map → chỉ sửa lần
 * đầu (lần sau mặt đã tách nhau, quét lại chỉ tốn thời gian). Vết dán bỏ qua: đã có polygonOffset riêng.
 */
function fixGlbZFighting(glb: THREE.Object3D) {
  if (glb.userData.zFixed) return;
  glb.userData.zFixed = true;
  glb.updateWorldMatrix(true, true);
  fixZFighting(glb, GLB_ZSKIP);
}
const GLB_ZSKIP = (m: THREE.Mesh) => m.name === 'decals' || m.name.startsWith('col_');

/** Sửa hình .glb (Hà Nội / Sài Gòn / Đà Nẵng) trước bước chống nhấp nháy: ẩn hộp va chạm, xóa vật thừa, kim loại, đổi tên biển. Một lần mỗi hình. */
const prepGlb = (map: MapData, glb: THREE.Object3D) => runAll(prepGlbSteps(map, glb));
function* prepGlbSteps(map: MapData, glb: THREE.Object3D): Generator<void, void, void> {
  if (glb.userData.prepped) return;
  glb.userData.prepped = true;
  for (const n of ['Collision', 'Markers']) { const o = glb.getObjectByName(n); if (o) o.visible = false; }
  glb.traverse((o) => { if (o.name.startsWith('col_')) o.visible = false; });
  removeGlbBoxes(glb, GLB_REMOVE[map.id] ?? []);
  moveGlb(glb, MAP_MOVES[map.id] ?? []);   // vật dời sang chỗ khác (thùng hàng khu A Thành Phố, chậu cây Phố Biển)
  tuckGlb(glb, HOUSE_TUCKS[map.id] ?? []);   // nhà góc lùi vào cho rộng lối vào khu B Phố Biển
  if (map.id === 'ha_noi' || map.id === 'sai_gon') { const old = oldTree(map.id); removeGlbTris(glb, (a, b, c, mat, color) => old([a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z], mat, color)); }   // tán đa giác cũ
  yield;
  removeGlbPoles(glb, hiddenPoles(map.id, map.flags ?? []));
  yield;
  if (map.id === 'da_nang') removeGlbOutside(glb, COAST.rim, 0.4);   // cầu, vòng quay, núi, biển cũ quanh phố
  if (map.id === 'da_nang') {
    yield;
    retileWalls(glb);
    const more: THREE.Mesh[] = [];
    for (const c of NORTH_COPIES) { yield; more.push(...copyGlb(glb, c)); }
    for (const m of more) glb.add(m);
  }   // lan can kè nam chép sang đầu phố bắc
  if (HOUSE_FILLS[map.id]) {   // dãy nhà kéo vào sân khu A, B (Thành Phố): chép xong mới bỏ phần hình cũ bị vùi bên trong
    const rows = yield* houseRowSteps(glb, map.id);
    yield;
    removeGlbBoxes(glb, [...HOUSE_FILLS[map.id].map(({ rect: [x0, z0, x1, z1] }) => ({ zone: [x0 - 0.3, -2, z0 - 0.3, x1 - 0.05, 40, z1 + 0.3] as const })),
      ...HOUSE_GONE[map.id].map(([x0, z0, x1, z1]) => ({ zone: [x0 + 0.05, -2, z0 + 0.05, x1 - 0.05, 40, z1 + 0.3] as const }))]);
    for (const m of rows) glb.add(m);
  }
  if (map.id === 'ha_noi' || map.id === 'sai_gon') { yield; const tiles = paintShopWalls(glb); if (tiles) (glb.getObjectByName('Visual') ?? glb).attach(tiles); }   // tường trong quán: vôi sáng, gạch ốp chân
  tuneGlbMetal(glb);
  applySignRenames(map.id, glb);   // tên đường / địa danh thật → tên hư cấu
}

/**
 * Phần nặng của việc dựng hình bản đồ (0,8–2 giây CPU) làm trước, chia bước (mỗi `next()` một phần nhỏ) — dựng sẵn bản đồ
 * ở sảnh không đứng hình. Bản đồ .glb: sửa file và chống nhấp nháy; Huế: dựng nhà cửa; Di Tích Cổ: cả hình. Chạy HẾT các bước, mỗi bước trong
 * phạm vi bản đồ đó (prepareMap), rồi mới gọi buildMapMeshes (dựng hình lấy kết quả ra dùng, y hệt làm trong lúc dựng).
 * `null`: không có gì phải làm (chưa tải .glb, đã làm rồi).
 * @example const it = mapPrepSteps(map); if (it) while (!it.next().done) await nextFrame();
 */
export function mapPrepSteps(map: MapData): Generator<void, unknown, void> | null {
  if (map.id === 'hue') return hueCity ? null : (function* () { hueCity = yield* hueCitySteps(map); })();
  if (map.id === 'co_lang') return coLangReady() ? null : coLangSteps();
  const g = mapModel(map.id)?.scene;
  if (!g || g.userData.zFixed) return null;
  g.userData.zFixed = true;
  return (function* () {
    yield* prepGlbSteps(map, g);
    g.updateWorldMatrix(true, true);
    yield* fixZFightingSteps(g, GLB_ZSKIP);
    yield* markThinSteps(g);
  })();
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
  liftDarkMats(glb);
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
 * Vật liệu sẫm của Phố Biển: ảnh gỗ cửa nhà, gầm cầu kênh và ngói mái trong file chỉ phản xạ chừng 4 % ánh sáng nên khuất nắng là đen đặc.
 * Nhân màu lên cho ra nâu cánh gián, đỏ ngói; file gốc giữ nguyên. Tên → hệ số. `BOUNCE` là nắng hắt từ mặt nước, mặt sàn lên gầm cầu và
 * mặt dưới mái: chỗ nắng gần như không thấy, chỗ tối thì hết đen.
 */
const LIFT: Record<string, number> = { wood_dark: 2.4, roof_ridge: 1.8, roof: 1.3 };
const BOUNCE = new THREE.Color(0.03, 0.019, 0.012);
function liftDarkMats(glb: THREE.Object3D) {
  glb.traverse((o) => {
    const mt = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined, k = LIFT[mt?.name ?? ''];
    if (!mt || !k || mt.userData.lifted) return;
    mt.color.multiplyScalar(k); mt.emissive.copy(BOUNCE);
    mt.userData.lifted = true;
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
export const GLB_REMOVE: Partial<Record<MapId, readonly Drop[]>> = {
  ha_noi: THU_DO_REMOVE,   // tháp cũ giữa hồ, fiction/thuDo.ts dựng tháp mới
  da_nang: [...PHO_BIEN_REMOVE, ...OLD_PALMS, ...cutZones('da_nang')],   // rồng, cá, góc tháp, tượng đá: fiction/phoBien.ts dựng hình mới
  // Hà Nội: cột lồng chim của quán trà đá có hộp va chạm ngay trong bộ sinh map từ bản thi đấu thử (2026-12-09)
  // Sài Gòn: bản thi đấu v5 (2026-12-11) dựng lại toàn bộ, các hộp cũ theo bố cục trước không còn đúng chỗ
};

/** Xóa (dồn về một điểm) mọi tam giác nằm gọn trong một trong các hộp. */
function removeGlbBoxes(glb: THREE.Object3D, boxes: readonly Drop[]) {
  if (!boxes.length) return;
  const inside = (p: THREE.Vector3, { zone: b }: Drop) => p.x >= b[0] && p.y >= b[1] && p.z >= b[2] && p.x <= b[3] && p.y <= b[4] && p.z <= b[5];
  removeGlbTris(glb, (a, b, c, mat) => boxes.some((bx) => (!bx.mats || bx.mats.test(mat)) && inside(a, bx) && inside(b, bx) && inside(c, bx)));
}

/** Xóa cán của các lá cờ đã tắt khỏi hình .glb (file .glb giữ nguyên). Hộp va chạm của cán: flagPoleBoxes.json. */
function removeGlbPoles(glb: THREE.Object3D, poles: MeshFlag[]) {
  if (!poles.length) return;
  // Chia cán theo ô 4 m (mỗi cán ghi vào cả các ô quanh nó) để không phải so mọi tam giác với mọi cán
  const cell = 4, key = (x: number, z: number) => Math.round(x / cell) * 1000 + Math.round(z / cell), grid = new Map<number, MeshFlag[]>();
  for (const f of poles) for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) {
    const id = key(f.top[0] + i * cell, f.top[2] + k * cell), l = grid.get(id);
    if (l) l.push(f); else grid.set(id, [f]);
  }
  removeGlbTris(glb, (a, b, c) => !!grid.get(key(a.x, a.z))?.some((f) => onPole(f, a.x, a.y, a.z) && onPole(f, b.x, b.y, b.z) && onPole(f, c.x, c.y, c.z)));
}

/** Xóa (dồn về một điểm) mọi tam giác có tâm cách vùng chơi quá `margin` mét: cảnh ngoài nay do outside/ dựng (file .glb giữ nguyên). */
function removeGlbOutside(glb: THREE.Object3D, rim: Rim, margin: number) {
  const c = new THREE.Vector3();
  removeGlbTris(glb, (a, b, d) => { c.copy(a).add(b).add(d).divideScalar(3); return rimDist(rim, c.x, c.z) > margin; });
}

/** Xóa (dồn về một điểm) mọi tam giác mà `gone` nhận; ba đỉnh theo toạ độ thế giới, `color()`: màu đỉnh đầu. */
function removeGlbTris(glb: THREE.Object3D, gone: (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, mat: string, color: () => [number, number, number]) => boolean) {
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  glb.updateMatrixWorld(true);
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !o.visible || m.name.startsWith('col_')) return;
    const pos = m.geometry.getAttribute('position');
    if (!pos) return;
    const idx = m.geometry.index;
    const at = (v: THREE.Vector3, i: number) => v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
    const n = (idx ? idx.count : pos.count) / 3;
    const mat = (m.material as THREE.Material).name, tint = m.geometry.getAttribute('color');
    let hit = false;
    for (let t = 0; t < n; t++) {
      const a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      if (!gone(at(va, a), at(vb, b), at(vc, c), mat, () => (tint ? [tint.getX(a), tint.getY(a), tint.getZ(a)] : [0, 0, 0]))) continue;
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


/**
 * Bầu trời và cảnh ngoài vùng chơi. 4 map đặt bom có cảnh thiên nhiên riêng (outside/): Phố Biển toàn biển, Cung Đình toàn núi,
 * Ngõ Nhỏ đồng lúa, Thành Phố sông nước; không còn di tích, dãy nhà xa (người dùng 2026-12-30). Bản đồ khác tự dựng cảnh xa:
 * `skyOnly`.
 */
function buildBackdrop(scene: THREE.Object3D, mapId: MapId, skyOnly = false) {
  const outside = skyOnly ? null : buildOutside(mapId);
  if (outside) scene.add(outside);
  const bare = skyOnly ? null : bareOutside(mapId);
  if (bare) scene.add(bare);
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
