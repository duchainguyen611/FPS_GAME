import * as THREE from 'three';

/**
 * Quái màu than đứng trong bóng vách vẫn phải thấy rõ dáng: mỗi con nhận thêm một viền sáng ở mép (như hơi ẩm bắt ánh
 * trời) và nâng nhẹ phần tối nhất của da. Chỉ quái thường và tinh nhuệ; trùm giữ nguyên hình (vật liệu của quái là bản
 * chép riêng, không đụng vật liệu dùng chung).
 */
export const MOB_RIM = {
  /** Màu viền (tuyến tính, đã nhân độ mạnh), độ gắt của viền, phần tự sáng theo màu da. */
  color: [0.15, 0.17, 0.19], power: 3, lift: 0.34,
} as const;

const copies = new Map<THREE.Material, THREE.Material>();
function rimmed(base: THREE.Material): THREE.Material {
  let m = copies.get(base);
  if (!m) {
    copies.set(base, m = base.clone()); m.name = `${base.name}-rim`;
    m.defines = { VUCDA_RIM: 1 };   // khoá chương trình riêng, không dùng nhầm shader của vật liệu gốc; bỏ cờ bóng nhiều tầng của bản gốc (được gắn lại sau)
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
  { float rimK = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
    outgoingLight += diffuseColor.rgb * ${MOB_RIM.lift.toFixed(3)} + vec3(${MOB_RIM.color.map((v) => v.toFixed(3)).join(', ')}) * pow(rimK, ${MOB_RIM.power.toFixed(2)}); }
  #include <opaque_fragment>`);
    };
  }
  return m;
}
/** Gắn viền sáng cho một con quái vừa dựng (gọi một lần lúc dựng; các con sau dùng chung vật liệu nên không phải biên dịch lại). */
export function rimMob(root: THREE.Object3D) {
  root.traverse((o) => { const me = o as THREE.Mesh, m = me.material as THREE.Material; if (me.isMesh && !m.defines?.VUCDA_RIM && (m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshStandardMaterial)) me.material = rimmed(m); });
}
