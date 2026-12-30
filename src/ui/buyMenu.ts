import { BUY_ITEMS, checkBuy, costOf, type BuyCheck, type BuyGroup, type BuyId, type Buyer } from '../game/economy';
import { computeDamage, RANGE_UNIT, type HitGroup } from '../game/damage';
import { GRENADE_LIMIT, WEAPONS, type GrenadeId, type WeaponId } from '../game/weapons';
import { keybinds } from '../core/keybinds';
import { GunShop } from './gunShop';
import { GUN_TABS, iconClass, listsOf } from './gunTabs';
import { GEAR_SVG as ALL_SVG, colorIconUrl as weaponIconUrl } from '../game/weaponIcons';

/** Hình vẽ tay chỉ còn cho áo giáp/bộ gỡ; lựu đạn chụp từ mô hình 3D đã sơn (giống hệt lựu cầm tay). */
const GEAR_SVG: Record<string, string> = Object.fromEntries(Object.entries(ALL_SVG).filter(([k]) => !k.startsWith('luu')));

const $ = (id: string) => document.getElementById(id)!;

const DESC: Partial<Record<BuyId, string>> = {
  glock18: '20 viên, bắn nhanh · chuột phải: bắn loạt 3 viên',
  usp_s: '12 viên, chính xác · chuột phải: tháo hoặc lắp ống giảm thanh',
  deagle: '7 viên · 1 phát vào đầu là hạ kể cả có mũ',
  mp7: 'Bắn nhanh, chạy nhanh · thưởng hạ địch 600',
  nova: 'Súng săn 9 viên chì, mạnh ở gần · thưởng hạ địch 900',
  ak47: '30 viên, giật mạnh · 1 phát vào đầu là hạ kể cả có mũ',
  m4a4: '30 viên, giật nhẹ, chính xác',
  awp: 'Bắn tỉa: 1 phát vào thân là hạ · chuột phải: ống ngắm · thưởng hạ địch 100',
  p250: '13 viên, xuyên giáp khá, rẻ',
  dual_berettas: 'Hai khẩu, 30 viên, bắn nhanh, nhiều đạn',
  p2000: '13 viên, chính xác',
  tec9: '18 viên, xuyên giáp tốt, chạy bắn vẫn trúng',
  r8: 'Bấm chuột trái: bắn từng phát, chính xác · giữ chuột phải: quạt cò nhanh, tản hơn',
  ump45: 'Tiểu liên 25 viên, sát thương cao · thưởng 600',
  m4a1s: 'Súng trường 20 viên · chuột phải: tháo hoặc lắp ống giảm thanh',
  five_seven: '20 viên, xuyên giáp rất tốt',
  cz75: 'Súng lục tự động 12 viên · thưởng hạ địch 100',
  mac10: 'Tiểu liên rẻ, chạy bắn vẫn trúng · thưởng 600',
  mp9: 'Tiểu liên bắn rất nhanh, chính xác khi di chuyển · thưởng 600',
  bizon: 'Băng 64 viên, sát thương thấp · thưởng 600',
  mp5sd: 'Tiểu liên giảm thanh · băng 30 viên · thưởng hạ địch 600',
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
  scar_l: 'Nhẹ, chuẩn, bắn nhanh nên mau cạn băng · chuột phải: kính điểm đỏ',
  scar_h: 'Đạn 7,62 mạnh từng viên, băng 20, giật mạnh',
  xm8: 'Ống ngắm liền thân · chuột phải: ngắm',
  ktr08: 'Băng 35 viên, thay đạn nhanh nhất nhóm súng trường',
  ar70: 'Giật vừa · chuột phải: bắn loạt 3 viên',
  kriss: 'Bắn rất nhanh mà giật nhẹ, xa là đuối',
  kriss_mk5: 'Băng 45 viên, kính điểm đỏ, vệt đạn hổ phách, nặng hơn bản thường',
  kriss_dual: 'Hai khẩu hai tay, 70 viên, xả nhanh nhất, tản rộng',
  thompson: 'Băng trống 50 viên, mạnh ở gần, xa là đuối',
  kar98k: 'Bắn tỉa nhẹ, 5 viên, rút nhanh · 1 phát vào ngực không giáp gần như chắc hạ',
  vsk94: 'Bắn tỉa liên thanh có giảm thanh, 20 viên, sát thương từng viên thấp',
  m200: 'Bắn tỉa có giảm thanh, xa mấy cũng không yếu đi, 7 viên',
  barrett: 'Đạn xuyên cả tường đặc, trúng tay chân cũng hạ · nặng nhất, lên đạn và nạp chậm',
  rpk: 'Súng máy nhẹ, băng 75 viên, nạp nhanh',
  m240b: 'Súng máy đạn nặng, 100 viên, giật mạnh',
  m240_tesla: 'Súng máy điện, 100 viên · Đại Dịch và Vượt ải: điện nảy sang tối đa 3 quái đứng gần',
  gatling: 'Sáu nòng, 200 viên: giữ cò gần 1 giây cho nòng quay đủ mới ra đạn, chạy chậm nhất',
  vest: 'Giảm sát thương vào thân',
  vestHelmet: 'Giáp thân + mũ chặn phát vào đầu của súng lục thường',
  kit: 'Gỡ lõi trong 5 giây thay vì 10',
  luuNo: 'Sát thương vùng · chuột trái ném xa, phải ném gần',
  luuKhoi: 'Che tầm nhìn khoảng 18 giây',
  luuChop: 'Làm lóa mắt người nhìn vào (tối đa 2)',
  luuChay: 'Vùng lửa chặn lối đi khoảng 7 giây',
  luuMoi: 'Giả tiếng súng mạnh nhất bạn mang ~15 giây, hiện chấm giả trên radar địch · trông như lựu chớp',
};

