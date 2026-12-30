import * as THREE from 'three';
import { LIGHTING } from '../game/graphics';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CELL, GRID, cx, cz, type MapData } from './mapData';

/**
 * Bản đồ Huế (dựng trên hình của map_hue.glb):
 * - Vẽ lại ảnh biển hiệu của .glb bằng tên quán, đặc sản, tên đường của Huế. Mỗi ô giữ đúng chỗ cũ trong ảnh,
 *   và mỗi biển được chọn cho khớp với hình hàng hóa sẵn có bên trong quán (ảnh "menu" của .glb).
 * - Dây đèn lồng giăng ngang các con phố.
 */

/** Biển hiệu theo thứ tự ô trong ảnh (4 cột × 11 hàng, ô 512 × 128). null = giữ biển gốc. */
const SIGNS: ([string, string] | null)[] = [
  ['BÚN BÒ ĐẦU NGÕ', 'Bún bò gia truyền'],            // bát phở
  ['BÚN BÒ', 'Giò heo - Chả cua - Huyết'],
  ['CƠM HẾN', 'Cơm hến - Bún hến - Bánh tráng'],         // đĩa cơm
  ['BÁNH MÌ', 'Bánh mì thịt - Chả'],
  ['CÀ PHÊ', 'Cà phê sữa - Bạc xỉu'],
  ['ĐẶC SẢN CỐ ĐÔ', 'Kẹo mè - Mứt gừng - Trà sen'],      // kệ chai lọ
  null,                                                  // sửa xe máy
  null,                                                  // hớt tóc
  ['THUỐC NAM - ĐÔNG Y', 'Thuốc bắc - Cao dán'],
  ['TIỆM VÀNG', 'Mua bán - Cầm đồ'],
  null,                                                  // sim thẻ cào
  null,                                                  // photocopy
  ['CA TRÊN SÔNG', 'Đờn ca - Trà - Bánh'],                  // loa + micro
  ['NHÀ TRỌ', 'Phòng sạch - Giá rẻ'],            // giường
  ['BIA TƯƠI', 'Bia lạnh - Mồi nhậu các loại'],
  ['LẨU HẢI SẢN', 'Hải sản biển tươi sống'],         // nồi lẩu
  ['BÁNH BÈO - NẬM - LỌC', 'Đặc sản cố đô'],             // bát + đĩa
  ['DƯA MÓN - TƯƠNG ỚT', 'Đồ chua nhà làm'],           // bao + chai
  null,                                                  // điện nước
  ['ÁO DÀI MAY ĐO', 'Áo dài tím - Khăn vấn'],        // áo
  null,                                                  // vật liệu xây dựng
  null,                                                  // rửa xe
  null,                                                  // làm chìa khóa
  ['GIÀY DÉP', 'Giày da - Dép quai'],                    // giày dép
  ['TRÀ SEN', 'Trà thảo mộc - Nước sâm'],          // ly trà
  ['NƯỚC MÍA', 'Nước mía - Rau má'],
  ['BÁNH ƯỚT THỊT NƯỚNG', 'Bánh ướt - Thịt nướng than'],                   // đĩa bánh cuốn
  ['CHÈ NGỌT', 'Chè đậu - Chè hạt sen'],                         // ly chè
  ['BÁNH CANH BỘT LỌC', 'Bánh canh - Bánh quẩy'],        // bát + quẩy
  null,                                                  // đồ sơn
  ['NÓN LÁ - LỤA TÍM', 'Nón lá - Áo dài'],          // quần áo treo
  ['ỐC - HẾN BẾN SÔNG', 'Ốc hút - Hến xúc bánh tráng'],
  ['BÚN THỊT NƯỚNG', 'Bún nướng - Nước lèo'],            // bát
  ['BÚN HẾN', 'Hến xúc - Nước lèo'],                            // bát
  ['NEM LỤI', 'Nem lụi - Bánh tráng'],               // xiên nướng
  ['GỐM MEN LAM', 'Gốm cổ - Bình men lam'],           // bình gốm
  null,                                                  // đồng hồ
  null,                                                  // kính mắt
  ['BÁNH KHOÁI', 'Bánh khoái - Nước lèo'],               // bánh xèo
  ['VÉ SỐ', 'Dò số mỗi chiều'],                          // vé số
  null,                                                  // internet
  null,                                                  // nha khoa
];

