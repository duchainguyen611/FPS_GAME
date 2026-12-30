/**
 * Shader của bộ hiệu ứng chiêu (kit.ts). Mọi lớp trộn màu kiểu đã nhân sẵn độ đậm: `rgb` cộng sáng, `a` che nền,
 * nên trong một lệnh vẽ có cả lửa (chỉ sáng) lẫn bụi, đá, bóng tối (che nền).
 */
const HEAD = /* glsl */ `
uniform float uTime; uniform sampler2D uNoise;
float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
vec2 h2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float nz(vec2 p) { return texture2D(uNoise, p).r; }
float nf(vec2 p) { return texture2D(uNoise, p).b; }
/** x: khoảng cách tới mép ô gần nhất, y: khoảng cách tới tâm ô, z: số riêng của ô. */
vec3 cells(vec2 p) {
  vec2 i = floor(p), f = fract(p), mg = vec2(0.), mr = vec2(0.); float md = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), r = g + h2(i + g) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  float e = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = mg + vec2(float(x), float(y)), r = g + h2(i + g) - f; if (dot(mr - r, mr - r) > .0001) e = min(e, dot(.5 * (mr + r), normalize(r - mr))); }
  return vec3(e, sqrt(md), h1(dot(i + mg, vec2(17.3, 91.7))));
}`;
const TAIL = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Vết trên sàn. aBox: nửa rộng, dài (dài < 0: hình tròn, nửa rộng là bán kính), nửa góc mở, bán kính trong / ngoài. aAct: loại, hạt giống, độ lan 0…1, độ đậm 0…1. */
export const DECAL_VS = /* glsl */ `
attribute vec4 aPos, aBox, aAct, aHot, aBody;
varying vec2 vP; varying vec4 vBox, vAct, vHot, vBody;
void main() {
  bool disc = aBox.y < 0.;
  vec2 q = disc ? position.xy * aBox.x : vec2(position.x * aBox.x, (position.y * .5 + .5) * aBox.y);
  vP = q; vBox = aBox; vAct = aAct; vHot = aHot; vBody = aBody;
  float c = cos(aPos.w), s = sin(aPos.w); vec2 f = vec2(-s, -c), r = vec2(c, -s);
  gl_Position = projectionMatrix * viewMatrix * vec4(aPos.x + r.x * q.x + f.x * q.y, aPos.y, aPos.z + r.y * q.x + f.y * q.y, 1.);
}`;
export const DECAL_FS = /* glsl */ `
varying vec2 vP; varying vec4 vBox, vAct, vHot, vBody;
${HEAD}
void main() {
  float kind = vAct.x, sd = vAct.y * 13.7, grow = vAct.z, k = vAct.w, t = uTime; bool disc = vBox.y < 0.;
  float r = length(vP), R = vBox.x, ang = atan(-vP.x, vP.y), rough = nz(vP * .11 + sd) - .5, e, run = 1.;
  // e: 0 ở mép vùng, 1 ở giữa; run: phần đã lan tới
  if (disc) {
    e = 1. - r / R; run = smoothstep(0., .1, grow * 1.1 - r / R + rough * .12);
    if (vBox.z < 3.14) { float a = (vBox.z - abs(ang)) * max(r, .4) / R; e = min(e, a * 1.3); }
    if (vBox.w > 0.) e = min(e, (r / R - vBox.w) * 1.4);
  } else { e = 1. - abs(vP.x) / R; e = min(e, min(vP.y, vBox.y - vP.y) / R + .12); run = smoothstep(0., .5, grow * (vBox.y + .5) - vP.y + rough * .8); }
  float in0 = smoothstep(0., .09, e + rough * .16) * run; vec3 hot = vHot.rgb, body = vBody.rgb, col = vec3(0.); float a = 0.;
  if (in0 <= .001) discard;
  if (kind < .5) {
    // Đất nứt: khe đen, lòng khe còn nóng rồi nguội dần (vHot.a)
    vec2 q = vP * 1.15 + sd + rough * .9; vec3 c = cells(q); float w = mix(.015, .13, smoothstep(0., .75, e)), line = 1. - smoothstep(w * .35, w, c.x);
    float fine = 1. - smoothstep(.0, .05, cells(q * 2.3).x); line = max(line, fine * .45 * smoothstep(.25, .7, e));
    if (!disc) { float m = abs(vP.x + (nz(vec2(vP.y * .09, sd)) - .5) * R * 1.1); line = max(line, 1. - smoothstep(R * .04, R * .2, m)); }
    a = in0 * (.34 * smoothstep(0., .6, e) * (.7 + c.z * .5) + line * .85); col = body * a * (.5 + c.z * .6) * (1. - line * .75) + hot * line * in0 * vHot.a * (.7 + .5 * nz(vP * .2 - t * .25)) * 1.35;
  } else if (kind < 1.5) {
    // Rãnh vuốt: vBody.a rãnh song song, thon hai đầu, mép cháy
    float n = max(1., vBody.a), x = vP.x / R + (nz(vec2(vP.y * .05, sd)) - .5) * .22, cell = (x * .5 + .5) * n, id = floor(cell), u = clamp((vP.y - .25 * h1(id + sd)) / (vBox.y * (.82 + .18 * h1(id + 3.))), 0., 1.);
    float w = .004 + .34 * pow(sin(3.1416 * clamp(u, .001, .999)), .55) * (.8 + .4 * h1(id + 7.)), d = abs(fract(cell) - .5) + (nf(vP * .35) - .5) * .13, core = 1. - smoothstep(w * .45, w * .75, d), rim = (1. - smoothstep(w * .7, w * 1.5, d)) - core; run *= smoothstep(0., .04, u) * (1. - smoothstep(.96, 1., u));
    a = run * (core * .92 + max(rim, 0.) * .35); float vein = smoothstep(.45, .8, nz(vP * vec2(.5, .16) - vec2(0., t * .35) + sd)); col = body * a * .35 + hot * run * vHot.a * (core * (.16 + vein * .8) + max(rim, 0.) * 1.05);
  } else if (kind < 2.5) {
    // Sàn bốc cháy: lưỡi lửa bò theo sàn, than ở dưới
    vec2 q = vP * .16 + sd; float n = nz(q + vec2(0., -t * .16)) * .6 + nz(q * 2.3 + vec2(t * .07, -t * .3)) * .4, f = smoothstep(.34, .78, n + e * .28 - .05);
    float vein = 1. - smoothstep(.0, .1, cells(vP * 1.4 + sd).x); a = in0 * (.5 + .3 * f); col = body * in0 * (f * 1.2 + vein * .5) + hot * in0 * pow(f, 2.8) * 1.15 * vHot.a;
  } else if (kind < 3.5) {
    // Băng: mảng trắng xanh, vân nứt sáng, tinh thể lấp lánh
    vec3 c = cells(vP * .95 + sd + rough); float line = 1. - smoothstep(.0, .07, c.x), fern = smoothstep(.5, .85, nf(vP * .34 + sd)), glint = step(.965, h1(floor(vP.x * 22.) + floor(vP.y * 22.) * 57.)) * (.5 + .5 * sin(t * 7. + c.z * 40.));
    a = in0 * (.42 + .3 * c.z + fern * .16); col = mix(body, hot, .25 + c.z * .35 + fern * .3) * a + hot * in0 * (line * .75 + glint * 1.1) * vHot.a;
  } else if (kind < 4.5) {
    // Vũng độc: mép sánh, bọt nổi rồi vỡ
    float edge = smoothstep(0., .12, e + rough * .3 + .03 * sin(ang * 7. + t * 1.4)); vec3 c = cells(vP * 1.7 + vec2(sin(t * .5), cos(t * .4)) * .12 + sd); float life = fract(t * .55 + c.z), b = smoothstep(.055, .0, abs(c.y - .34 * life)) * (1. - life);
    float sw = nz(vP * .13 + vec2(t * .03, -t * .02) + sd); a = edge * run * (.62 + .22 * sw); col = mix(body, hot, sw * .5) * a * .8 + hot * edge * run * vHot.a * (b * 1.5 + (1. - smoothstep(.0, .2, e)) * .65 + smoothstep(.62, .8, sw) * .4);
  } else if (kind < 5.5) {
    // Bóng của vật đang rơi: càng gần càng đậm và gọn
    float s = smoothstep(0., mix(.9, .12, grow), 1. - r / (R * mix(1.12, .86, grow))); a = s * mix(.22, .78, grow); col = body * a * .3 + hot * vHot.a * smoothstep(.16, .0, abs(1. - r / R - .06)) * .7; in0 = 1.;
  } else if (kind < 6.5) {
    // Vành xung kích chạy ra: mép trước gắt, đuôi bụi
    float q = r / R, w = (grow - q) / max(.12, .34 * grow), band = q < grow ? exp(-w * 3.2) : 0., n = nz(vec2(ang * .95, q * .6 - t * .3) + sd); if (vBox.z < 3.14 && abs(ang) > vBox.z) band = 0.;
    a = band * (.35 + .65 * n) * vBody.a; col = body * a + hot * vHot.a * band * band * (.55 + n); in0 = 1.;
  } else if (kind < 7.5) {
    // Điện bò trên sàn: vân sét đổi hình 16 lần mỗi giây
    float j = floor(t * 16.), m = 0.; vec2 q = vP * .085 + h2(vec2(j, sd)) ; for (int i = 0; i < 3; i++) { float n = nz(q * (1. + float(i) * 1.1) + float(i) * .37); m = max(m, pow(1. - abs(n * 2. - 1.), 22. - float(i) * 3.) * (1. - float(i) * .22)); }
    a = in0 * .34 * smoothstep(0., .5, e); col = body * in0 * (.05 + .45 * m) + hot * in0 * pow(m, 2.5) * 1.15 * vHot.a * smoothstep(-.05, .2, e + .1);
  } else if (kind < 8.5) {
    // Nhật thực: đĩa tối, vành rực, tàn quang lay động (vBody.a: số tia)
    float n = nz(vec2(ang * vBody.a * .16, r * .12 - t * .22)), rim = exp(-abs(e - .03) * R * 3.2), cor = smoothstep(.55, .0, e) * n;
    a = in0 * .82; col = body * a * (.16 + .5 * cor) + hot * in0 * vHot.a * (rim * 1.25 + cor * cor * .9) + hot * step(.985, h1(floor(vP.x * 9.) * 3.1 + floor(vP.y * 9.) * 71.)) * smoothstep(.1, .3, e) * (.4 + .6 * sin(t * 4. + vP.x * 9.)) * .6 * vHot.a;
  } else if (kind < 9.5) {
    // Dấu vuốt: con ngươi dọc giữa ba lưỡi móng xoáy, vành ngoài đứt quãng
    float q = r / R, px = fwidth(q) * 1.3, tw = (ang + t * .35) * .47746, sg = fract(tw + sd), m = (1. - smoothstep(.012, .02 + px, abs(q - .93))) * step(.1, sg) * step(sg, .84);
    float sw = abs(fract((ang + t * .35 - 1.9 * q) * .47746 + sd) - .5) * q * 2.0944, wd = .15 * smoothstep(.88, .46, q) * smoothstep(.38, .5, q); m = max(m, (1. - smoothstep(wd - .012 - px, wd + px, sw)) * step(.004, wd) * (.55 + .45 * smoothstep(wd * .35, wd * .8, sw)));
    vec2 ep = q * vec2(sin(ang), cos(ang)); float lid = 1. - ep.y * ep.y / .1; m = max(m, (1. - smoothstep(.012, .022 + px, abs(abs(ep.x) - .19 * lid))) * step(0., lid)); m = max(m, 1. - smoothstep(0., .012 + px, abs(ep.x) - .055 * (1. - ep.y * ep.y / .06)));
    float dr = step(fract(ang / 6.2832 + .5), grow); a = in0 * .3 * dr; run = 1.; col = body * a * .5 + hot * m * dr * vHot.a * (1.1 + .4 * sin(t * 6.));
  } else if (kind < 10.5) {
    // Nắng thiêu: tia toả từ tâm, xoay chậm
    float q = r / R, n = nz(vec2(ang * .8 + t * .05, q * .22 - t * .4)), ray = pow(.5 + .5 * cos(ang * vBody.a + t * .6), 5.); a = in0 * .25; col = hot * in0 * vHot.a * (ray * (1. - q) * 1.1 + pow(n, 2.4) * 1.3 * e + exp(-abs(e - .04) * R * 3.) * .9) + body * in0 * n * .6;
  } else {
    // Bùn, đất xới: gờ hai mép, giữa trũng ướt
    float n = nz(vP * .2 + sd), ridge = smoothstep(.0, .22, e) * (1. - smoothstep(.22, .5, e)); a = in0 * (.55 + .25 * n); col = body * a * (.55 + ridge * .9 + n * .45) + hot * vHot.a * in0 * pow(n, 5.) ;
  }
  gl_FragColor = vec4(col * k, clamp(a, 0., 1.) * k);
${TAIL}`;

