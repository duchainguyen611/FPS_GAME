import { moodOf, type LocalFill, type Mood } from '../../game/graphics';
import { marketFill } from '../marketLights';
import { room } from './layout';

/**
 * Không khí riêng từng sân của Vượt ải: sắc nắng, trời, sương và vùng bù sáng. Chỉ là bảng số (cùng kiểu `Mood`, `LocalFill`
 * của graphics.ts) nên đổi giữa trận không biên dịch lại gì.
 * Mỗi sân lệch quanh số gốc cho ra không khí riêng mà vẫn là một khu mỏ, quái và vạch báo đòn vẫn đọc rõ.
 */
export interface KheVongAir { mood: Mood; fill: LocalFill }
type Tune = Partial<Mood> & { /** Màu, độ mạnh của vùng bù sáng. */ fillColor?: number; fillK?: number };
const TUNE: Record<number, Tune> = {
  1: { clouds: [0.5, 0.8, 0.7, 1.5, 3], visibility: 250 },   // chiều tạnh mưa, nắng ấm (số gốc)
  2: { sun: 0xffd0a4, sunK: 3.5, sky: 0xbfc0c4, ground: 0x80746a, fog: 0xa39a90, visibility: 185, top: 0x5b6f88, mid: 0xbdb4a8, low: 0xb4a698, glow: 0xffc090, cloud: 0xe0d2c2, clouds: [0.36, 0.86, 0.72, 0.8, 21], fillColor: 0xeae6e0 },   // bụi quặng mờ
  3: { sun: 0xe6e6da, sunK: 2.7, sky: 0xb2c8cc, ground: 0x6e7a76, skyK: 1.65, fog: 0x93a8a8, visibility: 175, top: 0x5a7480, mid: 0xa4b6b8, low: 0x9caeb0, glow: 0xe8e4d2, cloud: 0xc2cccc, clouds: [0.24, 0.6, 0.88, 1.1, 38], fillColor: 0xe0eaea },   // trời ẩm nhiều mây
  5: { sun: 0xffbe86, sunK: 3.8, sky: 0xb4b2d2, ground: 0x807264, fog: 0xa0949a, visibility: 230, top: 0x2e3e70, mid: 0xb498a0, low: 0xd6a47c, glow: 0xffb070, cloud: 0xf0bc98, clouds: [0.4, 0.72, 0.85, 1.0, 67], fillColor: 0xeee6e0 },   // hoàng hôn trên giếng
  6: { sun: 0xf0dcae, sunK: 3.2, sky: 0xaec8c4, fog: 0x8fa596, visibility: 190, top: 0x3f5f6c, mid: 0xa6b8ae, low: 0x93a89a, glow: 0xf2d79c, cloud: 0xdcdcc4, clouds: [0.2, 0.7, 0.85, 0.9, 81], fillColor: 0xe0e8de },   // sương lục thấp, tro lạnh
  7: { sun: 0xffcc98, sunK: 3.8, sky: 0xbccbe0, fog: 0xb0b2b4, visibility: 250, top: 0x4a74a2, mid: 0xc4c6c6, low: 0xc6bcae, glow: 0xffbe84, cloud: 0xf6e8d6, clouds: [0.42, 0.62, 0.95, 1.2, 95] },   // mây cao, than bay
  8: { sun: 0xf8c0a0, sunK: 3.3, sky: 0xc0b8cc, ground: 0x806a62, fog: 0xa08a88, visibility: 200, top: 0x4c4a74, mid: 0xb49a9a, low: 0xb48878, glow: 0xff9a70, cloud: 0xe8bca8, clouds: [0.5, 0.66, 0.85, 2.2, 110], fillColor: 0xecdfda },   // chiều đỏ
  9: { sun: 0xe6e0ee, sunK: 3.0, sky: 0xb4bbdc, ground: 0x74727a, fog: 0x8e90a6, visibility: 210, top: 0x34406e, mid: 0x8f92b4, low: 0x968fae, glow: 0xdcd2f4, cloud: 0xc6c0de, clouds: [0.5, 0.86, 0.5, 1.2, 124], moon: [0.5, 0.5, -1, 0.1], fillColor: 0xe2e2ee },   // trăng tím nhạt
  10: { sun: 0xffc284, sunK: 3.9, sky: 0xc2c4d0, ground: 0x8a7460, fog: 0xb09c86, visibility: 220, top: 0x54709a, mid: 0xc8b49c, low: 0xc89c78, glow: 0xffa860, cloud: 0xf4d2ac, clouds: [0.56, 0.9, 0.5, 0.7, 139], fillColor: 0xeee4d8 },   // sóng nhiệt
  11: { sun: 0xf2e6d8, sunK: 3.3, sky: 0xb6cff0, ground: 0x7e868e, fog: 0xa9b9c6, visibility: 210, top: 0x4a78a8, mid: 0xb8cad8, low: 0xb0c0cc, glow: 0xf4e6d4, cloud: 0xe8eef6, clouds: [0.28, 0.72, 0.85, 1.4, 153], fillColor: 0xe0e8f0 },   // tuyết xiên
  12: { sun: 0xe8dcd0, sunK: 3.0, sky: 0xa8b4d8, ground: 0x6c6a70, fog: 0x7e848e, visibility: 200, top: 0x2e3c5c, mid: 0x8a909c, low: 0x868a90, glow: 0xd8d0e4, cloud: 0x9a9cac, clouds: [0.16, 0.58, 0.96, 1.0, 168], fillColor: 0xe2e4ec },   // giông khô
  13: { sun: 0xffdcac, sunK: 4.0, sky: 0xcdd3e2, ground: 0x867c6e, fog: 0xc0b4a0, visibility: 260, top: 0x5282ba, mid: 0xd6ccb6, low: 0xe2c096, glow: 0xffc47a, cloud: 0xffecca, clouds: [0.6, 0.86, 0.6, 2.4, 182], fillColor: 0xf0ece4 },   // bình minh rọi theo đường tàu
};
const memo = new Map<number, KheVongAir>();
/** Không khí của sân `stage`: `mood` thay cho `moodOf('khe_vong')`, `fill` đưa vào `setLocalFill`. */
export function kheVongAir(stage: number): KheVongAir {
  const t = TUNE[stage] ?? {}, key = TUNE[stage] ? stage : 0; let a = memo.get(key);
  if (!a) {
    const { fillColor, fillK, ...mood } = t, base = marketFill('khe_vong')!, cx = room(stage).cx;
    memo.set(key, a = key ? { mood: { ...moodOf('khe_vong'), ...mood }, fill: { ...base, min: [base.min[0] + cx, base.min[1], base.min[2]], max: [base.max[0] + cx, base.max[1], base.max[2]], color: fillColor ?? base.color, strength: fillK ?? base.strength } } : { mood: moodOf('khe_vong'), fill: base });
  }
  return a;
}
