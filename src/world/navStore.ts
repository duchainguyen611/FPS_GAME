/**
 * Cất lưới đường đi đã tính của từng bản đồ trên máy người chơi (IndexedDB): lần mở game sau khỏi tính lại (1–2 giây CPU mỗi
 * bản đồ). Mỗi bản game một khóa (tên file mã có mã băm, dữ liệu bản đồ nằm trong mã) → cập nhật game thì tự tính lại.
 * Lỗi, hết chỗ hay không có kho thì game tính như thường.
 */
import type { NavSave } from './nav';

const DB = 'diem-nong-nav', STORE = 'nav';
const KEY = import.meta.env?.PROD ? import.meta.url.split('/').pop()! : '';
const saved = new Map<string, NavSave>();

function run<T>(mode: IDBTransactionMode, go: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction(STORE, mode), req = go(tx.objectStore(STORE));
      tx.oncomplete = () => { db.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

/** Đọc lưới đã cất của đúng bản game này (gọi một lần lúc mở game). Quá 1,5 giây thì thôi. */
export async function openNavs(): Promise<void> {
  if (!KEY) return;
  const read = run<{ key: string; navs: [string, NavSave][] } | undefined>('readonly', (s) => s.get('ban'))
    .then((r) => { if (r?.key === KEY) for (const [id, n] of r.navs) saved.set(id, n); }).catch(() => { /* tính như thường */ });
  await Promise.race([read, new Promise((r) => setTimeout(r, 1500))]);
}
/** Lưới đã cất của bản đồ `id`. */
export const savedNav = (id: string) => saved.get(id);
/** Nhớ lưới vừa tính; ghi xuống máy ngay (các bản đồ dựng lần lượt, đóng game giữa chừng vẫn giữ phần đã xong). */
export function keepNav(id: string, nav: NavSave) {
  if (KEY) takeNav(id, nav);
}
/** Nhận lưới do luồng phụ tính (navWarm.ts): dùng ngay trong lần mở này, bản đóng gói thì cất luôn cho lần sau. */
export function takeNav(id: string, nav: NavSave) {
  saved.set(id, nav);
  if (!KEY) return;
  void run('readwrite', (s) => s.put({ key: KEY, navs: [...saved] }, 'ban')).catch(() => { /* hết chỗ: lần sau tính lại */ });
}
