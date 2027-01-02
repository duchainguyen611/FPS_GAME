/**
 * Huy hiệu Đại Dịch: lọ vỡ khi vuốt phá huyết thanh, sọ nanh + hai viên đạn (Bắn hạ), sọ vàng + tâm ngắm (Headshot),
 * sọ bị chém + song kiếm (Chém hạ), mũ lính bị cào (Vết cào). Chiến Giáp dùng PNG gốc từ DaiDich/UI/HuyHieu;
 * quái vật hạ Chiến Giáp dùng mũ giáp vàng bị vuốt đỏ cào (ảnh người dùng gửi 2026-12-28).
 * Chỉ hiện cho sự kiện luật đã xác nhận của người chơi trên máy này; không đụng tới luật hay sát thương.
 */
import './infectionBadges.css';

export type BadgeId = 'kill' | 'headshot' | 'blade' | 'claw' | 'serum';
const ART = { kill: 'kill.webp', headshot: 'headshot.webp', blade: 'blade.webp', claw: 'claw.webp', serum: 'pha_huyet_thanh.webp', hero: 'chien_giap_chem_ha.png', heroDown: 'ha_chien_giap.webp' } as const;
type Side = 'human' | 'zombie' | 'hero';
/** Một đòn đã xác nhận. `absorbed`: huyết thanh đỡ, không ai bị hạ. */
export interface Strike { by: Side; target: Side; means: 'gun' | 'grenade' | 'knife' | 'claw' | 'parasite'; lethal: boolean; head?: boolean; absorbed?: boolean }

/** Chọn huy hiệu cho một đòn; null = không hiện gì. */
export function classify(e: Strike): BadgeId | null {
  if (e.absorbed) return !e.lethal && e.by === 'zombie' && e.target === 'human' && e.means === 'claw' ? 'serum' : null;
  if (!e.lethal) return null;
  if (e.by === 'zombie') return e.target === 'zombie' ? null : 'claw';
  if (e.target !== 'zombie') return null;
  if (e.by === 'hero' || e.means === 'knife') return 'blade';
  return e.head && e.means === 'gun' ? 'headshot' : 'kill';
}

const CAPTION: Record<BadgeId, string> = { kill: 'Bắn hạ', headshot: 'Headshot', blade: 'Chém hạ', claw: 'Vết cào', serum: 'Phá huyết thanh' };
export const badgeArt = (id: BadgeId, e: Strike) => id === 'blade' && e.by === 'hero' ? ART.hero : id === 'claw' && e.target === 'hero' ? ART.heroDown : ART[id];
export const captionOf = (id: BadgeId, e: Strike) => id !== 'claw' ? CAPTION[id] : e.target === 'hero' ? 'Hạ Chiến Giáp' : e.means === 'parasite' ? 'Lây nhiễm' : CAPTION.claw;

export const BADGE = {
  /** Tổng thời gian hiện (giây). */
  seconds: 1.12,
  /** Hạ tiếp trong chừng này giây thì đếm chuỗi ×N. */
  chain: 3,
  /** Cùng một nạn nhân báo hai lần trong chừng này giây là một sự kiện. */
  twin: 1,
  /** Cỡ so với chiều cao màn hình và tâm dọc. */
  size: 0.17, centre: 0.73,
};

/** Đếm chuỗi và loại sự kiện trùng (hạ Chiến Giáp có thể báo cả "hạ" lẫn "lây nhiễm"). */
export class BadgeChain {
  count = 0;
  private last = -1e9;
  private seen = new Map<number, number>();
  /** Số thứ tự trong chuỗi, hoặc 0 nếu là sự kiện trùng. */
  add(victim: number, now: number): number {
    if (now - (this.seen.get(victim) ?? -1e9) < BADGE.twin) return 0;
    this.seen.set(victim, now);
    this.count = now - this.last <= BADGE.chain ? this.count + 1 : 1;
    this.last = now;
    return this.count;
  }
  clear() { this.count = 0; this.last = -1e9; this.seen.clear(); }
}

