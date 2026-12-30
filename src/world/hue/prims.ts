import * as THREE from 'three';

/** Màu và khối dựng cơ bản dùng chung cho công trình ở Cung Đình (điện, cổng, cầu, đồ đá). */
export const C = {
  stone: 0xb9b2a2, stoneTop: 0xcfc8b6,
  lacquer: 0x8e1f16, lacquerDark: 0x5e140e,
  gold: 0xd6a63a, goldDark: 0x9a7424,
  tile: 0xa04a2c, tileDark: 0x6e2f1c, tileRib: 0x8a3c22, tileUnder: 0x3a2a1c, lime: 0xe0d8c4,
  wood: 0x7a4a2c, woodDark: 0x4a2c1a, ivory: 0xe2d9c0, ivoryDark: 0xb8ab8c, paper: 0xecd9a8,
  door: 0x6e1a12, plaster: 0xd8c9a2,
};

/** Tô màu theo đỉnh (mặt hướng lên dùng `top`), bỏ uv để gộp được với hình khác. */
export function paint(g: THREE.BufferGeometry, side: number, top = side): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  if (!n.getAttribute('normal')) n.computeVertexNormals();
  const nor = n.getAttribute('normal'), cs = new THREE.Color(side), ct = new THREE.Color(top);
  const arr = new Float32Array(nor.count * 3);
  for (let i = 0; i < nor.count; i++) {
    const c = nor.getY(i) > 0.5 ? ct : cs;
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  n.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return n;
}

export function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, side: number, top = side) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return paint(g, side, top);
}

/**
 * Mái tứ giác: mép giọt (hình chữ nhật nửa cạnh hx × hz ở y0) lên vai mái (nửa cạnh ix × iz ở y1). ix = 0 là mái
 * có nóc chạy dọc z. Mặt trên màu ngói, thêm mặt dưới tối (nhìn từ dưới hiên lên).
 */
export function hipRoof(cx: number, cz: number, y0: number, hx: number, hz: number, y1: number, ix: number, iz: number, top: number, under: number) {
  const o = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => new THREE.Vector3(cx + x, y0, cz + z));
  const i = [[-ix, -iz], [ix, -iz], [ix, iz], [-ix, iz]].map(([x, z]) => new THREE.Vector3(cx + x, y1, cz + z));
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    // Mặt ngoài nhìn lên trên/ra ngoài: thứ tự ngược chiều kim đồng hồ nhìn từ ngoài
    tri(o[k], i[k2], o[k2]); tri(o[k], i[k], i[k2]);
  }
  if (ix > 0) { tri(i[0], i[2], i[1]); tri(i[0], i[3], i[2]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const topG = paint(g, top, top);
  // Mặt dưới mái (gầm hiên): đáy phẳng ở mép giọt, hơi dày
  const underG = box(cx - hx, y0 - 0.18, cz - hz, cx + hx, y0, cz + hz, under, under);
  // Diềm mái (viền mép giọt, ngói ống màu sẫm hơn)
  const fascia = [
    box(cx - hx - 0.05, y0 - 0.22, cz - hz - 0.05, cx + hx + 0.05, y0 + 0.06, cz - hz + 0.12, C.tileDark),
    box(cx - hx - 0.05, y0 - 0.22, cz + hz - 0.12, cx + hx + 0.05, y0 + 0.06, cz + hz + 0.05, C.tileDark),
    box(cx - hx - 0.05, y0 - 0.22, cz - hz, cx - hx + 0.12, y0 + 0.06, cz + hz, C.tileDark),
    box(cx + hx - 0.12, y0 - 0.22, cz - hz, cx + hx + 0.05, y0 + 0.06, cz + hz, C.tileDark),
  ];
  return [topG, underG, ...fascia];
}

/** Bờ (sống) mái nối hai điểm: thanh vuông màu ngói sẫm. */
export function ridgeBar(a: THREE.Vector3, b: THREE.Vector3, w: number, col: number) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.BoxGeometry(w, w, L);
  g.lookAt(d);
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2 + w * 0.3, (a.z + b.z) / 2);
  return paint(g, col, col);
}

/** Đầu đao: mũi cong vút lên ở góc mái, hướng chéo ra ngoài (dx, dz = ±1). */
export function upturn(x: number, y: number, z: number, dx: number, dz: number, len: number, col = C.tileDark) {
  // Một chuỗi thanh nối liền nhau theo đường cong p(t) = góc + hướng·len·t + lên·0,55·len·t², bắt đầu lùi vào trong
  // mép mái một đoạn (t < 0) để chân đao ăn vào góc diềm, không có khe hở nào giữa các đoạn
  const out: THREE.BufferGeometry[] = [];
  const dir = new THREE.Vector3(dx, 0, dz).normalize();
  const at = (t: number) => new THREE.Vector3(x, y - 0.08, z).addScaledVector(dir, len * t).add(new THREE.Vector3(0, 0.55 * len * Math.max(t, 0) ** 2, 0));
  const ts = [-0.25, 0.1, 0.35, 0.6, 0.82, 1];
  for (let k = 0; k < ts.length - 1; k++) out.push(ridgeBar(at(ts[k]), at(ts[k + 1]), 0.24 - k * 0.03, col));
  return out;
}
