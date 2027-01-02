/**
 * Danh sách 16 nhân vật (đặc tả 16 người, mục 1): 8 đặc nhiệm + 8 khủng bố, dùng cho mọi chế độ.
 * Chỉ dữ liệu và luật chọn (không đụng Three.js) để test được; assets.ts dựng mô hình theo danh sách này.
 *
 * Mọi nơi (mô hình 3D, chân dung, tay góc nhìn thứ nhất) đổi "số của nhân vật" → mục roster qua {@link rosterOf}.
 */
import type { Team } from './character';

export type RosterOutfit = 'police' | 'thief';
export type RosterId = `CT0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}` | `T0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;
/** Mẫu dựng lúc nạp từ file có sẵn (assets.ts): khuôn mặt đặc nhiệm mới, hoặc trang phục khủng bố mới. */
export type RosterLook = 'ct_face_a' | 'ct_face_b' | 'ct_face_c' | 't_xam_tro' | 't_denim' | 't_the_thao' | 't_kaki';

export interface RosterEntry {
  id: RosterId;
  outfit: RosterOutfit;
  name: string;
  /** Tên file gốc trong public/assets/characters/ (bỏ .glb). */
  file: string;
  /** Có thì mô hình là bản sao của `file` sửa lúc nạp, không có thì dùng thẳng file. */
  look?: RosterLook;
}

export const ROSTER: readonly RosterEntry[] = [
  { id: 'CT01', outfit: 'police', name: 'Đặc nhiệm 1', file: 'police_dn_1_v15' },
  { id: 'CT02', outfit: 'police', name: 'Đặc nhiệm 2', file: 'police_dn_2_v15' },
  { id: 'CT03', outfit: 'police', name: 'Đặc nhiệm 3', file: 'police_dn_3_v15' },
  { id: 'CT04', outfit: 'police', name: 'Đặc nhiệm 4', file: 'police_dn_4_v15' },
  { id: 'CT05', outfit: 'police', name: 'Đặc nhiệm 5 (bịt kín mặt)', file: 'police_dn_5_v15' },
  { id: 'CT06', outfit: 'police', name: 'Đặc nhiệm 6', file: 'police_dn_1_v15', look: 'ct_face_a' },
  { id: 'CT07', outfit: 'police', name: 'Đặc nhiệm 7', file: 'police_dn_2_v15', look: 'ct_face_b' },
  { id: 'CT08', outfit: 'police', name: 'Đặc nhiệm 8', file: 'police_dn_4_v15', look: 'ct_face_c' },
  { id: 'T01', outfit: 'thief', name: 'Áo chống nắng', file: 'thief_ao_chong_nang' },
  { id: 'T02', outfit: 'thief', name: 'Hoodie', file: 'thief_hoodie' },
  { id: 'T03', outfit: 'thief', name: 'Sơ mi hoa', file: 'thief_so_mi_hoa' },
  { id: 'T04', outfit: 'thief', name: 'Áo cộc xăm trổ', file: 'thief_xam_tro', look: 't_xam_tro' },
  { id: 'T05', outfit: 'thief', name: 'Khăn rằn', file: 'thief_khan_ran' },
  { id: 'T06', outfit: 'thief', name: 'Áo khoác denim', file: 'police_canh_sat_khu_vuc', look: 't_denim' },
  { id: 'T07', outfit: 'thief', name: 'Áo khoác thể thao', file: 'police_hinh_su', look: 't_the_thao' },
  { id: 'T08', outfit: 'thief', name: 'Áo khoác kaki', file: 'police_tuan_tra', look: 't_kaki' },
];

/** Số nhân vật mỗi phe. */
export const ROSTER_PER_OUTFIT = 8;
/** Người chơi trên máy này ở phe đặc nhiệm luôn mặc mẫu bịt kín mặt CT05 (người dùng 2026-12-20). */
export const PLAYER_POLICE_SLOT = 4;

const BY_OUTFIT: Record<RosterOutfit, RosterEntry[]> = {
  police: ROSTER.filter((r) => r.outfit === 'police'),
  thief: ROSTER.filter((r) => r.outfit === 'thief'),
};

/** Chỗ trong roster của từng người trong trận, theo id nhân vật (assignVariants). */
const slots = new Map<number, Record<RosterOutfit, number>>();

/** Mục roster của nhân vật số `variant`: id đã chia chỗ trong trận thì theo chỗ đó, còn lại (sảnh…) lấy dư cho 8. */
export function rosterOf(outfit: RosterOutfit, variant: number): RosterEntry {
  const list = BY_OUTFIT[outfit];
  const slot = slots.get(variant)?.[outfit] ?? variant;
  return list[((slot % list.length) + list.length) % list.length];
}

/** 0..n-1 xáo theo hạt giống (cùng hạt giống ra cùng thứ tự trên mọi máy). */
function shuffledSlots(seed: number, n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  let s = seed | 0;
  for (let i = n - 1; i > 0; i--) {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const j = ((t ^ (t >>> 14)) >>> 0) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Mẫu của `n` người đầu một đội theo hạt giống trận: sảnh Đặt bom dựng đúng đội hình sẽ ra trận.
 * @example teamLineup(seed, 'blue', 5) // [3, 0, 7, 1, 5]
 */
export function teamLineup(seed: number, team: Team, n: number): number[] {
  return shuffledSlots(seed + (team === 'blue' ? 0 : 7919), ROSTER_PER_OUTFIT).slice(0, n);
}

/**
 * Chia chỗ cho mọi người trong trận: trong một đội (tối đa 8 người) không ai trùng mẫu, đổi phe vẫn không trùng.
 * Gọi trước khi dựng mô hình / chân dung và mỗi khi thêm người; gọi với danh sách rỗng khi về sảnh.
 * `seed`: hạt giống của trận, xáo mẫu của từng đội nên ai cũng ngẫu nhiên 1 trong 8 mẫu của phe mình (người dùng 2026-12-24).
 * `localVariant` (0..7): mẫu bốc sẵn ở sảnh cho người chơi trên máy này. Không có cả hai (phòng tập): người chơi mặc CT05.
 * Cùng thứ tự `chars` và cùng `seed` thì mọi máy trong phòng thấy giống nhau.
 * @example assignVariants(this.chars, this.player.id, this.playerVariant);
 */
export function assignVariants(chars: readonly { id: number; team: Team }[], localId: number | null = null, localVariant: number | null = null, seed: number | null = null): void {
  slots.clear();
  const n = ROSTER_PER_OUTFIT;
  for (const team of ['blue', 'orange'] as Team[]) {
    const mates = chars.filter((c) => c.team === team);
    const order = seed === null ? null : teamLineup(seed, team, n);
    mates.forEach((c, i) => { const s = order ? order[i % n] : i % n; slots.set(c.id, { police: s, thief: s }); });
    const me = localId === null || (seed !== null && localVariant === null) ? undefined : mates.find((c) => c.id === localId);
    if (!me) continue;
    // Người đang giữ mẫu mà người chơi cần thì đổi chỗ với người chơi. Đội 16 người (Đại Dịch) mỗi mẫu có 2 người giữ
    // (một đặc nhiệm, một thường phục): đổi cả cặp để không ai trùng.
    const mine = slots.get(me.id)!;
    const want: Record<RosterOutfit, number> = { police: localVariant ?? PLAYER_POLICE_SLOT, thief: localVariant ?? mine.thief };
    for (const o of ['police', 'thief'] as RosterOutfit[]) {
      const slot = ((want[o] % n) + n) % n, had = mine[o];
      for (const c of mates) {
        const s = slots.get(c.id)!;
        if (s[o] === slot) s[o] = had;
        else if (s[o] === had) s[o] = slot;
      }
    }
  }
}
