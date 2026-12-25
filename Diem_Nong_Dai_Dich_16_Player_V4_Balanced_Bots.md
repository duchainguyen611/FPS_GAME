# ĐIỂM NÓNG — ĐẶC TẢ CHẾ ĐỘ ĐẠI DỊCH V4 — CÂN BẰNG VÀ AI BOT

## 1. Chỉ thị cho Claude Code
Đọc repository, xác định engine, networking, hệ thống nhân vật, vũ khí, animation, map và lobby hiện có. Triển khai chế độ mới độc lập, không phá các chế độ cũ. Tái sử dụng tài nguyên tương thích. Không sao chép asset, tên riêng, âm thanh hay hình học bản đồ từ trò chơi khác. Các thông số dưới đây là cấu hình thiết kế ban đầu, cần playtest và có thể chỉnh bằng data/config. Không báo hoàn thành nếu chưa chạy kiểm thử thực tế.

## 2. Luật trận đấu
- Chính xác 16 slot, không vượt quá 16 người tham chiến; bot có thể lấp slot thiếu nếu hệ thống hỗ trợ. Lobby đủ 16 mới bắt đầu trận chính thức. Người vào giữa trận quan sát đến vòng sau.
- Đề xuất 9 vòng, mỗi vòng 180 giây sau 20 giây chuẩn bị. Mọi người khởi đầu là con người; server chọn ngẫu nhiên 1 Boss và 2 zombie thường khi hết đếm ngược. Luân phiên ưu tiên người ít từng làm zombie.
- Con người thắng nếu còn ít nhất một người hoặc Hero sống khi hết giờ, hoặc toàn bộ zombie đã bị loại vĩnh viễn (không còn zombie sống hay đang chờ hồi sinh); zombie thắng nếu không còn con người hoặc chiến binh sống. Kết quả chỉ được server xác nhận một lần. Trận kết thúc sau 9 vòng; xếp hạng cá nhân theo điểm, không cố định phe giữa các vòng.
- Zombie tấn công cận chiến khiến người thường không có huyết thanh bị lây nhiễm ngay khi đòn hợp lệ trúng; người bị nhiễm chuyển phe tại chỗ, nhận model, HUD, HP và kỹ năng zombie, không giữ súng. Không lây đồng đội. Không gây sát thương đồng đội.
- Zombie bị hạ bằng súng hồi sinh sau 5 giây nếu vòng còn tiếp diễn. Zombie bị chiến binh tiêu diệt bằng vũ khí cận chiến đặc biệt sẽ bị loại đến hết vòng. Boss bị loại theo cùng quy tắc; khi Boss hồi sinh giữ cấp tiến hóa nhưng không nhân bản Boss.
- Không áp dụng hồi sinh 3 giây, shop chia 5 phút hay quy tắc đấu đội của chế độ khác.

