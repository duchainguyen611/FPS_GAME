# Điểm Nóng · Đại Dịch V4.1.1

## Bản cập nhật cho 8 Zombie, 3 Hero và tiếp tế đạn

**Luật mới trong V4.1.1** — Khi Hộ Vệ, Lưỡi Kiếm hoặc Lôi Kích hết HP, Hero bị loại và chỉ quan sát đồng đội đến hết vòng. Hero không biến thành Zombie. Đầu vòng sau, người chơi trở lại làm người như các thành viên khác.

**Dùng với V4 Balanced Bots hoặc V4.1 đã triển khai.** Trong VS Code, đưa file này vào dự án rồi gửi đoạn dưới cho Claude Code. File này đã gộp quy tắc tính Kill, kỹ năng và sát thương cần dùng. Nếu có khác biệt với các bảng tham khảo trước, áp dụng bản này cho V4.1.1.

> Nếu dự án đã chạy V4.1, chỉ cập nhật luật Hero bị loại, điểm, bot, đồng bộ và các kiểm thử liên quan. Gỡ nhánh xử lý cái chết Hero cũ tại máy chủ và bot. Với mọi bản, đọc bản cập nhật này, tìm đúng chế độ Đại Dịch trong repo và đối chiếu các hàm đang chạy với V4. Sửa trực tiếp hệ thống hiện có, giữ nguyên ID, dữ liệu lưu, keybind tùy chỉnh và tài sản đã làm. Ưu tiên kiểm tra trước tình huống 3 Zombie bị 13 người câu giờ. Sau đó cập nhật 8 bộ kỹ năng, hồi máu khi đứng yên, tính điểm Kill, tăng tiếp tế lên 10 hòm mỗi đợt, tổng 60 hòm nếu vòng đủ dài, nâng hai Hero, thêm Lôi Kích và sửa bot, HUD, animation, đồng bộ mạng và kiểm thử. Chạy các ca ở mục 8, báo tệp đã sửa, lệnh đã chạy, kết quả đo và tài sản còn thiếu. Không tạo chế độ thứ hai hoặc dựng lại bản đồ. Chỉ sửa phạm vi được nêu ở đây.

**Khóa ngoại hình 8 Zombie.** Giữ nguyên file GLB, mesh, màu, vật liệu, tỉ lệ, dáng đứng và chạy, khuôn mặt, rig, animation hiện có, hitbox, collider, camera và hai bàn tay FPS. Không thay đổi tư thế nghỉ, không thêm gai, giáp, móng hay vũ khí gắn vĩnh viễn. Kỹ năng dùng lại động tác cào, vung tay, nhảy và điểm gắn hiệu ứng sẵn có. Chỉ bật VFX, âm thanh, HUD hoặc vật thể kỹ năng tạm thời rồi thu hồi. Nếu thiếu động tác ném, đồng bộ thời điểm phát đạn với đỉnh động tác vung tay hiện có. Hiệu ứng ẩn mình dùng lớp hiển thị tạm, không ghi vào vật liệu gốc hay vật liệu dùng chung. Nhân vật mới duy nhất cần tạo là Hero Lôi Kích.

**Mục tiêu chơi thử.** Người chỉ chạy vòng quanh một vật cản sẽ bị bắt kịp nếu không cắt được tầm nhìn. Người né đúng nhịp, đổi đường và phối hợp với đồng đội vẫn có thể sống đến hết giờ. Khi chỉ còn ít người, Hero đủ mạnh để phản công. Các con số là cấu hình đề xuất của Điểm Nóng, cần đo trong game.

| Vấn đề ở V4 | Thay đổi trong V4.1.1 | Tín hiệu người chơi nhận được |
|---|---|---|
| Zombie cần lây nhiễm mới mạnh lên nhưng khó chạm được người đầu tiên | Có tốc độ truy đuổi, kháng đạn và kháng đẩy từ giây đầu | Biểu tượng mở đường cùng số lần lây của cả đàn |
| Người chạy mãi hoặc tập trung trên bục cao | Bám đuổi có điều kiện, bom hất, khói và kỹ năng ép rời vị trí | Vòng cảnh báo, tiếng báo, chỉ dẫn hướng nguy hiểm |
| Cú cào đầu chỉ phá huyết thanh, mục tiêu kịp chạy mất | Cho phép tiếp tục bám đuổi ngay sau đòn đầu, tránh khóa di chuyển | Âm vỡ huyết thanh và biểu tượng đã mất bảo vệ |
| Hero cũ có 2.500 HP, đòn nặng yếu khi bị vây | Tăng sức chịu đòn, thêm hồi HP khi kết liễu và Hero song rìu phá khiên | Ba thẻ chọn Hero, hiển thị sát thương theo nhát và máu hồi |
| Bắn nhiều nhưng đồng đội giành phát cuối | Tích điểm theo HP thực mất và thưởng người kết liễu riêng | TAB tách điểm, hạ gục và số lần nhiễm |
| Zombie bị thương không có lý do để rút về | Đứng yên an toàn 3 giây rồi hồi 1.000 HP/giây | Vòng chờ hồi, sau đó hiện HP tăng |
| V4 có 15 hòm đạn, các nhóm ở xa dễ hết đạn | 10 hòm × 6 đợt = 60 hòm nếu vòng chạy đủ | Biểu tượng hòm, khoảng cách và đồng hồ đợt tới |

### 1. Phạm vi thay thế và các luật giữ nguyên

Bản này thay phần chỉ số Hero, kỹ năng, cách xử lý đòn đánh, cách tính điểm và bot tương ứng tại mục 2–6, 9 và 11–14 của V4. Các đoạn cũ ghi hai loại Hero, mười mẫu nhân vật, HP Hero 2.500 và sát thương cố định 250/400 hết hiệu lực khi bật V4.1.1. Phạm vi cập nhật không bao gồm thay đổi chế độ khác.

- **16 slot**, 9 vòng. Mỗi vòng chuẩn bị 20 giây, sau đó 180 giây chiến đấu. Chọn đúng 1 Chúa Dịch và 2 Zombie thường khác ID. 13 người còn lại giữ súng. Giữ luân phiên Boss, chọn chủng thường khi nhiễm hoặc trước hồi sinh, không đổi chủng đang sống.
- **Một liều huyết thanh** mỗi người mỗi vòng, không bán hoặc tiếp tế. Giữ shop B và cách nhặt đạn. Thay lịch hòm và số lượng cũ tại mục 11.3 V4 bằng mục 5.1 bên dưới. Không chạy đồng thời hai lịch.
- **Tám Zombie nam, ba loại Hero nam**, tối đa ba người hóa Hero trong vòng. Giữ cách chọn F trong 5 giây. Ở đây số loại có thể chọn và giới hạn người biến hình là hai tham số độc lập.
- **Vòng đời.** Súng hoặc lựu đạn hạ Zombie thì chờ 5 giây. Hero kết liễu bằng đòn đánh hoặc kỹ năng thì loại đến hết vòng, kể cả Boss. Từ V4.1.1, dao hoặc vũ khí cận chiến của người thường kết liễu cũng loại Zombie đến hết vòng. Headshot bằng súng vẫn cho hồi sinh. Hero hết HP giữ phe người, chuyển thẳng sang trạng thái bị loại đến hết vòng. Chúa Dịch bị loại không sinh Boss mới.
- Giữ 16 nhân vật người, hai nhóm trang phục, bản đồ Cổ Lăng Đại Việt, khung bảng điểm hiện có và các chế độ khác. Chỉ thay công thức điểm Đại Dịch ở mục 6. Không thêm lớp thứ chín, không yêu cầu dựng lại mười mẫu đã có. Chỉ bổ sung nhân vật thứ mười một là Lôi Kích cùng tài sản và hiệu ứng cần thiết.

### 2. Truy đuổi, chống đẩy lùi và hồi máu

#### 2.1. Cho Zombie khả năng áp sát từ lúc xuất hiện

