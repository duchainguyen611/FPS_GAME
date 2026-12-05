import type { Team } from './character';

/** Màu theo đội: áo chính, quần, đồ trang bị, màu nhận diện (băng tay, sọc mũ). */
export const TEAM_LOOK: Record<Team, { shirt: number; pants: number; gear: number; accent: number }> = {
  // Lính đặc nhiệm: đồng phục xanh navy, giáp + túi đạn ô liu
  blue: { shirt: 0x2a3752, pants: 0x262e40, gear: 0x4d5536, accent: 0x2f7bff },
  // Du kích: áo đỏ nâu xắn tay, quần đen, đồ đeo ô liu
  orange: { shirt: 0x86382a, pants: 0x232529, gear: 0x585c3c, accent: 0xff7414 },
};

export type HairStyle = 'short' | 'buzz' | 'long' | 'bun' | 'mohawk' | 'bald';
export type HeadWear = 'cap' | 'helmet' | 'beanie' | 'bandana' | 'headset' | 'hood' | 'none';
/** gasmask: mặt nạ phòng độc 2 mắt kính tròn · shemagh: khăn quấn đầu che mặt + kính râm. */
export type FaceGear = 'shades' | 'goggles' | 'mask' | 'beard' | 'gasmask' | 'shemagh' | 'none';

/** Ngoại hình riêng của từng nhân vật: dùng chung cho mô hình 3D và ảnh đại diện. */
export interface Appearance { skin: number; hair: number; hairStyle: HairStyle; head: HeadWear; face: FaceGear }

const SKIN = { light: 0xe2b48c, fair: 0xd8ab84, tan: 0xc99a74, brown: 0xb5835c, dark: 0x8f6244 };
const HAIR = { black: 0x16120f, dark: 0x2a1d14, brown: 0x5a3a22, auburn: 0x6e3420, grey: 0x8a8580 };

/** Mỗi nhân vật một vẻ: da, tóc, mũ, phụ kiện mặt khác nhau. */
const PRESET: Record<string, Appearance> = {
  // Đội Xanh
  'Bạn': { skin: SKIN.fair, hair: HAIR.black, hairStyle: 'short', head: 'headset', face: 'none' },
  'Tuấn': { skin: SKIN.tan, hair: HAIR.black, hairStyle: 'buzz', head: 'hood', face: 'gasmask' },
  'Cường': { skin: SKIN.light, hair: HAIR.dark, hairStyle: 'short', head: 'cap', face: 'shades' },
  'Hải': { skin: SKIN.brown, hair: HAIR.dark, hairStyle: 'short', head: 'beanie', face: 'beard' },
  'Minh': { skin: SKIN.dark, hair: HAIR.black, hairStyle: 'buzz', head: 'helmet', face: 'gasmask' },
  // Đội Cam
  'Phong': { skin: SKIN.tan, hair: HAIR.black, hairStyle: 'buzz', head: 'none', face: 'shemagh' },
  'Quân': { skin: SKIN.brown, hair: HAIR.brown, hairStyle: 'short', head: 'cap', face: 'beard' },
  'Sơn': { skin: SKIN.dark, hair: HAIR.grey, hairStyle: 'bald', head: 'bandana', face: 'shades' },
  'An': { skin: SKIN.light, hair: HAIR.auburn, hairStyle: 'bun', head: 'headset', face: 'none' },
  'Khoa': { skin: SKIN.fair, hair: HAIR.brown, hairStyle: 'short', head: 'none', face: 'shemagh' },
};

/** Ngoại hình theo tên (tên lạ thì sinh cố định từ tên, lần nào cũng giống nhau). */
export function appearanceOf(name: string): Appearance {
  const p = PRESET[name];
  if (p) return p;
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pick = <T,>(arr: readonly T[], salt: number) => arr[(h >>> salt) % arr.length];
  return {
    skin: pick(Object.values(SKIN), 0),
    hair: pick(Object.values(HAIR), 3),
    hairStyle: pick(['short', 'buzz', 'long', 'bun', 'mohawk', 'bald'] as const, 6),
    head: pick(['cap', 'helmet', 'beanie', 'bandana', 'headset', 'hood', 'none'] as const, 9),
    face: pick(['shades', 'goggles', 'mask', 'beard', 'gasmask', 'shemagh', 'none'] as const, 12),
  };
}

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const shade = (c: number, k: number) => {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * k)), g = Math.min(255, Math.round(((c >> 8) & 255) * k)), b = Math.min(255, Math.round((c & 255) * k));
  return hex((r << 16) | (g << 8) | b);
};

