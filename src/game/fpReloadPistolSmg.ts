import * as THREE from 'three';
import { registerReloadStyle, type ReloadSample } from './fpReloadApi';

/**
 * Nạp đạn thủ tục cho SÚNG LỤC và TIỂU LIÊN, học nguyên tắc nhịp CS2 (không dùng tài nguyên):
 * nghiêng súng lộ ổ → nhả băng (băng rơi có gia tốc) → tay trái đi lấy băng → nhét băng, vỗ, súng nảy →
 * kéo bệ trượt / cần lên đạn (giật ngược) → về tư thế. Mọi pha tính theo u = t / dur (dur do luật chơi quyết định).
 * Hệ súng: +Z về đầu nòng, +Y lên, +X sang TRÁI súng (GUN_L trong fpHandRig); đơn vị mét.
 * Trong kịch bản, lệch d[0] viết theo quy ước người đọc: âm = sang trái → được đổi dấu khi lấy mẫu (xv).
 */

/** Hình học súng tối thiểu (hệ súng) để đặt điểm đích tay. */
export interface GunGeom {
  min: THREE.Vector3; max: THREE.Vector3;
  /** Vị trí băng đạn lúc nghỉ (hệ súng); null nếu GLB không có node Magazine. */
  magRest: THREE.Vector3 | null;
}

type Anchor = 'magBottom' | 'below' | 'slide' | 'handle' | 'top' | 'side' | 'muzzleUnder';
type HandL = NonNullable<ReloadSample['leftHand']>;
type HandR = NonNullable<ReloadSample['rightHand']>;
type Ease = (x: number) => number;

/** Khoá hình: u (0..1), giá trị kênh, ease của đoạn TỚI khoá này. */
interface Key<T> { u: number; v: T; e?: Ease }
/** Đích tay trái: điểm neo + lệch (m) + trọng số + tư thế ngón. */
interface LKey { at: Anchor; d: [number, number, number]; w: number; hand: HandL }
/** Băng đạn: lệch so với chỗ nghỉ (m) + hiện / ẩn; hand: băng nằm trong tay trái (vị trí theo đích tay, d bỏ qua). */
interface MKey { d: [number, number, number]; vis: boolean; hand?: boolean }

/** Một kịch bản nạp: súng (ox,oy,oz,rx,ry,rz), tay trái, băng đạn, tư thế tay phải. */
export interface Script {
  gun: Key<number[]>[];
  left?: Key<LKey>[];
  mag?: Key<MKey>[];
  right?: { u: number; hand: HandR }[];
  /** Điểm neo tay trái khi nắm băng đã cắm đúng chỗ (mặc định 'magBottom'): băng trong tay = đích tay − (neo − chỗ nghỉ băng). */
  magGrip?: Anchor;
  /**
   * Khoảng u tay trái giữ hướng úp lòng bàn tay xuống nóc (ngón vắt ngang sang phải). Giữ suốt khoảng (không bật/tắt theo
   * từng khoá) để hướng tay không nhảy; đầu/cuối khoảng trùng lúc trọng số đích tay ≈ 0 nên tay vào/ra mềm.
   */
  topSpan?: [number, number];
}

/** Úp bàn tay lên nóc (lòng quay xuống −Y, ngón chĩa sang +X) — cùng quy ước khung với rackQuat('top') trong fpHandRig. */
const TOP_Q = (() => {
  const Z = new THREE.Vector3(0, 1, 0), Y = new THREE.Vector3(1, 0, 0), X = new THREE.Vector3().crossVectors(Y, Z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
})();

// ---- ease ----
export const ease = {
  lin: (x: number) => x,
  inOut: (x: number) => x * x * (3 - 2 * x),
  out: (x: number) => 1 - (1 - x) ** 3,
  in: (x: number) => x * x * x,
  /** Vượt quá rồi về (quán tính khi dừng tay). */
  back: (x: number) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; },
  /** Rơi tự do (gia tốc). */
  fall: (x: number) => x * x,
} satisfies Record<string, Ease>;

/** Tìm đoạn khoá chứa u → (khoá trước, khoá sau, tỉ lệ đã ease). */
function seg<T>(keys: Key<T>[], u: number): [Key<T>, Key<T>, number] {
  if (u <= keys[0].u) return [keys[0], keys[0], 0];
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    if (u <= b.u) { const a = keys[i - 1]; const x = (u - a.u) / Math.max(1e-6, b.u - a.u); return [a, b, (b.e ?? ease.inOut)(x)]; }
  }
  const last = keys[keys.length - 1];
  return [last, last, 0];
}

const D = THREE.MathUtils.degToRad;
const G0 = [0, 0, 0, 0, 0, 0];
/** Tư thế súng: lệch (m) + xoay (độ) → mảng kênh. */
const g = (ox: number, oy: number, oz: number, rx: number, ry: number, rz: number) => [ox, oy, oz, D(rx), D(ry), D(rz)];

// ---- kịch bản ----

