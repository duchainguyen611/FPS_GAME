import { HAT_MIN, noiKhoi } from '../vucDa/species/matNet';

/**
 * Mặt da, giáp, vải của quái vật và Chiến Giáp Đại Dịch (ghép vào vật liệu ở creature.ts): vân mượt có chiều sâu theo ánh sáng thay cho hạt vuông,
 * mỗi chất một kiểu theo độ nhám và kim loại ghi trên đỉnh. Huy hiệu của Chiến Giáp vẽ bằng công thức nên nhìn sát vẫn nét.
 * Mức đồ họa Thấp (TONE_MAPPING) bỏ phần nổi khối.
 */
const EMBLEM = /* glsl */ `
// Thanh thon từ a (nửa bề ngang ra) tới b (rb, 0 là nhọn): lưỡi kiếm, cánh, cán
float thanh(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * t) - mix(ra, rb, t); }
const vec2 SET[7] = vec2[7](vec2(0.34, 0.86), vec2(-0.04, 0.86), vec2(-0.36, -0.02), vec2(-0.08, -0.02), vec2(-0.24, -0.88), vec2(0.38, 0.22), vec2(0.1, 0.22));
float tiaSet(vec2 p) { float d = dot(p - SET[0], p - SET[0]), s = 1.0; for (int i = 0, j = 6; i < 7; j = i, i++) { vec2 e = SET[j] - SET[i], w = p - SET[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0); d = min(d, dot(b, b)); bvec3 c = bvec3(p.y >= SET[i].y, p.y < SET[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; } return s * sqrt(d); }
// Huy hiệu tại p (mép đĩa là 1): x phần khảm kim loại, y phần sáng, z độ cao. 1 kiếm có cánh, 2 hai kiếm bắt chéo, 3 tia sét giữa cặp sừng
vec3 emblem(vec2 p, int k) { float aa = 0.7 * max(length(dFdx(p)), length(dFdy(p))) + 0.004, kim, sang;
  if (k == 1) { vec2 q = vec2(abs(p.x), p.y); sang = thanh(q, vec2(0.0, 0.2), vec2(0.0, -0.88), 0.125, 0.0);
    float f1 = thanh(q, vec2(0.24, 0.2), vec2(0.84, 0.46), 0.125, 0.0), f2 = thanh(q, vec2(0.24, 0.0), vec2(0.82, 0.12), 0.11, 0.0), f3 = thanh(q, vec2(0.22, -0.2), vec2(0.66, -0.2), 0.095, 0.0);
    kim = min(f1, min(max(f2, 0.035 - f1), max(f3, 0.035 - min(f1, f2)))); kim = max(kim, 0.045 - sang);
    kim = min(kim, min(min(thanh(q, vec2(0.0, 0.3), vec2(0.33, 0.37), 0.075, 0.035), thanh(q, vec2(0.0, 0.34), vec2(0.0, 0.64), 0.055, 0.05)), length(q - vec2(0.0, 0.74)) - 0.095)); sang = max(sang, 0.03 - kim); }
  else if (k == 2) { float c = 0.788, s = 0.616; vec2 u = vec2(c * p.x - s * p.y, s * p.x + c * p.y), v = vec2(c * p.x + s * p.y, c * p.y - s * p.x);
    float l1 = thanh(u, vec2(0.0, -0.24), vec2(0.0, 0.9), 0.12, 0.0), l2 = thanh(v, vec2(0.0, -0.24), vec2(0.0, 0.9), 0.12, 0.0);
    float c1 = min(thanh(u, vec2(-0.2, -0.3), vec2(0.2, -0.3), 0.05, 0.05), thanh(u, vec2(0.0, -0.36), vec2(0.0, -0.76), 0.055, 0.065)), c2 = min(thanh(v, vec2(-0.2, -0.3), vec2(0.2, -0.3), 0.05, 0.05), thanh(v, vec2(0.0, -0.36), vec2(0.0, -0.76), 0.055, 0.065));
    float g = min(l1, c1); sang = min(l1, max(l2, 0.04 - g)); kim = min(c1, max(c2, 0.04 - g)); sang = max(sang, 0.025 - kim); }
  else { sang = tiaSet(p); kim = max(length(p - vec2(0.0, 0.02)) - 0.86, 0.78 - length(p - vec2(0.0, 0.34))); kim = max(kim, 0.06 - sang); }
  float vien = abs(length(p) - 0.955) - 0.022, m = min(kim, vien);
  return vec3(1.0 - smoothstep(-aa, aa, m), 1.0 - smoothstep(-aa, aa, sang), smoothstep(0.0, 0.07, -min(kim, sang))); }`;

