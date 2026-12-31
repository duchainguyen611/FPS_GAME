import * as THREE from 'three';

/**
 * Chữa nhiễu sọc trên súng: hai mặt cùng hướng, khác màu, nằm trùng nhau thì card không phân được mặt nào ở trước, góc nhìn nhích một chút là
 * sọc nhấp nháy. File .glb giữ nguyên; lúc tải, dời vài đỉnh của một trong hai mảnh (đa số dưới 1 mm, nhiều nhất 2 mm; riêng khe sáng Than Hồng rút ngắn 31 mm) cho hai mặt tách hẳn nhau.
 * Chạy một lần cho mỗi khẩu, không thêm việc cho mỗi khung hình. Dò lại bằng `node scripts/gun-flicker.mjs` (dùng chung bảng này).
 */

type Range = readonly [number, number];
/** Một phép dời: mọi đỉnh của vật liệu `mat` nằm trong khung. Đơn vị mm, hệ súng: +z đầu nòng, +y lên, gốc ở chỗ tay phải cầm. */
export interface ZNudge {
  mat: 'metal' | 'poly' | 'wood' | 'glass' | 'gem';
  /** Node chứa mảnh, bỏ trống là `Body`. */
  part?: 'Magazine';
  /** Khoảng cách tới mặt phẳng giữa súng (|x|): khung áp cho cả hai bên, trừ khi có `side`. */
  x?: Range; y?: Range; z?: Range;
  /** Chỉ một bên: 1 = bên trái súng (+x), −1 = bên phải. */
  side?: 1 | -1;
  /** Khoảng cách tới trục dọc súng đi qua (0, `y0`): [y0, nhỏ nhất, lớn nhất]. Để tách ống tròn lồng nhau. */
  r?: readonly [number, number, number];
  /** Dời bao nhiêu; x dương là ra phía ngoài thân ở cả hai bên. */
  by: readonly [number, number, number];
}

/** Chân chống gập dưới nòng: nắp ống thép trùng nắp đế cao su bọc ngoài → lùi nắp ống vào trong đế. */
const foot = (z: number, y: number): ZNudge => ({ mat: 'metal', x: [10, 25], y: [y - 4.5, y + 4.5], z: [z - 0.5, z + 0.1], by: [0, 0, -0.8] });
/** Mặt trước băng đạn súng lục hơi nghiêng khác mặt trước báng nên đâm qua báng ở nửa dưới → kéo chân băng lùi vào. */
const pistolMag = (bottom: number, by = -1.6): ZNudge => ({ mat: 'metal', part: 'Magazine', y: [bottom - 0.5, bottom + 1], z: [-30, -19], by: [0, 0, by] });
/** Súng lục cầm tay người thứ ba: mép trên của khung trùng 1 mm với má khoá nòng → hạ mép khung xuống dưới khoá nòng. */
const pistolFrame: ZNudge = { mat: 'poly', x: [13.4, 13.6], y: [35.9, 36.1], by: [0, -1, 0] };

export const GUN_Z_FIX: Readonly<Record<string, readonly ZNudge[]>> = {
  // Than Hồng: khe sáng bên phải chui vào dưới cửa hất vỏ → cho dừng 1,5 mm trước cửa, giữ nguyên đầu vát
  kriss_mk5: [{ mat: 'glass', side: -1, x: [19, 23], y: [69, 77], z: [50, 61], by: [0, 0, -31] }],
  kriss_dual: [{ mat: 'poly', x: [17.1, 17.3], y: [54, 73], z: [-74, -55], by: [0.4, 0, 0] }],
  barrett: [foot(690, 30), { mat: 'metal', x: [21.5, 21.65], z: [-317, -214], by: [0.4, 0, 0] }],
  m200: [foot(640, 22), { mat: 'metal', r: [55, 0, 20.7], y: [30, 80], z: [741.9, 742.1], by: [0, 0, 0.8] }],
  m240b: [foot(850, 30)],
  m240_tesla: [foot(800, 22)],
  rpk: [foot(760, 18), { mat: 'metal', x: [17.9, 18.1], z: [-405, -389], by: [0.4, 0, 0] }, { mat: 'metal', y: [3.9, 4.1], z: [232, 245], by: [0, 0.5, 0] }],
  scar_h: [{ mat: 'metal', x: [18, 20.6], y: [33, 95], z: [-128.1, -126], by: [-0.6, 0, 0] }],
  scar_l: [{ mat: 'metal', x: [18, 20.6], y: [33, 95], z: [-128.1, -126], by: [-0.6, 0, 0] }],
  // Gáy ống giảm thanh lồng trong vòng thép; đáy ốp tay trùng đáy thân
  vsk94: [{ mat: 'metal', r: [52, 0, 23.2], z: [289.9, 290.1], by: [0, 0, 0.8] }, { mat: 'poly', y: [3.9, 4.1], z: [164, 291], by: [0, -0.7, 0] }],
  gatling: [{ mat: 'metal', r: [70, 46.9, 48.4], z: [-60.1, -59.3], by: [0, 0, 0.7] }],
  ump45: [{ mat: 'poly', y: [-1, 7], z: [289.9, 290.1], by: [0, 0, 0.8] }, { mat: 'poly', y: [23, 31], z: [289.9, 290.1], by: [0, 0, 0.8] }],
  m4a1s: [{ mat: 'metal', x: [0, 11.1], y: [81, 95], z: [419, 420.1], by: [0, 0, -0.8] }],
  r8: [{ mat: 'metal', y: [-86, -80], z: [-30.1, -24], by: [0, 0, 1.6] }],
  glock18: [pistolMag(-100.3), pistolFrame],
  usp_s: [pistolMag(-100.3), pistolFrame],
  p2000: [pistolMag(-100.3), pistolFrame],
  p250: [pistolMag(-100.3), pistolFrame],
  dual_berettas: [pistolMag(-100.3), pistolFrame],
  five_seven: [pistolMag(-117.6, -1.8), pistolFrame],
  cz75: [pistolMag(-129.1, -2), pistolFrame],
  forge_crossbow: [
    { mat: 'metal', x: [4, 9.1], y: [73.5, 85.6], z: [59.9, 60.9], by: [0, 0, 0.8] },
    { mat: 'metal', x: [18.9, 19.1], y: [68.9, 69.1], z: [-61, -29], by: [-0.5, 0, 0] },
  ],
  forge_drum: [{ mat: 'poly', x: [0, 17.1], z: [205.1, 206.1], by: [0, 0, -0.8] }],
  forge_flame: [{ mat: 'gem', x: [20, 22.3], z: [-104.1, -103.9], by: [0, 0, 0.8] }, { mat: 'gem', x: [20, 22.3], y: [4, 29], z: [59.9, 60.1], by: [0, 0, 0.8] }],
  // Hai vạch sáng trong khe ray chìm dần vào ray thon ở nửa trước → nghiêng đầu vạch theo ray cho ló đều suốt chiều dài
  forge_ray: [
    { mat: 'gem', x: [3.9, 4.1], y: [81.3, 81.5], z: [689, 691], by: [0, -1.2, 0] }, { mat: 'gem', x: [3.9, 4.1], y: [50.5, 50.7], z: [689, 691], by: [0, 1.2, 0] },
    { mat: 'poly', x: [15.9, 16.1], y: [25, 107], z: [191, 227], by: [0.15, 0, 0] },
  ],
};