Máy chủ đếm `I` là tổng lần người thường bị lây thành công trong vòng. Không tính bộ ba đầu vòng, cú phá huyết thanh, Hero chết, hồi sinh hoặc hỗ trợ. Một Zombie bị hạ không làm giảm `I`. Cấp tiến hóa riêng vẫn tính theo số lần chính Zombie đó lây được người.

| Điều kiện khi còn ít nhất 4 người | Sát thương súng nhận | Lực đẩy từ súng nhận | Tốc độ khi bám đúng một mục tiêu |
|---|---:|---:|---:|
| I = 0 | 80% | 45% | 118% tốc độ chuẩn |
| I = 1 hoặc 2 | 90% | 70% | 115% |
| I ≥ 3 | 100% | 100% | 112% |

Các cột là **phần còn nhận**. Ví dụ 1.000 sát thương súng khi I = 0 còn 800 trước khi xử lý giáp cá nhân. Giữa hiệu ứng cá nhân và hiệu ứng đội, lấy hệ số nhận thấp hơn ở từng cột, không nhân chồng. Không áp dụng kháng súng lên đòn Hero. Mức tăng sát thương súng của phe người vẫn là +10% mỗi lần lây thật, tối đa +100%, tính trước kháng của Zombie.

**Tốc độ chuẩn V** là tốc độ chạy ngang ổn định nhanh nhất của người thường khi cầm vũ khí nhẹ trên mặt phẳng, đo bằng controller thật. Không lấy vận tốc tức thời khi nhảy, rơi hoặc bị đẩy. Dùng cùng đơn vị với engine. Giữ đường cong tăng tốc của controller.

- Trước cửa sổ Hero, đặt sàn tốc độ chạy trên mặt đất của Zombie là 1,05 × V. Sau 1 giây nhìn thấy và chạy về cùng người thường trong 25 m, dùng sàn bám đuổi theo bảng. Đòi hỏi hướng chạy lệch tối đa 60° so với hướng đến mục tiêu. Cả bot và người dùng chung phép kiểm tra.
- Mất tầm nhìn quá 0,4 giây, đổi mục tiêu hoặc quay đi thì xóa bám đuổi. Sau vật cản chỉ giữ vị trí cuối đã nhìn thấy. Không tự xoay tâm, không dẫn đường theo tọa độ ẩn. Trong lúc nhảy chỉ giữ động lượng hợp lệ. Không cộng tốc mỗi lần tiếp đất.
- Lấy giá trị lớn hơn giữa tốc độ gốc đang được kỹ năng tăng và sàn bám đuổi. Giới hạn bằng 1,45 × V. Trong pha Hero bỏ các sàn tốc độ và kháng theo đội, vẫn cho dùng kỹ năng cá nhân. Xử lý lực đẩy sau khi tính vận tốc chạy, không ghi đè vận tốc do va chạm.
- Gộp lực đẩy do đạn trong từng cửa sổ 0,25 giây cho mỗi Zombie. Giới hạn tổng thay đổi vận tốc lùi ngang ở 0,35 × V mỗi cửa sổ. Nhiều viên cùng shotgun chỉ dùng chung một giới hạn. Đạn không hủy lệnh chạy, không khóa nút nhảy hay làm khởi động lại animation choáng từng viên.

**Phép thử đuổi thẳng.** Nếu V = 6 m/s, người chạy 6 m/s, Zombie bám đuổi lúc I = 0 chạy 7,08 m/s. Khoảng cách thu hẹp 1,08 m mỗi giây. Từ 10 m xuống tầm cào 2 m mất khoảng 7,41 giây sau khi đã bám đủ, nếu không có đạn, góc rẽ hoặc kỹ năng. Trong game phải đo cả thời gian tăng tốc và va chạm.

#### 2.2. Hồi máu khi đứng yên

Áp dụng cho cả 8 chủng từ cấp 1, gồm Boss. Không áp dụng cho người hoặc Hero. Đây là hồi tại chỗ của một Zombie còn sống, tách khỏi hồi sinh sau khi bị hạ.

- Khi đang thiếu HP, đứng trên nền, không di chuyển và không nhận đòn, bắt đầu đếm 3 giây. Đúng mốc 3 giây hồi ngay 1.000 HP, sau đó thêm 1.000 HP mỗi giây tới HP tối đa theo cấp. Không tích lượt khi đã đầy máu. Không hồi trong lúc được bảo hộ sau hồi sinh.
- Cho phép ngồi yên hoặc xoay camera. Đứng yên nghĩa là không có lệnh di chuyển vượt vùng chết của cần điều khiển và tốc độ ngang tương đối với nền dưới 0,1 m/s. Giữ nút chạy vào tường, nhảy, rơi, bị đẩy, cào, dùng kỹ năng hoặc duy trì kỹ năng chủ động trên bản thân đều ngắt hồi và xóa thời gian chờ. Khói hoặc quả cầu đã rời tay không giữ người ném ở trạng thái dùng kỹ năng.
- Đạn **trúng** và mọi đòn địch hợp lệ kể cả bị khiên hấp thụ hết đều ngắt hồi. Đạn bay sượt, tiếng súng, đạn trúng tường hoặc đạn đồng đội không ngắt. Sau khi bị ngắt phải chờ đủ 3 giây mới. Kiểm tra bằng server tick, thời gian tính trong vòng, không phụ thuộc FPS.
- Nếu bắn trúng đúng thời điểm sắp hồi, xử lý đòn trước và bỏ lượt hồi đó. Chết, đổi vai, hết vòng hoặc lên cấp hồi đầy thì hủy lịch. Reconnect đồng bộ lịch cũ. Bỏ hẳn hồi nhóm cũ của Dược Thi. Hồi tĩnh không tạo điểm, hỗ trợ hoặc lượt tiến hóa.
- Ví dụ Đột Biến cấp 1 còn 1.800/4.500 HP, bắt đầu đứng yên ở giây 20. Giây 23 lên 2.800, giây 24 lên 3.800, giây 25 đầy 4.500. Nếu trúng đạn mất 300 lúc 23,2 thì còn 2.500. Lượt tiếp theo sớm nhất là 26,2, lên 3.500.

#### 2.3. Lúc chuyển sang pha Hero

Ngay khi nhóm sống sót giảm còn 1–3 người, tắt hỗ trợ đội và bám đuổi tới hết vòng, kể cả khi cả ba giữ súng. Hết hạn 5 giây không mở lại. Vẫn giữ tiến hóa, hồi tĩnh và kỹ năng cá nhân. Tránh tự động cho Zombie chiến thắng vì người chơi né tốt. Cách phá chiến thuật chạy vòng là cắt đường, sử dụng kỹ năng và phối hợp truy đuổi.

### 3. Thay bộ kỹ năng của đúng 8 Zombie cũ

**Cách gắn.** Tra ID thật theo tên trong registry. Thay hàm xử lý kỹ năng trên chính ID đó. Hủy đăng ký hiệu ứng cũ, không chạy hai kỹ năng trên một lần bấm. Đặt hành động kỹ năng trên phím đang dùng, mặc định E của V4, cho phép chọn G trong cài đặt. Trên Hero, E và Q tiếp tục gọi kỹ năng Hero. Phím F phụ thuộc vai trò. Ưu tiên phím người chơi đã gán.

Giữ HP gốc và bốn cấp. Tất cả kỹ năng dùng được ngay từ cấp 1, không mất HP khi kích hoạt. Sau khi chọn ba Zombie ban đầu, E sẵn sàng. Chỉ người thường mới có thể bị lây. Khi vừa chuyển thành Zombie, họ được dùng E ngay. Hồi chiêu tính từ khi máy chủ chấp nhận dùng, theo người và vòng, tiếp tục đếm lúc chết. Đổi chủng, lên cấp hay kết nối lại không xóa thời gian còn lại.

