# AI bot — trạng thái hiện tại

Tài liệu này mô tả kiến trúc AI bot đang chạy trong game và đối chiếu với yêu cầu trong `docs/AI_BOT_SPEC.md`.
Cập nhật: 05/12/2026.

## 1. Kiến trúc

Cả hai đội dùng chung một bộ AI. Bot đồng đội của người chơi và bot đối phương chạy cùng code, cùng độ khó.

| Lớp | File | Tần số | Nhiệm vụ |
| --- | --- | --- | --- |
| Đội | `src/ai/teamBrain.ts` | 2 lần/giây; tin báo và câu báo được xử lý mỗi nhịp | Chọn lối chơi, phân vai, mua đồ, tập kết và ập khu, chia quân, xoay quân, chiếm lại khu, giữ súng |
| Bot | `src/ai/bot.ts` | 10 lần/giây, 20 lần/giây khi giao tranh | Nhìn, nghe, nhớ, chọn việc, tìm đường, ngắm, bắn, ném lựu, rút lui |
| Nhận thức | `src/ai/perception/*` | Theo nhịp của bot | Tầm nhìn, phát hiện tích luỹ dần, phản xạ log-normal, nghe có sai số, trí nhớ đội |
| Chiến thuật thuần | `src/ai/tactics/*` | Theo nhịp của bot | Lực lượng cục bộ R, P(thắng), an toàn lựu đạn, kiểm tra góc |
| Bản đồ chiến thuật | `src/ai/world/tacticalMap.ts` | Tính một lần lúc bắt đầu trận | Góc nguy hiểm, thời gian chạy từ hai khu xuất phát |
| Câu báo | `src/ai/team/callouts.ts` | Mỗi nhịp | Câu báo tiếng Anh có độ trễ và đếm số địch |
| Học | `src/ai/learning.ts` | Cuối vòng | Thompson sampling chọn lối chơi, điểm giữ, góc hay chết; lưu localStorage |
| Hằng số | `src/ai/config.ts` | — | Toàn bộ hằng số tinh chỉnh của AI |
| Ném lựu | `src/ai/utility.ts` | Khi cần | Giải bài toán ném, kiểm tra bằng mô phỏng vật lý thật (`simulateGrenade`) |

Game (`src/game/game.ts`) gọi `Bot.update` cho từng bot và `TeamBrain.update` cho từng đội ở mỗi nhịp 60 Hz.
Game phát âm thanh vào `Game.sounds` theo bán kính trong `config.SOUND`.
Bot chỉ đọc thế giới qua giao diện `BotWorld` (`src/ai/types.ts`).

## 2. Dữ liệu bot được biết (chống gian lận)

- **Thấy**: `perception/vision.ts`. Nón 100°, tia dò tới đầu, ngực và hông. Mọi hộp va chạm che tầm nhìn, kể cả thùng gỗ đạn xuyên được. Khói cũng che. Mức phát hiện tích luỹ từ 0 lên 1. Đủ 1 mới tính là thấy, rồi bot phải chờ thêm thời gian phản xạ mới được bắn.
- **Nghe**: `perception/hearing.ts`. Bán kính nghe theo bảng §3.2. Có tường chắn thì bán kính giảm 40%. Bot chỉ nhận được vị trí ước lượng, sai hướng tới ±15° và sai khoảng cách tới ±25%.
- **Bị bắn hoặc đồng đội ngã**: bot chỉ biết hướng của kẻ bắn, với cùng sai số như khi nghe. Trước đây bot biết chính xác vị trí kẻ bắn; lỗi này đã được sửa.
- **Đồng đội báo**: tin lên bảng chung (`TeamMemory`) sau 0,3–0,8 giây. Độ tin cậy giảm dần theo chu kỳ bán rã của từng nguồn tin.
- **Tín hiệu một khu đang bị đánh**, dùng cho xoay quân và chống ập khu: chỉ tính những âm thanh mà ít nhất một bot còn sống nghe được.
- **Phe Tấn công sau khi đặt bom** chỉ biết có người đang gỡ bom khi nghe tiếng gỡ (20 m) hoặc thấy tận mắt.
- **Thông tin hợp lệ**: số người còn sống của mỗi đội (bảng tỉ số), vị trí đồng đội (radar), vị trí bom đã đặt (game báo cho mọi người).