/** Biển tên đường (8 ô 256 × 64 ở hàng y = 1664), tên hư cấu. */
const STREETS = ['ĐƯỜNG BẾN ĐÒ', 'NGÕ SEN', 'NGÕ CHỢ', 'ĐƯỜNG HOA SEN', 'NGÕ LỤA', 'ĐƯỜNG THÀNH CỔ', 'NGÕ ĐÈN', 'ĐƯỜNG LIỄU RỦ'];

const FONT = "'Segoe UI', Arial, sans-serif";

/** Vẽ đè biển quán, băng rôn, biển tên đường kiểu Huế lên ảnh biển hiệu gốc (2048 × 2048, chưa lật). */
export function paintAtlas(g: CanvasRenderingContext2D) {
  const text = (s: string, x: number, y: number, size: number, color: string, maxW: number) => {
    g.font = `bold ${size}px ${FONT}`;
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(s, x, y, maxW);
  };
  // Biển quán: giữ màu nền của ô cũ, vẽ lại viền và chữ
  SIGNS.forEach((s, i) => {
    if (!s) return;
    const x = (i % 4) * 512, y = Math.floor(i / 4) * 128;
    const [r, gg, b] = g.getImageData(x + 14, y + 14, 1, 1).data;
    g.fillStyle = `rgb(${r},${gg},${b})`; g.fillRect(x + 9, y + 9, 494, 110);
    g.strokeStyle = '#ebe1c8'; g.lineWidth = 3; g.strokeRect(x + 7.5, y + 7.5, 497, 113);
    const red = r > 110 && gg < 60;
    text(s[0], x + 256, y + 48, s[0].length > 14 ? 50 : 60, red ? '#ffffff' : '#f5e8be', 470);
    text(s[1], x + 256, y + 102, 24, '#efe6d6', 470);
  });
  // Băng rôn lớn bên trái: tên chợ
  g.fillStyle = 'rgb(150,30,26)'; g.fillRect(16, 1424, 992, 224);
  text('CHỢ MÁI', 512, 1515, 150, '#f0c850', 960);
  text('Mở cửa 5 giờ - 19 giờ hằng ngày', 512, 1610, 36, '#f2dcc0', 960);
  // Băng rôn bên phải: đặc sản
  g.fillStyle = 'rgb(160,32,28)'; g.fillRect(1024, 1408, 1024, 256);
  text('KẸO MÈ - MỨT GỪNG - TRÀ SEN', 1536, 1470, 66, '#f5d750', 980);
  text('ĐẶC SẢN CỐ ĐÔ', 1536, 1595, 84, '#f5d750', 980);
  // Biển tên đường
  STREETS.forEach((s, i) => {
    const x = i * 256;
    g.fillStyle = 'rgb(28,74,150)'; g.fillRect(x + 6, 1670, 244, 52);
    text(s, x + 128, 1697, 32, '#fafafa', 232);
  });
}

const atlasCache = new WeakMap<object, THREE.Texture>();