/** Vệt vung theo cung. aC: tâm + bán kính; aQ: hướng mặt phẳng chém; aArc: góc đầu, góc cuối, bề dày, loại; aRun: đầu lưỡi 0…1, độ dài đuôi, độ đậm, hạt giống. */
export const SLASH_VS = /* glsl */ `
attribute vec4 aC, aQ, aArc, aRun, aHot, aBody;
varying vec2 vU; varying vec4 vArc, vRun, vHot, vBody;
void main() {
  float u = position.x, v = position.y, a = mix(aArc.x, aArc.y, u), w = aArc.z * pow(max(0., sin(3.1416 * clamp(u, .001, .999))), .45);
  vec3 p = vec3(sin(a), 0., -cos(a)) * (aC.w - v * w); p += 2. * cross(aQ.xyz, cross(aQ.xyz, p) + aQ.w * p);
  vec4 c = viewMatrix * vec4(aC.xyz + p, 1.); vU = position.xy; vArc = aArc; vRun = aRun; vRun.z *= smoothstep(.3, 1.8, -c.z); vHot = aHot; vBody = aBody; gl_Position = projectionMatrix * c;
}`;
export const SLASH_FS = /* glsl */ `
varying vec2 vU; varying vec4 vArc, vRun, vHot, vBody;
${HEAD}
void main() {
  // Khử răng cưa có thể nội suy ra ngoài mép dải mảnh: kẹp lại, số mũ của số âm sẽ thành đốm trắng loá
  float u = clamp(vU.x, 0., 1.), v = clamp(vU.y, 0., 1.), d = (vRun.x - u) / max(.05, vRun.y), kind = vArc.w; if (d < 0. || d > 1.) discard;
  float tail = pow(1. - d, 1.6) * smoothstep(0., .03, d), streak = nz(vec2(u * 1.1 + vRun.w, v * .9 + vRun.w * 3.)), fine = nf(vec2(u * .8 + vRun.w, v * 2.6)), edge = exp(-v * 9.), lip = smoothstep(.0, .05, v) * exp(-v * 26.) * 2.2;
  float m = tail * (edge + lip + (1. - v) * .5 * smoothstep(.35, .8, streak * .6 + fine * .5)), a = 0.; vec3 col;
  if (kind > .5 && kind < 1.5) { float n = nz(vec2(u * 1.6 - uTime * .7, v * .7 - uTime * .25) + vRun.w), f = smoothstep(v * .75 + d * .55, v * .75 + d * .55 + .35, n + .32); m = f * tail; col = vBody.rgb * f * tail * 1.05 + vHot.rgb * f * f * (edge + .12) * tail * 1.25; a = f * tail * .25; }
  else if (kind > 1.5 && kind < 2.5) { float j = floor(uTime * 24.), l = 0.; for (int i = 0; i < 3; i++) { float y = .12 + .28 * float(i) + (nz(vec2(u * .7 + float(i) * .3, h1(j + float(i)))) - .5) * .7; l += exp(-abs(v - y) * 60.) + .14 * exp(-abs(v - y) * 9.); } col = (vHot.rgb * l * .95 + vBody.rgb * (edge * .8 + l * .4)) * tail; }
  else if (kind > 2.5) { a = tail * (1. - v) * (.3 + .7 * smoothstep(.3, .75, streak)) * .85; col = vBody.rgb * a * (.6 + .6 * fine) + vHot.rgb * (edge * .5 + lip * .4) * tail; }
  else col = vBody.rgb * m * .9 + vHot.rgb * pow(m, 1.7) * 1.5;
  gl_FragColor = vec4(col * vRun.z, a * vRun.z);
${TAIL}`;

