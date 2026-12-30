import type { BossKind } from '../zodiac';
import { chain, clamp, debris, ease, fade, gather, rnd, span, TAU } from './acts';
import type { Brush, V3 } from './kit';
import { by, LAST_SECS, lay, once, type Shift, type Spot } from './shiftKit';

/**
 * Màn sang pha cuối: mỗi boss một cảnh khác hẳn màn sang pha 2 của chính nó và lớn hơn (người dùng 2026-12-30: "mỗi boss 2 pha đều có 2 hiệu ứng chứ kiểu pha cuối sẽ biến ngầu hơn pha trước").
 * Pha 2 là chất của boss vây quanh thân; pha cuối là một vật khổng lồ thành hình trùm lên boss. Cùng luật: không vẽ vùng tròn dưới sàn.
 * Rồng chỉ thêm cột vảy vàng, vì phần lột xác đã nằm trong hình của nó.
 */
export const LAST: Record<BossKind, Shift> = {
  /** Tý: hồn ma cuộn thành vòi rồng, chụm lại thành một đầu lâu khổng lồ trên đầu boss rồi bổ xuống nhập vào thân. */
  ty_rat: {
    at: 1.1, secs: LAST_SECS,
    pull(a, c, u, s) {
      for (let i = 0; i < 46; i++) { const v = (s * 0.62 + i / 46) % 1, k = Math.min(1, 5 * u) * Math.sin(Math.PI * Math.min(1, v * 1.15)); if (k <= 0) continue; const y = c.seed + i * 2.4 + v * 7 + s * 3, p = by(c, y, 5.4 - 4.2 * v, 0.3 + 8 * v); a.sprite('soul', p.x, p.y, p.z, { size: 0.95 - 0.35 * v, k: 0.85 * k, seed: i, dir: { x: -Math.cos(y), y: 0.9, z: Math.sin(y) }, hot: 0xd8ffe8, body: 0x16b07c }); }
      const d = span(u, 0.8, 1); a.sprite('soul', c.x, c.y + 7.7 - 4.4 * d, c.z, { size: 0.6 + 3 * ease(u * 1.15) + 1.2 * d, k: Math.min(1, 2.2 * u), seed: 4, dir: { x: 0, y: 1, z: 0 }, hot: 0xeafff4, body: 0x1cc88c });
      a.bolt({ x: c.x, y: c.y + 9, z: c.z }, { x: c.x, y: c.y + 0.4, z: c.z }, { w: 2.2 * u, beam: true, k: 0.35 * u, seed: c.seed, hot: 0xd8ffe8, body: 0x16b07c });
    },
    burst(a, c) {
      a.smoke('soul', c.x, c.y + 2.4, c.z, 30, 9, 2.8, 1.2); a.sparks(c.x, c.y + 3, c.z, { n: 110, speed: 13, spread: 1, hex: 0x5cffc0, grav: 2, life: 1.2, size: 0.04, area: 1.4 });
      a.play(0.7, (q) => a.sprite('soul', c.x, c.y + 3.6, c.z, { size: 4.4 + 4.6 * ease(q / 0.7), k: 0.95 * (1 - q / 0.7), seed: 4, dir: { x: 0, y: 1, z: 0 }, hot: 0xeafff4, body: 0x1cc88c }));
    },
    glow(a, c, q) {
      // Đàn hồn thoát ngược lên trời theo hai vòng xoắn
      for (let i = 0; i < 30; i++) { const w = q - i * 0.018; if (w <= 0) continue; const y = c.seed + (i % 2) * Math.PI + i * 0.21 + w * 5, p = by(c, y, 2.4 + 1.8 * w, 0.8 + 8.5 * ease(w / 1.5)); a.sprite('soul', p.x, p.y, p.z, { size: 1.15, k: 0.95 * fade(w, 0.05, 0.6, 0.5), seed: i + 9, dir: { x: -Math.cos(y) * 0.5, y: 1, z: Math.sin(y) * 0.5 }, hot: 0xd8ffe8, body: 0x16b07c }); }
    },
  },
  /** Sửu: hai sừng đá nung khổng lồ xé đất cong lên ôm lấy boss, rồi nứt toác, dung nham phụt trời. */
  suu: {
    at: 1.05, secs: LAST_SECS,
    pull(a, c, u, s) { horns(a, c, ease(u * 1.05), 0.6 + 1.5 * u, 0); if (a.often(40)) for (const e of [-1, 1]) { const p = side(c, e * (4 + Math.random()), 0.2); a.smoke('dust', p.x, p.y, p.z, 1, 1.6, 2, 1, { x: 0, y: 3, z: 0 }); a.sparks(p.x, p.y + 0.3, p.z, { n: 3, speed: 9, spread: 0.35, hex: 0xff8a30, life: 0.8, size: 0.04, floor: c.y }); } void s; },
    burst(a, c) {
      a.sparks(c.x, c.y + 0.8, c.z, { n: 190, speed: 19, spread: 0.32, hex: 0xff7a20, grav: 13, life: 1.5, size: 0.075, trail: 0.06, area: 2, floor: c.y }); a.smoke('fire', c.x, c.y + 1.6, c.z, 20, 8, 2.6, 0.7, { x: 0, y: 6, z: 0 }); a.smoke('coal', c.x, c.y + 5.5, c.z, 12, 4, 2.8, 1.5, { x: 0, y: 3, z: 0 });
      debris(a, { x: c.x, y: c.y + 1.2, z: c.z }, { n: 26, hex: 0x5a5048, glow: 0xff5a10, heat: 1.5, speed: 8, up: 17, size: 0.75, area: 2.2, floor: c.y, life: 2 });
      once(a, 0.62, () => { for (const e of [-1, 1]) { const p = side(c, e * 5, 4); debris(a, p, { n: 20, hex: 0x6a6054, glow: 0xff6a18, heat: 0.7, speed: 6, up: 5, size: 1.1, area: 1.6, floor: c.y, life: 1.3 }); a.smoke('dust', p.x, p.y - 2, p.z, 9, 4, 2.6, 1.1); } });
    },
    glow(a, c, q) { if (q < 0.62) horns(a, c, 1, 2.1 + 1.6 * Math.exp(-q * 6), 0.12 * Math.sin(q * 60) * Math.exp(-q * 5)); else if (q < 0.95) horns(a, c, 1 - span(q, 0.62, 0.95), 1.4, 0); },
  },
  /** Dần: rừng tre già đâm vụt lên vây kín, một nhát vuốt vòng tròn phạt đứt cả rừng, ngọn tre đổ xuống giữa bão lá. */
  dan: {
    at: 1.05, secs: LAST_SECS,
    pull(a, c, u, s) {
      grove(a, c, s, -1);
      for (let i = 0; i < 34; i++) { const v = (s * 0.8 + i / 34) % 1, y = c.seed + i * 2.4 + s * 5; a.solid('leaf', { ...by(c, y, 5.4 - 1.6 * v, 9.5 * (1 - v)), s: 1.1 * Math.min(1, 4 * u) * Math.min(1, 6 * (1 - v)), ry: y + 1.6, rx: 0.7 * Math.sin(s * 8 + i), rz: i, hex: i % 3 ? 0x8fae44 : 0xd0b850 }); }
      gather(a, { x: c.x, y: c.y + 4, z: c.z }, 4.5, 0xff5030, 60 * u);
    },
    burst(a, c) {
      debris(a, { x: c.x, y: c.y + 5, z: c.z }, { n: 56, kind: 'leaf', hex: 0x9ab84c, speed: 12, up: 8, size: 1.5, area: 4.6, floor: c.y, life: 2 }); a.sparks(c.x, c.y + 4.4, c.z, { n: 170, speed: 18, spread: 1, hex: 0xff4a30, life: 1, size: 0.05, floor: c.y, area: 3 }); a.smoke('dan', c.x, c.y + 1.4, c.z, 16, 9, 2.4, 0.9);
      a.play(0.2, (q) => a.sprite('flare', c.x, c.y + 4.6, c.z, { size: 4 + 9 * q, k: 0.7 * (1 - q / 0.2), spin: c.seed, hot: 0xfff0dc, body: 0xff3a1c }));
    },
    glow(a, c, q) {
      grove(a, c, 1.05 + q, q);
      // Bốn móng quét trọn một vòng, mặt nghiêng để ngang tầm mắt vẫn thấy bề rộng
      for (let i = 0; i < 4; i++) for (const e of [0, 1]) a.slash('blade', { x: c.x, y: c.y + 3.7 + 0.62 * i, z: c.z, r: 6.6 - 0.25 * i, w: 1.5, from: -Math.PI, to: Math.PI, yaw: c.yaw + e * Math.PI, pitch: e ? -0.3 : 0.3, head: ease((q - 0.02 * i) / 0.22) * 1.15, tail: 1.5, k: 1.1 * fade(q - 0.02 * i, 0.02, 0.3, 0.45), seed: c.seed + i + e * 5, hot: 0xfff0dc, body: 0xff2a1c });
    },
  },
  /** Mão: nhật thực khổng lồ treo trên đầu, bốn gương đứng dậy bắt tia dội vào boss, tất cả vỡ cùng lúc thành sáu lưỡi trăng. */
  mao: {
    at: 1.05, secs: LAST_SECS,
    pull(a, c, u, s) {
      const top: V3 = { x: c.x, y: c.y + 8.2, z: c.z }, core: V3 = { x: c.x, y: c.y + 3, z: c.z }, up = ease(u * 1.5); a.sprite('eclipse', top.x, top.y, top.z, { size: 0.6 + 4 * ease(u), k: Math.min(1, 2.5 * u), spin: 0.3 * s, hot: 0xffffff, body: 0x8a50ff });
      for (let i = 0; i < 4; i++) {
        const y = c.seed + (i / 4) * TAU + 0.5 * s, p = by(c, y, 5, 0.1 + 0.25 * Math.sin(s * 5 + i)); a.solid('mirror', { ...p, s: 3.3 * up, ry: y, rx: 0.12, hex: 0xe4dcff, glow: 0xb49cff, heat: 0.4 + 1.2 * u });
        const w = clamp((u - 0.3 - i * 0.09) / 0.12); if (w > 0) { const m = { x: p.x, y: p.y + 2.4, z: p.z }; a.bolt(top, m, { w: 0.55, beam: true, k: 0.85 * w, reach: w, seed: i, hot: 0xffffff, body: 0x7a50f0 }); if (w >= 1) a.bolt(m, core, { w: 0.75, beam: true, k: 0.9, seed: i + 9, hot: 0xffffff, body: 0x7a50f0 }); a.sprite('flare', m.x, m.y, m.z, { size: 1.5 * w, k: 0.8, spin: s * 3 + i, hot: 0xffffff, body: 0x7a50f0 }); }
      }
      a.sprite('glow', core.x, core.y, core.z, { size: 3 * u, k: 0.55 * u, hot: 0xe8dcff, body: 0x6a40e0 });
    },
    burst(a, c) {
      for (let i = 0; i < 4; i++) debris(a, by(c, c.seed + (i / 4) * TAU + 0.52, 5, 2), { n: 12, kind: 'blade', hex: 0xe4dcff, glow: 0xd8c8ff, heat: 1.6, speed: 7, up: 8, size: 0.95, area: 1.2, floor: c.y, life: 1.9 });
      a.sparks(c.x, c.y + 3.4, c.z, { n: 150, speed: 14, spread: 1, hex: 0xcab8ff, grav: 1.4, life: 1.5, size: 0.04, area: 2 }); a.play(0.75, (q) => a.sprite('ring', c.x, c.y + 4, c.z, { size: 2 + 10 * ease(q / 0.75), k: 0.95 * (1 - q / 0.75), seed: 2, hot: 0xffffff, body: 0x7a50f0 }));
    },
    glow(a, c, q) {
      a.sprite('eclipse', c.x, c.y + 8.2, c.z, { size: 4.6 * (1 + 0.15 * q), k: 1 - span(q, 0.7, 1.4), spin: 0.4 + 0.5 * q, hot: 0xffffff, body: 0x8a50ff });
      for (let i = 0; i < 6; i++) { const w = q - i * 0.06, y = c.seed + (i / 6) * TAU, p = by(c, y, 1 + 6.5 * ease(w / 0.75), 3.6); a.slash('blade', { ...p, r: 3.2, w: 1.35, from: -1.15, to: 1.15, yaw: y, roll: Math.PI / 2, head: 1.12, tail: 2.4, k: 1.1 * fade(w, 0.03, 0.4, 0.4), seed: i, hot: 0xffffff, body: 0x7a50f0 }); }
    },
  },
  /** Tỵ: ba con mãng xà vươn khỏi đất cuộn quanh boss, phồng mang, rồi cùng mổ ra ngoài phun nọc. */
  ti_snake: {
    at: 1, secs: LAST_SECS,
    pull(a, c, u, s) { cobras(a, c, ease(u * 1.1), 0, s); if (a.often(26)) { const p = by(c, Math.random() * TAU, 4.6, 0.2); a.smoke('dust', p.x, p.y, p.z, 1, 1.4, 1.7, 0.9, { x: 0, y: 2, z: 0 }); a.smoke('ti_snake', p.x, p.y, p.z, 1, 1, 1.5, 1, { x: 0, y: 3, z: 0 }); } },
    burst(a, c) {
      a.smoke('ti_snake', c.x, c.y + 2, c.z, 26, 9, 2.6, 1.4); a.sparks(c.x, c.y + 0.6, c.z, { n: 110, speed: 17, spread: 0.4, hex: 0xa4f83e, grav: 13, life: 1.4, size: 0.07, trail: 0.04, floor: c.y, area: 1.6 });
      a.play(0.5, (q) => { for (let j = 0; j < 3; j++) { const y = heading(c, j), p = cobra(c, j, 1, 1, ease(q / 0.2)); if (q > 0.1) { a.sparks(p.x, p.y, p.z, { n: a.often(130), speed: 14, spread: 0.18, dir: { x: -Math.sin(y), y: 0.12, z: -Math.cos(y) }, hex: 0xb8ff50, grav: 9, life: 0.9, size: 0.06, trail: 0.05, floor: c.y }); for (let n = a.often(34); n > 0; n--) a.smoke('ti_snake', p.x, p.y, p.z, 1, 1.5, 1.4, 0.8, { x: -Math.sin(y) * 9, y: 1, z: -Math.cos(y) * 9 }); } } });
    },
    glow(a, c, q) { const up = 1 - span(q, 0.65, 1.35); if (up > 0.02) cobras(a, c, up, ease(q / 0.2), 1 + q); },
  },
  /** Ngọ: sáu bánh xe lửa lao từ trời xuống, lăn siết quanh boss, rồi bay vọt lên theo một cột lửa. */
  ngo: {
    at: 0.8, secs: LAST_SECS,
    pull(a, c, u, s) {
      for (let i = 0; i < 6; i++) {
        const t0 = 0.03 * i, v = clamp((s - t0) / 0.3), y = c.seed + (i / 6) * TAU + (s > t0 + 0.3 ? 4.2 * (s - t0 - 0.3) : 0), r = 5.6 - 1.3 * span(u, 0.4, 1), h = 1.55 + 15 * (1 - v) ** 1.6, p = by(c, y, r + 4 * (1 - v), h); if (s <= t0) continue;
        a.solid('wheel', { ...p, s: 1.75, ry: y + Math.PI / 2, rx: -s * 17, hex: 0xb8481a, glow: 0xff8a20, heat: 1.6 }); a.sprite('glow', p.x, p.y, p.z, { size: 2.1, k: 0.4, hot: 0xffd070, body: 0xff5a10 });
        for (let n = a.often(46); n > 0; n--) a.smoke('fire', p.x, p.y - 0.4 * v, p.z, 1, 0.8, 1.5, 0.45, { x: 0, y: v < 1 ? 7 : 1.5, z: 0 });
        if (v >= 1 && a.often(30)) a.sparks(p.x, c.y + 0.2, p.z, { n: 3, speed: 8, spread: 0.4, hex: 0xffa030, life: 0.6, size: 0.04, floor: c.y });
      }
    },
    burst(a, c) {
      a.sparks(c.x, c.y + 1.4, c.z, { n: 190, speed: 21, spread: 0.36, hex: 0xffa030, grav: 6, drag: 1.1, life: 1.9, size: 0.06, trail: 0.06, area: 1.8 }); a.smoke('fire', c.x, c.y + 2.6, c.z, 34, 12, 3, 0.7); a.smoke('coal', c.x, c.y + 6, c.z, 12, 4, 3, 1.6, { x: 0, y: 4, z: 0 });
      a.play(0.32, (q) => a.sprite('flare', c.x, c.y + 3.6, c.z, { size: 5 + 14 * q, k: 0.8 * (1 - q / 0.32), spin: c.seed, hot: 0xffe2a0, body: 0xff5a10 }));
    },
    glow(a, c, q) {
      const k = 1 - span(q, 0.5, 1.1); for (let n = a.often(150 * k); n > 0; n--) { const p = by(c, Math.random() * TAU, 2.1 * Math.sqrt(Math.random()), 0.6 + Math.random() * 3); a.smoke('fire', p.x, p.y, p.z, 1, 0.9, 2, 0.6, { x: 0, y: 16, z: 0 }); }
      const w = 1 - span(q, 0.7, 1.2); if (w > 0.02) for (let i = 0; i < 6; i++) { const y = c.seed + (i / 6) * TAU + 2.2 + 8 * q, p = by(c, y, 4.3 - 1.2 * span(q, 0, 0.6), 1.55 + 11 * q * q + 2 * q); a.solid('wheel', { ...p, s: 1.75 * w, ry: y + Math.PI / 2, rx: -q * 22, hex: 0xb8481a, glow: 0xffa030, heat: 2.4 }); for (let n = a.often(40 * w); n > 0; n--) a.smoke('fire', p.x, p.y, p.z, 1, 0.5, 1.5, 0.4); }
    },
  },
  /** Mùi: một bông tuyết tinh thể rộng 15 mét xoè sau lưng boss, xoay rồi nổ tung thành bão, tháp băng dựng lên. */
  mui: {
    at: 0.9, secs: LAST_SECS,
    pull(a, c, u, s) {
      flake(a, c, ease(u * 1.1), Math.PI / 6 + 0.3 * s, 0.35 + 1.1 * u * u); gather(a, by(c, c.yaw + Math.PI, 1.9, 5.2), 7, 0xe6f8ff, 90);
      for (let n = a.often(50); n > 0; n--) { const y = Math.random() * TAU, p = by(c, y, 6, 0.3 + 7 * Math.random()); a.smoke('snow', p.x, p.y, p.z, 1, 0.6, 1.4, 0.7, { x: -Math.cos(y) * 8, y: 0.8, z: Math.sin(y) * 8 }); }
    },
    burst(a, c) {
      const m = by(c, c.yaw + Math.PI, 1.9, 5.2); debris(a, m, { n: 58, kind: 'crystal', hex: 0x9ad6f6, glow: 0xe6f8ff, heat: 1.6, speed: 13, up: 8, size: 1.3, area: 5, floor: c.y, life: 2 }); a.smoke('snow', c.x, c.y + 2.4, c.z, 34, 13, 3, 1.4);
      a.sparks(m.x, m.y, m.z, { n: 170, speed: 16, spread: 1, hex: 0xe6f8ff, grav: 2.4, life: 1.6, size: 0.045, floor: c.y, area: 2.6 }); a.play(0.26, (q) => a.sprite('flare', m.x, m.y, m.z, { size: 5 + 14 * q, k: 0.75 * (1 - q / 0.26), spin: 0.3, hot: 0xffffff, body: 0x6ac0ff }));
    },
    glow(a, c, q) {
      for (let i = 0; i < 8; i++) { const w = q - 0.04 * i, up = ease(w / 0.22) * (1 - span(w, 0.85, 1.35)); if (w > 0 && up > 0.02) { const y = c.yaw + Math.PI + (i - 3.5) * 0.52, H = 4.6 + 1.8 * (i % 2); a.solid('tower', { ...by(c, y, 5.8, -0.05), s: [3.4, H * up, 3.4], ry: y, hex: 0xa8dcf6, glow: 0xe6f8ff, heat: 0.1 + 0.9 * Math.exp(-w * 6) }); } }
      if (q < 0.9) for (let n = a.often(90 * (1 - q)); n > 0; n--) { const y = Math.random() * TAU, p = by(c, y, 2.4 + 6 * q, 0.4 + 5 * Math.random()); a.smoke('snow', p.x, p.y, p.z, 1, 0.8, 2.2, 1, { x: -Math.cos(y) * 9, y: 1.4, z: Math.sin(y) * 9 }); }
    },
  },
  /** Thân: tám xích vàng phóng ra trói chặt, boss giật căng cho đứt tung, rồi cây thiết bảng khổng lồ cắm xuống sau lưng. */
  than: {
    at: 1.1, secs: LAST_SECS,
    pull(a, c, u, s) {
      const pull = span(u, 0.55, 1);
      for (let i = 0; i < 8; i++) {
        const y = c.seed + (i / 8) * TAU, k = ease((s - 0.04 - 0.055 * i) / 0.2), j = 0.16 * pull * Math.sin(s * 70 + i * 2); if (k <= 0) continue; const p = by(c, y, 7.4, 0.1), e = by(c, y + 0.3, 1.5 + 0.8 * pull, 1.6 + (i % 4) * 1.15 + j);
        chain(a, p, { x: p.x + (e.x - p.x) * k, y: p.y + (e.y - p.y) * k, z: p.z + (e.z - p.z) * k }, { hex: 0xd89a1e, glow: 0xffe08a, heat: 0.4 + 2 * pull, s: 0.44, sag: 0.9 * (1 - pull) * k, max: 11 });
        if (k >= 1 && a.often(16 * pull + 4)) a.sparks(e.x, e.y, e.z, { n: 4, speed: 9, spread: 1, hex: 0xffd870, life: 0.5, size: 0.035, floor: c.y });
        a.solid('rock', { ...p, s: [0.9, 0.5, 0.9], ry: y, hex: 0x6a6054, glow: 0xffd070, heat: 0.6 * pull });
      }
    },
    burst(a, c) {
      debris(a, { x: c.x, y: c.y + 3, z: c.z }, { n: 64, kind: 'link', hex: 0xd89a1e, glow: 0xffe08a, heat: 2.4, speed: 17, up: 9, size: 0.6, area: 2.4, floor: c.y, life: 2 }); a.sparks(c.x, c.y + 3, c.z, { n: 170, speed: 18, spread: 1, hex: 0xffd870, life: 1.2, size: 0.05, floor: c.y, area: 1.6 }); a.smoke('than', c.x, c.y + 1.4, c.z, 18, 10, 2.4, 1);
      once(a, 0.2, () => { const p = by(c, c.yaw + Math.PI, 4.3, 0.2); a.smoke('dust', p.x, p.y, p.z, 22, 9, 2.6, 1.2); debris(a, p, { n: 26, hex: 0x7a6a50, glow: 0xffd070, heat: 1, speed: 10, up: 9, size: 0.75, area: 1.4, floor: c.y, life: 1.6 }); a.sparks(p.x, p.y + 0.3, p.z, { n: 90, speed: 16, spread: 0.6, hex: 0xffe08a, life: 0.9, floor: c.y, area: 1.2 }); });
    },
    glow(a, c, q) {
      const H = 19, w = 1 - span(q, 1.1, 1.5), foot = by(c, c.yaw + Math.PI, 4.3, 0), y = q < 0.2 ? 20 * (1 - (q / 0.2) ** 2) : 0.12 * Math.sin(q * 70) * Math.exp(-(q - 0.2) * 9); if (w <= 0.02) return;
      a.solid('column', { ...foot, y: c.y + H / 2 - 0.6 + y, s: [17 * w, H, 17 * w], ry: q * 1.2, hex: 0xd89a1e, glow: 0xfff0b8, heat: 0.35 + 2 * Math.exp(-Math.max(0, q - 0.2) * 4) });
      const g = w * Math.min(1, 5 * Math.max(0, q - 0.18)); a.bolt({ ...foot, y: c.y + 20 }, foot, { w: 6.5, beam: true, k: 0.4 * g, seed: c.seed, hot: 0xfff0b8, body: 0xd89a1e });
      // Gió vàng cuốn từ chân thiết bảng lên ngọn, vòng ra trước mặt boss
      for (let i = 0; i < 9; i++) { const v = (q * 0.75 + i / 9) % 1; a.slash('gust', { ...foot, y: c.y + 0.8 + 13 * v, r: 5.4 - 2 * v, w: 1.5, from: 0, to: TAU * 0.85, yaw: c.seed + i * 1.7 + q * 9, pitch: 0.24, head: 1.1, tail: 1.6, k: g * Math.sin(Math.PI * v), seed: i, hot: 0xfff0b8, body: 0xd89a1e }); }
    },
  },
  /** Dậu: mưa lông thép cắm phập quanh boss, rồi mọi chiếc cùng bay ngược lên đúc thành mặt trời, ánh vàng dội xuống. */
  dau: {
    at: 0.75, secs: LAST_SECS,
    pull(a, c, u, s) {
      for (let i = 0; i < 64; i++) {
        const hit = 0.18 + 0.42 * rnd(c.seed, i), v = clamp((s - hit + 0.2) / 0.2), y = c.seed + i * 2.4, r = 2.8 + 4 * rnd(c.seed, i + 70); if (v <= 0) continue; const p = by(c, y, r, 0.75 + 15 * (1 - v)), sway = v >= 1 ? 0.12 * Math.sin((s - hit) * 60) * Math.exp(-(s - hit) * 12) : 0;
        a.solid('feather', { ...p, s: 2, rx: -Math.PI / 2 + 0.22 * (rnd(c.seed, i + 5) - 0.5) + sway, ry: y, hex: 0xe2e6ec, glow: 0xffb52a, heat: v < 1 ? 0.45 : 0.08 + 0.9 * u * u }); if (v >= 1 && s - hit < 0.05 && a.often(40)) a.sparks(p.x, c.y + 0.1, p.z, { n: 4, speed: 6, spread: 0.6, hex: 0xffd060, life: 0.4, size: 0.03, floor: c.y });
      }
    },
    burst(a, c) {
      a.sparks(c.x, c.y + 1, c.z, { n: 170, speed: 18, spread: 0.4, hex: 0xffd060, grav: 1, life: 1.3, size: 0.045, area: 5, floor: c.y }); a.smoke('dau', c.x, c.y + 1.4, c.z, 8, 8, 2, 0.8);
      once(a, 0.34, () => { a.sparks(c.x, c.y + 9, c.z, { n: 150, speed: 15, spread: 1, hex: 0xffc860, grav: 3, life: 1.5, size: 0.045, area: 1 }); a.play(0.4, (q) => a.sprite('flare', c.x, c.y + 9, c.z, { size: 4 + 9 * q, k: 0.25 * (1 - q / 0.4), spin: 0.4, hot: 0xfff8dc, body: 0xffb52a })); });
    },
    glow(a, c, q) {
      const g = ease(q / 0.36), out = 1 - span(q, 1.1, 1.75), sun: V3 = { x: c.x, y: c.y + 9, z: c.z };
      if (q < 0.4) for (let i = 0; i < 64; i++) { const y = c.seed + i * 2.4 + 2.2 * g, r = 2.8 + 4 * rnd(c.seed, i + 70); a.solid('feather', { ...by(c, y, r * (1 - g), 0.75 + 8.2 * g), s: 2 * (1 - 0.6 * g), rx: Math.PI / 2 - 0.5 * g, ry: y + Math.PI, hex: 0xe2e6ec, glow: 0xffc040, heat: 0.6 + 1.2 * g }); }
      const k = span(q, 0.2, 0.42) * out; a.sprite('sun', sun.x, sun.y, sun.z, { size: 3.4 + 0.5 * q, k: 0.42 * k, spin: 0.2 * q, hot: 0xffd878, body: 0xff8a14 }); a.sprite('glow', sun.x, sun.y, sun.z, { size: 6.5, k: 0.08 * k, hot: 0xffc860, body: 0xb86010 });
      a.bolt(sun, { x: c.x, y: c.y, z: c.z }, { w: 4.4, beam: true, k: 0.1 * k, seed: c.seed, hot: 0xfff2c0, body: 0xffa828 });
    },
  },
  /** Tuất: mây giông kéo đen trên đầu, lồng sét khép dần, rồi một tia khổng lồ đánh trúng boss ba nhát liền. */
  tuat: {
    at: 0.8, secs: LAST_SECS,
    pull(a, c, u, s) {
      cloud(a, c, 70); const T = Math.floor(s * 24), r = 6 - 3 * ease(u);
      for (let i = 0; i < 9; i++) { const y = c.seed + (i / 9) * TAU + s * 2.6, k = clamp(u * 3 - i * 0.12) * (0.55 + 0.45 * rnd(T, i)); if (k <= 0) continue; a.bolt(by(c, y + 0.1, r + 0.6, 9.4), by(c, y, r, 0.05), { w: 0.5, jag: 0.8, k, seed: T * 11 + i, hot: 0xeaf7ff, body: 0x2f86ff }); const p = by(c, y, r, 0.2); if (a.often(12)) a.sparks(p.x, p.y, p.z, { n: 3, speed: 6, spread: 0.7, hex: 0x8ec8ff, life: 0.4, floor: c.y }); }
      for (let i = 0; i < 4; i++) { const h = 1.6 + i * 2.3, y = c.seed + s * 2.6 + rnd(T, i + 40) * TAU; a.bolt(by(c, y, r, h), by(c, y + 1.4, r, h + 0.6 * (rnd(T, i + 60) - 0.5)), { w: 0.3, jag: 0.9, k: 0.8 * u, seed: T * 5 + i, hot: 0xeaf7ff, body: 0x2f86ff }); }
    },
    burst(a, c) {
      for (const [i, w] of [0, 0.24, 0.46].entries()) a.play(0.24, (q) => { const T = Math.floor(q * 40), k = (1 - q / 0.24) * (1 - 0.2 * i), top = { x: c.x + (i - 1) * 2.4, y: c.y + 22, z: c.z + (i - 1) * 1.6 }, hit = { x: c.x, y: c.y + 4, z: c.z }; a.bolt(top, hit, { w: 3 - 0.5 * i, jag: 0.7, k, seed: T + i * 9, hot: 0xffffff, body: 0x2f86ff }); a.bolt(top, hit, { w: 1.5, jag: 1.3, k, seed: T + i * 9 + 4, hot: 0xeaf7ff, body: 0x2f86ff }); a.bolt(top, hit, { w: 1.7 - 0.3 * i, beam: true, k: 0.9 * k, seed: i, hot: 0xffffff, body: 0x2f86ff }); a.sprite('flare', hit.x, hit.y, hit.z, { size: 6.5, k: 0.85 * k, spin: i + q * 4, hot: 0xffffff, body: 0x2f86ff }); }, w);
      debris(a, { x: c.x, y: c.y + 3, z: c.z }, { n: 34, kind: 'link', hex: 0x6a7a92, glow: 0x4a9cff, heat: 2, speed: 14, up: 9, size: 0.55, area: 1.8, floor: c.y, life: 1.9 }); a.sparks(c.x, c.y + 3.6, c.z, { n: 190, speed: 19, spread: 1, hex: 0x8ec8ff, life: 1, size: 0.045, floor: c.y, area: 1.6 });
    },
    glow(a, c, q) {
      if (q < 0.8) cloud(a, c, 50 * (1 - q)); const T = Math.floor(q * 22), k = 1 - span(q, 0.75, 1.4); if (k <= 0.02) return;
      // Tia toả ngang trời như cuộn điện, không nằm trên sàn
      for (let i = 0; i < 14; i++) { const y = c.seed + (i / 14) * TAU + 0.5 * (rnd(T, i) - 0.5), h = 2 + 6.5 * rnd(T, i + 20); a.bolt(by(c, y, 1.2, 3.6), by(c, y + 0.4 * (rnd(T, i + 30) - 0.5), 5 + 3.5 * rnd(T, i + 50), h), { w: 0.42, jag: 1, k: k * (0.45 + 0.55 * rnd(T, i + 70)), reach: ease(q / 0.12), seed: T * 13 + i, hot: 0xeaf7ff, body: 0x2f86ff }); }
    },
  },
  /** Hợi: tấm giáp nung trắng từ bốn phía bay về ghép kín thành lò rèn quanh boss, rồi cả lò phun trào như núi lửa. */
  thiet_giac: {
    at: 0.85, secs: LAST_SECS,
    pull(a, c, u, s) {
      for (let i = 0; i < 24; i++) {
        const t0 = 0.02 + 0.022 * i, v = clamp((s - t0) / 0.24), f = (i + 0.5) / 24, y = c.seed + i * 2.4, h = 0.9 + 5.4 * f, r = 3.1 * Math.sin(Math.PI * (0.18 + 0.72 * f)) + 0.6, R = r + 6.5 * (1 - v) ** 1.5; if (s <= t0) continue; const p = by(c, y, R, h + 7 * (1 - v));
        a.solid('plate', { ...p, s: 2.9, ry: y, rx: -Math.PI / 2 + 0.9 * (f - 0.5) + 5 * (1 - v), hex: 0x55504c, glow: v < 1 ? 0xff5a14 : 0xffa050, heat: 0.35 + 1.1 * u * u + (v >= 1 ? 1.6 * Math.exp(-(s - t0 - 0.24) * 14) : 0) }); if (v >= 1 && s - t0 - 0.24 < 0.05) a.sparks(p.x, p.y, p.z, { n: 5, speed: 11, spread: 1, hex: 0xffd090, life: 0.5, size: 0.04, floor: c.y });
      }
      if (a.often(26 * u + 6)) { const p = by(c, Math.random() * TAU, 3, 1 + 5 * Math.random()), y = Math.random() * TAU; a.smoke('steam', p.x, p.y, p.z, 1, 2, 1.6, 0.6, { x: -Math.sin(y) * 7, y: 2, z: -Math.cos(y) * 7 }); }
    },
    burst(a, c) {
      debris(a, { x: c.x, y: c.y + 3, z: c.z }, { n: 24, kind: 'plate', hex: 0x55504c, glow: 0xff7a24, heat: 1.3, speed: 9, up: 11, size: 2.2, area: 2.4, floor: c.y, life: 2 }); a.smoke('fire', c.x, c.y + 3, c.z, 26, 10, 3, 0.7); a.smoke('smoke', c.x, c.y + 7, c.z, 14, 4, 3.2, 1.8, { x: 0, y: 5, z: 0 });
      a.play(0.3, (q) => a.sprite('flare', c.x, c.y + 3.6, c.z, { size: 5 + 14 * q, k: 0.8 * (1 - q / 0.3), spin: c.seed, hot: 0xfff0c8, body: 0xff5a14 }));
      a.play(0.55, () => { a.sparks(c.x, c.y + 4.6, c.z, { n: a.often(330), speed: 21, spread: 0.24, hex: 0xff9a30, grav: 14, life: 1.5, size: 0.075, trail: 0.055, floor: c.y, area: 0.9 }); });
      for (let i = 0; i < 3; i++) once(a, 0.02 + 0.16 * i, () => debris(a, { x: c.x, y: c.y + 4.5, z: c.z }, { n: 13, hex: 0x4a3a32, glow: 0xff7a28, heat: 1.1, speed: 6, up: 17, size: 0.8, area: 0.7, floor: c.y, life: 1.9 }));
    },
    glow(a, c, q) { if (q < 0.9) for (let i = 0; i < 4; i++) for (let n = a.often(30 * (1 - q)); n > 0; n--) { const p = by(c, c.seed + (i / 4) * TAU, 4.2, 0.2); a.smoke('steam', p.x, p.y, p.z, 1, 1, 1.5, 0.7, { x: 0, y: 17, z: 0 }); } },
  },
  /** Rồng: vảy vàng rời thân xoắn ốc bay lên trời trong một cột sáng, đè lên màn lột xác sẵn có. */
  hac_long_dia_tam: {
    at: 0.9, secs: LAST_SECS,
    pull(a, c, u, s) { scales(a, c, u, s); gather(a, { x: c.x, y: c.y + 6, z: c.z }, 11, 0xffd870, 110); },
    burst(a, c) { a.sparks(c.x, c.y + 6, c.z, { n: 210, speed: 24, spread: 0.7, hex: 0xffd060, grav: 5, life: 1.9, size: 0.08, area: 5 }); a.play(0.36, (q) => a.sprite('flare', c.x, c.y + 8, c.z, { size: 8 + 24 * q, k: 0.6 * (1 - q / 0.36), spin: c.seed, hot: 0xfff2c0, body: 0xffa020 })); },
    glow(a, c, q) { scales(a, c, 1, 0.9 + q); const k = fade(q, 0.08, 0.5, 0.8); a.bolt({ x: c.x, y: c.y + 34, z: c.z }, { x: c.x, y: c.y - 2, z: c.z }, { w: 15, beam: true, k: 0.45 * k, seed: c.seed, hot: 0xfff2c0, body: 0xffa828 }); },
  },
};

