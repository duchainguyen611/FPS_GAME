// Nhập bản đồ .glb KHÔNG có hộp va chạm dựng sẵn (không có node col_*, không có nav_grid) — vd. Đà Nẵng:
// dựng hộp va chạm từ chính hình (tam giác) của mô hình, ghi phần dữ liệu chơi ra src/world/maps/<map>.json
// cùng định dạng với scripts/import-map.mjs, và ghi bản .glb đã dời gốc (tâm bản đồ về (0, 0), mọi mặt sàn trên y = 0).
//
//   node scripts/import-mesh-map.mjs da_nang
//
// Cách dựng va chạm (lưới khối RES m):
//  1. Mỗi tam giác của vật có va chạm được rải điểm dày, đánh dấu khối chứa điểm (lùi 1 mm vào phía trong mặt
//     theo pháp tuyến: mặt sàn hướng lên → khối ngay dưới mặt sàn, đứng lên đúng mặt sàn).
//  2. Cột có mặt sàn (node sàn: Floor_*, Stairs…): mọi khối dưới mặt sàn thấp nhất là đặc (nền).
//     Cột không có mặt sàn: trong nhà / ngoài rìa → đặc từ đáy tới khối cao nhất có hình (nhà, mái); không có hình
//     gì thì là tường vô hình (chặn người, không chặn đạn / tầm nhìn).
//  3. Không khí loang từ lớp trên cùng xuống qua các khối rỗng; khối rỗng không loang tới (trong ruột vật kín) → đặc.
//  4. Gộp các khối đặc cùng loại thành hộp lớn (gộp tham lam theo x, z rồi y).
import { readFileSync, writeFileSync } from 'node:fs';
import { fitBoxes, SoupGrid } from './lib/boxFit.mjs';
import { TriGrid, signShifts, poleNudges, flagFixes, flagBox, signDupes, DN_FIX } from './lib/dnFix.mjs';
import { flagFrame } from '../src/world/meshFlags.ts';