/** Ảnh biển hiệu kiểu Huế, vẽ đè lên ảnh gốc của .glb (cùng bố cục nên UV giữ nguyên). */
function hueAtlas(src: THREE.Texture): THREE.Texture | null {
  const img = src.image as CanvasImageSource & { width: number; height: number };
  if (!img || img.width !== 2048 || img.height !== 2048) return null;
  const cached = atlasCache.get(img);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = c.height = 2048;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  // Ảnh có thể đã bị lật dọc lúc giải mã: góc trên trái của ảnh gốc là biển đỏ, góc dưới trái là nền đen
  const top = g.getImageData(20, 20, 1, 1).data, bottom = g.getImageData(20, 2028, 1, 1).data;
  const flipped = top[0] + top[1] + top[2] < 40 && bottom[0] > 90;
  if (flipped) {
    const t = document.createElement('canvas');
    t.width = t.height = 2048;
    const tg = t.getContext('2d', { willReadFrequently: true })!;
    tg.translate(0, 2048); tg.scale(1, -1); tg.drawImage(c, 0, 0); tg.setTransform(1, 0, 0, 1, 0, 0);
    paintAtlas(tg);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 2048, 2048);
    g.translate(0, 2048); g.scale(1, -1); g.drawImage(t, 0, 0);
  } else paintAtlas(g);
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = src.flipY;
  tex.colorSpace = src.colorSpace;
  tex.wrapS = src.wrapS; tex.wrapT = src.wrapT;
  tex.magFilter = src.magFilter; tex.minFilter = src.minFilter;
  tex.anisotropy = 8;
  tex.channel = src.channel;
  atlasCache.set(img, tex);
  return tex;
}

/**
 * Thay ảnh biển hiệu trong .glb bằng bản tên hư cấu: ảnh gốc còn tên chợ, tên đường có thật (người dùng 2026-12-30).
 * Biển chợ của bản v4 dùng vật liệu 'hue-shop'; 'sign' và 'decal' là tên của các bản cũ.
 */
export function applyHueSigns(glb: THREE.Object3D) {
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
      const sm = mt as THREE.MeshStandardMaterial;
      if (!['hue-shop', 'sign', 'decal'].includes(sm.name) || !sm.map) continue;
      const src = (sm.userData.hueSrc as THREE.Texture | undefined) ?? sm.map;
      const t = hueAtlas(src);
      if (!t) continue;
      sm.userData.hueSrc = src;
      sm.map = t;
      sm.needsUpdate = true;
    }
  });
}

/**
 * Dây đèn lồng Hội An–Huế giăng ngang những con phố hẹp (3–12 m giữa hai dãy nhà), không va chạm.
 * Tính theo mét, không theo ô: Huế v4 lưới ô 1,5 m (bản trước 4 m).
 * Một lệnh vẽ cho đèn, một cho dây; đèn hơi tự phát sáng để bloom bắt nhẹ.
 */
