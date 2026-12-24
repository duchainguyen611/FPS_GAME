# ĐIỂM NÓNG — ĐẶC TẢ CẬP NHẬT 16 NGƯỜI

## 0. Chỉ thị cho Claude Code
Đọc repository hiện tại, xác định engine, networking, hệ thống nhân vật, inventory, shop, map, bot và các mode trước khi sửa. Không giả định tên file/API. Tái sử dụng tài nguyên hiện có, giữ phong cách đồ họa và animation. Lập danh sách file cần sửa, triển khai từng giai đoạn, chạy test sau mỗi giai đoạn. Không xóa chế độ cũ hoặc thay đổi luật ngoài phạm vi. Không báo hoàn thành nếu chưa kiểm thử. Các mục ghi đề xuất là mặc định có thể cấu hình.

## 1. Nhân vật
- Tổng roster chính xác 16 nhân vật: 8 đặc nhiệm, 8 khủng bố. Kiểm kê roster hiện tại; bổ sung nhân vật còn thiếu, không tạo trùng ID. Nếu hiện có 15 thì thêm đúng một.
- Đặc nhiệm giữ đồng phục và nhận diện hiện tại, 8 khuôn mặt riêng; dùng chung bộ tay first-person hiện có.
- Khủng bố có 8 bộ first-person riêng, đồng bộ tay áo, găng, màu và chất liệu với third-person của từng nhân vật.

| ID logic | Trang phục khủng bố đề xuất | Tay first-person |
|---|---|---|
| T01 | Áo chống nắng | Tay dài vải mỏng |
| T02 | Hoodie | Tay nỉ, bo cổ tay |
| T03 | Sơ mi hoa | Tay áo họa tiết hoặc tay trần theo model |
| T04 | Áo cộc, xăm trổ | Tay trần có hình xăm |
| T05 | Áo khoác denim | Tay denim, đường chỉ |
| T06 | Áo khoác thể thao | Tay vải thể thao có sọc |
| T07 | Sơ mi caro | Tay caro xắn gấu |
| T08 | Áo khoác kaki | Tay kaki có đường may |

Ưu tiên trang phục đã tồn tại hơn danh sách đề xuất. Không đổi thiết kế nhân vật chỉ để khớp bảng. Dùng chung skeleton và animation nếu tương thích; mỗi skin có mapping viewmodel riêng. Giữ vị trí camera, FOV, ADS, thời gian rút súng, reload và hitbox công bằng. Kiểm tra mọi vũ khí, dao, lựu đạn, chuyển vũ khí, inspect, reload, chết và hồi sinh; không clipping, ngón tay biến dạng hoặc sai tay áo. Chỉ render viewmodel của người chơi local.

## 2. Chế độ mới: Đấu đội (Team Deathmatch)
- Hai đội 8 vs 8, tối đa 16 người tính cả bot. Không có mục tiêu đặt/gỡ bom, không loại người chơi khỏi trận khi chết.
- Một trận 600 giây, server quản lý đồng hồ và điểm. Mỗi kill đối phương hợp lệ +1 điểm cho đội. Không cộng điểm cho tự sát hoặc teamkill. Không kết thúc sớm theo giới hạn kill.
- Hết 600 giây: đội nhiều mạng hơn thắng; bằng điểm thì hòa (đề xuất). Chốt điểm server, không nhận kill sau khi hết giờ.
- Hồi sinh sau đúng 3 giây kể từ khi chết nếu trận vẫn diễn ra. HUD hiển thị đếm ngược. Khôi phục đầy máu và đạn, cấp lại trang bị theo quy tắc loadout. Hủy timer hồi sinh khi trận kết thúc hoặc người chơi rời phòng.
- Đề xuất: tắt friendly fire, bảo vệ hồi sinh 2 giây hoặc đến khi người chơi khai hỏa, tùy điều kiện nào đến trước. Không sinh trong vật cản, chồng người hoặc ngay trước đối thủ; chọn spawn an toàn thuộc phe mình.
- HUD: điểm hai đội, thời gian còn lại, kill/death cá nhân, kill feed, trạng thái hồi sinh, giai đoạn shop. Tab mở bảng điểm 16 người. Kết quả cuối trận có thắng/thua/hòa, K/D/A nếu game hỗ trợ.