## 3. Con người và chiến binh cuối trận
- Dùng 16 nhân vật người hiện có (8 mỗi nhóm trang phục), giữ góc nhìn thứ nhất tương ứng; mọi người cùng phe sinh tồn trong chế độ này.
- HP 100, giáp theo cấu hình chế độ, chọn bộ súng bằng B trong 20 giây chuẩn bị; không mua bằng tiền mặc định. Đạn dự trữ lớn nhưng vẫn phải nạp đạn. Súng có lực đẩy zombie được giới hạn, không khóa cứng mục tiêu. Lựu đạn chỉ cấp theo cấu hình riêng, không tự bổ sung vô hạn.
- Mỗi lần lây nhiễm thành công tăng sát thương của phe người theo bậc, đề xuất +10% mỗi người nhiễm, tối đa +100%; hiển thị HUD rõ ràng.
- Hero là dạng biến đổi cuối vòng, không phải class chọn tại lobby. Khi số người chưa nhiễm còn từ 1 đến 3 (tính cả Hero đã biến đổi), server mở quyền biến hình một lần duy nhất trong vòng. Chụp danh sách người thường còn sống tại thời điểm kích hoạt. Mỗi người có 5 giây để chọn Hộ Vệ hoặc Lưỡi Kiếm bằng UI; F mở lựa chọn, không bấm thì giữ súng. Không tự động biến hình. Người bị nhiễm trước khi xác nhận mất quyền. Không mở lại cửa sổ khi reconnect. Nếu đồng thời có nhiều yêu cầu, server xác thực từng người; tối đa 3 Hero.
- Biến hình nguyên tử: bỏ súng và lựu đạn khỏi inventory (không rơi vật phẩm), đổi model, viewmodel, animation, HUD, HP hiện tại và tối đa thành 2500, cấp vũ khí Hero, reset kỹ năng riêng. Không đổi vị trí; kiểm tra collision. Không cấp bất tử khi biến hình. Hero không bị nhiễm tức thì; đòn zombie gây sát thương HP (đề xuất 250/đòn, Boss 400/đòn, cooldown đòn đánh theo config). Khi HP về 0, chuyển thành zombie thường, không được hồi sinh thành Hero. Hero không nhận buff sát thương súng của người thường. Không tự hồi máu.
- Hero Hộ Vệ: nam, giáp nặng, đại kiếm năng lượng. Đòn nhẹ 650 sát thương/0.8s, đòn nặng 1400/1.6s; E chém diện rộng 1800 sát thương, hồi 18s; Q giảm sát thương nhận 40% trong 4s, hồi 25s. Tốc độ 95% người thường.
- Hero Lưỡi Kiếm: nam, giáp nhẹ, song kiếm. Đòn nhẹ 420/0.45s, đòn nặng 950/1s; E chém liên hoàn tổng 1600 sát thương, hồi 16s; Q lướt ngắn có collision, hồi 12s. Tốc độ 115% người thường. Cả hai Hero có 2500 HP. Các giá trị là cấu hình thử nghiệm, không phải số liệu đã xác minh.
- Mọi đòn gây kết liễu bằng vũ khí/kỹ năng sát thương Hero loại zombie vĩnh viễn, kể cả Boss. Nếu đòn cuối là súng của người thường thì zombie hồi sinh 5s, dù trước đó Hero đã gây sát thương. Server xác định nguồn sát thương cuối hợp lệ, không xử lý chết hai lần. Hero không gây sát thương đồng đội.

### 3.1. Luồng gameplay và ví dụ
1. Lobby đủ 16 slot người/bot. Chọn nhân vật người, bắt đầu vòng với 16 người, 20s chuẩn bị để mở shop B và chọn loadout; chưa có lây nhiễm.
2. Hết chuẩn bị: chọn 3 ID khác nhau, 1 Boss + 2 zombie thường; 13 người còn lại. Bắt đầu đồng hồ sinh tồn 180s. Không cộng 20s vào thời gian sinh tồn.
3. Zombie đánh trúng người thường bằng đòn lây nhiễm hợp lệ: nếu có huyết thanh thì tiêu hao một liều và không chuyển phe; nếu không có thì chuyển phe ngay, cấp chủng mặc định nếu chưa chọn; người chơi có thể chọn chủng cho lần hồi sinh tiếp theo. Không lây qua tường, không lây bằng hiệu ứng sương. Mỗi lần nhiễm tăng buff sát thương súng phe người theo mục 3; zombie ban đầu không tính vào buff.
4. Ví dụ còn 4 người, 12 zombie: chưa có Hero. Một người nhiễm -> 3 người, 13 zombie (tính cả đang hồi sinh). Mở cửa sổ 5s. Hai người chọn Hero, một người giữ súng -> 2 Hero + 1 người + 13 zombie. Nếu người giữ súng nhiễm -> 2 Hero + 14 zombie. Nếu một Hero chết -> 1 Hero + 15 zombie. Không tạo slot mới.
5. Zombie bị súng hạ: chuyển ZombieRespawning, giữ slot, sau 5s hồi sinh nếu vòng còn chạy. Zombie bị Hero kết liễu: Eliminated, chỉ quan sát. Boss bị loại vĩnh viễn không tự tạo Boss mới.
6. Kết thúc ngay nếu không còn người/Hero sống (zombie thắng), hoặc không còn zombie sống/đang hồi sinh (người thắng). Hết 180s mà còn người/Hero sống thì người thắng. Xử lý sát thương hợp lệ trong tick cuối trước khi xét hết giờ; nếu cả hai phe cùng bị loại trong tick cuối thì hòa. Khóa input chiến đấu, hủy timer hồi sinh và kỹ năng, ghi điểm đúng một lần.
7. Hiện kết quả vòng 5s (config), sau đó reset 16 slot về người, xóa buff, Hero, tiến hóa, cooldown, inventory tạm và quyền biến hình. Lặp đến đủ 9 vòng; bảng xếp hạng cá nhân, không cộng số mạng kiểu đấu đội.

