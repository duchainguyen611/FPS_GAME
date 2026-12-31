/**
 * Ô nhỏ góc dưới bên trái sảnh (chỉ bản web): cho người chơi biết game đang tải tiếp trong lúc họ ở sảnh (người dùng 2026-12-31).
 * Dòng chữ, thanh loading và số phần trăm. Không bấm được, không chặn gì. `what` null: ẩn đi.
 */
export type RestNote = (what: string | null, k?: number) => void;
const BYE = 4000;

/** Gắn vào ô `el` (play/index.html: #rest-load). Đủ 100 % thì báo đã xong rồi tự ẩn sau 4 giây. */
export function restNote(el: HTMLElement): RestNote {
  const text = el.querySelector('span')!, pct = el.querySelector('b')!, bar = el.querySelector('i')!;
  let timer = 0;
  return (what, k = 0) => {
    clearTimeout(timer);
    el.classList.toggle('hidden', what === null);
    if (what === null) return;
    const n = Math.floor(Math.min(1, Math.max(0, k)) * 100), done = n >= 100;
    text.textContent = done ? `Đã tải xong ${what}` : `Đang tải tiếp ${what}`;
    pct.textContent = done ? '' : `${n}%`;
    bar.style.transform = `scaleX(${n / 100})`;
    if (done) timer = window.setTimeout(() => el.classList.add('hidden'), BYE);
  };
}