/** Mốc thay băng khớp MAG_SWAP (fpHandRig.ts): kéo 0,14–0,28 · ẩn 0,38–0,46 · đưa lên 0,46–0,56 · cắm 0,56–0,65 → vỗ 0,68, lên đạn sau 0,74. Súng giữ nghiêng lộ ổ suốt 0,14–0,65. */
/** Súng lục băng ở báng (Glock, USP-S, P2000, P250, Five-SeveN, CZ75, Tec-9): bấm nút → rơi → nhét → vỗ → kéo bệ trượt. */
function pistolScript(o: { roll?: number; heavy?: number; slideLate?: number } = {}): Script {
  const r = o.roll ?? 1, h = o.heavy ?? 1, s = o.slideLate ?? 0;
  return {
    gun: [
      { u: 0, v: G0 },
      // CS2 (Glock 14.3–15.0 s): súng gần nằm ngang, nòng quay sang trái ~45°, ngóc ít (~10°), nghiêng phải nhẹ
      { u: 0.1, v: g(0.004, 0.02, -0.01, 6 * h, 24, -4 * r), e: ease.out },             // hất nòng sang trái
      { u: 0.14, v: g(0.006, 0.024, -0.012, 8 * h, 34, -6 * r), e: ease.inOut },        // ngón cái bấm nút (MAG_SWAP.pull 0,14)
      { u: 0.28, v: g(0.004, 0.028, -0.012, 10 * h, 42, -8 * r), e: ease.inOut },       // băng ra hết
      { u: 0.46, v: g(0.0, 0.03, -0.01, 12 * h, 46, -8 * r) },                          // chờ băng mới (up 0,46)
      { u: 0.56, v: g(0.0, 0.03, -0.01, 11 * h, 44, -8 * r) },                          // băng tới miệng ổ (seat 0,56)
      { u: 0.65, v: g(-0.004, 0.026, -0.01, 9 * h, 38, -6 * r), e: ease.in },           // băng vào hẳn (seat 0,65)
      { u: 0.68, v: g(-0.006, 0.036, -0.014, 14 * h, 32, -5 * r), e: ease.out },        // vỗ: súng nảy lên
      { u: 0.74 + s, v: g(-0.01, 0.0, -0.01, 10, 6, -4), e: ease.inOut },               // hạ về, tay trái úp qua nóc
      { u: 0.8 + s, v: g(-0.01, 0.0, -0.04, 12, 6, -4), e: ease.out },                  // kéo bệ trượt về sau
      { u: 0.85 + s, v: g(0, 0.01, 0.006, -4 * h, 2, 0), e: ease.back },                // nhả: bệ đập tới, súng hẩy
      { u: 1, v: G0, e: ease.inOut },
    ],
    left: [
      { u: 0, v: { at: 'magBottom', d: [-0.03, -0.06, 0.02], w: 0, hand: 'open' } },
      { u: 0.14, v: { at: 'below', d: [0, 0, 0], w: 1, hand: 'open' }, e: ease.out },
      { u: 0.34, v: { at: 'below', d: [0.01, -0.02, 0.01], w: 1, hand: 'mag' }, e: ease.inOut },   // lấy băng ở thắt lưng
      { u: 0.5, v: { at: 'magBottom', d: [0, -0.09, 0], w: 1, hand: 'mag' }, e: ease.out },       // đưa băng thẳng hàng dưới báng
      { u: 0.6, v: { at: 'magBottom', d: [0, 0, 0], w: 1, hand: 'mag' }, e: ease.in },            // đẩy dọc trục ổ tới khi vào hẳn
      { u: 0.64, v: { at: 'magBottom', d: [0, -0.05, 0], w: 1, hand: 'open' }, e: ease.out },     // gót tay bật ra
      { u: 0.72 + s, v: { at: 'top', d: [0, 0.015, 0], w: 1, hand: 'pinch' }, e: ease.inOut },    // úp qua nóc, kẹp bệ trượt
      { u: 0.79 + s, v: { at: 'top', d: [0, 0.015, -0.035], w: 1, hand: 'pinch' }, e: ease.out },  // kéo
      { u: 0.84 + s, v: { at: 'top', d: [-0.05, 0.05, -0.02], w: 1, hand: 'open' }, e: ease.out },   // buông, nhấc tay ra
      { u: 0.88 + s / 2, v: { at: 'side', d: [-0.09, 0.0, 0], w: 1, hand: 'open' }, e: ease.inOut },        // ra hẳn bên trái thân (đường cong, không xuyên)
      { u: 0.93, v: { at: 'magBottom', d: [-0.06, -0.06, 0.02], w: 1, hand: 'open' }, e: ease.inOut },        // vòng xuống dưới báng
      { u: 0.97, v: { at: 'magBottom', d: [-0.02, -0.07, 0.04], w: 0, hand: 'grip' }, e: ease.inOut }, // nhả đích từ dưới thân
    ],
    mag: [
      { u: 0, v: { d: [0, 0, 0], vis: true } },
      { u: 0.13, v: { d: [0, 0, 0], vis: true } },
      { u: 0.17, v: { d: [0, -0.04, 0.005], vis: true }, e: ease.in },                  // tuột khỏi báng
      { u: 0.3, v: { d: [0.02, -0.55, 0.03], vis: true }, e: ease.fall },               // rơi
      { u: 0.301, v: { d: [0, -0.3, 0], vis: false }, e: ease.lin },
      { u: 0.33, v: { d: [0, -0.3, 0], vis: false } },
      { u: 0.331, v: { d: [0, 0, 0], vis: true, hand: true }, e: ease.lin },          // băng mới trong tay (tay ở thắt lưng)
      { u: 0.6, v: { d: [0, 0, 0], vis: true, hand: true } },
      { u: 0.601, v: { d: [0, 0, 0], vis: true }, e: ease.lin },                      // đã vào báng: tay buông
      { u: 1, v: { d: [0, 0, 0], vis: true } },
    ],
    right: [{ u: 0, hand: 'grip' }, { u: 0.12, hand: 'press' }, { u: 0.17, hand: 'grip' }],
    topSpan: [0.7, 1],
  };
}

/** R8 (ổ quay): bật ổ sang trái, hất đẩy vỏ, nhét kẹp nạp nhanh, gạt ổ vào, xoay khẽ. */
function revolverScript(): Script {
  return {
    gun: [
      { u: 0, v: G0 },
      { u: 0.12, v: g(-0.01, 0.02, -0.01, 6, 14, 36), e: ease.out },        // lật súng sang trái, ổ bật ra
      { u: 0.22, v: g(-0.02, 0.0, -0.03, 28, 12, 24), e: ease.out },      // dựng nòng lên: vỏ rơi
      { u: 0.3, v: g(-0.02, -0.005, -0.028, 24, 12, 26), e: ease.back },
      { u: 0.42, v: g(-0.02, -0.01, -0.02, 45, 14, 26), e: ease.inOut },      // CS2: nòng chĩa lên ~45–50° nhận kẹp đạn
      { u: 0.66, v: g(-0.02, -0.014, -0.02, 50, 14, 28) },
      { u: 0.76, v: g(0.004, 0.015, -0.01, 4, -4, -18), e: ease.back },     // gạt ổ vào: hẩy cổ tay
      { u: 0.86, v: g(0, 0.004, 0, 0, 0, -6), e: ease.out },
      { u: 1, v: G0, e: ease.inOut },
    ],
    left: [
      { u: 0, v: { at: 'side', d: [-0.05, -0.04, 0], w: 0, hand: 'open' } },
      { u: 0.12, v: { at: 'side', d: [-0.01, -0.03, 0.01], w: 1, hand: 'press' }, e: ease.out },   // ngón cái giữ ổ
      { u: 0.22, v: { at: 'side', d: [-0.01, -0.03, 0.03], w: 1, hand: 'press' } },              // đẩy cần hất vỏ
      { u: 0.34, v: { at: 'side', d: [-0.04, -0.1, 0.04], w: 1, hand: 'pinch' }, e: ease.inOut },  // lấy kẹp nạp nhanh (thấp, trước)
      { u: 0.5, v: { at: 'side', d: [-0.04, -0.02, -0.04], w: 1, hand: 'pinch' }, e: ease.out },
      { u: 0.62, v: { at: 'side', d: [-0.03, 0.0, -0.02], w: 1, hand: 'pinch' }, e: ease.in },  // ấn vào ổ, vặn
      { u: 0.72, v: { at: 'side', d: [-0.035, 0.0, -0.01], w: 1, hand: 'open' } },
      { u: 0.78, v: { at: 'side', d: [-0.05, -0.08, 0.02], w: 0.6, hand: 'open' }, e: ease.out },
      { u: 0.9, v: { at: 'side', d: [-0.05, -0.1, 0.04], w: 0, hand: 'open' } },
    ],
    right: [{ u: 0, hand: 'grip' }],
  };
}

