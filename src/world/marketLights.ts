import * as THREE from 'three';
import type { LocalFill } from '../game/graphics';

/**
 * Chợ khu B Sài Gòn: từ bước 1 (ánh sáng trời dịu lại cho có chiều sâu) chỗ có mái che chỉ còn ánh trời hắt vào nên
 * khu B tối, khó thấy địch. Sửa bằng:
 * - vùng bù sáng (setLocalFill trong graphics.ts): mọi bề mặt và nhân vật dưới mái sáng lên đều, như có đèn;
 * - hình mấy bóng đèn ống treo dưới mái để ánh sáng có nguồn nhìn thấy.
 *
 * Chỉ ở Cao / Cực cao: vùng bù sáng gắn cùng bóng nhiều tầng; hình đèn gắn userData.hq (game bật / tắt theo mức
 * đồ họa). Thấp / Trung bình giữ như cũ.
 * Mái chợ: mặt dưới y = 7, phủ x −52…−32, z −48…−32; sàn chợ y = 1,2.
 * Huế: Chợ Mái khu B cũng tối dưới mái (bản map_hue.glb) → cùng cách bù sáng.
 */
export const MARKET_LIGHTS: Record<string, { roofY: number; lampY: number; spots: [number, number][]; color: number; fill: LocalFill }> = {
  sai_gon: {
    roofY: 7, lampY: 5.7,
    /** Vị trí đèn (x, z): lưới 2 × 2 giữa các cột chợ + 1 đèn giữa. */
    spots: [[-46.5, -43], [-37.5, -43], [-46.5, -37], [-37.5, -37], [-42, -40]],
    color: 0xfff0d6,
    /** Hộp bù sáng: dưới mái (mép mờ dần 2,5 m ra ngoài); strength chỉnh bằng mắt qua ảnh choB_sau. */
    fill: { min: [-52, 0, -48], max: [-32, 7, -32], color: 0xfff0d6, strength: 1.1, soft: 2.5 },
  },
  // Huế (map_hue.glb): Chợ Mái khu B — mái x 32…56, z −52…−24, cao 7 m; đã có đèn lồng nên không thêm hình đèn
  hue: {
    roofY: 7, lampY: 7, spots: [], color: 0xffe2b8,
    fill: { min: [32, 0, -52], max: [56, 7, -24], color: 0xffe2b8, strength: 1.0, soft: 2.5 },
  },
};

/** Vùng bù sáng của bản đồ (null nếu không có). */
export function marketFill(mapId: string): LocalFill | null {
  return MARKET_LIGHTS[mapId]?.fill ?? null;
}

/** Hình đèn ống treo dưới mái chợ (không phải đèn thật: ánh sáng do vùng bù sáng lo). */
export function buildMarketLights(mapId: string): THREE.Group | null {
  const cfg = MARKET_LIGHTS[mapId];
  if (!cfg?.spots.length) return null;
  const g = new THREE.Group();
  g.name = 'market_lights';
  const housing = new THREE.MeshStandardMaterial({ color: 0x5b6266, roughness: 0.6, metalness: 0.4 });
  const tube = new THREE.MeshBasicMaterial({ color: new THREE.Color(cfg.color).multiplyScalar(3) });   // sáng > 1 → bloom nhẹ
  const cord = new THREE.MeshBasicMaterial({ color: 0x1c1c1c });
  const hGeo = new THREE.BoxGeometry(1.3, 0.06, 0.2), tGeo = new THREE.BoxGeometry(1.2, 0.04, 0.06);
  const cGeo = new THREE.CylinderGeometry(0.008, 0.008, cfg.roofY - cfg.lampY, 4);
  for (const [x, z] of cfg.spots) {
    const fx = new THREE.Group();
    fx.position.set(x, cfg.lampY, z);
    const hs = new THREE.Mesh(hGeo, housing); hs.position.y = 0.03; hs.castShadow = true;
    const tb = new THREE.Mesh(tGeo, tube); tb.position.y = -0.02;
    for (const s of [-0.5, 0.5]) { const c = new THREE.Mesh(cGeo, cord); c.position.set(s, (cfg.roofY - cfg.lampY) / 2, 0); fx.add(c); }
    fx.add(hs, tb);
    g.add(fx);
  }
  g.userData.hq = true;
  return g;
}