/** Cấu hình từng bản đồ nhập theo cách này. */
const MAPS = {
  da_nang: {
    src: 'public/assets/map/DaNang.glb',
    glb: 'public/assets/map/map_da_nang.glb',
    json: 'src/world/maps/daNang.json',
    root: 'DaNang',
    /** Dời gốc: tâm vùng chơi (x 8…154, z 0…136) về (0, 0); nâng 4 m để lòng kênh (−2,5 m) và đáy thấp nhất (−3,6 m) nằm trên y = 0. */
    offset: [-80, 4, -68],
    /** Lưới đi lại / radar: ô 4 m, 40 × 40 ô từ −80. */
    cell: 4, grid: 40, origin: -80,
    /** Khối đo va chạm (m) và chiều cao xét (m, sau khi dời). */
    res: 0.25, height: 32,
    /** Đỉnh khối trong nhà / mái làm tròn lên bậc này (m). */
    roofStep: 1,
    /** Phần trên tầm với ở cột có sàn: trên sàn thấp nhất ít nhất `min` m và trên sàn cao nhất `clear` m. */
    reach: { min: 6.5, clear: 2.5 },
    /** Bỏ hẳn (không va chạm): bồn nước trên nóc nhà (không lên được mái), cảnh nền xa, dây điện, dây lồng đèn, cờ, biển hiệu, mặt nước. */
    skip: [/\/WaterTank_[^/]*$/, /\/Backdrop(\/|$)/, /\/Landmarks_DaNang(\/|$)/, /\/Lanterns_And_Flags(\/|$)/, /\/Overhead_Cables$/, /\/Water_Surface$/, /\/Signage(\/|$)/],
    /** Chỉ giữ phần thấp (thân cây: tán lá không chặn đạn) — cao tối đa (m, gốc chưa dời) trên chân cây. */
    trunk: [[/\/(Palm|Palm_A)_\d+/, 3.2]],
    /**
     * Node mặt sàn đi lại được. Rooftop_Route: mặt cầu Cầu Mái đoạn bắc qua kênh (y 8, z −4…8) nằm ngay trong mesh của
     * node cha, không phải Floor_* → không có sàn thì cột bị đổ đặc từ đất lên mái, cầu thành tường chắn ngang.
     */
    floor: [/\/Floor_[^/]*$/, /\/Stairs$/, /\/BacKenh_[^/]*$/, /\/Rooftop_Route$/],
    /** Loại vật theo tên (cái đầu tiên khớp); còn lại là tường / nhà. */
    kinds: [
      [/Railings_And_Balustrades|Fishing_Nets/, 'railing'],   // cột gạch đỡ ban công (Balcony_Support) là tường: chặn đạn
      [/Crate|Barrel|ThungChai|FishBoxes|BaoGao|ThungXop|ChumMam|Sandbags|StoneBox|CauRong_HangHoa|DN_Che/, 'crate'],
      [/Motorbike|Moto_/, 'vehicle'],
      [/Auto_Street/, 'vehicle'],
      [/Stall|Eatery|Kiosk|QuayBanhMi|QuayNuocMia|SapHang|SapMuc|KeHang|XeDay|Shop_Merchandise|Ghe_ChoHang/, 'stall'],
      [/PottedPlant|LowWall|Fountain|Marble_NonNuoc/, 'planter'],
    ],
    /** Điểm mốc: tên trong .glb → tên của game. */
    sites: { A: 'BOMBSITE_A_Trigger', B: 'BOMBSITE_B_Trigger' },
    /** Dời khu đặt bom (m, [x, z]) so với tấm lát khu trong mô hình: kéo hai khu vào phía giữa map. */
    siteShift: { A: [-3, 0], B: [3, 0] },
    /**
     * Đổi vật liệu phần hình (va chạm không đổi): tấm lát khu bom tô đỏ (plant_zone) trên sân Tháp Chăm và sàn chợ Hàn
     * → cùng vật liệu sàn quanh đó. Khu bom chỉ còn viền sơn đỏ và chữ do game vẽ (sitePaint.ts).
     */
    retint: [
      { node: 'Floor_a', from: 'plant_zone', to: 'paving' },
      { node: 'Floor_b', from: 'plant_zone', to: 'hall_floor' },
    ],
    spawns: { T: 'SPAWN_Attackers_', CT: 'SPAWN_Defenders_' },
    buy: { T: 'AREA_Spawn_Tấn_công', CT: 'AREA_Spawn_Phòng_thủ' },
    /**
     * Dời vật (m, toạ độ thế giới; cả hình lẫn va chạm): xe máy đỗ chắn đầu đông Hẻm B — khe với xe nước mía chỉ ~1 m
     * chéo, thành khối va chạm còn < 0,8 m (thân người) → người chơi kẹt. Dời ra bãi trống phía nam.
     */
    nudge: {
      Motorbike_13: [0, 0, 0.8],
      // Thúng chai: đáy lòng thúng (1,76 m) sát mặt nước kênh (1,75 m) → mặt nước tràn đầy lòng thúng, trông như thúng
      // cắm vào tấm phẳng (người dùng 2026-12-13). Nâng 0,15 m cho thúng nổi hẳn.
      ...Object.fromEntries(['ThungChai_Canal_1', 'ThungChai_Canal_3', 'ThungChai_0', 'ThungChai_1', 'ThungChai_2', 'ThungChai_3',
        'ThungChai_BenCa_0', 'ThungChai_BenCa_1', 'ThungChai_BenCa_2', 'ThungChai_BenCa_3'].map((n) => [n, [0, 0.15, 0]])),
      // Ghe (vỏ hở): đáy y 1,55 dưới mặt nước 1,75 → nước phẳng tràn lòng ghe (người dùng 2026-12-13). Nâng 0,3 m như thúng.
      ...Object.fromEntries(['Ghe_Canal_0', 'Ghe_Canal_2', 'Ghe_Canal_4', 'Ghe_BenCa_0', 'Ghe_BenCa_1', 'Ghe_BenCa_2'].map((n) => [n, [0, 0.3, 0]])),
    },
    /**
     * Bỏ hẳn vật (cả hình lẫn va chạm; tên node đầy đủ). Quả tròn khổng lồ treo ngang tầm mắt ở chỗ xuất phát hai phe
     * (Auto_Street_20 bên Công, Auto_Street_30 bên Thủ) — người dùng 2026-12-13 bảo xoá.
     */
    remove: [/\/Auto_Street_(20|30)$/,
      // Tượng Quan Âm + chùa Linh Ứng dính chung một khối, Cầu Vàng tay chưa giống: game dựng lại ở
      // src/world/daNangScenery.ts (người dùng 2026-12-13)
      /\/Landmarks_DaNang\/(QuanAm_LinhUng|Chua_LinhUng_Thap|BaNa_CauVang)$/,
      // Ba lồng đèn treo trên đoạn dây xuyên vào trong nhà 2 tầng Sân Chợ (đoạn dây bỏ ở C.drop, người dùng 2026-12-13)
      /\/Pho_Long_Den_Strings\/Lantern_S_0(69|70|71)$/,
      // Xe máy đỏ đỗ ở chân cầu thang trong nhà 2 tầng Sân Chợ (chắn đợt dưới của thang chữ L): người dùng bảo xoá (2026-12-13)
      /\/Motorbike_16$/],
    /**
     * Bỏ tam giác nằm gọn trong hộp ([x0, x1, y0, y1, z0, z1], toạ độ đã dời; cả hình lẫn va chạm). Lan can đá bờ kênh
     * ở ba lối xuống bến (bậc BenA x 49…52, Sân Chợ / Chợ Cá x −46,8…−44): mô hình khoét lan can chừa lối bằng cách xoá
     * nửa tam giác → đoạn thanh vịn sát lối còn mỗi mặt nửa tam giác, thành mũi nhọn chĩa qua lối bậc (người dùng
     * 2026-12-13, ảnh lan can ở bến). Bỏ hẳn đoạn vỡ (thanh vịn + song chắn) tới mép lối.
     */
    drop: [
      // Bạt + biển hiệu ngay trên hai quầy đặc sản (src/world/maps/mapProps.ts): quầy che mặt tiền, người dùng bảo bỏ
      // (2026-12-20). Quán Nước Mía (mặt đông x −18) và quán Chả Bò (mặt đông x −6).
      ...['signs', 'canopy_red', 'canopy_green'].map((material) => ({ node: 'TubeHouses_1_2', material, boxes: [[-18.3, -16.4, 6.3, 7.7, 15.9, 18.1]] })),
      ...['signs', 'canopy_red', 'canopy_green'].map((material) => ({ node: 'TubeHouses_2_1', material, boxes: [[-6.2, -4.4, 6.3, 7.7, -30.4, -26.5]] })),
      { node: 'Railings_And_Balustrades', material: 'sandstone', boxes: [
        [47.99, 50.05, 3.9, 5.1, -4.4, -3.9],
        [-48.01, -45.95, 3.9, 5.1, -4.4, -3.9],
        [-48.01, -45.95, 3.9, 5.1, 7.9, 8.4],
      ] },
      // Dây lồng đèn từ ban công gỗ xuyên tường tây vào trong nhà 2 tầng Sân Chợ (z −10, x −50,1 → −42): bỏ đoạn trong
      // nhà (người dùng 2026-12-13)
      { node: 'Pho_Long_Den_Strings', material: 'cable', boxes: [[-50.8, -41.5, 8.3, 9.7, -10.2, -9.8]] },
      // Ban công nhà ống TubeHouses_1_1 (sàn, lan can sắt đen, chậu, hoa) chọc qua tường đông vào trong nhà 2 tầng Sân Chợ
      // (va chạm đã bỏ ở C.cut): người dùng bảo xoá luôn phần hình trong nhà (2026-12-13)
      ...['concrete_wall', 'metal_dark', 'terracotta', 'leaves', 'bougainvillea'].map((material) => ({ node: 'TubeHouses_1_1', material, boxes: [[-43.3, -42.0, 6.9, 10.45, -12.84, -5.66]] })),
      // Cột thép dựng ở mỗi sạp trái cây trong Chợ Hàn (site B): người dùng bảo xoá (2026-12-13)
      ...Array.from({ length: 12 }, (_, i) => ({ node: `Stall_${String(i).padStart(2, '0')}`, material: 'steel', boxes: [[-70, -34, 4, 7, -46, -14]] })),
      // Cầu thang gỗ nhà 2 tầng Sân Chợ: người dùng bảo làm lại chữ L kiểu thép gấp khúc bậc gỗ theo ảnh (2026-12-13) → game
      // dựng hình mới ở src/world/dnStairs.ts, va chạm là mặt dốc của C.stairs. Lan can gỗ quanh lỗ cầu thang tầng 2
      // (x −44…−43,9, y 7,45…8,45) giữ. visualOnly: chỉ bỏ hình, khối va chạm / nền vẫn dựng như cũ (bỏ cả khối thì cột
      // nền dưới thang mất sàn → thành vùng ngoài map, lưới đi lại hỏng); vùng thang C.stairs xoá khối rồi dựng lại.
      { visualOnly: true, node: 'Nha2Tang_SanCho_B', material: 'v5_mat_53', boxes: [[-43.86, -42.34, 3.99, 7.44, -11.35, -6.29]] },
      // Mái bạt xanh + đỏ của nhà ống TubeHouses_4_3 che trên sạp nem lụi / bánh mì cạnh chân thang CẦU MÁI: người dùng bảo
      // xoá (2026-12-13)
      ...['canopy_green', 'canopy_red'].map((material) => ({ node: 'TubeHouses_4_3', material, boxes: [[53.9, 60.1, 6.4, 7.0, 34.5, 36.05]] })),
      // Hộp gỗ nâu góc tây nam trong nhà (x −48…−46,4, z −8…−6,5, cao 1,05 m): người dùng bảo xoá (2026-12-13)
      { node: 'Nha2Tang_SanCho_B', material: 'v5_mat_53', boxes: [[-48.05, -46.35, 3.99, 5.06, -8.05, -6.45]] },
      // Cột cờ Flag_A (34, −56) giữa chỗ hồi sinh phe thủ và A: lá cờ đã bỏ (COMBAT_FLAG_DROP), còn trơ cột + đế →
      // người dùng bảo xoá (2026-12-22)
      { node: 'Flag_A', boxes: [[31, 37, 0, 20, -59, -53]] },
    ],
    // Biển CHỢ HÀN (mặt tiền chợ, site B): nhà trắng mái cam phía trước che nửa phải → đứng dưới phố chỉ đọc được
    // "CHỢ HÀ"; dời biển + bảng nền sang trái (người dùng 2026-12-13)
    // Mặt tiền chỉ trống từ x −62 (nhà ống TubeHouses_0_1 bên trái) tới −48,5 (nhà Sân Chợ che phía phải): dời 1,95 m rồi
    // kéo mép phải vào tới x −49 (biển hẹp lại ~18 %, chữ hẹp theo)
    moves: [{ lo: [-60.05, 8.35, -14.05], hi: [-43.95, 10.45, -13.7], mats: ['signs', 'metal_grey'], d: [-1.95, 0, 0] },
      { lo: [-46.1, 8.35, -14.05], hi: [-45.85, 10.45, -13.7], mats: ['signs', 'metal_grey'], d: [-3.05, 0, 0] }],
    // Vỏ ghe (thành xanh / đỏ / vàng) dựng ngược mặt: nhìn từ ngoài bị cắt, lộ nước kênh qua thân thuyền (người dùng 2026-12-13)
    doubleSided: /^boat_/,
    // Thúng chai: đáy nón tre + thành chỉ có mặt quay ra ngoài → nhìn vào lòng thúng thấy xuyên tới mặt nước kênh bên
    // dưới, như thúng đầy nước (người dùng 2026-12-14). Vật liệu bamboo / tar dùng chung với hàng sạp, thùng cá: chỉ
    // phần hình của các node này đổi sang bản sao hai mặt.
    doubleSidedNodes: /^ThungChai_/,
    /**
     * Sửa vật đâm vào nhau (scripts/lib/dnFix.mjs, người dùng 2026-12-13): biển bị gờ tường đè → đẩy biển ra trước gờ;
     * cột điện chạm ban công / mái hiên → dời cột (kéo theo đầu dây điện); lá cờ chạm nhà → đổi hướng bay, không được
     * thì dời cột cờ ra khỏi tường, kẹt hẳn thì bỏ; biển che sâu không đẩy ra được thì bỏ (dropDeepSigns). Dò lại: node scripts/dn-clash-check.mjs.
     */
    fix: { poles: /\/PowerPole_\d+$/, cableMat: 'cable', dropDeepSigns: true },
    /**
     * Cắt bỏ phần hình trong hộp (toạ độ thế giới đã dời: [x0, x1, z0, z1]; cả hình lẫn va chạm). Nhà 2 tầng Sân Chợ
     * (đi xuyên nhà vào B): dải chân tường be (v5_mat_56, cao 0,6 m) vẽ liền ngang qua cửa bắc và cửa tây → thành ngưỡng
     * cao ~0,75 m, người không bước qua được. Cắt dải đúng ô cửa (cửa bắc x −46,8…−45,2; cửa tây z −10,4…−8,8).
     */
    cut: [
      { node: 'Nha2Tang_SanCho_B', material: 'v5_mat_56', boxes: [[-46.8, -45.2, -12.7, -12.3], [-48.7, -48.3, -10.4, -8.8]] },
      // Ban công tầng 2 của dãy nhà ống kề bên (sàn, lan can, chậu hoa) nhô 0,85 m xuyên tường đông vào trong nhà 2 tầng,
      // ngay trên cầu thang (y 7,16) → đụng đầu, không leo lên được. Chỉ bỏ va chạm phần nằm trong nhà; hình giữ nguyên.
      { node: 'TubeHouses_1_1', colliderOnly: true, boxes: [[-43.2, -42.05, -12.3, -6.0]] },
      // Mái hiên xanh trên sạp bánh mì cạnh chân thang CẦU MÁI: khối va chạm làm tròn xuống y 6,25 (mép hình 6,45) chạm
      // đầu người đứng ở đầu đoạn dốc chữ L (y 4,47). Mái hiên trên cao không phải chỗ đứng: bỏ va chạm, hình giữ nguyên.
      { node: 'TubeHouses_4_3', material: 'canopy_green', colliderOnly: true, boxes: [[55.9, 60.1, 34.4, 36]] },
    ],
    /**
     * Cầu thang: va chạm dựng lại đúng từng bậc của mô hình (chỉ va chạm, hình giữ nguyên). Khối 0,25 m làm tròn bậc
     * 0,245 m × 0,36 m thành bậc 0,5 m (cao hơn mức bước 0,45 m) → không leo được. Xoá khối trong vùng
     * [x0, x1, z0, z1, y0, y1] rồi thay bằng một hộp mỗi bậc (mặt trên hướng lên của node + vật liệu trong vùng).
     * Nhà 2 tầng Sân Chợ: cầu thang gỗ góc đông nam lên tầng 2 (sàn cao hơn 3,45 m).
     */
    stairs: [
      // Nhà 2 tầng Sân Chợ, chữ L (người dùng 2026-12-13; hình: DN_HOUSE_STAIR trong src/world/dnStairs.ts): đợt dưới
      // 3 bậc leo về +x (mũi bậc từ x −44,93; dốc bắt đầu sớm một bậc cho cùng độ dốc) lên chiếu nghỉ góc đông nam
      // y 4,98, rẽ lên đợt trên leo về −z tới mép sàn tầng 2 (z −10,75, y 7,45). Phía hở đợt trên có hàng dây cáp:
      // vách vô hình theo hàng cáp. Xoá thêm phần bậc nhô lên lớp khối 7…7,5 m trong lỗ cầu thang.
      { node: 'Nha2Tang_SanCho_B', material: 'v5_mat_53', region: [-45.5, -42.5, -11.5, -6.5, 4, 7], clear: [[-43.75, -42.5, -10.75, -6.5, 7, 7.5]], manual: true,
        ramps: [[-45.29, -43.85, -7.74, -6.5, 4, 4.98, 'x', 1], [-43.85, -42.5, -10.75, -7.74, 4.98, 7.45, 'z', -1]],
        boxes: [[-43.85, -42.5, -7.74, -6.5, 4, 4.98]],
        lips: [[-44, -43.86, -10.75, -7.74, 4, 8.45]] },
      // Cầu thang đá cạnh biển CẦU MÁI (17 bậc 0,235 × 0,47, mặt phố y 4 → y 8 ở z 28): chân thang sát tường nhà phía nam,
      // chỉ bước vào từ hông (phố x < 60). Chữ L (người dùng 2026-12-13: lối lên to như bậc thang; hình: DN_CAU_MAI_STAIR
      // trong src/world/dnStairs.ts): chiếu nghỉ phủ 4 bậc dưới (y 5,175 ở z 33,65…36), đợt hông 4 bậc đá rộng 1,75 m
      // (z 33,65…35,4, sạp bánh mì từ z 35,45) leo về +x từ x 58,12; dốc bắt đầu sớm một bậc (x 57,65). Vách đá dọc mép
      // bắc đợt hông + vách hông thang phía trên: lưới đi lại không cho bước tắt từ hông lên chỗ cao (bot kẹt).
      { node: 'Stairs', material: 'sandstone', region: [60, 66, 28, 36, 4, 8.25], clear: [[57.5, 60, 33.45, 35.4, 4, 6.5]], manual: true,
        ramps: [[57.65, 60, 33.65, 35.4, 4, 5.175, 'x', 1], [60, 66, 28, 33.65, 5.175, 8.25, 'z', -1]],
        boxes: [[60, 66, 33.65, 36, 4, 5.175]],
        // vách hông phía trên tới hết lan can đá (x 60…60,12, DN_CAU_MAI_STAIR.rail)
        lips: [[59.85, 60.12, 28, 33.65, 4, 10.5], [57.65, 60, 33.45, 33.65, 4, 10.5]] },
      // Hai đợt thang cạnh khu A (Tháp Chăm): đợt trái x 64…70 leo về −z từ z −34 (y 4) lên lối y 7 ở z −42; đợt phải
      // x 66…72 leo về +z từ z −36 lên sàn gỗ y 8 ở z −28 (hai đợt chung chân thang). Bậc 0,236 m thành khối 0,25 m sát nhau:
      // thân người chạm 2 bậc, lưới đi lại cho bot bước từ hông / cắt góc lên mà va chạm không cho → bot kẹt (người dùng 2026-12-13)
      { node: 'Stairs', material: 'sandstone', region: [64, 70, -42.25, -34, 4, 7.25], up: -1, from: -34, top: [-42.25, 7.25],
        lips: [[63.85, 64, -42.25, -34.5, 4, 9.2]] },
      { node: 'Stairs', material: 'sandstone', region: [66, 72, -36, -28, 4, 8.25], up: 1, from: -36, top: [-28, 8.25],
        lips: [[65.85, 66, -34.9, -28, 4, 10.2]] },
      // Đợt thang phía tây khu A (sân Tháp Chăm, người dùng 2026-12-14: bot không tự lên): x 34…40 leo về −z từ z −34
      // (y 4) lên lối y 7 ở z −42. Hông đông hở ra phố, hông tây là tường bệ tháp (x 32…34,22) → vách vô hình cả hai
      // hông; vùng bắt đầu từ x 34,25 để không xoá khối tường tháp.
      { node: 'Stairs', material: 'sandstone', region: [34.25, 40, -42.25, -34, 4, 7.25], up: -1, from: -34, top: [-42.25, 7.25],
        lips: [[40, 40.15, -42.25, -34.5, 4, 9.2], [34.1, 34.25, -42.25, -34.5, 4, 9.2]] },
    ],
  },
};