/** Phím số 1…5 chọn cột, lần bấm tiếp theo chọn món trong cột. */
const COLS: { title: string; groups: BuyGroup[] }[] = [
  { title: 'Trang bị', groups: ['gear'] },
  { title: 'Súng lục', groups: ['pistol'] },
  { title: 'Súng tầm trung', groups: ['heavy', 'smg'] },
  { title: 'Súng trường', groups: ['rifle', 'sniper'] },
  { title: 'Lựu đạn', groups: ['grenade'] },
];
/** Tử chiến: mọi súng và lựu đạn, không chia theo phe (người dùng 2026-12-29). */
export const SOLO_SHOP = listsOf([...GUN_TABS, { name: 'Lựu đạn', has: (d) => d.kind === 'grenade' }]);

/** Một người trong đội trên bảng bên trái menu mua. */
export interface TeamCard {
  id: number;
  name: string;
  me: boolean;
  alive: boolean;
  money: number;
  armor: number;
  helmet: boolean;
  primary: WeaponId | null;
  secondary: WeaponId | null;
  portrait: string | null;
  /** Lựu đạn đang mang (mỗi quả một phần tử). */
  nades: WeaponId[];
  /** Súng người này đang nhờ mua giúp. */
  req: { id: WeaponId; cost: number } | null;
}

/**
 * Menu mua đồ: các cột đánh số, mỗi món là một thẻ có hình súng; bên phải là hình người
 * ghi sát thương của món đang rê chuột hoặc vừa mua (không có thì súng đang cầm). Bấm bằng chuột (PanelCursor) hoặc bằng phím.
 */
export class BuyMenu {
  open = false;
  /** Súng đang cầm: hiện ở bảng bên phải khi chưa chọn món nào. */
  held: WeaponId | null = null;
  private root = $('buymenu');
  private noteEl = $('bm-note');
  private noteTimer = 0;
  private buttons = new Map<BuyId, HTMLButtonElement>();
  private colEls: HTMLElement[] = [];
  /** Món đang hiện trong từng cột (theo phe), đúng thứ tự số. */
  private visible: BuyId[][] = COLS.map(() => []);
  private side: string | null = null;
  /** Cột đang chọn bằng phím số (null = chưa chọn). */
  private picked: number | null = null;
  /** Đang chọn món để nhờ đồng đội mua (phím F). */
  private asking = false;
  private iconsDone = false;
  private teamEl = $('bm-team');
  private forEl = $('bm-for');
  private cardKeys = new Map<number, string>();
  private cardNames = new Map<number, string>();
  /** Đang mua cho đồng đội này (id nhân vật), null = mua cho mình. */
  target: number | null = null;
  /** Tử chiến: không có đồng đội, súng miễn phí nên thay cả menu bằng bảng súng chung của các chế độ giải trí. */
  solo = false;
  private shop = new GunShop();
  setSolo(on: boolean) {
    this.solo = on;
    this.root.classList.toggle('bm-solo', on);
    if (on) this.setTarget(null);
  }
  /** Bảng còn mở không: cho nơi đọc phím chung của các bảng súng (Game.panelKeys). */
  get panel() { return this.open; }
  onBuy: (id: BuyId) => void = () => {};
  /** Mua súng cho đồng đội (mình trả tiền). */
  onBuyFor: (target: number, id: BuyId) => void = () => {};
  /** Nhờ đồng đội mua giúp. */
  onRequest: (id: BuyId) => void = () => {};
  onRebuy: () => void = () => {};
  /** Mua nhanh: full = súng tốt nhất + giáp + lựu, light = giáp + lựu. */
  onQuick: (kind: 'full' | 'light') => void = () => {};

