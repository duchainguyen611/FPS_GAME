import * as THREE from 'three';

/**
 * Sơn mô hình súng (3D, cả góc nhìn thứ nhất lẫn thứ ba): mỗi khẩu tô theo con vật / đồ vật trong tên.
 * Icon ở menu mua được chụp từ chính mô hình đã sơn (weaponIcons.ts colorIconUrl) nên luôn giống súng cầm tay. Mô hình tô màu theo đỉnh, chia phần theo vật liệu
 * (metal = thân kim loại / khóa nòng súng lục, poly = báng, tay cầm, ốp nhựa, wood = gỗ, glass = kính / băng trong)
 * và mesh băng đạn (tên có "mag") / tay bơm súng săn ("pump"). Mỗi phần có màu đích; độ sáng từng đỉnh giữ chênh lệch so với trung bình phần đó
 * nên các chi tiết sáng tối gốc vẫn còn. Phần không ghi màu thì giữ nguyên.
 */
export type PaintRole = 'metal' | 'poly' | 'wood' | 'glass' | 'mag' | 'pump' | 'barrels' | 'gold' | 'gem';
export type GunPaint = Partial<Record<PaintRole, string>>;

export const GUN_PAINT: Record<string, GunPaint> = {
  // Súng trường
  ak47: { wood: '#e8892c', mag: '#4a4f58' },                        // Cọp Vằn: gỗ cam
  m4a4: { metal: '#68798d', poly: '#46413a', mag: '#403932' },      // Gấu Ngựa: thép xanh xám, báng nâu đậm
  m4a1s: { poly: '#d9b77a', metal: '#7a5a38', mag: '#5d4a34' },     // Mèo Rừng: cát, kim loại nâu
  galil: { poly: '#9aa3ad', metal: '#7d858f', mag: '#5d6670' },     // Sói Xám: xám, bụng trắng (hoa văn)
  famas: { poly: '#e2552f', mag: '#b8a690' },                      // Cáo Lửa: cam đỏ
  sg553: { poly: '#a8754a', metal: '#5a3c22', mag: '#e8d6b0' },     // Chim Cắt: nâu, băng kem
  aug: { poly: '#4f9bd9', metal: '#24364a', mag: '#eaf3fb' },       // Ó Biển: xanh biển, băng trắng
  ssg08: { poly: '#2f4f8a', metal: '#c8d0da' },                     // Én Bạc: báng xanh đậm, thân bạc
  awp: { poly: '#8a5a32', metal: '#3a2e24', mag: '#e0b040' },       // Diều Hâu: nâu, băng vàng
  g3sg1: { poly: '#34333e', metal: '#5d5368', mag: '#3d3547' },      // Quạ Đen: xám tím sẫm
  scar20: { poly: '#c0aa80', metal: '#625d4d', mag: '#51483b' },    // Kền Kền: cát và xám nâu
  // Tiểu liên
  ump45: { poly: '#7a5a3a', metal: '#4a3422', mag: '#d9a441' },     // Cà Cuống: nâu sẫm, hổ phách
  mp7: { poly: '#c8a070', metal: '#6e4a2a', mag: '#6e4a2a' },       // Chim Sẻ: nâu sẻ
  bizon: { poly: '#7e7a84', mag: '#e89aa8' },                       // Chuột Chũi: xám đất, băng xoắn hồng
  mp5sd: { poly: '#6a5a9a', metal: '#8a7ac8', mag: '#3e3460' },     // Dơi Muỗi: tím
  p90: { poly: '#8a6a4a', metal: '#4a3826', glass: '#8fd3ff' },     // Nhím Rừng: nâu, băng trong xanh
  mp9: { poly: '#f08a24', metal: '#a04a10', mag: '#a04a10' },       // Cánh Cam: cam ánh kim
  mac10: { metal: '#d99a36', poly: '#443727', mag: '#443727' },     // Ong Bắp Cày: hổ phách và nâu đậm
  // Súng của các chế độ giải trí: mỗi khẩu một màu chính rõ + một màu đậm làm nền + một điểm nhấn, không sọc / đốm tương phản cho khỏi rối mắt; tên là con vật, đồ vật có thật.
  // Người dùng 2026-12-29: bản sặc sỡ bị chê lòe loẹt, bản tông xám sau đó bị chê nhạt nhòa → giữ ở mức giữa này
  scar_l: { metal: '#73673f', poly: '#454831', mag: '#303224' },  // Kỳ Đà: vàng đất, báng xanh rêu, viền bụng vàng sáng
  scar_h: { metal: '#75687c', poly: '#544a5c', mag: '#2f2a33' },  // Hà Mã: da xám tím, bụng hồng
  xm8: { poly: '#4a728d', metal: '#314554', mag: '#314554', glass: '#8fdcf0' }, // Cá Heo: xanh biển, bụng sáng
  ktr08: { metal: '#395d46', poly: '#31503d', mag: '#8a463e' },   // Gõ Kiến: xanh rừng, băng đạn đỏ như mào chim
  ar70: { metal: '#4d7434', poly: '#5f8838', mag: '#2f3f26' },    // Nhái Bén: lưng xanh non, bụng vàng kem, vệt mắt đen
  barrett: { metal: '#a5260f', poly: '#2b2a2d', mag: '#232427' }, // Dung Nham: đỏ lửa (người dùng 2026-12-29: "3z vẽ sao cho đỏ lửa"), dòng cam vàng chảy từ đầu thân về báng, tay cầm và băng đen
  m200: { poly: '#75818a', metal: '#747e87', mag: '#40464c' },    // Sếu Đầu Đỏ: trắng xám lông sếu, khoen đỏ
  kar98k: { wood: '#b28e58', metal: '#3d4045', mag: '#3d4045' },  // Hươu Cao Cổ: mảng nâu đỏ viền kem
  vsk94: { poly: '#48395f', metal: '#584882', mag: '#2c2538' },   // Mèo Mun: đen tím, mắt hổ phách
  kriss: { poly: '#884539', metal: '#372d2b', mag: '#2a2524' },   // Kiến Lửa: đỏ lửa, bụng đen
  kriss_dual: { poly: '#6b4a80', metal: '#453858', mag: '#31293d' }, // Cua Đá: mai tím, khoen cam như càng cua
  kriss_mk5: { poly: '#35363a', metal: '#915839', mag: '#27282b', glass: '#ffa040' }, // Than Hồng: than đen, mảng và khe hồng cam
  thompson: { wood: '#a35a22', metal: '#1f5f86', mag: '#1c4562' },  // Bói Cá: lưng xanh lam, bụng cam, khoang trắng ở cổ
  gatling: { metal: '#705e3f', poly: '#43392b', mag: '#443c30', barrels: '#63676b' }, // Thần Công: đồng thau, cụm nòng thép
  m240b: { metal: '#686a34', poly: '#5b5d30', mag: '#33321f' },   // Trăn Gấm: vàng ô liu, một hàng quả trám nâu đen viền vàng, dây đạn đồng
  m240_tesla: { metal: '#2c5285', poly: '#223d63', mag: '#28425f', glass: '#5fdcff' }, // Lươn Điện: xanh dương đậm, ống điện sáng
  rpk: { wood: '#80413b', metal: '#34424f', mag: '#283139' },     // Gà Chọi: gỗ đỏ, thép xanh đen
  // Súng lò rèn của Vượt ải (Ấn Kim Cương): hoạ tiết tự nghĩ ra theo việc súng làm, không gợi vật, sử, truyền thuyết có thật (người dùng 2026-12-29); viền kim loại quý + một phần tự sáng
  forge_crossbow: { wood: '#3d1212', poly: '#111012', metal: '#26272a', mag: '#2a1213', gold: '#8c7766', gem: '#7a3c08' },   // Nỏ Năm Tên: giáp đỏ than trên thép đen, rãnh sáng vàng cam
  forge_cannon: { metal: '#3a2618', wood: '#26201d', poly: '#17181b', mag: '#33231a', gold: '#8d6c48', gem: '#7a2106' },     // Pháo Rung Núi: đồng tối nứt nẻ, đai thép đen, lõi nung đỏ cam
  forge_flame: { wood: '#1d1a1a', poly: '#141213', metal: '#6a2810', mag: '#34150c', gold: '#8f6244', gem: '#7c2404' },      // Họng Lửa: than đen, lưỡi lửa cam cháy, khe nung đỏ rực
  forge_drum: { metal: '#122422', wood: '#24292b', poly: '#0f1112', mag: '#122422', gold: '#74868c', gem: '#0a5a68' },       // Rền Vang: lục đậm trên thép đen, mép bạc, vạch sóng sáng xanh lơ
  forge_ray: { poly: '#101d3c', metal: '#8795aa', wood: '#141a28', mag: '#16264a', gold: '#8db4d8', gem: '#0d4a74' },        // Tia Xuyên Mây: xanh thẫm và trắng lạnh, mép xanh nhạt, lõi pha lê
  // Súng săn
  nova: { poly: '#d35d4c', pump: '#d35d4c' },                       // Búa Tạ: báng + tay bơm đỏ
  sawedoff: { wood: '#a8733f', metal: '#59616a' },                  // Cuốc Chim: gỗ nâu, thép xám
  xm1014: { poly: '#4fc8e0', metal: '#23707f' },                    // Gió Lốc: xanh lơ
  mag7: { poly: '#2c3e74', metal: '#3a3f58', pump: '#2c3e74', mag: '#34508f' }, // Sấm Sét: xanh mây giông, tia chớp vàng (hoa văn)
  // Súng máy
  m249: { poly: '#8c8478', metal: '#4a4540', mag: '#5a6b3a' },      // Voi Rừng: xám da voi, hộp đạn xanh rừng
  negev: { poly: '#3a2a20', metal: '#5a4434', mag: '#d8cfb8' },     // Bò Tót: nâu đen, hộp đạn trắng ngà (vớ trắng bò tót)
  // Súng lục (metal = khóa nòng, poly = báng)
  glock18: { poly: '#e0463a' },                                     // Chào Mào: báng đỏ
  usp_s: { metal: '#829ab5', poly: '#29374b', mag: '#29374b' },      // Cú Mèo: thép xanh xám, báng xanh đậm
  r8: { metal: '#9ca8b6', poly: '#58432f' },                        // Cối Xay: thép bạc và báng nâu
  p250: { metal: '#c9dcf5', poly: '#8fbf5a' },                      // Chích Bông: thân sáng, đầu vàng (hoa văn), báng xanh lá
  cz75: { metal: '#6aa0d8', poly: '#ff8a3a' },                      // Tắc Kè: xanh lam, báng cam
  tec9: { metal: '#f0c93a', poly: '#2a2a2a' },                      // Ong Ruồi: vàng, đen
  deagle: { metal: '#c0483a', poly: '#2a2a2a' },                    // Bọ Cạp: đỏ sẫm, đen
  p2000: { metal: '#e8e8e8', poly: '#2a2a2a' },                     // Sáo Sậu: trắng, đen
  dual_berettas: { metal: '#7fcf5a', poly: '#c27a3e' },             // Bọ Ngựa: xanh lá, báng gỗ
  five_seven: { metal: '#5fd0e8', poly: '#2c7f92' },                // Chuồn Chuồn: xanh lơ
  // Lựu (theo tên file mô hình; metal = thân, poly = đai giữa) — cùng màu icon lựu ở menu mua (weaponIcons.ts GEAR_SVG)
  luu_no: { metal: '#7f9440' },                                     // lựu nổ: xanh rêu, lưới (hoa văn)
  luu_khoi: { metal: '#9aa1aa', poly: '#5d636b' },                  // lựu khói: xám, đai xám đậm
  luu_chop: { metal: '#eef1f4', poly: '#ffd23f' },                  // lựu chớp: trắng, đai vàng
  luu_chay: { metal: '#c2621f', poly: '#7a3a12' },                  // lựu cháy: cam, đai nâu
  luu_moi: { metal: '#d6b47a', poly: '#8a6a3a' },                   // lựu mồi: vàng nâu, đai nâu
};

