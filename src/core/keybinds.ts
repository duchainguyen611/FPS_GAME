/**
 * Bảng phím đổi được (Cài đặt › Phím).
 *
 * Cách làm: code game vẫn hỏi theo "mã phím gốc" của từng hành động (vd nạp đạn = 'KeyR').
 * Input dịch phím người chơi thật sự bấm sang mã gốc qua bảng này, nên code điều khiển,
 * máy chủ phòng online (nhận mã gốc qua NetInput) và Khởi động không phải đổi gì.
 * Mặc định = phím cũ, người chơi chưa đổi thì không khác gì.
 */

export type KeyGroup = 'move' | 'weapon' | 'buy' | 'comm' | 'aim';

export interface KeyAction {
  id: string;
  label: string;
  group: KeyGroup;
  /** Mã gốc mà code game kiểm tra. */
  canon: string;
  /** Phím mặc định (tối đa 2: chính, phụ). */
  def: [string, string | null];
}

export const KEY_GROUPS: { id: KeyGroup; label: string }[] = [
  { id: 'move', label: 'Di chuyển' },
  { id: 'weapon', label: 'Bắn & vũ khí' },
  { id: 'buy', label: 'Mua đồ' },
  { id: 'comm', label: 'Giao tiếp & bản đồ' },
  { id: 'aim', label: 'Khởi động' },
];

export const KEY_ACTIONS: KeyAction[] = [
  { id: 'forward', label: 'Đi tới', group: 'move', canon: 'KeyW', def: ['KeyW', null] },
  { id: 'back', label: 'Đi lùi', group: 'move', canon: 'KeyS', def: ['KeyS', null] },
  { id: 'left', label: 'Sang trái', group: 'move', canon: 'KeyA', def: ['KeyA', null] },
  { id: 'right', label: 'Sang phải', group: 'move', canon: 'KeyD', def: ['KeyD', null] },
  { id: 'jump', label: 'Nhảy', group: 'move', canon: 'Space', def: ['Space', null] },
  { id: 'crouch', label: 'Ngồi', group: 'move', canon: 'ControlLeft', def: ['ControlLeft', 'KeyC'] },
  { id: 'walk', label: 'Đi chậm', group: 'move', canon: 'ShiftLeft', def: ['ShiftLeft', null] },
  { id: 'use', label: 'Đặt, gỡ lõi (giữ)', group: 'move', canon: 'KeyE', def: ['KeyE', null] },

  { id: 'reload', label: 'Nạp đạn', group: 'weapon', canon: 'KeyR', def: ['KeyR', null] },
  { id: 'slot1', label: 'Súng chính', group: 'weapon', canon: 'Digit1', def: ['Digit1', null] },
  { id: 'slot2', label: 'Súng lục', group: 'weapon', canon: 'Digit2', def: ['Digit2', null] },
  { id: 'slot3', label: 'Dao', group: 'weapon', canon: 'Digit3', def: ['Digit3', null] },
  { id: 'slot4', label: 'Lựu đạn (bấm lại để đổi quả)', group: 'weapon', canon: 'Digit4', def: ['Digit4', null] },
  { id: 'slot5', label: 'Lõi Nóng', group: 'weapon', canon: 'Digit5', def: ['Digit5', null] },
  { id: 'lastWeapon', label: 'Đổi nhanh vũ khí trước', group: 'weapon', canon: 'KeyQ', def: ['KeyQ', null] },
  { id: 'drop', label: 'Vứt vũ khí', group: 'weapon', canon: 'KeyG', def: ['KeyG', null] },
  { id: 'inspect', label: 'Xem súng', group: 'weapon', canon: 'KeyF', def: ['KeyF', null] },

  { id: 'buy', label: 'Mở bảng mua đồ', group: 'buy', canon: 'KeyB', def: ['KeyB', null] },
  { id: 'quickFull', label: 'Mua nhanh đủ bộ', group: 'buy', canon: 'F1', def: ['F1', null] },
  { id: 'quickLight', label: 'Mua nhanh gọn nhẹ', group: 'buy', canon: 'F2', def: ['F2', null] },

  { id: 'ping', label: 'Ping', group: 'comm', canon: 'KeyZ', def: ['KeyZ', 'KeyX'] },
  { id: 'map', label: 'Bản đồ lớn (giữ)', group: 'comm', canon: 'KeyM', def: ['KeyM', null] },
  { id: 'powers', label: 'Xem ấn của đội (Vượt ải)', group: 'comm', canon: 'Backquote', def: ['Backquote', null] },
  { id: 'ownSeals', label: 'Xem ấn của bạn (Vượt ải)', group: 'comm', canon: 'KeyH', def: ['KeyH', null] },
  { id: 'score', label: 'Bảng điểm (giữ)', group: 'comm', canon: 'Tab', def: ['Tab', null] },

  { id: 'aimRestart', label: 'Làm lại lượt tập', group: 'aim', canon: 'KeyT', def: ['KeyT', null] },
];