### 3.2. Concept art và tài sản Hero
- Hộ Vệ: giáp xanh than/xám thép, điểm sáng vàng, họa tiết hình học lấy cảm hứng trống đồng, dáng chắc khỏe, mũ bảo hộ giả tưởng. Đại kiếm có silhouette rõ, không che tâm ngắm.
- Lưỡi Kiếm: giáp nhẹ xám đen, điểm sáng xanh ngọc, họa tiết Việt cách điệu, dáng linh hoạt; song kiếm phân biệt trái/phải.
- Tạo concept trước/sau/bên, góc 3/4, viewmodel tay và vũ khí, bảng màu PBR, hiệu ứng kỹ năng cho cả hai. Phong cách bán chân thực, không bóng nhựa, không hình hộp. Tạo model, rig, animation idle/run/jump/light attack/heavy attack/skill/hit/death/transform riêng; đồng bộ FPS và third-person. Không coi ảnh concept là GLB hoàn chỉnh.

## 4. Danh sách zombie và kỹ năng (thông số thử nghiệm)

### Định hướng mỹ thuật 8 chủng
- Chúa Dịch: giáp sinh học đỏ sẫm, thân lớn, vai rộng; Đột Biến: cơ bắp, móng dài, màu nâu đỏ; Thiết Giáp: lớp giáp xám đá; Ẩn Ảnh: dáng gầy, tím đen; Dược Thi: túi dịch xanh lá; Hắc Vụ: xám đen, sương quanh vai; Vượn Dịch: tay dài, dáng linh hoạt; Cuồng Thi: cơ bắp, vân cam đỏ. Không gore, không sao chép model có sẵn từ game khác.
- Mỗi chủng cần concept trước/sau/bên, góc 3/4, bàn tay FPS, bảng màu/chất liệu và VFX kỹ năng. Dùng silhouette để nhận biết ngay cả khi tắt hiệu ứng. Tất cả 8 zombie và 2 Hero đều là nam trưởng thành, có vóc dáng và khuôn mặt riêng. Tổng cộng 10 concept (8 zombie + 2 Hero), tách riêng asset nhân vật người hiện có. Đây là chỉ dẫn tạo mẫu, chưa có ảnh hay GLB đi kèm.

| Chủng | HP cơ sở | Kỹ năng chủ động | Hồi chiêu | Vai trò |
|---|---:|---|---:|---|
| Chúa Dịch (Boss) | 12000 | Cuồng nộ: tăng tốc 25%, giảm lực đẩy 50% trong 5s | 25s | Mở đường |
| Đột Biến | 4500 | Tăng tốc 35% trong 4s | 18s | Cơ động |
| Thiết Giáp | 6500 | Giảm sát thương nhận 40% trong 4s | 22s | Chống chịu |
| Ẩn Ảnh | 3500 | Bán tàng hình 5s, lộ khi tấn công | 22s | Tiếp cận |
| Dược Thi | 4000 | Hồi 15% HP cho bản thân và zombie gần, không cộng dồn | 25s | Hỗ trợ |
| Hắc Vụ | 4000 | Tạo vùng sương che tầm nhìn 5s, không gây lây nhiễm từ xa | 25s | Hỗ trợ |
| Vượn Dịch | 3800 | Nhảy tăng cường một lần, kiểm tra va chạm | 18s | Vượt địa hình |
| Cuồng Thi | 5000 | Kháng lực đẩy 60% trong 3s | 20s | Áp sát |

Zombie thường chọn chủng khi nhiễm hoặc trước hồi sinh; không đổi khi đang sống. Boss có silhouette và âm thanh riêng; không thể chọn Boss tự do. Tất cả chủng có bộ animation idle, walk, run, jump, attack, skill, hit, death, respawn và viewmodel bàn tay riêng. Không dùng tay cầm súng của người cho zombie. VFX không che HUD; có tùy chọn giảm hiệu ứng. Không yêu cầu gore.

## 5. Tiến hóa và cân bằng
- Mọi zombie dùng kỹ năng ngay cấp 1. Chỉ tính lây nhiễm thành công do chính zombie gây ra, không tính phá huyết thanh hoặc hỗ trợ. Cấp 1/2/3/4 tại 0/2/4/6 lượt nhiễm; HP tối đa lần lượt 100/130/160/200% HP cơ sở; Boss giới hạn 100/110/120/130%. Hồi đầy HP khi lên cấp, không reset cooldown; giữ cấp khi hồi sinh. Đây là cấu hình thử nghiệm, có thể giảm lượng hồi nếu mất cân bằng.
- Khi bị loại vĩnh viễn, chuyển quan sát đồng đội. Không hồi sinh sau kết thúc vòng. Zombie hồi sinh ở điểm an toàn, không ngay cạnh người; có bảo hộ ngắn mất khi tấn công.
- Server kiểm soát cooldown, hit detection, HP, chuyển phe, điểm và tiến hóa. Không cho client tự quyết kết quả. Giới hạn lực đẩy và thời gian khống chế; tránh stun-lock. Không có lợi thế trả tiền.

