# Gói mô hình .glb – Điểm Nóng (Phố Chợ)

Gói này có 130 file .glb, tổng dung lượng khoảng 21 MB. Toàn bộ đều là mô hình low-poly nguyên bản, dựng bằng code, không dùng tài sản của CS:GO.

Quy ước chung:
- Đơn vị mét, trục Y hướng lên.
- Nhân vật và súng quay mặt về **+Z**.
- Tay góc nhìn thứ nhất nằm trong không gian camera: camera đặt ở gốc tọa độ, nhìn về **−Z**.

## Cấu trúc thư mục

| Thư mục | Nội dung |
| --- | --- |
| `characters/` | 10 nhân vật: 5 cảnh sát (phe Phòng thủ) và 5 ăn trộm (phe Tấn công). Thêm file `tp_animations.glb` chứa 75 hoạt ảnh góc nhìn thứ ba dùng chung |
| `weapons/` | Mô hình vũ khí góc nhìn thứ ba: 34 súng, dao, 4 lựu đạn, bom |
| `fp/police/`, `fp/thief/` | Góc nhìn thứ nhất cho từng vũ khí, mỗi đội một bộ (39 file/đội). Tay và vũ khí gộp sẵn trong cùng file |
| `map/map_pho_cho.glb` | Map Phố Chợ: lớp hình ảnh, lớp va chạm `col_*`, các điểm mốc và lưới đường đi |
| `preview/` | Ảnh xem trước |
| `src/` | Mã Python để sinh lại toàn bộ gói |

## 10 nhân vật (`characters/`)

| File | Nhân vật |
| --- | --- |
| `police_canh_sat_khu_vuc.glb` | Cảnh sát khu vực: áo xanh ô liu, mũ kê-pi viền đỏ, cầu vai, phù hiệu cổ đỏ |
| `police_co_dong.glb` | Cảnh sát cơ động: quân phục rằn ri, mũ chống bạo động, áo giáp ghi chữ "CẢNH SÁT" |
| `police_dac_nhiem.glb` | Đặc nhiệm: đồ đen, trùm mặt, mũ chiến thuật, kính bảo hộ |
| `police_hinh_su.glb` | Cảnh sát hình sự: áo sơ mi xám, quần jean, áo giáp "CẢNH SÁT", mũ lưỡi trai |
| `police_tuan_tra.glb` | Cảnh sát tuần tra: áo phản quang vàng chanh ghi "CẢNH SÁT", mũ bảo hiểm |
| `thief_khan_ran.glb` | Trộm khăn rằn: mũ bảo hiểm nửa đầu, khăn rằn che mặt |
| `thief_ao_chong_nang.glb` | Trộm áo chống nắng: trùm mũ, khẩu trang, kính đen |
| `thief_xam_tro.glb` | Trộm xăm trổ: áo ba lỗ, hình xăm kín tay, mũ đội ngược, dây chuyền vàng |
| `thief_so_mi_hoa.glb` | Trộm sơ mi hoa: kính đen, tóc vuốt keo, dây chuyền vàng |
| `thief_hoodie.glb` | Trộm áo hoodie: mũ len, khẩu trang đen |

**Khung xương chung** cho cả 10 nhân vật:
- `Root, Hips, Spine, Chest, Neck, Head`
- Tay: `UpperArm/LowerArm/Hand_L/R`
- Chân: `UpperLeg/LowerLeg/Foot_L/R`
- Hai điểm gắn súng: `WeaponSocket` (súng chính) và `WeaponSocket_L` (khẩu súng thứ hai khi cầm 2 súng)

### Hoạt ảnh góc nhìn thứ ba (`characters/tp_animations.glb`)

Mọi hoạt ảnh đều đặt tên theo dạng `<Động tác>_<Kiểu cầm>`.

**Kiểu cầm** ghi trong `extras.tp_hold` của từng vũ khí:
- `Pistol`, `Dual`, `SMG`, `Rifle`, `Sniper`, `Shotgun`, `MG`, `Knife`, `Grenade`

**Động tác chung** cho mọi kiểu cầm:
- `Idle`, `Walk`, `Run`, `CrouchIdle`, `CrouchWalk`, `Jump`

