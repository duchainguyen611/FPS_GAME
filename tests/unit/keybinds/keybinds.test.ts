import { describe, expect, it } from 'vitest';
import { KEY_ACTIONS, KEYBINDS_STORAGE_KEY, Keybinds, keyLabel, type KeyStorage } from '../../../src/core/keybinds';

function memStore(init: Record<string, string> = {}): KeyStorage & { data: Record<string, string> } {
  const data = { ...init };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
}

describe('Keybinds', () => {
  it('mặc định giống phím cũ: phím gốc dịch ra chính nó', () => {
    const kb = new Keybinds(memStore());
    for (const a of KEY_ACTIONS) expect(kb.translate(a.def[0])).toBe(a.canon);
    expect(kb.translate('KeyC')).toBe('ControlLeft');
    expect(kb.translate('ControlRight')).toBe('ControlLeft');
    expect(kb.translate('ShiftRight')).toBe('ShiftLeft');
    expect(kb.translate('KeyX')).toBe('KeyZ');
    expect(kb.translate('Escape')).toBe('Escape');
    expect(kb.translate('Backspace')).toBe('Backspace');
    expect(kb.isDefault()).toBe(true);
  });

  it('đổi nạp đạn sang phím trống: phím mới chạy, phím cũ hết tác dụng', () => {
    const kb = new Keybinds(memStore());
    const r = kb.set('reload', 0, 'KeyV');
    expect(r.ok).toBe(true);
    expect(kb.translate('KeyV')).toBe('KeyR');
    expect(kb.translate('KeyR')).toBeNull();
  });

  it('trùng phím: đổi chỗ hai hành động và báo rõ', () => {
    const kb = new Keybinds(memStore());
    const r = kb.set('reload', 0, 'KeyT');
    expect(r.swappedWith).toBe('aimRestart');
    expect(r.message).toContain('Làm lại lượt tập');
    expect(kb.get('reload')[0]).toBe('KeyT');
    expect(kb.get('aimRestart')[0]).toBe('KeyR');
    expect(kb.translate('KeyT')).toBe('KeyR');
    expect(kb.translate('KeyR')).toBe('KeyT');
  });

  it('không cho gán phím dành riêng', () => {
    const kb = new Keybinds(memStore());
    expect(kb.set('jump', 0, 'Escape').ok).toBe(false);
    expect(kb.set('jump', 0, 'F11').ok).toBe(false);
    expect(kb.get('jump')[0]).toBe('Space');
  });

  it('khôi phục một dòng và tất cả', () => {
    const kb = new Keybinds(memStore());
    kb.set('reload', 0, 'KeyT');
    kb.reset('reload');
    expect(kb.get('reload')[0]).toBe('KeyR');
    expect(kb.get('aimRestart')[0]).toBe('KeyT');
    kb.set('jump', 0, 'KeyV');
    kb.reset();
    expect(kb.isDefault()).toBe(true);
  });

  it('lưu và đọc lại qua storage, bản lưu hỏng thì về mặc định', () => {
    const st = memStore();
    const a = new Keybinds(st);
    a.set('jump', 0, 'KeyV');
    expect(JSON.parse(st.data[KEYBINDS_STORAGE_KEY]).jump[0]).toBe('KeyV');
    const b = new Keybinds(st);
    expect(b.translate('KeyV')).toBe('Space');
    expect(b.translate('Space')).toBeNull();
    const c = new Keybinds(memStore({ [KEYBINDS_STORAGE_KEY]: '{not json' }));
    expect(c.isDefault()).toBe(true);
  });

  it('báo onChange khi đổi phím', () => {
    const kb = new Keybinds(memStore());
    let n = 0;
    kb.onChange(() => n++);
    kb.set('jump', 0, 'KeyV');
    expect(n).toBe(1);
  });

  it('tên phím dễ đọc', () => {
    expect(keyLabel('KeyR')).toBe('R');
    expect(keyLabel('ControlRight')).toBe('Ctrl');
    expect(keyLabel('Digit4')).toBe('4');
  });

  it('~ là bảng ấn của đội, H là bảng ấn của riêng mình, nhãn của ~ là ~', () => {
    const kb = new Keybinds(memStore());
    expect(kb.get('powers')).toEqual(['Backquote', null]); expect(kb.get('ownSeals')).toEqual(['KeyH', null]);
    expect(kb.translate('Backquote')).toBe('Backquote');
    expect(kb.translate('KeyH')).toBe('KeyH');
    expect(keyLabel('Backquote')).toBe('~');
  });

  it('bản lưu phím cũ chưa đổi phím này: vẫn có ~; đã tự đổi thì giữ nguyên', () => {
    const old = (powers: (string | null)[], v?: number) => new Keybinds(memStore({ [KEYBINDS_STORAGE_KEY]: JSON.stringify({ reload: ['KeyV', null], powers, v }) }));
    for (const kept of [old(['KeyH', null]), old(['Backquote', 'KeyH'], 2)]) {
      expect(kept.get('powers')).toEqual(['Backquote', null]); expect(kept.get('ownSeals')).toEqual(['KeyH', null]);
      expect(kept.translate('KeyV')).toBe('KeyR');
    }
    for (const own of [old(['KeyJ', null]), old(['KeyJ', 'KeyH'], 2)]) { expect(own.get('powers')).toEqual(['KeyJ', null]); expect(own.get('ownSeals')).toEqual(['KeyH', null]); }
  });

  it('đã bỏ ~ ở bản mới thì lần sau mở game không tự thêm lại', () => {
    const store = memStore(), kb = new Keybinds(store);
    kb.set('powers', 0, 'KeyJ');
    expect(new Keybinds(store).translate('KeyJ')).toBe('Backquote');
    expect(new Keybinds(store).get('powers')).toEqual(['KeyJ', null]);
  });
});