const id = process.argv[2] ?? 'da_nang';
/** --json[=đường dẫn]: chỉ sinh lại hộp va chạm, không ghi đè .glb. */
const JSON_ARG = process.argv.find((v) => v === '--json' || v.startsWith('--json=')), JSON_ONLY = !!JSON_ARG;
const C = MAPS[id];
if (!C) throw new Error(`Không có cấu hình cho bản đồ ${id}`);

// ───── Đọc .glb, dời gốc, ghi bản mới ─────
const buf = readFileSync(C.src);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('Không phải file .glb');
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
const binHead = 20 + jsonLen;
const binLen = buf.readUInt32LE(binHead);
const bin = buf.subarray(binHead + 8, binHead + 8 + binLen);
const nodes = json.nodes;
const rootIdx = nodes.findIndex((n) => n.name === C.root);
if (rootIdx < 0) throw new Error(`Không thấy node gốc ${C.root}`);
{
  const r = nodes[rootIdx];
  if (r.matrix) throw new Error('Node gốc dùng matrix: chưa hỗ trợ');
  const t = r.translation ?? [0, 0, 0];
  r.translation = [t[0] + C.offset[0], t[1] + C.offset[1], t[2] + C.offset[2]];
  // Mặt trời của mô hình: game có mặt trời riêng (tránh chiếu sáng hai lần) → bỏ đèn hướng; giữ đèn lồng
  const lights = json.extensions?.KHR_lights_punctual?.lights ?? [];
  for (const n of nodes) {
    const li = n.extensions?.KHR_lights_punctual?.light;
    if (li !== undefined && lights[li]?.type === 'directional') delete n.extensions.KHR_lights_punctual;
  }
}

// ───── Ma trận thế giới (chỉ node nằm trong cảnh: node mồ côi không được vẽ) ─────
const parent = new Map();
nodes.forEach((n, i) => (n.children ?? []).forEach((c) => parent.set(c, i)));
function local(n) {
  if (n.matrix) return n.matrix.slice();
  const [tx, ty, tz] = n.translation ?? [0, 0, 0];
  const [qx, qy, qz, qw] = n.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale ?? [1, 1, 1];
  return [
    (1 - 2 * (qy * qy + qz * qz)) * sx, 2 * (qx * qy + qz * qw) * sx, 2 * (qx * qz - qy * qw) * sx, 0,
    2 * (qx * qy - qz * qw) * sy, (1 - 2 * (qx * qx + qz * qz)) * sy, 2 * (qy * qz + qx * qw) * sy, 0,
    2 * (qx * qz + qy * qw) * sz, 2 * (qy * qz - qx * qw) * sz, (1 - 2 * (qx * qx + qy * qy)) * sz, 0,
    tx, ty, tz, 1];
}
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const worldM = new Map(), pathOf = new Map();
(function walk(i, m, path) {
  const wm = mul(m, local(nodes[i]));
  const p = path + '/' + (nodes[i].name ?? `#${i}`);
  worldM.set(i, wm); pathOf.set(i, p);
  for (const c of nodes[i].children ?? []) walk(c, wm, p);
})(rootIdx, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], '');
// Dời vật theo C.nudge: node và mọi node con
for (const [name, d] of Object.entries(C.nudge ?? {})) {
  const i = nodes.findIndex((n) => n.name === name);
  if (i < 0 || !worldM.has(i)) throw new Error(`Không thấy vật cần dời ${name}`);
  const root = pathOf.get(i);
  for (const [k, m] of worldM) if (k === i || pathOf.get(k).startsWith(root + '/')) { m[12] += d[0]; m[13] += d[1]; m[14] += d[2]; }
}
// Bỏ hẳn vật theo C.remove (node và mọi node con)
for (const re of C.remove ?? []) {
  const hit = [...worldM.keys()].filter((i) => re.test(pathOf.get(i)));
  if (!hit.length) throw new Error(`C.remove: không thấy ${re}`);
  for (const i of hit) { const root = pathOf.get(i); for (const k of [...worldM.keys()]) if (k === i || pathOf.get(k).startsWith(root + '/')) worldM.delete(k); }
}

/**
 * Dời đỉnh theo vùng (sửa vật đâm vào nhau, C.fix): { lo, hi } hộp hoặc { seg: [a, b], r } quanh đoạn thẳng, chỉ đỉnh
 * thuộc vật liệu `mats`, cộng `d`. Áp cho cả hình (bản gộp) lẫn va chạm.
 */
const MOVES = new Map();   // tên vật liệu → các vùng dời
function addMove(mv) { for (const m of mv.mats) { let a = MOVES.get(m); if (!a) MOVES.set(m, a = []); a.push(mv); } }
function segD(p, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / l2));
  return Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t, p[2] - a[2] - ab[2] * t);
}
const inMove = (mv, p) => (mv.seg ? segD(p, mv.seg[0], mv.seg[1]) < mv.r : p[0] >= mv.lo[0] && p[0] <= mv.hi[0] && p[1] >= mv.lo[1] && p[1] <= mv.hi[1] && p[2] >= mv.lo[2] && p[2] <= mv.hi[2]);
/** Đỉnh p (toạ độ thế giới, sửa tại chỗ) của vật liệu mat sau các vùng dời. */
function moveP(mat, p) {
  const list = MOVES.get(mat);
  if (!list) return p;
  // áp lần lượt mọi vùng chứa đỉnh (vùng sau đo trên hình đã dời theo vùng trước)
  for (const mv of list) if (inMove(mv, p)) { p[0] += mv.d[0]; p[1] += mv.d[1]; p[2] += mv.d[2]; }
  return p;
}
/** Tam giác bỏ (C.drop + cột cờ bỏ): { node?, mat?, lo, hi } hộp hoặc { seg, r, mats }. */
// C.moves: dời phần hình trong hộp (toạ độ game) theo vật liệu: { lo, hi, mats, d }
for (const mv of C.moves ?? []) addMove(mv);
const DROPS = [];
for (const e of C.drop ?? []) for (const [x0, x1, y0, y1, z0, z1] of e.boxes) DROPS.push({ node: e.node, mat: e.material, lo: [x0, y0, z0], hi: [x1, y1, z1], visualOnly: e.visualOnly });
/** visual: chỉ hỏi cho phần hình (glb gộp); drop có `visualOnly` (hình thay do game dựng) vẫn giữ trong khối va chạm. */
function dropped(nodeName, mat, a, b, c, visual = false) {
  for (const dr of DROPS) {
    if (dr.visualOnly && !visual) continue;
    if (dr.node !== undefined && dr.node !== nodeName) continue;
    if (dr.mat !== undefined && dr.mat !== mat) continue;
    if (dr.mats && !dr.mats.includes(mat)) continue;
    if (inMove(dr, a) && inMove(dr, b) && inMove(dr, c)) return true;
  }
  return false;
}
const xf = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

/** Hộp cắt (C.cut) của một phần hình, hoặc null. */
function cutOf(i, prim, visual = false) {
  const name = nodes[i].name, mat = json.materials[prim.material]?.name;
  // colliderOnly: chỉ bỏ va chạm, hình giữ nguyên; material bỏ trống = mọi vật liệu của node
  const c = (C.cut ?? []).filter((e) => e.node === name && (e.material === undefined || e.material === mat) && !(visual && e.colliderOnly));
  return c.length ? c.flatMap((e) => e.boxes) : null;
}
/**
 * Tam giác của phần hình (toạ độ thế giới) sau khi bỏ phần nằm trong các hộp cắt: chia tam giác theo các mặt x = x0,
 * x = x1, z = z0, z = z1 rồi bỏ mảnh có tâm trong hộp. Trả về mảng phẳng không chỉ số (mỗi 9 số một tam giác).
 */
function clipSoup(m, prim, boxes) {
  const v = verts(m, prim), idx = indices(prim, v.length / 3);
  const det = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
  let polys = [];
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], det < 0 ? idx[t + 2] : idx[t + 1], det < 0 ? idx[t + 1] : idx[t + 2]].map((k) => [v[k * 3], v[k * 3 + 1], v[k * 3 + 2]]);
    polys.push(tri);
  }
  const split = (poly, ax, c) => {
    const a = [], b = [];
    for (let k = 0; k < poly.length; k++) {
      const p = poly[k], q = poly[(k + 1) % poly.length], dp = p[ax] - c, dq = q[ax] - c;
      if (dp <= 0) a.push(p); if (dp >= 0) b.push(p);
      if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
        const t = dp / (dp - dq), r = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
        a.push(r); b.push(r);
      }
    }
    return [a, b].filter((x) => x.length >= 3);
  };
  for (const [x0, x1, z0, z1] of boxes) {
    for (const [ax, c] of [[0, x0], [0, x1], [2, z0], [2, z1]]) polys = polys.flatMap((pl) => split(pl, ax, c));
    polys = polys.filter((pl) => {
      const cx = pl.reduce((s, p) => s + p[0], 0) / pl.length, cz = pl.reduce((s, p) => s + p[2], 0) / pl.length;
      return !(cx > x0 && cx < x1 && cz > z0 && cz < z1);
    });
  }
  const out = [];
  for (const pl of polys) for (let k = 1; k + 1 < pl.length; k++) out.push(...pl[0], ...pl[k], ...pl[k + 1]);
  return Float64Array.from(out);
}

function verts(m, prim) {
  const mat = json.materials[prim.material]?.name;
  const acc = json.accessors[prim.attributes.POSITION];
  const bv = json.bufferViews[acc.bufferView];
  const stride = bv.byteStride ?? 12, off = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const out = new Float64Array(acc.count * 3);
  for (let i = 0; i < acc.count; i++) {
    const o = off + i * stride;
    const p = moveP(mat, xf(m, bin.readFloatLE(o), bin.readFloatLE(o + 4), bin.readFloatLE(o + 8)));
    out[i * 3] = p[0]; out[i * 3 + 1] = p[1]; out[i * 3 + 2] = p[2];
  }
  return out;
}
function indices(prim, count) {
  if (prim.indices === undefined) return Uint32Array.from({ length: count }, (_, k) => k);
  const acc = json.accessors[prim.indices];
  const bv = json.bufferViews[acc.bufferView];
  const off = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const out = new Uint32Array(acc.count);
  const size = acc.componentType === 5125 ? 4 : acc.componentType === 5123 ? 2 : 1;
  for (let i = 0; i < acc.count; i++) out[i] = size === 4 ? bin.readUInt32LE(off + i * 4) : size === 2 ? bin.readUInt16LE(off + i * 2) : bin[off + i];
  return out;
}