## 3. Trang bị và hồi sinh
Yêu cầu gốc về 4 lựu đạn và ngoại lệ lựu đạn/giáp mũ chưa rõ. Mặc định triển khai có thể cấu hình như sau, cần chủ dự án xác nhận trước khi chốt:
- Mỗi lần hồi sinh đầy HP, đầy đạn vũ khí; tự cấp đủ 4 ô lựu đạn theo các loại hợp lệ hiện có, không vượt giới hạn inventory. Không tự cấp giáp/mũ.
- Shop đấu đội chỉ bán súng, không bán lựu đạn, giáp hoặc mũ. Nếu ý chủ dự án là không tự cấp lại lựu đạn, đổi cờ autoRefillGrenades=false; không cần viết lại mode.
- Giữ súng đã chọn trong cùng giai đoạn; sang giai đoạn mới áp dụng loadout hợp lệ tại lần hồi sinh tiếp theo. Không tước súng đang cầm giữa giao tranh (đề xuất).
- Đề xuất shop chọn súng miễn phí, không dùng kinh tế của mode đặt bom. Nếu chủ dự án muốn giữ tiền, dùng cấu hình riêng. Không cho mua ngoài khu hồi sinh/thời gian bảo hộ (đề xuất).

## 4. Shop hai giai đoạn dạng Notebook
| Thời gian đã qua | Thời gian còn lại | Danh mục |
|---|---|---|
| 0–<300s | 10:00–5:01 (hiển thị giây nguyên) | Chỉ súng lục |
| 300–<600s | 5:00–0:01 | Chỉ súng chính (slot 1) |

Dùng thời gian server, không dựa vào timer client. Tại 300s đổi phase một lần, cập nhật shop kể cả đang mở; server từ chối yêu cầu mua sai phase. Tại 600s khóa shop. Súng lục mặc định vẫn có thể tồn tại ở slot phụ giai đoạn hai nếu inventory hiện tại yêu cầu; không bán lục trong phase hai.

### UI Notebook
Một cửa sổ duy nhất, dạng sổ có gáy và tab giấy ghi chú ở mép. Không mở nhiều cửa sổ chồng nhau. Tab danh mục đổi nội dung ngay trong cùng vùng shop khi hover; click cũng chọn được; hỗ trợ bàn phím và không phụ thuộc hoàn toàn vào hover. Khi rê chuột từ tab sang danh sách súng, danh mục phải giữ nguyên, không tự đóng. Danh mục phase 2 dựa trên kho súng thực tế: SMG, rifle, shotgun, sniper, machine gun nếu có. Phase 1 chỉ hiện lục. Mỗi ô súng có ảnh, tên, thông số có sẵn, trạng thái đang trang bị và nút chọn. Không bịa thông số.

```text
+--------------------------------------------------+
| SỔ TRANG BỊ     PHASE 2     CÒN 04:35            |
| [SMG] [Rifle] [Shotgun] [Sniper] [MG]             |
| +-----------+ +-----------+ +-----------+        |
| | Ảnh súng  | | Ảnh súng  | | Ảnh súng  |        |
| | Tên       | | Tên       | | Tên       |        |
| | Chọn      | | Chọn      | | Chọn      |        |
| +-----------+ +-----------+ +-----------+        |
| Chi tiết súng / trạng thái trang bị      [Đóng]   |
+--------------------------------------------------+
```

Giữ phím mở shop hiện tại nếu có. Khi mở giải phóng chuột, không xoay camera; đóng trả lại pointer lock. Không khóa điều khiển vĩnh viễn khi chết, đổi phase hoặc kết thúc trận. Chặn spam, yêu cầu trùng và cấp trùng vũ khí.

## 5. Map mới: Sa Pa — Đồn Biên Giới
Map hư cấu lấy cảm hứng từ nhịp đấu đội và không khí mùa đông của Frozen (Truy Kích), không sao chép nguyên hình học hoặc asset. Chưa đối chiếu trực tiếp map Frozen; đây là concept độc lập.
- Bối cảnh vùng núi phía Bắc Việt Nam: nhà gỗ, nhà đá, mái ngói, biển hiệu tiếng Việt, sân lát đá, hàng rào, tuyết mỏng, ruộng bậc thang ở ngoài vùng chơi, núi xa. Không dùng địa điểm quân sự có thật làm sơ đồ.
- Bố cục ba đường A/Mid/B, hai đầu spawn đối xứng về lợi thế nhưng khác nhận diện. Mid là sân trung tâm; A là dãy nhà gỗ, B là dãy nhà đá. Có lối nối ngang, không có đường nhìn thẳng từ spawn này tới spawn kia.
- Mỗi phe ít nhất 8 điểm spawn hợp lệ, đề xuất 12–16 ứng viên mỗi phe. Có ít nhất hai lối ra không chung một góc bị camp. Bố trí vật cản và khoảng giao tranh gần/trung/xa; không tạo vị trí một người khống chế toàn bộ map.
- Blockout trước, art pass sau. Kích thước dựa vào tốc độ di chuyển thực tế; mục tiêu thử nghiệm tiếp cận vùng giao tranh 5–9 giây, chênh lệch thời gian hai phe tới vị trí tương ứng không quá 0,5 giây. Đây là mục tiêu thiết kế, không phải số liệu đã đo.
- Không có tuyết trơn ảnh hưởng movement trừ khi được duyệt. Sương nhẹ không che silhouette. Ánh sáng đồng đều, tránh hiệu ứng làm giảm khả năng nhận diện phe.
- Collision, navmesh, giới hạn map, LOD, occlusion và tối ưu draw call theo engine hiện tại. Bot đi được mọi tuyến; không có kẹt góc, lọt sàn, spawn ngoài map. Không sử dụng asset có bản quyền chưa được cấp phép.

