import { BUY_ITEMS, checkBuy, costOf, type BuyCheck, type BuyGroup, type BuyId, type Buyer } from '../game/economy';
import { computeDamage, RANGE_UNIT, type HitGroup } from '../game/damage';
import { WEAPONS, type WeaponId } from '../game/weapons';

const $ = (id: string) => document.getElementById(id)!;

const GROUP_TITLE: Record<BuyGroup, string> = { pistol: 'Súng lục', smg: 'Tiểu liên', heavy: 'Hạng nặng', rifle: 'Súng trường', sniper: 'Bắn tỉa', gear: 'Trang bị', grenade: 'Lựu đạn' };
const DESC: Partial<Record<BuyId, string>> = {
  glock18: '20 viên, bắn nhanh · chuột phải: bắn loạt 3 viên',
  usp_s: '12 viên, chính xác, có ống giảm thanh',
  deagle: '7 viên · 1 phát vào đầu là hạ kể cả có mũ',
  mp7: 'Bắn nhanh, chạy nhanh · thưởng hạ địch 600',
  nova: 'Súng săn 9 viên chì, mạnh ở gần · thưởng hạ địch 900',
  ak47: '30 viên, giật mạnh · 1 phát vào đầu là hạ kể cả có mũ',
  m4a4: '30 viên, giật nhẹ, chính xác',
  awp: 'Bắn tỉa: 1 phát vào thân là hạ · chuột phải: ống ngắm · thưởng hạ địch 100',
  p250: '13 viên, xuyên giáp khá, rẻ',
  dual_berettas: 'Hai khẩu, 30 viên, bắn nhanh, nhiều đạn',
  p2000: '13 viên, chính xác, tiếng nổ to hơn Cú Mèo',
  tec9: '18 viên, xuyên giáp tốt, chạy bắn vẫn trúng',
  r8: 'Súng ổ quay 8 viên, cực mạnh nhưng bắn chậm',
  ump45: 'Tiểu liên 25 viên, sát thương cao · thưởng 600',
  m4a1s: 'Súng trường giảm thanh 20 viên, rất chính xác, địch khó nghe',
  five_seven: '20 viên, xuyên giáp rất tốt',
  cz75: 'Súng lục tự động 12 viên · thưởng hạ địch 100',
  mac10: 'Tiểu liên rẻ, chạy bắn vẫn trúng · thưởng 600',
  mp9: 'Tiểu liên bắn rất nhanh, chính xác khi di chuyển · thưởng 600',
  bizon: 'Băng 64 viên, sát thương thấp · thưởng 600',
  mp5sd: 'Tiểu liên giảm thanh, địch khó nghe thấy · thưởng 600',
  p90: 'Băng 50 viên, bắn rất nhanh, xuyên giáp tốt · thưởng 300',
  sawedoff: '8 viên chì, cực mạnh ở cự ly rất gần · thưởng 900',
  mag7: 'Súng săn 5 viên, nạp cả băng, chùm chụm · thưởng hạ địch 900',
  xm1014: 'Súng săn bán tự động, bắn liên tục · thưởng 900',
  negev: 'Súng máy băng 150 viên, quay nòng: giữ cò bắn nhanh dần · chuột phải: ngắm thước, bắn nhanh tối đa ngay',
  m249: 'Súng máy băng 100 viên, sát thương cao, chạy chậm',
  galil: 'Súng trường rẻ, băng 35 viên',
  famas: 'Súng trường rẻ, 25 viên · chuột phải: bắn loạt 3 viên',
  sg553: 'Súng trường có ống ngắm, xuyên giáp 100% · chuột phải: ngắm',
  aug: 'Súng trường có ống ngắm, giật nhẹ · chuột phải: ngắm',
  ssg08: 'Bắn tỉa nhẹ, 1 phát vào đầu là hạ, nhảy vẫn chính xác',
  g3sg1: 'Bắn tỉa bán tự động 20 viên, chạy rất chậm',
  scar20: 'Bắn tỉa bán tự động 20 viên, chạy rất chậm',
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
  /** Mua nhanh: full = súng tốt nhất + giáp + lựu, light = giáp + lựu. */
  onQuick: (kind: 'full' | 'light') => void = () => {};

  constructor() {
    const EXTRA: BuyGroup[] = ['gear', 'grenade'];
    for (const group of Object.keys(GROUP_TITLE) as BuyGroup[]) {
      const cols = $(EXTRA.includes(group) ? 'bm-extra' : 'bm-guns');
      const col = document.createElement('div');
      col.className = 'bm-col';
      col.innerHTML = `<h3>${GROUP_TITLE[group]}</h3>`;
      const list = document.createElement('div');
      list.className = 'bm-list';
      col.appendChild(list);
      for (const it of BUY_ITEMS.filter((i) => i.group === group)) {
        const b = document.createElement('button');
        b.className = 'bm-item';
        b.dataset.id = it.id;
        b.innerHTML = `${it.name}<span class="pr"></span>`;
        b.addEventListener('click', (e) => { e.stopPropagation(); this.onBuy(it.id); });
        b.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); this.onRequest(it.id); });
        b.addEventListener('mouseenter', () => this.info(it.id));
        list.appendChild(b);
        this.buttons.set(it.id, b);
      }
      cols.appendChild(col);
    }
    $('bm-rebuy').addEventListener('click', (e) => { e.stopPropagation(); this.onRebuy(); });
    document.querySelectorAll<HTMLElement>('.bm-quick').forEach((b) =>
      b.addEventListener('click', (e) => { e.stopPropagation(); this.onQuick(b.dataset.quick as 'full' | 'light'); }));
  }

  private shownInfo: BuyId | null | undefined;

  /** Bảng thông tin bên phải; giữ nguyên món cuối khi chuột ra khỏi nút để không nhấp nháy. */
  private info(id: BuyId | null) {
    if (id === this.shownInfo || (id === null && this.shownInfo)) return;
    this.shownInfo = id;
    const el = $('bm-info');
    const it = id ? BUY_ITEMS.find((i) => i.id === id) : null;
    if (!it) { el.innerHTML = '<div class="bm-empty">Rê chuột vào một món để xem thông tin</div>'; return; }
    el.innerHTML = `<div class="bm-name">${it.name}</div><div class="bm-desc">${DESC[it.id] ?? ''}</div>`;
    el.appendChild(damagePanel(it.id));
  }

  show(v: boolean) {
    this.open = v;
    this.root.classList.toggle('hidden', !v);
    this.cursor.classList.toggle('hidden', !v);
    if (v) { this.shownInfo = undefined; this.info(null); this.cx = window.innerWidth / 2; this.cy = window.innerHeight / 2 + 60; this.moveCursor(0, 0); }
  }

  /** Con trỏ ảo (khi chuột bị khóa). */
  moveCursor(dx: number, dy: number, visible = true) {
    this.cx = Math.max(0, Math.min(window.innerWidth - 2, this.cx + dx));
    this.cy = Math.max(0, Math.min(window.innerHeight - 2, this.cy + dy));
    this.cursor.style.display = visible ? '' : 'none';
    this.cursor.style.transform = `translate(${this.cx}px, ${this.cy}px)`;
    const el = (document.elementFromPoint(this.cx, this.cy) as HTMLElement | null)?.closest('.bm-item, #bm-rebuy, .bm-quick') as HTMLElement | null;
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
    else if (this.hovered.dataset.quick) { if (!right) this.onQuick(this.hovered.dataset.quick as 'full' | 'light'); }
    else if (this.hovered.dataset.id) (right ? this.onRequest : this.onBuy)(this.hovered.dataset.id as BuyId);
  }

  /** refund(id) > 0: món mua trong vòng này, click lần nữa để bán lại. */
  refresh(b: Buyer, timeLeft: number, owned: (id: BuyId) => boolean, refund: (id: BuyId) => number = () => 0, check: (id: BuyId) => BuyCheck = (id) => checkBuy(id, b)) {
    $('bm-money').textContent = `$${b.money}`;
    $('bm-time').textContent = `Còn ${Math.max(0, Math.ceil(timeLeft))} giây để mua`;
    for (const it of BUY_ITEMS) {
      const btn = this.buttons.get(it.id)!;
      const sideOk = it.side === 'both' || it.side === b.side;
      btn.style.display = sideOk ? '' : 'none';
      if (!sideOk) continue;
      const back = refund(it.id);
      const chk = check(it.id);
      btn.classList.toggle('no', !chk.ok && !back);
      btn.classList.toggle('own', owned(it.id) || back > 0);
      btn.classList.toggle('sell', back > 0);
      (btn.lastElementChild as HTMLElement).textContent = back > 0 ? `Bán +$${back}` : `$${costOf(it.id, b)}`;
    }
  }
}