export function buildHueLanterns(map: MapData): THREE.Object3D {
  const group = new THREE.Group();
  group.name = 'hue-lanterns';
  const wall = (r: number, c: number) => r < 0 || c < 0 || r >= GRID || c >= GRID || map.grid[r][c] === '#';
  const hash = (a: number, b: number) => {
    let h = (a * 73856093) ^ (b * 19349663);
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const near = (x: number, z: number) => map.sites.some((s) => Math.hypot(map.siteCenters[s].x - x, map.siteCenters[s].z - z) < 5);
  const wire: THREE.Vector3[] = [];
  const lanterns: THREE.BufferGeometry[] = [];
  const COLORS = [0xd8261e, 0xe8a020, 0xc81e3c, 0xd8261e, 0x2a8a4a];
  const lantern = (x: number, y: number, z: number, col: number) => {
    const body = new THREE.SphereGeometry(0.22, 8, 6);
    body.scale(1, 1.25, 1);
    body.translate(x, y - 0.32, z);
    const capT = new THREE.CylinderGeometry(0.09, 0.12, 0.07, 6); capT.translate(x, y - 0.03, z);
    const capB = new THREE.CylinderGeometry(0.12, 0.09, 0.07, 6); capB.translate(x, y - 0.62, z);
    const tassel = new THREE.CylinderGeometry(0.015, 0.03, 0.22, 4); tassel.translate(x, y - 0.76, z);
    const parts = [body, capT, capB, tassel].map((g, i) => {
      const n = g.toNonIndexed();
      const c = new THREE.Color(i === 0 ? col : i === 3 ? 0xe8c040 : 0x2a2018);
      const arr = new Float32Array(n.attributes.position.count * 3);
      for (let k = 0; k < arr.length; k += 3) { arr[k] = c.r; arr[k + 1] = c.g; arr[k + 2] = c.b; }
      n.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      n.deleteAttribute('uv');
      return n;
    });
    lanterns.push(mergeGeometries(parts)!);
  };
  // Nhà: khối 'wall' lớn và cao (cây, cột điện, cổng cũng là 'wall' nhưng nhỏ)
  const isHouse = (b: { kind: string; minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number }) =>
    b.kind === 'wall' && (b.maxX - b.minX) * (b.maxZ - b.minZ) > 12 && b.maxY - b.minY > 6;
  const houses = map.shapes.filter(isHouse);
  const inside = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
  /** Có tường nhà đặc (không tính hốc lõm, ban công) tại điểm (x, y, z)? */
  const solid = (x: number, y: number, z: number) => houses.some((h) => inside(h, x, z) && y <= h.maxY)
    && map.boxes.some((b) => !b.noShot && b.kind === 'wall' && inside(b, x, z) && y >= b.minY && y <= b.maxY);
  /** Đầu dây: từ mép ô dò vào trong (dx, dz) tới khi chạm tường đặc ở độ cao y (nhà có ban công / cửa hàng thụt vào). */
  const anchor = (x: number, z: number, dx: number, dz: number, y: number): [number, number] | null => {
    for (let t = -0.2; t <= 3; t += 0.1) if (solid(x + dx * t, y, z + dz * t)) return [x + dx * t, z + dz * t];
    return null;
  };
  /** Dây đi qua cây, mái sạp, cột… cao tới gần dây thì bỏ (tránh đèn cắm vào vật). */
  const blocked = (x0: number, z0: number, x1: number, z1: number, y: number) => map.shapes.some((b) => {
    if (isHouse(b) || b.kind === 'boundary' || b.maxY < y - 1.6) return false;
    for (let t = 0.1; t < 0.9; t += 0.05) {
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      if (x > b.minX - 0.4 && x < b.maxX + 0.4 && z > b.minZ - 0.4 && z < b.maxZ + 0.4) return true;
    }
    return false;
  });
  const string = (ax: number, az: number, bx: number, bz: number, seed: number) => {
    const N = 10, y = 5.4 + hash(seed, 3) * 0.6, sag = 0.7;
    const L0 = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L0, uz = (bz - az) / L0;
    const a = anchor(ax, az, -ux, -uz, y), b = anchor(bx, bz, ux, uz, y);
    if (!a || !b || blocked(a[0], a[1], b[0], b[1], y - sag)) return;
    const [x0, z0] = a, [x1, z1] = b;
    const pt = (t: number) => new THREE.Vector3(x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * sag, z0 + (z1 - z0) * t);
    for (let i = 0; i < N; i++) wire.push(pt(i / N), pt((i + 1) / N));
    const L = Math.hypot(x1 - x0, z1 - z0), count = Math.max(2, Math.floor(L / 1.6));
    for (let i = 1; i < count; i++) {
      const p = pt(i / count);
      lantern(p.x, p.y, p.z, COLORS[Math.floor(hash(seed + i, 11) * COLORS.length)]);
    }
  };
  /** Bề rộng phố cho phép (m) và xác suất mỗi ô — giữ mật độ dây theo mét như lưới 4 m cũ. */
  const wide = (cells: number) => cells * CELL >= 3 && cells * CELL <= 12;
  const P = 0.3 * CELL / 4;
  for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
    if (!wall(r, c)) continue;
    // Ngang phố theo Z (từ mặt nam của nhà sang nhà đối diện)
    if (!wall(r + 1, c) && hash(c, r * 3) < P) {
      let rr = r + 1;
      while (rr < GRID && !wall(rr, c)) rr++;
      const x = cx(c + 0.5) + (hash(r, c) - 0.5) * 1.5;
      if (rr < GRID && wide(rr - r - 1) && !near(x, (cz(r + 1) + cz(rr)) / 2)) string(x, cz(r + 1), x, cz(rr), r * 31 + c);
    }
    // Ngang phố theo X
    if (!wall(r, c + 1) && hash(c * 5, r) < P) {
      let cc = c + 1;
      while (cc < GRID && !wall(r, cc)) cc++;
      const z = cz(r + 0.5) + (hash(c, r * 7) - 0.5) * 1.5;
      if (cc < GRID && wide(cc - c - 1) && !near((cx(c + 1) + cx(cc)) / 2, z)) string(cx(c + 1), z, cx(cc), z, c * 37 + r);
    }
  }
  if (lanterns.length) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xff7a30, emissiveIntensity: 0.35 });
    const mesh = new THREE.Mesh(mergeGeometries(lanterns)!, mat);
    mesh.castShadow = true;
    group.add(mesh);
  }
  if (wire.length) group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: 0x1a1410 })));
  return group;
}