| Chủng cũ · HP cấp 1 | Kỹ năng thay thế | Hiệu lực | Hồi chiêu |
|---|---|---|---:|
| **Chúa Dịch** · 12.000 | **Khiên sét** | Trong 3 giây tăng tốc 25%, giảm 65% sát thương súng, 25% sát thương cận chiến và 80% lực đẩy do đạn. Vuốt phát xung điện ngắn theo tay khi cào, kể cả ngoài lúc bật khiên. | 18 giây |
| **Đột Biến** · 4.500 | **Cuồng tốc** | Tăng tốc 45% trong 4 giây. Cào khi chạy không làm mất tốc hay hủy kỹ năng. Phù hợp đuổi người chạy dài ở tường thành. | 12 giây |
| **Thiết Giáp** · 6.500 | **Xung phong** | Tăng tốc 25%, giảm 45% sát thương súng, 20% sát thương cận chiến và 75% lực đẩy do đạn trong 4 giây. Chắn đạn bằng chính cơ thể, không tạo tường vô hình. | 16 giây |
| **Ẩn Ảnh** · 3.500 | **Ẩn thân** | Nhảy thường cao hơn 15%. E làm mờ còn 18% độ đục trong 5 giây. Bị bắn thì lộ 0,4 giây, bắt đầu cào thì hiện hẳn. Vẫn có âm bước chân và bóng mờ ở gần. | 17 giây |
| **Dược Thi** · 4.000 | **Bom ký sinh** | Thay hồi nhóm bằng quả cầu bám mục tiêu, buộc người thủ phải tản ra hoặc cứu nhau. Có đếm ngược và cách giải ở mục 3.1. | 24 giây |
| **Hắc Vụ** · 4.000 | **Phun khói** | Phun về phía trước tối đa 5 m, tạo vùng khói bán kính 3,5 m trong 5 giây. Cắt tầm nhìn cả hai phe, đạn vẫn xuyên khói. Khói không gây sát thương hay nhiễm. | 16 giây |
| **Vượn Dịch** · 3.800 | **Siêu nhảy** | Trong 5 giây, hai lần bật nhảy từ mặt đất kế tiếp đạt 1,85 lần độ cao chuẩn, tăng 15% vận tốc ngang lúc bật. Không nhảy giữa không trung. | 14 giây |
| **Cuồng Thi** · 5.000 | **Bom xung lực** | Thay kháng đẩy đơn thuần bằng cú ném làm bật chiến binh khỏi mép cao. Nổ sau khi chạm mặt hợp lệ 0,55 giây, bán kính 3,8 m. | 15 giây |

**Cách dùng tại Cổ Lăng Đại Việt.** Ở gác chuông, Hắc Vụ che chân cầu thang và Cuồng Thi ném ra sau người đứng ở mép bục. Vượn Dịch đi từ cầu nối, không dồn theo lối lên của Chúa Dịch. Người thủ nhìn thấy dấu nổ có thể lùi khỏi mép hoặc chuyển qua cầu. Ở sân chầu, Đột Biến đuổi thẳng trong lúc Ẩn Ảnh đón ở lối ra đã nhìn thấy. Chúa Dịch chỉ nhận chỉ dấu tại vị trí cuối của mục tiêu vừa bị đồng đội nhìn thấy hoặc phát tiếng trong phạm vi nghe, tối đa 2 giây. Không theo dấu chuyển động qua tường.

#### 3.1. Hai kỹ năng ném phải khác nhau

- **Điều khiển chung.** Giữ E để ngắm, thả để ném, chuột phải hủy trước khi ném. Bấm nhanh ném ngay theo hướng nhìn. Vật thể xuất phát ở vị trí bàn tay hợp lệ sau kiểm tra từ camera đến tay. Dùng quỹ đạo vật lý, vận tốc đầu 16 m/s, trọng lực của map, tầm bay tối đa 22 m, tự hủy nếu hết tầm. Va chạm liên tục để không xuyên tường. Báo điểm sắp nổ bằng cả âm thanh và hình. Kiểm tra đường thông từ tâm nổ tới thân từng nạn nhân. Không có mục tiêu hợp lệ thì vẫn mất lượt ném.
- **Bom xung lực.** Nổ một lần. Đẩy ngang ra xa tâm, mạnh nhất gần tâm và giảm tuyến tính tới mép. Dùng controller quét va chạm, giới hạn dịch chuyển trực tiếp 2,8 m ngang và 0,65 m lên, Hero chịu 35%. Không dịch chuyển tức thì, không khóa điều khiển, không xuyên rào hoặc ra ngoài biên. Đặt tâm sau lưng người thủ để đẩy họ về phía Zombie. Mỗi mục tiêu chỉ chịu một xung trong 2 giây. Không trừ HP, không trừ huyết thanh, không lây. Không ghi mạng cho cú đẩy.
- **Bom ký sinh.** Nổ sau 0,65 giây kể từ va chạm đầu tiên, bán kính 3 m. Tối đa 2 người thường gần tâm nhất có đường thông, ưu tiên theo khoảng cách rồi ID. Không tác dụng lên Hero hoặc đồng đội. Nếu còn huyết thanh, dùng một liều để chặn trọn lần phơi nhiễm này. Nếu đã hết, hiện đếm ngược **5 giây** cùng biểu tượng giải cứu, vẫn giữ phe người. Chỉ khi hết 5 giây mà chưa được cứu mới chuyển phe. Đây là cách lây từ xa duy nhất của bản cập nhật.
- **Giải cứu.** Đồng đội dùng súng bắn trúng lớp ký sinh trên người bị đánh dấu 3 lần hợp lệ, tối đa một lần mỗi phát súng dù là shotgun. Dùng kênh kiểm tra riêng cho dấu ký sinh, không bật sát thương đồng đội. Lựu đạn nổ hợp lệ của phe người trong 3 m có đường thông cũng giải được. Người chạy lẻ có thể giữ phím tương tác 2 giây để tự gỡ, được đi chậm 50% nhưng không bắn. Nhả phím, chạy nước rút hoặc nhảy sẽ hủy tiến độ tự gỡ. HUD luôn hiển thị phím thật, ưu tiên mở chọn Hero bằng F nếu đủ điều kiện, tách hành động gỡ khỏi thao tác này.
- **Chống dồn bom.** Một người chỉ có một dấu. Bỏ qua lần phơi nhiễm mới nếu đang có dấu hoặc trong 8 giây sau khi được chặn hoặc gỡ. Thời gian bảo vệ này chỉ chống bom ký sinh. Nếu bị cào lây trước, hủy dấu và tính cho người cào. Hóa Hero thành công xóa dấu. Nếu hết giờ gỡ và giải cứu cùng tick thì ưu tiên giải cứu. Dấu đã gắn vẫn đếm nếu người ném bị hạ, điểm thuộc đúng ID người ném. Chỉ tăng tiến hóa nếu người ném vẫn thuộc phe Zombie và chưa bị loại. Không cho bom hoặc dấu sống qua cuối vòng.
- **Khói và nhảy.** Tâm khói dừng ở phía gần vật cản đầu tiên, không tràn sang phòng kín. Tắt VFX nặng vẫn phải giữ độ che tương đương. Để đạt độ cao nhảy gấp 1,85 lần khi giữ nguyên trọng lực, nhân vận tốc bật dọc với `sqrt(1.85)`. Quét trần, cạnh, lan can và vùng cấm bằng capsule cũ.

#### 3.2. Tiến hóa

Giữ mốc cá nhân 0 / 2 / 4 / 6 lần lây thành công cho cấp 1 / 2 / 3 / 4. HP tối đa chủng thường bằng 100 / 130 / 160 / 200% HP gốc. Boss bằng 100 / 110 / 120 / 130%. Tính từ HP gốc, không nhân vào cấp trước. Khi lên cấp, hồi đầy nếu đang sống, giữ hồi chiêu. Khi đổi chủng lúc hồi sinh, tính lại HP theo chủng mới và cấp cũ. Không cấp lại kỹ năng đang hồi. Hết vòng xóa tiến hóa. Không tăng sát thương lên Hero theo cấp.

### 4. Ba Hero và sát thương hai chiều