## 6. Điểm và HUD
- Đề xuất: hạ zombie +1; lây nhiễm +3; hỗ trợ +1; sống sót +5; chiến thắng vòng +3; tiêu diệt vĩnh viễn +2 bổ sung. Chống farm điểm bằng giới hạn sự kiện và ID duy nhất.
- HUD hiển thị thời gian, số người/zombie, vòng hiện tại, điểm, HP, kỹ năng/cooldown, cấp tiến hóa, thông báo lây nhiễm và cảnh báo chiến binh. Bảng TAB 16 dòng, phân nhóm theo phe hiện tại. Màn kết quả vòng và trận, MVP và thống kê.
- Phím mặc định đề xuất: E kỹ năng zombie, Q kỹ năng phụ nếu có, F xác nhận biến đổi; tích hợp keybind hiện có, tránh xung đột. Có màn chọn chủng zombie và tooltip.

## 7. Map mới — Cổ Lăng Đại Việt
Bối cảnh lăng tẩm hư cấu lấy cảm hứng kiến trúc cung đình Huế: mái ngói, cổng tam quan, đá rêu, sân chầu, hồ sen, hành lang gỗ, đèn lồng, biển chữ Việt. Không mô phỏng chính xác di tích thật. Ánh sáng chiều tối, sương nhẹ nhưng đọc silhouette tốt. Tạo layout nguyên bản theo phong cách đấu sinh tồn nhiều tầng, nhiều điểm phòng thủ.

### Bố cục blockout đề xuất
```text
                CỔNG TAM QUAN
             /       |       \\
       TƯỜNG THÀNH  SÂN CHẦU  GÁC CHUÔNG
             |       |       |
       HÀNH LANG -- ĐIỆN -- HÀNH LANG
             |       |       |
          HỒ SEN -- SÂN SAU -- HẦM CỔ MỘ
             \\       |       /
                  LỐI PHỤ
```
Sơ đồ chỉ là quan hệ khu vực, không phải bản vẽ hình học. Blockout thử khoảng 80×65m, điều chỉnh theo tốc độ chạy và chiều cao nhân vật hiện có. Sân trung tâm kết nối các nhánh; điện có tầng trệt và ban công; gác chuông có sàn phòng thủ; hầm nối các lối phụ; hồ sen có đường đi vòng. Mỗi điểm phòng thủ có ít nhất hai đường tiếp cận độc lập; không có điểm bất khả xâm nhập. Không bắt buộc kỹ năng nhảy đặc biệt để tiếp cận vị trí phòng thủ. Không có đường cụt gây softlock. Vật cản có collision rõ ràng; không có bề mặt vô hình hoặc vị trí đứng ngoài map.
- 16 điểm spawn người phân tán hợp lý; điểm hồi sinh zombie riêng, kiểm tra khoảng cách và line of sight. Navmesh cho bot hỗ trợ nhảy, bậc thang và đường vòng.
- Tạo blockout trước, chạy bot và kiểm tra nhịp chơi, sau đó mới dựng art. Nếu pipeline hiện tại dùng GLB, xuất `Co_Lang_Dai_Viet.glb` cùng collision/navmesh theo chuẩn dự án. Dùng LOD, instancing, texture atlas, ánh sáng tối ưu; không đánh đổi khả năng nhìn mục tiêu.

## 8. Kiến trúc triển khai
State machine: Lobby -> Preparation -> InfectionSelection -> ActiveRound -> RoundResult -> Preparation hoặc MatchResult. Trạng thái chiến binh là substate của ActiveRound. Player state: Human / ZombieAlive / ZombieRespawning / HeroAlive (Hộ Vệ hoặc Lưỡi Kiếm) / Eliminated / Spectator. Dùng server tick/time authoritative; xử lý event đồng thời theo thứ tự xác định. Snapshot đầy đủ khi reconnect, giữ slot và phe, không lợi dụng reconnect để hồi HP hoặc đổi phe. Reset toàn bộ trạng thái tạm giữa vòng.
Tách cấu hình mode, zombie archetypes, evolution, scoring, map metadata. Tích hợp menu chọn chế độ, matchmaking, asset loading, HUD và audio riêng. Không hardcode 16 vào các chế độ khác nếu chúng có cấu hình riêng.