/** Deagle: nặng, bấm nút, băng rơi, gõ băng mới, tay trái vòng QUA nóc kéo bệ (overhand), súng giật mạnh. */
function deagleScript(): Script {
  const s = pistolScript({ roll: 1.25, heavy: 1.4, slideLate: 0.02 });
  // Bệ trượt: tay trái chụp từ trên (overhand), súng lật sang trái nhiều hơn
  s.gun[8] = { u: 0.74, v: g(-0.035, -0.03, -0.01, -4, 18, 30), e: ease.inOut };
  s.gun[9] = { u: 0.8, v: g(-0.03, -0.02, -0.05, 0, 20, 34), e: ease.out };
  s.gun[10] = { u: 0.85, v: g(0, 0.025, 0.012, -9, 4, 8), e: ease.back };
    return s;
}

/** Hai khẩu Beretta: chụm hai súng, nhả hai băng, mỗi súng cúi xuống lần lượt (tay trái bận cầm súng: không dùng đích tay). */
function dualScript(): Script {
  return {
    gun: [
      { u: 0, v: G0 },
      { u: 0.1, v: g(-0.02, 0.02, -0.02, 18, 10, -14), e: ease.out },        // chụm vào giữa, ngửa lên: băng tuột
      { u: 0.2, v: g(-0.02, 0.03, -0.02, 22, 10, -16), e: ease.back },
      { u: 0.32, v: g(0.0, 0.03, -0.03, 2, 4, -12), e: ease.inOut },          // hạ nhẹ, vẫn trong khung hình (35%: không tụt dưới mép)
      { u: 0.46, v: g(0.0, 0.034, -0.03, 4, 4, -14) },
      { u: 0.56, v: g(0.004, 0.02, -0.02, 10, -4, -18), e: ease.back },       // dập băng vào
      { u: 0.66, v: g(0.0, -0.02, -0.03, -14, -6, 8), e: ease.inOut },       // lần lượt bên kia
      { u: 0.78, v: g(0.0, 0.015, -0.02, 8, -8, 16), e: ease.back },
      { u: 0.86, v: g(0, 0.012, -0.03, 6, 0, 0), e: ease.out },              // kéo hai bệ (hẩy cùng lúc)
      { u: 0.9, v: g(0, 0.0, 0.01, -4, 0, 0), e: ease.back },
      { u: 1, v: G0, e: ease.inOut },
    ],
    mag: [
      { u: 0, v: { d: [0, 0, 0], vis: true } },
      { u: 0.1, v: { d: [0, 0, 0], vis: true } },
      { u: 0.11, v: { d: [0.015, -0.03, 0.01], vis: true }, e: ease.lin },          // tuột ra, lệch ra ngoài (tránh ngón út phải)
      { u: 0.17, v: { d: [0.07, -0.4, 0.03], vis: true }, e: ease.fall },          // rơi nhanh, chéo ra ngoài
      { u: 0.171, v: { d: [0, -0.2, 0], vis: false }, e: ease.lin },
      { u: 0.4, v: { d: [0, -0.2, 0], vis: false } },
      { u: 0.52, v: { d: [0, -0.2, 0], vis: false } },
      { u: 0.521, v: { d: [0, 0, 0], vis: true }, e: ease.lin },                      // băng mới hiện khi đã vào báng (không xuyên ngón út phải)
      { u: 1, v: { d: [0, 0, 0], vis: true } },
    ],
    right: [{ u: 0, hand: 'grip' }, { u: 0.08, hand: 'press' }, { u: 0.16, hand: 'grip' }],
  };
}

/** Tiểu liên băng thẳng ở thân trước (MP7, MP5-SD, UMP-45): nghiêng, rút băng, nhét, vỗ, kéo cần lên đạn phía trên. */
function smgScript(o: { roll?: number; slap?: boolean; handleFwd?: boolean } = {}): Script {
  const r = o.roll ?? 1;
  return {
    gun: [
      { u: 0, v: G0 },
      { u: 0.1, v: g(0.01, 0.02, -0.02, 8, -10, -22 * r), e: ease.out },
      { u: 0.2, v: g(0.012, 0.024, -0.02, 10, -12, -26 * r), e: ease.back },    // giật băng ra: súng hẩy theo
      { u: 0.28, v: g(0.01, 0.03, -0.02, 12, -12, -26 * r) },                   // băng ra hết (MAG_SWAP.pull)
      { u: 0.46, v: g(-0.01, 0.05, -0.01, 18, -8, -24 * r) },                   // nghiêng lộ ổ chờ băng mới (up 0,46)
      { u: 0.65, v: g(-0.01, 0.04, -0.015, 16, -6, -18 * r), e: ease.in },     // nhét vào hẳn (seat 0,65)
      { u: 0.68, v: g(-0.01, 0.056, -0.02, 22, -6, -14 * r), e: ease.out },       // vỗ đáy băng
      { u: 0.74, v: g(-0.035, -0.03, -0.02, -2, 18, 28 * r), e: ease.inOut },      // xoay lộ cần lên đạn
      { u: 0.8, v: g(-0.03, -0.024, -0.035, 2, 20, 30 * r), e: ease.out },      // kéo cần
      { u: 0.85, v: g(0, 0.02, 0.008, -5, 4, 6 * r), e: ease.back }, // thả / đập cần (HK slap)
      { u: 1, v: G0, e: ease.inOut },
    ],
    left: [
      { u: 0, v: { at: 'magBottom', d: [0, -0.03, 0], w: 0.4, hand: 'grip' } },
      { u: 0.1, v: { at: 'magBottom', d: [0, 0, 0], w: 1, hand: 'mag' }, e: ease.out },          // nắm băng
      { u: 0.2, v: { at: 'magBottom', d: [-0.01, -0.12, -0.01], w: 1, hand: 'mag' }, e: ease.out }, // giật ra dọc trục ổ
      { u: 0.3, v: { at: 'below', d: [0, 0, 0], w: 1, hand: 'open' }, e: ease.inOut },          // vứt, lấy băng mới
      { u: 0.4, v: { at: 'below', d: [0, -0.01, 0.02], w: 1, hand: 'mag' } },
      { u: 0.5, v: { at: 'magBottom', d: [0, -0.09, 0], w: 1, hand: 'mag' }, e: ease.out },
      { u: 0.57, v: { at: 'magBottom', d: [0, 0, 0], w: 1, hand: 'mag' }, e: ease.in },
      { u: 0.61, v: { at: 'magBottom', d: [0, -0.05, 0], w: 1, hand: 'open' }, e: ease.out },
      { u: 0.71, v: { at: 'handle', d: [-0.015, 0.0, 0], w: 1, hand: 'pinch' }, e: ease.inOut },
      { u: 0.78, v: { at: 'handle', d: [-0.015, 0.0, -0.03], w: 1, hand: 'pinch' }, e: ease.out },
      { u: o.slap ? 0.81 : 0.84, v: { at: 'handle', d: [-0.06, -0.06, 0.0], w: 1, hand: 'open' }, e: ease.out },
      { u: 0.9, v: { at: 'magBottom', d: [-0.05, -0.08, 0.06], w: 1, hand: 'open' }, e: ease.inOut }, // vòng ra trái, xuống dưới thân
      { u: 0.97, v: { at: 'magBottom', d: [0, -0.07, 0.08], w: 0, hand: 'grip' }, e: ease.inOut },    // nhả đích từ dưới, phía trước
    ],
    mag: [
      { u: 0, v: { d: [0, 0, 0], vis: true } },
      { u: 0.1, v: { d: [0, 0, 0], vis: true, hand: true } },                         // tay nắm băng cũ
      { u: 0.2, v: { d: [-0.01, -0.12, -0.01], vis: true, hand: true } },
      { u: 0.201, v: { d: [-0.01, -0.12, -0.01], vis: true }, e: ease.lin },           // buông: băng cũ rơi
      { u: 0.29, v: { d: [-0.05, -0.45, 0], vis: true }, e: ease.fall },
      { u: 0.291, v: { d: [0, -0.3, 0], vis: false }, e: ease.lin },
      { u: 0.39, v: { d: [0, -0.3, 0], vis: false } },
      { u: 0.391, v: { d: [0, 0, 0], vis: true, hand: true }, e: ease.lin },          // băng mới trong tay
      { u: 0.57, v: { d: [0, 0, 0], vis: true, hand: true } },
      { u: 0.571, v: { d: [0, 0, 0], vis: true }, e: ease.lin },
      { u: 1, v: { d: [0, 0, 0], vis: true } },
    ],
    right: [{ u: 0, hand: 'grip' }],
  };
}