// ───── Cờ đỏ sao vàng: tách khỏi mô hình, game dựng lại lá cờ bay trong gió ─────
// Mô hình vẽ lá cờ là tấm phẳng đứng. Cờ nhỏ trên mặt tiền nhà ống còn đứng song song tường, chỉ chạm cột chéo ở
// đỉnh cột (trông như treo lơ lửng). Ở đây lấy mỗi lá cờ: đỉnh mép cán (chỗ chạm cột), trục cột (từ đỉnh đi xuống),
// hướng cờ bay của mô hình, cao (cạnh ngắn) và dài. Cột giữ nguyên trong mô hình; tấm cờ bỏ khỏi bản gộp.
const FLAG_MAT = 'flag';
/** Vật liệu cột cờ (cột thép cờ mặt tiền / cột cờ cao, cột gỗ trên ghe). */
const FLAG_POLE_MATS = ['steel', 'wood_dark'];
const r3 = (v) => Math.round(v * 1000) / 1000;
function extractFlags() {
  const flagMat = json.materials.findIndex((m) => m.name === FLAG_MAT);
  const flags = [];
  for (const [i, m] of worldM) {
    const nd = nodes[i];
    if (nd.mesh === undefined) continue;
    const prims = json.meshes[nd.mesh].primitives;
    if (!prims.some((p) => p.material === flagMat)) continue;
    const pole = [];
    for (const p of prims) { const mn = json.materials[p.material]?.name; if (FLAG_POLE_MATS.includes(mn)) { const v = verts(m, p); for (let k = 0; k < v.length; k += 3) pole.push([v[k], v[k + 1], v[k + 2], mn]); } }
    // Đỉnh các tấm cờ, gom theo vị trí (tấm hai mặt, cờ cao chia nhiều đoạn gợn sóng nối nhau → một lá)
    const pts = [];
    for (const p of prims) if (p.material === flagMat) { const v = verts(m, p); for (let k = 0; k < v.length; k += 3) pts.push([v[k], v[k + 1], v[k + 2]]); }
    const par = pts.map((_, k) => k), f = (a) => (par[a] === a ? a : (par[a] = f(par[a])));
    // nối đỉnh trùng vị trí và đỉnh cùng tam giác
    let off = 0;
    for (const p of prims) {
      if (p.material !== flagMat) continue;
      const cnt = json.accessors[p.attributes.POSITION].count, idx = indices(p, cnt);
      for (let t = 0; t < idx.length; t += 3) { par[f(idx[t + 1] + off)] = f(idx[t] + off); par[f(idx[t + 2] + off)] = f(idx[t] + off); }
      off += cnt;
    }
    const key = (q) => q.map((x) => Math.round(x * 200)).join(',');
    const seen = new Map();
    pts.forEach((q, k) => { const s = key(q); if (seen.has(s)) par[f(k)] = f(seen.get(s)); else seen.set(s, k); });
    const comps = new Map();
    pts.forEach((q, k) => { const r = f(k); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(q); });
    for (const c of comps.values()) {
      let y0 = Infinity, y1 = -Infinity;
      for (const q of c) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      // Mép cán: điểm (theo mặt bằng) gần cột nhất; hướng bay: tới điểm xa nhất của lá cờ
      let hoist = null, hd = Infinity, poleMat = '';
      for (const q of c) for (const p of pole) { const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d < hd) { hd = d; hoist = q; poleMat = p[3]; } }
      if (!hoist || hd > 0.3) throw new Error(`Cờ ở ${pathOf.get(i)} không có cột gần`);
      let far = hoist, fd = 0;
      for (const q of c) { const d = Math.hypot(q[0] - hoist[0], q[2] - hoist[2]); if (d > fd) { fd = d; far = q; } }
      const fly = [(far[0] - hoist[0]) / fd, 0, (far[2] - hoist[2]) / fd];
      const top = [hoist[0], y1, hoist[2]];
      // Trục cột: điểm cột trên mặt cắt qua mép cán (lệch theo hướng bay < 0,15 m), đi từ đỉnh ra xa dần, giữ điểm
      // nằm sát đường thẳng đang có (cột cờ thẳng; loại lan can, cột cờ bên cạnh)
      // (chỉ vật liệu của cột chạm lá cờ: cửa chớp gỗ, khung gỗ sát bên không phải cột)
      const slab = pole.filter((p) => p[3] === poleMat && Math.abs((p[0] - top[0]) * fly[0] + (p[2] - top[2]) * fly[2]) < 0.15)
        .map((p) => ({ p, d: Math.hypot(p[0] - top[0], p[1] - top[1], p[2] - top[2]) })).sort((a, b) => a.d - b.d);
      let axis = null, len = 0;
      for (const { p, d } of slab) {
        if (d < 0.3) continue;
        const u = [(p[0] - top[0]) / d, (p[1] - top[1]) / d, (p[2] - top[2]) / d];
        if (u[1] > -0.2) continue;   // cột đi xuống từ đỉnh
        if (!axis) { axis = u; len = d; continue; }
        const along = (p[0] - top[0]) * axis[0] + (p[1] - top[1]) * axis[1] + (p[2] - top[2]) * axis[2];
        const off2 = d * d - along * along;
        if (off2 > 0.12 * 0.12 || d - len > 0.6) continue;
        axis = u; len = d;
      }
      if (!axis) throw new Error(`Cờ ở ${pathOf.get(i)} không tìm được trục cột`);
      flags.push({ top: top.map(r3), axis: axis.map(r3), fly: fly.map(r3), h: r3(y1 - y0), w: r3(fd), pole: r3(len) });
    }
  }
  return flags;
}
// ───── C.fix: dời cột điện ra khỏi nhà, đẩy biển ra trước gờ tường che, sửa lá cờ đâm vào nhà ─────
/** Tam giác toạ độ thế giới của mọi phần hình (sau nudge / remove, chưa dời biển / cờ). */
function allTris() {
  const tris = [];
  for (const [i, m] of worldM) {
    const n = nodes[i];
    if (n.mesh === undefined) continue;
    const path = pathOf.get(i);
    for (const prim of json.meshes[n.mesh].primitives) {
      if ((prim.mode ?? 4) !== 4) continue;
      const mat = json.materials[prim.material]?.name;
      if (mat === FLAG_MAT || /water|sea/.test(mat ?? '')) continue;
      const v = verts(m, prim), idx = indices(prim, v.length / 3);
      for (let t = 0; t < idx.length; t += 3) {
        const p = [];
        for (const k of [idx[t], idx[t + 1], idx[t + 2]]) p.push(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]);
        if (dropped(n.name, mat, p.slice(0, 3), p.slice(3, 6), p.slice(6, 9))) continue;
        tris.push({ p, mat, path });
      }
    }
  }
  return tris;
}
const FIX_LOG = { poles: [], signs: 0, signsDeep: 0, signsDropped: [], signsDup: [], flags: [] };
let fixTris = null, fixGrid = null;
const FLAGS = extractFlags();   // cờ không phụ thuộc phần dời cột / biển (thép cột cờ, vải cờ)
if (C.fix) {
  fixTris = allTris(); fixGrid = new TriGrid(fixTris);
  // Cột điện: dời cả node (thân, xà, sứ) + đầu dây điện mắc vào sứ (dây thuộc nhóm khác: dời các đỉnh dây quanh đỉnh cột)
  for (const pn of poleNudges(fixTris, C.fix.poles, fixGrid, FLAGS.map((f) => flagBox(f, flagFrame)))) {
    const name = pn.path.split('/').pop();
    if (!pn.d) { FIX_LOG.poles.push(`${name}: không dời được`); continue; }
    const own = fixTris.filter((t) => t.path === pn.path);
    const lo = [0, 1, 2].map((k) => Math.min(...own.map((t) => Math.min(t.p[k], t.p[k + 3], t.p[k + 6]))));
    const hi = [0, 1, 2].map((k) => Math.max(...own.map((t) => Math.max(t.p[k], t.p[k + 3], t.p[k + 6]))));
    addMove({ lo: [lo[0] - 0.3, hi[1] - 1.5, lo[2] - 0.3], hi: [hi[0] + 0.3, hi[1] + 0.3, hi[2] + 0.3], mats: [C.fix.cableMat], d: pn.d });
    const i = [...worldM.keys()].find((k) => pathOf.get(k) === pn.path);
    for (const [k, m] of worldM) if (k === i || pathOf.get(k).startsWith(pn.path + '/')) { m[12] += pn.d[0]; m[14] += pn.d[2]; }
    FIX_LOG.poles.push(`${name} → ${pn.d.join(',')}`);
  }
  if (FIX_LOG.poles.length) { fixTris = allTris(); fixGrid = new TriGrid(fixTris); }
  // Biển: đẩy tấm biển + bảng nền ra trước vật nhô ra đè lên nó
  // (nhiều lượt: biển đẩy ra có thể chạm vật khác / hai vật che chồng nhau)
  const moved = new Set();
  for (let pass = 0; pass < 8; pass++) {
    const ss = pass ? signShifts(fixTris = allTris(), fixGrid = new TriGrid(fixTris)) : signShifts(fixTris, fixGrid);
    FIX_LOG.signsDeep = ss.deep.length;
    if (!ss.fixes.length) break;
    for (const f of ss.fixes) { addMove(f.move); moved.add(f.c.map((v) => v.toFixed(1)).join(',')); }
  }
  FIX_LOG.signs = moved.size;
  fixTris = allTris(); fixGrid = new TriGrid(fixTris);
  // Biển che sâu (nằm trong mái hầm, sau gờ nhà — không đẩy ra được): bỏ cả tấm biển lẫn bảng nền (người dùng 2026-12-13)
  if (C.fix.dropDeepSigns) {
    const deep = signShifts(fixTris, fixGrid).deep;
    for (const f of deep) {
      const bd = f.board, n = bd.n, back = [n[0] * DN_FIX.sign.back, 0, n[2] * DN_FIX.sign.back];
      const pts = [bd.lo, bd.hi, bd.lo.map((v, k) => v - back[k]), bd.hi.map((v, k) => v - back[k])];
      const pad = (k) => (k === 1 || Math.abs(n[k]) > 0.5 ? 0.03 : 0.005);
      DROPS.push({ mats: ['signs', ...DN_FIX.sign.backMats], lo: [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])) - pad(k)), hi: [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])) + pad(k)) });
      FIX_LOG.signsDropped.push(f.c.map((v) => v.toFixed(1)).join(','));
    }
    if (deep.length) { fixTris = allTris(); fixGrid = new TriGrid(fixTris); }
  }
  // Biển chồng biển (hai lớp chữ cùng chỗ → nhấp nháy, người dùng 2026-12-13): bỏ tấm nhỏ, giữ tấm lớn
  const dupes = signDupes(fixTris);
  for (const q of dupes) { DROPS.push({ mats: ['signs'], lo: q.lo, hi: q.hi }); FIX_LOG.signsDup.push(q.c.map((v) => v.toFixed(1)).join(',')); }
  if (dupes.length) { fixTris = allTris(); fixGrid = new TriGrid(fixTris); }
}
if (C.fix) {
  // Lá cờ: hướng bay riêng (dir) / dời cột ra khỏi tường; kẹt hẳn thì bỏ cả lá lẫn cột
  const gone = new Set();
  for (const r of flagFixes(FLAGS, fixTris, flagFrame, fixGrid)) {
    const f = FLAGS[r.i];
    if (r.remove) { DROPS.push(r.remove); gone.add(r.i); FIX_LOG.flags.push(`#${r.i} (${f.top}) bỏ`); continue; }
    f.dir = r.dir;
    if (r.move) { addMove(r.move); f.top = r.top.map(r3); }
    FIX_LOG.flags.push(`#${r.i} hướng ${r.dir}${r.shift ? ` dời ${r.shift} m` : ''}`);
  }
  for (const i of [...gone].sort((a, b) => b - a)) FLAGS.splice(i, 1);
  console.log(`sửa: cột điện ${FIX_LOG.poles.length} (${FIX_LOG.poles.join('; ')})`);
  console.log(`sửa: biển ${FIX_LOG.signs} tấm đẩy ra (${FIX_LOG.signsDeep} che sâu, bỏ ${FIX_LOG.signsDropped.length}: ${FIX_LOG.signsDropped.join(' ')}; biển chồng biển bỏ ${FIX_LOG.signsDup.length}: ${FIX_LOG.signsDup.join(' ')}); cờ ${FIX_LOG.flags.join('; ')}`);
}
console.log(`cờ: ${FLAGS.length} lá (${FLAGS.filter((f) => Math.abs(f.axis[1]) < 0.95).length} cột chéo mặt tiền)`);
if (C.fix) {
  // Đo lại trên hình đã sửa (đã dời, đã bỏ): còn gì đâm vào nhau
  const after = allTris(), g2 = new TriGrid(after);
  const s2 = signShifts(after, g2), p2 = poleNudges(after, C.fix.poles, g2), f2 = flagFixes(FLAGS, after, flagFrame, g2);
  console.log(`kiểm lại: biển còn ${s2.fixes.length} tấm bị đè (${s2.deep.length} che sâu, ${signDupes(after).length} chồng biển), cột điện còn ${p2.length} chạm (${p2.map((q) => q.path.split('/').pop()).join(', ')}), cờ còn ${f2.length} lá chạm`);
  if (process.env.DN_VERBOSE) for (const f of s2.deep) console.log('   sâu', f.c.map((v) => v.toFixed(2)).join(','), f.board.lo.map((v) => v.toFixed(2)).join(','), f.board.hi.map((v) => v.toFixed(2)).join(','), JSON.stringify(f.by));
  if (process.env.DN_VERBOSE) for (const f of s2.fixes) console.log('   biển', f.c.map((v) => v.toFixed(2)).join(','), f.board.lo.map((v) => v.toFixed(2)).join(','), f.board.hi.map((v) => v.toFixed(2)).join(','), f.shift.toFixed(3), f.dy);
}