  constructor() {
    const cols = $('bm-cols');
    COLS.forEach((def, ci) => {
      const col = document.createElement('div');
      col.className = `bm-col c${ci}`;
      col.innerHTML = `<h3><span class="bm-k">${ci + 1}</span>${def.title}</h3>`;
      const list = document.createElement('div');
      list.className = 'bm-list';
      col.appendChild(list);
      for (const it of BUY_ITEMS.filter((i) => def.groups.includes(i.group))) {
        const b = document.createElement('button');
        b.className = 'bm-item';
        b.dataset.id = it.id;
        b.innerHTML = `<span class="bm-n"></span><span class="bm-nm">${it.name}</span><span class="bm-ic">${GEAR_SVG[it.id] ?? ''}</span><span class="pr"></span>`;
        list.appendChild(b);
        this.buttons.set(it.id, b);
      }
      cols.appendChild(col);
      this.colEls.push(col);
    });
    this.root.append(this.shop.root);
    this.shop.onTake = (id) => { if (!this.carried.includes(id)) this.onBuy(id); };
    const item = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('.bm-item')?.dataset.id as BuyId | undefined;
    cols.addEventListener('click', (e) => { const id = item(e); if (id) this.buyItem(id); });
    // Chuột phải: nhờ đồng đội mua (lựu, giáp vừa mua thì trả lại)
    this.root.addEventListener('contextmenu', (e) => { e.preventDefault(); const id = item(e); if (id && this.target === null && !this.solo) this.onRequest(id); });
    this.root.addEventListener('mouseover', (e) => { const id = item(e); if (id) this.info(id); else if (!(e.target as HTMLElement).closest('#bm-cols')) this.info(null); });
    this.teamEl.addEventListener('click', (e) => { if (!this.solo) this.teamClick(e.target as HTMLElement); });
    $('bm-rebuy').addEventListener('click', () => this.onRebuy());
    document.querySelectorAll<HTMLElement>('.bm-quick').forEach((q) => q.addEventListener('click', () => this.onQuick(q.dataset.quick as 'full' | 'light')));
  }

  /** Mua cho mình, cho đồng đội đang chọn, hoặc nhờ đồng đội mua. */
  private buyItem(id: BuyId) {
    if (this.asking) { this.setAsking(false); this.onRequest(id); }
    else if (this.target !== null) this.onBuyFor(this.target, id);
    else this.onBuy(id);
  }

  /** Bấm trong bảng đội: nút Mua thì mua ngay súng người đó nhờ, bấm thẻ thì chọn / bỏ chọn mua cho người đó. */
  private teamClick(el: HTMLElement) {
    const gift = el.closest<HTMLElement>('.bm-gift'), card = el.closest<HTMLElement>('.bm-card:not(.dead)');
    if (gift) { this.onBuyFor(Number(gift.dataset.tid), gift.dataset.gid as BuyId); return; }
    if (!card) return;
    const tid = Number(card.dataset.tid);
    this.setAsking(false);
    this.setTarget(card.classList.contains('me') || this.target === tid ? null : tid);
  }
  /** Phím E: lần lượt chọn từng đồng đội còn sống để mua cho họ, hết lượt thì về mình. */
  nextMate() {
    const ids = [...this.teamEl.querySelectorAll<HTMLElement>('.bm-card:not(.me):not(.dead)')].map((c) => Number(c.dataset.tid));
    this.setAsking(false);
    this.setTarget(ids[this.target === null ? 0 : ids.indexOf(this.target) + 1] ?? null);
  }
  /** Phím G: mua ngay khẩu mà đồng đội đang chọn (hoặc người đầu tiên) nhờ. */
  gift() {
    if (this.solo) return;
    const all = [...this.teamEl.querySelectorAll<HTMLElement>('.bm-gift')], el = all.find((g) => Number(g.dataset.tid) === this.target) ?? all[0];
    if (el) this.onBuyFor(Number(el.dataset.tid), el.dataset.gid as BuyId); else this.note('Chưa có đồng đội nào nhờ mua');
  }
  /** Phím F: món chọn kế tiếp là nhờ đồng đội mua (lựu, giáp vừa mua thì trả lại). */
  ask() { if (!this.solo) { this.setTarget(null); this.setAsking(!this.asking); } }
  private setAsking(on: boolean) {
    this.asking = on;
    if (on) this.forEl.innerHTML = `Chọn món để <b>nhờ đồng đội mua</b>, lựu và giáp vừa mua thì trả lại · <kbd>${keybinds.label('inspect')}</kbd> để thôi`;
    else if (this.target === null) this.forEl.innerHTML = '';
  }