**Động tác riêng:**
- Súng: `Fire`, `Reload`. Riêng súng đôi có thêm `FireL_Dual` (bắn tay trái).
- Dao: `Slash_Knife`, `Stab_Knife`.
- Lựu đạn: `Throw_Grenade`, `Lob_Grenade`.

**Hai hoạt ảnh dùng chung cho mọi kiểu cầm:** `Death` và `Plant` (quỳ đặt bom).

## Vũ khí (`weapons/`)

| Nhóm | File |
| --- | --- |
| Súng lục (10) | `glock18, usp_s, p2000, p250, dual_berettas, tec9, five_seven, cz75, deagle, r8` |
| Tiểu liên (7) | `mac10, mp9, mp7, mp5sd, ump45, p90, bizon` |
| Súng trường (7) | `ak47, m4a4, m4a1s, galil, famas, aug, sg553` |
| Bắn tỉa (4) | `ssg08, awp, g3sg1, scar20` |
| Shotgun (4) | `nova, xm1014, mag7, sawedoff` |
| Súng máy (2) | `m249, negev` |
| Khác | `dao`, `luu_no`, `luu_khoi`, `luu_chop`, `luu_chay`, `bom` |

**Gốc tọa độ** của mỗi súng đặt ở chỗ tay phải cầm. **Điểm mốc chung:**
- `Muzzle`: đầu nòng
- `LeftHandGrip`: chỗ đặt tay trái
- `Sight`: điểm ngắm thẳng hàng với mắt
- `Eject`: chỗ vỏ đạn văng ra
- `Magazine` + `MagWell`: băng đạn và vị trí lắp băng

**Bộ phận chuyển động riêng:**
- `Pump`: tay kéo của shotgun bơm
- `Bolt`: khóa nòng của súng bắn tỉa lên đạn tay
- `Cylinder`: ổ quay của R8
- `PinRing`: khoen chốt của lựu đạn

**Thông tin trong `extras`:**
- `class`: nhóm súng
- `team`: phe dùng được (`T`, `CT` hoặc `both`)
- `tp_hold`: kiểu cầm ở góc nhìn thứ ba
- `action`: cách bắn (`auto`, `semi`, `burst`, `bolt`, `pump`, `revolver`)
- `reload`: cách nạp (`mag`, `shell`, `box`, `revolver`, `dual`)
- `scope_zoom`: mức phóng của ống ngắm (nếu có)

## Góc nhìn thứ nhất (`fp/<đội>/<vũ khí>.glb`)

Mỗi file gồm tay của đội đó, vũ khí gắn sẵn, và các hoạt ảnh làm khớp đúng điểm cầm của khẩu súng đó. Chỉ cần gắn node gốc vào camera.

**Hoạt ảnh của súng:**
- **Chung:** `Idle`, `Walk`, `Run`, `Draw`, `Fire`, `Inspect`.
- **Nạp đạn:**
  - Súng dùng băng: `Reload`. Băng đạn rời khỏi súng, theo tay trái rồi lắp lại.
  - Shotgun nạp từng viên: `ReloadStart`, `ReloadShell` (lặp một lần cho mỗi viên, có viên đạn trên tay), `ReloadEnd`.
- **Động tác khi bắn:**
  - Shotgun bơm: `Fire` có động tác kéo bơm.
  - Súng bắn tỉa lên đạn tay (AWP, SSG 08): `Fire` có động tác kéo khóa nòng.
- **Súng đôi:** có thêm `FireLeft`.

**Hoạt ảnh của dao:**
- `Idle`, `Walk`, `Run`, `Draw`, `Slash`, `Slash2`, `Stab`, `Inspect`.
- Thời điểm trúng đòn ghi trong `extras.hit_time`.

**Hoạt ảnh của lựu đạn:**
- `Idle`, `Walk`, `Run`, `Draw`, `PullPin`, `Throw`, `Lob`.
- Lựu đạn trên tay tự ẩn đúng lúc rời tay, thời điểm ghi trong `extras.release_time`.
- Khoen chốt tự ẩn khi rút ra.

## Map Phố Chợ (`map/map_pho_cho.glb`)