## 9. Kiểm thử bắt buộc
- 16 client/bot: chọn đúng 3 zombie ban đầu, không trùng Boss; chuyển phe chính xác, không mất/nhân đôi người hoặc trang bị.
- Kiểm thử đòn trúng đồng thời, hết giờ cùng lúc lây nhiễm, hồi sinh đúng thời gian, loại vĩnh viễn, chiến binh cuối trận, reconnect, disconnect, cooldown và reset vòng.
- Kiểm thử từng chủng, kỹ năng, animation FPS và third-person, hitbox, collision, navmesh, các điểm phòng thủ, nhảy ngoài map và spawn camp.
- Chạy nhiều trận bot với seed tái lập; ghi tỷ lệ thắng hai phe, thời gian sống, tỷ lệ chọn chủng, tỷ lệ dùng chiến binh, điểm phòng thủ quá mạnh, FPS và network latency. Mục tiêu cân bằng ban đầu 45–55% thắng mỗi phe; không tuyên bố đạt nếu chưa đo.
- Regression các chế độ hiện có; kiểm tra không thay đổi shop, luật hồi sinh, nhân vật và điểm số của chế độ khác.

### Kiểm thử Hero bổ sung
- 4 người: không mở UI; 3/2/1 người: mở đúng một lần; 0 người: kết thúc vòng, không tạo Hero.
- Hết 5s, từ chối, nhiễm trong cửa sổ, spam F, gửi request giả, reconnect, hai người chọn cùng tick: không nhân đôi Hero hay inventory.
- Kiểm tra HP 2500, đòn zombie không nhiễm ngay, Hero chết chuyển phe, cooldown và hitbox của cả hai loại; không gây sát thương đồng đội.
- Zombie bị Hero kết liễu không hồi sinh; súng kết liễu vẫn hồi sinh; kiểm tra Boss, nguồn sát thương cuối, zombie đang chờ hồi sinh, toàn bộ zombie bị loại, hết giờ và hòa cùng tick.
- Kiểm tra reset quyền Hero giữa vòng, tổng 16 slot trong mọi trạng thái, HUD phân biệt Human/Hero/Zombie, không ảnh hưởng mode khác.

## 10. Thứ tự công việc và nghiệm thu
1. Audit repo và báo cáo file cần sửa; xác định asset thiếu.
2. Triển khai state machine, lây nhiễm, hồi sinh, thắng thua, lobby 16.
3. Triển khai zombie, Boss, kỹ năng, tiến hóa, chiến binh, viewmodel và animation.
4. Dựng map blockout, tích hợp bot, playtest, sau đó hoàn thiện art.
5. Triển khai shop B và tiếp tế theo mục 11; hoàn thiện HUD, âm thanh, tối ưu, regression và tài liệu cấu hình.
6. Báo cáo file thay đổi, lệnh chạy, kết quả test thực tế, lỗi còn lại và asset placeholder. Không dùng mock để tuyên bố tính năng đã hoàn chỉnh.

Các giá trị số, số vòng, số chủng, cơ chế chiến binh và điểm số là đề xuất thiết kế, không phải thông số đã xác minh từ một trò chơi khác. Điều chỉnh qua playtest; không thay đổi yêu cầu cứng 16 người, Boss, zombie thường có kỹ năng, lây nhiễm và map Việt Nam nguyên bản.

## 11. Shop B, tiếp tế và huyết thanh (V4)
Các quy tắc dưới đây bắt buộc triển khai cùng toàn bộ tài liệu V4. Không thay đổi chế độ khác.

### 11.1. Nhân vật
- 8 zombie (gồm Boss) và 2 Hero đều là nam trưởng thành. Hộ Vệ dáng to, Lưỡi Kiếm dáng nam linh hoạt, không dùng model nữ. Cập nhật concept, rig, giọng nói, viewmodel và animation tương ứng. Không thay đổi giới tính các nhân vật người hiện có.

