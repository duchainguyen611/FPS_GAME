/**
 * Dữ liệu sảnh game (SANH_GAME.md): mô tả bản đồ, độ khó, danh sách chế độ giải trí, súng nhân vật sảnh cầm.
 * Thêm chế độ giải trí mới: thêm một mục vào FUN_MODES (id nút, tên, mô tả, luật, màu nhấn) rồi nối nút trong main.ts.
 */
import type { Difficulty } from '../ai/types';
import type { MapId } from '../world/mapData';
import type { WeaponId } from '../game/weapons';

/** Màu nhấn của từng màn (mục 2). */
export const ACCENT = { normal: '#ffb224', online: '#5ab4ff', guns: '#ffb224', aim: '#b4e04c', settings: '#ffb224' } as const;

/** Một dòng mô tả dưới tên bản đồ (mục 3.1). */
export const MAP_BLURB: Record<MapId, string> = {
  hue: 'Cổng thành, hồ sen, sân điện',
  ha_noi: 'Phố nghề, tháp giữa hồ',
  sai_gon: 'Kênh, chợ, dãy chung cư',
  da_nang: 'Tháp gạch, chợ sông, bãi dừa',
  sa_pa: 'Đồn biên giới, nhà gỗ, tuyết mỏng',
  co_lang: 'Khu di tích bỏ hoang, chiều tối, sương nhẹ',
  khe_vong: 'Mười hai ải nối liền, mười hai boss',
  truong_ban: 'Sân tập bắn ngoài trời',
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
  /** Dòng chữ lớn đè lên ảnh nền của chế độ. */
  slogan: string;
  /** Luật ngắn ở bảng bên phải. */
  rules: string;
  accent: string;
  /** Súng nhân vật mẫu cầm khi chưa chọn cấp. */
  weapon: WeaponId;
}

/** Danh sách chế độ giải trí (mục 3.2). Danh sách dài thì cuộn. */
export const FUN_MODES: FunMode[] = [
  {
    id: 'deathmatch', name: 'Tử chiến', tagline: 'Ai hạ nhiều nhất thì thắng', accent: '#ff5a45', weapon: 'ak47',
    slogan: 'Một mình đấu cả phòng',
    rules: '16 người, ai cũng là địch. Hồi sinh sau 2 giây, trận 10 phút, bản đồ ngẫu nhiên.',
  },
  {
    id: 'gungame', name: 'Vua súng', tagline: 'Hạ địch để đi qua 8 vũ khí', accent: '#3fd6c0', weapon: 'ak47',
    slogan: 'Dùng hết 8 vũ khí là lên ngôi',
    rules: '16 người. Hạ 5 địch thì đổi vũ khí, xong cấp Dao trước là thắng. Trận 10 phút, bản đồ ngẫu nhiên.',
  },
  {
    id: 'teamdeathmatch', name: 'Đấu đội', tagline: '8 đấu 8, đội hạ nhiều hơn thắng', accent: '#7cc4ff', weapon: 'm4a4',
    slogan: 'Tám người một đội, bắn tới cùng',
    rules: '16 người, hai đội. Hồi sinh sau 3 giây, trận 12 phút. Mỗi 2 phút cả phòng đổi nhóm súng, từ súng lục tới súng trường. Chết rồi bấm B để chọn khẩu. Nhân vật ngẫu nhiên trong 16 mẫu, đồng đội cùng phe với bạn. Bản đồ Bản Mây.',
  },
  {
    id: 'infection', name: 'Đại Dịch', tagline: 'Sống sót hoặc lây nhiễm', accent: '#8fd14a', weapon: 'xm1014',
    slogan: 'Sống sót, hoặc thành quái vật',
    rules: '16 người, 12 vòng, mỗi vòng tối đa 3 phút (tối đa khoảng 40 phút một trận). Bấm B chọn súng và lựu đạn miễn phí trong 20 giây đầu, rồi 3 người thành quái vật. Quái vật nhấp nháy đỏ thì dùng dao kết liễu để nó không hồi sinh. Càng nhiều người thành quái vật thì thanh năng lượng càng đầy, súng càng đau; đầy thanh (còn 3 Chiến Binh) thì bấm E lúc nào cũng được để biến thành một trong ba Chiến Giáp. Bản đồ Di Tích Cổ.',
  },
  {
    id: 'vucda', name: 'Vượt ải', tagline: '5 người, 12 ải, 12 boss', accent: '#ffb224', weapon: 'ak47',
    slogan: 'Năm người, mười hai boss',
    rules: 'Cùng 4 đồng đội vượt 12 ải. Mỗi ải có một boss và một thử thách riêng. Giữ F để thao tác hoặc cứu đồng đội, G để hồi máu. Vào trận là chọn ấn đầu tiên: Dễ Bạc, Thường Vàng, Khó Kim Cương. Sau đó qua mỗi ải chọn thêm một, cả lượt 5 Bạc, 4 Vàng, 3 Kim Cương. Ấn bấm phím dùng E, Q, C, X và chỉ lấy được 4, ấn tự chạy giữ hết. Hạ xong boss, F2 ở thang dây để lưu game. Cả đội gục là hết lượt.',
  },
];