Bố cục giữ nguyên như bản trước:
- **Khu A:** chợ
- **Khu B:** ngã tư
- **Giữa bản đồ:** công viên
- **Hai đường bên:** Đường lớn và Hẻm nhỏ

Lớp va chạm, điểm xuất phát, vùng mua đồ và lưới đường đi cũng giữ nguyên.

**Những thay đổi ở bản này:**
- **Màu dịu hơn:** tường vàng nhạt, kem, xám; bảng hiệu đỏ đô, xanh than, xanh rêu.
- **42 biển hiệu chữ Việt**, ví dụ: Phở bò, Cơm tấm, Bánh mì, Tạp hóa, Sửa xe máy, Nhà thuốc, Tiệm vàng bạc, Bia hơi, Làm chìa khóa...
- **Chữ Việt khác trên map:**
  - Cổng chợ đỏ ghi **"CHỢ PHỐ CŨ"**, có treo lồng đèn
  - Băng rôn "THANH LÝ – XẢ KHO – GIÁ RẺ" và "MỪNG KHAI TRƯƠNG"
  - Bảng tên đường màu xanh: Hẻm 42, Ngõ Chợ, Đường Hoa Sữa...
  - Biển số nhà
  - Quảng cáo sơn tường: Khoan cắt bê tông, Hút hầm cầu, Cấm đổ rác...
  - Giấy dán "Cho thuê nhà", "Bán nhà chính chủ"
  - Chữ "KHU A", "KHU B" sơn trên tường
- **Đồ vật Việt Nam:**
  - Xe bánh mì, xe vé số, quán cóc bàn inox với ghế nhựa
  - Gánh hàng rong, nón lá, bao gạo, lu nước
  - Cửa sắt xếp, công tơ điện, loa phường, dây lồng đèn
  - Quần áo phơi ngoài ban công
- **Chữ** nằm trong một ảnh texture 2048×2048 nhúng sẵn trong file. Vật liệu `sign` dùng cho biển hiệu, vật liệu `decal` (nền trong suốt) dùng cho chữ sơn tường.

Node `Collision` chứa 89 hộp va chạm, cách dùng giống bản trước: ẩn đi khi chơi và đọc hộp ra thành vật cản.

## Map Hà Nội và Sài Gòn, bản 2 (`map/map_ha_noi.glb`, `map/map_sai_gon.glb`)

Hai map có bố cục **nguyên bản**, không chép map của CS:GO. Bản 2 được làm lại để gần nhịp chơi kiểu Dust II và Italy hơn: có **độ cao** (bục, dốc, cầu thang), cửa đôi, ban công, hầm. Mỗi map rộng 128 × 128 m.

**Sài Gòn, bản 3** (`map_saigon3.py`, **3 khu bom**, cả 3 gần cảnh sát; bắc ở trên):
- **Cảnh sát:** sân cao 1,2 m phía trên. Phố cao sang B (tây) và cầu thang lên A (đông); cầu thang xuống C, dốc giữa xuống phố giữa.
- **Khu A, Bến cảng (1,8 m):** góc đông bắc, sát sông. Vào từ cảnh sát, từ **dốc lên A** cuối đại lộ dài 56 m, và từ **bờ kè (cao 1,8 m)** đi lên bằng cầu thang từ quảng trường.
- **Khu B, Chợ + tháp đồng hồ (1,2 m):** góc tây bắc. Vào từ cảnh sát, cầu thang **hẻm lên B**, và **lối B-C** (dốc ngắn từ C).
- **Khu C, Bến kênh (mặt đất):** ngay dưới sân cảnh sát, mở ra phố giữa và quảng trường.
- **Giữa:** quảng trường lớn, **cầu kênh** sang đại lộ, **phố hông** sang hầm.
- **Hầm trên / hầm dưới (có mái):** từ phía ăn trộm lên hẻm B và ra quảng trường. Ăn trộm ở dưới, phố **cửa đôi** sang góc đại lộ.
- Ô khu C trong lưới là chữ `C` (khác `c` = hầm thấp); điểm mốc `site_C`.