/** Độ đậm của chi tiết sáng tối gốc khi sơn lại (1 = giữ nguyên chênh lệch độ sáng). */
const DETAIL = 1.2;
/** Đỉnh có màu sẵn rõ trên kim loại / kính (chấm vàng trên khóa nòng, lăng kính…) thì giữ; phần khác (gỗ, nhựa màu, đai lựu, băng đạn) sơn lại hết. */
const KEEP_SAT = 0.3;

const _c = new THREE.Color(), _t = new THREE.Color(), _hsl = { h: 0, s: 0, l: 0 }, _thsl = { h: 0, s: 0, l: 0 };

/** Phần của mesh: băng đạn theo tên mesh / node cha, còn lại theo tên vật liệu. */
export function paintRole(mesh: THREE.Object3D, material: string): PaintRole | null {
  if (material === 'gold' || material === 'gem') return material;
  for (let p: THREE.Object3D | null = mesh; p; p = p.parent) if (/mag/i.test(p.name)) return 'mag';
  if (/barrels/i.test(mesh.name)) return 'barrels';      // cụm nòng quay (Thần Công)
  if (/bolt|pin|detail/i.test(mesh.name)) return null;   // khóa nòng, vòng chốt lựu, lỗ của lựu mồi: giữ nguyên
  if (/pump/i.test(mesh.name)) return 'pump';
  return material === 'metal' || material === 'poly' || material === 'wood' || material === 'glass' ? material : null;
}