/** MAC-10 / MP9: băng ở báng như súng lục, nhưng tay phải giữ, tay trái nhét; kéo khoá trên nóc. */
function smgGripMagScript(): Script {
  const s = pistolScript({ roll: 0.9, heavy: 1.1 });
  s.left![6] = { u: 0.72, v: { at: 'handle', d: [0, 0.0, 0], w: 1, hand: 'pinch' }, e: ease.inOut };
  s.left![7] = { u: 0.79, v: { at: 'handle', d: [0, 0.0, -0.03], w: 1, hand: 'pinch' }, e: ease.out };
  s.left![8] = { u: 0.84, v: { at: 'handle', d: [-0.04, -0.06, 0.0], w: 1, hand: 'open' }, e: ease.out };
  return s;
}

/**
 * P90: băng nằm trên nóc (nhịp đổi băng chung đã tắt cho P90 trong fpHandRig) — tay trái nắm đuôi băng, NHẤC lên khỏi nóc
 * rồi ra sau-trái (không rút dọc trục qua tay phải), lấy băng mới, đặt từ trên xuống, lòng bàn tay ấn; kéo cần bên trái.
 */
function p90Script(): Script {
  return {
    gun: [
      { u: 0, v: G0 },
      { u: 0.12, v: g(-0.02, -0.02, -0.03, -4, 8, 70), e: ease.out },      // lật nóc sang trái, hạ súng về phía tay
      { u: 0.26, v: g(-0.018, -0.012, -0.04, -2, 9, 75), e: ease.back },   // nhấc băng: súng hẩy nhẹ
      { u: 0.46, v: g(-0.02, -0.02, -0.04, -4, 8, 75) },
      { u: 0.6, v: g(-0.02, -0.03, -0.04, -7, 8, 75), e: ease.in },        // ấn băng mới xuống: súng lún
      { u: 0.64, v: g(-0.018, -0.016, -0.04, -2, 8, 70), e: ease.out },   // nảy
      { u: 0.74, v: g(-0.03, -0.026, -0.02, -2, 18, 26), e: ease.inOut },   // cần lên đạn bên trái
      { u: 0.8, v: g(-0.028, -0.022, -0.035, 2, 18, 28), e: ease.out },
      { u: 0.85, v: g(-0.01, 0.01, 0.006, -5, 6, 8), e: ease.back },
      { u: 1, v: G0, e: ease.inOut },
    ],
    left: [
      { u: 0, v: { at: 'side', d: [-0.04, -0.08, 0], w: 0, hand: 'open' } },
      { u: 0.08, v: { at: 'top', d: [-0.05, 0.01, 0], w: 1, hand: 'open' }, e: ease.out },       // vòng lên trên nóc từ bên trái
      { u: 0.14, v: { at: 'top', d: [0, 0, 0], w: 1, hand: 'mag' }, e: ease.inOut },            // nắm băng trên nóc
      { u: 0.22, v: { at: 'top', d: [0, 0.03, 0.02], w: 1, hand: 'mag' }, e: ease.out },       // nhấc thẳng lên khỏi nóc
      { u: 0.28, v: { at: 'top', d: [-0.08, 0.0, 0.0], w: 1, hand: 'mag' }, e: ease.inOut }, // đưa ra sau-trái, buông
      { u: 0.36, v: { at: 'below', d: [-0.04, 0, 0], w: 1, hand: 'open' }, e: ease.inOut },
      { u: 0.44, v: { at: 'below', d: [-0.04, 0, 0.02], w: 1, hand: 'mag' } },                  // lấy băng mới
      { u: 0.52, v: { at: 'top', d: [-0.06, 0.03, 0], w: 1, hand: 'mag' }, e: ease.out },       // đưa lên trên nóc, bên trái
      { u: 0.56, v: { at: 'top', d: [0, 0.03, 0], w: 1, hand: 'mag' }, e: ease.inOut },         // thẳng hàng trên nóc
      { u: 0.6, v: { at: 'top', d: [0, 0, 0], w: 1, hand: 'mag' }, e: ease.in },                // đặt xuống, ấn
      { u: 0.65, v: { at: 'top', d: [-0.05, 0.0, 0], w: 1, hand: 'open' }, e: ease.out },      // nhấc tay khỏi băng
      { u: 0.74, v: { at: 'handle', d: [-0.03, 0, 0], w: 1, hand: 'pinch' }, e: ease.inOut },
      { u: 0.81, v: { at: 'handle', d: [-0.03, 0, -0.03], w: 1, hand: 'pinch' }, e: ease.out },
      { u: 0.86, v: { at: 'handle', d: [-0.06, -0.06, 0], w: 1, hand: 'open' }, e: ease.out },
      { u: 0.91, v: { at: 'side', d: [-0.06, -0.1, 0.02], w: 1, hand: 'open' }, e: ease.inOut },      // xuống dưới thân bên trái
      { u: 0.97, v: { at: 'magBottom', d: [0, -0.08, 0.14], w: 0, hand: 'grip' }, e: ease.inOut },   // nhả đích dưới-trước (tay cầm phía trước)
    ],
    mag: [
      { u: 0, v: { d: [0, 0, 0], vis: true } },
      { u: 0.14, v: { d: [0, 0, 0], vis: true } },
      { u: 0.141, v: { d: [0, 0, 0], vis: true, hand: true }, e: ease.lin },          // băng cũ trong tay
      { u: 0.28, v: { d: [0, 0, 0], vis: true, hand: true } },
      { u: 0.281, v: { d: [-0.08, 0.0, 0.0], vis: true }, e: ease.lin },           // buông: rơi ra ngoài bên trái
      { u: 0.36, v: { d: [-0.12, -0.3, 0.0], vis: true }, e: ease.fall },
      { u: 0.361, v: { d: [0, 0.3, 0], vis: false }, e: ease.lin },
      { u: 0.44, v: { d: [0, 0.3, 0], vis: false } },
      { u: 0.441, v: { d: [0, 0, 0], vis: true, hand: true }, e: ease.lin },          // băng mới trong tay
      { u: 0.6, v: { d: [0, 0, 0], vis: true, hand: true } },
      { u: 0.601, v: { d: [0, 0, 0], vis: true }, e: ease.lin },
      { u: 1, v: { d: [0, 0, 0], vis: true } },
    ],
    magGrip: 'top',
    topSpan: [0, 1],
    right: [{ u: 0, hand: 'grip' }],
  };
}