  /** Chọn đồng đội để mua cho (null: mua cho mình). */
  setTarget(tid: number | null) {
    this.target = tid;
    this.root.classList.toggle('for-mate', tid !== null);
    this.teamEl.querySelectorAll<HTMLElement>('.bm-card').forEach((c) => c.classList.toggle('target', Number(c.dataset.tid) === tid));
    this.forEl.innerHTML = tid === null ? ''
      : `Đang mua súng cho <b>${this.cardNames.get(tid) ?? ''}</b> · bạn trả tiền · <kbd>${keybinds.label('use')}</kbd> người kế · <kbd>Backspace</kbd> để thôi`;
  }

  /** Bảng đội bên trái: mình ở trên, đồng đội ở dưới. Chỉ vẽ lại thẻ nào đổi. */
  team(cards: TeamCard[], myMoney: number) {
    if (this.solo) return;
    const ids = cards.map((c) => c.id).join(',');
    if (this.teamEl.dataset.ids !== ids) {
      this.teamEl.dataset.ids = ids;
      this.teamEl.innerHTML = cards.map((c) => `<div class="bm-card${c.me ? ' me' : ''}" data-tid="${c.id}"></div>`).join('');
      this.cardKeys.clear();
    }
    const icon = (id: WeaponId | null) => {
      if (id && GEAR_SVG[id]) return `<span class="bm-svg" title="${WEAPONS[id].name}">${GEAR_SVG[id]}</span>`;
      const u = id ? weaponIconUrl(id) : null;
      return u ? `<img src="${u}" alt="" title="${WEAPONS[id!].name}">` : id ? `<i>${WEAPONS[id].name}</i>` : '';
    };
    for (const c of cards) {
      this.cardNames.set(c.id, c.name);
      const gift = !c.me && c.req && c.alive;
      const key = [c.name, c.alive, c.money, c.armor > 0, c.helmet, c.primary, c.secondary, c.nades.join(), c.portrait, c.req?.id, gift && myMoney >= c.req!.cost].join('|');
      if (this.cardKeys.get(c.id) === key) continue;
      this.cardKeys.set(c.id, key);
      const el = this.teamEl.querySelector<HTMLElement>(`.bm-card[data-tid="${c.id}"]`)!;
      el.classList.toggle('dead', !c.alive);
      el.classList.toggle('asking', !!c.req);
      const armor = c.armor > 0 ? GEAR_SVG[c.helmet ? 'vestHelmet' : 'vest'] : '<span class="bm-noarmor">—</span>';
      // Kiểu Valorant: lời nhờ mua nằm gọn trong thẻ (thay dòng lựu đạn), thẻ không cao thêm → bảng đội không tràn
      const line = c.req
        ? `<div class="bm-req" title="${c.me ? 'Bạn đang nhờ mua' : 'Nhờ mua giúp'}: ${WEAPONS[c.req.id].name} $${c.req.cost}">
            <span class="bm-req-t">${c.me ? 'Đang nhờ' : 'Nhờ'}</span>
            <span class="bm-req-g">${icon(c.req.id)}</span>
            <b class="bm-req-p">$${c.req.cost}</b>
            ${gift ? `<button class="bm-gift${myMoney >= c.req.cost ? '' : ' no'}" data-tid="${c.id}" data-gid="${c.req.id}">Mua <kbd>${keybinds.label('drop')}</kbd></button>` : ''}
          </div>`
        : `<div class="bm-nades">${c.nades.map((n) => `<span title="${WEAPONS[n].name}">${GEAR_SVG[n] ?? icon(n)}</span>`).join('')}</div>`;
      el.innerHTML = `
        <div class="bm-face">${c.portrait ? `<img src="${c.portrait}" alt="">` : ''}</div>
        <div class="bm-who">
          <div class="bm-cn">${c.name}${c.alive ? '' : ' <small>(đã chết)</small>'}</div>
          <div class="bm-kit"><span class="bm-arm">${armor}</span><span class="bm-sec">${icon(c.secondary)}</span><span class="bm-pri">${icon(c.primary)}</span></div>
          ${line}
        </div>
        <div class="bm-cm">$${c.money}</div>`;
    }
    if (this.target !== null && !cards.some((c) => c.id === this.target && c.alive && !c.me)) this.setTarget(null);
    else if (this.target !== null) this.teamEl.querySelector(`.bm-card[data-tid="${this.target}"]`)?.classList.add('target');
  }