/** Tia nối hai điểm. aA: đầu + bề rộng; aB: cuối + độ gãy; aAct: loại, hạt giống, độ đậm, phần đã phóng tới. */
export const BOLT_VS = /* glsl */ `
attribute vec4 aA, aB, aAct, aHot, aBody; uniform float uTime;
varying vec2 vU; varying vec4 vAct, vHot, vBody; varying float vL;
float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float wob(float x, float s) { float i = floor(x), f = fract(x); return mix(h1(i + s), h1(i + 1. + s), f) - .5; }
void main() {
  float u = position.x * aAct.w, j = aAct.x < .5 ? floor(uTime * 22. + aAct.y * 7.) * 3.7 : 0., s = aAct.y * 51. + j, L = distance(aA.xyz, aB.xyz), env = pow(sin(3.1416 * clamp(position.x * .94 + .03, 0., 1.)), .6);
  vec3 dir = normalize(aB.xyz - aA.xyz + vec3(1e-4)), n1 = normalize(cross(dir, abs(dir.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), n2 = cross(dir, n1);
  float q = u * max(3., L * 1.1); vec3 off = (n1 * (wob(q, s) + .5 * wob(q * 2.7, s + 9.)) + n2 * (wob(q, s + 21.) + .5 * wob(q * 2.7, s + 33.))) * aB.w * env;
  vec4 c = viewMatrix * vec4(mix(aA.xyz, aB.xyz, u) + off, 1.); vec2 d = normalize((viewMatrix * vec4(dir, 0.)).xy + vec2(1e-4, 0.));
  // Tia đi sát mắt: kẹp bề rộng theo khoảng cách và mờ dần, không phình thành mảng trắng
  c.xy += vec2(-d.y, d.x) * position.y * min(aA.w, max(.02, -c.z * .05)); vU = vec2(position.x, position.y); vL = L; vAct = aAct; vAct.z *= smoothstep(.4, 2.4, -c.z); vHot = aHot; vBody = aBody; gl_Position = projectionMatrix * c;
}`;
export const BOLT_FS = /* glsl */ `
varying vec2 vU; varying vec4 vAct, vHot, vBody; varying float vL;
${HEAD}
void main() {
  float d = min(1., abs(vU.y)), core, halo, a = 0.; vec3 col;
  if (vAct.x < .5) { core = exp(-d * 34.); halo = exp(-d * 5.) * (1. - d); col = vHot.rgb * core * 1.9 + vBody.rgb * halo * halo * 1.1; }
  else { float n = nz(vec2(vU.x * vL * .05 - uTime * 1.3, vU.y * .22 + vAct.y)), w = .35 + .65 * n; core = exp(-d * d * 14. / w); halo = (1. - d) * (1. - d); col = vHot.rgb * core * (1.2 + n) + vBody.rgb * halo * (.5 + n * .9); a = vBody.a * halo * .6; }
  float cap = smoothstep(0., .03, vU.x) * (1. - smoothstep(.93, 1., vU.x) * .6); gl_FragColor = vec4(col * vAct.z * cap, a * vAct.z);
${TAIL}`;