### 11.2. Shop vũ khí trong 20 giây chuẩn bị
- Tất cả 16 người đều có thể mở/đóng shop bằng B từ đầu Preparation đến trước thời điểm hết 20 giây. ESC đóng shop. Không cần tiền; có thể đổi lựa chọn nhiều lần trong thời gian này.
- Giao diện một cửa sổ dạng tab: súng trường, SMG, shotgun, súng ngắm, súng máy, súng lục, cận chiến, lựu đạn. Di chuột hoặc bấm tab để đổi danh sách ngay trong cùng cửa sổ; không mở nhiều shop. Hiển thị tên, ảnh, chỉ số, trạng thái đã chọn và nút Trang bị. Lấy danh sách từ registry vũ khí hiện có, không tạo súng giả chỉ để lấp UI. TAB bàn phím vẫn mở bảng điểm theo keybind hiện có.
- Mỗi slot trang bị chỉ giữ một lựa chọn hợp lệ theo inventory hiện tại; chọn súng khác thay thế slot, không nhân đôi. Server xác thực phase, weapon ID, slot, quyền chọn và thời gian. Nếu không chọn, dùng loadout mặc định hợp lệ. Khi hết 20 giây, đóng shop tự động, khóa mua, giữ lựa chọn cuối đã được server xác nhận; giải phóng chuột về FPS. Người biến zombie mất toàn bộ súng. Hero không mở shop.

### 11.3. Tiếp tế đạn và huyết thanh cấp sẵn
- Chỉ spawn hộp đạn tại giây 30, 60, 90, 120, 150 tính từ ActiveRound. Mỗi đợt 3 hộp, tồn tại 25 giây; chọn điểm hợp lệ khác nhau bằng seed. Không spawn huyết thanh dưới bất kỳ hình thức nào.
- Người thường đi qua để nhặt; hồi đầy đạn dự trữ súng chính/phụ, không nạp tức thì vào băng, không cấp máu, giáp, lựu đạn. Nếu cả hai kho đạn đầy thì không tiêu hao hộp. Hero/zombie không nhặt.
- Mỗi slot người nhận đúng một charge huyết thanh tại đầu Preparation mỗi vòng; không mua, nhặt, hồi, trao đổi hoặc cộng dồn. Khi bị chọn làm zombie ban đầu, nhiễm hoặc hóa Hero thì xóa charge. Không cấp lại khi reconnect hoặc đổi súng.
- Đòn cào hợp lệ đầu tiên từ zombie/Boss tiêu hao charge, hủy sự kiện lây nhiễm, không cộng điểm nhiễm hay tiến hóa. Đòn hợp lệ tiếp theo gây nhiễm. Không có bất tử kéo dài; đòn hụt, đồng đội hoặc sương không tiêu hao. HUD báo đã dùng và xóa icon.
- Server xử lý nhặt nguyên tử theo ID, hai người tranh cùng hộp chỉ một người nhận. Hủy timer/vật phẩm cuối vòng. Không spawn trong tường, ngoài navmesh hoặc vùng hồi sinh.

### 11.4. Kiểm thử
- 16 người mở B, đổi tab, chọn súng, hết giờ, ESC, reconnect; không nhân đôi inventory hoặc mất điều khiển.
- Kiểm tra mốc tiếp tế, tranh nhặt, đạn đầy, reset, không tồn tại bất kỳ pickup huyết thanh nào.
- Kiểm tra hai hit cùng tick, Boss và zombie thường, một charge chỉ chặn một hit; không cộng điểm tiến hóa khi phá charge; không cấp lại khi reconnect. Hero/zombie không có charge.

## 12. Thiết kế map cân bằng — bổ sung cho mục 7
- Bản đồ nguyên bản 3 tầng cao độ, kiến trúc lăng tẩm Huế hư cấu; không sao chép hình học hoặc tài nguyên bên ngoài. Sân chầu trung tâm rộng, đài tế lễ trên cao, hầm cổ vật, tường thành, gác chuông, hồ sen và hành lang nối thành vòng.
- Đài tế lễ: đường bậc thang và đường vòng qua bục đá; hầm cổ vật: hai cửa độc lập; gác chuông: cầu thang và cầu nối; tường thành: chuỗi bục parkour có đường đi bộ thay thế. Sân chầu đủ rộng cho Hero di chuyển, có vật cản không tạo bẫy collision. Không có điểm chỉ một class nhảy đặc biệt mới tiếp cận được.
- Blockout 80×65m là điểm xuất phát, điều chỉnh theo tốc độ thực tế. Mục tiêu đi từ vùng trung tâm đến khu xa trong 8–15s; đo bằng controller thật. Bục nhảy thường không vượt 80% tầm nhảy ổn định của zombie thường. Bunny hop dùng cơ chế di chuyển hợp lệ, giới hạn tốc độ, không tăng tốc vô hạn. Bot và người dùng chung physics.
- Đặt 16 spawn người, tối thiểu 12 ứng viên spawn zombie và 12 điểm tiếp tế. Spawn zombie chọn theo khoảng cách, tầm nhìn, mật độ; ưu tiên ngoài tầm nhìn trực tiếp, không chồng người. Nếu không có điểm lý tưởng, chọn điểm hợp lệ an toàn nhất, không trì hoãn vô hạn. Bảo hộ 1s sau hồi sinh, mất khi tấn công; thông số thử nghiệm.
- Metadata mỗi khu: ID, vùng, độ cao, sức chứa phòng thủ, các cạnh navmesh, link nhảy/rơi, điểm tiếp tế, điểm quan sát, đường thoát. Kiểm tra đường đi cho capsule Boss lớn nhất. Không dùng teleport để bot vượt địa hình. Dựng blockout và kiểm thử trước khi decor.