// ───── Ghi bản .glb gộp: mọi phần hình cùng vật liệu (và cùng bộ thuộc tính) thành MỘT mesh ─────
// DaNang.glb có ~3800 phần vẽ riêng (mỗi phần một lệnh vẽ, cộng lượt vẽ bóng: ~5000 lệnh/khung → 20 FPS, game tự hạ
// độ phân giải). Gộp theo vật liệu còn ~240 lệnh như Hà Nội. Đỉnh, pháp tuyến, tangent nhân sẵn ma trận thế giới
// (đã gồm phần dời C.offset của gốc) → node gộp đứng ở gốc toạ độ. Vật liệu, ảnh bề mặt, đèn lồng giữ nguyên.
/** Tên vật liệu game xử lý riêng (mapBuilder GLB_METAL, assets LAYER chống chồng hình): không gộp vào màu theo đỉnh. */
const GLB_METAL_NAMES = ['metal', 'sign', 'decal', 'gear', 'cloth', 'pattern', 'poly'];
/** Vật liệu giữ tên riêng (không gộp màu theo đỉnh) để công cụ dò / test nhận ra trên bản gộp: dây điện, thân cột điện. */
const KEEP_NAMES = ['cable', 'pole_concrete'];
/** Vật liệu dùng cho phần hình của (node, vật liệu gốc) sau C.retint. */
function retintOf(nodeName, mat) {
  const from = json.materials[mat]?.name;
  const e = (C.retint ?? []).find((r) => r.node === nodeName && r.from === from);
  if (!e) return mat;
  const to = json.materials.findIndex((m) => m.name === e.to);
  if (to < 0) throw new Error(`C.retint: không có vật liệu ${e.to}`);
  return to;
}
function writeMergedGlb() {
  // Vật liệu chỉ có màu (không ảnh bề mặt, không phát sáng, không trong suốt): gộp tiếp theo nhóm (hai mặt, độ nhám
  // làm tròn 0,25, kim loại có / không) thành vật liệu màu theo đỉnh — như Hà Nội, Sài Gòn (vài vật liệu cho cả map)
  // Vật liệu hai mặt (C.doubleSided): vỏ ghe có mặt tam giác quay vào trong → nhìn từ ngoài thấy nước xuyên qua thân
  for (const mt of json.materials) if (C.doubleSided?.test(mt.name ?? '')) mt.doubleSided = true;
  // C.doubleSidedNodes: phần hình của node khớp tên dùng bản sao hai mặt của vật liệu (vật liệu gốc giữ một mặt cho vật
  // khác). Mesh dùng chung với node không khớp thì không đổi được: báo lỗi.
  if (C.doubleSidedNodes) {
    const clones = new Map(), meshes = new Set();
    for (const n of nodes) if (n.mesh !== undefined && C.doubleSidedNodes.test(n.name ?? '')) meshes.add(n.mesh);
    for (const n of nodes) if (n.mesh !== undefined && meshes.has(n.mesh) && !C.doubleSidedNodes.test(n.name ?? ''))
      throw new Error(`C.doubleSidedNodes: mesh ${n.mesh} dùng chung với ${n.name}`);
    for (const mi of meshes) for (const prim of json.meshes[mi].primitives) {
      const mt = json.materials[prim.material];
      if (!mt || mt.doubleSided) continue;
      let k = clones.get(prim.material);
      if (k === undefined) { json.materials.push({ ...mt, name: `${mt.name}_2side`, doubleSided: true }); clones.set(prim.material, k = json.materials.length - 1); }
      prim.material = k;
    }
  }
  const materials = json.materials.slice();
  const vcOf = new Map();   // chỉ số vật liệu gốc → chỉ số vật liệu màu theo đỉnh
  const vcKey = new Map();
  json.materials.forEach((mt, i) => {
    const r = mt.pbrMetallicRoughness ?? {};
    if (r.baseColorTexture || r.metallicRoughnessTexture || mt.normalTexture || mt.emissiveTexture || mt.occlusionTexture) return;
    if ((mt.alphaMode ?? 'OPAQUE') !== 'OPAQUE' || (mt.emissiveFactor ?? [0, 0, 0]).some((v) => v > 0)) return;
    if (GLB_METAL_NAMES.includes(mt.name) || /water/i.test(mt.name)) return;   // game nhận theo tên: giữ nguyên
    if (KEEP_NAMES.includes(mt.name)) return;
    const rough = Math.round((r.roughnessFactor ?? 1) * 4) / 4, metal = (r.metallicFactor ?? 1) >= 0.5 ? 1 : 0;
    const key = `vc_${mt.doubleSided ? 'ds' : 'ss'}_r${rough}_m${metal}`;
    let k = vcKey.get(key);
    if (k === undefined) {
      materials.push({ name: key, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: metal, roughnessFactor: rough }, doubleSided: !!mt.doubleSided });
      vcKey.set(key, k = materials.length - 1);
    }
    vcOf.set(i, k);
  });
  const groups = new Map();
  for (const [i, m] of worldM) {
    const n = nodes[i];
    if (n.mesh === undefined) continue;
    for (const prim of json.meshes[n.mesh].primitives) {
      if ((prim.mode ?? 4) !== 4) continue;
      if (json.materials[prim.material]?.name === FLAG_MAT) continue;   // lá cờ: game dựng lại (bay trong gió)
      const pm = retintOf(n.name, prim.material);
      const vc = vcOf.get(pm);
      const names = vc !== undefined
        ? ['COLOR_0', 'NORMAL', 'POSITION'].filter((a) => a === 'COLOR_0' || prim.attributes[a] !== undefined)
        : Object.keys(prim.attributes).filter((a) => ['POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0'].includes(a)).sort();
      const material = vc ?? pm;
      const key = `${material ?? -1}|${names.join(',')}`;
      let g = groups.get(key);
      if (!g) groups.set(key, g = { material, names, parts: [] });
      const cut = cutOf(i, prim, true);
      if (cut && vc === undefined) throw new Error('C.cut: chỉ hỗ trợ vật liệu màu trơn (gộp màu theo đỉnh)');
      g.parts.push({ name: n.name, m, prim, soup: cut ? clipSoup(m, prim, cut) : null, color: vc !== undefined ? (json.materials[pm].pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1]) : null });
    }
  }
  const chunks = [];
  let binOff = 0;
  const bufferViews = [], accessors = [];
  const pushView = (b, target) => {
    const pad = (4 - (binOff % 4)) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); binOff += pad; }
    bufferViews.push({ buffer: 0, byteOffset: binOff, byteLength: b.length, ...(target ? { target } : {}) });
    chunks.push(b); binOff += b.length;
    return bufferViews.length - 1;
  };
  // Ảnh bề mặt nhúng trong buffer: chép sang buffer mới
  const images = (json.images ?? []).map((im) => {
    if (im.bufferView === undefined) return im;
    const bv = json.bufferViews[im.bufferView];
    return { ...im, bufferView: pushView(Buffer.from(bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength))) };
  });
  const readAttr = (acc, comps) => {
    const bv = json.bufferViews[acc.bufferView];
    const stride = bv.byteStride ?? comps * 4, off = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
    const out = new Float32Array(acc.count * comps);
    for (let v = 0; v < acc.count; v++) for (let c = 0; c < comps; c++) out[v * comps + c] = bin.readFloatLE(off + v * stride + c * 4);
    return out;
  };
  const meshes = [], mergedNodes = [];
  let parts = 0;
  for (const g of groups.values()) {
    let vCount = 0, iCount = 0;
    for (const { prim, soup } of g.parts) {
      if (soup) { vCount += soup.length / 3; iCount += soup.length / 3; continue; }
      vCount += json.accessors[prim.attributes.POSITION].count;
      iCount += prim.indices !== undefined ? json.accessors[prim.indices].count : json.accessors[prim.attributes.POSITION].count;
    }
    const P = new Float32Array(vCount * 3), N = g.names.includes('NORMAL') ? new Float32Array(vCount * 3) : null;
    const T = g.names.includes('TANGENT') ? new Float32Array(vCount * 4) : null, U = g.names.includes('TEXCOORD_0') ? new Float32Array(vCount * 2) : null;
    const K = g.names.includes('COLOR_0') ? new Float32Array(vCount * 3) : null;
    const I = new Uint32Array(iCount);
    let vb = 0, ib = 0;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const { name, m, prim, color, soup } of g.parts) {
      parts++;
      if (soup) {
        // phần hình đã cắt: tam giác rời ở toạ độ thế giới, pháp tuyến phẳng theo từng tam giác
        const cnt = soup.length / 3;
        for (let t = 0; t < cnt; t += 3) {
          const A = soup.subarray(t * 3, t * 3 + 3), B = soup.subarray(t * 3 + 3, t * 3 + 6), Cc = soup.subarray(t * 3 + 6, t * 3 + 9);
          const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = Cc[0] - A[0], wy = Cc[1] - A[1], wz = Cc[2] - A[2];
          let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
          for (let k = 0; k < 3; k++) {
            const o = vb + t + k;
            for (let d = 0; d < 3; d++) { const q = soup[(t + k) * 3 + d]; P[o * 3 + d] = q; if (q < lo[d]) lo[d] = q; if (q > hi[d]) hi[d] = q; }
            if (N) { N[o * 3] = nx; N[o * 3 + 1] = ny; N[o * 3 + 2] = nz; }
            if (K) { K[o * 3] = color[0]; K[o * 3 + 1] = color[1]; K[o * 3 + 2] = color[2]; }
            I[ib + t + k] = o;
          }
        }
        vb += cnt; ib += cnt;
        continue;
      }
      const pa = json.accessors[prim.attributes.POSITION], cnt = pa.count;
      const pos = readAttr(pa, 3), srcMat = json.materials[prim.material]?.name;
      // Ma trận pháp tuyến = nghịch đảo chuyển vị của phần 3 × 3 (co giãn không đều vẫn đúng)
      const a = m[0], b = m[4], c = m[8], d = m[1], e = m[5], f = m[9], gg = m[2], h = m[6], k = m[10];
      const det = a * (e * k - f * h) - b * (d * k - f * gg) + c * (d * h - e * gg);
      const inv = [(e * k - f * h) / det, (c * h - b * k) / det, (b * f - c * e) / det, (f * gg - d * k) / det, (a * k - c * gg) / det, (c * d - a * f) / det, (d * h - e * gg) / det, (b * gg - a * h) / det, (a * e - b * d) / det];
      // nm = transpose(inv): n' = (inv^T) n
      const nx = (x, y, z) => [inv[0] * x + inv[3] * y + inv[6] * z, inv[1] * x + inv[4] * y + inv[7] * z, inv[2] * x + inv[5] * y + inv[8] * z];
      for (let v = 0; v < cnt; v++) {
        const q = moveP(srcMat, xf(m, pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]));
        for (let t = 0; t < 3; t++) { P[(vb + v) * 3 + t] = q[t]; if (q[t] < lo[t]) lo[t] = q[t]; if (q[t] > hi[t]) hi[t] = q[t]; }
      }
      if (N) {
        const nr = readAttr(json.accessors[prim.attributes.NORMAL], 3);
        for (let v = 0; v < cnt; v++) {
          const q = nx(nr[v * 3], nr[v * 3 + 1], nr[v * 3 + 2]), l = Math.hypot(q[0], q[1], q[2]) || 1;
          for (let t = 0; t < 3; t++) N[(vb + v) * 3 + t] = q[t] / l;
        }
      }
      if (T) {
        const tg = readAttr(json.accessors[prim.attributes.TANGENT], 4);
        for (let v = 0; v < cnt; v++) {
          const x = tg[v * 4], y = tg[v * 4 + 1], z = tg[v * 4 + 2];
          const q = [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z], l = Math.hypot(q[0], q[1], q[2]) || 1;
          T[(vb + v) * 4] = q[0] / l; T[(vb + v) * 4 + 1] = q[1] / l; T[(vb + v) * 4 + 2] = q[2] / l; T[(vb + v) * 4 + 3] = tg[v * 4 + 3] * Math.sign(det);
        }
      }
      if (U) U.set(readAttr(json.accessors[prim.attributes.TEXCOORD_0], 2), vb * 2);
      if (K) for (let v = 0; v < cnt; v++) { K[(vb + v) * 3] = color[0]; K[(vb + v) * 3 + 1] = color[1]; K[(vb + v) * 3 + 2] = color[2]; }
      const idx = indices(prim, cnt);
      // Ma trận lật (định thức âm): đảo chiều tam giác cho mặt trước vẫn quay ra ngoài
      for (let t = 0; t < idx.length; t += 3) {
        I[ib + t] = idx[t] + vb;
        I[ib + t + 1] = (det < 0 ? idx[t + 2] : idx[t + 1]) + vb;
        I[ib + t + 2] = (det < 0 ? idx[t + 1] : idx[t + 2]) + vb;
        // tam giác bỏ (C.drop, cột cờ bỏ): thành tam giác suy biến (không vẽ)
        if (DROPS.length) {
          const at = (k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]];
          if (dropped(name, srcMat, at(I[ib + t]), at(I[ib + t + 1]), at(I[ib + t + 2]), true)) I[ib + t + 1] = I[ib + t + 2] = I[ib + t];
        }
      }
      vb += cnt; ib += idx.length;
    }
    const attributes = {};
    const addAcc = (arr, type, comps, extra = {}) => {
      accessors.push({ bufferView: pushView(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), 34962), componentType: 5126, count: arr.length / comps, type, ...extra });
      return accessors.length - 1;
    };
    attributes.POSITION = addAcc(P, 'VEC3', 3, { min: lo, max: hi });
    if (N) attributes.NORMAL = addAcc(N, 'VEC3', 3);
    if (T) attributes.TANGENT = addAcc(T, 'VEC4', 4);
    if (U) attributes.TEXCOORD_0 = addAcc(U, 'VEC2', 2);
    if (K) attributes.COLOR_0 = addAcc(K, 'VEC3', 3);
    accessors.push({ bufferView: pushView(Buffer.from(I.buffer, I.byteOffset, I.byteLength), 34963), componentType: 5125, count: I.length, type: 'SCALAR' });
    const prim = { attributes, indices: accessors.length - 1, mode: 4 };
    if (g.material !== undefined && g.material !== -1) prim.material = g.material;
    const mname = g.material !== undefined ? materials[g.material]?.name ?? `mat${g.material}` : 'nomat';
    meshes.push({ name: `merged_${mname}`, primitives: [prim] });
    mergedNodes.push({ name: `merged_${mname}`, mesh: meshes.length - 1 });
  }
  // Đèn của mô hình bỏ hết: mặt trời (game có mặt trời riêng) và đèn điểm đèn lồng (mỗi điểm ảnh của mọi vật liệu
  // phải tính thêm 5 đèn: ~2,5 ms/khung; 3 map kia không dùng đèn điểm — đèn lồng vẫn sáng nhờ vật liệu tự phát sáng)
  const lightNodes = [];
  const allNodes = [{ name: C.root, children: [] }, ...mergedNodes, ...lightNodes];
  allNodes[0].children = allNodes.slice(1).map((_, k) => k + 1);
  const out = {
    asset: { ...json.asset, extras: { ...(json.asset.extras ?? {}), importedBy: 'scripts/import-mesh-map.mjs', offset: C.offset, merged: parts } },
    scene: 0, scenes: [{ nodes: [0] }], nodes: allNodes, meshes,
    materials, textures: json.textures, images, samplers: json.samplers,
    accessors, bufferViews, buffers: [{ byteLength: binOff }],
    ...(json.extensionsUsed?.filter((e) => e !== 'KHR_lights_punctual').length ? { extensionsUsed: json.extensionsUsed.filter((e) => e !== 'KHR_lights_punctual') } : {}),
  };
  let js = Buffer.from(JSON.stringify(out), 'utf8');
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  let body = Buffer.concat(chunks);
  body = Buffer.concat([body, Buffer.alloc((4 - (body.length % 4)) % 4)]);
  out.buffers[0].byteLength = body.length;
  js = Buffer.from(JSON.stringify(out), 'utf8');
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + body.length, 8);
  jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  bh.writeUInt32LE(body.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  if (!JSON_ONLY) writeFileSync(C.glb, Buffer.concat([head, jh, js, bh, body]));
  console.log(`${C.glb}: ${parts} phần hình → ${meshes.length} mesh gộp, ${lightNodes.length} đèn, ${(binOff / 1048576).toFixed(1)} MB`);
}
writeMergedGlb();

