/**
 * Việc riêng của từng ải Vượt ải: ngoài bắn quái và việc của hiệp, mỗi sân có một trò chỉ sân đó có. Không bắt buộc: làm xong thì
 * hại hoặc cản quái và thưởng cả đội, nghỉ một lúc rồi làm lại được. Hợp đồng chung giữa luật (side.ts, chỉ máy chủ phòng chạy) và hình (sideModels.ts, sideFx.ts, HUD: chỉ đọc).
 *
 * can   sân 1  Bốc than lên cân: quái gục rơi sọt than; chạy qua là vác (một sọt, chậm đi chút), đem đặt lên bàn cân; đủ sọt thì xe cân nện sóng, thưởng đạn.
 * lat   sân 2  Lật toa: giữ F ở cần lật, toa trên bệ đổ than đè quái trong dải phía trước.
 * voi   sân 3  Xả van áp lực: bắn vỡ chốt van, vòi nước quét ngang đẩy lùi và làm chậm quái.
 * ray   sân 13 Dọn ray: đá chặn trước toa, bắn vỡ thì toa lao nhanh một quãng, tông quái trên ray.
 * hon   sân 6  Gom hồn: hạ quái trong vòng quanh bia đang sáng; đủ hồn thì bia nổ sóng hồn.
 * lo    sân 7  Kéo bễ lò: giữ F ở bễ cho lò đủ nóng, xỉ chảy thành rãnh cháy chặn quái.
 * bay   sân 8  Bẫy trúc: bắn đứt dây khi quái đứng trong vùng, chông trúc bật lên; dây tự căng lại.
 * guong sân 9  Gương trăng: đứng vào bệ gương, luồng sáng đi theo hướng nhìn, rọi quái nào quái đó bỏng và chậm.
 * dua   sân 10 Đua vòng lửa: chạm mốc đầu là bấm giờ, chạy đủ các mốc kịp giờ thì cả đội chạy nhanh, thay đạn nhanh.
 * bang  sân 11 Bắn nhũ băng: nhũ băng treo trước miệng hang, bắn rơi thì đóng băng quái bên dưới; mọc lại.
 * set   sân 12 Nối sét: bắn đủ ba cuộn dây trong vài giây thì sét giật qua mọi quái ở giữa.
 * trong sân 5  Trống hiệu: bốn trống nháy theo thứ tự, bắn lại đúng thứ tự thì tiếng trống làm choáng cả sân.
 */
