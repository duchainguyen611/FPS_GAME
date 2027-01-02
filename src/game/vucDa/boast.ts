import { facing, hushAt, standAt, talkSecs } from './entrance';
import { FILMS } from './films';
import { type BossKind, type BossPose } from './zodiac';

/**
 * Màn ra oai lúc boss đứng nói trong phim ra mắt (người dùng 2027-01-01: "chiếu xa cũng được nhưng lúc nói làm hành động gì thể hiện ngầu ngầu",
 * "mỗi khỉ múa và các con khác không múa à"). Mỗi boss diễn hai, ba thế của chính chiêu mình, có lấy đà rồi ra đòn hẳn hoi chứ không đứng giơ:
 * bộ hình tưởng boss đang đánh, còn luật, vùng báo đòn và tiếng chiêu không biết gì. Khỉ có bài riêng trong bosses/than.ts.
 * Bài của từng con ghi trong films/<boss>.ts (`boast`); để trống thì thân tự diễn theo `b.boast`.
 */
/** Lúc ra đòn của bài khỉ: xé toạc hai tay (khớp `RIP` trong bosses/than.ts và `hits` trong films/than.ts). */ export const RIP = 0.7;
/** Giờ phim của từng cú ra đòn lúc đang nói: phim cho rung, bụi và tiếng đúng lúc đó. */
export const boastHits = (k: BossKind): number[] => [...(FILMS[k].hits ?? (FILMS[k].boast ?? []).flatMap((v) => v.hit ?? []))].map((s) => standAt(k) + s * (hushAt(k) - standAt(k)));
/** Khỉ đấm ngực: hai tay thay nhau, mỗi giây chừng này rad. */ const DRUM = 10.5;
/** Nhịp đấm ngực ở phần `s` của cảnh đứng nói; tay trái chạm ngực khi sin = −1, tay phải khi sin = 1. */
export const drumPhase = (s: number) => s * talkSecs('than') * DRUM;
/** Giờ phim của từng cú đấm ngực. */
export function drumHits(): number[] {
  const l: number[] = [], k = 'than', span = hushAt(k) - standAt(k);
  for (let n = 0; n < 40; n++) { const s = ((n + 0.5) * Math.PI) / DRUM / talkSecs(k); if (s > 0.13 && s < 0.48) l.push(standAt(k) + s * span); }
  return l;
}
/** Lấy đà dài chừng này giây trong mắt bộ hình. */ const LONG = 2;
const ease = (k: number) => k * k * (3 - 2 * k);

/** Dáng mà bộ hình đọc ở khung này: trong lúc nói thì là dáng giả đang ra chiêu, ngoài ra là chính boss. */
export function posed<T extends BossPose>(b: T, filmT: number, t: number): BossPose {
  const s = b.state === 'intro' ? facing(b.kind, filmT) : -1, f = FILMS[b.kind].boast?.find((v) => s >= v.from && s < v.to);
  if (s < 0 || s >= 1) return b;
  const p = Object.create(b) as BossPose; p.boast = s; if (!f) return p;
  p.action = f.act; p.beat = 0;
  if (f.hit !== undefined && s >= f.hit) { p.state = 'active'; p.at = p.beatFire = t - (s - f.hit) * talkSecs(b.kind); p.beatAt = p.beatFire - LONG; }
  else {   // lấy đà tới sát đòn; chỉ giữ thế thì giơ lên rồi vẫn thở, không đứng im
    const w = f.hit !== undefined ? (0.98 * (s - f.from)) / (f.hit - f.from) : 0.94 * ease(Math.min(1, (s - f.from) / (f.to - f.from) / 0.45)) * (0.95 + 0.05 * Math.sin(t * 2.7));
    p.state = 'warn'; p.beatAt = p.at = t - w * LONG; p.beatFire = p.beatAt + LONG;
  }
  p.beatEnd = p.until = p.beatFire + 1.2;
  return p;
}