## 13. AI Bot — bắt buộc biết chơi cả ba vai trò
### 13.1. Kiến trúc
- Dùng bot controller hiện có nếu tương thích; xây FSM/behavior tree kết hợp utility scoring. Các trạng thái: Prepare, HumanDefend, HumanEscape, HumanSupply, ZombiePursue, ZombieSkill, HeroFight, HeroRetreat, Respawn, Spectate. Khi đổi phe, hủy hành động cũ, đổi blackboard và inventory đúng tick.
- Bot gửi input qua cùng controller và luật server như người. Không đọc vị trí địch xuyên tường, không aimbot, không HP/đạn/cooldown giả, không teleport. Nhận biết qua line-of-sight, âm thanh trong phạm vi, thông tin đồng đội hợp lệ và vị trí cuối thấy có thời hạn.
- Blackboard: phase, role, HP, ammo, serum, skill cooldown, thời gian còn lại, mục tiêu nhìn thấy, nguy cơ, đồng đội gần, đường thoát, vị trí tiếp tế đã biết, cấp tiến hóa. Cập nhật quyết định 5–10Hz lệch pha giữa bot; movement/aim theo tick engine. Seed tái lập, giới hạn chi phí pathfinding.
### 13.2. Bot con người
- Trong 20s chọn loadout hợp lệ qua API shop B, đa dạng theo nhóm vũ khí; chọn khu phòng thủ dựa trên sức chứa, đồng đội, đường thoát và tầm nhìn. Không biết trước ai sẽ biến zombie. Khi dịch bắt đầu, đánh giá lại ngay.
- Bắn mục tiêu nhìn thấy trong tầm hiệu quả; ưu tiên nguy cơ gần, nạp khi an toàn, không bắn đồng đội. Khi đạn dự trữ dưới 30%, cân nhắc tiếp tế theo khoảng cách, nguy cơ và thời gian còn lại; không bỏ vị trí an toàn nếu không cần. Nếu hết đạn, đổi súng phụ hoặc rút lui.
- Khi vị trí quá tải hoặc zombie đến gần, chuyển sang đường thoát hợp lệ; không cố đứng một chỗ đến chết. Có huyết thanh không đồng nghĩa bất tử. Biết nhảy qua các navlink hợp lệ, không spam nhảy vào tường.
- Khi UI Hero mở, đánh giá HP, đạn, số zombie, thời gian còn lại và Hero đồng đội; lựa chọn trong 5s. Nếu còn đạn và vị trí tốt có thể giữ súng, nếu cần phản công chọn Hero. Không biến trước điều kiện.
### 13.3. Bot Zombie và Boss
- Chọn chủng hợp lệ, truy đuổi người nhìn thấy hoặc vị trí cuối biết; đổi mục tiêu khi mất dấu, đường bị chặn hoặc có mục tiêu hợp lệ tốt hơn. Dùng đường vòng khi liên tục bị đẩy lùi; tránh cả nhóm dồn một navlink.
- Boss dùng cuồng nộ khi có mục tiêu trong tầm tiếp cận và đang chịu lực đẩy; Đột Biến tăng tốc khi cần rút ngắn khoảng cách; Thiết Giáp bật giảm sát thương khi chịu nhiều đòn; Ẩn Ảnh dùng kỹ năng trước khi tiếp cận; Dược Thi hồi khi đồng đội gần thiếu HP; Hắc Vụ dùng sương khi nhóm cần che tầm nhìn; Vượn Dịch dùng nhảy tại navlink hợp lệ; Cuồng Thi dùng kháng đẩy khi bị chặn. Tất cả dùng từ cấp 1, kiểm tra cooldown thật.
- Chỉ cào khi trong tầm hitbox hợp lệ, không xuyên tường; sau khi phá huyết thanh tiếp tục theo luật cooldown. Khi hồi sinh giữ cấp và chọn đường mới nếu đường trước thất bại. Zombie bị loại vĩnh viễn chỉ quan sát.
### 13.4. Bot Hero
- Hộ Vệ ưu tiên bảo vệ đồng đội gần, dùng phòng thủ khi HP thấp hoặc nhiều zombie áp sát; chém diện rộng khi nhiều mục tiêu trong hitbox. Lưỡi Kiếm dùng lướt có collision để đổi vị trí, chém liên hoàn khi có cơ hội hợp lệ.
- Ưu tiên kết liễu zombie HP thấp nếu nhìn thấy và tiếp cận được; không truy đuổi vô hạn. Khi HP thấp, rút về không gian có đường thoát, không tự hồi máu. Khi chết chuyển controller zombie đúng luật.
### 13.5. Độ khó và chống kẹt
- Easy/Normal/Hard khác nhau về phản ứng (đề xuất 450–700/250–450/150–300ms), sai số aim, lựa chọn đường và phối hợp; không đổi chỉ số nhân vật. Bot có cá tính phòng thủ, cơ động, hỗ trợ; tránh hành vi đồng nhất.
- Nếu không tiến triển 2s, thử replan; sau 3 lần thất bại, đổi mục tiêu/đường hợp lệ và ghi lỗi navmesh. Không dịch chuyển tức thì. Bot bị ngắt kết nối thay thế phải giữ nguyên slot, phe, HP, đạn, charge và cấp.