export const BEAST_SKIN = {
  head: /* glsl */ `${HAT_MIN}
${EMBLEM}
const vec3 SEAL_CORE[3] = vec3[3](vec3(1.0, 0.62, 0.2), vec3(0.24, 0.95, 0.8), vec3(1.0, 0.56, 0.12));`,
  /** Sau khi có `beastTint`, `beastGlow`: chất mặt, huy hiệu, loang màu. */
  color: /* glsl */ `float kimLoai = smoothstep(0.3, 0.55, vSurf.y), vaiMem = (1.0 - kimLoai) * smoothstep(0.76, 0.84, vSurf.x), toiSang = 1.0 - smoothstep(0.02, 0.2, beastGlow), sealInk = 0.0, sealCao = 0.0;
float ganMat = 1.0 - smoothstep(0.0012, 0.0036, length(fwidth(vRest)));
float loang = may(vRest * 17.0) * 0.45 + may(vRest * 67.0) * 0.55 - 0.5;
if (vSeal.z > 0.5) { float r = length(vSeal.xy); if (r < 1.0) { int k = int(vSeal.z + 0.01); vec3 h = emblem(vSeal.xy, k), vang = k == 2 ? vec3(0.42, 0.55, 0.56) : vec3(0.66, 0.4, 0.1); float mep = 1.0 - smoothstep(0.97, 1.0, r);
  // Trên vải: thêu một màu chỉ. Trên giáp: nền tối, khảm kim loại, phần lưỡi và tia sét tự sáng
  if (fract(vSeal.z + 0.01) > 0.25) beastTint = mix(beastTint, vang, max(h.x, h.y) * mep);
  else { float phu = max(h.x, h.y); sealInk = mep * (1.0 - phu); beastTint = mix(beastTint, mix(beastTint * 0.035, min(beastTint * 1.35, vec3(1.0)), h.x), mep); beastTint = mix(beastTint, SEAL_CORE[clamp(k - 1, 0, 2)], h.y); beastGlow = max(beastGlow, h.y * 0.75); toiSang *= 1.0 - h.y; }
  sealCao = h.z * mep; } }
beastTint *= 1.0 + loang * mix(0.13, 0.1, kimLoai) * toiSang;`,
  /** Nổi khối: da có lỗ chân lông và nếp nhỏ (chỗ bóng, sừng thì không, kẻo lấm tấm), giáp có vết búa nông, vải hơi sần. */
  relief: noiKhoi(
    'ganMat * (sealCao * 0.0007 + toiSang * (kimLoai * 0.0003 * may(vRest * 21.0) + (1.0 - kimLoai) * (1.0 - vaiMem) * mix(0.3, 1.0, smoothstep(0.32, 0.62, vSurf.x)) * 0.0005 * may(vRest * 52.0) + vaiMem * 0.0005 * may(vRest * 90.0)))',
    'toiSang * (1.0 - smoothstep(0.1, 0.3, vSurf.y)) * (1.0 - vaiMem) * smoothstep(0.35, 0.47, vSurf.x)', { tan: 210, cao: 0.00022, gan: 0.001, xa: 0.0022 }).replace('vStone', 'vRest'),
  /** Chỗ bóng chỗ mờ; giáp lấm tấm mờ rất nhẹ. */
  rough: /* glsl */ `#ifndef TONE_MAPPING
roughnessFactor = clamp(roughnessFactor + (may(vRest * 5.5) - 0.5) * 0.26 + kimLoai * 0.1 * may(vRest * 38.0) + sealInk * 0.6, 0.16, 1.0);
#endif`,
  /** Loang rất nhẹ sau cùng, giữ độ tương phản của bản cũ; nền huy hiệu tối hẳn để hình nổi rõ từ xa. */
  light: /* glsl */ `outgoingLight *= (1.0 + loang * 0.07 * toiSang) * (1.0 - 0.7 * sealInk);`,
};