/** Súng dựng thêm cho chế độ giải trí: chi tiết nhỏ nhiều đỉnh kéo lệch trung bình theo đỉnh nên mặt lớn sáng hơn màu ghi → tính theo diện tích mặt. */
const BY_AREA = new Set<GunPaint>(['barrett', 'm200', 'kar98k', 'vsk94', 'scar_l', 'scar_h', 'xm8', 'ktr08', 'ar70', 'kriss', 'kriss_dual', 'kriss_mk5', 'thompson', 'gatling', 'm240b', 'm240_tesla', 'rpk',
  'forge_crossbow', 'forge_cannon', 'forge_flame', 'forge_drum', 'forge_ray'].map((id) => GUN_PAINT[id]));
/** Diện tích mặt chia cho từng đỉnh. */
function areaPerVertex(g: THREE.BufferGeometry): Float32Array {
  const p = g.getAttribute('position'), ix = g.index, n = ix ? ix.count : p.count, w = new Float32Array(p.count);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i + 2 < n; i += 3) {
    const x = ix ? ix.getX(i) : i, y = ix ? ix.getX(i + 1) : i + 1, z = ix ? ix.getX(i + 2) : i + 2;
    a.fromBufferAttribute(p, x); b.fromBufferAttribute(p, y).sub(a); c.fromBufferAttribute(p, z).sub(a);
    const s = b.cross(c).length(); w[x] += s; w[y] += s; w[z] += s;
  }
  return w;
}