const ZONES: { g: HitGroup; label: string; y: number }[] = [
  { g: 'head', label: 'Đầu', y: 26 },
  { g: 'chest', label: 'Ngực', y: 74 },
  { g: 'stomach', label: 'Bụng', y: 118 },
  { g: 'legs', label: 'Chân', y: 190 },
];
const FAR = 20;

/** Màu vùng theo sát thương (không giáp, gần): xám → cam → đỏ khi hạ 1 phát. */
function zoneColor(total: number) {
  if (total >= 100) return '#e0463a';
  const t = Math.min(1, total / 100);
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${mix(70, 240)},${mix(72, 150)},${mix(80, 60)})`;
}

/** Hình người nhỏ, mỗi vùng ghi sát thương gần / 20 m, không giáp / có giáp + mũ. */
function damagePanel(id: BuyId): DocumentFragment {
  const frag = document.createDocumentFragment();
  const def = WEAPONS[id as WeaponId];
  if (!def || def.damage <= 0 || def.kind === 'grenade' || def.kind === 'bomb') return frag;
  const pel = def.pellets ?? 1;
  const hit = (g: HitGroup, dist: number, armor: boolean) =>
    computeDamage({ base: def.damage, armorPen: def.armorPen, rangeMod: def.rangeMod, distance: dist, group: g, armor: armor ? 100 : 0, helmet: armor }).health;
  const num = (n: number, x: number, y: number, size: number, bold: boolean) =>
    `<tspan x="${x}" y="${y}" font-size="${size}" font-weight="${bold ? 800 : 400}" fill="${n * pel >= 100 ? '#ff6b5b' : bold ? '#fff' : '#aaa'}">${n}${pel > 1 ? `×${pel}` : ''}</tspan>`;
  const col = (g: HitGroup) => zoneColor(hit(g, 0, false) * pel);

  const body = `
    <circle cx="55" cy="26" r="15" fill="${col('head')}"/>
    <rect x="50" y="41" width="10" height="8" fill="#4a4b52"/>
    <path d="M32 50 H78 L80 98 H30 Z" fill="${col('chest')}"/>
    <path d="M30 50 L18 54 L12 112 L20 113 L28 70 Z M80 50 L92 54 L98 112 L90 113 L82 70 Z" fill="${col('chest')}" opacity="0.8"/>
    <path d="M30 100 H80 L78 138 H32 Z" fill="${col('stomach')}"/>
    <path d="M33 140 H53 L51 236 H37 Z M57 140 H77 L73 236 H59 Z" fill="${col('legs')}"/>`;
  const labels = ZONES.map(({ g, label, y }) => {
    const ly = y + 4;
    return `<line x1="${g === 'head' ? 72 : 84}" y1="${y}" x2="112" y2="${y}" stroke="#555" stroke-dasharray="2 2"/>
      <text>
        <tspan x="116" y="${ly - 10}" font-size="10" fill="#999">${label}</tspan>
        ${num(hit(g, 0, false), 116, ly + 6, 15, true)}${num(hit(g, 0, true), 172, ly + 6, 15, true)}
        ${num(hit(g, FAR, false), 116, ly + 19, 10, false)}${num(hit(g, FAR, true), 172, ly + 19, 10, false)}
      </text>`;
  }).join('');
  const lossPer10 = Math.round((1 - Math.pow(def.rangeMod, 10 / RANGE_UNIT)) * 100);
  const wrap = document.createElement('div');
  wrap.className = 'bm-dmg';
  wrap.innerHTML = `
    <div class="bm-dmg-head"><span>Không giáp</span><span>Có giáp + mũ</span></div>
    <svg viewBox="0 0 230 240" width="100%">${body}${labels}</svg>
    <div class="bm-dmg-note">Số to: cự ly gần · số nhỏ: ${FAR} m<br>Số <span class="kill">đỏ</span>: hạ 1 phát (100 máu)${pel > 1 ? `<br>×${pel}: số viên chì mỗi phát` : ''}</div>
    <div class="bm-stats">
      <div><span>Giá</span><b>$${def.price}</b></div>
      <div><span>Băng đạn</span><b>${def.mag} / ${def.reserve}</b></div>
      <div><span>Tốc độ bắn</span><b>${def.spinUp ? `${def.spinUp.rpmStart}→${def.rpm}` : def.rpm}/phút</b></div>
      <div><span>Xuyên giáp</span><b>${Math.round(def.armorPen * 100)}%</b></div>
      <div><span>Giảm cự ly</span><b>~${lossPer10}%/10 m</b></div>
      <div><span>Tốc độ chạy</span><b>${def.speed.toFixed(1)} m/s</b></div>
    </div>`;
  frag.appendChild(wrap);
  return frag;
}
