/**
 * Góc máy ở sảnh (SANH_GAME.md mục 5): mỗi bản đồ một chỗ đứng cho nhân vật sảnh, hướng họ quay mặt,
 * và khung hình theo kiểu xếp (đội 5 người, 1 người + đám đông, 1 người lệch phải…).
 * Camera đặt trước mặt nhân vật, nhìn vào họ, phía sau là cảnh đặc trưng của bản đồ. Chỉnh ở đây, không sửa game.ts.
 */
import type { MapId } from '../world/mapData';
import type { ZombieId } from './infection/config';
import type { Side } from './character';
import type { WeaponId } from './weapons';

/**
 * Việc dựng ngầm ở sảnh nhường người chơi (ms). `light`: lát ngắn (≤ 8 ms mỗi khung) chạy cả khi rê chuột, chỉ dừng chừng này sau mỗi lần bấm.
 * `heavy`: bước nặng không chia nhỏ được (0,1–0,5 giây) chờ yên tay hẳn chừng này, tính cả rê chuột; `gap`: xong bước nặng thì nghỉ gấp mấy lần thời gian vừa làm;
 * `rush`: đã bấm VÀO TRẬN, chỉ còn chờ: mỗi lát dài chừng này cho nhanh xong;
 * `bigTexture`: ảnh bề mặt nhiều điểm ảnh hơn chừng này đưa lên card mất 30–100 ms, tính là bước nặng.
 */
export const LOBBY_QUIET = { light: 250, heavy: 1500, gap: 3, rush: 60, bigTexture: 1024 * 1024 };

export interface LobbyView {
  /** Tâm chỗ đứng (m, toạ độ bản đồ). Độ cao mặt đất game tự dò. */
  x: number;
  z: number;
  /** Hướng nhân vật quay mặt (radian, quy ước yaw nhân vật: 0 = nhìn về −Z). Camera đứng ở hướng này. */
  yaw: number;
  /** Độ cao mặt đường quanh chỗ đứng (m), để dò mặt đất không lấy nóc nhà. Bỏ trống = 0. */
  y?: number;
}

/** Đặt bom: chỗ đội 5 người đứng, cảnh đặc trưng phía sau lưng. */
export const LOBBY_VIEWS: Record<MapId, LobbyView> = {
  hue: { x: 32, z: 24, yaw: Math.PI / 2 },        // trước Chính điện: mái ngói đỏ, cửa gỗ phía sau
  ha_noi: { x: 38, z: 11, yaw: 2.642 },          // bờ hồ Sen phía nam, nhìn chéo qua mặt nước: tháp giữa hồ phía sau
  sai_gon: { x: -4, z: 36, yaw: Math.PI },        // mép bắc khu C (Bến kênh): sân khu C, bờ kênh, chung cư phía sau lưng
  da_nang: { x: 0, z: 64, yaw: 0, y: 4 },         // sau khu xuất phát phe tấn công: biển phía sau lưng (mặt đường cao 4 m)
  sa_pa: { x: 0.2, z: 13.2, yaw: Math.PI },
  co_lang: { x: 0, z: -16.6, yaw: 0 },
  khe_vong: { x: 0, z: 146, yaw: Math.PI },
  truong_ban: { x: 0, z: 0, yaw: Math.PI },
};

/** Đấu giải trí: chế độ → bản đồ nền + chỗ đứng (giống ảnh mẫu: Tử chiến ở Đà Nẵng, Vua súng ở Sài Gòn). */
export const LOBBY_FUN_VIEWS: Record<string, { map: MapId; view: LobbyView }> = {
  deathmatch: { map: 'da_nang', view: { x: 6.7, z: 56.2, yaw: -1.225, y: 4 } },   // phố ven biển (mặt đường 4 m), vòng quay (x −87, z 90) phía sau
  teamdeathmatch: { map: 'sa_pa', view: { x: 0.2, z: 13.2, yaw: Math.PI } },   // sân chợ phiên, sau lưng là quán gỗ và núi tuyết
  infection: { map: 'co_lang', view: { x: 0, z: -16.6, yaw: 0 } },   // sân chầu, sau lưng là bình phong và điện
  vucda: { map: 'khe_vong', view: LOBBY_VIEWS.khe_vong },   // sân nhà cân, sau lưng là vách mỏ
  gungame: { map: 'sai_gon', view: { x: 4.5, z: -36, yaw: Math.PI } },   // dãy chung cư; cột bê tông lệch trái, không chen giữa hai người
};