  /** Vẽ hình súng từ mô hình 3D (một lần; súng chưa tải xong thì lần mở sau vẽ tiếp). */
  private drawIcons() {
    if (this.iconsDone) return;
    let all = true;
    for (const [id, b] of this.buttons) {
      if (GEAR_SVG[id] || b.dataset.icon) continue;
      const url = WEAPONS[id as WeaponId] ? weaponIconUrl(id as WeaponId) : null;
      if (url) { (b.querySelector('.bm-ic') as HTMLElement).innerHTML = `<img class="${iconClass(id)}" src="${url}" alt="">`; b.dataset.icon = '1'; }
      else all = false;
    }
    this.iconsDone = all;
  }

  private shownInfo: string | undefined;

  /** Bảng bên phải: món vừa chọn, hoặc súng đang cầm. */
  private info(id: BuyId | null) {
    const show = id ?? this.held;
    const key = id ? `i:${id}` : `h:${this.held}`;
    if (key === this.shownInfo) return;
    this.shownInfo = key;
    const el = $('bm-info');
    const it = show ? BUY_ITEMS.find((i) => i.id === show) : null;
    const def = show ? WEAPONS[show as WeaponId] : undefined;
    const name = it?.name ?? def?.name;
    if (!show || !name) { el.innerHTML = '<div class="bm-empty">Chọn một món để xem sát thương</div>'; return; }
    const icon = GEAR_SVG[show] ?? (def ? (() => { const u = weaponIconUrl(show as WeaponId); return u ? `<img class="${iconClass(show)}" src="${u}" alt="">` : ''; })() : '');
    el.innerHTML = `${id ? '' : '<div class="bm-tag">Súng đang cầm</div>'}<div class="bm-name">${name}</div><div class="bm-big">${icon}</div><div class="bm-desc">${DESC[show] ?? ''}</div>`;
    el.appendChild(damagePanel(show));
  }