/** PP-Bizon: ổ xoắn dưới ốp — kéo ổ ra phía trước-xuống, nhét ổ mới, vỗ, kéo khoá bên phải (tay trái với qua). */
function bizonScript(): Script {
  const s = smgScript({ roll: 1.1 });
  s.magGrip = 'muzzleUnder';
  s.left![1] = { u: 0.1, v: { at: 'muzzleUnder', d: [0, 0, 0], w: 1, hand: 'mag' }, e: ease.out };
  s.left![2] = { u: 0.2, v: { at: 'muzzleUnder', d: [0, -0.08, 0.06], w: 1, hand: 'mag' }, e: ease.out };   // kéo ổ ra trước-xuống
  s.left![5] = { u: 0.5, v: { at: 'muzzleUnder', d: [0, -0.07, 0.06], w: 1, hand: 'mag' }, e: ease.out };
  s.left![6] = { u: 0.57, v: { at: 'muzzleUnder', d: [0, 0, 0], w: 1, hand: 'mag' }, e: ease.in };
  s.mag![2] = { u: 0.2, v: { d: [0, -0.08, 0.06], vis: true, hand: true } };
  s.mag![3] = { u: 0.201, v: { d: [0, -0.08, 0.06], vis: true }, e: ease.lin };
  return s;
}

// ---- động tác theo video CS2 (chỉ động tác; tư thế nghỉ giữ nguyên, khoá cuối luôn = 0) ----

/** Cộng thêm góc ngóc nòng (độ) cho các khoá súng trong pha thay băng [u0, u1]. */
function addPitch(s: Script, deg: number, u0 = 0.1, u1 = 0.68, axis = 3): Script {
  for (const k of s.gun) if (k.u >= u0 && k.u <= u1) { k.v = k.v.slice(); k.v[axis] += D(deg); }
  return s;
}
/** Bớt góc quay nòng trái của kiểu súng lục cho tiểu liên băng ở báng (CS2: MP9 / MAC-10 dựng ngóc, không quay ngang). */
const lessYaw = (s: Script) => { for (const k of s.gun) if (k.u >= 0.1 && k.u <= 0.68) { k.v = k.v.slice(); k.v[4] *= 0.3; } return s; };
/** Thay đuôi kịch bản (lên đạn): bỏ khoá súng từ gu, khoá tay trái từ lu, nối khoá mới. */
function withTail(s: Script, gu: number, gun: Key<number[]>[], lu: number, left: Key<LKey>[]): Script {
  s.gun = [...s.gun.filter((k) => k.u < gu), ...gun];
  s.left = [...(s.left ?? []).filter((k) => k.u < lu), ...left];
  return s;
}
/** Tay trái nhả về chỗ cầm từ dưới thân (không xuyên thân). */
const leftHome = (fwd = 0): Key<LKey>[] => [
  { u: 0.9, v: { at: 'side', d: [-0.09, 0.0, 0], w: 1, hand: 'open' }, e: ease.inOut },   // ra hẳn bên trái thân trước
  { u: 0.94, v: { at: 'magBottom', d: [-0.05, -0.08, 0.05 + fwd], w: 1, hand: 'open' }, e: ease.inOut },
  { u: 0.98, v: { at: 'magBottom', d: [0, -0.07, 0.08 + fwd], w: 0, hand: 'grip' }, e: ease.inOut },
];
/**
 * Tay trái về chỗ cầm từ MẶT TRÁI thân, ngang tầm chỗ cầm (MP7, UMP-45 / MP5-SD). leftHome vòng xuống dưới đáy băng
 * ~30 cm: lúc trọng số đích tắt (0,94–0,98) cổ tay bật thẳng lên chỗ cầm trong ~1 khung, lòng bàn tay lún thân (70–75
 * điểm). Ở đây đích cuối nằm sát ngoài mặt trái (đích trong thân bị rig đẩy ra ~8 cm) → trọng số tắt dần, cổ tay ôm vào
 * chỗ cầm từ bên trái, quãng trượt vài cm. fwd: lệch tới trước so với neo 'side'.
 */
const leftSideHome = (fwd: number, grip?: [number, number, number]): Key<LKey>[] => grip ? [
  // grip = chỗ cầm thật so với neo 'side' (đo cổ tay trái lúc nghỉ, hệ súng): đích cuối trùng chỗ cầm, trọng số và quãng
  // còn lại cùng về 0 → không còn cú trượt ngang ở u≈0,98 (MP7 21 / UMP-45 16 điểm)
  { u: 0.88, v: { at: 'side', d: [-0.12, 0.01, 0.0], w: 1, hand: 'open' }, e: ease.inOut },
  { u: 0.94, v: { at: 'side', d: [-0.05, grip[1], grip[2]], w: 1, hand: 'open' }, e: ease.inOut },
  { u: 1, v: { at: 'side', d: grip, w: 0, hand: 'grip' }, e: ease.inOut },
] : [
  { u: 0.9, v: { at: 'side', d: [-0.12, 0.01, 0.0], w: 1, hand: 'open' }, e: ease.inOut },
  { u: 0.95, v: { at: 'side', d: [-0.04, -0.03, fwd], w: 1, hand: 'open' }, e: ease.inOut },
  { u: 0.99, v: { at: 'side', d: [-0.02, -0.021, fwd], w: 0, hand: 'grip' }, e: ease.inOut },
];
/** Đầu lượt nạp, đối xứng leftSideHome: rời chỗ cầm sang mặt trái (ngoài thân) rồi mới xuống băng — đường thẳng chỗ cầm →
 * đáy băng đi sát dưới thân, rig đẩy bàn tay ra ngang từng khung, ngón lút thân (UMP-45 45–75 điểm ở u 0,014–0,03). */
