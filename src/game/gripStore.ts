/**
 * Cất tư thế tay ôm súng đã giải (fpHandRig.ts) trên máy người chơi: giải cho hết mọi khẩu mất hơn 1 giây CPU mỗi lần mở game mà kết quả
 * luôn như nhau. Khóa của kho là tên file mã (có mã băm) nên cập nhật game thì giải lại; khóa từng khẩu có dấu vân của lưới súng
 * ({@link gunPrint}) nên chỉ thay mô hình cũng giải lại. Bản chạy thử và kiểm thử không dùng kho.
 */
import * as THREE from 'three';
import { BOX_WAIT, localBox } from '../core/localDb';

const KEY = import.meta.env?.PROD ? import.meta.url.split('/').pop()! : '';
const box = localBox<{ key: string; grips: [string, unknown][] }>('diem-nong-tay', 'tay');
/** Tính thêm khẩu mới thì gom chừng này (ms) rồi ghi một lần. */
const SAVE_WAIT = 1500;
const saved = new Map<string, unknown>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Đọc kho, gọi một lần trước khi tải súng. */
export async function openGrips(): Promise<void> {
  if (!KEY) return;
  const read = box.get().then((r) => { if (r?.key === KEY) for (const [k, v] of r.grips) saved.set(k, v); }).catch(() => { /* giải như thường */ });
  await Promise.race([read, new Promise((r) => setTimeout(r, BOX_WAIT))]);
}
/** Lấy kết quả đã cất của `key`, chưa có thì gọi `make` rồi cất. Kết quả phải là dữ liệu thuần (số, mảng, đối tượng). */
export function keptGrip<T>(key: () => string, make: () => T): T {
  if (!KEY) return make();
  const k = key(), hit = saved.get(k);
  if (hit !== undefined) return hit as T;
  const v = make();
  saved.set(k, v);
  clearTimeout(timer);
  timer = setTimeout(() => void box.put({ key: KEY, grips: [...saved] }).catch(() => { /* hết chỗ: lần sau giải lại */ }), SAVE_WAIT);
  return v;
}
/** Dấu vân của mọi lưới trong `root` cùng vị trí của chúng so với `root`, và các ma trận `at`. Đổi mô hình hay tư thế là đổi dấu. */
export function gunPrint(root: THREE.Object3D, ...at: THREE.Matrix4[]): string {
  let h = 2166136261, n = 0;
  const mix = (v: number) => { h = Math.imul(h ^ Math.round(v * 1e5), 16777619); };
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m = new THREE.Matrix4();
  root.traverse((o) => {
    const pos = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh).geometry?.getAttribute('position') : undefined;
    if (!pos) return;
    m.multiplyMatrices(inv, o.matrixWorld).elements.forEach(mix);
    n += pos.count;
    for (let i = 0; i < pos.count; i += 3) { mix(pos.getX(i)); mix(pos.getY(i)); mix(pos.getZ(i)); }
  });
  for (const a of at) a.elements.forEach(mix);
  return `${n}.${(h >>> 0).toString(36)}`;
}
