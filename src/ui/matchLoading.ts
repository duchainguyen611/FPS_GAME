import './matchLoading.css';

export interface LoadingCard {
  /** Ảnh nền: tên file trong public/assets/lobby/. */
  art: string;
  accent: string;
  /** Dòng nhỏ phía trên, tên lớn, và dòng phụ phía dưới. */
  kicker: string;
  title: string;
  sub: string;
  /** Mẹo chơi, mỗi lúc hiện một câu, đổi vòng. */
  tips: readonly string[];
}

/** Mỗi mẹo ở lại chừng này (ms). */
const TIP_MS = 4500;

/**
 * Màn hình tải trận: ảnh nền của chế độ phủ kín, tên chế độ và bản đồ, mẹo chơi, thanh tải. Mỗi chế độ một ảnh, một màu.
 * Thanh tải và vệt sáng chạy bằng transform nên vẫn trôi khi luồng chính đang bận dựng bản đồ.
 * @example loading.open(card); loading.step('Đang tải súng', 0.4); await loading.close();
 */
export class MatchLoading {
  private root = document.createElement('div');
  private k = 0;
  private timer = 0;
  private tip = 0;
  private card: LoadingCard | null = null;
  /** Đang chờ người chơi chọn Thử lại / Về sảnh; màn hình bị đóng từ nơi khác (phòng hủy trận) thì coi như về sảnh. */
  private answer: ((again: boolean) => void) | null = null;
  /** Đang che màn hình. */
  get shown() { return !!this.card; }

  constructor() {
    this.root.id = 'match-load';
    this.root.className = 'hidden';
    this.root.innerHTML = `<img class="ml-art" alt=""><div class="ml-shade"></div>
      <div class="ml-foot"><div class="ml-head"><p class="ml-kicker"></p><h2 class="ml-title"></h2><p class="ml-sub"></p></div>
        <p class="ml-tip"></p>
        <div class="ml-row" role="status"><span class="ml-text"></span><b class="ml-pct"></b></div>
        <div class="ml-bar"><i></i></div>
        <div class="ml-acts hidden"><button class="ml-retry">THỬ LẠI</button><button class="ml-back">Về sảnh</button></div></div>`;
    document.body.append(this.root);
  }
  private q<T extends HTMLElement = HTMLElement>(s: string) { return this.root.querySelector<T>(s)!; }

  open(card: LoadingCard) {
    this.card = card;
    this.k = 0;
    this.tip = Math.floor(Math.random() * card.tips.length);
    this.root.style.setProperty('--accent', card.accent);
    this.q<HTMLImageElement>('.ml-art').src = new URL(`../assets/lobby/${card.art}.webp`, location.href).href;   // đã tải cùng sảnh
    this.q('.ml-kicker').textContent = card.kicker;
    this.q('.ml-title').textContent = card.title;
    this.q('.ml-sub').textContent = card.sub;
    this.root.getAnimations().forEach((a) => a.cancel());
    this.root.classList.remove('hidden', 'failed');
    this.q('.ml-acts').classList.add('hidden');
    this.nextTip();
    clearInterval(this.timer);
    this.timer = window.setInterval(() => this.nextTip(), TIP_MS);
    this.step('Đang chuẩn bị', 0);
  }
  private nextTip() {
    const tips = this.card?.tips ?? [];
    this.q('.ml-tip').textContent = tips.length ? tips[this.tip++ % tips.length] : '';
  }

  /** Đang làm gì, và phần đã xong (0–1); thanh không bao giờ lùi. */
  step(text: string, k: number) {
    this.k = Math.max(this.k, Math.min(1, k));
    this.q('.ml-text').textContent = text;
    this.q('.ml-pct').textContent = `${Math.round(this.k * 100)}%`;
    this.root.style.setProperty('--k', this.k.toFixed(3));
  }

  /** Không tải được: báo lỗi, chờ người chơi chọn. true: thử lại, false: về sảnh. */
  fail(why: string): Promise<boolean> {
    if (!this.card) return Promise.resolve(false);   // màn hình đã mở ra rồi, không còn chỗ báo
    this.root.classList.add('failed');
    this.q('.ml-text').textContent = why;
    this.q('.ml-acts').classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
    return new Promise((r) => {
      this.answer = (again) => { this.answer = null; this.root.classList.remove('failed'); this.q('.ml-acts').classList.add('hidden'); r(again); };
      this.q('.ml-retry').onclick = () => this.answer?.(true);
      this.q('.ml-back').onclick = () => this.answer?.(false);
      this.q('.ml-retry').focus();
    });
  }

  /** Mở màn: mờ dần rồi cất. `now`: cất ngay (về sảnh). */
  async close(now = false) {
    if (!this.card) return;
    this.card = null;
    this.answer?.(false);
    clearInterval(this.timer);
    if (!now && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await this.root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-in' }).finished.catch(() => {});
      if (this.card) return;   // đã mở lại cho trận khác
    }
    this.root.classList.add('hidden');
  }
}
