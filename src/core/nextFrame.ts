/**
 * Nhường luồng chính để chia việc nặng ra nhiều nhịp, chạy được cả khi thẻ / cửa sổ bị ẩn. Ở thẻ ẩn trình duyệt ngừng gọi khung
 * hình, còn setTimeout bị hãm xuống 1 lần/giây rồi 1 lần/phút; MessageChannel thì không bị hãm.
 */

/** Nhường một nhịp, không bị trình duyệt hãm. */
const yieldTask = (go: () => void) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); go(); }; c.port2.postMessage(0); };

/** Nhường luồng chính một nhịp (không chờ khung hình). */
export const nextTask = () => new Promise<void>((r) => { if (document.hidden) yieldTask(r); else setTimeout(r, 0); });

/** Xong ngay khi trang đang ẩn, hoặc vào lúc trang bị ẩn. */
export const whenHidden = () => new Promise<void>((r) => {
  if (document.hidden) { yieldTask(r); return; }
  const on = () => { if (document.hidden) { document.removeEventListener('visibilitychange', on); r(); } };
  document.addEventListener('visibilitychange', on);
});

/** Chờ sang khung hình kế (sau lúc vẽ). Trang ẩn, hoặc quá 250 ms không có khung nào, thì đi tiếp luôn. */
export const nextFrame = () => new Promise<void>((r) => {
  if (document.hidden) { yieldTask(r); return; }
  let done = false;
  const go = (then: () => void) => { if (done) return; done = true; clearTimeout(late); document.removeEventListener('visibilitychange', hid); then(); };
  const hid = () => { if (document.hidden) go(() => yieldTask(r)); };
  const late = setTimeout(() => go(r), 250);
  document.addEventListener('visibilitychange', hid);
  requestAnimationFrame(() => go(() => setTimeout(r, 0)));
});