/** Ảnh đại diện vẽ bằng SVG (34×40): vai áo đội, đầu, tóc, mũ, phụ kiện — khớp với mô hình 3D. */
export function avatarSvg(name: string, team: Team): string {
  const a = appearanceOf(name), L = TEAM_LOOK[team];
  const skin = hex(a.skin), skinD = shade(a.skin, 0.82), hair = hex(a.hair);
  const gear = hex(L.gear), accent = hex(L.accent), shirt = hex(L.shirt);
  const covered = a.head === 'helmet' || a.head === 'beanie' || a.head === 'hood' || a.face === 'shemagh';
  const SH = '#8d8a68', SHD = '#5e5c45';
  let s = '';
  // Vai + cổ áo
  s += `<path d="M2 40 L4 31 Q17 26 30 31 L32 40 Z" fill="${shirt}"/>`;
  s += `<rect x="13" y="24" width="8" height="5" fill="${skinD}"/>`;
  s += `<rect x="13.5" y="28" width="7" height="2.5" fill="${shade(L.shirt, 0.75)}"/>`;
  // Tóc dài phía sau đầu
  if (a.hairStyle === 'long') s += `<rect x="8" y="10" width="18" height="18" rx="3" fill="${hair}"/>`;
  if (a.hairStyle === 'bun' && !covered) s += `<circle cx="17" cy="6.5" r="3.2" fill="${hair}"/>`;
  // Đầu, tai, mắt, mũi
  s += `<rect x="9" y="8" width="16" height="18" rx="3.5" fill="${skin}"/>`;
  s += `<rect x="7.5" y="14" width="2.5" height="5" rx="1" fill="${skinD}"/><rect x="24" y="14" width="2.5" height="5" rx="1" fill="${skinD}"/>`;
  s += `<rect x="12" y="15.5" width="3" height="2" fill="#1d1712"/><rect x="19" y="15.5" width="3" height="2" fill="#1d1712"/>`;
  s += `<rect x="16.2" y="17.5" width="1.6" height="3" fill="${skinD}"/>`;
  // Tóc trên đầu (bị mũ trùm thì không thấy)
  if (!covered) {
    if (a.hairStyle === 'short' || a.hairStyle === 'bun' || a.hairStyle === 'long') s += `<path d="M9 13 Q9 6.5 17 6.5 Q25 6.5 25 13 L25 11 Q20 9.5 13 11 L9 14 Z" fill="${hair}"/>`;
    if (a.hairStyle === 'buzz') s += `<path d="M9 12 Q9 7.5 17 7.5 Q25 7.5 25 12 Z" fill="${hair}" opacity="0.85"/>`;
    if (a.hairStyle === 'mohawk') s += `<rect x="15" y="3" width="4" height="7" rx="1.5" fill="${hair}"/>`;
  }
  // Mũ trùm kín đầu (chỉ hở mặt)
  if (a.head === 'hood') s += `<path d="M7.5 27 L7.5 12 Q7.5 4.5 17 4.5 Q26.5 4.5 26.5 12 L26.5 27 L22 27 L22 12 L12 12 L12 27 Z" fill="#1c1d20"/>`;
  // Phụ kiện mặt
  if (a.face === 'gasmask') {
    s += `<rect x="8.5" y="9.5" width="17" height="17" rx="5" fill="#1c1d20"/>`;
    s += `<circle cx="13.3" cy="15.5" r="3" fill="#7d93a0" stroke="#0e0f11" stroke-width="1"/><circle cx="20.7" cy="15.5" r="3" fill="#7d93a0" stroke="#0e0f11" stroke-width="1"/>`;
    s += `<circle cx="12.6" cy="14.7" r="0.9" fill="#d8eef8"/><circle cx="20" cy="14.7" r="0.9" fill="#d8eef8"/>`;
    s += `<rect x="14" y="20" width="6" height="7" rx="2" fill="#2c2d31"/><rect x="14.8" y="21" width="4.4" height="1" fill="#46484e"/><rect x="14.8" y="23" width="4.4" height="1" fill="#46484e"/>`;
  }
  if (a.face === 'shemagh') {
    s += `<path d="M8.5 13 Q8.5 5.5 17 5.5 Q25.5 5.5 25.5 13 L25.5 11 Q17 9 8.5 11 Z" fill="${SH}"/>`;
    s += `<rect x="8.5" y="8" width="17" height="3" fill="${SH}"/><path d="M9 7.5 L25 7.5" stroke="${SHD}" stroke-width="0.8" stroke-dasharray="1.6 1.2"/>`;
    s += `<path d="M8.5 18 Q17 17 25.5 18 L26 27 Q17 30 8 27 Z" fill="${SH}"/><path d="M9 21 Q17 20 25 21 M9 24 Q17 23 25 24" stroke="${SHD}" stroke-width="0.8" stroke-dasharray="1.6 1.2" fill="none"/>`;
    s += `<rect x="10.5" y="14" width="13" height="3.4" rx="1.2" fill="#0e0e10"/><rect x="11.5" y="14.5" width="4" height="1" fill="#665"/>`;
  }
  if (a.face === 'beard') s += `<path d="M9.5 19 Q10 26.5 17 26.5 Q24 26.5 24.5 19 L22 21.5 Q17 23 12 21.5 Z" fill="${hair}"/><rect x="14" y="20.5" width="6" height="1.2" fill="${hair}"/>`;
  if (a.face === 'mask') s += `<rect x="9" y="19" width="16" height="7.5" rx="2" fill="#18191b"/>`;
  if (a.face === 'shades') s += `<rect x="10.5" y="14.5" width="13" height="3.6" rx="1.2" fill="#0e0e10"/><rect x="11.5" y="15" width="4" height="1" fill="#556"/>`;
  if (a.face === 'goggles') s += `<rect x="8.5" y="14" width="17" height="1.5" fill="${gear}"/><rect x="10.5" y="13" width="13" height="5" rx="2" fill="#6a7a7f" stroke="#2a2f33" stroke-width="1"/>`;
  // Mũ / phụ kiện đầu
  if (a.head === 'cap') s += `<path d="M8.5 11 Q9 5 17 5 Q25 5 25.5 11 Z" fill="${gear}"/><rect x="8.5" y="10" width="17" height="1.6" fill="${accent}"/><path d="M10 11 L4 12.5 L10 13 Z" fill="${gear}"/>`;
  if (a.head === 'helmet') s += `<path d="M7 13 Q7 3.5 17 3.5 Q27 3.5 27 13 L28 14 L6 14 Z" fill="${gear}"/><rect x="15.5" y="3.6" width="3" height="10" fill="${accent}"/>`;
  if (a.head === 'beanie') s += `<path d="M8.5 12 Q8.5 4.5 17 4.5 Q25.5 4.5 25.5 12 Z" fill="${gear}"/><rect x="8.5" y="10.5" width="17" height="2.5" rx="1" fill="${accent}"/>`;
  if (a.head === 'bandana') s += `<rect x="8.8" y="8.5" width="16.4" height="3.2" rx="1" fill="${accent}"/><path d="M25 10 L29 8.5 L28.5 12 Z" fill="${accent}"/>`;
  if (a.head === 'headset') s += `<path d="M8 15 Q8 4.5 17 4.5 Q26 4.5 26 15" fill="none" stroke="#18191b" stroke-width="1.6"/><rect x="6" y="13" width="3.5" height="6" rx="1" fill="#18191b"/><rect x="24.5" y="13" width="3.5" height="6" rx="1" fill="#18191b"/><path d="M8 18 Q10 23 14 22.5" fill="none" stroke="#18191b" stroke-width="1"/>`;
  return `<svg class="ava" viewBox="0 0 34 40" width="34" height="40" preserveAspectRatio="xMidYMax meet">${s}</svg>`;
}