## 6. Nâng Vua súng và Tử chiến lên 16 người
- Vua súng: tối đa 16 người, giữ nguyên luật tiến cấp vũ khí và điều kiện thắng hiện tại.
- Tử chiến: tối đa 16 người, giữ nguyên luật tính điểm, đội/FFA và hồi sinh hiện tại. Nếu là mode chia đội thì 8 vs 8; không tự đổi FFA thành chia đội.
- Cập nhật lobby, matchmaking, bot fill, danh sách người chơi, scoreboard, replication, giới hạn slot, spawn, HUD và cấu hình server. Không còn hardcode giới hạn cũ trong các mode liên quan.
- Không tự thay đổi số người mode đặt bom hoặc mode khác. Tách maxPlayers theo mode.

## 7. Cấu hình logic tham khảo
```yaml
teamDeathmatch:
  maxPlayers: 16
  teamSize: 8
  durationSeconds: 600
  respawnSeconds: 3
  shopPhaseChangeSeconds: 300
  firstPhase: pistols
  secondPhase: primaryWeapons
  autoRefillHealth: true
  autoRefillAmmo: true
  autoRefillGrenades: true # cần xác nhận
  grenadeSlots: 4
  autoRefillArmor: false
  autoRefillHelmet: false
  freeWeaponSelection: true # đề xuất
  friendlyFire: false # đề xuất
  spawnProtectionSeconds: 2 # đề xuất
  tieResult: draw # đề xuất
  map: sapa_border_outpost
gunGame:
  maxPlayers: 16
deathmatch:
  maxPlayers: 16
```
Đây là schema minh họa; ánh xạ sang config thực tế của repository, không tạo hệ thống song song nếu đã có.

## 8. Kiểm thử và tiêu chí nghiệm thu
- Roster 8+8, ID duy nhất; tất cả 8 skin khủng bố có viewmodel đúng, đặc nhiệm dùng chung viewmodel; không đổi lợi thế gameplay theo skin.
- Test biên thời gian 299.999s, 300s, 599.999s, 600s; client chậm mạng vẫn không mua sai phase; shop đang mở cập nhật đúng.
- Test chết liên tục, tự sát, ngắt kết nối khi đang hồi sinh, vào lại trận, hết giờ trong lúc hồi sinh, kill đồng thời lúc hết giờ, hòa điểm, không cộng kill hai lần.
- Test cấp trang bị lặp lại, đủ 4 ô nếu bật, không nhân đôi lựu đạn, không cấp giáp/mũ ngoài quy tắc.
- Test 16 người/bot cùng bắn, hồi sinh, mua súng, chuyển skin; kiểm tra server tick, FPS, RAM, network, lỗi console. Đo trên cùng cấu hình trước/sau; báo số liệu thực tế.
- Chạy bot hai phe với seed cố định, đổi phe để so sánh thời gian tiếp cận, tỷ lệ thắng, kill gần spawn, phân bố giao tranh, vị trí kẹt. Mục tiêu ban đầu tỷ lệ thắng 45–55% qua đủ trận, không coi đây là chứng minh cân bằng cho người thật. Playtest người thật trước khi chốt map.
- Regression test Vua súng, Tử chiến và mode cũ; xác nhận không mất save, asset, animation hay luật hiện tại.

## 9. Thứ tự triển khai
1. Audit repository, tạo branch và baseline test.
2. Roster 16 và mapping viewmodel, kiểm thử animation.
3. Nâng giới hạn 16 người cho hai mode cũ.
4. Team Deathmatch: state machine, timer, scoring, respawn, loadout.
5. Shop Notebook và validation server.
6. Blockout Sa Pa, collision, spawn, navmesh, playtest cân bằng.
7. Art pass, tối ưu, kiểm thử tích hợp.
8. Báo cáo file thay đổi, cách chạy, kết quả test, ảnh UI/map nếu có, lỗi còn tồn tại và các quyết định cần chủ dự án duyệt.

Không coi bản đặc tả này là bằng chứng code hoặc map đã được triển khai. Không tự thay đổi các yêu cầu đã chốt để làm test pass.