const inside = (v: number, r: Range | undefined) => !r || (v >= r[0] && v <= r[1]);
/** Dời điểm `p` (mét, hệ súng; sửa tại chỗ) theo luật đầu tiên khớp. Trả về true nếu có dời. */
export function zFixPoint(rules: readonly ZNudge[], mat: string, part: string, p: number[]): boolean {
  const x = p[0] * 1e3, y = p[1] * 1e3, z = p[2] * 1e3;
  for (const n of rules) {
    if (n.mat !== mat || (n.part ?? 'Body') !== part || (n.side && n.side * x < 0)) continue;
    if (!inside(Math.abs(x), n.x) || !inside(y, n.y) || !inside(z, n.z) || (n.r && !inside(Math.hypot(x, y - n.r[0]), [n.r[1], n.r[2]]))) continue;
    p[0] += n.by[0] * Math.sign(x) / 1e3; p[1] += n.by[1] / 1e3; p[2] += n.by[2] / 1e3;
    return true;
  }
  return false;
}

/** Áp bảng sửa của khẩu `file` lên mô hình vừa tải (tay người thứ ba, góc nhìn thứ nhất, thân súng mượn tay). Gọi lại không dời thêm. */
export function gunZFix(root: THREE.Object3D, file: string) {
  const rules = GUN_Z_FIX[file];
  if (!rules) return;
  const m = new THREE.Matrix4(), back = new THREE.Matrix4(), v = new THREE.Vector3(), q = [0, 0, 0];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    if (!mesh.isMesh || (o as THREE.SkinnedMesh).isSkinnedMesh || mesh.geometry.userData.zFixed) return;
    // Từ mảnh lên tới con trực tiếp của node súng (Weapon_<tên>): đó là phần (Body, Magazine…); gộp ma trận ra hệ súng
    let part: THREE.Object3D = o;
    m.identity();
    for (; ; part = part.parent) {
      part.updateMatrix();
      m.premultiply(part.matrix);
      if (!part.parent) return;
      if (part.parent.name.startsWith('Weapon_')) break;
    }
    if (part.parent!.name.endsWith('_L') || !rules.some((n) => n.mat === mesh.material.name && (n.part ?? 'Body') === part.name)) return;
    const from = mesh.geometry.getAttribute('position');
    let to: Float32Array | null = null;
    back.copy(m).invert();
    for (let i = 0; i < from.count; i++) {
      v.fromBufferAttribute(from, i).applyMatrix4(m).toArray(q);
      if (!zFixPoint(rules, mesh.material.name, part.name, q)) continue;
      // Chép ra số thực: hình nén lưu số nguyên, đỉnh nằm ở biên thì không dời ra ngoài được
      if (!to) { to = new Float32Array(from.count * 3); for (let k = 0; k < from.count; k++) v.fromBufferAttribute(from, k).toArray(to, k * 3); }
      v.fromArray(q).applyMatrix4(back).toArray(to, i * 3);
    }
    if (to) mesh.geometry.setAttribute('position', new THREE.BufferAttribute(to, 3));
    mesh.geometry.userData.zFixed = true;
  });
}