**Cửa sổ cuối vòng.** Khi lần đầu chỉ còn từ 1 đến 3 người sống chưa nhiễm, máy chủ chụp danh sách đủ điều kiện. F mở 3 thẻ cùng hàng gồm tên, HP, vũ khí, vai trò, E và Q. Cho chọn bằng 1/2/3 hoặc click, giữ tùy chọn **Giữ súng**. Hết 5 giây mà không chọn thì giữ súng. Mỗi người chỉ xác nhận một lần. Cho phép hai người thích cùng loại cùng chọn nó, không ép mỗi loại một người. Giữ thứ tự hai lựa chọn cũ, thêm Lôi Kích ở vị trí thứ ba. Nhiễm trước khi xác nhận thì mất quyền. Không mở lại khi reconnect.

Khi xác nhận, lưu đúng thẻ đã chọn, bỏ súng, lựu đạn và huyết thanh, đổi vũ khí, viewmodel, HUD và bộ kỹ năng tại chỗ. Hủy động tác cũ, giữ va chạm hợp lệ. Cấp đầy HP của loại đã chọn. Không bất tử, không hưởng buff súng. Dùng ba thẻ và giới hạn ba lượt chọn cả ở máy chủ, bot, bảng TAB, lưu replay và màn kết quả.

#### 4.0. Hero bị loại đến hết vòng

- Áp dụng cho cả ba Hero, người chơi và bot. Khi HP sau giảm sát thương chạm 0, máy chủ xử lý đúng một lần theo vòng và mạng sống. Chuyển `HeroAlive → Eliminated`, giữ slot và phe người, ghi lại loại Hero để hiển thị kết quả. Không đi qua bất kỳ trạng thái Zombie nào, kể cả trong một khung hình.
- Hủy đòn và kỹ năng chưa phát, hồi máu chờ xử lý, mục tiêu của bot, hitbox nhận đòn và quyền điều khiển chiến đấu. Phát hoạt ảnh chết một lần rồi chỉ cho quan sát đồng đội phe người còn sống. Không rơi vũ khí Hero, không có đồng hồ hồi sinh, không trả lại lượt hóa Hero, không cấp lượt biến hình thay thế.
- Chỉ tính người thường còn sống và Hero còn sống khi xét lực lượng phe người. Ví dụ còn 2 Hero và 14 Zombie, nếu một Hero chết thì còn 1 Hero, 14 Zombie và 1 người đã bị loại. Nếu Hero cuối cùng chết mà vẫn còn người thường sống, vòng tiếp tục theo luật mục 5.
- Khi bắt đầu vòng sau, đưa người đã bị loại về trạng thái người thường, cấp trang bị và một liều huyết thanh theo luật chuẩn bị. Giữ điểm đã kiếm được trong trận.

#### 4.1. Zombie đánh người hoặc Hero

| Đòn | Tầm tối đa | Mốc gây tác động sau khi bấm | Được đánh lại sau | Sát thương lên Hero |
|---|---:|---|---:|---:|
| Zombie thường · trái | 2,0 m | 0,16 giây | 0,52 giây | 800 |
| Zombie thường · phải | 2,3 m | 0,35 giây | 0,90 giây | 1.200 |
| Chúa Dịch · trái | 2,6 m | 0,19 giây | 0,65 giây | 1.500 |
| Chúa Dịch · phải | 3,1 m | 0,38 và 0,66 giây | 1,35 giây | 2.200 mỗi phần, đủ hai phần là 4.400 |

- **Đối với người thường**, mỗi lần ra đòn chỉ được kiểm tra lây một lần trên cùng một người. Cú đầu chạm huyết thanh thì chỉ làm vỡ huyết thanh. Phần thứ hai của cùng đòn Boss không được lây ngay người vừa vỡ huyết thanh. Nếu phần đầu trượt, phần sau vẫn có thể trúng. Hai Zombie cào thật trong cùng tick là hai lần khác nhau, xử lý theo thứ tự xác định. Không thêm bất tử sau khi vỡ huyết thanh. Cào không khóa chân hoặc ngắt bám đuổi.
- **Đối với Hero**, mỗi phần trúng thật trừ HP riêng. Đòn phải của Boss có tiếng điện tích trước khi chạm, người chơi có thể lách hoặc đỡ phần thứ hai. Tia điện dùng cùng khoảng cách, hướng và kiểm tra vật cản với cú cào. Không gây thêm sát thương từ VFX.
- Giữ hitbox nhân vật. Tầm đánh được đo bằng phép quét cận chiến hiện có tới điểm gần nhất trên capsule, theo hướng nhìn tại thời điểm tác động. Kiểm tra lại mục tiêu, phe, trạng thái sống, cự ly, hướng và vật cản từng nhát. Không xuyên tường, không tự khóa vào mục tiêu. Đòn cơ bản chỉ trúng một địch mỗi nhát, trừ chiêu diện rộng ghi riêng. Hủy chuỗi khi chết, biến đổi, bị loại hoặc hết vòng.

#### 4.2. Hero đánh Zombie

Các số trong ngoặc là thời gian tối thiểu từ khi bắt đầu đòn tới lúc có thể bắt đầu đòn cơ bản khác. Mốc nhát trúng ở mục 4.3 tính từ lúc máy chủ nhận đòn hợp lệ. Chuột trái đánh nhanh, chuột phải đánh nặng. Không nhân thêm sát thương theo cấp của nạn nhân hoặc khi chém vào đầu.

| Hero | HP · tốc độ so với V | Trái | Phải | Vai trò |
|---|---|---|---|---|
| **Hộ Vệ** · đại kiếm | 12.000 · 95% | 2.800 (0,8 giây) | 4.800 (1,4 giây) | Giữ cửa, cứu đồng đội bị vây |
| **Lưỡi Kiếm** · song kiếm | 10.000 · 115% | 1.150 × 2 (0,65 giây) | 1.300 × 4 (1,5 giây) | Lách đòn nặng, kết liễu liên hoàn |
| **Lôi Kích** · song rìu | 11.000 · 105% | 1.400 × 2 (0,85 giây) | 5.400 (1,6 giây) | Phá khiên, đấu Boss |

**Nội tại chung.** Mỗi lần Hero tự kết liễu vĩnh viễn một Zombie hồi 600 HP, Boss hồi 1.200 HP, không vượt HP tối đa. Hồi nhiều nhất một lần mỗi 2 giây cho mỗi Hero. Đòn diện rộng hạ nhiều mục tiêu cùng tick chọn mức lớn nhất. Mỗi mạng vẫn được tính điểm riêng. Không tự hồi khi đứng yên, không hồi nhờ hỗ trợ, không hồi cho Hero đã chết. Đòn thường và E chia sẻ khóa hoạt ảnh, không đánh chồng trong cùng khung hình.

#### 4.3. E và Q của từng Hero

**Hộ Vệ** dùng tầm đánh thường 2,8 m, trái chạm tại 0,26 giây, phải tại 0,55 giây.

- **E · Trấn môn** quét cung 130° phía trước, tầm 3,4 m. Tại giây 0,48 gây 5.400 sát thương cho tối đa 4 địch gần nhất trong tầm có đường thông, khóa đòn 1,15 giây. Hồi 14 giây.
- **Q · Thủ thế** giảm 50% sát thương nhận trong 4 giây, hồi 20 giây. Có thể bật khi đang đánh để đỡ phần tiếp theo. Đủ hai nhát nặng của Boss chỉ gây 2.200 nếu Q bảo vệ cả hai nhát.

**Lưỡi Kiếm** dùng tầm 2,4 m, trái chạm tại 0,12 và 0,34 giây, phải tại 0,24 / 0,51 / 0,78 / 1,05 giây.

- **E · Liên trảm** chém bốn nhát, mỗi nhát 2.000 tại 0,15 / 0,42 / 0,69 / 0,96 giây, tầm 2,7 m, tối đa 8.000 lên một mục tiêu. Xét lại hướng mỗi nhát nên có thể đổi địch. Khóa đòn 1,3 giây, hồi 14 giây.
- **Q · Lướt né** lướt 4 m trong 0,22 giây theo hướng di chuyển, dừng ở vật cản hoặc mép nguy hiểm, không bất tử. Dùng trong chuỗi sẽ hủy nhát chưa ra nhưng không hoàn hồi chiêu hoặc xóa khóa đánh cũ. Hồi 9 giây.

