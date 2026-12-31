/**
 * Mặt da sạch của quái con (dùng trong shader của khungA và khungB): nhiễu mượt thay cho hạt vuông, vân có chiều sâu thật theo ánh sáng.
 * Mức đồ họa Thấp nén tông ngay trong shader (TONE_MAPPING) nên nhận ra được: bỏ phần gồ ghề, chỉ một lượt nhiễu.
 */
export const HAT_MIN = /* glsl */ `float grain(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float may(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
        return mix(mix(mix(grain(i), grain(i + e.yxx), f.x), mix(grain(i + e.xyx), grain(i + e.yyx), f.x), f.y), mix(mix(grain(i + e.xxy), grain(i + e.yxy), f.x), mix(grain(i + e.xyy), grain(i + e.yyy), f.x), f.y), f.z); }
      float may2(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); vec3 e = vec3(0.0, 1.0, 4.0);
        return mix(mix(grain(vec3(i, 4.0)), grain(vec3(i + e.yx, 4.0)), f.x), mix(grain(vec3(i + e.xy, 4.0)), grain(vec3(i + e.yy, 4.0)), f.x), f.y); }
      float cang(float x) { return clamp((x - 0.5) * 1.6 + 0.5, 0.0, 1.0); }`;

/** Độ loang nhẹ của da −0,5…0,5 → biến `patina`. */
export const DOI_DA = /* glsl */ `#ifdef TONE_MAPPING
      float patina = may(vStone * 11.0) - 0.5;
      #else
      float patina = may(vStone * 11.0) * 0.62 + may(vStone * 34.0) * 0.38 - 0.5;
      #endif`;

/** Vết sứt, xước của đá và sắt 0…1 → biến `sut`: mép rõ nhưng cong tự nhiên, không phải ô vuông. */
export const VET_SUT = /* glsl */ `float sut = smoothstep(0.6, 0.66, may(vStone * 23.0) * 0.62 + may(vStone * 71.0) * 0.38) + 0.5 * smoothstep(0.7, 0.8, may(vec3(vStone.x * 9.0, vStone.y * 90.0, vStone.z * 9.0)));`;

/** Mặt đá của quái con tạc bằng đá: hốc sứt, sần, đốm khoáng → biến `hoc`, `san` 0…1; `DA_CAO` là độ cao (m), `DA_MAU` là độ sáng. */
export const DA_VAN = /* glsl */ `float hoc = smoothstep(0.28, 0.62, may(vStone * 12.0)), san = cang(may(vStone * 41.0));`;
export const DA_CAO = '0.009 * hoc + 0.0026 * san', DA_MAU = '(0.68 + 0.25 * hoc + 0.25 * san)';

/**
 * Cho vân nổi khối: nghiêng pháp tuyến theo độ dốc trên màn hình của độ cao `cao` (m), rồi thêm vân da mảnh cỡ nửa phân (`da` 0…1), tự mờ khi mỗi điểm ảnh rộng hơn vân.
 * `o`: số vân mỗi mét, độ sâu (m), khoảng mờ dần theo cỡ điểm ảnh (m); boss to hơn quái con nên vân thưa và sâu hơn.
 * Trả về đoạn shader đặt sau normal_fragment_maps.
 */
export const noiKhoi = (cao: string, da: string, o = { tan: 170, cao: 0.00032, gan: 0.0016, xa: 0.0045 }) => /* glsl */ `#ifndef TONE_MAPPING
      { vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), px = max(length(sx), length(sy)), ro = (1.0 - smoothstep(${o.gan}, ${o.xa}, px)) * (${da});
        float h = ${cao}; if (ro > 0.01) { float lo = may(vStone * ${o.tan.toFixed(1)}); lo = smoothstep(0.05, 0.7, lo); h += lo * ${o.cao} * ro; diffuseColor.rgb *= 1.0 - (1.0 - lo) * 0.12 * ro; }
        vec2 g = clamp(vec2(dFdx(h), dFdy(h)), -0.6 * px, 0.6 * px); normal = normalize(abs(det) * normal + sign(det) * (g.x * r1 + g.y * r2)); }
      #endif`;

/** Chỗ bóng chỗ mờ như mồ hôi, dầu mỡ thật; không mặt nào bóng đều như nhựa. Đặt sau roughnessmap_fragment. */
export const NHAM_KHONG_DEU = /* glsl */ `#ifndef TONE_MAPPING
      roughnessFactor = clamp(roughnessFactor + (may(vStone * 4.3) - 0.5) * 0.4, 0.2, 1.0);
      #endif`;