function leftSideLeave(s: Script, fwd: number): Script {
  s.left = [
    { u: 0, v: { at: 'side', d: [-0.02, -0.021, fwd], w: 0, hand: 'grip' } },
    { u: 0.05, v: { at: 'side', d: [-0.07, -0.05, fwd * 0.5], w: 1, hand: 'open' }, e: ease.inOut },
    ...(s.left ?? []).filter((k) => k.u >= 0.1),
  ];
  return s;
}
/** Mặc định (tay cầm ngay trước băng). */
const LEFT_HOME = leftHome();

/** MP9 (CS2): súng dựng ngóc ~50° khi thay băng; cuối lượt tay trái úp nóc đuôi kéo cần. */
function mp9Script(): Script {
  const s = addPitch(lessYaw(smgGripMagScript()), 20);
  s.topSpan = [0.7, 1];
  return withTail(s, 0.72, [
    { u: 0.74, v: g(-0.01, 0.0, -0.01, 18, 2, 4), e: ease.inOut },
    { u: 0.8, v: g(-0.01, 0.0, -0.035, 20, 2, 4), e: ease.out },       // kéo cần về sau
    { u: 0.86, v: g(0, 0.01, 0.006, -3, 0, 2), e: ease.back },         // nhả: cần đập tới
    { u: 1, v: G0, e: ease.inOut },
  ], 0.7, [
    { u: 0.73, v: { at: 'top', d: [0, 0.015, -0.03], w: 1, hand: 'pinch' }, e: ease.inOut },   // úp nóc đuôi
    { u: 0.8, v: { at: 'top', d: [0, 0.015, -0.07], w: 1, hand: 'pinch' }, e: ease.out },      // kéo về sau
    { u: 0.85, v: { at: 'top', d: [-0.05, 0.05, -0.05], w: 1, hand: 'open' }, e: ease.out },   // buông, nhấc
    ...LEFT_HOME,
  ]);
}

/** MAC-10 (CS2): súng dựng ngóc thêm ~45° khi thay băng; sau đó lăn ngang ~80° sang phải, tay trái úp kéo núm trên nóc. */
function mac10Script(): Script {
  const s = addPitch(lessYaw(smgGripMagScript()), 40);
  s.topSpan = [0.7, 1];
  return withTail(s, 0.72, [
    { u: 0.79, v: g(-0.01, -0.015, 0.02, 8, 0, -50), e: ease.inOut },   // lăn ngang phải (CS2 ~80°, giảm còn 50° để cánh tay trái không che camera)
    { u: 0.84, v: g(-0.01, -0.015, -0.005, 8, 0, -52), e: ease.out },    // kéo núm
    { u: 0.92, v: g(0, 0.01, 0.004, 2, 0, -24), e: ease.out },        // nhả, lăn về
    { u: 1, v: G0, e: ease.inOut },
  ], 0.7, [
    { u: 0.79, v: { at: 'top', d: [0, 0.005, 0.05], w: 1, hand: 'pinch' }, e: ease.inOut },
    { u: 0.84, v: { at: 'top', d: [0, 0.005, 0.015], w: 1, hand: 'pinch' }, e: ease.out },
    { u: 0.88, v: { at: 'top', d: [-0.06, 0.01, 0.04], w: 1, hand: 'open' }, e: ease.out },
    { u: 0.91, v: { at: 'side', d: [-0.1, 0.0, 0], w: 1, hand: 'open' }, e: ease.inOut },      // ra hẳn bên trái trước
    { u: 0.95, v: { at: 'magBottom', d: [-0.07, -0.11, 0.05], w: 1, hand: 'open' }, e: ease.inOut }, // dưới băng, tránh băng ở báng
    { u: 0.985, v: { at: 'magBottom', d: [0, -0.09, 0.09], w: 0, hand: 'grip' }, e: ease.inOut },
  ]);
}

/** MP7 (CS2): ngóc thêm ~40° khi thay băng; cuối lượt nắm chữ T ở đuôi trên kéo về sau, súng ngóc +20°. */
function mp7Script(): Script {
  const s = leftSideLeave(addPitch(smgScript({ roll: 0.9 }), 40), 0.07);
  s.topSpan = [0.7, 1];
  return withTail(s, 0.72, [
    { u: 0.75, v: g(-0.01, -0.02, 0.03, 20, 2, 4), e: ease.inOut },
    { u: 0.81, v: g(-0.01, -0.02, 0.005, 22, 2, 4), e: ease.out },      // kéo chữ T
    { u: 0.87, v: g(0, 0.01, 0.006, -3, 0, 2), e: ease.back },
    { u: 1, v: G0, e: ease.inOut },
  ], 0.7, [
    { u: 0.75, v: { at: 'top', d: [0, 0.0, -0.06], w: 1, hand: 'pinch' }, e: ease.inOut },   // chữ T ở đuôi trên
    { u: 0.81, v: { at: 'top', d: [0, 0.0, -0.09], w: 1, hand: 'pinch' }, e: ease.out },
    { u: 0.86, v: { at: 'top', d: [-0.06, 0.0, -0.06], w: 1, hand: 'open' }, e: ease.out },
    // MP7: chỗ cầm tay trái ở ngay trước báng-băng, sát dưới thân. leftHome (vòng xuống dưới đáy băng ~30 cm) làm cổ tay
    // bật thẳng lên chỗ cầm trong ~1 khung lúc trọng số tắt → lòng bàn tay lún thân (70 điểm ở u≈0,976). Về từ mặt trái
    // ngang thân, tới sát trái chỗ cầm rồi mới trả trọng số (đích cuối ≈ chỗ cầm → không có cú nhảy).
    ...leftSideHome(0.07, [0.067, -0.021, 0.071]),
  ]);
}

