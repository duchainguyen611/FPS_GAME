/**
 * Tiếng tự băng bó (Vượt ải, phím G): xé băng, vải sột soạt theo từng nửa vòng quấn, rít nhẹ khi kéo chặt. Hàm thuần: trả về các
 * lớp tiếng gió vải, Audio3D.bandage phát. Mọi lớp vào êm (attack ≥ 8 ms) và nhỏ nên không rè, không lấn tiếng súng.
 */
export type ClothBeat = 'tear' | 'rub' | 'cinch';
export interface ClothLayer {
  /** Giây kể từ lúc bắt đầu băng; dài (giây); thời gian vào (giây). */ at: number; dur: number; attack: number;
  /** Dải lọc (Hz) lúc đầu, lúc cuối; độ hẹp; độ to. */ f0: number; f1: number; q: number; gain: number;
}
/** Tổng độ to lớn nhất của các lớp cùng kêu. */
export const CLOTH_MAX = 0.2;

/** `beats`: mốc theo tiến độ 0..1 (BANDAGE_BEATS); `secs`: thời gian băng bó; `rng`: đổi nhẹ từng tiếng cho khỏi đều như máy. */
export function clothLayers(beats: readonly { p: number; k: ClothBeat }[], secs: number, rng: () => number = Math.random): ClothLayer[] {
  const out: ClothLayer[] = [], j = (v: number, k: number) => v * (1 + (rng() * 2 - 1) * k);
  for (const b of beats) {
    const at = b.p * secs;
    if (b.k === 'tear') {
      // Sợi vải đứt thành loạt tí tách, cao dần
      for (let i = 0; i < 5; i++) out.push({ at: at + i * 0.028, dur: 0.05, attack: 0.008, f0: j(2600 + i * 420, 0.1), f1: 3600 + i * 420, q: 1.4, gain: j(0.075, 0.3) });
      out.push({ at, dur: 0.17, attack: 0.03, f0: 1700, f1: 3200, q: 0.8, gain: 0.06 });
    } else if (b.k === 'rub') {
      out.push({ at, dur: j(0.15, 0.2), attack: 0.04, f0: j(1500, 0.15), f1: 850, q: 0.9, gain: j(0.1, 0.2) });
      out.push({ at: at + 0.02, dur: 0.1, attack: 0.03, f0: j(4200, 0.1), f1: 3000, q: 0.8, gain: 0.035 });
    } else {
      out.push({ at, dur: 0.17, attack: 0.05, f0: 800, f1: 1700, q: 1.6, gain: 0.13 });
      out.push({ at: at + 0.09, dur: 0.07, attack: 0.012, f0: 420, f1: 260, q: 0.9, gain: 0.06 });
    }
  }
  return out;
}