/** Điểm lệch sang ngang so với hướng nhìn của boss: `d` mét, cao `y`. */
const side = (c: Spot, d: number, y: number): V3 => ({ x: c.x + Math.cos(c.yaw) * d, y: c.y + y, z: c.z - Math.sin(c.yaw) * d });
/** Đôi sừng đá: chân bè ngoài thân, thân cong ra rồi ngọn chụm vào trên đầu boss. `k`: phần đã mọc. */
function horns(a: Brush, c: Spot, k: number, heat: number, shake: number) {
  const N = 20; for (const e of [-1, 1]) for (let i = 0; i < N; i++) { const f = i / (N - 1); if (f > k) break; const g = f * f, d = 4 + 2.4 * Math.sin(Math.PI * Math.min(1, f * 1.05)) - 2.6 * g, s = (1.55 - 1.3 * f) * Math.min(1, (k - f) * 9 + 0.15); a.solid('rock', { ...side(c, e * (d + shake), 0.2 + 9.4 * f - 9 * (1 - Math.min(1, k * 1.4)) * 0.3), s: [s, s * 1.25, s], ry: i * 1.3, rx: i * 0.7, hex: 0x6a6054, tone: 0.6 + 0.4 * rnd(i, e + 2), glow: f > 0.75 ? 0xffb050 : 0xff5a14, heat: heat * (0.06 + 0.85 * f * f) }); }
}
/** Tám thân tre, mỗi thân hai khúc. `s`: giây từ lúc bắt đầu mọc; `cut`: giây từ lúc bị phạt ngang, âm là chưa. */
function grove(a: Brush, c: Spot, s: number, cut: number) {
  const H = 5.4; for (let i = 0; i < 8; i++) {
    const y = c.seed + ((i + 0.3 * rnd(c.seed, i)) / 8) * TAU, r = 4.3 + 0.9 * rnd(c.seed, i + 9), k = ease((s - 0.03 * i) / 0.28), at = 4.2 + 0.9 * rnd(c.seed, i + 20); if (k <= 0) continue;
    const sway = 0.05 * Math.sin(s * 9 + i), base = at - H - (2 * H + 1) * (1 - k), gone = 1 - span(cut, 0.8, 1.25), hex = i % 3 ? 0x7da33a : 0xa8b04a, w = 3.1 + 0.8 * rnd(c.seed, i + 30), sink = 5 * span(cut, 0.75, 1.3);
    if (gone > 0.02) a.solid('column', { ...by(c, y, r, base + H / 2 - sink), s: [w, H, w], ry: y, rx: sway, hex, glow: 0xffa040, heat: cut < 0 ? 0 : 1.4 * Math.exp(-cut * 6) });
    // Khúc trên: trượt khỏi vết cắt, ngả ra ngoài rồi rơi
    const q = Math.max(0, cut - 0.05 - 0.02 * i), tilt = 1.25 * q * q * 2.2, z = 1 - span(cut, 0.55, 1.05); if (z > 0.02) a.solid('column', { ...by(c, y, r + 1.6 * q + 1.4 * Math.sin(Math.min(1.4, tilt)), at + (H / 2) * Math.cos(Math.min(1.4, tilt)) - (cut < 0 ? (2 * H + 1) * (1 - k) : 0) + 0.25 * Math.min(1, q * 12) - 5 * q * q), s: [w * z, H * z, w * z], ry: y, rx: cut < 0 ? sway : -Math.min(1.4, tilt), hex, glow: 0xffa040, heat: cut < 0 ? 0 : 1.4 * Math.exp(-cut * 6) });
  }
}
/** Hướng đầu mãng xà thứ `j` mổ ra. */
const heading = (c: Spot, j: number) => c.yaw + (j / 3) * TAU + 0.35;
/** Điểm trên thân mãng xà `j`: `f` 0 ở chân, 1 ở đầu; `hit`: đã mổ ra bao nhiêu. */
function cobra(c: Spot, j: number, f: number, rise: number, hit: number): V3 {
  const reach = f ** 3 * hit, y = heading(c, j) + (0.42 * Math.sin(f * 5.2) * (1 - f) + 0.55 * (1 - f)) * (1 - 0.6 * hit), r = 4.4 - 1.7 * Math.sin(Math.PI * Math.min(1, f * 1.2)) + 0.8 * f ** 3 + 2.6 * reach;
  return by(c, y, r, 0.2 + rise * (7.4 * Math.sin(f * 1.5) - 0.9 * f ** 9) - 2.8 * reach - 0.7 * (1 - rise));
}
function cobras(a: Brush, c: Spot, rise: number, hit: number, s: number) {
  const N = 24; for (let j = 0; j < 3; j++) {
    for (let i = 0; i < N; i++) { const f = i / N, p = cobra(c, j, f, rise, hit), q = cobra(c, j, (i + 1) / N, rise, hit), d = lay(p, q), hood = Math.max(0, 1 - Math.abs(f - 0.84) / 0.13) * span(rise, 0.6, 1), w = (1.25 - 0.5 * f) * Math.min(1, 0.4 + rise); a.solid('coil', { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2, s: [d.L * 1.12, w * (1 - 0.35 * hood), w * (1 + 2.1 * hood)], ry: d.ry, rz: d.rz, hex: i % 3 ? 0x2c5c34 : 0x9a9450, tone: 0.8 + 0.3 * rnd(i, j), glow: 0x9ee04a, heat: 0.05 + 0.4 * hood }); }
    const y = heading(c, j), h = cobra(c, j, 1, rise, hit), n = by({ ...c, x: h.x, y: h.y, z: h.z }, y, 0.35, 0); a.solid('scale', { ...n, s: [1.7, 1.5, 1.7], ry: y, rx: 0.15 - 0.5 * hit, hex: 0x34703a, glow: 0x9ee04a, heat: 0.15 });
    for (const e of [-1, 1]) { const x = Math.cos(y) * e, z = -Math.sin(y) * e, m = by({ ...c, x: h.x, y: h.y, z: h.z }, y, 1.15, 0); a.solid('fang', { x: m.x + x * 0.32, y: m.y - 0.1, z: m.z + z * 0.32, s: [1.1, 0.85, 1.1], rx: Math.PI, ry: y, hex: 0xf4f0d8, glow: 0xb8ff50, heat: 0.7 }); a.sprite('glow', m.x + x * 0.42, m.y + 0.42, m.z + z * 0.42, { size: 0.42, k: 0.95 * rise * (0.8 + 0.2 * Math.sin(s * 20)), hot: 0xffffd0, body: 0xffc818 }); }
  }
}
/** Bông tuyết sáu cánh dựng đứng sau lưng boss, cánh thò ra ngoài thân, mỗi cánh hai cặp nhánh. */
function flake(a: Brush, c: Spot, k: number, turn: number, heat: number) {
  const m = by(c, c.yaw + Math.PI, 1.9, 5.2), put = (d: number, an: number, off: number, L: number, w: number) => { const s = -Math.sin(an) * d, h = Math.cos(an) * d; a.solid('crystal', { x: m.x + Math.cos(c.yaw) * s, y: m.y + h, z: m.z - Math.sin(c.yaw) * s, s: [w, Math.max(0.01, L), w], ry: c.yaw, rz: an + off, hex: 0xb4e2fa, glow: 0xe6f8ff, heat }); };
  for (let i = 0; i < 6; i++) { const an = turn + (i / 6) * TAU; put(0, an, 0, 7.6 * k, 3); for (const [d, L, t] of [[3.4, 2.6, 0.3], [5.2, 1.9, 0.5]] as const) { const g = span(k, t, t + 0.35); if (g > 0) for (const e of [-1, 1]) put(d * k, an, e * 1.05, L * g, 2.4); } }
}
/** Mây giông cuộn trên đầu boss. */
function cloud(a: Brush, c: Spot, rate: number) { for (let n = a.often(rate); n > 0; n--) { const y = Math.random() * TAU, p = by(c, y, 5.5 * Math.sqrt(Math.random()), 8.8 + 1.5 * Math.random()); a.smoke('smoke', p.x, p.y, p.z, 1, 0.8, 3, 0.9, { x: -Math.cos(y) * 5, y: 0, z: Math.sin(y) * 5 }); } }
/** Hai dải vảy vàng xoắn quanh thân rồng, trôi lên trời. */
function scales(a: Brush, c: Spot, u: number, s: number) { const out = 1 - span(s, 1.7, 2.6); if (out > 0.02) for (let i = 0; i < 64; i++) { const v = (i / 64 + s * 0.42) % 1, y = c.seed + (i % 2) * Math.PI + v * 8 + s * 1.4, k = Math.min(1, 3 * u) * Math.sin(Math.PI * v) * out; if (k > 0.03) a.solid('scale', { ...by(c, y, 11 - 3.5 * v, -1 + 27 * v), s: 2.3 * Math.min(1, 1.6 * k), ry: y + Math.PI / 2, rx: 0.8, rz: s * 3 + i, hex: 0xffc850, glow: 0xffd870, heat: 0.7 + 0.9 * u }); } }
