import { KEY_ACTIONS, KEY_GROUPS, keyLabel, keybinds, type Keybinds } from '../core/keybinds';

/**
 * Cài đặt › Phím: danh sách hành động theo nhóm, mỗi dòng 2 ô (phím chính, phụ) + nút mặc định.
 * Bấm ô → "Nhấn phím mới…", phím kế tiếp được gán (Esc hủy, Backspace/Delete xóa phím phụ).
 * Cũng cập nhật mọi <kbd data-keybind="id"> trong trang (gợi ý phòng tập) theo phím đang gán.
 *
 * Ví dụ: mountKeybindsPanel(listEl, msgEl, resetBtn);
 */
export function mountKeybindsPanel(list: HTMLElement, msg: HTMLElement, resetAll: HTMLButtonElement, kb: Keybinds = keybinds) {
  let capture: { id: string; slot: 0 | 1; cell: HTMLButtonElement } | null = null;

  const say = (text: string, warn = false) => { msg.textContent = text; msg.classList.toggle('warn', warn); };

  function render() {
    list.textContent = '';
    for (const g of KEY_GROUPS) {
      const h = document.createElement('div');
      h.className = 'keys-group';
      h.textContent = g.label;
      list.appendChild(h);
      for (const a of KEY_ACTIONS.filter((x) => x.group === g.id)) {
        const row = document.createElement('div');
        row.className = 'keys-row';
        const name = document.createElement('span');
        name.className = 'keys-name';
        name.textContent = a.label;
        row.appendChild(name);
        const b = kb.get(a.id);
        for (const slot of [0, 1] as const) {
          const cell = document.createElement('button');
          cell.className = 'keys-cell' + (slot ? ' alt' : '');
          cell.dataset.action = a.id;
          cell.dataset.slot = String(slot);
          cell.textContent = b[slot] ? keyLabel(b[slot]) : slot ? '+' : '—';
          cell.title = slot ? 'Phím phụ (Backspace để xóa khi đang chờ phím)' : 'Phím chính';
          cell.addEventListener('click', () => startCapture(a.id, slot, cell));
          row.appendChild(cell);
        }
        const def = document.createElement('button');
        def.className = 'keys-def';
        def.textContent = 'Mặc định';
        def.title = `Về phím mặc định: ${[a.def[0], a.def[1]].filter(Boolean).map((c) => keyLabel(c)).join(' / ')}`;
        const isDef = b[0] === a.def[0] && b[1] === a.def[1];
        def.disabled = isDef;
        def.addEventListener('click', () => { kb.reset(a.id); say(`${a.label}: về phím mặc định ${kb.label(a.id)}.`); });
        row.appendChild(def);
        list.appendChild(row);
      }
    }
    resetAll.disabled = kb.isDefault();
    document.querySelectorAll<HTMLElement>('kbd[data-keybind]').forEach((k) => { k.textContent = kb.label(k.dataset.keybind!); });
  }

  function stopCapture() {
    capture?.cell.classList.remove('wait');
    capture = null;
  }

  function startCapture(id: string, slot: 0 | 1, cell: HTMLButtonElement) {
    stopCapture();
    capture = { id, slot, cell };
    cell.classList.add('wait');
    cell.textContent = 'Nhấn phím mới…';
    say('Nhấn phím mới… (Esc để hủy)');
  }

  // Bắt phím ở pha capture để Esc không đóng bảng / tạm dừng và phím không tới game
  window.addEventListener('keydown', (e) => {
    if (!capture) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { id, slot } = capture;
    stopCapture();
    if (e.code === 'Escape') { say('Đã hủy, giữ phím cũ.'); render(); return; }
    if ((e.code === 'Backspace' || e.code === 'Delete') && slot === 1) { kb.clear(id, 1); say('Đã xóa phím phụ.'); return; }
    const r = kb.set(id, slot, e.code);
    say(r.message, !r.ok || !!r.swappedWith);
    if (!r.ok) render();
  }, true);
  window.addEventListener('keyup', (e) => { if (capture) e.stopImmediatePropagation(); }, true);
  document.addEventListener('mousedown', (e) => {
    if (capture && !(e.target as HTMLElement).closest('.keys-cell')) { stopCapture(); say('Đã hủy, giữ phím cũ.'); render(); }
  }, true);

  resetAll.addEventListener('click', () => { kb.reset(); say('Đã khôi phục tất cả phím mặc định.'); });
  kb.onChange(render);
  render();
}
