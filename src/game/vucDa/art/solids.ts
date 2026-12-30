import * as THREE from 'three';
import { Sculpt } from '../sculpt';

/**
 * Khối đặc của chiêu: đá văng, gai băng, bia mộ, lông vũ, vảy, cột vàng, bánh lửa, khúc thân rắn…
 * Cỡ đơn vị: gốc ở chân (y = 0) với thứ mọc từ đất, ở tâm với thứ bay. Màu do từng bản chọn; lưới chỉ mang độ đậm nhạt.
 */
export type SolidKind = 'rock' | 'crystal' | 'blade' | 'slab' | 'feather' | 'scale' | 'column' | 'tower' | 'brick' | 'fang' | 'coil' | 'link' | 'wheel' | 'mirror' | 'arrow' | 'lotus' | 'petal' | 'nade' | 'keg' | 'leaf' | 'plate' | 'mag' | 'hammer';
const W = 0xffffff, G = 0xc4c4c4, D = 0x7c7c7c, K = 0x3c3c3c;
const cone = (r: number, h: number, seg: number) => new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0);
const geo = (s: Sculpt) => s.mesh(new THREE.MeshBasicMaterial()).geometry;

export const SOLIDS: Record<SolidKind, { max: number; shadow?: boolean; build(): THREE.BufferGeometry }> = {
  rock: { max: 190, shadow: true, build: () => geo(new Sculpt().lump(W, [0, 0, 0], [1, 0.82, 0.92], [0.4, 0.2, 0], 0.26, 1)) },
  /** Cụm tinh thể: một ngọn chính, ba ngọn phụ xoè. */
  crystal: { max: 140, shadow: true, build: () => geo(new Sculpt().add(cone(0.2, 1, 6), W, [0, -0.04, 0]).add(cone(0.13, 0.62, 5), G, [0.14, -0.04, 0.05], [0.1, 0.5, -0.42]).add(cone(0.12, 0.52, 5), G, [-0.13, -0.04, 0.07], [0.25, 0, 0.5]).add(cone(0.11, 0.44, 5), D, [0.02, -0.04, -0.14], [-0.5, 0, 0.05])) },
  /** Lưỡi đá dẹt nhọn: vây lợn, nanh đá, mảnh gương. */
  blade: { max: 70, shadow: true, build: () => geo(new Sculpt().shard(W, 0.42, 1, 0.13, [0, -0.04, 0], [0, 0, 0]).shard(G, 0.22, 0.55, 0.1, [0.2, -0.04, 0.04], [0, 0.3, -0.3])) },
  /** Bia mộ đỉnh tròn, chữ khắc lõm. */
  slab: { max: 8, shadow: true, build: () => geo(new Sculpt().box(W, 0.6, 0.78, 0.15, [0, 0.39, 0]).add(new THREE.CylinderGeometry(0.3, 0.3, 0.15, 18, 1, false, 0, Math.PI), W, [0, 0.78, 0], [Math.PI / 2, Math.PI / 2, 0]).box(D, 0.76, 0.1, 0.28, [0, 0.05, 0]).box(K, 0.05, 0.5, 0.02, [0, 0.5, 0.075]).box(K, 0.26, 0.045, 0.02, [0, 0.66, 0.075]).box(K, 0.2, 0.045, 0.02, [0, 0.46, 0.075]).box(K, 0.28, 0.045, 0.02, [0, 0.3, 0.075])) },
  /** Lông vũ thép: mũi về −Z, sống ở giữa. */
  feather: { max: 120, build: () => geo(new Sculpt().add(blade2(0.15, 1), W).box(K, 0.018, 0.026, 1.06, [0, 0.004, 0.03]).add(blade2(0.09, 0.42), D, [0, 0.008, -0.3])) },
  /** Vảy rồng cong hình khiên, mũi về −Z. */
  scale: { max: 72, shadow: true, build: () => geo(new Sculpt().add(new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, 0.95).translate(0, -0.72, 0).scale(0.52, 0.55, 0.78), W).add(cone(0.16, 0.55, 4).rotateX(-Math.PI / 2), G, [0, -0.02, -0.52]).box(D, 0.05, 0.08, 0.9, [0, 0.13, -0.05])) },
  /** Cột đại có đai: tâm giữa, dọc trục Y, cao 1. */
  column: { max: 16, shadow: true, build: () => geo(new Sculpt().cyl(D, 0.1, 0.1, 1, [0, 0, 0], undefined, 14).cyl(W, 0.125, 0.125, 0.1, [0, 0.45, 0], undefined, 14).cyl(W, 0.125, 0.125, 0.1, [0, -0.45, 0], undefined, 14).cyl(W, 0.115, 0.115, 0.05, [0, 0.2, 0], undefined, 14).cyl(W, 0.115, 0.115, 0.05, [0, -0.2, 0], undefined, 14).ring(W, 0.12, 0.018, [0, 0, 0], [Math.PI / 2, 0, 0])) },
  /** Tháp băng có răng cưa và mái nhọn, chân ở y = 0. */
  tower: { max: 8, shadow: true, build: () => { const s = new Sculpt().cyl(W, 0.27, 0.22, 0.62, [0, 0.31, 0], undefined, 8).cyl(G, 0.3, 0.3, 0.07, [0, 0.64, 0], undefined, 8).add(cone(0.24, 0.36, 8), W, [0, 0.68, 0]).cyl(D, 0.33, 0.29, 0.1, [0, 0.05, 0], undefined, 8); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.box(W, 0.09, 0.09, 0.06, [Math.cos(a) * 0.27, 0.71, Math.sin(a) * 0.27], [0, -a + Math.PI / 2, 0]); if (i % 2) s.box(K, 0.05, 0.13, 0.03, [Math.cos(a) * 0.245, 0.4, Math.sin(a) * 0.245], [0, -a + Math.PI / 2, 0]); } return geo(s); } },
  /** Mảng tường gạch rộng 1, cao 1, chân ở y = 0. */
  brick: { max: 90, shadow: true, build: () => { const s = new Sculpt(); for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) s.box([W, G, 0xdedede][(r + i) % 3], 0.31, 0.225, 0.17, [(i - 1) * 0.33 + (r % 2 ? 0.05 : -0.05), r * 0.245 + 0.12, ((r * 3 + i) % 3) * 0.015]); return geo(s.box(D, 0.94, 0.94, 0.1, [0, 0.48, 0])); } },
  /** Nanh cong, chân ở y = 0. */
  fang: { max: 12, shadow: true, build: () => geo(new Sculpt().tube([[0, 0, 0], [0.05, 0.35, 0.02], [0.02, 0.7, 0.1], [-0.1, 1, 0.26]], 0.15, 0.012, (i) => (i < 0.25 ? D : W), 8)) },
  /** Khúc thân rắn nằm dọc X dài 1: vảy thoi so le quanh thân, sống lưng sẫm, bụng nhạt. */
  coil: { max: 90, shadow: true, build: () => hide() },
  link: { max: 90, build: () => geo(new Sculpt().add(new THREE.TorusGeometry(0.34, 0.11, 6, 12).scale(1, 1.55, 1), W)) },
  /** Bánh lửa: vành, tám nan, tám lưỡi cong; trục theo X. */
  wheel: { max: 6, build: () => { const s = new Sculpt().add(new THREE.TorusGeometry(0.78, 0.075, 8, 30).rotateY(Math.PI / 2), W).add(new THREE.TorusGeometry(0.3, 0.07, 6, 18).rotateY(Math.PI / 2), G); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.box(D, 0.07, 0.07, 0.52, [0, Math.sin(a) * 0.54, Math.cos(a) * 0.54], [-a, 0, 0]).add(cone(0.1, 0.36, 4), W, [0, Math.sin(a) * 0.82, Math.cos(a) * 0.82], [Math.PI / 2 - a - 0.7, 0, 0]); } return geo(s); } },
  /** Gương đứng khung hoa, chân ở y = 0. */
  mirror: { max: 4, shadow: true, build: () => geo(new Sculpt().add(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 24).rotateX(Math.PI / 2).scale(1, 1.35, 1), W, [0, 0.72, 0]).add(new THREE.TorusGeometry(0.42, 0.055, 6, 26).scale(1, 1.35, 1), D, [0, 0.72, 0]).add(cone(0.09, 0.2, 4), D, [0, 1.28, 0]).box(D, 0.34, 0.12, 0.2, [0, 0.06, 0])) },
  // ── Vật của các ấn (seals.ts) ──
  /** Mũi tên dài 1, tâm ở giữa, mũi về −Z: thân gỗ, đầu sắt, ba cánh lông. */
  arrow: { max: 150, build: () => { const s = new Sculpt().cyl(0xb08a58, 0.013, 0.013, 0.86, [0, 0, 0.02], [Math.PI / 2, 0, 0], 5).add(cone(0.045, 0.16, 4).rotateX(-Math.PI / 2), 0xdfe6ea, [0, 0, -0.38]); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; s.box(0xb8301e, 0.01, 0.05, 0.2, [Math.sin(a) * 0.03, Math.cos(a) * 0.03, 0.36], [0, 0, -a]); } return geo(s); } },
  /** Đèn sen: hai lớp cánh hồng, bầu đèn vàng, đế lá; chân ở y = 0, rộng chừng 1. */
  lotus: { max: 5, shadow: true, build: () => { const s = new Sculpt().cyl(0x3f7a44, 0.34, 0.42, 0.05, [0, 0.03, 0], undefined, 12).lump(0xffe49a, [0, 0.3, 0], [0.15, 0.2, 0.15], undefined, 0.02, 2).cyl(0xd8a848, 0.17, 0.13, 0.07, [0, 0.12, 0], undefined, 10); const p = blade2(0.13, 0.46).translate(0, 0, -0.23); for (let i = 0; i < 8; i++) s.add(p.clone().rotateX(0.42), i % 2 ? 0xff8fae : 0xffa6be, [0, 0.07, 0], [0, (i / 8) * Math.PI * 2, 0], 1.05); for (let i = 0; i < 6; i++) s.add(p.clone().rotateX(0.98), 0xffd0dc, [0, 0.09, 0], [0, ((i + 0.5) / 6) * Math.PI * 2, 0], 0.9); return geo(s); } },
  /** Cánh sen rời: gốc ở tâm, mũi về −Z, cong nhẹ. */
  petal: { max: 60, build: () => geo(new Sculpt().add(blade2(0.26, 0.62).translate(0, 0, -0.31), W).add(blade2(0.2, 0.46).translate(0, 0, -0.23), G, [0, 0.03, -0.42], [0.35, 0, 0])) },
  /** Quả lựu ném tay: thân khía, cổ sắt, cần mỏ vịt; tâm ở giữa, cao chừng 1. */
  nade: { max: 10, build: () => { const s = new Sculpt().lump(W, [0, -0.08, 0], [0.32, 0.4, 0.32], undefined, 0.03, 2).cyl(K, 0.13, 0.12, 0.2, [0, 0.36, 0], undefined, 8).box(0xd8c890, 0.07, 0.5, 0.05, [0.2, 0.2, 0], [0, 0, 0.5]); for (const y of [-0.24, -0.04, 0.16]) s.add(new THREE.TorusGeometry(y > 0.1 ? 0.27 : 0.32, 0.03, 4, 14), D, [0, y, 0], [Math.PI / 2, 0, 0]); return geo(s); } },
  /** Thùng thuốc súng: ván gỗ, hai đai sắt, ngòi ở nắp; tâm ở giữa, cao chừng 1. */
  keg: { max: 8, build: () => { const s = new Sculpt().cyl(0xa03a22, 0.3, 0.36, 0.5, [0, -0.24, 0], undefined, 12).cyl(0xa03a22, 0.36, 0.3, 0.5, [0, 0.24, 0], undefined, 12).cyl(0xe8d8a0, 0.05, 0.03, 0.2, [0.06, 0.56, 0], [0, 0, -0.3], 6).cyl(0xffd070, 0.37, 0.37, 0.08, [0, 0, 0], undefined, 12); for (const y of [-0.3, 0.3]) s.cyl(0x4a4540, 0.35, 0.35, 0.08, [0, y, 0], undefined, 12); return geo(s); } },
  /** Tấm giáp sáu cạnh vát mép, nằm ngang, dài chừng 1: hình trơn, không hoa văn. */
  plate: { max: 24, build: () => geo(new Sculpt().add(new THREE.CylinderGeometry(0.36, 0.5, 0.07, 6).scale(0.82, 1, 1), W, [0, 0.035, 0]).add(new THREE.CylinderGeometry(0.5, 0.36, 0.07, 6).scale(0.82, 1, 1), D, [0, -0.035, 0]).add(new THREE.CylinderGeometry(0.2, 0.24, 0.04, 6).scale(0.82, 1, 1), G, [0, 0.08, 0])) },
  /** Băng đạn trơn, hơi cong, đứng; tâm ở giữa, cao chừng 1. */
  mag: { max: 8, build: () => geo(new Sculpt().box(W, 0.3, 0.5, 0.17, [0, 0.22, 0]).box(W, 0.3, 0.46, 0.17, [0.05, -0.2, 0], [0, 0, 0.18]).box(G, 0.34, 0.08, 0.2, [0.1, -0.42, 0], [0, 0, 0.18]).box(D, 0.22, 0.08, 0.12, [0, 0.49, 0])) },
  /** Búa lớn: đầu búa tám cạnh nằm ngang theo X, dài 2, tâm ở gốc; cán dựng lên theo +Y, dài chừng 2. Khối trơn, không chạm khắc. */
  hammer: { max: 3, build: () => { const s = new Sculpt(), side: [number, number, number] = [0, 0, Math.PI / 2]; s.add(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 8), G, [0, 0, 0], side); for (const x of [-1, 1]) s.add(new THREE.CylinderGeometry(0.55, 0.55, 0.42, 8), W, [x * 0.68, 0, 0], side).add(new THREE.CylinderGeometry(0.44, 0.55, 0.14, 8), D, [x * 0.96, 0, 0], [0, 0, -x * Math.PI / 2]); s.cyl(D, 0.13, 0.15, 1.9, [0, 1.25, 0], undefined, 8).cyl(W, 0.2, 0.2, 0.16, [0, 0.52, 0], undefined, 8).cyl(W, 0.2, 0.17, 0.2, [0, 2.2, 0], undefined, 8); return geo(s); } },
  /** Lá thuốc, mảnh giấy pháo: dẹt, dài 1, mũi về −Z. */
  leaf: { max: 90, build: () => geo(new Sculpt().add(blade2(0.24, 1), W).box(D, 0.03, 0.05, 0.9, [0, 0, 0.02])) },
};
/** Ống da rắn: mỗi vảy là một thoi bốn mặt gồ ở giữa, hàng sau lệch nửa vảy so với hàng trước. */
function hide(): THREE.BufferGeometry {
  const P: number[] = [], C: number[] = [], N = 11, L = 3, at = (i: number, j: number, r: number) => { const a = (i / N) * Math.PI * 2; return [(j / L) * 1.08 - 0.54, Math.cos(a) * r, Math.sin(a) * r]; };
  for (let j = 0; j < L * 2; j++) for (let i = 0; i < N; i++) {
    const u = i + (j % 2) * 0.5, v = j / 2, up = Math.cos((u / N) * Math.PI * 2), k = up > 0.72 ? 0.42 : up < -0.62 ? 1.5 : 0.85 + 0.3 * ((i * 5 + j * 3) % 4) / 3, m = at(u, v, 0.545), o = [at(u, v - 0.62, 0.47), at(u + 0.56, v, 0.48), at(u, v + 0.62, 0.47), at(u - 0.56, v, 0.48)];
    for (let q = 0; q < 4; q++) { const a = o[q], b = o[(q + 1) % 4]; P.push(...m, ...b, ...a); for (const c of [1, 0.4, 0.4]) C.push(k * c, k * c, k * c); }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
/** Phiến lá dẹt nằm ngang, mũi về −Z, dài `l`. */
function blade2(w: number, l: number): THREE.BufferGeometry {
  const o = [[0, 0.5], [0.55, 0.36], [1, 0.05], [0.8, -0.28], [0, -0.5], [-0.8, -0.28], [-1, 0.05], [-0.55, 0.36]].map(([x, z]) => [x * w, z * l]), P: number[] = [];
  for (let i = 0; i < 8; i++) { const a = o[i], b = o[(i + 1) % 8]; P.push(0, 0.02, 0, a[0], 0, a[1], b[0], 0, b[1], 0, -0.02, 0, b[0], 0, b[1], a[0], 0, a[1]); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
}

/** Vật liệu chung của mọi khối: có bóng và ánh nắng như đồ trong sân, thêm viền tự sáng riêng từng bản (`aGlow`); độ sáng âm: chỉ chân nung đỏ, ngọn đã nguội. */
export function solidMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); m.name = 'chieu-khoi'; m.userData.surface = -1; m.userData.surfaceDetail = true; m.customProgramCacheKey = () => 'vuot-ai-chieu-khoi-3';
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec4 aGlow; varying vec4 vGlow; varying float vCao;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = aGlow; vCao = position.y;');
    s.fragmentShader = 'varying vec4 vGlow; varying float vCao;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      // Khối mọc sát mắt người chơi thì tan lấm tấm, không che kín màn hình
      float gan = length(vViewPosition); if (gan < 3.6 && smoothstep(1.1, 3.6, gan) < fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;
      float vien = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 1.5);
      outgoingLight += vGlow.a < 0.0 ? vGlow.rgb * -vGlow.a * (pow(clamp(1.0 - vCao * 1.35, 0.0, 1.0), 2.2) * 1.5 + 0.12 * vien) : vGlow.rgb * vGlow.a * (0.13 + 1.0 * vien);
      #include <opaque_fragment>`);
  };
  return m;
}