export type SideKind = 'can' | 'lat' | 'voi' | 'ray' | 'hon' | 'lo' | 'bay' | 'guong' | 'dua' | 'bang' | 'set' | 'trong';
export const SIDE_KINDS: readonly SideKind[] = ['can', 'lat', 'voi', 'ray', 'hon', 'lo', 'bay', 'guong', 'dua', 'bang', 'set', 'trong'];
/** sot: sọt than; ban: bàn cân; canLat: cần lật; toaLat: toa trên bệ; van: van áp lực; da: đá chặn ray; bia: bia hồn; be: bễ lò; day: nút dây bẫy trúc; guong: gương trăng; moc: mốc đua; nhu: nhũ băng treo; cuon: cuộn sét; trong: trống đồng. */
export type SideLook = 'sot' | 'ban' | 'canLat' | 'toaLat' | 'van' | 'da' | 'bia' | 'be' | 'day' | 'guong' | 'moc' | 'nhu' | 'cuon' | 'trong';
export const SIDE_LOOKS: readonly SideLook[] = ['sot', 'ban', 'canLat', 'toaLat', 'van', 'da', 'bia', 'be', 'day', 'guong', 'moc', 'nhu', 'cuon', 'trong'];
/** use: giữ F; shoot: bắn; stand: đứng vào; touch: chạy qua; none: chỉ để nhìn. */
export type SideAct = 'use' | 'shoot' | 'stand' | 'touch' | 'none';
export const SIDE_ACTS: readonly SideAct[] = ['use', 'shoot', 'stand', 'touch', 'none'];
/** off: đang tắt; ready: làm được ngay (sáng nhấp nháy); lit: đã bật / đã đúng; cool: đang hồi, tới `until` của cả việc. */
export type SideNodeState = 'off' | 'ready' | 'lit' | 'cool';
export const SIDE_STATES: readonly SideNodeState[] = ['off', 'ready', 'lit', 'cool'];
/** Một món đồ của việc riêng (toạ độ thế giới, gốc ở mặt sàn; `nhu` gốc ở chỗ treo). Không chặn người, không đổi va chạm của sân. */
export interface SideNode {
  id: number; look: SideLook; act: SideAct; x: number; y: number; z: number; yaw: number; state: SideNodeState;
  /** Máu còn lại (đồ bắn) hoặc mức đầy (bễ, bàn cân, bia), 0…1. */ hp: number;
  /** Số thứ tự hiện trên đồ (trống, mốc đua); 0: không hiện. */ n: number;
  /** Người đang vác / đứng / xoay; −1: không ai. */ by: number;
}
export interface Side {
  kind: SideKind; yard: number; nodes: SideNode[];
  /** Tiến độ lượt này. */ got: number; need: number;
  /** Hạn của lượt đang làm (đua, nối sét, trống); 0: không đếm giờ. */ until: number;
  /** Lúc làm lại được; lớn hơn giờ hiện tại là đang nghỉ. */ cool: number;
  /** Luồng sáng đang chiếu (gương trăng): từ, tới. */ beam: [number, number, number, number, number, number] | null;
  /** Số lần đã làm xong ở ải này. */ done: number;
  /** Súng cả đội còn mạnh lên tới lúc này (thưởng lần xong gần nhất); 0: chưa có. */ boost: number;
}
/** Cách kết liễu boss bằng việc riêng của ải, thay cho `how` khi boss đã hoá điên. Boss đứng đâu cũng trúng nên không phải dụ. */
export const SIDE_BOSS: Record<SideKind, string> = {
  can: 'Hạ quái nhặt sọt than, đặt đủ sọt lên cân, cân nổ hạ boss', lat: 'Giữ F ở cả hai cần lật, than đổ ập lên boss', voi: 'Bắn vỡ cả hai van, vòi nước quật ngã boss',
  ray: 'Bắn vỡ hết đá chặn ray, toa than lao vào boss', hon: 'Hạ đủ quái quanh bia đang sáng, bia nổ hạ boss', lo: 'Giữ F kéo bễ tới khi đủ nóng, xỉ nóng chảy vào boss',
  bay: 'Bắn đứt cả bốn dây bẫy, chông trúc đâm lên boss', guong: 'Đứng vào bệ gương, nhìn thẳng vào boss để rọi', dua: 'Chạy đủ các mốc kịp giờ, lửa bùng lên đốt boss',
  bang: 'Bắn rơi cả bốn nhũ băng, băng đâm xuyên boss', set: 'Bắn đủ ba cuộn dây trong vài giây, sét đánh boss', trong: 'Nhìn trống nháy, bắn lại đúng thứ tự để hạ boss',
};
/** Tên, cách làm và đòn đánh quái khi xong (`hit`, chỉ ghi khi `how` chưa nói), hiện trên HUD. */
export const SIDE_TEXT: Record<SideKind, { name: string; how: string; hit?: string }> = {
  can: { name: 'Cân than', how: 'Nhặt sọt than quái rơi, đem đặt lên bàn cân', hit: 'nổ sóng quanh cân' }, lat: { name: 'Lật toa', how: 'Giữ F ở cần lật, đổ than đè quái' }, voi: { name: 'Xả van', how: 'Bắn van áp lực, vòi nước đẩy lùi quái' },
  ray: { name: 'Dọn ray', how: 'Bắn vỡ đá chặn, toa lao lên tông quái' }, hon: { name: 'Gom hồn', how: 'Hạ quái quanh bia đang sáng', hit: 'nổ sóng quanh bia' }, lo: { name: 'Kéo bễ lò', how: 'Giữ F ở bễ, xỉ nóng chảy chắn hang phía đó' },
  bay: { name: 'Bẫy trúc', how: 'Bắn đứt dây khi quái bước vào vùng bẫy' }, guong: { name: 'Gương trăng', how: 'Đứng vào bệ gương, nhìn đâu rọi đó' }, dua: { name: 'Đua vòng lửa', how: 'Chạy qua đủ các mốc trước khi hết giờ' },
  bang: { name: 'Nhũ băng', how: 'Bắn nhũ băng rơi trúng quái' }, set: { name: 'Nối sét', how: 'Bắn đủ ba cuộn dây trong vài giây', hit: 'sét giật quái ở giữa' }, trong: { name: 'Trống hiệu', how: 'Nhìn trống nháy, bắn lại đúng thứ tự', hit: 'choáng quái cả sân' },
};
/**
 * Sự kiện trình diễn, gửi qua `VucDaMode.fx`: { k: 'side', e, s: SideKind, x, y, z, ... }.
 * step: xong một bước (hon: thêm tx, ty, tz là chỗ bia hồn bay về); fail: hỏng lượt; done: xong cả việc; dump (lat) / jet (voi) / pour (lo): thêm yaw, len, w, dur (jet còn có arc: góc quét);
 * nova (can, hon, trong; lúc kết liễu boss còn có dua, guong, nổ ngay chỗ boss): thêm r; trap (bay) / ice (bang): thêm r; chain (set): thêm pts [x, y, z, …]; dash (ray): thêm yaw, len.
 */
export type SideFxKind = 'step' | 'fail' | 'done' | 'dump' | 'jet' | 'pour' | 'nova' | 'trap' | 'ice' | 'chain' | 'dash';