**Lôi Kích** là Hero mới. Nam trưởng thành, giáp đồng xước và chàm đậm, chi tiết tia sét màu hổ phách, hai rìu lưỡi cong ngắn. Dáng đứng thấp, vai mở, hai tay giữ hai bên khung hình, không che tâm. Tầm đánh thường 2,6 m, trái luân phiên tay tại 0,19 và 0,47 giây, phải bổ cùng lúc tại 0,60 giây và chỉ tính một lần sát thương.

- **E · Phá giáp** sau 0,42 giây bổ trúng một mục tiêu trong 3 m. Nếu địch có Khiên sét hoặc Xung phong, phá hiệu ứng phòng thủ của nó trước rồi gây 5.600 sát thương. Tốc độ còn lại vẫn giữ đến hết hạn cũ, không xóa bảo hộ hồi sinh, không hoàn hồi chiêu địch. Nếu không có khiên vẫn gây 5.600. Khóa đòn 1,2 giây, hồi 16 giây. Đánh hụt vẫn tốn lượt.
- **Q · Gạt đòn** giơ chéo song rìu 0,65 giây, chặn đúng một nhát cận chiến đến từ cung 120° phía trước. Không đỡ nhát thứ hai hoặc đòn sau lưng. Không đánh trong lúc đỡ, không kích hoạt giữa đòn của mình. Hồi 10 giây.
- **Tài sản mới.** Thêm một ID ổn định cho nhân vật, model toàn thân, cặp rìu trái/phải, tay FPS, icon, âm thanh và hoạt ảnh cầm chờ, chạy, nhảy, đánh hai tay, bổ, phá giáp, gạt, trúng đòn, chết, biến hình. Dùng chung skeleton Hero nếu tương thích. Kiểm tra lưỡi rìu không xuyên camera, hướng tay đúng ở góc nhìn người khác. Nếu dùng mẫu tạm để kiểm thử, ghi rõ phần còn thiếu.

#### 4.4. Kiểm tra sức mạnh bằng số đòn

Tính ở HP đầy khi không khiên, không né, không hồi máu, không dùng E/Q. Số trong bảng là **đòn trúng thứ mấy sẽ hạ Hero**, làm tròn lên. Đòn nặng Boss phải trúng đủ hai nhát.

| Hero | Cào nhẹ 800 | Cào nặng 1.200 | Boss nhẹ 1.500 | Boss nặng 4.400 |
|---|---:|---:|---:|---:|
| Hộ Vệ | 15 | 10 | 8 | 3 |
| Lưỡi Kiếm | 13 | 9 | 7 | 3 |
| Lôi Kích | 14 | 10 | 8 | 3 |

V4 cũ cần 10 đòn thường ở mức 250 sát thương và 7 đòn Boss ở mức 400. V4.1.1 cho Hero thêm cơ hội chống đám đông. Một đòn nặng của cả ba Hero đều đủ hạ Đột Biến cấp 1 nếu trúng trọn và không có giảm sát thương. Thiết Giáp cấp 1 vẫn sống. Ví dụ Lôi Kích dùng E lên Boss cấp 1 còn đủ 12.000 HP đang bật khiên, Boss còn 6.400. Đòn phải trúng tiếp làm Boss còn 1.000. Một nhát trái 1.400 đủ kết liễu nếu Boss chưa kịp hồi.

### 5. Thứ tự xử lý trên máy chủ

1. Dùng đúng state machine và server tick V4. Mọi thời gian kết thúc dùng mốc máy chủ. Mỗi lần ra đòn có `attackId` do server cấp. Chống trùng theo vòng, ID người đánh, số thứ tự mạng sống, đòn, nhát và nạn nhân. Đối với lây qua cú cào nhiều nhát, mỗi đòn chỉ được áp dụng một lần cho mỗi người thường. Gộp sát thương nhiều viên của một phát trên cùng mục tiêu hoặc dùng ID viên đạn riêng trước khi cộng.
2. Xác thực hành động và xử lý chuyển Hero hợp lệ. Sự kiện có thời điểm trước thắng sự kiện sau. Khi cùng một mốc, ưu tiên đòn cào hợp lệ lên người thường trước xác nhận hóa Hero và trước lúc dấu ký sinh hết hạn. Nếu đã bị lây thì hủy yêu cầu hóa Hero. Sau đó giải quyết các tương tác cứu trước khi cho dấu hết hạn, đòn trúng trước hồi tĩnh. Các đòn đồng thời được sắp theo thứ tự máy chủ ổn định, không phụ thuộc ping hay thứ tự khung hình. Đòn đã phát hợp lệ trước khi người đánh chết vẫn được xét theo quy tắc đạn đang bay của repo.
3. Với mục tiêu là người thường, ưu tiên xét huyết thanh hoặc dấu. Với Hero và Zombie, tính HP thực mất sau khiên và giảm sát thương. Chỉ chuyển trạng thái chết một lần trong một mạng. Nếu nạn nhân là Zombie, nguồn đòn cuối hợp lệ quyết định hồi sinh hay loại. Nếu nạn nhân là Hero, áp dụng mục 4.0 trước mọi xử lý lây nhiễm hoặc hồi sinh. Một mục tiêu `ZombieRespawning` hoặc `Eliminated` không còn nhận sát thương. Chỉ Hero còn sống sau xử lý sát thương cùng tick mới nhận hồi khi hạ địch.
4. Ghi mỗi khoản thưởng đúng một lần, cập nhật cấp, buff, hồi HP và số người sống sau loạt sự kiện. Người vừa bị nhiễm ở cùng tick không còn đủ điều kiện mở Hero. Đếm Zombie sống và đang chờ hồi sinh. Nếu Hero cuối cùng bị hạ và không còn người thường sống, phe Zombie thắng ngay khi còn ít nhất một Zombie sống hoặc chờ hồi sinh. Nếu cả hai phe hết lực lượng cùng tick thì hòa. Nếu chỉ còn một phe thì phe đó thắng. Nếu hai phe còn lực lượng ở giây 180, có người hoặc Hero sống thì phe người thắng. Xét sự kiện chiến đấu đúng hạn trước khi chốt giờ.
5. Nếu vòng vẫn tiếp tục, mở cửa sổ Hero khi đủ điều kiện hoặc thực hiện hồi sinh đủ hạn. Không spawn trước khi kiểm tra kết thúc vòng. Hồi sinh giữ slot, cấp, tiến độ và hồi chiêu, cấp đầy HP theo chủng, tăng mã mạng sống. Dùng điểm hồi sinh an toàn V4, bảo hộ tối đa 1 giây, mất ngay khi tấn công hoặc kích hoạt kỹ năng. Hết vòng hủy đạn kỹ năng, dấu ký sinh, lịch hồi, khói, quyền Hero và mọi hiệu ứng tạm.
6. Đồng bộ khi kết nối lại gồm ID chủng, phe, HP, cấp, huyết thanh, điểm và phần dư, thời gian dùng chiêu, cửa sổ Hero, dấu ký sinh, nhát chưa ra, hồi tĩnh và hồi sinh. Không nhân bản Boss, không cấp thêm máu hay làm mới kỹ năng. Hero bị loại kết nối lại hoặc được bot thay thế vẫn ở trạng thái quan sát cho tới lúc chuyển vòng. Lưu bản cấu hình theo trận để xem lại đúng thông số.

#### 5.1. Tiếp tế 60 hòm băng đạn

| Cấu hình | V4 cũ | V4.1.1 áp dụng |
|---|---|---|
| Giây xuất hiện từ đầu ActiveRound | 30, 60, 90, 120, 150 | **25, 50, 75, 100, 125, 150** |
| Số đợt × hòm mỗi đợt | 5 × 3 | **6 × 10** |
| Tổng hòm nếu vòng chạy đủ | 15 | **60** |
| Thời gian tồn tại | 25 giây | 25 giây, tối đa 10 hòm đang có trên map |