## 3. Đối chiếu với spec

✅ là đã làm, 🟡 là mới làm một phần, ❌ là chưa làm.

| Mục spec | Trạng thái | Ghi chú |
| --- | --- | --- |
| §3.1 Tầm nhìn, phát hiện dần, lóa | ✅ | Bị lóa thì bắn mù về vị trí thấy lần cuối (bot có tính liều lĩnh) |
| §3.2 Âm thanh | ✅ | Thêm các loại âm thanh nạp đạn, đặt bom, gỡ bom, rút chốt, tiếp đất, lựu đạn |
| §3.3 Trí nhớ, độ tin cậy, câu báo có độ trễ | ✅ | "Two pushing A site!", "Taking fire, Alley!", "Got one, last one is weak, Park!" |
| §3.3 Rải số địch chưa rõ vị trí theo xác suất | ❌ | |
| §4.1 NavMesh 1 m, A*, làm mượt đường | ✅ | Đã có từ trước (`world/nav.ts`). Chưa có chi phí động theo mức nguy hiểm |
| §4.2 Vùng, cửa ải, thời gian tới vùng | 🟡 | Có bảng thời gian chạy từ hai khu xuất phát tới mọi ô. Chưa có đồ thị vùng và cửa ải |
| §4.3 Góc nguy hiểm | ✅ | Sinh từ mép các hộp va chạm. Mỗi góc có độ cao đầu (đứng hoặc ngồi) và độ phổ biến |
| §4.4 Ma trận tầm nhìn (worker) | ❌ | |
| §5.1 Chiến thuật Tấn công | 🟡 | Có đánh thường, ập nhanh, đánh chậm có người lẻn, giả đánh khu kia, chia hai mũi. Hơn người thì đẩy nhanh vào khu. Chưa có kiểu rải quân lấy thông tin như `Default` trong spec |
| §5.2 Chiến thuật Phòng thủ | ✅ | Có chia đều, dồn A, dồn B, ra sớm bắt góc, giữ chắc, chiếm lại khu |
| §5.4 Nhịp vòng, gỡ bom chỉ khi kịp | ✅ | Gỡ khi thời gian còn lại > thời gian gỡ + thời gian chạy tới bom + 1 giây. Giữ súng khi P(thắng) < 0,15 và súng giá > 2.700 |
| §5.5 Kinh tế | 🟡 | Đã có từ trước. Chưa học tỉ lệ thắng theo từng loại vòng |
| §6.1 Tập hợp chờ N người | ✅ | Mặc định N = 3, ập nhanh N = 2 |
| §6.2 Đồng bộ thời điểm khi chia quân | ✅ | Mũi gần khu hơn chờ thêm khoảng chênh lệch thời gian chạy |
| §6.4 Xoay quân, chống bị lừa | ✅ | Tín hiệu yếu thì chỉ người ở giữa xoay. Mỗi lần bị lừa thì ngưỡng tín hiệu mạnh tăng lên |
| §6.5 Yểm trợ, bắn chéo | ❌ | Đã có đổi mạng (trade). Chưa chọn vị trí bắn chéo |
| §7 Chọn hành vi bằng chấm điểm (utility) | 🟡 | Vẫn dùng máy trạng thái có sẵn. Hành vi tương đương spec, nhưng chưa tách mỗi hành vi một file kèm `score()` |
| §7.1 Rút lui theo R | ✅ | Áp dụng cho cả hai phe, có điều kiện cam kết, vừa lùi vừa bắn, máu thấp thì cắt tầm nhìn |
| §7.2 Kiểm tra góc | ✅ | Ngắm góc có xác suất cao nhất chưa kiểm tra, đội chia nhau góc, người đi cuối ngoái lại sau lưng, đi chậm khi tới gần góc nguy hiểm |
| §8 Lựu đạn | ✅ | Kho điểm ném `LineupDB` sinh sẵn bằng `npm run gen:lineups` (164 điểm, vật lý thật). Bot đi tới chỗ đứng rồi ném; chớp canh giờ nổ đúng lúc ập khu. Không có điểm sẵn thì tự giải đường ném. Có kiểm tra an toàn cho đồng đội, báo trước khi ném |
| §9 Phản xạ log-normal, ngắm, ghìm giật | ✅ | Phản xạ trung bình 650 / 420 / 250 ms theo độ khó. Ngắm sẵn −40%, rìa tầm nhìn +30% |
| §10.1 Bandit | ✅ | Không dùng một lối quá 3 vòng liên tiếp, thua 2 vòng liên tiếp thì phạt, điểm thưởng theo công thức của spec |
| §10.2 Bản đồ nhiệt | 🟡 | Có góc hay bị bắn chết (lưu lâu dài cho phe Công, trong trận cho cả hai phe) và điểm giữ hay hạ được địch |
| §10.3 Mô hình người chơi | 🟡 | Đã có từ trước: đếm khu địch hay đánh để dồn người |
| §10.5 Mô phỏng tự đấu, tinh chỉnh bằng tiến hoá | 🟡 | Có `npm run sim`, chạy logic game thật trong trình duyệt không vẽ hình. Chưa có bản chạy thuần Node và chưa có tinh chỉnh CEM/ES |
| §11 Lớp gỡ lỗi F3 / F4 / F5 | ❌ | Phím F3 hiện đang dùng cho bộ đếm FPS |
| `SeededRandom`, tính tất định | ❌ | Code còn dùng `Math.random`. Các hàm thuần mới nhận nguồn ngẫu nhiên làm tham số, nên test vẫn tất định |

