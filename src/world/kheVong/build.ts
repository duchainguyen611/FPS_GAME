import * as THREE from 'three';
import { buildCliffs } from './cliffs';
import { buildRooms } from './rooms';

/**
 * Hình mỏ Khe Vọng (Diem_Nong_Vuc_Da_5P.md mục 05, 12): mỏ lộ thiên hư cấu giữa vách đá, chiều mưa vừa tạnh.
 * Khối nào cũng lấy số đo từ layout.ts (cùng nguồn với va chạm); vách đá chỉ lồi ra phía ngoài tường vô hình.
 * rooms.ts: đồ trong sân; cliffs.ts: vách đá, hang quái, lòng khe.
 */
export function buildKheVongMeshes(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'khe-vong'; group.add(buildRooms(), buildCliffs());
  return group;
}