/** Màn dựng đứng theo cung hoặc theo đường thẳng. aPos: chân + hướng; aBox: bán kính (hoặc dài, khi góc < 0), góc mở, cao, độ ngả ra; aAct: loại, hạt giống, độ đậm, độ cao đã mọc. */
export const WALL_VS = /* glsl */ `
attribute vec4 aPos, aBox, aAct, aHot, aBody;
varying vec3 vU; varying vec4 vAct, vHot, vBody;
void main() {
  float u = position.x, v = position.y; vec3 p; float len;
  if (aBox.y < 0.) { p = vec3(-sin(aPos.w), 0., -cos(aPos.w)) * u * aBox.x + vec3(cos(aPos.w), 0., -sin(aPos.w)) * aBox.w * v; len = aBox.x; }
  else { float a = aPos.w + (u - .5) * aBox.y, r = aBox.x + aBox.w * v; p = vec3(-sin(a), 0., -cos(a)) * r; len = aBox.x * aBox.y; }
  p.y = v * aBox.z * aAct.w; vec4 c = viewMatrix * vec4(aPos.xyz + p, 1.); vU = vec3(u, v, len); vAct = aAct; vAct.z *= smoothstep(.4, 3., length(c.xyz)); vHot = aHot; vBody = aBody; gl_Position = projectionMatrix * c;
}`;
export const WALL_FS = /* glsl */ `
varying vec3 vU; varying vec4 vAct, vHot, vBody;
${HEAD}
void main() {
  float v = clamp(vU.y, 0., 1.), x = vU.x * vU.z, kind = vAct.x, sd = vAct.y * 7.3, t = uTime, a = 0., m; vec3 col, hot = vHot.rgb, body = vBody.rgb;
  float ends = smoothstep(0., .25, x) * smoothstep(0., .25, vU.z - x);
  if (kind < .5) {
    // Lửa: lưỡi nhọn vươn lên, chân sáng
    float n = nz(vec2(x * .15 + sd, v * .42 - t * .75)) * .62 + nz(vec2(x * .37 - sd, v * .8 - t * 1.25)) * .38, f = smoothstep(v * .86 + .04, v * .86 + .34, n + .3 * (1. - v) * (1. - v)); a = f * .3; float mep = f * (1. - f) * 4.; col = body * (f * .62 + mep * .5) + hot * pow(f, 3.) * exp(-v * 3.2) * .95;
  } else if (kind < 1.5) {
    // Rào điện: ba sợi ngang nhảy, màng sáng ở chân
    float j = floor(t * 18.), l = 0.; for (int i = 0; i < 3; i++) { float y = .12 + .3 * float(i) + (nz(vec2(x * .12 + float(i) * .3, h1(j + float(i) + sd))) - .5) * .5; l += exp(-abs(v - y) * 70.) + .1 * exp(-abs(v - y) * 9.); } col = hot * l * .95 + body * (l * .5 + exp(-v * 3.5) * .45);
  } else if (kind < 2.5) {
    // Bão tuyết cuộn
    float n = nz(vec2(x * .1 + sd - t * .1, v * .3 + t * .16)), n2 = nf(vec2(x * .2 + sd, v * .7 + t * .4)); a = smoothstep(v * .8, v * .8 + .4, n * .75 + n2 * .35) * .8; col = mix(body, hot, n2) * a + hot * exp(-v * 6.) * .35;
  } else if (kind < 3.5) {
    // Hồn: sợi khói âm vươn lên, đứt thành từng ngọn
    float n = nz(vec2(x * .2 + sd + sin(v * 4. + t * 2.) * .03, v * .28 - t * .5)), f = smoothstep(v * .8 + .1, v * .8 + .42, n + .22 * (1. - v)); a = f * .32; col = body * f * .95 + hot * pow(f, 3.) * (1. - v) * .7 + hot * exp(-v * 16.) * .3;
  } else if (kind < 4.5) {
    // Đất đá dâng: che nền
    float n = nz(vec2(x * .16 + sd, v * .36 - t * .35)), n2 = nf(vec2(x * .3, v * .8 - t * .5) + sd); a = smoothstep(v * .85, v * .85 + .28, n * .7 + n2 * .35 + .06) * .92; col = body * a * (.45 + n2 * .75 + (1. - v) * .2) + hot * vHot.a * a * pow(n2, 4.) * 1.5;
  } else if (kind < 5.5) {
    // Nước, độc: màng cong, bọt ở mép
    float n = nz(vec2(x * .14 + sd, v * .3 - t * .45)), top = smoothstep(.0, .1, n * .5 + .58 - v); a = top * (.55 + .25 * n); col = mix(body, hot, pow(n, 2.) * .8) * a + hot * (smoothstep(.12, .0, abs(n * .5 + .58 - v - .05)) * .9 + exp(-v * 8.) * .3);
  } else {
    // Màn sáng: tia dọc mảnh
    float n = nz(vec2(x * .2 + sd, .2 + t * .05)), n2 = nf(vec2(x * .5 - t * .06, sd)); m = (1. - v) * (1. - v) * (.35 + .9 * smoothstep(.4, .8, n * .6 + n2 * .5)); col = body * m * .95 + hot * m * m * .6 + hot * exp(-v * 22.) * .45;
  }
  gl_FragColor = vec4(col * vAct.z * ends, clamp(a, 0., 1.) * vAct.z * ends);
${TAIL}`;