/** Sơn lại màu đỉnh của một mô hình súng theo bảng `paint`. Hình khối dùng chung chỉ sơn một lần. Tay (fp_arms) bỏ qua. */
export function paintGun(root: THREE.Object3D, paint: GunPaint | undefined, done = new Set<THREE.BufferGeometry>()) {
  if (!paint) return;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.name.startsWith('fp_arms') || done.has(m.geometry)) return;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material;
    const role = paintRole(m, mat.name);
    const hex = role ? paint[role] : undefined;
    const col = m.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (!hex || !col) return;
    done.add(m.geometry);
    _t.set(hex).getHSL(_thsl, THREE.SRGBColorSpace);
    const keepColored = role === 'metal' || role === 'glass';
    const area = BY_AREA.has(paint) ? areaPerVertex(m.geometry) : null;
    let sum = 0, n = 0;
    for (let i = 0; i < col.count; i++) {
      _c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).getHSL(_hsl, THREE.SRGBColorSpace);
      if (keepColored && _hsl.s > KEEP_SAT) continue;
      const w = area ? area[i] : 1;
      sum += _hsl.l * w; n += w;
    }
    if (!n) return;
    // Bản dựng lại (_v2) mang trung bình sáng của bản gốc (extras.paintMean, ghi bằng tools/weapon-rebuild/matchpaint.mjs):
    // mặt nào lấy màu mẫu từ gốc sẽ được tô đúng như gốc dù tỉ lệ số đỉnh đã khác.
    const ref = m.geometry.userData.paintMean as number | undefined;
    const mean = typeof ref === 'number' ? ref : sum / n;
    for (let i = 0; i < col.count; i++) {
      _c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).getHSL(_hsl, THREE.SRGBColorSpace);
      if (keepColored && _hsl.s > KEEP_SAT) continue;
      const l = Math.min(0.95, Math.max(0.04, _thsl.l + (_hsl.l - mean) * DETAIL));
      _c.setHSL(_thsl.h, _thsl.s, l, THREE.SRGBColorSpace);
      col.setXYZ(i, _c.r, _c.g, _c.b);
    }
    col.needsUpdate = true;
  });
}

// ───────────── Hoa văn (sọc, đốm, dải màu theo vùng) ─────────────

/**
 * Hoa văn vẽ trong shader theo toạ độ của đỉnh trên thân súng (trước khung xương, nên dính theo súng khi cử động):
 * +z hướng nòng, +y lên trên, đơn vị mét. Mỗi luật tô `color` lên phần `on` ở nơi `mask` (biểu thức GLSL theo `p`) ≈ 1.
 * Mô hình là các khối lớn, tô theo đỉnh không vẽ được sọc / đốm, nên cần shader.
 */
export interface GunPattern { on: PaintRole; color: string; mask: string }
const f = (n: number) => n.toFixed(4);
/** Sọc ngang dọc thân (theo z), nghiêng theo y nếu `tilt` ≠ 0; `duty` = tỉ lệ bề rộng sọc. */
const stripes = (period: number, duty: number, tilt = 0) => `step(fract((p.z + p.y * ${f(tilt)}) / ${f(period)}), ${f(duty)})`;
const below = (y: number) => `step(p.y, ${f(y)})`;
const above = (y: number) => `step(${f(y)}, p.y)`;
const zBelow = (z: number) => `step(p.z, ${f(z)})`;
const zAbove = (z: number) => `step(${f(z)}, p.z)`;
/** Đường kẻ ngang ở độ cao y, nửa bề dày w. */
const lineY = (y: number, w: number) => `step(abs(p.y - ${f(y)}), ${f(w)})`;
/** Đốm tròn rải ngẫu nhiên (cố định) trong lưới ô `cell`, bán kính r (theo ô), `fill` = tỉ lệ ô có đốm. */
const spots = (cell: number, r: number, fill = 0.65) => `gunSpots(p, ${f(cell)}, ${f(r)}, ${f(fill)})`;
/** Vân gỗ: thớ mảnh chạy dọc báng, hơi lượn; `period` = khoảng cách thớ. */
const grain = (period: number, duty: number) => `step(fract((p.y + 0.0035 * sin(p.z * 34.0) + 0.0015 * sin(p.z * 91.0)) / ${f(period)}), ${f(duty)})`;
/** Ngọn lửa liếm về phía báng: từ mép z0, dài tối đa `len`, `rows` = số ngọn trên mỗi mét chiều cao; mỗi ngọn dài ngắn khác nhau, hơi lượn. */
const flames = (z0: number, len: number, rows: number) => `step(${f(z0)} - ${f(len)} * pow(1.0 - abs(fract(p.y * ${f(rows)} + 0.22 * sin(p.z * 26.0)) * 2.0 - 1.0), 1.6) * (0.62 + 0.38 * sin(floor(p.y * ${f(rows)} + 0.22 * sin(p.z * 26.0)) * 2.4 + 1.0)), p.z)`;
/** Một hàng quả trám dọc súng: cách nhau `step` theo z, tâm ở độ cao y, nửa đường chéo r. */
const diamonds = (step: number, y: number, r: number) => `step(abs(fract(p.z / ${f(step)}) - 0.5) * ${f(step)} * 0.80 + abs(p.y - ${f(y)}), ${f(r)})`;
/** Chấm tròn tại (z, y). */
const dot = (z: number, y: number, r: number) => `step(length(vec2(p.z - ${f(z)}, p.y - ${f(y)})), ${f(r)})`;
const and = (...m: string[]) => m.map((x) => `(${x})`).join(' * ');
/** Ánh sáng hắt từ rãnh gấp khúc trên hông lên giáp hai bên; đường gồm các điểm [z, y], tắt dần tới bán kính r. */
const near = (path: number[][], r: number) => path.slice(1).map((b, i) => `gunNear(p, vec2(${f(path[i][0])}, ${f(path[i][1])}), vec2(${f(b[0])}, ${f(b[1])}), ${f(r)})`).reduce((x, y) => `max(${x}, ${y})`);

