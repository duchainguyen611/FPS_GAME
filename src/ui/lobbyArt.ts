/**
 * Ảnh nền tĩnh của sảnh (người dùng 2026-12-29): mỗi chế độ, mỗi bản đồ một cảnh bắn nhau vẽ sẵn bằng đồ họa của game.
 * Ảnh: public/assets/lobby/<tên>.webp, vẽ lại bằng `node scripts/lobby-art.mjs`. Trong ảnh không có chữ; chữ đè lên nằm ở hubData.ts.
 */
export class LobbyArt {
  private want = '';
  /** Ảnh đang ở trên cùng. */
  private top: HTMLElement | null = null;
  private z = 0;
  /** Lượt xếp sẵn đang chạy; vào trận thì lượt cũ dừng. */
  private turn = 0;
  private images = new Map<string, Promise<HTMLImageElement>>();

  constructor(private box: HTMLElement) {}

  /** Tải và giải mã sẵn một ảnh để lúc bấm tới là hiện ngay. */
  load(id: string): Promise<HTMLImageElement> {
    let p = this.images.get(id);
    if (!p) {
      const img = new Image();
      img.alt = '';
      img.src = new URL(`../assets/lobby/${id}.webp`, location.href).href;
      p = img.decode().then(() => img);
      p.catch(() => this.images.delete(id));   // lỗi mạng: lần sau tải lại
      this.images.set(id, p);
    }
    return p;
  }

  /**
   * Xếp sẵn mọi ảnh thành từng lớp gần như trong suốt trên card đồ họa. Ảnh 2560 × 1440 không nằm trên màn thì trình duyệt bỏ khỏi
   * card, lần hiện sau khựng 25–100 ms; xếp sẵn thì bấm tới chỉ còn đổi độ trong suốt. Mỗi ảnh một lượt: chờ `rest` rồi mới gắn.
   * @example await art.warm(ids, nextFrame);
   */
  async warm(ids: readonly string[], rest: () => Promise<unknown>) {
    const turn = ++this.turn;
    for (const id of ids) {
      const img = await this.ready(id);
      if (!img || img.parentElement) continue;
      await rest();
      if (turn !== this.turn) return;
      if (!img.parentElement) this.box.append(img);
    }
  }

  /** Vào trận: chỉ giữ ảnh đang xem, trả bộ nhớ card cho trận. Về sảnh thì gọi lại {@link warm}. */
  sleep() {
    this.turn++;
    for (const c of [...this.box.children]) if (c !== this.top) c.remove();
  }

  /** Đổi nền sang ảnh `id` (mờ dần đè lên ảnh cũ). Bấm nhanh nhiều lần thì chỉ ảnh cuối được hiện. */
  async show(id: string) {
    if (id === this.want) return;
    this.want = id;
    const img = await this.ready(id);
    if (!img || this.want !== id) return;
    if (!img.parentElement) this.box.append(img);
    const first = !this.top, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.top = img;
    img.style.zIndex = String(++this.z);
    img.style.opacity = '1';
    const fade = img.animate([{ opacity: first ? 1 : 0 }, { opacity: 1 }], { duration: calm ? 0 : 180, easing: 'ease-out' });
    await fade.finished.catch(() => {});
    if (this.want === id) for (const c of this.box.children) if (c !== img) (c as HTMLElement).style.opacity = '';   // về lại gần trong suốt (hub.css)
  }

  /** Ảnh đã tải và giải mã xong (trình duyệt có thể đã bỏ bản giải mã cũ: làm lại ở luồng phụ, không khựng). null: lỗi mạng. */
  private async ready(id: string): Promise<HTMLImageElement | null> {
    const img = await this.load(id).catch(() => null);
    if (img && !img.parentElement) await img.decode().catch(() => {});
    return img;
  }
}