/** MP5-SD / UMP-45 (CS2): ngóc ~40° khi thay băng; tay trái giơ cao rồi ĐẬP XUỐNG cần phía trước (HK slap), súng chúc ~5°. */
function hkSlapScript(roll: number, extraPitch: number, grip?: [number, number, number]): Script {
  const s = leftSideLeave(addPitch(smgScript({ roll, slap: true }), extraPitch), 0.07);
  return withTail(s, 0.72, [
    { u: 0.76, v: g(0, 0.012, -0.01, 8, 0, -6), e: ease.inOut },       // chờ tay giơ cao
    { u: 0.8, v: g(0, -0.006, -0.008, -5, 0, -4), e: ease.in },        // đập: súng chúc ~5°
    { u: 0.86, v: g(0, 0.004, 0, 1, 0, -2), e: ease.back },
    { u: 1, v: G0, e: ease.inOut },
  ], 0.7, [
    { u: 0.75, v: { at: 'handle', d: [-0.04, 0.1, 0.01], w: 1, hand: 'open' }, e: ease.inOut },   // giơ cao trên-trái
    { u: 0.77, v: { at: 'handle', d: [-0.04, 0.1, 0.01], w: 1, hand: 'open' } },
    { u: 0.8, v: { at: 'handle', d: [-0.015, 0.0, 0], w: 1, hand: 'pinch' }, e: ease.in },        // đập xuống cần
    { u: 0.85, v: { at: 'handle', d: [-0.05, -0.03, 0.01], w: 1, hand: 'open' }, e: ease.out },
    ...leftSideHome(0.07, grip),
  ]);
}

/** Bizon (CS2): băng xoắn dưới ốp (giữ bizonScript), ngóc ~45°; cuối tay trái lên nóc kéo cần bên phải. */
function bizonCs2Script(): Script {
  const s = addPitch(bizonScript(), 35);
  s.topSpan = [0.7, 1];
  return withTail(s, 0.72, [
    { u: 0.75, v: g(-0.01, 0.0, -0.01, 10, 4, 14), e: ease.inOut },   // lăn trái nhẹ lộ cần phải
    { u: 0.81, v: g(-0.01, 0.0, -0.035, 12, 4, 16), e: ease.out },
    { u: 0.87, v: g(0, 0.01, 0.006, -3, 0, 4), e: ease.back },
    { u: 1, v: G0, e: ease.inOut },
  ], 0.7, [
    { u: 0.75, v: { at: 'top', d: [0.02, 0.015, 0], w: 1, hand: 'pinch' }, e: ease.inOut },
    { u: 0.81, v: { at: 'top', d: [0.02, 0.015, -0.04], w: 1, hand: 'pinch' }, e: ease.out },
    { u: 0.86, v: { at: 'top', d: [-0.04, 0.05, -0.03], w: 1, hand: 'open' }, e: ease.out },
    ...LEFT_HOME,
  ]);
}

export const SCRIPTS: Record<string, Script> = {
  glock18: pistolScript({ roll: 1.05 }),
  usp_s: pistolScript(),
  p2000: pistolScript(),
  p250: pistolScript({ roll: 0.95 }),
  five_seven: pistolScript({ roll: 1.1 }),
  cz75: pistolScript({ slideLate: 0.03 }),
  tec9: pistolScript({ roll: 0.9, heavy: 1.1 }),
  deagle: deagleScript(),
  r8: revolverScript(),
  dual_berettas: dualScript(),
  mac10: mac10Script(),
  mp9: mp9Script(),
  mp7: mp7Script(),
  mp5sd: hkSlapScript(1, 25, [0.072, -0.06, 0.103]),   // chỗ cầm thật so với neo 'side' (đo)
  ump45: hkSlapScript(1.1, 25, [0.067, -0.048, 0.138]),
  p90: p90Script(),
  bizon: bizonCs2Script(),
};

/** Điểm neo (hệ súng) theo hình học súng. */
export function anchor(a: Anchor, geo: GunGeom, out = new THREE.Vector3()): THREE.Vector3 {
  const { min, max } = geo;
  const cz = (min.z + max.z) / 2, len = max.z - min.z;
  const mag = geo.magRest ?? new THREE.Vector3((min.x + max.x) / 2, min.y + 0.04, min.z + len * 0.25);
  switch (a) {
    // Cổ tay nằm dưới đáy băng ~7 cm (tay nắm băng, cổ tay thấp hơn đầu ngón).
    case 'magBottom': return out.set(mag.x + 0.01, min.y - 0.07, mag.z);
    case 'below': return out.set(max.x + 0.03, min.y - 0.24, Math.max(mag.z, cz) + 0.1);
    case 'slide': return out.set(max.x + 0.035, (min.y + max.y) / 2, min.z + len * 0.45);
    case 'handle': return out.set(max.x + 0.035, (min.y + max.y) / 2, min.z + len * 0.6);
    case 'top': return out.set(mag.x + 0.03, max.y + 0.02, mag.z);
    case 'side': return out.set(max.x + 0.035, (min.y + max.y) / 2, Math.max(cz, mag.z));
    case 'muzzleUnder': return out.set(mag.x + 0.01, mag.y - 0.08, mag.z);
  }
}

/** Mẫu hoạt ảnh thuần (không đọc scene): dùng cho game và unit test. */
/** Bộ đối tượng dùng lại mỗi khung (đỡ tạo rác trong game). */
export interface SamplePool { out: ReloadSample; off: THREE.Vector3; rot: THREE.Euler; lp: THREE.Vector3; lq: THREE.Vector3; mp: THREE.Vector3; d: THREE.Vector3; lt: { pos: THREE.Vector3; w: number; quat?: THREE.Quaternion } }
export const newPool = (): SamplePool => ({ out: {}, off: new THREE.Vector3(), rot: new THREE.Euler(0, 0, 0, 'YXZ'), lp: new THREE.Vector3(), lq: new THREE.Vector3(), mp: new THREE.Vector3(), d: new THREE.Vector3(), lt: { pos: new THREE.Vector3(), w: 0 } });
const lerpInto = (a: readonly number[], b: readonly number[], k: number, i: number) => a[i] + (b[i] - a[i]) * k;
/** Lệch kịch bản (âm = trái) vào vector có sẵn. */
const xvInto = (d: readonly number[], o: THREE.Vector3) => o.set(-d[0], d[1], d[2]);