export const GUN_PATTERN: Record<string, GunPattern[]> = {
  ak47: [{ on: 'wood', color: '#1e1e1e', mask: stripes(0.07, 0.33, 0.7) }],                                 // sọc hổ
  m4a1s: [{ on: 'poly', color: '#5a3c22', mask: spots(0.035, 0.3) }, { on: 'metal', color: '#d9b77a', mask: spots(0.04, 0.22, 0.5) }], // đốm báo
  galil: [{ on: 'poly', color: '#e6ebf0', mask: below(0.025) },                                          // bụng trắng: ốp tay
    { on: 'metal', color: '#e6ebf0', mask: and(zAbove(-0.06), zBelow(0.25), below(0.03)) }],             // và thân
  famas: [{ on: 'poly', color: '#c4b29c', mask: zBelow(-0.2) }],                                          // chóp đuôi cáo trắng
  sg553: [{ on: 'poly', color: '#e8d6b0', mask: below(-0.04) }],                                          // bụng kem
  aug: [{ on: 'poly', color: '#eaf3fb', mask: below(-0.03) }],                                           // bụng trắng
  ssg08: [{ on: 'poly', color: '#d6dde6', mask: lineY(-0.02, 0.006) }],                                   // vệt bạc dọc báng
  awp: [{ on: 'poly', color: '#e0b040', mask: below(-0.095) }],                                           // viền vàng dưới báng
  ump45: [{ on: 'poly', color: '#d9a441', mask: lineY(0.05, 0.008) }],                                  // sọc hổ phách
  mp7: [{ on: 'poly', color: '#f0e2c8', mask: and(above(0.015), below(0.042)) }, { on: 'metal', color: '#c8a070', mask: spots(0.03, 0.22, 0.5) }], // ngực kem, chấm sẻ
  bizon: [{ on: 'mag', color: '#b86a7a', mask: stripes(0.035, 0.22) }],                                  // vòng xoắn băng đạn
  mp5sd: [{ on: 'metal', color: '#c8b8f0', mask: and(zAbove(0.24), stripes(0.09, 0.16)) }],              // sọc sáng trên nòng Dơi Muỗi
  p90: [                                                                                                   // gai nhím đen trắng trên lưng
    { on: 'poly', color: '#1e1a16', mask: and(above(0.07), stripes(0.028, 0.5)) },
    { on: 'poly', color: '#f2ece0', mask: and(above(0.07), `1.0 - ${stripes(0.028, 0.5)}`) },
  ],
  // Súng của các chế độ giải trí: chỉ một chi tiết nhấn hoặc vân cùng tông, không sọc / đốm tương phản
  scar_l: [{ on: 'metal', color: '#a8904a', mask: and(zAbove(-0.10), zBelow(0.35), below(0.0465)) },                    // viền bụng vàng sáng
    { on: 'metal', color: '#2c2d2b', mask: `max(${above(0.0965)}, ${zAbove(0.352)})` }],                             // ray, kính, nòng thép đen
  scar_h: [{ on: 'metal', color: '#2c2b2b', mask: `max(${above(0.0965)}, ${zAbove(0.402)})` },                       // ray, nòng thép đen
    { on: 'metal', color: '#bd7f88', mask: and(zAbove(-0.10), zBelow(0.40), below(0.0465)) }],                         // bụng hồng
  xm8: [{ on: 'poly', color: '#9db3bd', mask: and(zAbove(-0.095), 'step(p.y, 0.030)', 'max(step(0.0015, p.y), step(0.045, p.z))') }],   // bụng sáng
  ktr08: [{ on: 'mag', color: '#6d2e27', mask: lineY(-0.115, 0.004) },
    { on: 'metal', color: '#2b2e2c', mask: `max(${above(0.0905)}, ${zAbove(0.441)})` }],                             // ray, kính, nòng thép đen
  ar70: [{ on: 'metal', color: '#26301f', mask: zAbove(0.4425) },                                                    // nòng thép đen
    { on: 'metal', color: '#c9b77c', mask: and(zAbove(-0.10), zBelow(0.428), below(0.030)) },                         // bụng vàng kem
    { on: 'metal', color: '#af8b3d', mask: and(zAbove(0.428), zBelow(0.4425)) }],                             // vành đồng cuối ốp
  barrett: [{ on: 'metal', color: '#d1641a', mask: flames(0.40, 0.52, 30) }, { on: 'metal', color: '#e0a030', mask: flames(0.44, 0.36, 30) },   // ngọn lửa cam, lõi vàng, từ đầu thân liếm về báng
    { on: 'metal', color: '#2c3035', mask: `max(${above(0.1003)}, ${zAbove(0.4385)})` },                       // ray, kính, nòng thép đen
    { on: 'metal', color: '#b89e61', mask: zAbove(0.894) }],                                                          // hãm nòng màu sừng
  m200: [{ on: 'metal', color: '#40464c', mask: zAbove(0.741) }, { on: 'metal', color: '#a5372c', mask: `max(${zAbove(0.7685)}, ${and(zAbove(0.062), zBelow(0.082), above(0.098))})` }],   // đầu nòng đỏ như đầu sếu, khoen đỏ trên ống ngắm
  kar98k: [{ on: 'wood', color: '#7c4a24', mask: 'gunPatches(p, 0.034, 0.10)' }],                                      // mảng nâu như da hươu cao cổ
  vsk94: [{ on: 'metal', color: '#2d273c', mask: zAbove(0.31) }, { on: 'metal', color: '#ce982b', mask: dot(0.138, 0.030, 0.0065) }],                  // ống giảm thanh sẫm, mắt mèo
  kriss: [{ on: 'poly', color: '#6f2e24', mask: and(above(0.052), zAbove(-0.09)) }],                                                   // nửa trên đậm hơn
  kriss_dual: [{ on: 'poly', color: '#b76b36', mask: and(zAbove(0.168), zBelow(0.186)) }],                         // khoen cam như càng cua
  kriss_mk5: [{ on: 'metal', color: '#2b2c2f', mask: above(0.0860) }],                                                 // ray, kính đen
  thompson: [{ on: 'wood', color: '#8f4c1c', mask: grain(0.016, 0.2) },                                          // vân gỗ
    { on: 'metal', color: '#d9d2bf', mask: `max(${and(zAbove(0.200), zBelow(0.2142))}, ${and(zAbove(0.485), zBelow(0.499))})` }],   // hai khoang trắng ở mũi thân và bù giật
  gatling: [{ on: 'metal', color: '#c1983c', mask: `max(${and(zAbove(0.075), zBelow(0.112))}, ${zAbove(0.399)})` }],   // hai đai đồng sáng
  m240b: [{ on: 'mag', color: '#a07d42', mask: and(above(0.0512), 'step(p.x, 0.0102)') },                           // dây đạn đồng (thuộc hộp đạn)
    ...(['metal', 'poly'] as const).flatMap((on) => [{ on, color: '#c49a3e', mask: and(zAbove(-0.364), zBelow(0.482), diamonds(0.066, 0.036, 0.0245)) }, { on, color: '#2f2618', mask: and(zAbove(-0.364), zBelow(0.482), diamonds(0.066, 0.036, 0.0185)) }]),   // hàng quả trám viền vàng
    { on: 'metal', color: '#2e2b24', mask: zAbove(0.486) }],                                                          // nòng, chân chống thép đen
  m240_tesla: [{ on: 'metal', color: '#9e6c40', mask: and(zAbove(0.29), zBelow(0.78), above(0.097)) }],             // cuộn dây đồng
  rpk: [{ on: 'wood', color: '#7f3730', mask: grain(0.016, 0.2) }],                                                // vân gỗ
  forge_crossbow: [{ on: 'wood', color: '#571a17', mask: and('step(fract((p.z + abs(p.y - 0.036) * 1.3) / 0.062), 0.36)', 'step(0.0140, abs(p.x))') },     // mũi vát hai sắc chỉ về nòng
    { on: 'wood', color: '#8a3f10', mask: `0.7 * ${near([[-0.068, 0.040], [0.030, 0.040], [0.056, 0.027], [0.132, 0.027], [0.166, 0.042], [0.300, 0.042], [0.340, 0.050], [0.402, 0.053]], 0.0085)}` }],
  forge_cannon: [{ on: 'metal', color: '#7a2a0c', mask: '0.85 * (1.0 - smoothstep(-0.0060, -0.0022, length(vec2(p.x, p.y - 0.078)) - mix(0.0465, 0.0384, clamp((p.z + 0.048) / 0.53, 0.0, 1.0)))) * step(-0.05, p.z)' }],          // vách khe nứt ửng đỏ
  forge_flame: [{ on: 'metal', color: '#a8481a', mask: 'smoothstep(-0.08, 0.20, p.z) * step(p.z, 0.21) * 0.85' },     // lưỡi lửa sáng dần về nòng
    { on: 'wood', color: '#3a1a10', mask: 'smoothstep(0.02, 0.21, p.z) * 0.8' }],                                     // than ửng dần về miệng lò
  forge_drum: [{ on: 'metal', color: '#1c3b37', mask: and(stripes(0.085, 0.42, 0.7), 'step(0.0150, abs(p.x))') },     // mảng vát hai sắc trên giáp
    { on: 'metal', color: '#12707a', mask: `0.75 * ${near([[-0.068, 0.043], [-0.036, 0.043], [-0.021, 0.056], [-0.002, 0.027], [0.019, 0.062], [0.042, 0.022], [0.062, 0.055], [0.078, 0.043], [0.128, 0.043], [0.138, 0.035], [0.206, 0.035]], 0.0085)}` }],     // ánh sáng hắt từ rãnh lên giáp
  forge_ray: [{ on: 'poly', color: '#1a3162', mask: and(stripes(0.080, 0.42, 0.9), 'step(0.0130, abs(p.x))') },     // mảng vát hai sắc xanh
    { on: 'metal', color: '#56657f', mask: '0.8 * smoothstep(0.05, -0.30, p.z)' }],     // giáp trắng sẫm dần về báng
  mp9: [{ on: 'metal', color: '#ffd08a', mask: lineY(0.06, 0.005) }],                                    // ánh kim
  nova: [{ on: 'pump', color: '#7a2f27', mask: stripes(0.03, 0.3) }],                                     // rãnh tay bơm
  xm1014: [{ on: 'poly', color: '#eafcff', mask: `step(abs(p.y - 0.015 * sin(p.z * 50.0)), 0.005)` }],    // vệt gió
  mag7: [{ on: 'poly', color: '#ffd23f', mask: `step(abs(p.y - (abs(fract(p.z * 14.0) - 0.5) - 0.25) * 0.05), 0.005)` },  // tia chớp gấp khúc
    { on: 'mag', color: '#ffd23f', mask: `step(abs(p.y - (abs(fract(p.z * 14.0) - 0.5) - 0.25) * 0.05), 0.005)` }],
  m249: [{ on: 'poly', color: '#a39a8c', mask: stripes(0.02, 0.25) },                                    // nếp nhăn da voi
    { on: 'metal', color: '#efe6d2', mask: below(-0.03) }],                                               // ngà voi dưới thân
  negev: [{ on: 'poly', color: '#c79a5a', mask: above(0.03) }],                                          // lưng nâu vàng bò tót
  glock18: [{ on: 'metal', color: '#e0463a', mask: and(zAbove(0.02), zBelow(0.06), above(0.042)) },      // má đỏ
    { on: 'metal', color: '#1e1e1e', mask: and(zBelow(0.005), above(0.058)) }],                           // mào đen
  p250: [{ on: 'metal', color: '#f2c94c', mask: and(zAbove(0.11), above(0.035)) }],                       // đầu vàng
  cz75: [{ on: 'metal', color: '#ff8a3a', mask: and(spots(0.026, 0.32, 0.8), above(0.038)) }],               // chấm cam
  tec9: [{ on: 'metal', color: '#1e1e1e', mask: and(zBelow(0.18), stripes(0.035, 0.35)) },               // sọc ong
    { on: 'metal', color: '#7d90aa', mask: zAbove(0.19) },                                                // ốp nòng xám
    { on: 'metal', color: '#3a3f48', mask: and(zAbove(0.19), stripes(0.018, 0.35), lineY(0.05, 0.008)) }], // lỗ ốp nòng
  deagle: [{ on: 'metal', color: '#7a2a22', mask: and(zBelow(0.03), above(0.045), stripes(0.01, 0.4)) }], // rãnh sau
  usp_s: [{ on: 'metal', color: '#e8b75b', mask: dot(0.125, 0.060, 0.009) }],                               // mắt hổ phách
  p2000: [{ on: 'metal', color: '#ffd23f', mask: dot(0.115, 0.055, 0.011) }],                               // mắt vàng
  five_seven: [{ on: 'metal', color: '#dcfaff', mask: and(zAbove(0.0), zBelow(0.12), above(0.06)) }],      // cánh trong
  // Lựu: nắp trên (phần thân nhô trên y = 0.06) theo màu nắp của icon
  luu_no: [{ on: 'metal', color: '#4d5a22', mask: and(below(0.06),                                         // lưới múi
      `max(step(abs(fract(p.y / 0.022) - 0.5), 0.09), step(abs(fract(atan(p.x, p.z) / 0.7854) - 0.5), 0.07))`) },
    { on: 'metal', color: '#9aa07a', mask: above(0.06) }],
  // Ký hiệu (khói, sét, lửa) vẽ quanh thân dưới đai (3 lần quanh thân: cầm xoay hướng nào cũng thấy)
  luu_khoi: [{ on: 'metal', color: '#c3c8ce', mask: above(0.06) },
    { on: 'metal', color: '#eef0f2', mask: 'gunPuffs(gunNadeUV(p, -0.028))' }],                           // làn khói
  luu_chop: [{ on: 'metal', color: '#b9bec4', mask: above(0.06) },
    { on: 'metal', color: '#ffb800', mask: 'gunBolt(gunNadeUV(p, -0.028))' }],                            // tia sét
  luu_chay: [{ on: 'metal', color: '#8a5a3a', mask: above(0.06) },
    { on: 'metal', color: '#ff7a1a', mask: 'gunFlame(gunNadeUV(p, -0.028), 1.0)' },                       // ngọn lửa
    { on: 'metal', color: '#ffd23f', mask: 'gunFlame(gunNadeUV(p, -0.031), 0.55)' }],
  luu_moi: [{ on: 'metal', color: '#a88b5c', mask: above(0.06) }],                                   // lỗ đen: decoyLook ở assets.ts
};