  /** Chú thích ngắn hiện ngay trong menu (vd. nhờ đồng đội mua không được), tự ẩn sau vài giây. */
  note(html: string, ok = false, dur = 2.6) {
    this.noteEl.innerHTML = html;
    this.noteEl.classList.toggle('ok', ok);
    this.noteEl.classList.add('show');
    clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => this.noteEl.classList.toggle('show', false), dur * 1000);
  }

  show(v: boolean) {
    if (!v) { clearTimeout(this.noteTimer); this.noteEl.classList.toggle('show', false); }
    this.open = v;
    this.root.classList.toggle('hidden', !v);
    this.setAsking(false);
    this.pick(null);
    this.setTarget(null);
    if (this.solo) { if (v) this.shop.open(); else this.shop.close(); }
    else if (v) { this.drawIcons(); this.shownInfo = undefined; this.info(null); }
  }

  private pick(ci: number | null) {
    this.picked = ci;
    this.colEls.forEach((c, i) => c.classList.toggle('picked', i === ci));
    this.root.classList.toggle('picking', ci !== null);
  }

  /** Phím số: lần đầu chọn cột, lần hai mua món có số đó trong cột. */
  pressNumber(n: number) {
    if (this.picked === null) {
      if (this.visible[n - 1]?.length) this.pick(n - 1);
      return;
    }
    const id = this.visible[this.picked][n - 1];
    if (!id) return;
    this.info(id);
    this.buyItem(id);
    this.pick(null);
  }

  /** Backspace: bỏ chọn cột, rồi bỏ chế độ mua cho đồng đội. Tử chiến: bỏ chữ đang tìm. */
  back() { if (this.solo) this.shop.back(); else if (this.picked !== null) this.pick(null); else { this.setAsking(false); this.setTarget(null); } }

  /** Súng Tử chiến đang mang: bấm lại thì thôi, không bán. */
  private carried: (WeaponId | null)[] = [];
  private drawSolo(b: Buyer) {
    this.carried = [b.primaryId, b.secondaryId];
    const count = (id: WeaponId) => b.grenades.filter((g) => g === id).length;
    this.shop.draw({
      lists: SOLO_SHOP, own: (id) => this.carried.includes(id) || count(id) > 0,
      badge: (id) => (WEAPONS[id].kind === 'grenade' ? `Mang ${count(id)}/${GRENADE_LIMIT[id as GrenadeId]}` : 'Đang mang'),
    });
  }

  /** refund(id) > 0: món mua trong vòng này, chọn lần nữa để bán lại. */
  refresh(b: Buyer, timeLeft: number | null, owned: (id: BuyId) => boolean, refund: (id: BuyId) => number = () => 0, check: (id: BuyId) => BuyCheck = (id) => checkBuy(id, b)) {
    if (this.solo) { this.drawSolo(b); return; }
    $('bm-money').textContent = `$${b.money}`;
    $('bm-time').textContent = timeLeft === null ? 'Mua đồ bất cứ lúc nào' : `Còn ${Math.max(0, Math.ceil(timeLeft))} giây để mua`;
    const visible = (i: (typeof BUY_ITEMS)[number]) => i.side === 'both' || i.side === b.side;
    if (this.side !== b.side) {
      // Đổi phe: đánh số lại các món đang hiện
      this.side = b.side;
      this.visible = COLS.map((def) => BUY_ITEMS.filter((i) => def.groups.includes(i.group) && visible(i)).map((i) => i.id));
      this.visible.forEach((ids) => ids.forEach((id, i) => { (this.buttons.get(id)!.firstElementChild as HTMLElement).textContent = String(i + 1); }));
    }
    if (!this.iconsDone) this.drawIcons();
    if (this.shownInfo?.startsWith('h:') && this.shownInfo !== `h:${this.held}`) this.info(null);
    for (const it of BUY_ITEMS) {
      const btn = this.buttons.get(it.id)!;
      const sideOk = visible(it);
      btn.style.display = sideOk ? '' : 'none';
      if (!sideOk) continue;
      const back = refund(it.id);
      const chk = check(it.id);
      btn.classList.toggle('no', !chk.ok && !back);
      const own = owned(it.id);
      btn.classList.toggle('own', own || back > 0);
      btn.classList.toggle('sell', back > 0);
      (btn.lastElementChild as HTMLElement).textContent = back > 0 ? `Bán +$${back}` : own && this.target === null ? 'Đã có' : own ? 'Đã có súng này' : `$${costOf(it.id, b)}`;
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
    <svg viewBox="0 0 230 240" width="100%" style="max-height:265px">${body}${labels}</svg>
    <div class="bm-dmg-note">Số to: cự ly gần · số nhỏ: ${FAR} m<br>Số <span class="kill">đỏ</span>: hạ 1 phát (100 máu)${pel > 1 ? `<br>×${pel}: số viên chì mỗi phát` : ''}</div>
    <div class="bm-stats">
      <div><span>Giá</span><b>$${def.price}</b></div>
      <div><span>Băng đạn</span><b>${def.mag} / ${def.reserve}</b></div>
      <div><span>Tốc độ bắn</span><b>${def.spinUp && def.spinUp.rpmStart < def.rpm ? `${def.spinUp.rpmStart}→${def.rpm}` : def.rpm}/phút</b></div>
      <div><span>Xuyên giáp</span><b>${Math.round(def.armorPen * 100)}%</b></div>
      <div><span>Giảm cự ly</span><b>~${lossPer10}%/10 m</b></div>
      <div><span>Tốc độ chạy</span><b>${def.speed.toFixed(1)} m/s</b></div>
    </div>`;
  frag.appendChild(wrap);
  return frag;
}