**Sài Gòn, bản 2** (`map_saigon2.py`, nhịp kiểu Dust II, tông vàng cát, giữ để tham khảo):
- **Khu xuất phát cảnh sát:** sân cao 1,2 m, nằm giữa hai khu bom.
- **Đường dài (đại lộ):** đi từ T qua **cửa đôi**, chạy thẳng giữa hai hàng cây dầu, rồi **leo dốc lên Khu A**.
- **Khu A, Bến Cảng:** nằm trên **bục cao 1,8 m**, có container, cần cẩu, ghe bên sông.
- **Lối tắt (bờ kè):** từ giữa map leo **cầu thang lên lối đi trên cao 1,8 m**, rồi vào thẳng Khu A.
- **Giữa map:** con đường dài có **cửa đôi** ở phía cảnh sát, cầu qua kênh, và **cửa hông** sang Khu B.
- **Đường hầm hai tầng:** hầm trên xuyên qua chung cư cũ, xuống **cầu thang** để vào Khu B (Chợ, có tháp đồng hồ). Hầm dưới rẽ ra giữa map.

**Phố Cổ Hà Nội, bản 3** (`map_hanoi3.py`, chật, nhiều góc rẽ, đấu gần; bắc ở trên):
- **Cảnh sát:** phía trên, cao 1,2 m, có phố trên hai bên. Ba lối xuống Khu A: **cầu thang**, **dốc phố**, và cầu thang lên **ban công 3 m** (bờ cao, nhìn xuống chợ).
- **Khu A, Chợ giữa phố cổ:** chính giữa map. Phía tây có **nhà xuyên** (có mái) nối với **ngõ quanh co**, phía nam có **ngõ hẹp** và đường xuống quảng trường.
- **Ăn trộm:** góc dưới trái. Ngõ quanh co (qua cổng ô) đi lên nhà xuyên; **hầm kho thấp, tối** nối ngõ quanh co với ngõ hẹp; **ngõ zíc zắc** lên **quảng trường cây đa**.
- **Khu B, Bờ hồ:** quảng trường sang qua cửa đôi; hồ, cầu đỏ ra đảo có tháp; **sân thượng 1,2 m** phía bắc (cầu thang hai đầu), nối với phố trên của cảnh sát.
- **Phố đường tàu:** chạy ngang phía nam (có tàu đỗ) rồi rẽ lên Khu B.

**Phố Cổ Hà Nội, bản 2** (`map_hanoi2.py`, nhịp kiểu Italy, giữ để tham khảo):
- **Khu xuất phát cảnh sát:** nằm trên đỉnh **phố dốc**, dốc chạy xuống quảng trường cây đa.
- **Khu A, Chợ:** có **ban công tầng 2 (3 m)** nhìn xuống chợ, đi lên bằng **cầu thang** từ giếng trời.
- **Nhà xuyên:** lối đi trong nhà ống, có các vách ngăn chia thành phòng, nối giữa map với chợ.
- **Đường hầm kho:** từ phía T leo phố dốc, qua **cổng vòm**, xuống cầu thang vào **hầm kho thấp và tối** (trần 2,6 m, có xà gỗ và thùng gỗ) rồi ra chợ.
- **Hành lang tầng trên (1,2 m):** đi từ ngõ trên dốc tới quảng trường, cuối hành lang có cầu thang xuống.
- **Khu B, Bờ Hồ:** **sân thượng 1,2 m**, cầu thang xuống bờ hồ, cầu đỏ ra đảo có tháp ba tầng.
- **Phố đường tàu:** có đoàn tàu đỗ.

**Chi tiết địa phương** (`vn_props2.py`, đặt vừa phải để không rối mắt):
- **Sài Gòn:** ban công chuồng cọp, xe hủ tiếu gõ, xe nước mía, cà phê cóc có lồng chim, xe ba gác (làm chỗ nấp ở đại lộ), hoa giấy, cờ đỏ sao vàng.
- **Hà Nội:** cổng ô mái ngói, miếu nhỏ dưới gốc đa, cây bàng, đèn ông sao Hàng Mã giăng trên phố giữa, cờ, hoa giấy trên ban công, trà đá có lồng chim, xe ba gác.

