import * as THREE from 'three';
import { supportBelow, type AABB } from './collision';
import type { MapData, SiteId } from './mapData';

/** Vạch sơn đỏ quanh khu đặt bom: bề rộng vạch, bước lấy mẫu độ cao nền, màu. */
export const SITE_PAINT = { width: 0.3, step: 0.5, lift: 0.025, color: 0xb02a1e, reach: 0.35 };
/** Chữ khu bom sơn giữa ô viền (cả 4 bản đồ): cạnh chữ so với cạnh ngắn của khu, độ đậm sơn. */
export const SITE_LETTER = { size: 0.45, alpha: 0.85 };

/**
 * Viền sơn đỏ trên nền quanh hình chữ nhật đặt bom của từng khu (`map.bombsites`), dùng chung cho cả 3 bản đồ.
 * Vạch đi theo độ cao nền thật: mỗi đoạn ngắn lấy mặt đỡ cao nhất không quá `reach` trên nền khu (bậc thềm thấp,
 * mép đá vẫn có vạch; thùng, sạp cao hơn thì vạch nằm dưới chân, bị đồ che như sơn thật). Chỗ không có nền
 * (nước, hố) thì bỏ trống.
 */
export function buildSitePaint(map: MapData): THREE.Mesh {
  const P = SITE_PAINT, pos: number[] = [];
  const quad = (x0: number, z0: number, x1: number, z1: number, y: number) =>
    pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
  for (const s of map.sites) {
    const r = map.bombsites[s], base = map.siteCenters[s].y ?? 0, h = P.width / 2;
    const ground = (x: number, z: number) => supportBelow(map.boxes, x, base + P.reach, z, 0.05, 4);
    // Bốn cạnh, mỗi cạnh chia đoạn `step`; vạch nằm phía trong mép hình chữ nhật
    const edges: [number, number, number, number][] = [
      [r.minX, r.minZ, r.maxX, r.minZ], [r.maxX, r.minZ, r.maxX, r.maxZ],
      [r.maxX, r.maxZ, r.minX, r.maxZ], [r.minX, r.maxZ, r.minX, r.minZ],
    ];
    for (const [ax, az, bx, bz] of edges) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / P.step));
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      // pháp tuyến hướng vào trong hình chữ nhật (các cạnh đi theo chiều kim đồng hồ nhìn từ trên)
      const nx = -uz, nz = ux;
      for (let k = 0; k < n; k++) {
        const t0 = (k / n) * L, t1 = ((k + 1) / n) * L;
        const mx = ax + ux * (t0 + t1) / 2 + nx * h, mz = az + uz * (t0 + t1) / 2 + nz * h;
        const y = ground(mx, mz);
        if (!Number.isFinite(y)) continue;
        const p0x = ax + ux * t0, p0z = az + uz * t0, p1x = ax + ux * t1 + nx * P.width, p1z = az + uz * t1 + nz * P.width;
        quad(Math.min(p0x, p1x), Math.min(p0z, p1z), Math.max(p0x, p1x), Math.max(p0z, p1z), y + P.lift);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ color: P.color, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mat.name = 'site-paint';
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'site-paint';
  mesh.receiveShadow = true;
  return mesh;
}

/** Có vật cao (≥ 2 m trên nền y, tới sát nền: chòi, nhà) đứng ở (x, z). Mái cao phía trên không tính. */
function tallAt(boxes: readonly AABB[], x: number, y: number, z: number) {
  return boxes.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && b.maxY > y + 2 && b.minY < y + 0.5);
}

/** Cạnh nửa ô chữ đầy cỡ của khu (m). */
function letterHalf(map: MapData, s: SiteId) {
  const r = map.bombsites[s];
  return Math.min(r.maxX - r.minX, r.maxZ - r.minZ) * SITE_LETTER.size / 2;
}

/**
 * Chỗ sơn chữ khu `s` (tâm, độ cao nền, nửa cạnh ô chữ): giữa ô viền (`map.bombsites`), trên nền khu. Cả ô chữ phải
 * nằm trên nền trống: không thò ra hồ, kênh lọt vào ô, không nằm dưới mái / chòi. Giữa ô không đủ chỗ thì lấy chỗ đủ
 * chỗ gần giữa ô nhất; không đâu đủ cho chữ đầy cỡ thì thu nhỏ dần (khu B Hà Nội: hồ giữa khu, chữ ở dải bờ phía bắc).
 */