- Đồng hồ bắt đầu sau 20 giây mua sắm. Hết hạn đợt trước rồi mới sinh đợt sau trên cùng tick. Hòm cuối mất ở giây 175. Vòng kết thúc sớm hủy mọi hòm và lịch chưa đến. Không sinh bù vào đầu vòng tiếp theo.
- Chia điểm hợp lệ thành năm cụm theo metadata sẵn có. Gợi ý gồm Cổng Tam Quan, Tường Thành, Gác Chuông, Hồ Sen và Sân Sau – Hầm Cổ Mộ. Mỗi đợt chọn hai điểm khác nhau ở mỗi cụm bằng seed. Ưu tiên gần lối ra hoặc đoạn nối buộc người thủ di chuyển, không đặt ngay trên bục thủ, giữa một nhóm người, trong vùng spawn hay trên đường chỉ Vượn Dịch tới được. Không sửa hình học bản đồ.
- Giữ các ứng viên hợp lệ cũ, bổ sung điểm metadata để có ít nhất 20 ứng viên, mỗi cụm tối thiểu 4 điểm. Chọn hai điểm trong cụm ở hai lối đi khác nhau. Xáo trộn theo seed, ưu tiên không trùng đợt trước và cách nhau ít nhất 8 m nếu có thể. Khi cụm bị chặn, nới điều kiện lặp vị trí rồi khoảng cách, cuối cùng chuyển hòm sang ứng viên hợp lệ gần nhất ở cụm khác. Không bao giờ cho hai hòm cùng tọa độ, không sinh trong tường hay ngoài đường đi. Ghi lỗi map và seed nếu thiếu 10 vị trí hợp lệ.
- Chỉ người thường thiếu đạn dự trữ súng chính hoặc phụ nhặt được. Nạp đầy **dự trữ** cả hai theo giới hạn từng súng, giữ nguyên số viên đang trong băng và tiến trình nạp. Không thêm lựu đạn, máu, giáp hay huyết thanh. Đã đầy cả hai, đang là Hero hoặc Zombie thì đi qua không mất hòm.
- Máy chủ dùng khóa duy nhất gồm ID vòng, số đợt và thứ tự hòm. Đánh số hòm từ 0 đến 9. Cập nhật giới hạn cũ ở bộ sinh, vùng nhớ tái sử dụng, gói mạng, xử lý nhặt, bot và đồng bộ khi vào lại. Một hòm chỉ cấp một lần, kể cả khi hai người chạm cùng tick. Từ 3 giây trước đợt, HUD người báo thời gian. Khi sinh, chỉ hiện chỉ đường tới hai hòm phù hợp gần nhất và khoảng cách, xóa ngay khi bị nhặt. Bot dưới 30% đạn dự trữ chọn đường khả thi, ưu tiên hòm chưa có đồng đội sắp tới. Nếu hòm biến mất, tính lại đường.

### 6. Điểm Kill trên TAB

**Thay toàn bộ công thức cộng điểm của mục 6 V4 trong chế độ Đại Dịch.** Nếu repo đã dùng tài liệu tính Kill trước đó thì sửa bộ xử lý đó tại chỗ. Không gắn thêm listener thứ hai. Tổng điểm cá nhân kéo dài qua 9 vòng. Số hạ gục thực, số lần lây thành công và điểm là ba biến độc lập.

| Ai nhận | Sự kiện hợp lệ | Điểm |
|---|---|---:|
| Người thường | Mỗi 1.000 HP thực gây lên Zombie từ súng, lựu đạn hoặc cận chiến | +1 |
| Người thường | Kết liễu bằng súng hoặc lựu đạn | +1 |
| Người thường | Kết liễu bằng dao hoặc cận chiến | +2 |
| Hero | Hạ một Zombie thường | +2 |
| Hero | Hạ Chúa Dịch | +4 |
| Zombie hoặc Boss | Lây thành công bằng cào hoặc ký sinh | +1 |
| Zombie hoặc Boss | Hạ Hero | +3 |
| Người thường hoặc Hero | Còn sống khi phe người thắng | +2 |
| Thành viên phe Zombie | Phe Zombie thắng vòng | +1 |

- Sát thương thực bằng phần HP bị trừ, chặn ở 0 và ở số HP còn trước đòn. Ghi ngay trước xử lý chết, hồi máu hoặc chuyển vai. Với người thường, cộng vào phần dư cá nhân, lấy phần nguyên chia 1.000 để cộng điểm và giữ phần dư nhỏ hơn 1.000 cho đòn sau. Cộng dồn trên nhiều mục tiêu. Xóa phần dư khi rời vai người thường hoặc khi hết vòng. Không mất điểm đã nhận.
- HP vừa hồi không tự tạo điểm. Nếu Zombie mất HP lần nữa sau khi hồi, chỉ phần thực mất mới được cộng tiếp. Một gói sự kiện gửi lại không được cộng lần hai. Không tính sát thương lên xác, đồng đội, dấu cần giải, HP bị chặn hoặc lượng vượt quá HP còn lại. Khi phát hiện hai người liên tục trao đổi sát thương và hồi bất thường, ghi replay để xem xét, không thay điểm ngầm.
- Mỗi lần hạ chỉ có **một** loại thưởng kết liễu. Người thường có thể vừa qua mốc sát thương vừa nhận thưởng hạ. Hero chỉ nhận thưởng theo loại mục tiêu và thắng vòng, không nhận điểm tích lũy theo sát thương. Hạ Boss bằng Hero là +4 tổng cho lần hạ đó, không kèm +2.
- Vỡ huyết thanh, gắn dấu, gỡ dấu, hỗ trợ và chuyển đổi đầu vòng đều không cộng điểm. Hạ Hero nhận +3 và tăng số hạ gục một lần. Hero bị loại vẫn thuộc phe người, không nhận thưởng sống sót hay thưởng thắng của Zombie. Việc hạ Hero không tạo điểm lây, tiến hóa hoặc buff súng. Người lây thành công tăng cột nhiễm một lần, không tăng hạ gục. Không có thưởng theo trang bị trả phí.
- Chốt theo phe tại cuối vòng. Thành viên phe Zombie đã tham chiến nhận thưởng kể cả khi đã bị loại. Người chỉ quan sát hoặc vòng hòa không có thưởng thắng. Không cộng lại điểm hỗ trợ +1, lây +3, sống +5, thắng +3 hoặc thưởng loại bổ sung của V4. Giữ thống kê hỗ trợ để hiển thị nếu đã có.
- **Ví dụ** — 12.500 sát thương của người thường, 3 lần hạ bằng súng, 2 lần bằng dao và sống đến khi thắng. TAB tăng **21 điểm, 5 hạ gục**. Một Hero hạ 2 Zombie và Boss rồi thắng khi còn sống nhận **10 điểm** từ các sự kiện này.

### 7. HUD, bot và tình huống phối hợp

**HUD.** TAB đủ 16 dòng. Hero đã chết vẫn nằm ở phe người với nhãn “Đã bị loại”, không tính vào số sống và không hiện lựa chọn chủng Zombie. Hiện phe, vai trò, điểm, hạ gục và lây nhiễm. Giữ chuẩn xếp hạng của repo, sắp theo điểm trước. Người thấy tiến trình sát thương tới mốc 1.000 tiếp theo, trạng thái huyết thanh, cảnh báo ký sinh và đường thoát khỏi vùng nổ. Zombie thấy thời gian hồi chiêu, cấp cá nhân, tiến trình tới mốc nhiễm tiếp theo, thanh chờ hồi máu và thông báo ngắt. Báo Zombie dưới 20% HP bằng nhịp sáng viền nhẹ khi đang trong tầm nhìn. Không xuyên tường, khói hay làm lộ Ẩn Ảnh đã ẩn. Hỗ trợ giảm hiệu ứng và luôn giữ dấu hiệu hình dạng, âm thanh.

**Bot dùng chung điều kiện với người.** Bot Hero bị hạ vào trạng thái quan sát, không chạy hành vi truy đuổi hoặc chọn chủng Zombie. Các bot khác xóa mục tiêu vừa chết. Giữ tần suất ra quyết định, độ trễ phản ứng theo độ khó và navmesh V4. Bot không đọc trực tiếp tọa độ hay HP địch bị che khuất. Cập nhật hành vi cũ của Dược Thi và Cuồng Thi cùng lúc với kỹ năng, xóa hành động cũ khi đổi phe.

