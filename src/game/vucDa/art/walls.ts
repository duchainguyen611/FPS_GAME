import * as THREE from 'three';
import { matte, Sculpt } from '../sculpt';
import type { BossKind } from '../zodiac';

/** Vách chắn do quái tinh nhuệ dựng lên, mỗi ải một chất liệu. Gốc ở giữa chân vách, mặt rộng theo trục X, đúng bề rộng và chiều cao của luật. */
type Build = (s: Sculpt, w: number, h: number) => void;
const r = (i: number, k = 1) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

const BUILD: Partial<Record<BossKind, Build>> = {
  /** Sửu — bình phong từ: tấm sắt giữa hai cột cuộn dây đồng, quặng và mạt sắt bị hút dựng tua tủa trên mặt. */
  suu(s, w, h) {
    s.box(0x4a4642, w * 0.9, h * 0.86, 0.12, [0, h * 0.45, 0]).box(0x8a8074, w * 0.92, 0.12, 0.2, [0, h * 0.9, 0]).box(0x8a8074, w * 0.92, 0.14, 0.24, [0, 0.07, 0]);
    // Ba tấm thép gỉ tán đinh, giữa là nam châm chữ U đỏ hai đầu trắng
    for (const f of [-1, 1]) {
      for (let i = 0; i < 3; i++) { const x = (i - 1) * w * 0.29; s.box([0x96735a, 0x7e746a, 0x8c6448][i], w * 0.27, h * 0.7, 0.05, [x, h * 0.48, f * 0.075]); for (const e of [-1, 1]) for (const y of [0.18, 0.78]) s.lump(0xc4b8a6, [x + e * w * 0.115, h * y, f * 0.11], [0.05, 0.05, 0.04], undefined, 0.05); }
      const k = h * 0.17, z = f * 0.14; for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI; s.box(0xc8322a, k * 0.6, k * 0.62, 0.08, [Math.cos(a) * k, h * 0.42 + Math.sin(a) * k, z], [0, 0, a]); }
      for (const e of [-1, 1]) s.box(0xc8322a, k * 0.6, k * 0.8, 0.08, [e * k, h * 0.42 + k * 0.4, z]).box(0xf2ead8, k * 0.62, k * 0.5, 0.085, [e * k, h * 0.42 + k * 1.02, z]);
    }
    for (const e of [-1, 1]) { const x = e * w * 0.45; s.cyl(0x4a4642, 0.13, 0.13, h, [x, h / 2, 0], undefined, 10); for (let i = 0; i < 7; i++) s.ring(i % 2 ? 0xc87a3a : 0x9a5626, 0.155, 0.04, [x, h * (0.14 + i * 0.115), 0], [Math.PI / 2, 0, 0], 12); s.lump(0x7a7166, [x, 0.08, 0], [0.32, 0.2, 0.3], [0, e, 0], 0.25); }
    for (let i = 0; i < 16; i++) { const f = i % 2 ? 1 : -1, x = (i % 4 < 2 ? 1 : -1) * w * (0.2 + 0.2 * r(i)), y = h * (0.12 + 0.72 * r(i, 2)); s.lump([0x5a534b, 0x8a7f70, 0x453f3a][i % 3], [x, y, f * 0.1], [0.1 + 0.1 * r(i, 3), 0.09 + 0.08 * r(i, 4), 0.09], [r(i, 5) * 3, r(i, 6) * 3, 0], 0.28); s.shard(0x2a2827, 0.05, 0.22 + 0.16 * r(i, 7), 0.05, [x + 0.08, y + 0.05, f * 0.12], [f * 1.2, r(i, 8) * 2, 0]); }
  },
  /** Thìn — phong ấn tời: cánh cửa đồng chạm vành ấn tròn, vảy rồng lợp hai bên, trụ xích ở mép. */
  hac_long_dia_tam(s, w, h) {
    s.box(0x5c3e1e, w * 0.88, h * 0.94, 0.14, [0, h * 0.47, 0]).box(0x8a5e28, w * 0.94, 0.13, 0.24, [0, h * 0.95, 0]).box(0x8a5e28, w * 0.94, 0.16, 0.26, [0, 0.08, 0]);
    for (const e of [-1, 1]) { s.cyl(0x7a5426, 0.12, 0.14, h * 1.02, [e * w * 0.45, h * 0.51, 0], undefined, 10); for (let i = 0; i < 4; i++) s.ring(0xd0a048, 0.14, 0.03, [e * w * 0.45, h * (0.16 + i * 0.23), 0], [Math.PI / 2, 0, 0], 12); }
    for (const f of [-1, 1]) {
      const z = f * 0.09; s.ring(0xe0b050, h * 0.31, 0.05, [0, h * 0.52, z], undefined, 26).ring(0xb8842e, h * 0.2, 0.035, [0, h * 0.52, z], undefined, 20).lump(0xffd070, [0, h * 0.52, z], [h * 0.09, h * 0.09, 0.05], undefined, 0.05);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.box(0xe0b050, 0.05, h * 0.08, 0.04, [Math.cos(a) * h * 0.255, h * 0.52 + Math.sin(a) * h * 0.255, z], [0, 0, a + Math.PI / 2]); }
      for (const e of [-1, 1]) for (let k = 0; k < 5; k++) for (let j = 0; j < 2; j++) s.lump(k % 2 ? 0xa87434 : 0x8a5a24, [e * (w * 0.27 + j * w * 0.1), h * (0.18 + k * 0.165), z * 0.9], [w * 0.062, h * 0.1, 0.05], [0, 0, 0], 0.04);
    }
  },
  /** Mùi — khoá lạch: luỹ băng, trụ băng cao thấp chen nhau, chân đóng tuyết. */
  mui(s, w, h) {
    const n = Math.round(w / 0.36);
    for (let i = 0; i < n; i++) { const x = -w / 2 + (w / n) * (i + 0.5), k = 0.72 + 0.4 * r(i), z = (r(i, 2) - 0.5) * 0.16; s.shard([0x6fbce6, 0x9ad8f6, 0x4f9ed2, 0xc4ecff][i % 4], 0.52, h * k, 0.34, [x, 0, z], [0, r(i, 3) * 0.6, (r(i, 4) - 0.5) * 0.16]); if (i % 2) s.shard(0xe2f6ff, 0.2, h * k * 0.5, 0.16, [x + 0.14, 0, z + (i % 4 > 1 ? 0.2 : -0.2)], [i % 4 > 1 ? 0.35 : -0.35, 0, 0.1]); }
    s.box(0x5aaede, w * 0.94, h * 0.6, 0.14, [0, h * 0.3, 0]); for (let i = 0; i < 8; i++) s.lump(0xeef8ff, [(i / 7 - 0.5) * w * 0.95, 0.06, (r(i, 6) - 0.5) * 0.3], [0.34, 0.14, 0.26], undefined, 0.16);
  },
  /** Hợi — chắn trụ: cửa sắt hầm lò, giằng chéo, đinh tán, khe hở nung đỏ, vạch vàng đen ở nẹp. */
  thiet_giac(s, w, h) {
    s.box(0x2c2a29, w * 0.94, h * 0.96, 0.12, [0, h * 0.48, 0]);
    const n = 4; for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w * 0.88; for (const f of [-1, 1]) s.box(i % 2 ? 0x4b4744 : 0x565250, (w * 0.88) / n - 0.07, h * 0.72, 0.07, [x, h * 0.48, f * 0.09]); if (i) for (const f of [-1, 1]) s.box(0xff6a14, 0.035, h * 0.7, 0.03, [(i / n - 0.5) * w * 0.88, h * 0.48, f * 0.075]); }
    for (const f of [-1, 1]) { for (const y of [0.09, 0.88]) for (let i = 0; i < 10; i++) s.box(i % 2 ? 0x1c1a19 : 0xd89a1c, (w * 0.94) / 10, h * 0.1, 0.05, [((i + 0.5) / 10 - 0.5) * w * 0.94, h * y, f * 0.12]); const L = Math.hypot(w * 0.82, h * 0.6), a = Math.atan2(h * 0.6, w * 0.82); for (const e of [-1, 1]) s.box(0x6a6460, L, 0.1, 0.05, [0, h * 0.48, f * 0.145], [0, 0, e * a]); s.lump(0x8a827a, [0, h * 0.48, f * 0.16], [0.16, 0.16, 0.07], undefined, 0.05); for (let i = 0; i < 8; i++) s.lump(0x9a928a, [((i % 4) / 3 - 0.5) * w * 0.8, h * (i < 4 ? 0.2 : 0.77), f * 0.14], [0.045, 0.045, 0.035], undefined, 0.02); }
    for (const e of [-1, 1]) s.box(0x3c3937, 0.16, h, 0.26, [e * w * 0.47, h / 2, 0]);
  },
};
/** Dựng lưới của một vách; ải không có kiểu riêng thì dùng đá hộc xếp. */
export function wallMesh(b: BossKind, w: number, h: number): THREE.Mesh {
  const s = new Sculpt(); (BUILD[b] ?? ((q, a, c) => { const n = Math.max(3, Math.round(a / 0.7)); for (let i = 0; i < n; i++) q.lump(i % 2 ? 0x6e665a : 0x857b6c, [-a / 2 + (a / n) * (i + 0.5), c * 0.45, 0], [(a / n) * 0.62, c * (0.48 + 0.08 * r(i)), 0.26], [0, r(i, 2), 0], 0.16); }))(s, w, h); return s.mesh(matte('metal'));
}