/** Mẫu hoạt ảnh thuần (không đọc scene): dùng cho game và unit test. pool: dùng lại đối tượng (kết quả bị ghi đè khung sau). */
export function sampleScript(sc: Script, t: number, dur: number, geo: GunGeom, pool: SamplePool = newPool()): ReloadSample {
  const u = THREE.MathUtils.clamp(t / Math.max(1e-3, dur), 0, 1);
  const out = pool.out;
  const [ga, gb, gk] = seg(sc.gun, u);
  const L = (i: number) => lerpInto(ga.v, gb.v, gk, i);
  out.gunOffset = pool.off.set(L(0), L(1), L(2));
  out.gunRot = pool.rot.set(L(3), L(4), L(5), 'YXZ');
  let lpos: THREE.Vector3 | null = null;
  if (sc.left) {
    const [a, b, k] = seg(sc.left, u);
    const pa = anchor(a.v.at, geo, pool.lp).add(xvInto(a.v.d, pool.d));
    const pb = anchor(b.v.at, geo, pool.lq).add(xvInto(b.v.d, pool.d));
    const w = a.v.w + (b.v.w - a.v.w) * k;
    lpos = pool.lt.pos.copy(pa.lerp(pb, k));
    pool.lt.quat = sc.topSpan && u >= sc.topSpan[0] && u <= sc.topSpan[1] ? TOP_Q : undefined;
    if (w > 1e-3) { pool.lt.w = w; out.leftTarget = pool.lt; } else out.leftTarget = null;
    out.leftHand = k < 0.5 ? a.v.hand : b.v.hand;
  }
  if (sc.mag && geo.magRest) {
    const [a, b, k] = seg(sc.mag, u);
    const jump = b.u - a.u < 0.005;                             // khoá liền nhau = bước nhảy hiện / ẩn / vào tay
    out.magVisible = jump ? b.v.vis : a.v.vis;
    if (lpos && (jump ? b.v.hand : a.v.hand)) {
      // Băng trong tay trái: theo đúng đích tay (đích = đáy băng / chỗ nắm), lệch như khi băng đã cắm
      const off = anchor(sc.magGrip ?? 'magBottom', geo, pool.d).sub(geo.magRest);
      out.magPos = pool.mp.copy(lpos).sub(off);
    } else {
      const d = pool.d.set(-lerpInto(a.v.d, b.v.d, k, 0), lerpInto(a.v.d, b.v.d, k, 1), lerpInto(a.v.d, b.v.d, k, 2));
      out.magPos = pool.mp.copy(geo.magRest).add(d);
    }
  }
  if (sc.right) {
    let h: HandR = sc.right[0].hand;
    for (const r of sc.right) if (u >= r.u) h = r.hand;
    out.rightHand = h;
  }
  return out;
}

const geoCache = new WeakMap<THREE.Object3D, GunGeom>();
/** Hình học súng đo một lần (hộp bao mesh trong hệ súng, vị trí node Magazine lúc nghỉ). */
export function gunGeom(gun: THREE.Object3D): GunGeom {
  let geo = geoCache.get(gun);
  if (geo) return geo;
  gun.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(gun.matrixWorld).invert();
  const box = new THREE.Box3(), tmp = new THREE.Box3(), m = new THREE.Matrix4();
  gun.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    tmp.copy(mesh.geometry.boundingBox!).applyMatrix4(m.multiplyMatrices(inv, mesh.matrixWorld));
    box.union(tmp);
  });
  if (box.isEmpty()) box.set(new THREE.Vector3(-0.02, -0.1, -0.1), new THREE.Vector3(0.02, 0.03, 0.12));
  const magNode = gun.getObjectByName('Magazine');
  geo = { min: box.min.clone(), max: box.max.clone(), magRest: magNode ? magNode.position.clone() : null };
  geoCache.set(gun, geo);
  return geo;
}

/**
 * Gốc viewmodel (scene GLB tay+súng) mà FpHands dời / xoay: viewmodel.root (có đèn đầu nòng) > nhóm súng > scene.
 * gunRot được xoay quanh gốc này (gần camera) → phải bù dời để súng xoay quanh chính nó, không văng vòng quanh mắt.
 */
function findRoot(gun: THREE.Object3D): THREE.Object3D | null {
  const chain: THREE.Object3D[] = [];
  for (let o: THREE.Object3D | null = gun; o; o = o.parent) chain.push(o);
  for (let i = 2; i < chain.length; i++) if (chain[i].children.some((c) => (c as THREE.Light).isLight)) return chain[i - 2];
  return null;
}
interface Pivot { root: THREE.Object3D | null; lastT: number; lastX: THREE.Matrix4; idle: THREE.Matrix4 }
const pivots = new WeakMap<THREE.Object3D, Pivot>();
const _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4(), _q = new THREE.Quaternion();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _bp = new THREE.Vector3(), _go = new THREE.Vector3();

/**
 * Biến mẫu style (dời + xoay súng quanh gốc súng) thành dời / xoay GỐC viewmodel mà FpHands áp:
 * - súng ở Idle (clip Reload gốc đã tắt cho khẩu có style),
 * - rồi xoay quanh chính gốc súng (không văng vòng quanh camera) và dời theo style.
 * Clip Reload gốc đã tắt (viewmodel.ts) nên X = T_style; M_idle chỉ dùng lấy gốc súng làm tâm xoay.
 */
export function toRootSpace(gun: THREE.Object3D, s: ReloadSample, t: number): ReloadSample {
  let pv = pivots.get(gun);
  if (!pv) { pv = { root: findRoot(gun), lastT: Infinity, lastX: new THREE.Matrix4(), idle: new THREE.Matrix4() }; pivots.set(gun, pv); }
  const root = pv.root;
  if (!root || !s.gunRot || !s.gunOffset) return s;
  root.updateWorldMatrix(true, false);
  gun.updateWorldMatrix(true, false);
  // B: biến đổi gốc chưa style = lastX⁻¹ · biến đổi gốc hiện tại (FpHands: pos = base + off, quat = R·base)
  const B = _m2.compose(root.position, root.quaternion, root.scale);
  if (t < pv.lastT) { pv.lastX.identity(); pv.idle.copy(root.matrixWorld).invert().multiply(gun.matrixWorld); } // lượt nạp mới
  pv.lastT = t;
  B.premultiply(_m3.copy(pv.lastX).invert());
  // Tâm xoay: gốc súng lúc nghỉ trong hệ cha của gốc viewmodel
  const piv = _p.setFromMatrixPosition(_m3.multiplyMatrices(B, pv.idle));
  // X = dời(piv + off) · R · dời(−piv); clip Reload gốc đã tắt (viewmodel.ts) nên không khử clip
  _q.setFromEuler(s.gunRot);
  const bp = _bp.setFromMatrixPosition(B);
  // FpHands: vị trí = base + gOff, quay = Q·base ⇒ gOff = X·bp − bp = piv + off + Q(bp − piv) − bp
  const gOff = _go.copy(bp).sub(piv).applyQuaternion(_q).add(piv).add(s.gunOffset).sub(bp);
  pv.lastX.makeRotationFromQuaternion(_q).setPosition(_s.copy(bp).applyQuaternion(_q).negate().add(gOff).add(bp));
  s.gunOffset.copy(gOff);
  return s;
}

const POOL = newPool();
registerReloadStyle({
  weapons: Object.keys(SCRIPTS),
  sample(weapon, t, dur, gun) { return toRootSpace(gun, sampleScript(SCRIPTS[weapon], t, dur, gunGeom(gun), POOL), t); },
});
