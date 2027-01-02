import { magOf, type Character } from '../game/character';
import { colorIconUrl, weaponIconUrl } from '../game/weaponIcons';
import { WEAPONS, type GrenadeId, type Slot } from '../game/weapons';
import { armorIcon } from './gearIcons';
import { morph } from './morph';

/** Máu, đạn dưới ngần này phần thì chuyển đỏ. */
const LOW_HP = 0.25, LOW_AMMO = 0.2;
const SLOTS: [Slot, string][] = [['primary', '1'], ['secondary', '2'], ['knife', '3'], ['grenade', '4'], ['bomb', '5']];
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const byId = (id: string) => document.getElementById(id)!;

/** Hai đoạn của thanh máu, 0–1: máu, rồi lá chắn nối tiếp. Cộng lại quá máu đầy thì cả thanh co theo tổng, như bảng đội ở Vượt ải. */
export function healthBar(hp: number, max: number, shield = 0) {
  const all = Math.max(1, max, Math.max(0, hp) + shield);
  return { hp: clamp01(hp / all), shield: clamp01(shield / all) };
}

/** Phần băng đạn còn lại, 0–1. */
export const ammoFrac = (mag: number, cap: number) => (cap > 0 ? clamp01(mag / cap) : 0);

/**
 * Tiến độ nạp 0–1. Nhân vật chỉ giữ giờ nạp xong, nên nhớ lúc bắt đầu: giờ xong nhảy ra xa hơn là một lượt nạp mới
 * (súng nạp từng viên: mỗi viên một lượt); giờ xong lùi gần lại (được tăng tốc nạp) thì vẫn là lượt đó.
 */
export class ReloadClock {
  private who = ''; private from = 0; private end = 0;
  /** `key`: người và khẩu đang cầm. Không nạp thì trả null. */
  at(key: string, time: number, end: number): number | null {
    if (time >= end) { this.end = 0; return null; }
    if (key !== this.who || !this.end || end > this.end + 0.02) { this.who = key; this.from = time; }
    this.end = end;
    return clamp01((time - this.from) / Math.max(0.01, end - this.from));
  }
}

export interface PlateOptions { /** Máu đầy của chế độ đang chơi. */ hpMax: number; /** Lá chắn từ ấn (Vượt ải), chế độ khác 0. */ shield: number; /** Tử chiến: đạn không giới hạn. */ infinite: boolean }

/** Hai ô ở đáy màn hình (máu và giáp, đạn) và cột vũ khí bên phải. Chỉ vẽ. */
export class HudPlates {
  private hpBox = byId('vitals'); private ammoBox = byId('ammo'); private slots = byId('wslots');
  private bars = [...this.hpBox.querySelectorAll<HTMLElement>('.meter u:not(.sh)')]; private guard = this.hpBox.querySelector<HTMLElement>('.meter .sh')!; private clip = this.ammoBox.querySelector<HTMLElement>('.clip u')!;
  private last: Record<string, string> = {};
  private clock = new ReloadClock();

  private once(key: string, v: string, set: (v: string) => void) { if (this.last[key] !== v) { this.last[key] = v; set(v); } }
  private text(id: string, v: string) { this.once(id, v, (t) => { byId(id).textContent = t; }); }

  update(c: Character, time: number, o: PlateOptions) {
    this.vitals(c, o.hpMax, o.shield);
    this.ammo(c, time, o.infinite);
    this.once('slots', columnHtml(c), (h) => morph(this.slots, h));
  }

  private vitals(c: Character, max: number, shield: number) {
    const hp = Math.max(0, Math.ceil(c.health));
    this.text('hp', String(hp));
    this.hpBox.classList.toggle('low', c.health <= max * LOW_HP);
    const bar = healthBar(c.health, max, shield);
    this.once('hpBar', bar.hp.toFixed(3), (v) => { for (const u of this.bars) u.style.transform = `scaleX(${v})`; });
    this.once('shBar', `${(bar.hp * 100).toFixed(1)}%/${bar.shield.toFixed(3)}`, (v) => { const [at, k] = v.split('/'); this.guard.style.transform = `translateX(${at}) scaleX(${k})`; });
    this.text('ap', String(Math.ceil(c.armor)));
    this.once('apIcon', c.armor > 0 ? (c.helmet ? 'both' : 'vest') : 'none', (k) => {
      byId('ap-icon').innerHTML = armorIcon(k === 'both');
      byId('ap').parentElement!.classList.toggle('none', k === 'none');
    });
  }

  private ammo(c: Character, time: number, infinite: boolean) {
    const w = c.weapon, gun = w.def.slot === 'primary' || w.def.slot === 'secondary', cap = magOf(w);
    const load = gun && c.isReloading(time) ? this.clock.at(`${c.id}:${w.def.id}`, time, c.reloadEnd) : null;
    this.text('mag', !gun ? '—' : infinite ? '∞' : String(w.mag));
    this.text('reserve', gun && !infinite ? String(w.reserve) : '');
    const box = this.ammoBox.classList;
    box.toggle('load', load !== null);
    box.toggle('bare', !gun);
    box.toggle('low', gun && !infinite && load === null && w.mag <= cap * LOW_AMMO);
    this.once('clip', (load ?? (infinite ? 1 : ammoFrac(w.mag, cap))).toFixed(3), (v) => { this.clip.style.transform = `scaleX(${v})`; });
  }
}

/**
 * Cột vũ khí: mỗi ô một hàng, món đang cầm to hơn và có tên; hàng 4 bày từng loại lựu kèm số quả.
 * Súng chính thứ hai đang cất (Vượt ải) là một hàng nhỏ ngay dưới hàng 1, cùng phím 1.
 */
export function columnHtml(c: Character): string {
  let h = '';
  for (const [s, key] of SLOTS) {
    const st = c.slots[s];
    if (!st) continue;
    const id = st.def.id, on = c.current === s, name = on ? `<b>${st.def.name}</b>` : '';
    let pic: string;
    if (s === 'grenade' && c.grenades.length) {
      const count = new Map<GrenadeId, number>();
      for (const g of c.grenades) count.set(g, (count.get(g) ?? 0) + 1);
      pic = [...count].map(([g, n]) => `<span class="nd${on && g === id ? ' cur' : ''}"><img src="${colorIconUrl(g) ?? ''}" alt="${WEAPONS[g].name}">${n > 1 ? `<em>${n}</em>` : ''}</span>`).join('');
    } else {
      const u = id === 'bom' ? weaponIconUrl(id) : colorIconUrl(id);   // bom giữ hình tô cam riêng
      pic = u ? `<img src="${u}" alt="">` : on ? '' : `<b>${st.def.name}</b>`;
    }
    h += `<div class="wr${on ? ' on' : ''}${s === 'bomb' ? ' c4' : ''}" data-id="${s}">${name}${pic}<kbd>${key}</kbd></div>`;
    if (s === 'primary' && c.stowed) { const d = c.stowed.def, u = colorIconUrl(d.id); h += `<div class="wr alt" data-id="stowed">${u ? `<img src="${u}" alt="${d.name}">` : `<b>${d.name}</b>`}<kbd>${key}</kbd></div>`; }
  }
  return h;
}
