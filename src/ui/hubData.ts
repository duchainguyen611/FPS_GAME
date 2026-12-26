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
  hue: 'Cổng thành, hồ sen, sân điện',
  ha_noi: 'Phố nghề, tháp giữa hồ',
  sai_gon: 'Kênh, chợ, dãy chung cư',
  da_nang: 'Tháp gạch, chợ sông, vòng quay',
  sa_pa: 'Đồn biên giới, nhà gỗ, tuyết mỏng',
  co_lang: 'Khu di tích bỏ hoang, chiều tối, sương nhẹ',
  khe_vong: 'Mỏ than bỏ hoang bên vịnh, năm sân nối nhau xuống đáy',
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
    rules: '16 người, ai cũng là địch. Hồi sinh sau 2 giây, trận 10 phút, bản đồ ngẫu nhiên.',
  },
  {
    id: 'gungame', name: 'Vua súng', tagline: 'Hạ địch để đi qua 8 vũ khí', accent: '#3fd6c0', weapon: 'ak47', tiers: true,
    rules: '16 người. Hạ 5 địch thì đổi vũ khí, xong cấp Dao trước là thắng. Trận 10 phút, bản đồ ngẫu nhiên.',
  },
  {
    id: 'teamdeathmatch', name: 'Đấu đội', tagline: '8 đấu 8, đội hạ nhiều hơn thắng', accent: '#7cc4ff', weapon: 'm4a4',
    rules: '16 người, hai đội. Hồi sinh sau 3 giây, trận 12 phút. Mỗi 2 phút cả phòng đổi nhóm súng, từ súng lục tới súng trường. Chết rồi bấm B để chọn khẩu. Nhân vật ngẫu nhiên trong 16 mẫu, đồng đội cùng phe với bạn. Bản đồ Bản Mây.',
  },
  {
    id: 'infection', name: 'Đại Dịch', tagline: 'Sống sót hoặc lây nhiễm', accent: '#8fd14a', weapon: 'xm1014',
    rules: '16 người, 12 vòng, mỗi vòng tối đa 3 phút (tối đa khoảng 40 phút một trận). Bấm B chọn súng và lựu đạn miễn phí trong 20 giây đầu, rồi 3 người thành quái vật. Quái vật nhấp nháy đỏ thì dùng dao kết liễu để nó không hồi sinh. Càng nhiều người thành quái vật thì thanh năng lượng càng đầy, súng càng đau; đầy thanh (còn 3 Chiến Binh) thì bấm E lúc nào cũng được để biến thành một trong ba Chiến Giáp. Bản đồ Di Tích Cổ.',
  },
  {
    id: 'vucda', name: 'Vực Đá Thức Giấc', tagline: '5 người xuống mỏ, hạ 3 boss', accent: '#ffb224', weapon: 'ak47',
    rules: 'Bạn và 4 đồng đội chống quái qua 5 ải ở mỏ Khe Vọng, khoảng 13 đến 17 phút. Ba boss: Thiết Giác, Liêm Triều, Hắc Long Địa Tâm. Giữ F để kéo tời, ngắt điện, cứu người gục. Cả đội gục thì mất một vé và trở lại mốc lưu.',
  },
];

/** Luật một câu dưới ô chọn chế độ ở phòng chờ online. */
export const ONLINE_RULE: Record<'bomb' | 'dm' | 'gg' | 'tdm' | 'inf' | 'vd', string> = {
  bomb: '5 đấu 5, đặt hoặc gỡ bom.',
  dm: 'Ai cũng là địch, hạ nhiều nhất thì thắng.',
  gg: 'Ai cũng là địch, đi hết 8 vũ khí trước thì thắng.',
  tdm: '8 đấu 8, đội hạ nhiều hơn thắng. Phe bốc lúc vào trận.',
  inf: '3 người đầu tiên thành quái vật, lây dần cả phòng. 12 vòng, tính điểm cá nhân.',
  vd: '5 người cùng phe chống quái và 3 boss qua 5 ải. Thiếu người thì bot vào thay.',
};

/** Súng 5 nhân vật sảnh cầm theo phe (chỉ để nhìn). */
export const CREW_WEAPONS: Record<'attack' | 'defend', WeaponId[]> = {
  attack: ['ak47', 'galil', 'ak47', 'sg553', 'ak47'],
  defend: ['m4a4', 'famas', 'm4a1s', 'aug', 'm4a4'],
};

/** Phòng tập: khoảng cách đặt bia cố định (m) — không cho chọn. */
export const PRACTICE_DISTANCE = 5;
