import type { DeviceLook } from './devices';
import type { BossKind } from './zodiac';

/**
 * 36 câu đố giải giáp (KheVong_23.md mục 6, 7): đạo cụ của từng pha và các bước. Toạ độ sân lấy từ Maps/<boss>/layout.json.
 * bait: dụ chiêu chính trúng đạo cụ; use: giữ F; shoot: bắn vỡ 150 máu; stand: đứng lên.
 * Dụ xong chưa mở giáp: luôn còn một bước bắn hoặc giữ F do người chơi làm (người dùng 2026-12-29: "người làm boss lộ điểm yếu chứ không phải boss tự lộ").
 * Riêng Ngọ pha 1 thì bước người làm là gạt ghi, nó lao vào bãi cát là hậu quả của việc đó.
 */
export type Step =
  /** `need`: mấy cái là đủ (mặc định tất cả); `beat`: chỉ tính từ nhịp này; `centre`: tâm đòn phải rơi cách đạo cụ chừng này mét (không có: chỉ cần vùng đánh phủ lên). */
  | { t: 'bait'; ids: string[]; need?: number; beat?: number; centre?: number; text: string }
  /** `order`: phải theo thứ tự, chỉ cái kế tiếp sáng; `pick`: chỉ một cái đúng, dùng nhầm là hỏng; `winch`: chốt tạm rồi tự nhả; `after`: đợi hết đòn mới làm được; `secs`: hạn riêng. */
  | { t: 'use'; ids: string[]; need?: number; order?: boolean; pick?: boolean; winch?: boolean; after?: boolean; secs?: number; text: string }
  /** `real`: bao nhiêu cái đúng trong số đó; `shuffle`: thứ tự ngẫu nhiên. k1, k2 là chốt trên thân boss. */
  | { t: 'shoot'; ids: string[]; order?: boolean; shuffle?: boolean; real?: number; after?: boolean; last?: boolean; text: string }
  | { t: 'stand'; ids: string[]; keep: number; text: string };
export interface Prop { look: DeviceLook; x: number; y: number; label: string }
export interface Puzzle {
  props: Record<string, Prop>; steps: Step[];
  /** Phải xong trước khi chiêu nổ ra, xong thì ngắt luôn chiêu đó. */ cut?: boolean;
  /** Chỗ người bị nhắm nên đứng để dụ (toạ độ sân), lần lượt theo nhịp; dùng cho tuyến dẫn và bot. 'behind': ngay sau đạo cụ nhìn từ phía boss. */ lure?: [number, number][] | 'behind';
  /** Hai người đứng hai bên mới dụ đủ. */ pair?: boolean; /** Người dụ phải đứng yên tới khi nhịp này khoá vùng. */ stay?: number;
}
const p = (look: DeviceLook, x: number, y: number, label: string): Prop => ({ look, x, y, label });
export const PILLARS: [number, number][] = [[14, 11], [44, 11], [14, 35], [44, 35]];
const pillars = Object.fromEntries(PILLARS.map(([x, y], i) => [`R${i + 1}`, p('pillar', x, y, `Trụ hãm ${i + 1}`)]));