/** Phím không cho gán: Esc (tạm dừng / hủy), Enter (chat), F3 (FPS), F11 (toàn màn hình), phím Windows. */
export const RESERVED_KEYS = new Set(['Escape', 'Enter', 'NumpadEnter', 'F3', 'F11', 'MetaLeft', 'MetaRight', 'ContextMenu']);

export const KEYBINDS_STORAGE_KEY = 'diem-nong-keys';
/** Đời của bản lưu. Đời 1 (chưa ghi số) lưu cả phím chưa đổi, nên lúc phím mặc định của game đổi thì phải tự nâng lên. */
const SAVE_VERSION = 3;

export type Binding = [string | null, string | null];
export type Bindings = Record<string, Binding>;

export interface KeyStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

/** Shift/Ctrl/Alt phải coi như trái: gán "Ctrl" thì cả hai bên đều dùng được. */
export function normalizeCode(code: string): string {
  if (code === 'ShiftRight') return 'ShiftLeft';
  if (code === 'ControlRight') return 'ControlLeft';
  if (code === 'AltRight') return 'AltLeft';
  return code;
}

const NAMES: Record<string, string> = {
  Space: 'Space', ShiftLeft: 'Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', Tab: 'Tab', CapsLock: 'Caps Lock',
  Backspace: 'Backspace', Backquote: '~', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Insert: 'Insert', Delete: 'Delete',
  Home: 'Home', End: 'End', PageUp: 'Page Up', PageDown: 'Page Down',
};

/** Tên phím để hiện cho người chơi ('KeyR' → 'R', 'ControlLeft' → 'Ctrl'). */
export function keyLabel(code: string | null): string {
  if (!code) return '—';
  const c = normalizeCode(code);
  if (NAMES[c]) return NAMES[c];
  if (c.startsWith('Key')) return c.slice(3);
  if (c.startsWith('Digit')) return c.slice(5);
  if (c.startsWith('Numpad')) return `Num ${c.slice(6)}`;
  return c;
}

export function defaultBindings(): Bindings {
  const b: Bindings = {};
  for (const a of KEY_ACTIONS) b[a.id] = [a.def[0], a.def[1]];
  return b;
}

export interface RebindResult {
  ok: boolean;
  /** Lời báo tiếng Việt cho người chơi. */
  message: string;
  /** Hành động bị đổi chỗ phím (nếu phím mới đang dùng cho việc khác). */
  swappedWith?: string;
}

/** Bảng phím hiện hành + đọc/ghi localStorage. Không phụ thuộc DOM, kiểm thử được. */
export class Keybinds {
  private b: Bindings = defaultBindings();
  private phys = new Map<string, string>();
  private canons = new Set(KEY_ACTIONS.map((a) => a.canon));
  private listeners = new Set<() => void>();

  constructor(private storage: KeyStorage | null = null) {
    this.load();
  }