| Vai trò | Tình huống và quyết định |
|---|---|
| Cả đàn | Nếu 2 bot đã đuổi cùng một người qua 2 góc liên tiếp, bot còn lại dự đoán lối ra từ hướng cuối thấy và đường hợp lệ. Nếu mất dấu, tới vị trí cuối rồi tìm lại. Khi bị bắn lùi liên tục, đổi nhánh, không chạy lại cùng hành lang. |
| Zombie bị thương | Dưới 30% HP, nếu không sắp chạm mục tiêu thì lùi sau vật cản, đứng yên đủ 3 giây và hồi tới khoảng 65% trước khi quay lại. Hủy nếu bị phát hiện hoặc thời gian không đủ. Không để cả đàn rút một lúc. |
| Chúa Dịch và Thiết Giáp | Một con mở đường, con còn lại chờ qua đợt bắn đầu mới dùng kỹ năng. Canh tầm điện kép khi Hero vừa lướt hụt hoặc kết thúc đỡ. |
| Đột Biến và Ẩn Ảnh | Một con ép chạy, con kia đi đường tắt. Không dùng ẩn thân rồi cào hụt ngay. Tiếp tục bám sau khi nghe vỡ huyết thanh. |
| Dược Thi và Hắc Vụ | Ưu tiên nhóm đang giữ vị trí cao, chọn điểm rơi có đường ném. Dùng khói che đường tiếp cận, không nhắm chính xác kẻ địch khuất khói. |
| Vượn Dịch và Cuồng Thi | Một con chọn liên kết nhảy đã thử với capsule thật, con kia canh ném về phía sau mục tiêu để ép rơi vào sân. Không cố sử dụng kỹ năng khi trần thấp hoặc có tường chắn. |
| Người thường | Đổi góc để ngắt bám đuổi, tránh mép khi có vòng nổ, bắn dấu cứu đồng đội, tự gỡ nếu chạy lẻ. Dùng dao kết liễu khi đối thủ yếu và đường rút an toàn. |
| Hộ Vệ | Trấn cửa có nhiều mục tiêu, bật Q trước đòn kép, không đuổi xa đồng đội. |
| Lưỡi Kiếm | Chờ Boss ra chiêu rồi lướt ngang. Chỉ cam kết đánh bốn nhát khi mục tiêu còn trong tầm hoặc có lối thoát. |
| Lôi Kích | Ưu tiên mục tiêu đang bật khiên. Giữ E cho thời điểm phá khiên, không dùng Q để đứng yên chịu cả hai nhát Boss. |

Khi chọn Hero, cân nhắc đội hình đồng đội đã chọn, đạn còn lại, khu vực và thời gian. Khuyến khích đa dạng, giữ quyền chọn trùng hoặc giữ súng. Không buộc bot luôn chọn Hero mới.

### 8. Kiểm thử và cân bằng sau khi tích hợp

Lưu thông số V4 cũ để đối chứng và quay lại theo trận. Thực hiện trên cùng map, cùng nhóm người hoặc bot, cùng seed. Các dòng dưới đây là **kết quả mong đợi** để kiểm tra, chưa phải kết quả đo trong game.

| Mã | Thao tác | Điều kiện đạt |
|---|---|---|
| 01 | So sánh trước và sau với 8 chủng tại cùng góc máy | ID, GLB, vật liệu gốc, rig, dáng, hitbox và tay FPS giữ nguyên. Dùng E được ở cấp 1, chỉ có một hiệu ứng cho mỗi lần dùng |
| 02 | Chạy thẳng, chạy vòng cột, cắt tầm nhìn, đổi người bị đuổi | Thu hẹp khoảng cách khi chạy thẳng với sàn tốc độ đã nêu. Mất dấu quá 0,4 giây thì dừng bám. Bot không biết tọa độ ẩn |
| 03 | Cho 13 người bắn dồn vào cửa khi I = 0, rồi tăng I tới 1, 2, 3 | Kháng đúng từng mốc, không nhân đôi với khiên. Đo xem Zombie còn di chuyển được. Khi còn 3 người, tắt hỗ trợ đội |
| 04 | Cho Boss đánh kép người có huyết thanh, sau đó hai Zombie khác cùng đánh một người có huyết thanh | Trường hợp đầu chỉ mất một liều, không nhiễm. Trường hợp sau đúng một lần nhiễm, cộng một lượt vào tiến độ, chỉ lên cấp nếu đạt mốc |
| 05 | Đứng im khi thiếu HP, bắn sượt, bắn trúng đúng giây 3, thử lại sau hồi sinh | 2,999 giây chưa hồi. Đạn sượt không ngắt. Trúng tại giây 3 không hồi và phải đợi tới giây 6. Không hồi vượt trần, không có hai bộ đếm |
| 06 | Bom ký sinh trúng người có liều, người hết liều, Hero và người sau tường | Lần lượt tiêu liều, đếm 5 giây, miễn nhiễm, bị chắn. Giải đúng hạn không cộng điểm. Cào lây trước khi hết hạn không ghi trùng |
| 07 | Ném xung lực cùng lúc, nhảy sát trần, đứng sau khói với VFX thấp | Không bị hất liên tiếp hoặc xuyên hình học. Tầm nhìn bot và người đều bị che, không tích vận tốc nhảy |
| 08 | Chuyển từ 4 người còn 3, mở F và chọn Lôi Kích. Thử chọn trùng, chờ hết hạn, reconnect | Có ba loại, tối đa ba người, đúng một cửa sổ 5 giây. Giữ 16 slot và không nhân đồ. Lôi Kích có cả tay FPS và góc nhìn từ xa |
| 09 | Bật Q của Hộ Vệ, lướt né của Lưỡi Kiếm, gạt của Lôi Kích trước đòn kép | Hộ Vệ mất 2.200 nếu đỡ cả hai. Né khỏi tầm sau nhát một chỉ mất 2.200. Gạt đúng một nhát thì nhát còn lại vẫn gây 2.200 |
| 10 | Hộ Vệ chỉ thiếu 2.000 HP, dùng E hạ đồng thời 2 Zombie thường và Boss | Hồi đúng 1.200 HP, nhận 8 điểm và 3 hạ gục trước thưởng thắng, không hồi cho từng mục tiêu. Chỉ tính khi các mục tiêu đủ thấp máu |
| 11 | Có 900 sát thương dư, bắn mục tiêu còn 120 HP bằng viên 800. Gửi lại cùng sự kiện | +1 điểm sát thương, +1 điểm kết liễu, dư 20, đúng 1 hạ gục. Sau 5 giây mục tiêu hồi sinh nếu vòng chưa kết thúc |
| 12 | Súng, headshot, lựu đạn, dao, kỹ năng Hero lần lượt kết liễu trên 5 mạng độc lập | Ba trường hợp đầu chờ 5 giây. Hai trường hợp cuối bị loại. Boss không nhân đôi |
| 13 | Để vòng chạy đủ 180 giây, không nhặt hòm | Sáu đợt ở giây 25/50/75/100/125/150, 10 hòm mỗi đợt, 60 ID khác nhau. Mỗi cụm 2 hòm trên map đủ điểm. Tối đa 10 hòm cùng lúc. Giây 175 còn 0 |
| 14 | Kết thúc ở giây 80, tranh hòm số 9, đổi vai khi nhặt, kết nối lại | Chỉ có 3 đợt, tổng 3 × 10 hòm đã sinh trước giây 80, dọn sạch cuối vòng. Chỉ một người hợp lệ nhận dự trữ, không đổi băng đang cầm. Không có huyết thanh rơi |
| 15 | Hạ Hero cuối, kết liễu Boss cuối, có Zombie chờ hồi sinh, hết giờ và hai phe mất hết cùng tick | Từng trường hợp theo mục 5, một lần kết quả và thưởng. Không tạo thêm lượt lây khi hạ Hero |
| 16 | Bật lại cấu hình V4 và kiểm tra các mode khác | Không kích hoạt bộ điểm, timer, skill, chỉ số hay hòm V4.1.1 ngoài Đại Dịch. Có thể quay lại bản cũ mà không làm mất dữ liệu người chơi |
| 17 | Lần lượt cho Zombie thường và Boss hạ từng loại Hero, thử với người và bot, phát lại cùng sự kiện chết | Hero bị loại, giữ phe người, số Zombie không tăng. Bên hạ nhận đúng 1 hạ gục và +3 trước thưởng vòng, không thêm lượt lây hoặc tiến hóa |
| 18 | Sau khi Hero chết, đợi hơn 5 giây, thử nhấn F, thoát vào lại và để bot lấp slot | Vẫn chỉ quan sát đồng đội, không hồi sinh, không đổi phe, không mở lại chọn Hero. Đầu vòng mới trở lại làm người với một liều huyết thanh |
| 19 | Hạ Hero cuối cùng khi còn một người thường, rồi thử lại khi chỉ còn một Zombie đang chờ hồi sinh và không còn người thường | Trường hợp đầu tiếp tục nếu còn lực lượng Zombie. Trường hợp sau Zombie thắng ngay, không chờ hồi sinh. Nếu hai phe cùng hết lực lượng trong một tick thì hòa |
| 20 | Hero hạ Zombie và nhận sát thương chí mạng cùng tick | Chỉ tính các đòn đã phát hợp lệ. Không hồi HP cho Hero đã chết. Giữ điểm hạ gục hợp lệ, xử lý kết quả vòng đúng một lần |

