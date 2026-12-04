import { BUY_ITEMS, checkBuy, costOf, type BuyGroup, type BuyId, type Buyer } from '../game/economy';

const $ = (id: string) => document.getElementById(id)!;

const GROUP_TITLE: Record<BuyGroup, string> = { pistol: 'Súng lục', mid: 'Hạng trung', rifle: 'Súng trường', gear: 'Trang bị', grenade: 'Lựu đạn' };
const DESC: Partial<Record<BuyId, string>> = {
  ongVoVe: '20 viên, bắn nhanh · chuột phải: bắn loạt 3 viên',
  sonCa: '12 viên, chính xác, có ống giảm thanh',
  hoMang: '7 viên · 1 phát vào đầu là hạ kể cả có mũ',
  chimSe: 'Bắn nhanh, chạy nhanh · thưởng hạ địch 600',
  buaTa: 'Súng săn 9 viên chì, mạnh ở gần · thưởng hạ địch 900',
  daiBang: '30 viên, giật mạnh · 1 phát vào đầu là hạ kể cả có mũ',
  kimUng: '30 viên, giật nhẹ, chính xác',
  dieuHau: 'Bắn tỉa: 1 phát vào thân là hạ · chuột phải: ống ngắm · thưởng hạ địch 100',
  vest: 'Giảm sát thương vào thân',
  vestHelmet: 'Giáp thân + mũ chặn phát vào đầu của súng lục thường',
  kit: 'Gỡ bom trong 5 giây thay vì 10',
  luuNo: 'Sát thương vùng · chuột trái ném xa, phải ném gần',
  luuKhoi: 'Che tầm nhìn khoảng 18 giây',
  luuChop: 'Làm lóa mắt người nhìn vào (tối đa 2)',
  luuChay: 'Vùng lửa chặn lối đi khoảng 7 giây',
};

/**
 * Menu mua đồ. Khi chuột đang bị khóa, dùng con trỏ ảo di theo chuột
 * (không phải thoát khóa chuột → không bị tạm dừng game).
 */
export class BuyMenu {
  open = false;
  private root = $('buymenu');
  private cursor = $('vcursor');
  private cx = window.innerWidth / 2;
  private cy = window.innerHeight / 2;
  private buttons = new Map<BuyId, HTMLButtonElement>();
  private hovered: HTMLElement | null = null;
  onBuy: (id: BuyId) => void = () => {};
  onRebuy: () => void = () => {};

  constructor() {
    const cols = $('bm-cols');
    for (const group of Object.keys(GROUP_TITLE) as BuyGroup[]) {
      const col = document.createElement('div');
      col.className = 'bm-col';
      col.innerHTML = `<h3>${GROUP_TITLE[group]}</h3>`;
      for (const it of BUY_ITEMS.filter((i) => i.group === group)) {
        const b = document.createElement('button');
        b.className = 'bm-item';
        b.dataset.id = it.id;
        b.innerHTML = `${it.name}<span class="pr"></span>`;
        b.addEventListener('click', (e) => { e.stopPropagation(); this.onBuy(it.id); });
        b.addEventListener('mouseenter', () => this.info(it.id));
        col.appendChild(b);
        this.buttons.set(it.id, b);
      }
      cols.appendChild(col);
    }
    $('bm-rebuy').addEventListener('click', (e) => { e.stopPropagation(); this.onRebuy(); });
  }

  private info(id: BuyId | null) {
    const it = id ? BUY_ITEMS.find((i) => i.id === id) : null;
    $('bm-info').textContent = it ? `${it.name}: ${DESC[it.id] ?? ''}` : '';
  }

  show(v: boolean) {
    this.open = v;
    this.root.classList.toggle('hidden', !v);
    this.cursor.classList.toggle('hidden', !v);
    if (v) { this.cx = window.innerWidth / 2; this.cy = window.innerHeight / 2 + 60; this.moveCursor(0, 0); }
  }

  /** Con trỏ ảo (khi chuột bị khóa). */
  moveCursor(dx: number, dy: number, visible = true) {
    this.cx = Math.max(0, Math.min(window.innerWidth - 2, this.cx + dx));
    this.cy = Math.max(0, Math.min(window.innerHeight - 2, this.cy + dy));
    this.cursor.style.display = visible ? '' : 'none';
    this.cursor.style.transform = `translate(${this.cx}px, ${this.cy}px)`;
    const el = (document.elementFromPoint(this.cx, this.cy) as HTMLElement | null)?.closest('.bm-item, #bm-rebuy') as HTMLElement | null;
    if (el !== this.hovered) {
      this.hovered?.classList.remove('hover');
      el?.classList.add('hover');
      this.hovered = el;
      this.info((el?.dataset.id as BuyId) ?? null);
    }
  }

  /** Click bằng con trỏ ảo. */
  clickVirtual() {
    if (!this.hovered) return;
    if (this.hovered.id === 'bm-rebuy') this.onRebuy();
    else if (this.hovered.dataset.id) this.onBuy(this.hovered.dataset.id as BuyId);
  }

  refresh(b: Buyer, timeLeft: number, owned: (id: BuyId) => boolean) {
    $('bm-money').textContent = `$${b.money}`;
    $('bm-time').textContent = `Còn ${Math.max(0, Math.ceil(timeLeft))} giây để mua`;
    for (const it of BUY_ITEMS) {
      const btn = this.buttons.get(it.id)!;
      const sideOk = it.side === 'both' || it.side === b.side;
      btn.style.display = sideOk ? '' : 'none';
      if (!sideOk) continue;
      const chk = checkBuy(it.id, b);
      btn.classList.toggle('no', !chk.ok);
      btn.classList.toggle('own', owned(it.id));
      (btn.lastElementChild as HTMLElement).textContent = `$${costOf(it.id, b)}`;
    }
  }
}