// ───── Lưới khối ─────
const RES = C.res, NX = Math.round(C.cell * C.grid / RES), NZ = NX, NY = Math.round(C.height / RES);
const X0 = C.origin, Z0 = C.origin;
const N = NX * NY * NZ;
/** Loại khối (0 rỗng). Thứ tự = độ ưu tiên khi hai vật cùng chiếm một khối. */
const L = { floor: 1, railing: 2, planter: 3, stall: 4, vehicle: 5, crate: 6, building: 7, fill: 8, boundary: 9 };
const TYPE = ['', 'floor', 'railing', 'planter', 'stall', 'vehicle', 'crate', 'building', 'building', 'boundary'];
const lab = new Uint8Array(N);
const vi = (x, y, z) => (y * NZ + z) * NX + x;
/** Mặt sàn chính xác (m) của khối ngay dưới mặt sàn: để hộp sàn có mặt trên đúng độ cao thật (không lệch theo bước khối). */
const floorTop = new Map();
/** Mặt sàn thấp nhất của từng cột (NaN: cột không có sàn). */
const lowFloor = new Float32Array(NX * NZ).fill(NaN);
/** Mặt sàn cao nhất của từng cột. */
const highFloor = new Float32Array(NX * NZ).fill(NaN);

const kindOf = (path) => { for (const [re, k] of C.kinds) if (re.test(path)) return L[k]; return L.building; };
let triCount = 0;
/** Mọi tam giác có va chạm (toạ độ game): để thu hộp về sát hình. */
const soup = [];
for (const [i, m] of worldM) {
  const n = nodes[i];
  if (n.mesh === undefined) continue;
  const path = pathOf.get(i);
  if (C.skip.some((re) => re.test(path))) continue;
  const isFloor = C.floor.some((re) => re.test(path));
  const label = isFloor ? L.floor : kindOf(path);
  const trunk = C.trunk.find(([re]) => re.test(path));
  const baseY = m[13];
  const maxY = trunk ? baseY + trunk[1] : Infinity;
  /** Vật nhỏ (sạp, xe, thùng, chậu): mỗi cột nó chạm đặc từ khối thấp nhất tới cao nhất của nó — không còn tấm mỏng, khe hở
   * mà lưới đi lại tưởng bước lên được còn thân người thì vướng. */
  const solid = label === L.stall || label === L.vehicle || label === L.crate || label === L.planter;
  const span = solid ? new Map() : null;
  for (const prim of json.meshes[n.mesh].primitives) {
    if ((prim.mode ?? 4) !== 4) continue;   // chỉ tam giác (bỏ đường kẻ, điểm)
    // Lá cờ: game dựng lại lá cờ bay (không có va chạm) — tấm cờ của mô hình không được thành khối vô hình chặn đạn
    if (json.materials[prim.material]?.name === FLAG_MAT) continue;
    const cut = cutOf(i, prim), primMat = json.materials[prim.material]?.name;
    const v = cut ? clipSoup(m, prim, cut) : verts(m, prim), idx = cut ? Uint32Array.from({ length: v.length / 3 }, (_, k) => k) : indices(prim, v.length / 3);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ax = v[a], ay = v[a + 1], az = v[a + 2];
      if (DROPS.length && dropped(n.name, primMat, [ax, ay, az], [v[b], v[b + 1], v[b + 2]], [v[c], v[c + 1], v[c + 2]])) continue;
      const ux = v[b] - ax, uy = v[b + 1] - ay, uz = v[b + 2] - az;
      const wx = v[c] - ax, wy = v[c + 1] - ay, wz = v[c + 2] - az;
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-12) continue;
      nx /= nl; ny /= nl; nz /= nl;
      if (Math.min(ay, v[b + 1], v[c + 1]) > maxY) continue;
      triCount++;
      for (const o of [a, b, c]) soup.push(v[o], v[o + 1], v[o + 2]);
      // Mặt sàn: tam giác hướng lên của node sàn; mặt hướng xuống của node sàn (mặt dưới cầu…) coi như vật thường
      const up = isFloor && ny > 0.6;
      const lu = Math.hypot(ux, uy, uz), lw = Math.hypot(wx, wy, wz), le = Math.hypot(v[c] - v[b], v[c + 1] - v[b + 1], v[c + 2] - v[b + 2]);
      const steps = Math.max(1, Math.ceil(Math.max(lu, lw, le) / (RES * 0.45)));
      for (let p = 0; p <= steps; p++) for (let q = 0; q <= steps - p; q++) {
        const s = p / steps, r = q / steps;
        // Lùi 1 mm vào trong mặt (ngược pháp tuyến)
        const px = ax + ux * s + wx * r - nx * 1e-3, py = ay + uy * s + wy * r - ny * 1e-3, pz = az + uz * s + wz * r - nz * 1e-3;
        if (py > maxY) continue;
        const gx = Math.floor((px - X0) / RES), gy = Math.floor(py / RES), gz = Math.floor((pz - Z0) / RES);
        if (gx < 0 || gx >= NX || gz < 0 || gz >= NZ || gy < 0 || gy >= NY) continue;
        const k = vi(gx, gy, gz);
        if (label > lab[k]) lab[k] = label;
        if (span) {
          const col = gz * NX + gx, cur = span.get(col);
          if (!cur) span.set(col, [gy, gy]); else { if (gy < cur[0]) cur[0] = gy; if (gy > cur[1]) cur[1] = gy; }
        }
        if (up) {
          const top = py + ny * 1e-3;
          const cur = floorTop.get(k);
          if (cur === undefined || top > cur) floorTop.set(k, top);
          const col = gz * NX + gx;
          if (!(lowFloor[col] <= top)) lowFloor[col] = top;
          if (!(highFloor[col] >= top)) highFloor[col] = top;
        }
      }
    }
  }
  if (span) for (const [col, [y0, y1]] of span) {
    const gx = col % NX, gz = Math.floor(col / NX);
    for (let y = y0; y <= y1; y++) { const k = vi(gx, y, gz); if (label > lab[k]) lab[k] = label; }
  }
}
console.log(`${triCount} tam giác có va chạm`);