export function siteLetterSpot(map: MapData, s: SiteId): { x: number; y: number; z: number; h: number } {
  const r = map.bombsites[s], base = map.siteCenters[s].y ?? 0, full = letterHalf(map, s);
  // Mọi điểm dò nằm trong ô viền nới (full + 0,3) m: chỉ xét hộp chạm vùng này (bản đồ file có 10–19 nghìn hộp,
  // duyệt hết mỗi điểm dò mất ~0,4 giây mỗi khu); kết quả như duyệt hết
  const g = full + 1;
  const near = map.boxes.filter((b) => b.maxX > r.minX - g && b.minX < r.maxX + g && b.maxZ > r.minZ - g && b.minZ < r.maxZ + g);
  const ground = (x: number, z: number) => {
    const y = supportBelow(map.boxes, x, base + SITE_PAINT.reach, z, 0.05, 4);
    if (!(y >= base - 0.2)) return NaN;
    // vật cao đứng trên đó (chòi, nhà) thì không sơn chữ được; đồ thấp (thùng, thần công, chậu cây) đè lên sơn như thật
    return tallAt(near, x, y, z) ? NaN : y;
  };
  /** Nền dưới cả ô chữ tâm (x, z), nửa cạnh h: độ cao giữa ô, hoặc NaN nếu có chỗ hụt / lệch bậc / bị đè. */
  const fits = (x: number, z: number, h: number) => {
    const y0 = ground(x, z);
    if (!Number.isFinite(y0)) return NaN;
    const e = h + 0.3;   // chừa 0,3 m tới mép nước / bậc
    for (const dx of [-e, -h / 2, 0, h / 2, e]) for (const dz of [-e, -h / 2, 0, h / 2, e]) {
      const y = ground(x + dx, z + dz);
      if (!Number.isFinite(y) || Math.abs(y - y0) > 0.3) return NaN;
    }
    return y0;
  };
  const want = map.letterAt?.[s], cx = want?.x ?? (r.minX + r.maxX) / 2, cz = want?.z ?? (r.minZ + r.maxZ) / 2;
  for (const k of [1, 0.85, 0.7, 0.6, 0.5]) {
    const h = full * k;
    const y = fits(cx, cz, h);
    if (Number.isFinite(y)) return { x: cx, y, z: cz, h };
    let best: { x: number; y: number; z: number; h: number } | null = null, bd = Infinity;
    for (let x = r.minX + h; x <= r.maxX - h; x += 0.5) for (let z = r.minZ + h; z <= r.maxZ - h; z += 0.5) {
      const d = Math.hypot(x - cx, z - cz);
      if (d >= bd) continue;
      const yy = fits(x, z, h);
      if (Number.isFinite(yy)) { bd = d; best = { x, y: yy, z, h }; }
    }
    if (best) return best;
  }
  return { x: cx, y: NaN, z: cz, h: full };
}

/**
 * Hình các chữ khu (mỗi khu một ô vuông nằm trên nền, uv lấy ô thứ i trong dải chữ `buildSiteLetters` vẽ). Tách riêng
 * để kiểm tra vị trí chữ không cần canvas.
 */
export function siteLetterGeometry(map: MapData): THREE.BufferGeometry {
  const P = SITE_PAINT;
  const pos: number[] = [], uv: number[] = [];
  map.sites.forEach((s, i) => {
    const c = siteLetterSpot(map, s), y = c.y;
    if (!Number.isFinite(y)) return;
    const h = c.h, yy = y + P.lift + 0.005;
    // Chữ đọc xuôi khi đứng phía +z nhìn về −z (hướng phe Công đi vào ở các map nâng): góc dưới chữ ở +z
    const u0 = i / map.sites.length, u1 = (i + 1) / map.sites.length;
    // Người xem nhìn về −z: bên phải là +x (bản cũ đặt ngược → chữ B, C ngược gương). Dưới-trái (−x, +z),
    // dưới-phải (+x, +z), trên-phải (+x, −z), trên-trái (−x, −z); thứ tự đỉnh cho mặt hướng lên
    const BL = [c.x - h, yy, c.z + h], BR = [c.x + h, yy, c.z + h], TR = [c.x + h, yy, c.z - h], TL = [c.x - h, yy, c.z - h];
    pos.push(...BL, ...BR, ...TR, ...BL, ...TR, ...TL);
    uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Chữ khu (A, B…) sơn đỏ giữa khu đặt bom, nằm trên nền thật như vạch viền. Một lệnh vẽ cho mọi khu.
 */
export function buildSiteLetters(map: MapData): THREE.Mesh {
  const P = SITE_PAINT, L = SITE_LETTER;
  const cv = document.createElement('canvas');
  const cell = 256;
  cv.width = cell * map.sites.length; cv.height = cell;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#' + new THREE.Color(P.color).getHexString();
  g.font = `bold ${Math.round(cell * 0.9)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  map.sites.forEach((s, i) => g.fillText(s, cell * (i + 0.5), cell * 0.54));
  const geo = siteLetterGeometry(map);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity: L.alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  mat.name = 'site-letters';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'site-letters';
  mesh.receiveShadow = true;
  return mesh;
}