const GLSL_HELPERS = `
varying vec3 vGunP;
// Toạ độ phẳng (mét) trên mặt trụ thân lựu (trục y): x theo chu vi, 3 bản quanh thân, bản giữa quay về phía -x; y tính từ yc
vec2 gunNadeUV(vec3 p, float yc) {
  float seg = 6.2832 / 3.0;
  float u = atan(p.x, p.z) + 1.5708;
  return vec2((fract(u / seg + 0.5) - 0.5) * seg * length(p.xz), p.y - yc);
}
float gunNear(vec3 p, vec2 a, vec2 b, float r) {   // độ hắt sáng quanh đoạn rãnh a-b trên hông (toạ độ z, y): 1 ở rãnh, 0 ở cách r
  vec2 pa = p.zy - a, ba = b - a; float k = 1.0 - min(1.0, length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) / r);
  return k * k * step(0.0130, abs(p.x));
}
float gunSeg(vec2 q, vec2 a, vec2 b, float w) {
  vec2 pa = q - a, ba = b - a;
  return step(length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)), w);
}
float gunBolt(vec2 q) {
  return max(max(gunSeg(q, vec2(0.006, 0.017), vec2(-0.004, 0.001), 0.0026), gunSeg(q, vec2(-0.004, 0.001), vec2(0.004, -0.001), 0.0026)),
             gunSeg(q, vec2(0.004, -0.001), vec2(-0.006, -0.017), 0.0026));
}
float gunPuffs(vec2 q) {
  return max(max(step(length(q - vec2(-0.006, -0.004)), 0.0075), step(length(q - vec2(0.006, -0.006)), 0.0065)), step(length(q - vec2(0.0, 0.007)), 0.007));
}
float gunFlame(vec2 q, float s) {
  q /= s;
  float bulb = step(length(q - vec2(0.0, -0.008)), 0.009);
  float tip = step(-0.008, q.y) * step(q.y, 0.016) * step(abs(q.x), 0.009 * (0.016 - q.y) / 0.024);
  return max(bulb, tip);
}
float gunPatches(vec3 p, float cell, float gap) {   // mảng đa giác như da hươu cao cổ: 1 trong mảng, 0 ở khe giữa hai mảng
  vec2 q = vec2(p.z, p.y) / cell, i = floor(q); float a = 9.0, b = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 c = i + vec2(float(x), float(y)), h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    float d = length(c + 0.2 + 0.6 * h - q); if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return step(gap, b - a);
}
float gunSpots(vec3 p, float cell, float r, float fill) {
  vec3 c = floor(p / cell), q = fract(p / cell) - 0.5;
  float h = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  vec3 o = (vec3(fract(h * 7.0), fract(h * 13.0), fract(h * 17.0)) - 0.5) * 0.35;
  return step(length(q - o), r) * step(1.0 - fill, h);
}`;