/** Chơi online (màn tạo phòng): nền cố định ở phố Sài Gòn thoáng như ảnh mẫu online-tao-phong.jpg. */
export const LOBBY_ONLINE_VIEW: { map: MapId; view: LobbyView } = { map: 'sai_gon', view: { x: 2, z: -36, yaw: Math.PI } };

/** Một người (hoặc quái vật) đứng ở sảnh. `turn`: quay thêm (rad); `at`: chỗ đứng riêng [ngang, tiến về camera]. */
export interface LobbyPerson {
  side: Side;
  weapon?: WeaponId;
  variant?: number;
  turn?: number;
  at?: [number, number];
  /** Đại Dịch: mang hình quái vật này thay cho người. */
  creature?: ZombieId;
}

export type LobbyLayout = 'line' | 'hero' | 'horde' | 'duel' | 'group' | 'solo' | 'right';

/**
 * Khung hình theo kiểu xếp. dist: camera cách tâm (m); camH / lookH: độ cao mắt camera / điểm nhìn so với mặt đất;
 * spacing: khoảng cách người; shift: dời camera ngang (âm = nhân vật hiện lệch phải).
 */
export const LOBBY_FRAMING = {
  fov: 38,
  /** Đèn trời sáng hơn trong sảnh (nhân vật không bị tối như bóng đen). */
  skyBoost: 1.7,
  line: { dist: 5.2, camH: 1.0, lookH: 1.25, spacing: 0.96, shift: -0.45 },   // Đặt bom: 5 người xếp vòng cung
  duel: { dist: 4.3, camH: 1.05, lookH: 1.2, spacing: 0, shift: 0 },        // Vua súng: nhân vật chính + một khủng bố đứng bên chĩa súng sang
  hero: { dist: 3.0, camH: 1.05, lookH: 1.3, spacing: 0.95, shift: 0 },        // Đấu giải trí: 1 người trước, đám đông sau
  horde: { dist: 4.1, camH: 0.95, lookH: 1.3, spacing: 0, shift: 0 },       // Đại Dịch: 1 người trước, bầy quái vật sau
  group: { dist: 5.4, camH: 1.25, lookH: 1.2, spacing: 0.72, shift: -0.85 },  // Chơi online: 4 người lệch phải
  solo: { dist: 6.2, camH: 1.25, lookH: 1.75, spacing: 0, shift: -0.3 },      // Phòng tập: trường bắn (người bắn trước, bia ở xa)
  right: { dist: 4.6, camH: 1.4, lookH: 1.35, spacing: 0, shift: -1.95 },      // Cài đặt: 1 người trong khung xem trước bên phải
  /** Khung xem trước ở Cài đặt: camera riêng trước mặt nhân vật (dist m, độ cao mắt/điểm nhìn), sáng hơn cảnh sảnh. */
  preview: { fov: 35, dist: 5, camH: 1.4, lookH: 1.45, skyBoost: 2.4, exposure: 1.15 },
} satisfies Record<LobbyLayout, unknown> & { fov: number; skyBoost: number; preview: unknown };

/**
 * Vị trí từng người theo kiểu xếp: [ngang (m, dương = bên phải camera), tiến về phía camera (m)].
 * 'line': vòng cung, người giữa đứng trước. 'hero': người đầu đứng trước, còn lại đứng hàng sau hai bên.
 */
export function lobbySlots(layout: LobbyLayout, n: number, spacing: number): [number, number][] {
  if (layout === 'duel') return Array.from({ length: n }, (_, i) => (i === 0 ? [-0.4, 0] : [0.4, 0]) as [number, number]);
  if (layout === 'hero') {
    const back: [number, number][] = [[-0.85, -2.3], [0.85, -2.4], [-1.7, -2.8], [1.7, -2.7], [-2.6, -3.3], [2.6, -3.2], [0, -3.5]];
    return Array.from({ length: n }, (_, i) => (i === 0 ? [0, 0] : back[(i - 1) % back.length]));
  }
  if (layout === 'horde') {
    const pack: [number, number][] = [[0.86, -1.35], [-0.8, -1.3], [-1.5, -1.75], [1.75, -1.9], [-2.25, -2.1], [2.55, -2.2], [-0.42, -2.5], [0.4, -2.6]];
    return Array.from({ length: n }, (_, i) => (i === 0 ? [0, 0] : pack[(i - 1) % pack.length]));
  }
  const mid = (n - 1) / 2;
  return Array.from({ length: n }, (_, i) => {
    const k = i - mid;
    return [k * spacing, (mid - Math.abs(k)) * 0.35];
  });
}

