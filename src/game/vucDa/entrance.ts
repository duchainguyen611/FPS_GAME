import { SCENES, type Scene } from './cutscene';
import { FILMS } from './films';
import { bossLine, lineSecs } from './lines';
import { INTRO, type BossKind } from './zodiac';

/**
 * Nhịp phim ra mắt (người dùng 2027-01-01: bỏ tiếng gầm, miệng nói khớp giọng, "có màn xuất hiện xong mới đứng nói"): boss vào sân xong, đứng lại, máy quay áp mặt (talkCam.ts),
 * rồi mới cất lời; nói hết câu mới sang cảnh hiện tên và vào trận. Cảnh đứng nói dài theo tệp giọng: dài hơn quãng dành sẵn trong phim thì quãng đó chiếu chậm lại, ngắn hơn thì bắt đầu muộn hơn.
 * Giờ phim là giờ mà máy quay và nhịp phim đọc; dáng boss đọc `poseTime`; giờ thật chỉ dùng ở đây và để biết phim dài bao lâu. Giờ phim bắt đầu ở −`open` (đoạn sân còn vắng, người dùng
 * 2027-01-01: "như 1 bộ phim ngắn") tới INTRO; `slow` là các đoạn quay chậm. Cả hai ghi cạnh các cảnh quay trong films/<boss>.ts, cùng chỗ với lúc boss đứng lại (`stood`) và đoạn đứng yên (`calm`).
 */
/** Đứng nhìn chừng này giây rồi mới cất lời. */ const LEAD = 0.5;
/** Tệp giọng có chừng này giây lặng ở cuối, không phải đợi. */ const TAIL = 0.2;
/** Trong cảnh đứng nói, dáng đi nhanh bằng chừng này lần phim. */ const SWAY = 0.7;
/** Chừng này giây cuối của câu nói, dáng đi dần tới đúng chỗ bắt đầu cảnh hiện tên. */ const JOIN = 0.5;

/** Cảnh đứng nói dài bao nhiêu giây thật. */
const close = (k: BossKind) => LEAD + lineSecs(bossLine(k, 0)) - TAIL;
export const talkSecs = close;
/** Giờ phim lúc nói xong: ngay trước cảnh cuối, cảnh hiện tên. */
export const hushAt = (k: BossKind) => Math.max(SCENES[k].shots[SCENES[k].shots.length - 1].at, SCENES[k].title - 0.05);
/** Giờ phim lúc máy quay áp mặt boss đang đứng yên. */
export const standAt = (k: BossKind) => Math.max(FILMS[k].stood, hushAt(k) - close(k));
/** Giờ phim lúc boss bắt đầu nói. */
export const sayAt = (k: BossKind) => standAt(k) + (LEAD / close(k)) * (hushAt(k) - standAt(k));
/** Giờ phim lúc mở màn: 0 hoặc số âm. */
export const openAt = (k: BossKind) => -(SCENES[k].open ?? 0);
/** Đoạn quay chậm vào và ra êm trong chừng này giây phim. */ const RAMP = 0.14;
/** Ở giờ phim `t`, phim chạy nhanh bằng mấy phần giờ thật. */
export function speedAt(k: BossKind, t: number): number {
  let v = 1;
  for (const [from, to, slow] of SCENES[k].slow ?? []) { const u = Math.min(1, Math.max(0, Math.min(t - from, to - t) / RAMP + 1)); v += (slow - 1) * u * u * (3 - 2 * u); }
  return v;
}
/** Giờ phim ở từng 1/240 giây thật, từ lúc mở màn tới lúc boss đứng lại. */
const reel = new WeakMap<Scene, number[]>(), TICK = 1 / 240;
function reelOf(k: BossKind): number[] {
  let l = reel.get(SCENES[k]); if (l) return l;
  const end = standAt(k); let t = openAt(k); l = [t];
  while (t < end) { t += speedAt(k, t) * TICK; l.push(t); }
  reel.set(SCENES[k], l); return l;
}
/** Giây thật từ đầu phim tới giờ phim `t`, tính tới lúc boss đứng lại. */
export function realAt(k: BossKind, t: number): number {
  const l = reelOf(k); let a = 0, b = l.length - 1; if (t <= l[0]) return 0;
  while (b - a > 1) { const m = (a + b) >> 1; if (l[m] <= t) a = m; else b = m; }
  return (a + (t - l[a]) / (l[b] - l[a])) * TICK;
}
/** Giây thật từ đầu phim tới lúc cất lời. */
export const saidAfter = (k: BossKind) => realAt(k, standAt(k)) + LEAD;
/** Giây thật từ đầu phim tới lúc nói xong: trước đó đồng đội không đáp. */
export const hushed = (k: BossKind) => realAt(k, standAt(k)) + close(k);
/** Phim ra mắt của boss này dài bao nhiêu giây thật. */
export const introSecs = (k: BossKind) => INTRO + hushed(k) - hushAt(k);
/** Đổi giây thật từ đầu phim sang giờ phim. */
export function filmTime(k: BossKind, real: number): number {
  const stand = standAt(k), a = realAt(k, stand), b = hushed(k), end = hushAt(k), l = reelOf(k);
  if (real >= b) return real - b + end;
  if (real >= a) return stand + ((real - a) * (end - stand)) / (b - a);
  const i = Math.max(0, real / TICK), n = Math.min(l.length - 2, Math.floor(i)); return l[n] + (l[n + 1] - l[n]) * (i - n);
}
/** Ngược lại: giây thật từ đầu phim lúc phim chạy tới giờ `t`, tính cả cảnh đứng nói và cảnh hiện tên. */
export function realOf(k: BossKind, t: number): number {
  const stand = standAt(k), end = hushAt(k); if (t >= end) return hushed(k) + t - end;
  return t < stand ? realAt(k, t) : realAt(k, stand) + ((t - stand) / (end - stand)) * close(k);
}
/** Cảnh đứng nói đã qua mấy phần ở giờ phim `t`; ngoài 0…1 là chưa tới hoặc đã xong. */
export const facing = (k: BossKind, t: number) => (t - standAt(k)) / (hushAt(k) - standAt(k));
/** Giờ mà dáng boss đọc ở giờ phim `t`. Chỗ nhảy sang đoạn đứng yên trùng lúc đổi cảnh quay nên không thấy giật; lúc nói xong máy không cắt cảnh nên dáng phải nối liền:
 * nối ngay trong nửa giây cuối của câu nói, vì nhiều thân coi giờ nhỏ hơn `hushAt` là chưa nói xong, nối sau đó thì thân bật về chỗ cũ rồi nhảy lại (người dùng 2027-01-02 thấy Chuột giật). */
export function poseTime(k: BossKind, t: number): number {
  const s = facing(k, t); if (s < 0 || s >= 1) return t;
  const [a, b] = FILMS[k].calm, D = close(k), at = a + ((b - a) * (1 - Math.cos((Math.PI * s * D * SWAY) / Math.max(0.8, b - a)))) / 2;
  const left = (1 - s) * D, u = Math.max(0, 1 - left / JOIN); return at + (hushAt(k) - left - at) * u * u * (3 - 2 * u);
}