/** Hình luôn quay về người nhìn. aPos: tâm + cỡ; aAct: loại, hạt giống, độ đậm, góc xoay; aDir: hướng bay (đuôi kéo ngược lại), độ kéo dài. */
export const SPRITE_VS = /* glsl */ `
attribute vec4 aPos, aAct, aDir, aHot, aBody;
varying vec2 vU; varying vec4 vAct, vHot, vBody;
void main() {
  vec4 c = viewMatrix * vec4(aPos.xyz, 1.); vec2 d = (viewMatrix * vec4(aDir.xyz, 0.)).xy; float L = length(d), a = aAct.w; vec2 q = position.xy; q.y *= 1. + aDir.w;
  mat2 M = L > .001 ? mat2(d.y / L, -d.x / L, d.x / L, d.y / L) : mat2(cos(a), sin(a), -sin(a), cos(a));
  c.xy += M * q * aPos.w; vU = position.xy; vAct = aAct; vHot = aHot; vBody = aBody; float near = smoothstep(.35, 1.6 + min(aPos.w * 1.8, 2.6), -c.z); vAct.z *= near; gl_Position = projectionMatrix * c;
}`;
export const SPRITE_FS = /* glsl */ `
varying vec2 vU; varying vec4 vAct, vHot, vBody;
${HEAD}
void main() {
  float kind = vAct.x, sd = vAct.y * 9.1, r = length(vU), a = 0., an = atan(vU.y, vU.x), t = uTime; vec3 col = vec3(0.), hot = vHot.rgb, body = vBody.rgb;
  if (kind < .5) { if (r > 1.) discard; float g = pow(1. - r, 2.4); col = body * g + hot * pow(1. - r, 7.) * 1.8; }
  else if (kind < 1.5) { if (r > 1.) discard; float s = exp(-abs(vU.x * vU.y) * 90.) * pow(1. - r, 1.5), g = pow(1. - r, 5.); col = hot * (s * 1.3 + g * 1.6) + body * pow(1. - r, 2.) * .5; }
  else if (kind < 2.5) {
    // Hồn ma: đầu tròn, đuôi lửa, hai hốc mắt và miệng tối. +Y là hướng bay
    vec2 q = vU; float wave = sin(q.y * 6. - t * 9. + sd) * .12 * smoothstep(.3, -1., q.y); q.x += wave; vec2 h = q - vec2(0., .42); float head = 1. - smoothstep(.34, .46, length(h * vec2(1., .92))), w = .4 * smoothstep(-1., .45, q.y), body0 = (1. - smoothstep(w * .5, w + .02, abs(q.x))) * step(q.y, .45) * smoothstep(-1., -.2, q.y), n = nz(vec2(q.x * .3 + sd, q.y * .25 - t * .5));
    float m = max(head, body0 * smoothstep(.25, .7, n + .35 + q.y * .3)), eye = smoothstep(.095, .06, length((vec2(abs(h.x), h.y) - vec2(.16, .03)) * vec2(1., .72))), mouth = smoothstep(.1, .06, length((h - vec2(0., -.21)) * vec2(1., .6)));
    float dark = max(eye, mouth); a = m * .45 + dark * m * .5; col = (body * m * .9 + hot * m * pow(max(0., 1. - length(h) * 1.5), 1.5) * .8 + hot * head * smoothstep(.28, .44, length(h)) * .7) * (1. - dark);
  } else if (kind < 3.5) {
    // Mặt trời: đĩa lửa, lưỡi quầng quanh rìa
    float c = 1. - smoothstep(.56, .6, r), n = nz(vec2(an * .48 + sd, r * .5 - t * .25)), cor = smoothstep(1., .55, r + (.5 - n) * .5) * step(.56, r); a = c * .7; col = body * cor * 1.3 + hot * cor * cor * .8 + c * (body * (.5 + n) + hot * smoothstep(.4, .8, nz(vU * .35 + t * .03)) * 1.2) + hot * exp(-abs(r - .58) * 26.);
  } else if (kind < 4.5) {
    // Lưỡi liềm trăng: mép trong tối
    float c = 1. - smoothstep(.9, .93, r), cut = smoothstep(.76, .84, length(vU - vec2(.34, 0.))), m = c * cut; a = m * .7; col = body * m * .8 + hot * m * (.5 + .7 * smoothstep(.6, .9, r)) + body * pow(max(0., 1. - abs(r - .9) * 3.), 3.) * cut * .5;
  } else if (kind < 5.5) { float b = exp(-abs(r - .86) * 22.) + .3 * exp(-abs(r - .8) * 7.) * step(r, .9), n = nz(vec2(an * .48 + sd, t * .2)); if (r > 1.) discard; col = (hot * b + body * b * .8) * (.5 + n); }
  else if (kind < 6.5) {
    // Nhật thực: đĩa đen, vành kim cương
    float c = 1. - smoothstep(.55, .565, r), n = nz(vec2(an * .64 + sd, r * .35 - t * .12)), cor = pow(max(0., 1. - (r - .55) / .45), 3.) * step(.55, r); a = c * .97; col = (hot * (exp(-abs(r - .565) * 60.) * 2.4 + cor * n * 1.4) + body * cor * (.4 + n)) + hot * pow(max(0., 1. - length(vU - vec2(.4, .4)) * 2.6), 4.) * 2.;
  } else if (kind < 7.5) {
    // Bọt: màng mỏng, đốm phản quang
    float m = 1. - smoothstep(.9, .95, r), rim = pow(r, 5.) * m; a = m * .22 + rim * .3; col = mix(body, hot, .3) * a + hot * (rim * .8 + smoothstep(.16, .06, length(vU - vec2(-.36, .4))) * 1.1);
  } else {
    // Bùa giấy: mảnh vàng, nét chú đỏ cháy sáng
    vec2 q = abs(vU) * vec2(2.3, 1.05); float m = step(q.x, 1.) * step(q.y, 1.), ink = step(abs(vU.x), .035) * step(abs(vU.y), .7) + step(abs(abs(vU.y) - .42), .04) * step(abs(vU.x), .24) + step(abs(vU.y), .04) * step(abs(vU.x), .3) + step(abs(length(vU - vec2(0., .66)) - .12), .035); a = m * .95; col = body * m * (.75 + .25 * nz(vU * .3)) * (1. - min(1., ink)) + hot * min(1., ink) * m * 1.5; if (m < .5) discard;
  }
  gl_FragColor = vec4(col * vAct.z, clamp(a, 0., 1.) * vAct.z);
${TAIL}`;