// ───── Nền dưới sàn thấp nhất; cột không có sàn: đặc tới khối cao nhất có hình ─────
let boundaryCols = 0;
for (let gz = 0; gz < NZ; gz++) for (let gx = 0; gx < NX; gx++) {
  const col = gz * NX + gx, f = lowFloor[col];
  if (!Number.isNaN(f)) {
    const top = Math.floor((f - 1e-3) / RES);   // khối chứa mặt sàn (đã đánh dấu ở trên)
    for (let y = 0; y < top; y++) { const k = vi(gx, y, gz); if (!lab[k]) lab[k] = L.fill; }
    // Trên tầm với (cao hơn sàn cao nhất của cột + C.reach.clear, và trên mặt sàn thấp nhất ≥ C.reach.min m): mép mái,
    // lan can tầng trên, đầu hồi nhô ra phố… gộp thành một khối liền tới đỉnh (làm tròn như mái)
    const cap = Math.ceil(Math.max(f + C.reach.min, highFloor[col] + C.reach.clear) / RES);
    let lo = -1, hi = -1;
    for (let y = cap; y < NY; y++) if (lab[vi(gx, y, gz)]) { if (lo < 0) lo = y; hi = y; }
    if (lo >= 0) {
      const q = Math.round(C.roofStep / RES), t2 = Math.min(NY - 1, Math.ceil((hi + 1) / q) * q - 1);
      for (let y = lo; y <= t2; y++) lab[vi(gx, y, gz)] = L.fill;
    }
    continue;
  }
  let hi = -1;
  for (let y = NY - 1; y >= 0; y--) if (lab[vi(gx, y, gz)]) { hi = y; break; }
  // Trong nhà / mái (không ai vào được): đỉnh cột làm tròn lên bậc C.roofStep m → mái dốc, gờ mái không vỡ thành vô số hộp
  if (hi >= 0) {
    const q = Math.round(C.roofStep / RES), top = Math.min(NY - 1, Math.ceil((hi + 1) / q) * q - 1);
    for (let y = 0; y <= top; y++) lab[vi(gx, y, gz)] = L.fill;
  }
  else { boundaryCols++; for (let y = 0; y < NY; y++) lab[vi(gx, y, gz)] = L.boundary; }
}

// ───── Không khí loang từ lớp trên cùng; khối rỗng kín → đặc ─────
const air = new Uint8Array(N);
const Q = new Int32Array(1 << 24);
let qh = 0, qt = 0, qn = 0;
const push = (k) => { air[k] = 1; Q[qt] = k; qt = (qt + 1) & (Q.length - 1); qn++; if (qn >= Q.length) throw new Error('Hàng loang đầy'); };
for (let gz = 0; gz < NZ; gz++) for (let gx = 0; gx < NX; gx++) { const k = vi(gx, NY - 1, gz); if (!lab[k]) push(k); }
while (qn > 0) {
  const k = Q[qh]; qh = (qh + 1) & (Q.length - 1); qn--;
  const gx = k % NX, gz = Math.floor(k / NX) % NZ, gy = Math.floor(k / (NX * NZ));
  if (gx > 0 && !lab[k - 1] && !air[k - 1]) push(k - 1);
  if (gx < NX - 1 && !lab[k + 1] && !air[k + 1]) push(k + 1);
  if (gz > 0 && !lab[k - NX] && !air[k - NX]) push(k - NX);
  if (gz < NZ - 1 && !lab[k + NX] && !air[k + NX]) push(k + NX);
  if (gy > 0 && !lab[k - NX * NZ] && !air[k - NX * NZ]) push(k - NX * NZ);
  if (gy < NY - 1 && !lab[k + NX * NZ] && !air[k + NX * NZ]) push(k + NX * NZ);
}
let enclosed = 0;
for (let k = 0; k < N; k++) if (!lab[k] && !air[k]) { lab[k] = L.fill; enclosed++; }

// ───── Cầu thang (C.stairs): xoá khối trong vùng, thay bằng hộp từng bậc ─────
const stairBoxesOut = [];
for (const st of C.stairs ?? []) {
  const [x0, x1, z0, z1, y0, y1] = st.region;
  for (const [a0, a1, b0, b1, c0, c1] of [st.region, ...(st.clear ?? [])])
    for (let gy = Math.round(c0 / RES); gy < Math.round(c1 / RES); gy++)
      for (let gz = Math.round((b0 - Z0) / RES); gz < Math.round((b1 - Z0) / RES); gz++)
        for (let gx = Math.round((a0 - X0) / RES); gx < Math.round((a1 - X0) / RES); gx++) lab[vi(gx, gy, gz)] = 0;
  const tops = new Map();
  for (const [i, m] of worldM) {
    if (nodes[i].name !== st.node) continue;
    const mesh = json.meshes[nodes[i].mesh];
    for (const prim of mesh?.primitives ?? []) {
      if (json.materials[prim.material]?.name !== st.material) continue;
      const v = verts(m, prim), idx = indices(prim, v.length / 3);
      for (let t = 0; t < idx.length; t += 3) {
        const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]].map((k) => [v[k * 3], v[k * 3 + 1], v[k * 3 + 2]]);
        if (Math.abs(a[1] - b[1]) > 1e-3 || Math.abs(a[1] - c[1]) > 1e-3) continue;   // chỉ mặt nằm ngang
        const cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3, y = a[1];
        if (cx < x0 || cx > x1 || cz < z0 || cz > z1 || y <= y0 + 0.05 || y > y1 + 0.6) continue;
        const key = y.toFixed(2);
        const r = tops.get(key) ?? { y, minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
        for (const p of [a, b, c]) { r.minX = Math.min(r.minX, p[0]); r.maxX = Math.max(r.maxX, p[0]); r.minZ = Math.min(r.minZ, p[2]); r.maxZ = Math.max(r.maxZ, p[2]); }
        tops.set(key, r);
      }
    }
  }
  if (!tops.size) throw new Error(`C.stairs: không thấy bậc nào của ${st.node} / ${st.material}`);
  // Chỉ mặt có dáng bậc (dài theo bề ngang, nông theo chiều leo); thanh viền mép lỗ cầu thang ở tầng trên (rộng 0,1 m)
  // không phải bậc
  const steps = [...tops.values()].filter((r) => Math.max(r.maxX - r.minX, r.maxZ - r.minZ) >= 0.8 && Math.min(r.maxX - r.minX, r.maxZ - r.minZ) >= 0.2)
    .sort((p, q) => p.y - q.y);
  // Hộp từng bậc không đủ: thân người (vuông 0,8 m) đứng cạnh chân thang chạm 2–3 bậc cùng lúc → cao hơn mức bước,
  // không bước từ bên hông lên được. Thay bằng mặt dốc trơn theo mép bậc: đoạn chân dài 0,8 m chỉ nâng 0,3 m (bước từ
  // bên hông vào được), đoạn sau tới bậc trên cùng / mép sàn tầng trên.
  const lo = steps[0], hi = steps[steps.length - 1];
  const sx0 = Math.max(x0, Math.min(...steps.map((r) => r.minX))), sx1 = Math.min(x1, Math.max(...steps.map((r) => r.maxX)));
  const alongZ = Math.abs(hi.minZ + hi.maxZ - lo.minZ - lo.maxZ) > Math.abs(hi.minX + hi.maxX - lo.minX - lo.maxX);
  if (!alongZ) throw new Error('C.stairs: hiện chỉ hỗ trợ cầu thang leo theo trục z');
  // Hướng leo: −z (mặc định theo bậc thấp / cao) hoặc +z; st.up ghi rõ khi hai đợt thang chồng vùng nhau
  const up = st.up ?? (hi.minZ > lo.minZ ? 1 : -1);
  // Đầu dốc: mép sàn tầng trên (st.top = [z, y]) nếu bậc trên cùng lọt dưới sàn, không thì bậc trên cùng
  const [zTop, yTop] = st.top ?? [up < 0 ? hi.minZ : hi.maxZ, hi.y];
  // st.foot = [dài, nâng]: đoạn chân dài hơn khi lối vào hông chỉ ở xa chân thang (bị quầy / tường chắn sát chân)
  const [fLen, fRise] = st.foot ?? [0.8, 0.3];
  // Chân dốc: mép vùng phía thấp (st.from ghi rõ) hoặc mép bậc thấp nhất
  const zFoot = st.from ?? (up < 0 ? Math.min(z1, lo.maxZ) : Math.max(z0, lo.minZ)), zMid = zFoot + up * fLen, yMid = y0 + fRise;
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const box = (minY, maxY, za, zb) => stairBoxesOut.push({ type: 'building', min: [r3(sx0), r3(minY), r3(Math.min(za, zb))], max: [r3(sx1), r3(maxY), r3(Math.max(za, zb))], ramp: { axis: 'z', up } });
  // st.manual: không dựng mặt dốc tự động, chỉ dùng st.ramps / st.boxes (cầu thang chữ L do game dựng hình)
  if (!st.manual) { box(y0, yMid, zFoot, zMid); box(yMid, yTop, zMid, zTop); }
  // st.boxes: khối đặc (chiếu nghỉ)
  for (const [a0, a1, b0, b1, c0, c1] of st.boxes ?? []) stairBoxesOut.push({ type: 'building', min: [a0, c0, b0], max: [a1, c1, b1] });
  // st.lips: vách vô hình dọc hông mặt dốc giáp phố (hông thang là tường gạch đặc; chỗ mặt dốc cao vừa sát mức bước,
  // lưới đi lại tưởng bước hông lên được mà va chạm từng khung hình lại chặn → bot kẹt). Cao hết thân người: vách thấp
  // thì lưới lại coi đỉnh vách là chỗ đứng.
  for (const [a0, a1, b0, b1, c0, c1] of st.lips ?? []) stairBoxesOut.push({ type: 'boundary', min: [a0, c0, b0], max: [a1, c1, b1] });
  // st.ramps: mặt dốc [x0, x1, z0, z1, y0, y1, trục, hướng] (cầu thang chữ L: hình ở src/world/dnStairs.ts)
  for (const [a0, a1, b0, b1, c0, c1, axis, rup] of st.ramps ?? []) stairBoxesOut.push({ type: 'building', min: [a0, c0, b0], max: [a1, c1, b1], ramp: { axis, up: rup } });
  console.log(`cầu thang ${st.node}: ${steps.length} bậc → mặt dốc z ${zFoot.toFixed(2)}…${zTop.toFixed(2)}, cao ${y0}…${yTop}`);
}