  /** Báo khi bảng phím đổi (giao diện cập nhật chữ phím). */
  onChange(fn: () => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  get(id: string): Binding { const v = this.b[id]; return v ? [v[0], v[1]] : [null, null]; }
  all(): Bindings { const o: Bindings = {}; for (const k in this.b) o[k] = this.get(k); return o; }

  /** Tên phím đang gán cho hành động, vd "Ctrl / C". */
  label(id: string): string { return this.labels.get(id) ?? '—'; }
  private labels = new Map<string, string>();

  /** Hành động đang dùng phím vật lý này (đã chuẩn hóa trái/phải). */
  actionFor(code: string): string | undefined { return this.phys.get(normalizeCode(code)); }

  /**
   * Dịch phím vật lý → mã gốc mà code game kiểm tra.
   * Phím đã gán → mã gốc của hành động; phím trùng mã gốc của hành động khác nhưng không còn gán → null (phím cũ hết tác dụng);
   * phím khác (Esc, Backspace, F3…) → giữ nguyên.
   */
  translate(code: string): string | null {
    const id = this.actionFor(code);
    if (id) return KEY_ACTIONS.find((a) => a.id === id)!.canon;
    const n = normalizeCode(code);
    if (this.canons.has(n)) return null;
    return code;
  }

  /** Gán phím cho ô slot (0 chính, 1 phụ). Phím đang dùng cho việc khác → đổi chỗ hai phím. */
  set(id: string, slot: 0 | 1, code: string): RebindResult {
    const act = KEY_ACTIONS.find((a) => a.id === id);
    if (!act) return { ok: false, message: 'Không có hành động này.' };
    const n = normalizeCode(code);
    if (RESERVED_KEYS.has(n)) return { ok: false, message: `Phím ${keyLabel(n)} dành riêng cho game, chọn phím khác.` };
    const mine = this.b[id];
    const old = mine[slot];
    if (old === n) return { ok: true, message: `${act.label}: giữ phím ${keyLabel(n)}.` };
    // Trùng ngay ô kia của chính hành động này: đổi chỗ chính/phụ
    const other = slot === 0 ? 1 : 0;
    if (mine[other] === n) {
      mine[other] = old; mine[slot] = n;
      this.commit();
      return { ok: true, message: `${act.label}: đổi chỗ phím chính và phụ.` };
    }
    let swappedWith: string | undefined;
    let message = `${act.label}: ${keyLabel(n)}.`;
    for (const a of KEY_ACTIONS) {
      if (a.id === id) continue;
      const ob = this.b[a.id];
      if (ob[0] !== n && ob[1] !== n) continue;
      const i: 0 | 1 = ob[0] === n ? 0 : 1;
      ob[i] = old;
      if (i === 0 && !ob[0] && ob[1]) { ob[0] = ob[1]; ob[1] = null; }
      swappedWith = a.id;
      message = old
        ? `Phím ${keyLabel(n)} đang dùng cho "${a.label}" — đã đổi chỗ: "${a.label}" giờ là ${keyLabel(old)}.`
        : `Phím ${keyLabel(n)} đã chuyển từ "${a.label}" sang "${act.label}". "${a.label}" giờ là ${this.labelOf(ob)}.`;
      break;
    }
    mine[slot] = n;
    this.commit();
    return { ok: true, message, swappedWith };
  }

  /** Bỏ phím phụ (phím chính luôn phải có). */
  clear(id: string, slot: 0 | 1) {
    const mine = this.b[id];
    if (!mine) return;
    if (slot === 0) { if (!mine[1]) return; mine[0] = mine[1]; mine[1] = null; } else mine[1] = null;
    this.commit();
  }

  /** Khôi phục mặc định một hành động (đổi chỗ với hành động đang giữ phím mặc định nếu có) hoặc tất cả. */
  reset(id?: string) {
    if (!id) { this.b = defaultBindings(); this.commit(); return; }
    const act = KEY_ACTIONS.find((a) => a.id === id);
    if (!act) return;
    this.set(id, 0, act.def[0]);
    if (act.def[1]) this.set(id, 1, act.def[1]); else this.clear(id, 1);
  }

  isDefault(): boolean {
    return KEY_ACTIONS.every((a) => this.b[a.id][0] === a.def[0] && this.b[a.id][1] === a.def[1]);
  }

  private labelOf(b: Binding) { return [b[0], b[1]].filter((x): x is string => !!x).map(keyLabel).join(' / ') || 'chưa gán'; }

  private rebuild() {
    this.phys.clear();
    this.labels.clear();
    for (const a of KEY_ACTIONS) { const t = this.labelOf(this.b[a.id]); this.labels.set(a.id, t === 'chưa gán' ? '—' : t); }
    for (const a of KEY_ACTIONS) for (const c of this.b[a.id]) if (c && !this.phys.has(c)) this.phys.set(c, a.id);
  }

  private load() {
    this.b = defaultBindings();
    try {
      const raw = this.storage?.getItem(KEYBINDS_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Record<string, unknown>;
        const used = new Set<string>();
        // Đời 1 và 2: H cũng mở bảng ấn của đội. Giờ H là bảng ấn của bạn (người dùng 2027-01-01) nên nhả H ra, trừ khi ~ đã dùng cho việc khác và H là phím duy nhất
        if (saved.v !== SAVE_VERSION && Array.isArray(saved.powers) && saved.powers.includes('KeyH')) {
          const rest = saved.powers.filter((c) => c && c !== 'KeyH');
          if (rest.length) saved.powers = [rest[0], null]; else if (!JSON.stringify(saved).includes('"Backquote"')) delete saved.powers;
        }
        for (const a of KEY_ACTIONS) {
          const v = saved[a.id];
          if (!Array.isArray(v)) continue;
          const k = v.slice(0, 2).map((x) => (typeof x === 'string' && !RESERVED_KEYS.has(x) ? normalizeCode(x) : null));
          if (!k[0]) continue;
          this.b[a.id] = [k[0], k[1] ?? null];
        }
        // Bản lưu hỏng (một phím cho hai việc): bỏ phần trùng sau
        for (const a of KEY_ACTIONS) {
          const bb = this.b[a.id];
          for (let i = 0; i < 2; i++) { const c = bb[i]; if (c && used.has(c)) bb[i] = null; else if (c) used.add(c); }
          if (!bb[0]) { bb[0] = bb[1]; bb[1] = null; }
        }
      }
    } catch { /* bản lưu hỏng → mặc định */ }
    this.rebuild();
  }

  private commit() {
    this.rebuild();
    try {
      if (this.isDefault()) this.storage?.setItem(KEYBINDS_STORAGE_KEY, '{}');
      else this.storage?.setItem(KEYBINDS_STORAGE_KEY, JSON.stringify({ ...this.b, v: SAVE_VERSION }));
    } catch { /* hết chỗ / chặn lưu */ }
    for (const f of this.listeners) f();
  }
}

function browserStorage(): KeyStorage | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

/** Bảng phím dùng chung của game. */
export const keybinds = new Keybinds(browserStorage());
