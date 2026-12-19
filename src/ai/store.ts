/**
 * Kho lưu khóa → chuỗi cho các bộ học của bot. Trong trình duyệt là localStorage; trong test truyền kho giả
 * (hoặc null: chỉ nhớ trong bộ nhớ, không lưu).
 */
export interface KV {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export const BOT_DECISIONS_KEY = 'diemNong.botDecisions.v1';

/** localStorage (an toàn khi không có: chế độ riêng tư, Node). */
export function browserKV(): KV | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return {
      get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
      set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* hết chỗ */ } },
      remove: (k) => { try { localStorage.removeItem(k); } catch { /* bỏ qua */ } },
    };
  } catch { return null; }
}

/** Đọc JSON từ kho; hỏng / không có thì trả về null. */
export function readJson<T>(kv: KV | null, key: string): T | null {
  if (!kv) return null;
  try { return JSON.parse(kv.get(key) ?? 'null') as T | null; } catch { return null; }
}

/** Ghi JSON trễ 0,5 giây (gom nhiều lần ghi liền nhau thành một). */
export function debouncedSave(kv: KV | null, key: string, data: () => unknown): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return () => {
    if (!kv || timer) return;
    timer = setTimeout(() => { timer = null; kv.set(key, JSON.stringify(data())); }, 500);
  };
}