**Thử nghiệm bắt buộc trước khi kết luận cân bằng**

1. Chạy 20 vòng kiểm tra chức năng. Với runner hỗ trợ, chạy ít nhất 1.000 vòng mỗi bản V4 và V4.1.1 trên bộ seed đối chứng. Lưu seed và replay của các trường hợp lỗi. Nếu thiếu runner, ghi rõ phạm vi chạy được. Thử thêm trận có người thật.
2. Tách tình huống người chỉ chạy vòng, cả nhóm thủ gác chuông, chia nhóm giữ nhiều lối và chơi hỗn hợp. So sánh thời gian tới cú phá huyết thanh đầu, lần lây đầu, tỷ lệ hết giờ chưa lây được ai, quãng đường Zombie bị đẩy và tỷ lệ hòm nhặt được. Ghi cả vòng chưa xảy ra lây để tránh bỏ qua các vòng Zombie bị áp đảo.
3. Đếm số người thành Hero, thời gian sống từng loại, số hạ gục, tỷ lệ thắng khi có 1/2/3 Hero. Phân biệt 3 Hero trùng loại với đội hình hỗn hợp. Đối chiếu điểm TAB với nhật ký và kiểm tra có đường nào trụ được mãi nhờ nhặt đạn tại chỗ.
4. Mục tiêu V4 là mỗi phe thắng 45–55% số vòng có phân thắng bại và hòa dưới 2%. Báo kèm khoảng tin cậy 95%, loại bot và số người thật. Mục tiêu thử thêm cho nhóm **chỉ chạy** là dưới 10% vòng kết thúc mà chưa có ai bị nhiễm ngoài bộ ba đầu vòng. Các mốc này phục vụ điều chỉnh thiết kế, không quyết định thắng thua trong trận.
5. Nếu người thắng do kéo giờ, kiểm tra tốc độ thực, đường vòng, lực đẩy, vị trí hòm và bot đón đầu trước khi tăng HP. Nếu Zombie thắng quá sớm, giảm hỗ trợ lúc I = 0 hoặc tăng thời gian cảnh báo bom. Nếu chỉ cuối trận mất cân bằng, chỉnh hồi HP khi hạ địch hay hồi chiêu Hero. Giữ 10 hòm mỗi đợt, 8 ngoại hình và 3 lựa chọn Hero. Mỗi lần chỉ thay một nhóm tham số, đo trên seed cũ rồi xác nhận bằng seed mới.

### 9. Cấu hình tham chiếu cho Claude Code

Ánh xạ vào cấu hình thật của dự án. Tên tiếng Việt ở đây dùng để đối chiếu, không thay ID của repo. Các mảng đòn đánh liệt kê sát thương từng nhát. Trong `earlyRound`, chọn dòng có `minInfected` cao nhất không vượt quá I trước khi mở Hero. Thời gian là giây trừ các trường có hậu tố `Ms`. Đây là nhóm số liệu chính để nhập và kiểm tra, các quy tắc còn lại xem mục 1–8.

```json
{
  "version": "4.1.1",
  "supplies": {
    "activeSeconds": [25, 50, 75, 100, 125, 150],
    "perWave": 10,
    "clusters": 5,
    "perCluster": 2,
    "ttlSeconds": 25,
    "serumPickups": 0
  },
  "zombies": {
    "baseHp": {
      "Chúa Dịch": 12000,
      "Đột Biến": 4500,
      "Thiết Giáp": 6500,
      "Ẩn Ảnh": 3500,
      "Dược Thi": 4000,
      "Hắc Vụ": 4000,
      "Vượn Dịch": 3800,
      "Cuồng Thi": 5000
    },
    "cooldownSeconds": {
      "Chúa Dịch": 18,
      "Đột Biến": 12,
      "Thiết Giáp": 16,
      "Ẩn Ảnh": 17,
      "Dược Thi": 24,
      "Hắc Vụ": 16,
      "Vượn Dịch": 14,
      "Cuồng Thi": 15
    },
    "regen": {
      "waitMs": 3000,
      "periodMs": 1000,
      "hpPerTick": 1000
    },
    "respawnSeconds": 5,
    "levelThresholds": [0, 2, 4, 6],
    "normalHpScale": [1, 1.3, 1.6, 2],
    "bossHpScale": [1, 1.1, 1.2, 1.3]
  },
  "earlyRound": [
    { "minInfected": 0, "bulletDamageTaken": 0.8, "bulletPushTaken": 0.45, "chaseFloor": 1.18 },
    { "minInfected": 1, "bulletDamageTaken": 0.9, "bulletPushTaken": 0.7, "chaseFloor": 1.15 },
    { "minInfected": 3, "bulletDamageTaken": 1, "bulletPushTaken": 1, "chaseFloor": 1.12 }
  ],
  "hitsVsHero": {
    "normalLight": [800],
    "normalHeavy": [1200],
    "bossLight": [1500],
    "bossHeavy": [2200, 2200]
  },
  "hero": {
    "choiceWindowSec": 5,
    "maxTransforms": 3,
    "onDeath": "Eliminated",
    "convertToZombieOnDeath": false,
    "respawnInSameRound": false,
    "retainHumanTeamOnDeath": true,
    "healNormal": 600,
    "healBoss": 1200,
    "healCooldownMs": 2000,
    "classes": {
      "Hộ Vệ": { "hp": 12000, "light": [2800], "heavy": [4800], "skillE": [5400], "cooldownE": 14, "cooldownQ": 20 },
      "Lưỡi Kiếm": { "hp": 10000, "light": [1150, 1150], "heavy": [1300, 1300, 1300, 1300], "skillE": [2000, 2000, 2000, 2000], "cooldownE": 14, "cooldownQ": 9 },
      "Lôi Kích": { "hp": 11000, "light": [1400, 1400], "heavy": [5400], "skillE": [5600], "cooldownE": 16, "cooldownQ": 10 }
    }
  },
  "points": {
    "damagePerPoint": 1000,
    "gunOrGrenade": 1,
    "humanMelee": 2,
    "heroVsNormal": 2,
    "heroVsBoss": 4,
    "infect": 1,
    "zombieVsHero": 3,
    "humanWinAlive": 2,
    "zombieWin": 1
  }
}
```

**Bàn giao sau khi code.** Báo thay đổi bằng tiếng Việt, gồm danh sách tệp, cách bật và quay lại V4, ảnh hoặc video kiểm tra các kỹ năng ở hai góc nhìn, kiểm tra ngoại hình cũ, log đợt hòm, bảng kết quả các ca 01–20, seed lỗi và phần chưa kiểm chứng. Không báo đã cân bằng chỉ dựa vào việc build thành công.