## 14. Cân bằng định lượng và nghiệm thu
- Tách mode config, map metadata, bot difficulty, zombie/hero archetypes; mọi số liệu thử nghiệm chỉnh được. Không thay đổi luật cứng: 16 slot, 20s shop B, 8 zombie nam, 2 Hero nam, một huyết thanh cấp sẵn mỗi vòng, chỉ tiếp tế đạn, kỹ năng từ cấp 1, tiến hóa tăng HP.
- Chạy smoke test 20 vòng, sau đó tối thiểu 1000 vòng headless với seed cố định nếu engine hỗ trợ; thêm trận client thật hoặc mixed bot/người. Không dùng bot-only để kết luận cân bằng người thật. Báo tỷ lệ thắng người/zombie/hòa riêng, khoảng tin cậy, thời gian sống, thời điểm nhiễm đầu, thời điểm Hero, tỷ lệ Hero thắng, tỷ lệ chọn class, tỷ lệ nhặt đạn, tỷ lệ kẹt, điểm phòng thủ và FPS/tick time.
- Mục tiêu thử nghiệm: mỗi phe thắng 45–55% trong các vòng phân thắng bại; hòa dưới 2%; không có điểm phòng thủ bất khả xâm nhập, không có lỗi slot/charge/inventory, không bot kẹt vĩnh viễn. Phân tầng kết quả theo độ khó, seed, class và số người thật; không ép kết quả bằng buff bí mật.
- Nếu người quá mạnh: kiểm tra vị trí phòng thủ, lực đẩy, buff súng, lượng đạn trước khi tăng HP zombie. Nếu zombie quá mạnh: kiểm tra spawn, tốc độ, hồi chiêu, HP tiến hóa và thời gian tiếp tế. Nếu Hero quá mạnh/yếu: chỉnh sát thương, cooldown hoặc HP riêng. Mỗi thử nghiệm chỉ đổi một nhóm thông số, ghi trước/sau và giữ bộ seed đối chứng; kiểm tra thêm seed mới tránh overfit.
- Test riêng bot đổi vai, dùng kỹ năng cấp 1, tiến hóa đúng mốc, chọn Hero, không nhặt huyết thanh, nhặt đạn, parkour, respawn, kết liễu vĩnh viễn; kiểm tra bot không gian lận. Kiểm thử hồi quy các mode cũ. Nếu thiếu headless runner, xây adapter test theo engine hoặc báo blocker cụ thể, không bịa kết quả.
- Trình tự: audit repo -> luật server -> bot cơ bản -> blockout/navmesh -> shop/tiếp tế -> Hero và class -> chạy test cân bằng -> art/animation -> regression. Báo cáo file sửa, lệnh test, log, seed lỗi, chỉ số thực đo và phần chưa làm. Tài liệu này là đặc tả, chưa phải code hay asset đã triển khai.
