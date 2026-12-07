import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRID, cx, cz, type MapData } from './mapData';

/**
 * Bản đồ Huế (dựng trên hình của map_pho_cho.glb):
 * - Vẽ lại ảnh biển hiệu của .glb bằng tên quán, đặc sản, tên đường của Huế. Mỗi ô giữ đúng chỗ cũ trong ảnh,
 *   và mỗi biển được chọn cho khớp với hình hàng hóa sẵn có bên trong quán (ảnh "menu" của .glb).
 * - Dây đèn lồng giăng ngang các con phố.
 */

/** Biển hiệu theo thứ tự ô trong ảnh (4 cột × 11 hàng, ô 512 × 128). null = giữ biển gốc. */
const SIGNS: ([string, string] | null)[] = [
  ['BÚN BÒ MỤ RƠI', 'Bún bò Huế gia truyền'],            // bát phở
  ['BÚN BÒ HUẾ', 'Giò heo - Chả cua - Huyết'],
  ['CƠM HẾN', 'Cơm hến - Bún hến - Bánh tráng'],         // đĩa cơm
  ['BÁNH MÌ', 'Bánh mì thịt - Chả Huế'],
  ['CÀ PHÊ MUỐI', 'Cà phê muối - Bạc xỉu'],
  ['ĐẶC SẢN HUẾ', 'Mè xửng - Tôm chua - Mắm ruốc'],      // kệ chai lọ
  null,                                                  // sửa xe máy
  null,                                                  // hớt tóc
  ['THUỐC NAM - ĐÔNG Y', 'Thuốc bắc - Cao dán'],
  ['TIỆM VÀNG KIM LONG', 'Mua bán - Cầm đồ'],
  null,                                                  // sim thẻ cào
  null,                                                  // photocopy
  ['CA HUẾ', 'Đờn ca trên sông Hương'],                  // loa + micro
  ['HOMESTAY CỐ ĐÔ', 'Gần Đại Nội - Giá rẻ'],            // giường
  ['BIA HUDA', 'Bia Huế - Mồi nhậu các loại'],
  ['LẨU HẢI SẢN', 'Hải sản Thuận An tươi sống'],         // nồi lẩu
  ['BÁNH BÈO - NẬM - LỌC', 'Đặc sản cố đô'],             // bát + đĩa
  ['MẮM RUỐC - TÔM CHUA', 'Quà Huế đóng hộp'],           // bao + chai
  null,                                                  // điện nước
  ['ÁO DÀI MAY ĐO', 'Áo dài tím Huế - Khăn vấn'],        // áo
  null,                                                  // vật liệu xây dựng
  null,                                                  // rửa xe
  null,                                                  // làm chìa khóa
  null,                                                  // giày dép
  ['TRÀ CUNG ĐÌNH', 'Trà thảo mộc - Nước sâm'],          // ly trà
  ['NƯỚC MÍA', 'Nước mía - Rau má'],
  ['BÁNH ƯỚT THỊT NƯỚNG', 'Kim Long'],                   // đĩa bánh cuốn
  ['CHÈ HẺM', 'Chè Huế 36 món'],                         // ly chè
  ['BÁNH CANH NAM PHỔ', 'Bánh canh - Bánh quẩy'],        // bát + quẩy
  null,                                                  // đồ sơn
  ['NÓN LÁ - LỤA HUẾ', 'Nón bài thơ - Áo dài'],          // quần áo treo
  ['ỐC - HẾN SÔNG HƯƠNG', 'Ốc hút - Hến xúc bánh tráng'],
  ['BÚN THỊT NƯỚNG', 'Bún nướng - Nước lèo'],            // bát
  ['BÚN HẾN', 'Hến Cồn Hến'],                            // bát
  ['NEM LỤI', 'Nem lụi Huế - Bánh tráng'],               // xiên nướng
  ['GỐM PHƯỚC TÍCH', 'Gốm cổ - Bình men lam'],           // bình gốm
  null,                                                  // đồng hồ
  null,                                                  // kính mắt
  ['BÁNH KHOÁI', 'Bánh khoái - Nước lèo'],               // bánh xèo
  null,                                                  // vé số
  null,                                                  // internet
  null,                                                  // nha khoa
];

/** Biển tên đường (8 ô 256 × 64 ở hàng y = 1664). Huế gọi hẻm là "kiệt". */
const STREETS = ['ĐƯỜNG LÊ LỢI', 'KIỆT 42', 'KIỆT CHỢ', 'ĐƯỜNG ĐINH TIÊN HOÀNG', 'KIỆT 42/7', 'ĐƯỜNG PHAN ĐÌNH PHÙNG', 'KIỆT 15', 'ĐƯỜNG TRẦN HƯNG ĐẠO'];

const FONT = "'Segoe UI', Arial, sans-serif";

function paintAtlas(g: CanvasRenderingContext2D) {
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
  // Băng rôn lớn bên trái: Chợ Đông Ba
  g.fillStyle = 'rgb(150,30,26)'; g.fillRect(16, 1424, 992, 224);
  text('CHỢ ĐÔNG BA', 512, 1515, 150, '#f0c850', 960);
  text('Mở cửa 5 giờ - 19 giờ hằng ngày', 512, 1610, 36, '#f2dcc0', 960);
  // Băng rôn bên phải: đặc sản
  g.fillStyle = 'rgb(160,32,28)'; g.fillRect(1024, 1408, 1024, 256);
  text('MÈ XỬNG - TÔM CHUA - MẮM RUỐC', 1536, 1470, 66, '#f5d750', 980);
  text('ĐẶC SẢN CỐ ĐÔ HUẾ', 1536, 1595, 84, '#f5d750', 980);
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
    tg.translate(0, 2048); tg.scale(1, -1); tg.drawImage(c, 0, 0);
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

/** Thay ảnh biển hiệu trong .glb bằng bản Huế (vật liệu 'sign' và 'decal' dùng chung ảnh này). */
export function applyHueSigns(glb: THREE.Object3D) {
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
      const sm = mt as THREE.MeshStandardMaterial;
      if ((sm.name !== 'sign' && sm.name !== 'decal') || !sm.map) continue;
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
 * Dây đèn lồng Hội An–Huế giăng ngang những con phố hẹp (2–4 ô giữa hai dãy nhà), không va chạm.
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
  for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
    if (!wall(r, c)) continue;
    // Ngang phố theo Z (từ mặt nam của nhà sang nhà đối diện)
    if (!wall(r + 1, c) && hash(c, r * 3) < 0.3) {
      let rr = r + 1;
      while (rr < GRID && !wall(rr, c)) rr++;
      const x = cx(c + 0.5) + (hash(r, c) - 0.5) * 1.5;
      if (rr < GRID && rr - r - 1 >= 2 && rr - r - 1 <= 4 && !near(x, (cz(r + 1) + cz(rr)) / 2)) string(x, cz(r + 1), x, cz(rr), r * 31 + c);
    }
    // Ngang phố theo X
    if (!wall(r, c + 1) && hash(c * 5, r) < 0.3) {
      let cc = c + 1;
      while (cc < GRID && !wall(r, cc)) cc++;
      const z = cz(r + 0.5) + (hash(c, r * 7) - 0.5) * 1.5;
      if (cc < GRID && cc - c - 1 >= 2 && cc - c - 1 <= 4 && !near((cx(c + 1) + cx(cc)) / 2, z)) string(cx(c + 1), z, cx(cc), z, c * 37 + r);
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