/** Tia lửa bay tự do: chỉ ghi bộ nhớ lúc sinh. aPos: gốc + lúc sinh; aVel: vận tốc + tuổi thọ; aTint: màu + bề rộng; aAct: trọng lực, cản gió, độ kéo dài, độ cao sàn. */
export const SPARK_VS = /* glsl */ `
attribute vec4 aPos, aVel, aTint, aAct; uniform float uTime; varying vec2 vU; varying vec4 vTint;
vec3 at(float t) { vec3 p = aPos.xyz + aVel.xyz * (1. - exp(-aAct.y * t)) / aAct.y; p.y -= .5 * aAct.x * t * t; float d = p.y - aAct.w; if (d < 0.) p.y = aAct.w + min(.35, -d * .25); return p; }
void main() {
  float t = uTime - aPos.w, k = t / aVel.w; if (k <= 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec4 a = viewMatrix * vec4(at(t), 1.), b = viewMatrix * vec4(at(max(0., t - aAct.z)), 1.); vec2 d = a.xy - b.xy; float L = length(d); d = L > .0001 ? d / L : vec2(0., 1.);
  float w = aTint.w * (1. - k * .6); vec4 c = mix(b, a, position.y * .5 + .5); c.xy += vec2(-d.y, d.x) * position.x * w + d * position.y * w; vU = position.xy; vTint = vec4(aTint.rgb, (1. - k * k) * smoothstep(.5, 2., -c.z)); gl_Position = projectionMatrix * c;
}`;
export const SPARK_FS = /* glsl */ `
varying vec2 vU; varying vec4 vTint;
void main() {
  float d = max(0., 1. - abs(vU.x)) * (1. - pow(abs(vU.y), 3.)), c = pow(d, 5.); gl_FragColor = vec4((vTint.rgb * d * d + mix(vTint.rgb, vec3(1.), .35) * c * 1.1) * vTint.a, 0.);
${TAIL}`;