export const PUZZLES: Record<BossKind, [Puzzle, Puzzle, Puzzle]> = {
  ty_rat: [
    { props: { '1A': p('cover', 26, 17, 'Nắp cống'), '1B': p('cover', 26, 27, 'Nắp cống') }, lure: [[26, 12]], steps: [{ t: 'bait', ids: ['1A', '1B'], text: 'Đứng thẳng hàng hai nắp cống để nó đào xuyên cả hai' }, { t: 'use', ids: ['1A', '1B'], need: 1, text: 'Sập một nắp cống để kẹp nó' }] },
    { props: { '2A': p('mound', 20, 22, 'Mô đất'), '2B': p('mound', 26, 22, 'Mô đất'), '2C': p('mound', 32, 22, 'Mô đất'), '2D': p('lever', 26, 12, 'Công tắc hố') }, steps: [{ t: 'shoot', ids: ['2A', '2B', '2C'], real: 1, text: 'Bắn vỡ mô đất rung hai lần' }, { t: 'use', ids: ['2D'], text: 'Gạt công tắc cạnh hố' }] },
    { props: {}, steps: [{ t: 'shoot', ids: ['k1', 'k2'], shuffle: true, order: true, after: true, text: 'Bắn hai khóa đuôi theo đèn nháy' }] },
  ],
  suu: [
    { props: { '1A': p('post', 26, 24, 'Cọc đôi trái'), '1B': p('post', 30, 24, 'Cọc đôi phải') }, lure: [[28, 16]], steps: [{ t: 'bait', ids: ['1A', '1B'], text: 'Dụ hai sừng mắc vào hai cọc đôi trong một lượt' }, { t: 'shoot', ids: ['1A', '1B'], last: true, text: 'Bắn gãy cọc đang kẹp sừng nó' }] },
    { props: { '2A': p('plate', 22, 17, 'Tấm áp lực'), '2B': p('plate', 34, 17, 'Tấm áp lực') }, steps: [{ t: 'stand', ids: ['2A', '2B'], keep: 6, text: 'Đứng lên hai tấm áp lực, mỗi tấm sáng 6 giây' }] },
    { cut: true, props: { '3A': p('valve', 20, 34, 'Van xả trái'), '3B': p('valve', 36, 34, 'Van xả phải') }, steps: [{ t: 'use', ids: ['3A', '3B'], text: 'Mở hai van xả sau toa' }, { t: 'shoot', ids: ['k1'], text: 'Bắn cầu chì giữa trán' }] },
  ],
  dan: [
    { props: { '1A': p('grid', 22, 22, 'Lưới hãm'), '1B': p('padlock', 19, 22, 'Khóa lưới') }, lure: [[26, 26], [22, 22]], steps: [{ t: 'bait', ids: ['1A'], beat: 1, text: 'Dụ cú vồ thứ hai đáp lên lưới hãm' }, { t: 'shoot', ids: ['1B'], text: 'Bắn khóa lưới' }] },
    { props: { '2A': p('brace', 29, 29, 'Thanh giằng vàng') }, lure: [[29, 29]], steps: [{ t: 'bait', ids: ['2A'], centre: 2, text: 'Đứng cạnh thanh giằng vàng để giao điểm chữ X rơi vào đó' }, { t: 'shoot', ids: ['2A'], text: 'Bắn chốt lộ ra trên thanh giằng' }] },
    { props: { '3A': p('lamp', 31, 19, 'Đèn ray') }, steps: [{ t: 'use', ids: ['3A'], text: 'Bật đèn ray soi thân thật (thân có bụi dưới chân)' }, { t: 'shoot', ids: ['k1'], text: 'Bắn vòng cổ của thân thật' }] },
  ],
  mao: [
    { props: { '1A': p('lamp', 22, 14, 'Đèn kho'), '1B': p('bellshadow', 28, 43.4, 'Bóng chuông') }, steps: [{ t: 'use', ids: ['1A'], text: 'Bật đèn kho khi nó nhảy lùi' }, { t: 'shoot', ids: ['1B'], text: 'Bắn bóng chuông in trên tường' }] },
    { props: { '2A': p('mirror', 21, 25, 'Gương'), '2B': p('mirror', 35, 25, 'Gương'), '2C': p('mirror', 28, 32, 'Gương') }, steps: [{ t: 'shoot', ids: ['2A', '2B', '2C'], real: 2, text: 'Bắn hai gương không có bóng dưới chân' }] },
    { props: { '3A': p('lamppost', 22, 20, 'Cột đèn'), '3B': p('lamppost', 34, 20, 'Cột đèn'), '3C': p('lever', 28, 17, 'Cầu dao trung tâm') }, lure: [[28, 26]], steps: [{ t: 'bait', ids: ['3A', '3B'], text: 'Dụ hai đuôi chữ X móc vào hai cột đèn' }, { t: 'use', ids: ['3C'], text: 'Bật cầu dao trung tâm lúc dây căng' }] },
  ],
  hac_long_dia_tam: [
    { props: { '1A': p('slab', 25, 14, 'Phiến khắc trái'), '1B': p('slab', 39, 14, 'Phiến khắc phải') }, lure: [[25, 14], [39, 14]], pair: true, steps: [{ t: 'bait', ids: ['1A', '1B'], text: 'Dụ hai tay rồng đập lên hai phiến khắc khác nhau' }, { t: 'use', ids: ['1A', '1B'], need: 1, text: 'Ấn một phiến khắc đang sáng' }] },
    { props: { '2A': p('bronze', 25, 17, 'Gương đồng'), '2B': p('bronze', 39, 17, 'Gương đồng') }, lure: [[25, 17]], steps: [{ t: 'bait', ids: ['2A', '2B'], text: 'Đứng trước một gương đồng để lửa nung cả hai gương' }, { t: 'use', ids: ['2A', '2B'], need: 1, text: 'Xoay một gương về miệng rồng' }] },
    { cut: true, props: { '3A': p('winch', 24, 21, 'Tời trái'), '3B': p('winch', 40, 21, 'Tời phải') }, steps: [{ t: 'use', ids: ['3A', '3B'], winch: true, text: 'Chốt cả hai tời (giữ được 12 giây)' }, { t: 'shoot', ids: ['k1', 'k2'], text: 'Bắn vỡ hai móc đang căng' }] },
  ],
  ti_snake: [
    { props: { '1A': p('vase', 11, 27, 'Bình rỗng'), '1B': p('vase', 39, 27, 'Bình rỗng') }, lure: 'behind', pair: true, steps: [{ t: 'bait', ids: ['1A', '1B'], text: 'Dụ hai tia nọc vào hai bình rỗng' }, { t: 'shoot', ids: ['1A', '1B'], last: true, text: 'Bắn bình đầy thứ hai' }] },
    { props: { '2A': p('valve', 19, 22, 'Van trái'), '2B': p('valve', 31, 22, 'Van phải') }, steps: [{ t: 'use', ids: ['2A', '2B'], pick: true, text: 'Mở van có ký hiệu trùng với vảy đang nháy' }] },
    { props: { '3A': p('shell', 11, 15, 'Vỏ rắn'), '3B': p('shell', 39, 15, 'Vỏ rắn'), '3C': p('shell', 25, 29, 'Vỏ rắn'), '4A': p('valve', 11, 11.5, 'Van xả trái'), '4B': p('valve', 39, 11.5, 'Van xả phải') }, steps: [{ t: 'shoot', ids: ['3A', '3B', '3C'], real: 1, text: 'Bắn vỏ rắn còn nhịp tim' }, { t: 'use', ids: ['4A', '4B'], pick: true, text: 'Xả nước ở van phía đối diện' }] },
  ],
  ngo: [
    { props: { '1A': p('railswitch', 19, 18, 'Ghi ray'), '1B': p('sand', 11, 25, 'Bãi cát') }, steps: [{ t: 'use', ids: ['1A'], text: 'Đổi ghi ray trước lượt nó chạy về' }, { t: 'bait', ids: ['1B'], beat: 1, text: 'Nó sẽ lao vào bãi cát' }] },
    { props: { '2A': p('brake', 46, 19, 'Máy phanh') }, lure: [[46, 19]], steps: [{ t: 'bait', ids: ['2A'], text: 'Đứng cạnh máy phanh, dụ cú đá phá tấm chắn' }, { t: 'use', ids: ['2A'], text: 'Kéo phanh' }] },
    { props: { '3A': p('bell', 24, 24, 'Chuông trái'), '3B': p('bell', 40, 24, 'Chuông phải') }, steps: [{ t: 'use', ids: ['3A', '3B'], order: true, after: true, text: 'Gõ hai chuông theo nhịp đèn sau đợt sóng' }] },
  ],
  mui: [
    { props: { '1A': p('hotvalve', 21, 20, 'Van nóng') }, lure: [[21, 20]], steps: [{ t: 'bait', ids: ['1A'], centre: 2, text: 'Đứng trên van nóng để giao điểm phá băng' }, { t: 'use', ids: ['1A'], text: 'Mở van nóng' }] },
    { props: { '2A': p('crystal', 30, 29, 'Tinh thể thấp'), '2B': p('crystalHigh', 34, 29, 'Tinh thể cao') }, steps: [{ t: 'shoot', ids: ['2A', '2B'], order: true, after: true, text: 'Phá tinh thể thấp trước, cao sau' }] },
    { cut: true, props: { '3A': p('heater', 19, 24, 'Quạt nhiệt trái'), '3B': p('heater', 33, 24, 'Quạt nhiệt phải') }, steps: [{ t: 'use', ids: ['3A', '3B'], text: 'Bật hai quạt nhiệt' }, { t: 'shoot', ids: ['k1'], text: 'Bắn lớp sương đông trước mặt nó' }] },
  ],
  than: [
    { props: { '1A': p('hook', 18, 25, 'Móc mái'), '1B': p('belt', 29, 19, 'Băng tải') }, lure: 'behind', steps: [{ t: 'shoot', ids: ['1A'], text: 'Bắn móc mái khi xích căng' }, { t: 'bait', ids: ['1B'], text: 'Dụ nó lao vào băng tải' }, { t: 'use', ids: ['1B'], text: 'Bật băng tải cuốn nó ngã' }] },
    { props: { '2A': p('crackbox', 24, 25, 'Thùng nứt') }, lure: [[24, 23]], stay: 1, steps: [{ t: 'bait', ids: ['2A', '2A'], text: 'Dụ hai tảng đá trúng cùng một thùng nứt' }, { t: 'shoot', ids: ['2A'], text: 'Bắn vỡ thùng nứt' }] },
    { props: { '3A': p('scale', 24, 18, 'Bàn cân'), '3B': p('weight', 24, 13, 'Đối trọng') }, steps: [{ t: 'use', ids: ['3A'], after: true, text: 'Kích hoạt bàn cân khi hai tay nó chạm đất' }, { t: 'shoot', ids: ['3B'], text: 'Bắn chốt đối trọng' }] },
  ],
  dau: [
    { props: { '1A': p('feather', 8, 27, 'Lông ghim ngoài'), '1B': p('feather', 13, 27, 'Lông ghim trong') }, steps: [{ t: 'shoot', ids: ['1A', '1B'], order: true, after: true, text: 'Bắn hai lông ghim, ngoài trước trong sau' }] },
    { props: { '2A': p('plank', 14, 20, 'Tấm gỗ vàng'), '2B': p('plank', 26, 20, 'Tấm gỗ vàng'), '2C': p('latch', 11, 20, 'Chốt trái'), '2D': p('latch', 29, 20, 'Chốt phải') }, lure: [[14, 20]], steps: [{ t: 'bait', ids: ['2A', '2B'], need: 1, centre: 1.8, text: 'Đứng trên tấm gỗ vàng tới khi vòng khóa rồi né' }, { t: 'use', ids: ['2C', '2D'], need: 1, secs: 6, text: 'Giữ F ở chốt cạnh tấm gỗ lúc đao mắc' }] },
    { cut: true, props: { '3A': p('horn', 16, 15, 'Loa trái'), '3B': p('horn', 24, 15, 'Loa phải') }, steps: [{ t: 'use', ids: ['3A', '3B'], order: true, text: 'Kích hai loa theo thứ tự tiếng gáy' }, { t: 'shoot', ids: ['k1'], text: 'Bắn vỡ vòng đồng trước ngực' }] },
  ],
  tuat: [
    { props: { '1A': p('rod', 18, 24, 'Cọc nối đất'), '1B': p('breaker', 23, 24, 'Cầu dao') }, lure: 'behind', steps: [{ t: 'bait', ids: ['1A'], text: 'Dẫn cú táp vào cọc nối đất' }, { t: 'use', ids: ['1B'], text: 'Ngắt cầu dao' }] },
    { props: { '2A': p('insulator', 22, 30, 'Sứ cách điện'), '2B': p('insulator', 34, 30, 'Sứ cách điện') }, steps: [{ t: 'shoot', ids: ['2A', '2B'], after: true, text: 'Bắn hai sứ cách điện nháy cùng nhịp' }] },
    { props: { '3A': p('pole', 28, 30, 'Cọc ngược cực'), '3B': p('pole', 28, 18, 'Cọc ngược cực') }, steps: [{ t: 'use', ids: ['3A', '3B'], text: 'Kích hai cọc ngược cực trước khi tiếng hú dứt' }] },
  ],
  thiet_giac: [
    { props: pillars, lure: 'behind', steps: [{ t: 'bait', ids: ['R1', 'R2', 'R3', 'R4'], need: 1, text: 'Dụ nó húc vào trụ đang sáng' }, { t: 'shoot', ids: ['k1'], text: 'Bắn khóa thép trên nanh' }] },
    { props: { ...pillars, '2A': p('railswitch', 24, 18, 'Ghi ray'), '2B': p('button', 34, 18, 'Nút đỏ') }, steps: [{ t: 'use', ids: ['2A'], text: 'Gạt ghi để hai xung dội về bánh đà' }, { t: 'shoot', ids: ['2B'], after: true, text: 'Bắn nút đỏ' }] },
    { props: { ...pillars, '3A': p('valve', 29, 23, 'Van giữa sân') }, lure: 'behind', steps: [{ t: 'bait', ids: ['R1', 'R2', 'R3', 'R4'], need: 2, beat: 2, text: 'Dụ hai cú lao vào hai trụ khác nhau' }, { t: 'use', ids: ['3A'], text: 'Mở van giữa sân' }] },
  ],
};
/** Thân thật của boss dùng chốt: tên chốt trong BossBody.locks. */
export const isLock = (id: string) => id[0] === 'k';
