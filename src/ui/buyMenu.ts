import { BUY_ITEMS, checkBuy, costOf, type BuyGroup, type BuyId, type Buyer } from '../game/economy';

const $ = (id: string) => document.getElementById(id)!;

const GROUP_TITLE: Record<BuyGroup, string> = { pistol: 'Súng lục', smg: 'Tiểu liên', heavy: 'Hạng nặng', rifle: 'Súng trường', sniper: 'Bắn tỉa', gear: 'Trang bị', grenade: 'Lựu đạn' };
const DESC: Partial<Record<BuyId, string>> = {
  ongVoVe: '20 viên, bắn nhanh · chuột phải: bắn loạt 3 viên',
  sonCa: '12 viên, chính xác, có ống giảm thanh',
  hoMang: '7 viên · 1 phát vào đầu là hạ kể cả có mũ',
  chimSe: 'Bắn nhanh, chạy nhanh · thưởng hạ địch 600',
  buaTa: 'Súng săn 9 viên chì, mạnh ở gần · thưởng hạ địch 900',
  daiBang: '30 viên, giật mạnh · 1 phát vào đầu là hạ kể cả có mũ',
  kimUng: '30 viên, giật nhẹ, chính xác',
  dieuHau: 'Bắn tỉa: 1 phát vào thân là hạ · chuột phải: ống ngắm · thưởng hạ địch 100',
  chichChoe: '13 viên, xuyên giáp khá, rẻ',
  boCap: '30 viên, bắn nhanh, nhiều đạn',
  chuonChuon: '20 viên, xuyên giáp rất tốt',
  tacKe: 'Súng lục tự động 12 viên · thưởng hạ địch 100',
  ongBap: 'Tiểu liên rẻ, chạy bắn vẫn trúng · thưởng 600',
  canhCam: 'Tiểu liên bắn rất nhanh, chính xác khi di chuyển · thưởng 600',
  chuotChui: 'Băng 64 viên, sát thương thấp · thưởng 600',
  cuMeo: 'Tiểu liên giảm thanh, địch khó nghe thấy · thưởng 600',
  baoDom: 'Băng 50 viên, bắn rất nhanh, xuyên giáp tốt · thưởng 300',
  riuChien: '8 viên chì, cực mạnh ở cự ly rất gần · thưởng 900',
  tamSet: '5 viên đạn, chùm chụm hơn · thưởng 900',
  baoTo: 'Súng săn bán tự động, bắn liên tục · thưởng 900',
  teGiac: 'Súng máy rẻ, băng 150 viên, khó kiểm soát',
  voiRung: 'Súng máy băng 100 viên, sát thương cao, chạy chậm',
  soiXam: 'Súng trường rẻ, băng 35 viên',
  caoLua: 'Súng trường rẻ, 25 viên · chuột phải: bắn loạt 3 viên',
  chimCat: 'Súng trường có ống ngắm, xuyên giáp 100% · chuột phải: ngắm',
  haiAu: 'Súng trường có ống ngắm, giật nhẹ · chuột phải: ngắm',
  enBac: 'Bắn tỉa nhẹ, 1 phát vào đầu là hạ, nhảy vẫn chính xác',
  quaDen: 'Bắn tỉa bán tự động 20 viên, chạy rất chậm',
  kenKen: 'Bắn tỉa bán tự động 20 viên, chạy rất chậm',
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
  /** Chuột phải: nhờ đồng đội mua giúp. */
  onRequest: (id: BuyId) => void = () => {};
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
        b.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); this.onRequest(it.id); });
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
  clickVirtual(right = false) {
    if (!this.hovered) return;
    if (this.hovered.id === 'bm-rebuy') { if (!right) this.onRebuy(); }
    else if (this.hovered.dataset.id) (right ? this.onRequest : this.onBuy)(this.hovered.dataset.id as BuyId);
  }

  /** refund(id) > 0: món mua trong vòng này, click lần nữa để bán lại. */
  refresh(b: Buyer, timeLeft: number, owned: (id: BuyId) => boolean, refund: (id: BuyId) => number = () => 0) {
    $('bm-money').textContent = `$${b.money}`;
    $('bm-time').textContent = `Còn ${Math.max(0, Math.ceil(timeLeft))} giây để mua`;
    for (const it of BUY_ITEMS) {
      const btn = this.buttons.get(it.id)!;
      const sideOk = it.side === 'both' || it.side === b.side;
      btn.style.display = sideOk ? '' : 'none';
      if (!sideOk) continue;
      const back = refund(it.id);
      const chk = checkBuy(it.id, b);
      btn.classList.toggle('no', !chk.ok && !back);
      btn.classList.toggle('own', owned(it.id) || back > 0);
      btn.classList.toggle('sell', back > 0);
      (btn.lastElementChild as HTMLElement).textContent = back > 0 ? `Bán +$${back}` : `$${costOf(it.id, b)}`;
    }
  }
}
