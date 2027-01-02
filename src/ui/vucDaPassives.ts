import './vucDaPassives.css';
import { GIFTS } from '../game/vucDa/an';
import type { Slot, VucDaMode } from '../game/vucDa/mode';
import { skillIcon } from './skillIcons';

/**
 * Hàng icon nhỏ của các ấn tự chạy trong Vượt ải, kiểu nội tại của tướng trong game đấu trường (người dùng 2027-01-01): đang chờ điều kiện thì icon tối, vừa chạy thì sáng lên
 * kèm vạch thời gian còn hiệu lực, hết hiệu lực mà phải hồi thì màn tối quét vòng và đếm giây, hồi xong nháy nhẹ rồi lại tối chờ. Icon đứng yên một chỗ theo thứ tự lấy ấn.
 */
/** Ấn có lúc chạy lúc không. Ấn chỉ cộng chỉ số và ấn chạy liên tục theo từng phát súng thì không hiện. */
export const TRACKED: ReadonlySet<string> = new Set(['iron_fan', 'hound_coil', 'horse_hoof', 'pearl_shield', 'ward', 'sun_crest', 'herb', 'rat_coin', 'monkey_hook', 'nade_pouch', 'burst_coil', 'hot_swap', 'boar_arm', 'snake_shed', 'tiger_fang', 'bloom', 'thunder_pin', 'chain_thunder', 'death_ward', 'dragon_scale', 'powder_keg']);
/** Ấn không có giây hồi: vừa chạy thì sáng chừng này giây. */
const POP = 1.6, POPS: ReadonlySet<string> = new Set(['ward', 'herb', 'pearl_shield', 'dragon_scale']);
/** Vạch và vòng quét chỉ vẽ lại sau mỗi 1/60 quãng, để máy không phải vẽ lại ở mọi khung hình. */
const STEPS = 60;

/** idle: đang chờ điều kiện; on: đang có hiệu lực (`k` phần thời gian còn lại); armed: phát kế tiếp sẽ dùng tới ấn; cool: đang hồi (`k` phần còn phải chờ, `left` giây). */
export interface Passive { id: string; mode: 'idle' | 'on' | 'armed' | 'cool'; k: number; left: number }
/** Tình trạng các ấn tự chạy của một người lúc `t`, theo thứ tự lấy. `pops`: ấn không có giây hồi, sáng tới lúc nào. Chỉ đọc dữ liệu mà máy khách cũng nhận được. */
export function passives(s: Pick<Slot, 'took' | 'g'>, gifts: { wait(s: Slot, id: string): number; cool(s: Slot, id: string): number }, t: number, pops: ReadonlyMap<string, number> = new Map()): Passive[] {
  const out: Passive[] = [];
  for (const id of s.took) {
    const d = GIFTS[id], g = s.g[id];
    if (!d || !TRACKED.has(id)) continue;
    const live = Math.max((g?.until ?? 0) - t, 0), pop = Math.max((pops.get(id) ?? 0) - t, 0), full = d.p.duration ?? d.p.safe ?? POP;
    if (live > 0) { out.push({ id, mode: 'on', k: Math.min(1, live / full), left: live }); continue; }
    if (id === 'iron_fan' && g?.n === 1) { out.push({ id, mode: 'armed', k: 1, left: 0 }); continue; }
    if (pop > 0) { out.push({ id, mode: 'on', k: Math.min(1, pop / POP), left: pop }); continue; }
    const all = gifts.cool(s as Slot, id), wait = g && all > 0 ? gifts.wait(s as Slot, id) : 0;
    out.push(wait > 0 ? { id, mode: 'cool', k: Math.min(1, wait / all), left: wait } : { id, mode: 'idle', k: 0, left: 0 });
  }
  return out;
}

interface Cell { el: HTMLElement; num: HTMLElement; mode: string; k: number; n: number }
export class Passives {
  readonly root = document.createElement('div');
  private cells = new Map<string, Cell>();
  private pops = new Map<string, number>();
  constructor() { this.root.className = 'vd-pas'; }
  /** Một ấn của mình vừa chạy. */
  pop(id: string, t: number) { if (POPS.has(id)) this.pops.set(id, t + POP); }
  clear() { this.cells.clear(); this.pops.clear(); this.root.replaceChildren(); }
  /** Mỗi khung. `s` null: đang gục, đang xem phim. */
  update(m: VucDaMode, s: Slot | null) {
    const list = s ? passives(s, m.gifts, m.time, this.pops) : [];
    if (this.cells.size > list.length) { this.cells.clear(); this.root.replaceChildren(); }   // gục, xem phim, hay lượt chơi mới
    for (const p of list) this.draw(p);
  }
  private draw(p: Passive) {
    let c = this.cells.get(p.id);
    if (!c) {
      const el = document.createElement('div'), d = GIFTS[p.id]; el.dataset.id = p.id; el.title = d.name;
      el.innerHTML = `<i class="an ${d.tier}">${skillIcon(p.id)}<u></u></i><b></b><s><u></u></s>`;
      this.root.append(el); c = { el, num: el.querySelector('b')!, mode: '', k: -1, n: -1 }; this.cells.set(p.id, c);
    }
    if (c.mode !== p.mode) { c.el.className = p.mode === 'idle' && c.mode === 'cool' ? 'idle back' : p.mode; c.mode = p.mode; }
    const k = Math.ceil(p.k * STEPS) / STEPS, n = p.mode === 'cool' ? Math.ceil(p.left) : 0;
    if (c.k !== k) { c.k = k; c.el.style.setProperty('--k', k.toFixed(3)); }
    if (c.n !== n) { c.n = n; c.num.textContent = n ? String(n) : ''; }
  }
}
