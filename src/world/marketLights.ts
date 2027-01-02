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
 * Mái chợ (Sài Gòn bản thi đấu v5): mặt dưới y = 5,8, phủ x 32…64, z 4…40; sàn chợ y = 0.
 * Huế (Chợ Mái khu B) và Đà Nẵng (nhà lồng khu B) cũng tối dưới mái → cùng cách bù sáng, đã có đèn lồng nên không thêm đèn.
 */
export const MARKET_LIGHTS: Record<string, { roofY: number; lampY: number; spots: [number, number][]; color: number; fill: LocalFill }> = {
  sai_gon: {
    roofY: 5.8, lampY: 4.6,
    /** Vị trí đèn (x, z): lưới 2 × 2 giữa các dãy sạp + 1 đèn giữa. */
    spots: [[40, 13], [56, 13], [40, 31], [56, 31], [48, 22]],
    color: 0xfff0d6,
    /** Hộp bù sáng: dưới mái (mép mờ dần 2,5 m ra ngoài). */
    fill: { min: [32, 0, 4], max: [64, 5.8, 40], color: 0xfff0d6, strength: 0.75, soft: 2.5, ceil: 0.7 },
  },
  // Huế v4: Chợ Mái khu B — mái x −62…−34, z 8…39, mặt dưới cao ~7 m. Gỗ cột / trần sẫm nên cần sáng hơn Sài Gòn.
  hue: {
    roofY: 7, lampY: 7, spots: [], color: 0xffe2b8,
    fill: { min: [-62, 0, 8], max: [-34, 7.5, 39], color: 0xfff0dc, strength: 1.5, soft: 2.5, ceil: 0.7 },
  },
  // Đà Nẵng: nhà lồng chợ khu B — sàn y 4, trần y ~11, lòng nhà x −68…−34, z −45…−13
  da_nang: {
    roofY: 11, lampY: 11, spots: [], color: 0xffecd2,
    fill: { min: [-68, 4, -45], max: [-34, 11, -13], color: 0xf4efe6, strength: 0.6, soft: 2.5 },
  },
  // Di Tích Cổ (Đại Dịch): cả sân, dưới mái, trong hầm được đèn lồng hắt ấm lên — trời tối mà vẫn đọc được dáng người
  co_lang: {
    roofY: 7, lampY: 7, spots: [], color: 0xffc890,
    fill: { min: [-39, -1, -32], max: [39, 6.6, 32], color: 0xf4dcc2, strength: 1.15, soft: 2, ceil: 0.6 },
  },
  // Khe Vọng (Vực Đá): đèn mỏ hắt xuống cả tuyến sân, quái và vạch báo đòn đọc rõ dưới vách tối
  khe_vong: {
    roofY: 7, lampY: 7, spots: [], color: 0xffd9ae,
    fill: { min: [-40, -7, -157], max: [40, 7, 157], color: 0xe6e7e6, strength: 1.45, soft: 2, ceil: 0.6 },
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
