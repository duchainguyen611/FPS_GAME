/**
 * Một ngăn nhớ trên máy người chơi (IndexedDB) cho thứ tính lại được nhưng tốn thời gian: lưới đường đi, ảnh chụp súng, tư thế tay.
 * Mọi hàm ném lỗi khi máy không cho cất; nơi gọi tự bỏ qua và tính như thường.
 * @example const box = localBox<Rec>('diem-nong-nav', 'nav'); await box.put(rec); const rec = await box.get();
 */
export function localBox<T>(name: string, store: string) {
  const run = <R>(mode: IDBTransactionMode, go: (s: IDBObjectStore) => IDBRequest<R>) => new Promise<R>((resolve, reject) => {
    const open = indexedDB.open(name, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(store);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction(store, mode), req = go(tx.objectStore(store));
      tx.oncomplete = () => { db.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
  return {
    get: () => run<T | undefined>('readonly', (s) => s.get('ban')),
    put: (v: T) => run('readwrite', (s) => s.put(v, 'ban')).then(() => {}),
  };
}
/** Đọc kho tối đa chừng này (ms) rồi thôi: kho kẹt thì game vẫn mở được. */
export const BOX_WAIT = 1500;