// ───── Gộp khối thành hộp ─────
/** Nhóm gộp: tường, nhà, nền, ruột kín cùng một loại (đều là tường). */
const group = (l) => (l === L.floor || l === L.fill || l === L.building ? L.building : l);
const done = new Uint8Array(N);
const boxes = [];
for (let gy = 0; gy < NY; gy++) for (let gz = 0; gz < NZ; gz++) for (let gx = 0; gx < NX; gx++) {
  const k0 = vi(gx, gy, gz);
  if (!lab[k0] || done[k0]) continue;
  const g = group(lab[k0]);
  const ok = (x, y, z) => { const k = vi(x, y, z); return lab[k] && !done[k] && group(lab[k]) === g; };
  // Đứng trước rồi mới ngang: cột nền / nhà thành khối liền từ đáy lên (không thành nhiều lớp mỏng chồng nhau — lưới đi lại
  // phải xét từng lớp ở mỗi ô)
  let y1 = gy; while (y1 + 1 < NY && ok(gx, y1 + 1, gz)) y1++;
  let x1 = gx;
  growX: while (x1 + 1 < NX) { for (let y = gy; y <= y1; y++) if (!ok(x1 + 1, y, gz)) break growX; x1++; }
  let z1 = gz;
  growZ: while (z1 + 1 < NZ) { for (let y = gy; y <= y1; y++) for (let x = gx; x <= x1; x++) if (!ok(x, y, z1 + 1)) break growZ; z1++; }
  for (let y = gy; y <= y1; y++) for (let z = gz; z <= z1; z++) for (let x = gx; x <= x1; x++) done[vi(x, y, z)] = 1;
  // Mặt trên: mặt sàn thật nếu cả lớp trên cùng của hộp là sàn cùng một độ cao
  let top = (y1 + 1) * RES;
  if (g === L.building) {
    let lo = Infinity, hi = -Infinity, all = true;
    for (let z = gz; z <= z1 && all; z++) for (let x = gx; x <= x1; x++) {
      const f = floorTop.get(vi(x, y1, z));
      if (f === undefined) { all = false; break; }
      lo = Math.min(lo, f); hi = Math.max(hi, f);
    }
    if (all && hi - lo < 0.03) top = Math.min(top, lo);
  }
  // Vật khác (thùng, xe, sạp…): loại theo khối đa số — ở đây cả hộp cùng nhóm nên lấy loại ở góc
  const type = TYPE[g === L.building ? L.building : lab[k0]];
  const r3 = (v) => Math.round(v * 1000) / 1000;
  boxes.push({ type, min: [r3(X0 + gx * RES), r3(gy * RES), r3(Z0 + gz * RES)], max: [r3(X0 + (x1 + 1) * RES), r3(top), r3(Z0 + (z1 + 1) * RES)] });
}

// ───── Gộp lần hai: hai hộp cùng loại, cùng mặt cắt, nằm sát nhau theo một trục → một hộp (lặp tới khi hết gộp được) ─────
{
  const before = boxes.length;
  let changed = true;
  while (changed) {
    changed = false;
    for (let ax = 0; ax < 3; ax++) {
      const o1 = (ax + 1) % 3, o2 = (ax + 2) % 3;
      const groups = new Map();
      for (const b of boxes) {
        const key = `${b.type}|${b.min[o1]}|${b.max[o1]}|${b.min[o2]}|${b.max[o2]}`;
        let g = groups.get(key); if (!g) groups.set(key, g = []); g.push(b);
      }
      const out = [];
      for (const g of groups.values()) {
        g.sort((p, q) => p.min[ax] - q.min[ax]);
        let cur = g[0];
        for (let i = 1; i < g.length; i++) {
          const b = g[i];
          if (Math.abs(b.min[ax] - cur.max[ax]) < 1e-6) { cur = { ...cur, max: cur.max.map((v, k) => (k === ax ? b.max[ax] : v)) }; changed = true; }
          else { out.push(cur); cur = b; }
        }
        out.push(cur);
      }
      boxes.length = 0; boxes.push(...out);
    }
  }
  console.log(`gộp lần hai: ${before} → ${boxes.length} hộp`);
}
{ const n = fitBoxes(boxes, new SoupGrid(soup)); console.log(`thu sát hình: ${n.rails} lan can, ${n.tops} chóp đồ vật`); }
boxes.push(...stairBoxesOut);

// ───── Lưới ô (radar dự phòng): ô đi được nếu phần lớn diện tích có sàn trống phía trên ─────
const per = Math.round(C.cell / RES);
const rows = [];
for (let r = 0; r < C.grid; r++) {
  let row = '';
  for (let c = 0; c < C.grid; c++) {
    let walk = 0;
    for (let z = r * per; z < (r + 1) * per; z++) for (let x = c * per; x < (c + 1) * per; x++) {
      const f = lowFloor[z * NX + x];
      if (Number.isNaN(f)) continue;
      const y0 = Math.floor((f + 0.05) / RES);
      let free = true;
      for (let y = y0; y < Math.min(NY, y0 + Math.ceil(1.8 / RES)); y++) if (lab[vi(x, y, z)]) { free = false; break; }
      if (free) walk++;
    }
    row += walk > per * per * 0.35 ? '.' : '#';
  }
  rows.push(row);
}

// ───── Điểm mốc ─────
const [ox, oy, oz] = C.offset;
const byName = new Map();
for (const [i] of worldM) if (nodes[i].name) byName.set(nodes[i].name, i);
const markers = {};
const put = (name, x, y, z, extras = {}) => { markers[name] = { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, z: Math.round(z * 1000) / 1000, fx: 0, fz: 1, extras }; };
const posOf = (name) => { const i = byName.get(name); if (i === undefined) throw new Error(`Thiếu điểm mốc ${name}`); const m = worldM.get(i); return [m[12], m[13], m[14]]; };
/** Độ cao mặt sàn thấp nhất tại (x, z) (đã dời). */
const floorY = (x, z) => { const f = lowFloor[Math.floor((z - Z0) / RES) * NX + Math.floor((x - X0) / RES)]; return Number.isNaN(f) ? 0 : f; };
for (const [s, name] of Object.entries(C.sites)) {
  const e = nodes[byName.get(name)].extras ?? {};
  let [x, , z] = posOf(name);
  // DaNang.glb v5 dời điểm mốc khu bom (+11 m / +5 m theo z, ghi moved_from_z) mà không dời tấm lát khu bom trên sàn
  // (sân Tháp Chăm, sạp giữa chợ Hàn) → chữ A / B và viền sơn đỏ lệch khỏi khu thật. Đặt khu về chỗ tấm lát.
  if (typeof e.moved_from_z === 'number') z = e.moved_from_z + oz;
  const [dx, dz] = C.siteShift?.[s] ?? [0, 0];
  x += dx; z += dz;
  put(`site_${s}`, x, floorY(x, z), z, { size: e.size ?? [16, 4, 16] });
}
for (const [t, prefix] of Object.entries(C.spawns)) {
  // 10 chỗ trong .glb, game dùng 5: lấy cách quãng cho trải đều
  const list = [...byName.keys()].filter((k) => k.startsWith(prefix)).sort();
  [0, 2, 4, 6, 8].forEach((k, j) => { const [x, , z] = posOf(list[k % list.length]); put(`spawn_${t}_${j + 1}`, x, floorY(x, z), z); });
}
const areaRect = (name) => {
  const e = nodes[byName.get(name)].extras;
  return { x0: e.bounds_min[0] + ox, z0: e.bounds_min[2] + oz, x1: e.bounds_max[0] + ox, z1: e.bounds_max[2] + oz, y: e.bounds_min[1] + oy };
};
for (const [t, name] of Object.entries(C.buy)) {
  const r = areaRect(name);
  put(`buyzone_${t}`, (r.x0 + r.x1) / 2, r.y, (r.z0 + r.z1) / 2, { size: [r.x1 - r.x0, 4, r.z1 - r.z0] });
}
// Tên vị trí: các vùng "callout" của .glb (trừ hai bãi xuất phát). Khoá không dấu, tên có dấu ghi ở label.
const ascii = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
for (const [i] of worldM) {
  const n = nodes[i], e = n.extras;
  if (e?.type !== 'callout' || Object.values(C.buy).includes(n.name)) continue;
  const label = e.name.replace(/^([AB]) – /, '');
  const [x, y, z] = posOf(n.name);
  put(`callout_${ascii(label)}`, x, y, z, { label });
}

// radar 'nav': game dựng mặt bằng radar từ lưới đi lại (mặt đất không ở y = 0 nên không vẽ theo hộp được)
// flags: lá cờ đỏ sao vàng (đỉnh mép cán, trục cột đi xuống, hướng bay của mô hình, cao, dài, dài cột) → game dựng cờ bay
// Mặt nước lội được (kênh): ô mặt nước vật liệu "water" dưới mặt phố gộp thành hình chữ nhật → collider 'wade'
// (max[1] = độ cao mặt nước; game cho đi chậm, có tiếng lội khi chân dưới mặt nước — người dùng 2026-12-13)
const wades = [];
{
  const cells = [];
  for (const [i, m] of worldM) {
    const n = nodes[i];
    if (n.mesh === undefined) continue;
    for (const prim of json.meshes[n.mesh].primitives) {
      if (json.materials[prim.material]?.name !== 'water') continue;
      const v = verts(m, prim), idx = indices(prim, v.length / 3);
      for (let t = 0; t < idx.length; t += 3) {
        const xs = [0, 1, 2].map((k) => v[idx[t + k] * 3]), ys = [0, 1, 2].map((k) => v[idx[t + k] * 3 + 1]), zs = [0, 1, 2].map((k) => v[idx[t + k] * 3 + 2]);
        // chỉ mặt nước thấp hơn mặt phố (y 4): bể / đài phun cao hơn phố thì người đứng quanh không phải đang lội
        if (Math.max(...ys) - Math.min(...ys) > 0.01 || ys[0] > 3.5) continue;
        cells.push([r3(Math.min(...xs)), r3(Math.max(...xs)), r3(Math.min(...zs)), r3(Math.max(...zs)), r3(ys[0])]);
      }
    }
  }
  // tam giác cùng khung → một ô; ô liền nhau cùng hàng (cùng z, cùng y) → một dải
  const key = (c) => c.join(',');
  const uniq = [...new Map(cells.map((c) => [key(c), c])).values()].sort((a, b) => a[2] - b[2] || a[3] - b[3] || a[4] - b[4] || a[0] - b[0]);
  for (const c of uniq) {
    const last = wades[wades.length - 1];
    if (last && last[2] === c[2] && last[3] === c[3] && last[4] === c[4] && Math.abs(last[1] - c[0]) < 1e-3) last[1] = c[1];
    else if (!(last && last[2] === c[2] && last[3] === c[3] && last[4] === c[4] && c[0] >= last[0] && c[1] <= last[1])) wades.push([...c]);
  }
  for (const [x0, x1, z0, z1, y] of wades) boxes.push({ type: 'wade', min: [x0, y - 2, z0], max: [x1, y, z1] });
  console.log(`mặt nước lội được: ${uniq.length} ô → ${wades.length} dải`);
}
const out = { source: C.src.split('/').pop(), radar: 'nav', flags: FLAGS, navGrid: { cell_size: C.cell, origin_xz: [C.origin, C.origin], rows }, colliders: boxes, markers };
writeFileSync(JSON_ARG?.slice(7) || C.json, JSON.stringify(out));
const count = (t) => boxes.filter((b) => b.type === t).length;
console.log(`${C.json}: ${boxes.length} hộp (nhà/nền ${count('building')}, thùng ${count('crate')}, xe ${count('vehicle')}, sạp ${count('stall')}, lan can ${count('railing')}, bồn ${count('planter')}, tường vô hình ${count('boundary')}), ` +
  `${Object.keys(markers).length} điểm mốc, khối kín lấp ${enclosed}, cột không sàn không hình ${boundaryCols}`);