### Độ cao: cần làm trong code game

- **Sàn cao:** là các hộp `col_floor_*`, kéo từ mặt đất (y = 0) lên tới mặt sàn. Nhân vật đứng được trên nóc hộp.
- **Dốc và cầu thang:** là các bậc `col_step_*`, mỗi bậc cao **không quá 0,25 m**. Bộ điều khiển nhân vật cần có **bước lên bậc (step-up) khoảng 0,3 m**: nếu va vào hộp có nóc cao hơn chân ≤ 0,3 m thì nâng người lên thay vì chặn lại. Có thể dùng `extras.ramp` để biết bậc thuộc ô dốc nào.
- **Trần:** đường hầm và lối có mái có hộp `col_ceiling_*` để chặn nhảy và chặn lựu đạn bay lên.
- **Dữ liệu độ cao cho bot**, nằm trong `scene.extras.nav_grid`:
  - `heights`: độ cao sàn của từng ô.
  - `ramps`: các ô dốc, gồm `axis` (`x` hoặc `z`), `h_from` (độ cao ở mép có chỉ số nhỏ) và `h_to`.
  - `covered`: các ô có mái, kèm chiều cao trần.
  - `max_step`: bước cao tối đa giữa hai ô, bằng 0,25.

  Hai ô kề nhau đi qua lại được khi độ cao ở mép chung chênh nhau ≤ 0,3 m.
- **Điểm mốc** (điểm xuất phát, khu bom, tên vị trí) đã mang sẵn độ cao `y` đúng.

**Sinh lại:**
```
python3 map_hanoi3.py
python3 map_saigon3.py
```
Bản 1 (`map_hanoi.py`, `map_saigon.py`) vẫn còn trong `src` để tham khảo.

## Gắn vào Three.js

```ts
const loader = new GLTFLoader();
const anims = (await loader.loadAsync('/assets/characters/tp_animations.glb')).animations;

// Nhân vật góc nhìn thứ ba: các clip tự khớp theo tên xương
const cop = (await loader.loadAsync('/assets/characters/police_co_dong.glb')).scene;
cop.getObjectByName('WeaponSocket')!.add((await loader.loadAsync('/assets/weapons/m4a4.glb')).scene);
const mixer = new THREE.AnimationMixer(cop);
mixer.clipAction(THREE.AnimationClip.findByName(anims, 'Run_Rifle')).play();

// Súng đôi: gắn thêm node LeftGun vào WeaponSocket_L
const dual = (await loader.loadAsync('/assets/weapons/dual_berettas.glb')).scene;
const leftGun = dual.getObjectByName('LeftGun')!; leftGun.position.set(0, 0, 0);
cop.getObjectByName('WeaponSocket_L')!.add(leftGun);

// Góc nhìn thứ nhất: tay và súng nằm chung một file
const fp = await loader.loadAsync('/assets/fp/police/m4a4.glb');
camera.add(fp.scene);
const fpMixer = new THREE.AnimationMixer(fp.scene);
fpMixer.clipAction(THREE.AnimationClip.findByName(fp.animations, 'Reload')).setLoop(THREE.LoopOnce, 1).play();
```

Trong game:
- **Kiểu cầm của nhân vật:** đọc `extras.tp_hold` của vũ khí để chọn đúng hoạt ảnh góc nhìn thứ ba.
- **Nạp đạn shotgun:** chạy `ReloadShell` một lần cho mỗi viên đạn cần nạp.

## Sinh lại

Cần Python 3, numpy và Pillow, cùng font DejaVu Sans để vẽ chữ Việt. Chạy lần lượt trong thư mục `src`:

```
python3 arsenal.py
python3 tp.py
python3 fp_all.py
python3 map_v2.py
```

## Lưu ý về tên vũ khí

Tên file và tên hiển thị dùng đúng tên súng thật theo danh sách bạn đưa (Glock-18, Desert Eagle, AK-47...). Đây là nhãn hiệu của các hãng sản xuất. Nếu phát hành game rộng rãi, bạn nên cân nhắc đổi tên hiển thị. Chỉ cần sửa trường `name` trong `extras`, không ảnh hưởng gì đến mô hình.
