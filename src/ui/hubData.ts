/**
 * Dữ liệu sảnh game (SANH_GAME.md): mô tả bản đồ, độ khó, danh sách chế độ giải trí, súng nhân vật sảnh cầm.
 * Thêm chế độ giải trí mới: thêm một mục vào FUN_MODES (id nút, tên, mô tả, luật, màu nhấn) rồi nối nút trong main.ts.
 */
import type { Difficulty } from '../ai/types';
import type { MapId } from '../world/mapData';
import type { WeaponId } from '../game/weapons';

/** Màu nhấn của từng màn (mục 2). */
export const ACCENT = { normal: '#ffb224', online: '#5ab4ff', practice: '#b4e04c', settings: '#ffb224' } as const;

/** Một dòng mô tả dưới tên bản đồ (mục 3.1). */
export const MAP_BLURB: Record<MapId, string> = {
  hue: 'Ngọ Môn, hồ sen, sân điện',
  ha_noi: 'Phố nghề, tháp giữa hồ',
  sai_gon: 'Kênh, chợ, dãy chung cư',
  da_nang: 'Tháp Chăm, Chợ Hàn, vòng quay',
};

/** Tên và mô tả độ khó bot (mục 3.1). */
export const DIFF_INFO: Record<Difficulty, { name: string; desc: string }> = {
  easy: { name: 'Dễ', desc: 'Phản xạ chậm, hay bắn trượt' },
  normal: { name: 'Thường', desc: 'Như người chơi trung bình' },
  hard: { name: 'Khó', desc: 'Phản xạ nhanh, hay bắn đầu' },
  nightmare: { name: 'Ác mộng', desc: 'Tâm chuẩn tuyệt đối' },
};

export interface FunMode {
  /** id của thẻ (script kiểm thử bấm vào: `deathmatch`, `gungame`). */
  id: string;
  name: string;
  /** Một câu ngắn trên thẻ. */
  tagline: string;
  /** Luật ngắn ở bảng bên phải. */
  rules: string;
  accent: string;
  /** Có hàng cấp vũ khí ở dưới (Vua súng). */
  tiers?: boolean;
  /** Súng nhân vật mẫu cầm khi chưa chọn cấp. */
  weapon: WeaponId;
}

/** Danh sách chế độ giải trí (mục 3.2). Danh sách dài thì cuộn. */
export const FUN_MODES: FunMode[] = [
  {
    id: 'deathmatch', name: 'Tử chiến', tagline: 'Ai hạ nhiều nhất thì thắng', accent: '#ff5a45', weapon: 'ak47',
    rules: '15 người, ai cũng là địch. Hồi sinh sau 2 giây, trận 10 phút, bản đồ ngẫu nhiên.',
  },
  {
    id: 'gungame', name: 'Vua súng', tagline: 'Hạ địch để đi qua 8 vũ khí', accent: '#3fd6c0', weapon: 'ak47', tiers: true,
    rules: '15 người. Hạ 5 địch thì đổi vũ khí, xong cấp Dao trước là thắng. Trận 10 phút, bản đồ ngẫu nhiên.',
  },
];

/** Súng 5 nhân vật sảnh cầm theo phe (chỉ để nhìn). */
export const CREW_WEAPONS: Record<'attack' | 'defend', WeaponId[]> = {
  attack: ['ak47', 'galil', 'ak47', 'sg553', 'ak47'],
  defend: ['m4a4', 'famas', 'm4a1s', 'aug', 'm4a4'],
};

/** Phòng tập: khoảng cách đặt bia (m). */
export const PRACTICE_DISTANCES = [5, 10, 20];
