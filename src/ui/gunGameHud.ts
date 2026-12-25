/**
 * HUD chế độ Vua súng (VuaSung.md mục 10): thanh đua 8 nấc bên trái, ô cấp + 5 ô mạng ở giữa dưới,
 * bảng chọn súng 3 giây. Chỉ vẽ, không đổi trạng thái trận.
 */
import type { Character } from '../game/character';
import { GUN_GAME, gunGameStandings, LEVELS } from '../game/gunGame';
import { WEAPONS, type WeaponId } from '../game/weapons';
import { colorIconUrl, GEAR_SVG, weaponIconUrl } from '../game/weaponIcons';

/** Khẩu đại diện cho từng nhóm trên dải tiến độ (icon trắng). */
const LEVEL_ICON: WeaponId[] = ['ak47', 'm249', 'awp', 'mp7', 'nova', 'deagle', 'luuNo', 'dao'];

export interface PickerView { level: number; left: number; levelUp: boolean; pick?: WeaponId; /** Còn sống, chọn là đổi ngay (5 giây đầu trận). */ now?: boolean }

export class GunGameHud {
  private root: HTMLElement;
  private race: HTMLElement;
  private level: HTMLElement;
  private picker: HTMLElement;
  private lastAt = 0;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'gg-hud';
    this.root.innerHTML = '<div class="gg-race"></div><div class="gg-event hidden"></div><div class="gg-marks"></div><div class="gg-badges"></div><div class="gg-level"></div><div class="gg-picker hidden"></div>';
    parent.appendChild(this.root);
    this.race = this.root.querySelector('.gg-race')!;
    this.level = this.root.querySelector('.gg-level')!;
    this.picker = this.root.querySelector('.gg-picker')!;
  }

  /** pickerOnly: Đấu đội chỉ dùng bảng chọn súng, không có thanh đua và cấp. */
  show(v: boolean, pickerOnly = false) {
    this.root.classList.toggle('hidden', !v && !pickerOnly);
    this.race.classList.toggle('hidden', !v);
    this.level.classList.toggle('hidden', !v);
    if (!v) { this.setEvent(''); this.markers([]); }
    this.drawPicker(null);
  }

  /** Đấu đội: chỉ vẽ bảng chọn súng. */
  pickerOnly(p: PickerView | null) { this.drawPicker(p); }

  private eventText = '';
  /** Dòng sự kiện đang chạy dưới dải tiến độ ('' = ẩn). */
  setEvent(text: string) {
    if (text === this.eventText) return;
    this.eventText = text;
    const el = this.root.querySelector('.gg-event')!;
    el.classList.toggle('hidden', !text);
    el.textContent = text;
  }

  /** Dấu trên màn hình (Lộ diện / khắc tinh), toạ độ điểm ảnh. */
  markers(list: { x: number; y: number; kind: 'reveal' | 'nemesis'; label?: string; size?: number }[]) {
    const box = this.root.querySelector('.gg-marks') as HTMLElement;
    while (box.children.length < list.length) box.appendChild(document.createElement('div'));
    for (let i = 0; i < box.children.length; i++) {
      const el = box.children[i] as HTMLElement, m = list[i];
      if (!m) { el.style.display = 'none'; continue; }
      el.style.display = '';
      el.className = `gg-mark ${m.kind}`;
      el.style.transform = `translate(${m.x.toFixed(0)}px, ${m.y.toFixed(0)}px)`;
      el.dataset.label = m.label ?? '';
      el.style.fontSize = m.size ? `${m.size.toFixed(0)}px` : '';
    }
  }

  /** Huy hiệu bật lên vài giây (mạng đẹp, hạ khắc tinh). */
  badge(text: string) {
    const box = this.root.querySelector('.gg-badges')!;
    const el = document.createElement('div');
    el.className = 'gg-badge';
    el.textContent = text;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  /** Vẽ lại (tối đa ~8 lần/giây, riêng bảng chọn súng thì mỗi khung để số giây chạy mượt). */
  update(chars: Character[], view: Character, _timeLeft: number, picker: PickerView | null) {
    this.drawPicker(picker);
    const now = performance.now();
    if (now - this.lastAt < 120) return;
    this.lastAt = now;
    const ranked = gunGameStandings(chars.map((c) => ({ c, level: c.gg.level, kills: c.gg.kills })));
    this.drawTrack(ranked, view);
    const lv = LEVELS[view.gg.level];
    const next = LEVELS[view.gg.level + 1];
    const boxes = Array.from({ length: GUN_GAME.killsPerLevel }, (_, i) => `<i class="${i < view.gg.kills ? 'on' : ''}"></i>`).join('');
    this.level.innerHTML = `<div class="gg-cur">Cấp ${view.gg.level + 1}/${LEVELS.length} · ${lv.name}</div><div class="gg-boxes">${boxes}</div>`
      + `<div class="gg-next">${next ? `Tiếp theo: ${next.name}` : 'Cấp cuối — đủ mạng là thắng'}</div>`;
  }

  /**
   * Dải tiến độ trên cùng: 8 icon nhóm súng, đường có 8 chấm (chấm đã qua sáng lên), vương miện ở cuối.
   * Thẻ tên của người dẫn đầu và của người đang xem chạy dọc theo đường theo tiến độ.
   */
  private drawTrack(ranked: { c: Character; level: number; kills: number }[], view: Character) {
    const n = LEVELS.length;
    const me = ranked.find((r) => r.c === view)!;
    const lead = ranked[0];
    const icons = LEVELS.map((l, i) => {
      const id = LEVEL_ICON[i];
      // Icon có màu đúng màu súng (như menu mua, bảng chọn) — người dùng 2026-12-22
      const url = l.id === 'grenade' ? null : colorIconUrl(id) ?? weaponIconUrl(id);
      const img = url ? `<img src="${url}" alt="">` : l.id === 'grenade' ? `<span class="gg-svg">${GEAR_SVG.luuNo ?? '💣'}</span>` : `<span>${l.name}</span>`;
      return `<div class="gg-ic${i === me.level ? ' cur' : i < me.level ? ' done' : ''}" title="${l.name}">${img}</div>`;
    }).join('');
    const dots = LEVELS.map((_, i) => `<i class="${i < me.level ? 'done' : i === me.level ? 'cur' : ''}" style="left:${((i + 0.5) / n) * 100}%"></i>`).join('');
    const pos = (r: { level: number; kills: number }) => ((r.level + 0.5 + (r.kills / GUN_GAME.killsPerLevel) * 0.999) / n) * 100;
    const fill = `<b style="width:${pos(me)}%"></b>`;
    const tag = (r: { c: Character; level: number; kills: number }, cls: string) =>
      `<div class="gg-tag ${cls}" style="left:${pos(r)}%">${cls.startsWith('lead') ? '👑 ' : ''}${r.c === view ? 'Bạn' : r.c.name}</div>`;
    const tags = lead.c === view ? tag(lead, 'lead me') : tag(lead, 'lead') + tag(me, 'me');
    const need = GUN_GAME.killsPerLevel - me.kills;
    const rank = ranked.indexOf(me) + 1;
    this.race.innerHTML = `<div class="gg-head">Hạng ${rank}/${ranked.length} · Còn ${need} mạng ${me.level === n - 1 ? 'để thắng' : 'lên cấp'}</div>`
      + `<div class="gg-icons">${icons}<div class="gg-crown">👑</div></div>`
      + `<div class="gg-track">${fill}${dots}${tags}</div>`;
  }

  private pickerKey = '';

  private drawPicker(p: PickerView | null) {
    this.picker.classList.toggle('hidden', !p);
    // Đang chọn súng: tạm ẩn bảng sát thương bên trái cho hàng súng dài (10 khẩu súng lục) không đè lên
    document.body.classList.toggle('gg-picking', !!p);
    this.picker.classList.toggle('many', !!p && LEVELS[p.level].weapons.length > 7);
    if (!p) { this.pickerKey = ''; return; }
    const key = `${p.now ? 1 : 0}|${p.level}|${p.pick ?? ''}|${p.left.toFixed(1)}`;
    if (key === this.pickerKey) return;
    this.pickerKey = key;
    const lv = LEVELS[p.level];
    const cur = p.pick ?? lv.weapons[0];
    this.picker.innerHTML = `<div class="gg-pk-title">${p.now ? 'Đổi súng' : 'Chọn súng lần hồi sinh'}: ${lv.name} <span>${Math.max(0, p.left).toFixed(1)} giây</span></div><div class="gg-pk-grid" style="--gg-cols:${Math.min(5, lv.weapons.length > 4 ? Math.ceil(lv.weapons.length / 2) : lv.weapons.length)}">`
      + lv.weapons.slice(0, 10).map((id, i) => {
        const icon = colorIconUrl(id);
        return `<div class="gg-pk${id === cur ? ' sel' : ''}"><kbd>${(i + 1) % 10}</kbd><div class="gg-pk-ic">${icon ? `<img src="${icon}" alt="">` : ''}</div><span>${WEAPONS[id].name}</span></div>`;
      }).join('') + '</div>';
  }
}