/** Bản sao vật liệu có hoa văn (mã shader là phần khoá chương trình riêng của khẩu + phần). */
function patternMaterial(mt: THREE.Material, rules: GunPattern[], key: string): THREE.Material {
  const c = mt.clone();
  const lin = new THREE.Color();
  const body = rules.map((r) => {
    lin.set(r.color);
    return `m = clamp(${r.mask}, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${f(lin.r)}, ${f(lin.g)}, ${f(lin.b)}), m);`;
  }).join('\n');
  c.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGunP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGunP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_HELPERS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 p = vGunP; float m;\n${body}\n}`);
  };
  c.customProgramCacheKey = () => `gunPattern:${key}`;
  // Khoá chương trình cả qua define (customProgramCacheKey có thể bị hook khác ghi đè)
  c.defines = { ...c.defines, GUN_PATTERN: key.replace(/[^A-Za-z0-9_]/g, '_') };
  return c;
}

/** Gắn hoa văn `rules` cho mô hình súng: mesh thuộc phần có luật dùng bản sao vật liệu đã chèn shader. Tay bỏ qua. */
export function patternGun(root: THREE.Object3D, gun: string, rules: GunPattern[] | undefined) {
  if (!rules?.length) return;
  const made = new Map<string, THREE.Material>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.name.startsWith('fp_arms') || Array.isArray(m.material)) return;
    const role = paintRole(m, m.material.name);
    const mine = role ? rules.filter((r) => r.on === role) : [];
    if (!mine.length) return;
    const k = `${m.material.uuid}:${role}`;
    let pm = made.get(k);
    if (!pm) made.set(k, (pm = patternMaterial(m.material, mine, `${gun}_${role}`)));
    m.material = pm;
  });
}

/** Phần phát sáng nhẹ (không cần ánh sáng cảnh): ống phóng điện, khe sáng. Chỉ khẩu có chi tiết kính trang trí. */
export const GUN_GLOW: Record<string, { on: PaintRole; color: string; k: number }> = {
  m240_tesla: { on: 'glass', color: '#2fb4e0', k: 0.55 },
  kriss_mk5: { on: 'glass', color: '#ff7a1e', k: 0.5 },
  forge_crossbow: { on: 'gem', color: '#ff9812', k: 1.3 },     // năm rãnh tên, dây nỏ, rãnh dọc thân
  forge_cannon: { on: 'gem', color: '#ff2a06', k: 1.7 },     // lõi nung trong khe nứt, khoá đai, đáy nòng
  forge_flame: { on: 'gem', color: '#ff6c0c', k: 1.5 },     // viền lưỡi lửa, khe tản nhiệt, lõi đốt
  forge_drum: { on: 'gem', color: '#12d6e6', k: 1.3 },     // vạch sóng, lõi buồng cộng hưởng, vòng băng
  forge_ray: { on: 'gem', color: '#1a6cff', k: 2.0 },     // lõi pha lê, mép ray, rãnh dọc thân
};
/** Cho phần `on` của khẩu tự phát sáng (bản sao vật liệu, gọi sau paintGun / patternGun). */
export function glowGun(root: THREE.Object3D, gun: string) {
  const g = GUN_GLOW[gun];
  if (!g) return;
  const made = new Map<string, THREE.Material>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.name.startsWith('fp_arms') || Array.isArray(m.material)) return;
    if (m.material.name !== g.on) return;
    let c = made.get(m.material.uuid) as THREE.MeshStandardMaterial | undefined;
    if (!c) {
      c = (m.material as THREE.MeshStandardMaterial).clone();
      c.emissive = new THREE.Color(g.color); c.emissiveIntensity = g.k;
      made.set(m.material.uuid, c);
    }
    m.material = c;
  });
}