/** Dòng chữ lớn đè lên ảnh nền ở Chơi online và Khởi động (Đặt bom dùng tên bản đồ + MAP_BLURB). Để trống '' thì không hiện. */
export const SLOGAN = { online: 'Rủ bạn bè vào bắn chung', aim: 'Bắn nhiều thì tay quen' } as const;

/** Mẹo ở màn hình tải trận. Chế độ giải trí thì lấy từng câu trong `rules` của chế độ đó. */
export const LOAD_TIPS = {
  bomb: [
    'Phe tấn công đặt Lõi Nóng trong khu sơn đỏ. Phe phòng thủ giữ khu, hoặc gỡ lõi trước khi nổ.',
    'Thua liền nhiều vòng thì tiền bù mỗi vòng tăng dần, đủ để mua lại súng.',
    'Đi chậm hoặc ngồi thì địch không nghe thấy bước chân.',
  ],
  aim: ['Hạ bia: hạ con này thì con khác hiện ngay.', 'Phản xạ: địch ló ra sau vách rồi rút vào, bắn trước khi khuất.', 'Ghìm súng: đưa tâm ngắm theo chấm xanh để đạn dồn vào giữa.'],
} as const;

/** Luật một câu dưới ô chọn chế độ ở phòng chờ online. */
export const ONLINE_RULE: Record<'bomb' | 'dm' | 'gg' | 'tdm' | 'inf' | 'vd', string> = {
  bomb: '5 đấu 5, đặt hoặc gỡ Lõi Nóng.',
  dm: 'Ai cũng là địch, hạ nhiều nhất thì thắng.',
  gg: 'Ai cũng là địch, đi hết 8 vũ khí trước thì thắng.',
  tdm: '8 đấu 8, đội hạ nhiều hơn thắng. Phe bốc lúc vào trận.',
  inf: '3 người đầu tiên thành quái vật, lây dần cả phòng. 12 vòng, tính điểm cá nhân.',
  vd: '5 người cùng vượt 12 ải. Bot thay chỗ trống. Hạ xong boss, F2 ở thang dây để lưu game.',
};

/** Thay cho luật trên khi phòng không có bot và chưa có đối thủ: vào một mình xem bản đồ (người dùng 2027-01-01). */
export const NO_FOE_RULE = {
  bomb: 'Không có đối thủ: đi xem bản đồ thoải mái, vòng không tính giờ.',
  vd: 'Vượt ải một mình: quái và boss vẫn đủ, không ai cứu, gục là hết lượt.',
  other: 'Không có đối thủ: đi xem bản đồ thoải mái.',
} as const;

/** Súng 5 nhân vật sảnh cầm theo phe (chỉ để nhìn). */
export const CREW_WEAPONS: Record<'attack' | 'defend', WeaponId[]> = {
  attack: ['ak47', 'galil', 'ak47', 'sg553', 'ak47'],
  defend: ['m4a4', 'famas', 'm4a1s', 'aug', 'm4a4'],
};