## 4. Đo bằng mô phỏng

Chạy `npm run sim:par -- 10 50` (10 tiến trình song song, tổng 500 vòng; một tiến trình: `npm run sim -- 160 --quiet`): hai đội toàn bot đấu 5 chọi 5, độ khó Thường, trên logic game thật.

| Chỉ số | Kết quả | Mục tiêu trong spec |
| --- | --- | --- |
| Phản xạ trung bình | 380–395 ms | 350–500 ms ✅ |
| Tỉ lệ trúng đầu (tính theo phát trúng) | 24–32% | 15–35% ✅ |
| Thời gian AI mỗi nhịp, trung bình | ≈ 0,06–0,09 ms | ≤ 2 ms ✅ |
| Thời gian AI mỗi nhịp, p99 | ≈ 0,7 ms | ≤ 5 ms ✅ |
| Tỉ lệ vòng đặt được bom | 35,8% ± 4,2 (500 vòng). Trước khi tinh chỉnh: 16–32% | ≥ 45% ❌ chưa đạt |
| Tỉ lệ thắng của phe Tấn công | 52% ± 4,4 (500 vòng) | (cân bằng) |

Có vài nhịp đơn lẻ mất 50–450 ms. Các nhịp này nằm trong `updateFire` → `Game.tryFire`, tức phần game xử lý phát bắn, hạ gục, hiệu ứng và âm thanh. Phần quyết định của AI không gây ra. Cần xem riêng phía game.

## 5. Bước tiếp theo đề xuất

1. Tăng tiếp tỉ lệ đặt bom. Mô phỏng 500 vòng cho thấy phe Công chết trung bình 1,56 người mỗi vòng trước khi ập khu, phần lớn ở Công viên: bị người Thủ đứng giữ ngay trong Công viên bắn (228 lần), hoặc bị bắn từ khu B (104 lần). Đội đã biết học tránh tuyến hay mất người, nhưng mỗi lượt mô phỏng mở trình duyệt mới nên chưa có trí nhớ lâu dài; trong game thật trí nhớ này tích luỹ qua các trận. Đã thử và bỏ: né đọ súng tầm xa trước khi ập khu, và khói che giữa bản đồ (xem `AI_DECISIONS.md`).
2. Tách hành vi thành từng file có `score()` và `run()` theo §7, kèm lớp gỡ lỗi F3 / F4 / F5.
3. Chuyển sang `SeededRandom`, tách `game.ts` ra khỏi phần vẽ để có `runSim.ts` thuần Node, rồi tinh chỉnh `config.ts` bằng CEM.
4. Viết `LineupDB` và `genLineups` để có điểm ném sinh sẵn, sau đó học điểm ném.
5. Làm ma trận tầm nhìn trong Web Worker, dùng cho bắn chéo và chi phí nguy hiểm khi tìm đường.
