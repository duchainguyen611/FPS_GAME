# AI bot — các giả định và quyết định

Ghi lại những chỗ `docs/AI_BOT_SPEC.md` chưa nói rõ, và cách đã chọn để xử lý.

1. **Luật trận lấy theo code, không theo spec.** Spec ghi thắng 7 vòng và đổi phe sau vòng 6. Code (`RULES` trong `game/match.ts`) đang là thắng 13 vòng và đổi phe sau vòng 12. Spec dặn dùng hằng số có sẵn và không đổi luật chơi, nên giữ nguyên code.
2. **Không viết lại kiến trúc AI từ đầu.** Bot cũ (máy trạng thái, kế hoạch đội, bandit, giải bài toán ném lựu) đã chạy ổn. Các phần mới của spec được thêm thành module thuần trong `src/ai/perception`, `tactics`, `team`, `world` và nối vào bot cũ. Cách này giữ cho game luôn chơi được.
3. **Thư mục `tactics/` thay cho `bot/`.** `src/ai/bot.ts` đã tồn tại. Nếu tạo thêm thư mục `src/ai/bot/` thì đường dẫn import `./bot` sẽ dễ gây nhầm.
4. **Lóa do lựu chớp của đồng đội.** Đồng đội nghe câu báo ném chớp sẽ quay mặt đi (đã có sẵn). Vì vậy khi kiểm tra an toàn, chỉ tính những người không kịp quay đi: người chơi thật và bot đang đấu súng.
5. **Âm thanh vẫn gắn với id của địch.** Bảng thông tin chung lưu tin theo id địch, kể cả khi tin đến từ âm thanh. Vị trí luôn là vị trí ước lượng có sai số. Đổi lại, đội có thể suy ra số người phát tiếng. Mức rò rỉ này được chấp nhận để đơn giản.
6. **Vị trí bom đã đặt.** Phe Phòng thủ biết khu và vị trí bom, vì game thông báo cho mọi người kể cả người chơi. Phe Tấn công chỉ biết có người đang gỡ bom qua tiếng gỡ hoặc khi thấy tận mắt.
7. **Súng của địch chưa thấy.** Khi tính lực lượng R, súng của địch chưa thấy được coi là cùng loại với súng của mình, vì hai đội thường mua đồ giống nhau. Nếu luôn coi địch cầm súng trường, bot sẽ rút lui liên tục ở vòng súng lục và vòng tiết kiệm. Mô phỏng đã cho thấy lỗi này.
8. **Độ gần khi tính R.** Spec không định nghĩa "độ gần". Đang dùng: bằng 1 trong khoảng 35% bán kính (với địch là khoảng 9 m), sau đó giảm dần tới 0,2 ở rìa bán kính.
9. **"Ngắm sẵn" tính từ lúc mới thoáng thấy.** Bot quay về phía một chuyển động ở rìa mắt trước khi phát hiện hẳn. Nếu xét góc ngắm lúc phát hiện, gần như lần nào bot cũng được thưởng ngắm sẵn (−40%), làm phản xạ trung bình tụt xuống khoảng 330 ms.
10. **Mỗi nơi chỉ có một tên khi báo.** Khu bom là "A · Chợ" và "B · Ngã tư", giữa bản đồ là "Công viên", các chỗ khác lấy theo callout gần nhất. Trước đây một nơi có hai tên ("A" và "A · Chợ"), nên câu báo bị lặp.
11. **Không báo lại khi không có tin mới.** Cùng một địch ở cùng một nơi chỉ được báo lại sau 12,5 giây.
12. **Mô phỏng chạy trong trình duyệt, chưa chạy thuần Node.** `game.ts` gắn chặt với Three.js renderer, DOM và WebAudio. `npm run sim` mở Vite ở chế độ dev, dùng `window.__game` (chỉ có khi dev) để gọi `tick()` trực tiếp mà không vẽ hình. Nhân vật của người chơi được giao cho một bot điều khiển. Muốn có `runSim.ts` thuần Node thì phải tách logic game khỏi phần vẽ trước.
13. **Rút lui được áp dụng cho cả hai phe.** Trước đây chỉ phe Phòng thủ biết rút. Các trường hợp bị cam kết, không được rút: phe Công sau khi đặt bom hoặc khi còn dưới 30 giây; phe Thủ khi bom còn dưới 15 giây hoặc khi mình là người cuối cùng.
14. **Người mang bom được bảo vệ.** Spec không nói cụ thể. Đã chọn: người mang bom không đổi mạng, không đuổi theo địch; đứng tập kết lùi sau đồng đội 6 m; đi chậm khi còn đồng đội phía sau (trừ khi đã ập khu và đang hơn người); dễ rút lui hơn (hệ số 1,6); đi một mình mà bị đọ súng xa hơn 20 m thì tránh mặt. Hằng số ở `CARRIER` trong `config.ts`.
15. **Đặt bom ngay khi đứng trong vùng đặt bom.** Trước đây người mang bom phải tới đúng điểm đặt định sẵn. Giờ đã vào vùng đặt bom và yên 0,6 giây (đang hơn người thì 0,35 giây) là đặt. Thay đổi này tăng tỉ lệ đặt bom nhiều nhất.
16. **Đã thử và bỏ: cấm phe Công đuổi theo địch trước khi đặt bom.** Không làm tăng tỉ lệ đặt bom trong mô phỏng, lại làm bot thụ động hơn.
