import * as THREE from 'three';
import { buildCliffs } from './cliffs';
import { GORGES, gorgeOf } from './layout';
import { buildRooms } from './rooms';
import { dropPhotos, nextUpload } from './skins';
import type { Work } from './slice';
import { enterGorge } from './terrain';
export { kheVongAir, type KheVongAir } from './air';
export { setPhotoSize } from './skins';

/**
 * Hình mỏ của chế độ Vượt ải (Diem_Nong_Vuc_Da_5P.md mục 05, 12; KheVong_23.md): mỏ lộ thiên hư cấu giữa vách đá, chiều mưa vừa tạnh.
 * Khối nào cũng lấy số đo từ layout.ts (cùng nguồn với va chạm); vách đá chỉ lồi ra phía ngoài tường vô hình.
 * rooms.ts: đồ trong sân; cliffs.ts: vách đá, hang quái, lòng khe.
 * Mười ba sân nằm trong ba khe mỏ. Khe 0 dựng ngay, hai khe kia dựng dần lúc rảnh ({@link kheVongView}); mỗi lúc chỉ hiện một khe.
 */
interface Site { id: number; root: THREE.Group; work: Work | null; done: boolean }
let sites: Site[] = [], shown = 0;
/** Mỗi lát của `prepare` gom các bước nhỏ cho đủ chừng này mili giây rồi nghỉ. */
const SLICE = 6;

function* construct(id: number, root: THREE.Group): Work {
  const rooms = yield* buildRooms(id), cliffs = yield* buildCliffs(id);
  root.add(rooms, cliffs);
}
const finish = (s: Site) => { while (!s.done) step(s); };
const step = (s: Site) => { enterGorge(s.id); if (s.work!.next().done) { s.done = true; s.work = null; } };   // địa hình dùng chung biến khe: việc khác có thể đã chen vào giữa hai bước

export function buildKheVongMeshes(): THREE.Group {
  const group = new THREE.Group(); group.name = 'khe-vong';
  sites = GORGES.map((g) => { const root = new THREE.Group(); root.name = `khe-vong-${g.id}`; root.position.x = g.cx; root.visible = g.id === 0; group.add(root); return { id: g.id, root, work: construct(g.id, root), done: false }; });
  shown = 0; finish(sites[0]);
  return group;
}

/** Điều khiển phần hình đang hiện của bản đồ Vượt ải. */
export interface KheVongView {
  /** Việc dựng khe chứa sân `stage`, chia lát ngắn để chạy giữa các khung hình; null nếu đã dựng xong. */
  prepare(stage: number): Generator<void> | null;
  /** Khe chứa sân này đã dựng xong. */
  ready(stage: number): boolean;
  /** Một ảnh bề mặt của khe chứa sân này chưa đưa lên card đồ họa; null nếu hết. */
  upload(stage: number): THREE.Texture | null;
  /** Hiện khe chứa sân này, ẩn hai khe kia; chưa dựng xong thì dựng nốt ngay. */
  show(stage: number): void;
}
const view: KheVongView = {
  prepare(stage) {
    const s = sites[gorgeOf(stage).id]; if (!s || s.done) return null;
    return (function* () { while (!s.done) { const until = performance.now() + SLICE; do step(s); while (!s.done && performance.now() < until); yield; } })();
  },
  ready: (stage) => !!sites[gorgeOf(stage).id]?.done,
  upload: (stage) => nextUpload(gorgeOf(stage).rooms.map((r) => r.id)),
  show(stage) { const id = gorgeOf(stage).id; if (!sites[id]) return; finish(sites[id]); if (shown !== id) dropPhotos(GORGES[id].rooms.map((r) => r.id)); shown = id; sites.forEach((s, i) => { s.root.visible = i === shown; }); },
};
export const kheVongView = (): KheVongView => view;