// ───────────────────────────── đài phun nước giữa công viên ─────────────────────────────
// Hình bồn và trụ có sẵn trong .glb: bồn tâm (0, 0), mặt nước cao ~0,65 m, bán kính ~1,95 m; trụ giữa bán kính
// 0,35 m, đỉnh cao 1,8 m. Ở đây chỉ thêm phần nước động, tính hoàn toàn trong shader theo thời gian (không cần
// vòng lặp của game): tia nước phun từ đỉnh trụ tỏa ra bốn phía rơi xuống bồn, cột nước nhỏ vọt thẳng lên giữa,
// bọt bắn lên chỗ nước rơi, gợn sóng và bọt trắng trên mặt bồn. Không có hộp va chạm: đạn, người đi xuyên qua.
const FOUNTAIN = { x: 0, z: 0, top: 1.8, colR: 0.35, water: 0.655, basinR: 1.9 };

const DROP_VS = `
uniform float uTime, uViewH;
attribute vec4 aSeed;          // x: góc, y: lệch pha, z: tốc độ ngang (0..1), w: loại (0 tia, 1 cột giữa, 2 bọt)
varying float vAlpha;
const float G = 9.8;
void main() {
  float ang = aSeed.x, kind = aSeed.w;
  vec3 p; float life;
  if (kind < 0.5) {
    // Tia tỏa: bắn từ mép đỉnh trụ, hơi chếch lên, rơi xuống mặt bồn
    float vh = mix(1.25, 1.7, aSeed.z), vy = mix(1.7, 2.2, aSeed.z);
    float h0 = ${FOUNTAIN.top.toFixed(2)} + 0.06, drop = h0 - ${FOUNTAIN.water.toFixed(3)};
    float tl = (vy + sqrt(vy * vy + 2.0 * G * drop)) / G;
    float t = fract(uTime / tl + aSeed.y) * tl;
    float r = ${FOUNTAIN.colR.toFixed(2)} * 0.7 + vh * t;
    p = vec3(cos(ang) * r, h0 + vy * t - 0.5 * G * t * t, sin(ang) * r);
    life = t / tl;
    vAlpha = 0.75 * smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.92, 1.0, life));
  } else if (kind < 1.5) {
    // Cột nước giữa: vọt thẳng lên ~0,9 m rồi rơi lại đỉnh trụ
    float vy = mix(3.6, 4.3, aSeed.z), tl = 2.0 * vy / G;
    float t = fract(uTime / tl + aSeed.y) * tl;
    float rr = 0.03 + 0.11 * t / tl;
    p = vec3(cos(ang) * rr, ${FOUNTAIN.top.toFixed(2)} + 0.05 + vy * t - 0.5 * G * t * t, sin(ang) * rr);
    life = t / tl;
    vAlpha = 0.65 * (1.0 - smoothstep(0.85, 1.0, life));
  } else {
    // Bọt bắn lên chỗ tia nước rơi xuống
    float tl = 0.32, t = fract(uTime / tl + aSeed.y) * tl;
    float r = mix(1.33, 1.78, aSeed.z) + 0.25 * t;
    p = vec3(cos(ang) * r, ${FOUNTAIN.water.toFixed(3)} + 1.6 * t - 0.5 * G * t * t, sin(ang) * r);
    life = t / tl;
    vAlpha = 0.55 * (1.0 - life);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = kind > 1.5 ? 0.035 : kind > 0.5 ? 0.055 : 0.06;
  gl_PointSize = clamp(size * projectionMatrix[1][1] * uViewH * 0.5 / -mv.z, 1.0, 28.0);
}`;
const DROP_FS = `
varying float vAlpha;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  if (d > 1.0) discard;
  gl_FragColor = vec4(mix(vec3(0.93, 0.98, 1.0), vec3(0.62, 0.8, 0.9), d), vAlpha * (1.0 - d * 0.6));
}`;
const RIPPLE_VS = `
varying vec2 vP;
void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RIPPLE_FS = `
uniform float uTime;
varying vec2 vP;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vP), a = atan(vP.y, vP.x);
  // Vòng bọt chỗ tia nước rơi, chập chờn theo góc và thời gian
  float band = smoothstep(0.28, 0.0, abs(r - 1.55));
  float foam = band * smoothstep(0.35, 0.8, n(vec2(a * 9.0, r * 6.0 - uTime * 3.0)) * 0.7 + n(vec2(a * 23.0 + uTime * 2.0, r * 14.0)) * 0.5);
  // Gợn sóng lan ra từ vòng nước rơi (cả vào trong lẫn ra ngoài) và quanh chân trụ
  float w1 = sin((abs(r - 1.55) - uTime * 0.45) * 38.0 + n(vec2(a * 5.0, uTime)) * 3.0);
  float w2 = sin((r - uTime * 0.3) * 30.0);
  float rip = smoothstep(0.75, 1.0, w1) * 0.35 * (1.0 - smoothstep(0.0, 0.9, abs(r - 1.55)))
            + smoothstep(0.8, 1.0, w2) * 0.25 * (1.0 - smoothstep(0.35, 0.9, r));
  float edge = 1.0 - smoothstep(${(FOUNTAIN.basinR - 0.08).toFixed(2)}, ${FOUNTAIN.basinR.toFixed(2)}, r);
  float alpha = clamp(foam * 0.8 + rip, 0.0, 0.85) * edge * step(${FOUNTAIN.colR.toFixed(2)}, r);
  gl_FragColor = vec4(vec3(0.9, 0.97, 1.0), alpha);
}`;

// Mặt nước bồn (đồ họa Cao / Cực cao): phản chiếu trời theo Fresnel (nhìn xiên sáng như gương, nhìn thẳng thấy
// nước sẫm), gợn sóng nhỏ theo gió và vòng sóng lan từ chỗ tia nước rơi, ánh nắng lấp lánh. Tính hết trong shader.
const WATER_VS = `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const WATER_FS = `
uniform float uTime;
uniform vec3 uSun, uDeep, uHorizon, uZenith, uSunCol, uStreet;
uniform vec2 uCenter;
varying vec3 vW;
void main() {
  vec2 p = vW.xz - uCenter;
  float r = max(length(p), 1e-3), t = uTime;
  vec2 dir = p / r;
  // Độ dốc mặt nước: vài sóng gió chéo nhau + sóng tròn lan ra / vào từ vòng nước rơi + quanh chân trụ
  vec2 g = vec2(0.0);
  g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 9.0 + t * 2.1) * 0.035;
  g += vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 13.0 + t * 2.7) * 0.025;
  g += vec2(0.2, -0.98) * cos(dot(p, vec2(0.2, -0.98)) * 21.0 + t * 3.3) * 0.015;
  float dr = r - ${FOUNTAIN.basinR.toFixed(2)} * 0.815;
  g += dir * sign(dr) * cos(abs(dr) * 34.0 - t * 9.0) * 0.07 * exp(-abs(dr) * 2.2);
  g += dir * cos(r * 30.0 - t * 7.0) * 0.04 * exp(-r * 2.5);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 v = normalize(cameraPosition - vW);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 rd = reflect(-v, n);
  // Thứ phản chiếu: sát chân trời là nhà phố quanh công viên (tối, ấm), cao hơn là trời
  vec3 sky = mix(uHorizon, uZenith, clamp((rd.y - 0.25) * 1.6, 0.0, 1.0));
  vec3 refl = mix(uStreet, sky, smoothstep(0.12, 0.35, rd.y));
  vec3 col = mix(uDeep, refl, clamp(fres, 0.0, 0.8));
  col += uSunCol * pow(max(dot(rd, uSun), 0.0), 350.0) * 5.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Đài phun nước động giữa công viên Huế. */
export function buildHueFountain(): THREE.Object3D {
  const g = new THREE.Group();
  g.name = 'hue_fountain';
  g.position.set(FOUNTAIN.x, 0, FOUNTAIN.z);
  const time = { value: 0 }, viewH = { value: 720 };
  const _v = new THREE.Vector2();
  const tick = (r: THREE.WebGLRenderer) => { time.value = performance.now() / 1000; viewH.value = r.getDrawingBufferSize(_v).y; };

  // Giọt nước
  const JETS = 16, PER_JET = 110, CENTER = 220, SPLASH = 320;
  const seeds: number[] = [];
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let j = 0; j < JETS; j++) for (let i = 0; i < PER_JET; i++) {
    const v = rnd();
    seeds.push((j / JETS) * Math.PI * 2 + (rnd() - 0.5) * 0.06, i / PER_JET + rnd() * 0.02, v, 0);
  }
  for (let i = 0; i < CENTER; i++) seeds.push(rnd() * Math.PI * 2, rnd(), rnd(), 1);
  for (let i = 0; i < SPLASH; i++) {
    const j = Math.floor(rnd() * JETS);
    seeds.push((j / JETS) * Math.PI * 2 + (rnd() - 0.5) * 0.25, rnd(), rnd(), 2);
  }
  const n = seeds.length / 4;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(seeds), 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 2.6);
  const drops = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uTime: time, uViewH: viewH }, vertexShader: DROP_VS, fragmentShader: DROP_FS,
    transparent: true, depthWrite: false,
  }));
  drops.renderOrder = 2;
  drops.onBeforeRender = (r) => tick(r);
  g.add(drops);

  // Gợn sóng, bọt trên mặt bồn
  // Đĩa nằm trong mặt x–y rồi xoay nằm ngang: shader đọc tọa độ mặt bằng qua position.xy
  const flat = new THREE.CircleGeometry(FOUNTAIN.basinR, 48);
  const ripple = new THREE.Mesh(flat, new THREE.ShaderMaterial({
    uniforms: { uTime: time }, vertexShader: RIPPLE_VS, fragmentShader: RIPPLE_FS,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  ripple.rotation.x = -Math.PI / 2;
  ripple.position.y = FOUNTAIN.water + 0.004;
  ripple.renderOrder = 1;
  ripple.onBeforeRender = (r) => tick(r);
  g.add(ripple);

  // Mặt nước phản chiếu (chỉ mức Cao / Cực cao: game bật / tắt các vật có userData.hq), nằm dưới lớp bọt
  const water = new THREE.Mesh(new THREE.CircleGeometry(FOUNTAIN.basinR - 0.02, 48), new THREE.ShaderMaterial({
    uniforms: {
      uTime: time, uCenter: { value: new THREE.Vector2(FOUNTAIN.x, FOUNTAIN.z) },
      uSun: { value: new THREE.Vector3(...LIGHTING.sunPosition).normalize() },
      uDeep: { value: new THREE.Color(0x1d3a3a) }, uHorizon: { value: new THREE.Color(0xf3d6a6) },
      uZenith: { value: new THREE.Color(0x6f9ccc) }, uSunCol: { value: new THREE.Color(0xffe2b0) },
      uStreet: { value: new THREE.Color(0x5c5246) },
    },
    vertexShader: WATER_VS, fragmentShader: WATER_FS,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  water.name = 'fountain_water';
  water.userData.hq = true;
  water.rotation.x = -Math.PI / 2;
  water.position.y = FOUNTAIN.water + 0.002;
  water.onBeforeRender = (r) => tick(r);
  g.add(water);
  return g;
}