export interface Box { left: number; right: number; top: number; bottom: number }
/** Chỗ đặt tâm huy hiệu: giữa màn hình, 73% chiều cao; né lên trên cụm thông tin dưới, né sang phải ô cảnh báo. */
export function placeBadge(w: number, h: number, bw: number, bh: number, below: Box[], beside: Box[] = []): { x: number; y: number } {
  const gap = 6;
  let x = w / 2, y = h * BADGE.centre;
  for (const b of below) if (b.right > b.left && b.left < x + bw / 2 && b.right > x - bw / 2 && b.bottom > y - bh / 2) y = Math.min(y, b.top - gap - bh / 2);
  for (const b of beside) if (b.right > b.left && b.top < y + bh / 2 && b.bottom > y - bh / 2 && b.left < x + bw / 2 && b.right > x - bw / 2) x = b.right + gap + bw / 2;
  return { x: Math.min(x, w - bw / 2 - gap), y };
}

export class InfectionBadges {
  readonly el = document.createElement('div');
  private chain = new BadgeChain();
  private art = new Map<string, HTMLImageElement>();
  private anims: Animation[] = [];

  constructor() {
    this.el.className = 'inf-badge';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.hidden = true;
    this.el.innerHTML = '<div class="art"></div><p><strong></strong><b></b></p>';
  }

  /** Vào trận: nạp và giải nén sẵn ảnh để lần hạ đầu không khựng. */
  ready() {
    this.clear();
    if (this.art.size) return;
    for (const file of Object.values(ART)) {
      const img = new Image();
      img.alt = '';
      img.src = new URL(`../assets/ui/infection/${file}`, location.href).href;
      void img.decode?.().catch(() => {});
      this.art.set(file, img);
    }
  }

  clear() {
    this.chain.clear();
    this.stop();
    this.el.hidden = true;
  }

  private stop() { for (const a of this.anims) a.cancel(); this.anims = []; }

  /** Người chơi trên máy này vừa gây `e` lên `victim` lúc `now` (giây). */
  strike(e: Strike, victim: number, now: number, reduced: boolean) {
    const id = classify(e), img = id && this.art.get(badgeArt(id, e));
    if (!img) return;
    // Phá huyết thanh không tăng chuỗi và không chặn lần lây kế tiếp trên cùng mục tiêu.
    const n = id === 'serum' ? 1 : this.chain.add(victim, now);
    if (!n) return;
    const again = !this.el.hidden;
    this.stop();
    this.el.dataset.kind = id;
    this.el.querySelector('.art')!.replaceChildren(img);
    this.el.querySelector('strong')!.textContent = captionOf(id, e);
    this.el.querySelector('b')!.textContent = n > 1 ? `×${n}` : '';
    this.el.hidden = false;
    const box = (s: string) => [...document.querySelectorAll(s)].map((o) => o.getBoundingClientRect()).filter((r) => r.width > 0);
    const at = placeBadge(innerWidth, innerHeight, this.el.offsetWidth, this.el.offsetHeight, box('.inf-me > *, .inf-line > *, .inf-lv > *, .inf-rage > *'), box('.inf-alert > *'));
    this.el.style.translate = `calc(${at.x.toFixed(1)}px - 50%) calc(${at.y.toFixed(1)}px - 50%)`;
    const ms = BADGE.seconds * 1000, calm = reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fade = this.el.animate(calm
      ? [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }]
      : [{ opacity: again ? 1 : 0 }, { opacity: 1, offset: 0.06 }, { opacity: 1, offset: 0.68 }, { opacity: 0 }], { duration: ms, easing: 'linear' });
    fade.onfinish = () => { this.el.hidden = true; this.anims = []; };
    this.anims = [fade];
    if (calm) return;
    // Đóng dấu: to → lún nhẹ → đứng yên; chữ trượt vào sau một nhịp
    this.anims.push(
      img.animate([{ scale: again ? '1.22' : '1.7' }, { scale: '0.94', offset: 0.6 }, { scale: '1' }], { duration: again ? 150 : 200, easing: 'cubic-bezier(.3,0,.3,1)' }),
      this.el.querySelector('p')!.animate([{ opacity: 0, letterSpacing: '0.34em' }, { opacity: 1, letterSpacing: '0.09em' }], { duration: 170, delay: again ? 0 : 70, fill: 'backwards', easing: 'ease-out' }),
    );
  }
}
