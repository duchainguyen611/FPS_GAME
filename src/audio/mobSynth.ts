import type { BossLayer } from './bossSynth';

/** Tiếng quái con Vượt ải ra chiêu: vài kiểu ngắn dùng chung, nhỏ hơn boss để người chơi vẫn chú ý vào boss (người dùng 2026-12-31). */
export type MobSound = 'slash' | 'thump' | 'dart' | 'hiss' | 'fire' | 'zap' | 'chime';

/** Mỗi loài boss: N1, N2, V1, V2, E. */
const FAMILY: Record<string, readonly [MobSound, MobSound, MobSound, MobSound, MobSound]> = {
  ty_rat:           ['thump', 'hiss', 'chime', 'thump', 'slash'],
  suu:              ['fire', 'dart', 'thump', 'fire', 'zap'],
  dan:              ['dart', 'hiss', 'dart', 'thump', 'slash'],
  mao:              ['slash', 'dart', 'slash', 'slash', 'chime'],
  hac_long_dia_tam: ['dart', 'zap', 'thump', 'chime', 'chime'],
  ti_snake:         ['hiss', 'slash', 'hiss', 'hiss', 'hiss'],
  ngo:              ['fire', 'chime', 'thump', 'slash', 'fire'],
  mui:              ['dart', 'slash', 'thump', 'hiss', 'thump'],
  than:             ['dart', 'slash', 'thump', 'thump', 'slash'],
  dau:              ['fire', 'chime', 'dart', 'slash', 'fire'],
  tuat:             ['zap', 'zap', 'zap', 'zap', 'zap'],
  thiet_giac:       ['dart', 'thump', 'fire', 'thump', 'thump'],
};
const ROLE = ['n1', 'n2', 'v1', 'v2', 'e'];
export function mobSound(kind: string): MobSound | undefined {
  const cut = kind.lastIndexOf('_');
  return FAMILY[kind.slice(0, cut)]?.[ROLE.indexOf(kind.slice(cut + 1))];
}

/** Tiếng tung chiêu, dài dưới nửa giây. `warn`: tiếng lấy đà, chỉ con tinh nhuệ có. */
export function mobLayers(sound: MobSound, warn = false, random = Math.random): BossLayer[] {
  const pitch = 0.92 + random() * 0.16, out: BossLayer[] = [];
  const add = (type: BossLayer['type'], at: number, dur: number, f0: number, f1: number, gain: number, attack = 0.004, texture?: BossLayer['texture']) =>
    out.push({ type, at, dur, f0: f0 * pitch, f1: f1 * pitch, gain, attack, texture });
  if (warn) {
    add('triangle', 0, 0.42, 170, 340, 0.13, 0.26);
    add('bandpass', 0, 0.45, 500, 1900, 0.3, 0.32);
    return out;
  }
  switch (sound) {
    case 'slash': add('bandpass', 0, 0.2, 3000, 800, 0.62, 0.035); break;
    case 'thump': add('sine', 0, 0.2, 135, 52, 0.34); add('lowpass', 0, 0.16, 750, 160, 0.6); break;
    case 'dart': add('bandpass', 0, 0.13, 1500, 3400, 0.5, 0.02); add('triangle', 0.09, 0.07, 1300, 700, 0.09); break;
    case 'hiss': add('bandpass', 0, 0.42, 3600, 1700, 0.42, 0.05, 'flutter'); break;
    case 'fire': add('lowpass', 0, 0.42, 950, 260, 0.75, 0.04, 'flutter'); add('bandpass', 0.03, 0.36, 2600, 1400, 0.26, 0.002, 'crackle'); break;
    case 'zap': add('bandpass', 0, 0.26, 3400, 1800, 0.6, 0.001, 'crackle'); add('triangle', 0, 0.1, 900, 140, 0.13); break;
    case 'chime': add('sine', 0, 0.45, 620, 610, 0.17); add('sine', 0, 0.24, 1660, 1640, 0.06); break;
  }
  return out;
}
