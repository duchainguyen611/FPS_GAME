import { moodOf, type LocalFill, type Mood } from '../../game/graphics';
import { marketFill } from '../marketLights';
import { room } from './layout';

/**
 * Không khí riêng từng sân của Vượt ải: sắc nắng, trời, sương và vùng bù sáng. Chỉ là bảng số (cùng kiểu `Mood`, `LocalFill`
 * của graphics.ts) nên đổi giữa trận không biên dịch lại gì; năm sân gốc giữ đúng số của bản đồ.
 * Tám sân sau: lệch nhẹ quanh số gốc cho ra không khí của sân mà vẫn là một khu mỏ, quái và vạch báo đòn vẫn đọc rõ.
 */
export interface KheVongAir { mood: Mood; fill: LocalFill }
type Tune = Partial<Mood> & { /** Màu, độ mạnh của vùng bù sáng. */ fillColor?: number; fillK?: number };
const TUNE: Record<number, Tune> = {
  6: { sun: 0xf0dcae, sunK: 3.2, sky: 0xaec8c4, fog: 0x8fa596, visibility: 190, top: 0x3f5f6c, mid: 0xa6b8ae, low: 0x93a89a, glow: 0xf2d79c, cloud: 0xdcdcc4, fillColor: 0xe0e8de },   // sương lục thấp, tro lạnh
  7: { sun: 0xffcc98, sunK: 3.8, sky: 0xbccbe0, fog: 0xb0b2b4, visibility: 250, top: 0x4a74a2, mid: 0xc4c6c6, low: 0xc6bcae, glow: 0xffbe84, cloud: 0xf6e8d6 },   // mây cao, than bay
  8: { sun: 0xf8c0a0, sunK: 3.3, sky: 0xc0b8cc, ground: 0x806a62, fog: 0xa08a88, visibility: 200, top: 0x4c4a74, mid: 0xb49a9a, low: 0xb48878, glow: 0xff9a70, cloud: 0xe8bca8, fillColor: 0xecdfda },   // chiều đỏ
  9: { sun: 0xe6d8ee, sunK: 3.0, sky: 0xb0b8e2, ground: 0x74707c, fog: 0x908fa8, visibility: 210, top: 0x34406e, mid: 0x9c9cba, low: 0x9a92ac, glow: 0xdcd2f4, cloud: 0xc6c0de, fillColor: 0xe2e2ee },   // trăng tím nhạt
  10: { sun: 0xffc284, sunK: 3.9, sky: 0xc2c4d0, ground: 0x8a7460, fog: 0xb09c86, visibility: 220, top: 0x54709a, mid: 0xc8b49c, low: 0xc89c78, glow: 0xffa860, cloud: 0xf4d2ac, fillColor: 0xeee4d8 },   // sóng nhiệt
  11: { sun: 0xf2e6d8, sunK: 3.3, sky: 0xb6cff0, ground: 0x7e868e, fog: 0xa9b9c6, visibility: 210, top: 0x4a78a8, mid: 0xb8cad8, low: 0xb0c0cc, glow: 0xf4e6d4, cloud: 0xe8eef6, fillColor: 0xe0e8f0 },   // tuyết xiên
  12: { sun: 0xe8dcd0, sunK: 3.0, sky: 0xa8b4d8, ground: 0x6c6a70, fog: 0x7e848e, visibility: 200, top: 0x2e3c5c, mid: 0x8a909c, low: 0x868a90, glow: 0xd8d0e4, cloud: 0x9a9cac, fillColor: 0xe2e4ec },   // giông khô
  13: { sun: 0xffdcac, sunK: 4.0, sky: 0xcdd3e2, ground: 0x867c6e, fog: 0xc0b4a0, visibility: 260, top: 0x5282ba, mid: 0xd6ccb6, low: 0xe2c096, glow: 0xffc47a, cloud: 0xffecca, fillColor: 0xf0ece4 },   // bình minh rọi theo đường tàu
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
