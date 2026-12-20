# Đường mốc hiệu năng cho bốn map và bốn mức đồ họa

Task G0-08 · Mã nguồn `87a1775` · Nhánh `agent/performance-agent/fps-4-map`

Đo trên AMD Ryzen 5 5600X, NVIDIA GeForce RTX 3060, RAM khoảng 16 GiB, Chromium headless qua Playwright với ANGLE D3D11. Viewport 1280×720. Kích thước vùng vẽ thực tế là 960×540 ở Thấp, 1280×720 ở Trung bình và Cao, 1920×1080 ở Cực cao.

## Chi phí dựng hình

Mỗi ô ghi trung bình các trung vị theo điểm đứng, kèm điểm đứng chậm nhất trong ngoặc. Đơn vị là ms/khung.

| Map | Thấp | Trung bình | Cao | Cực cao |
| --- | ---: | ---: | ---: | ---: |
| Huế | 3,92 (5,45) | 4,71 (5,50) | 8,39 (11,97) | 11,14 (11,85) |
| Hà Nội | 3,11 (4,53) | 4,07 (4,66) | 7,97 (9,91) | 9,66 (11,94) |
| Sài Gòn | 2,70 (3,06) | 3,90 (4,08) | 8,48 (9,51) | 9,19 (9,97) |
| Đà Nẵng | 3,60 (4,52) | 4,15 (4,61) | 7,27 (7,95) | 10,06 (10,47) |

Phép đo dùng cùng kỹ thuật với `scripts/gfx-cost.mjs`: gọi `g.render(1, 1/60)` rồi đồng bộ bằng `gl.readPixels` một pixel. Mỗi map mở trong một phiên trang mới, sau đó đổi preset theo thứ tự Thấp → Trung bình → Cao → Cực cao. Mỗi preset đo tại điểm xuất phát hai phe và các khu bom. Mỗi điểm có 20 khung làm nóng, sau đó lấy trung vị của ba lô, mỗi lô gồm 20 khung. [Dữ liệu từng lô](fps-4-map-720p-baseline.json)

Các trị số bao gồm chi phí gọi dựng hình và đồng bộ đọc GPU. Cảnh trong trận có thể thay đổi giữa các preset vì trình duyệt chạy trận giữa những đợt lấy mẫu. p95/p99 mỗi khung, FPS khi giao tranh, CPU mô phỏng, draw call, tam giác và bộ nhớ dài hạn **CHƯA ĐO**. Để đối chiếu từng ô bằng công cụ sẵn có, chạy `node scripts/gfx-cost.mjs --map=<map> --q=<mức> --rounds=3 --only=base --size=1280x720`. Công cụ có cách gom mẫu khác và ghi vào `production/qa/evidence/gfx-cost/`.

## So sánh A/B ở Huế, mức Cực cao

| Phương án | Trung bình theo điểm đứng | Chênh lệch |
| --- | ---: | ---: |
| Mặc định | 10,80 ms | — |
| Hệ số phân giải 1,25 thay cho 1,50 | 9,97 ms | −7,6% |
| Bóng bốn tầng, giảm kích thước mỗi tầng từ 2048 xuống 1536 | 12,13 ms | +12,3% |

Hệ số 1,25 giảm thời gian dựng hình ở cả bốn điểm đo. Cần xem lại độ rõ của mục tiêu ở xa và đo trong trận trước khi chọn mức này. Phương án giảm kích thước bản đồ bóng cho kết quả chậm hơn trong phép đo này.

Đo xen kẽ ba lượt bằng logic `scripts/gfx-cost.mjs --map=hue --q=ultra --rounds=3 --only=base,csm4_1536,pr125 --size=1280x720`, chạy qua stdin với 20 khung làm nóng và ba lô 20 khung mỗi lượt. Công cụ lấy lô nhanh nhất của mỗi lượt rồi lấy trung vị của ba lượt. Ký tự phân cách kích thước canvas trong JSON đã bị PowerShell chuyển thành dấu hỏi. [Dữ liệu A/B](fps-4-map-hue-ultra-ab.json)

## Thứ tự tối ưu đề xuất

| Mức | Việc kiểm chứng trước khi sửa |
| --- | --- |
| Thấp | Đo draw call và tam giác ở khu B Huế. Xác định phần hình học ngoài tầm nhìn còn được gửi đi trước khi thử phân vùng render. |
| Trung bình | Đo riêng chi phí bóng một tầng ở điểm xuất phát Công của Huế. Thử giữ bóng tĩnh lâu hơn trong phép đo A/B rồi đối chiếu bóng động và hiện tượng giật khi xoay camera. |
| Cao | Tách chi phí GTAO, bóng nhiều tầng và phản chiếu tại xuất phát Công của Huế, khu A Hà Nội và xuất phát Thủ của Sài Gòn. Ba cảnh có mức tăng đáng chú ý so với Trung bình ở cùng kích thước vùng vẽ. |
| Cực cao | Ưu tiên kiểm tra mức nhân độ phân giải và kích thước bản đồ bóng. Đối chiếu hình ảnh ở tầm xa trước khi áp dụng. |

Đà Nẵng đã dùng GLB v2 theo mặc định. Số đo ở bốn preset cho thấy cần tách chi phí dựng hình khỏi chi phí tải và giải mã GLB khi chọn việc tối ưu cho map này. Hà Nội và Sài Gòn vẫn dùng GLB gốc theo mặc định. Cần đối chiếu hiệu năng và va chạm trước khi đổi mặc định sang bản chia ô.

Tiêu chí cho vòng triển khai là đo lại 16 tổ hợp trong cùng môi trường, rồi ghi FPS trung bình và p95/p99 từ `requestAnimationFrame` trong trận có giao tranh trên GPU thật. Chọn thêm độ phân giải 1080p và ít nhất một GPU tích hợp để kiểm tra mức Thấp và Trung bình. Xác nhận chất lượng hình tại các điểm chậm tương ứng với từng map.

Các số phía trên được thu trong Giai đoạn 0. Chủ dự án sau đó đã cho phép triển khai tối ưu trong phiên này.

## Phòng tập và Sinh tử

Đo chẩn đoán ở Huế, mức Cao, cùng máy và viewport với ma trận trên. Probe gọi trực tiếp các hàm game trong Edge headless; mỗi lần đặt bia ghi thời gian hàm, thời gian dựng chân dung HUD và sáu khoảng cách `requestAnimationFrame` tiếp theo. [Dữ liệu thô](fps-practice-deathmatch-hue-high.json)

- Phòng tập: 60 mẫu trước khi thêm bia có trung vị khoảng 4,2 ms. Cả sáu lần thêm bia thành công. Lần đầu hàm mất 420,1 ms, trong đó `buildPortraits` chiếm 419,6 ms. Năm lần sau `buildPortraits` mất 1,4–33,0 ms. Tạo đối tượng model trong `addCharacterModel` mất tối đa khoảng 0,1 ms ở độ phân giải của đồng hồ. Một khoảng khung hình tiếp theo kéo dài khoảng 1.646 ms trong lần đầu. Chi phí của khung tiếp theo cần đo riêng trước khi quy nguyên nhân.
- `src/ui/hud.ts` dựng lại hàng chân dung khi thêm bia. Khi bộ đồ chưa có cache, `src/game/portraits.ts` dựng nhân vật lên một canvas WebGL rồi gọi `toDataURL('image/png')` đồng bộ trên luồng chính. Ưu tiên chuyển việc tạo ảnh ra khỏi thao tác thêm bia bằng cách chuẩn bị trước trong lúc tải, hiển thị avatar dự phòng khi ảnh chưa sẵn sàng, và chỉ cập nhật ô HUD thay đổi. Kiểm tra riêng công việc vẽ nhân vật mới ở khung đầu.
- Sinh tử: trận thử có 15 nhân vật. Năm lần gọi hồi sinh cùng một bot mất khoảng 0,1–0,2 ms mỗi lần trên cache điểm hồi sinh đã có. Khoảng khung đầu sau các lần gọi nằm trong 4,1–4,2 ms. Cần đo theo đợt nhiều bot hồi sinh cùng lúc, lúc mới vào trận khi cache điểm sinh chưa có và giao tranh đủ người.

Vòng nghiệm thu mở rộng cần đo cả hai chế độ trên bốn map và bốn preset. Phòng tập ghi khựng khi thêm bia địch, bia đồng đội, xóa rồi thêm lại, và khi đủ đội hình 5v5. Người chơi chiếm một suất, nên giới hạn là 4 bia đồng đội và 5 bia địch. Kiểm tra lần thêm vượt giới hạn, xóa một bia rồi thêm lại, và đổi vai Tấn công/Phòng thủ khi đủ đội hình. Mã nguồn hiện đếm tối đa 5 bia mỗi đội ngoài người chơi, nên điều kiện nghiệm thu này cần được áp dụng khi sửa. Sinh tử ghi thời gian vào trận, p95/p99 khi giao tranh và khi nhiều bot hồi sinh. Phép đo Huế ở trên là chẩn đoán ban đầu cho hai chế độ.

## Xác nhận trên launcher Electron

Đo qua luồng CHƠI của launcher với `--local-build`, dùng hồ sơ thử riêng. Electron 45.6.1 mở game build `b5dc4882899a` (commit `2dfd030`) từ `dist`. Huế, mức Cao, viewport 1920×1017, RTX 3060 qua Direct3D 11. Đây là build đã có sẵn trong repo. Chưa xác minh mã build đang cài trên máy người chơi.

Trung vị khoảng cách khung trước thao tác là 4,8 ms. Khi thêm bia thứ tư, hàm xử lý mất 81,7 ms và khoảng khung đầu là 91,6 ms. Khi thêm bia thứ năm, hàm mất 23,1 ms. Lần bấm tiếp theo chạm giới hạn năm bia của build này. [Dữ liệu launcher](fps-launcher-practice-hue-high.json)

## Phạm vi nghiệm thu trên web và launcher

Đo trước–sau trên web và Electron launcher với cả bốn preset và bốn map, bao phủ toàn bộ chế độ hiện có trong menu.

| Chế độ | Kịch bản đo |
| --- | --- |
| Vào trận (đặt/gỡ bom với bot) | Giao tranh 5v5, nhiều hiệu ứng cùng lúc và chuyển vòng. |
| Chơi online với bạn bè | Đo riêng máy chủ phòng và máy khách trong cùng trận 5v5. Ghi frame time và thời gian xử lý nhịp mô phỏng ở máy chủ phòng. |
| Tử chiến tự do (Sinh tử) | Vào trận, giao tranh đông và nhiều bot hồi sinh gần nhau. |
| Phòng tập | Thêm và xóa bia, đổi vai, và giữ đội hình đủ 5v5. |

Ghi mã build, GPU, kích thước cửa sổ, FPS trung bình và frame time p95/p99. Đo trên cùng phiên bản trình duyệt hoặc Electron trước và sau từng thay đổi. Chạy ít nhất một cấu hình GPU tích hợp để kiểm tra mức Thấp và Trung bình.

## Sau khi sửa

- Bốn chế độ dùng chung cache chân dung đã chuẩn bị ở màn hình tải. Tra cache theo file trước khi sao chép mô hình.
- Cao và Cực cao chỉ duyệt phần cây cảnh đang hiển thị để gắn vật liệu nhận bóng trong mỗi khung. Đường chuẩn bị ban đầu vẫn duyệt toàn bộ.
- Ở Cực cao, hệ số vẽ cơ sở trên màn hình DPR 1 giảm từ 1,50 xuống 1,25, tức khoảng 31% pixel nội bộ ít hơn. Màn hình DPI cao vẫn dùng hệ số theo DPR, giới hạn ở 2.
- Phòng tập vẽ trước các mẫu bia trong lúc mở phòng và vẽ lại cảnh sau khi bỏ mẫu. Đội tối đa 5 người, gồm 4 bia đồng đội bên người chơi và 5 bia đội đối diện.

Trên web Huế mức Cao, thời gian hàm thêm bia đầu tiên giảm từ 420,1 xuống 1,2 ms. Khoảng khung lớn nhất trong sáu khung được lấy mẫu sau lần thêm đầu giảm từ khoảng 1.646 xuống 16,7 ms. Lần thêm thứ hai vẫn có mẫu 100 ms. Việc vẽ trước mất khoảng 3,0 giây trong lượt đo lạnh. Các lượt kiểm tra đủ 5v5, từ chối bia thứ 5 cùng phe và bia thứ 6 đội đối diện, đổi vai, xóa và thêm lại đều đạt. [Dữ liệu web sau sửa](fps-practice-web-warmed.json)

Trên Electron 45.6.1, Huế mức Cao, RTX 3060, viewport 1920×1080, ba lần thêm qua nút HUD mất 0,5–0,8 ms trong hàm xử lý. Khoảng khung lớn nhất trong mỗi đợt lần lượt là 10,8, 7,6 và 13,8 ms. Mở phòng tập mất khoảng 3,3 giây. Phép thử dùng hồ sơ riêng và bản build thử trong workspace. Dữ liệu launcher trước sửa dùng mã build cũ và viewport 1920×1017, nên hai phép đo kiểm chứng triệu chứng và kết quả theo từng build. [Dữ liệu launcher sau sửa](fps-launcher-practice-after.json)

Edge headless đã lấy 60 khoảng khung mỗi ô cho 48 tổ hợp offline (4 map × 4 preset × 3 chế độ), sau 35 khung làm nóng và đổi preset trong trận. p95 các ô từ 4,2–4,3 ms ở Thấp, 4,2–12,5 ms ở Trung bình, 4,2–16,7 ms ở Cao và 4,3–25,0 ms ở Cực cao. Mẫu lớn nhất là 962,5 ms ở Tử chiến Huế sau khi đổi sang Cực cao. Đây là phép đo ngắn trên một RTX 3060, cần xác minh riêng Tử chiến khi chọn sẵn preset và chơi dài hơn. [Dữ liệu 48 tổ hợp web](fps-web-modes-after.json)

Electron 45.6.1 cũng hoàn tất 48 tổ hợp offline, mỗi ô có 60 khoảng khung và trạng thái trận đang chạy. Đo cùng phương pháp với web, ở viewport 1920×1080. Khoảng p95 theo preset lần lượt là 1,0–6,6 ms, 1,6–11,8 ms, 4,4–27,5 ms và 5,4–29,8 ms. Mẫu ngắn đo khoảng giữa callback Chromium, có thể lệch với tốc độ trình bày trên màn hình. [Dữ liệu 48 tổ hợp launcher](fps-launcher-modes-after.json)

Trong đợt đầu, thử tạo phòng qua PeerJS công cộng trên web trả lỗi hết thời gian kết nối máy chủ tìm phòng. Lần dùng bộ chuyển tiếp báo hiệu cục bộ lúc đó tạo được phòng nhưng máy khách hết thời gian chờ kết nối trực tiếp. [Kết quả kết nối công cộng](fps-web-online-after.json) · [Kết quả báo hiệu cục bộ ban đầu](fps-web-online-loopback-after.json)

`npm.cmd run build` thành công và tạo bản cục bộ `d05c0411ae43`. `npm.cmd test` đạt 517/517 bài kiểm thử. Chưa đo trên GPU tích hợp hoặc nhiều cấp phần cứng.

## Đợt đo và tối ưu tiếp theo

Chọn Cực cao từ trước khi vào Tử chiến, mở từng map trong phiên Edge mới, bỏ qua đếm ngược vào trận và ghi chín giây khung hình ở viewport 1280×720 trên RTX 3060. Cả bốn map có giao tranh. Đây là mẫu ngắn với vị trí sinh và lựa chọn của bot thay đổi giữa hai lượt.

| Map | p95 trước → sau (ms) | p99 trước → sau (ms) | Khung đầu trước → sau (ms) |
| --- | ---: | ---: | ---: |
| Huế | 20,8 → 20,8 | 75,0 → 112,4 | 3.562 → 4.112 |
| Hà Nội | 12,5 → 12,5 | 33,2 → 29,2 | 1.562 → 1.500 |
| Sài Gòn | 12,5 → 4,3 | 20,9 → 12,5 | 1.442 → 1.121 |
| Đà Nẵng | 16,7 → 12,5 | 49,9 → 41,7 | 1.408 → 1.209 |

Thời gian khung đầu tính từ callback đầu tiên sau khi tạo trận. Ở Huế, trong một mẫu lạnh, gọi hậu kỳ chiếm khoảng 375–391 ms trên CPU và tồn tại khoảng chờ dài hơn giữa các callback. Các phép đo gọi trực tiếp hàm bắt đầu trận để nắm cả khung lạnh. Nút Bắt đầu Tử chiến giờ giữ màn hình chờ qua khung dựng hình đầu tiên. [Dữ liệu trước](fps-dm-ultra-before.json) · [Dữ liệu sau](fps-dm-ultra-after.json)

- Bóng cập nhật khoảng 30 Hz trong trận. Ở FPS thấp, vẫn giữ khoảng cách ít nhất hai khung cho lần cập nhật theo lịch. Yêu cầu làm mới khi đổi cấu hình vẫn được xử lý ngay.
- Bộ dò màn hình đen giữ nguyên hai hàng pixel kiểm tra. WebGL 2 ghi mẫu vào bộ đệm GPU rồi kiểm tra hàng rào đồng bộ ở khung tiếp theo. Phép thử canvas đỏ và đen trên web cho kết quả đúng, giữ nguyên binding của bộ đệm bên ngoài và không phát sinh lỗi GL.
- F3, âm lượng, độ nhạy và các nút cài đặt khác giữ nguyên mức giảm độ phân giải tự động đang có. Đổi preset vẫn đặt lại độ phân giải theo preset mới.

Đo A/B ở cảnh Tử chiến Huế cố định, Cực cao, ba lượt xen kẽ mỗi phương án. Trung vị tốc độ gọi dựng hình là 147,3 FPS theo lịch cũ và 173,5 FPS theo lịch mới. Nhịp cập nhật bóng tương ứng là 73,3 và 30,0 lần/giây. Đây là microbenchmark với mô phỏng đứng yên trên Edge headless, phù hợp để so lịch bóng trong cùng cảnh. [Dữ liệu A/B web](fps-gpu-probe-web.json)

Lặp phép đo trên launcher Electron ở 1920×1080, trung vị tăng từ 98,4 lên 99,7 FPS. Nhịp cập nhật bóng giảm từ 49,2 xuống 29,9 lần/giây. Nút Bắt đầu Tử chiến mở trận Huế Cực cao sau khoảng 4,2 giây từ lúc bấm đến lúc đóng màn hình chờ. Phép dò ảnh đỏ và đen, giữ binding GPU và giữ độ phân giải động khi bấm F3 đều đạt trên launcher. [Dữ liệu A/B launcher](fps-gpu-probe-launcher.json)

Phép thử WebRTC cục bộ sau khi điều chỉnh cấu hình ICE của phiên thử vào được trận Huế với 10 nhân vật ở cả máy chủ phòng và máy khách. Phần báo hiệu dùng bộ chuyển tiếp trong công cụ thử. Môi trường này đo được luồng chơi liên nền tảng trên cùng máy, còn đường kết nối qua máy chủ tìm phòng công cộng vẫn chưa được xác minh. [Dữ liệu online web](fps-web-online-loopback-retry.json)

Trong phép đo chéo phát hiện máy khách có thể vẽ trước gói trạng thái đầu tiên. Đã khởi tạo đúng phe, vũ khí mặc định và nhóm trang phục 5v5 trước khung đầu, sau đó vẫn để gói từ máy chủ phòng cập nhật trạng thái trận. Phép thử chuyển từ Tử chiến sang máy khách online với danh sách 10 người và giữ gói trạng thái đầu ngoài phép thử đã vẽ 60 callback mà không có lỗi JavaScript. Phép thử cũng xác nhận rời menu không làm tích lũy lịch cập nhật bóng. [Dữ liệu trước gói đầu](fps-online-client-before-snapshot.json)

Bản cục bộ cuối của đợt này là `f3f02c103af3` từ `npm.cmd run build`. `npm.cmd test` đạt 517/517 bài.

Hoàn tất 16 tổ hợp online cục bộ với launcher làm máy chủ phòng và Edge làm máy khách. Mỗi cửa sổ có 10 nhân vật và lấy 60 khoảng khung trong pha live sau 35 khung làm nóng. Cả hai dùng chung RTX 3060. p95 dao động 3,9–30,1 ms ở launcher và 4,2–16,7 ms ở web. Ở launcher, các ô chậm nhất là Cực cao ở Huế (30,1 ms), Cao ở Hà Nội (28,1 ms) và Cao ở Huế (26,1 ms). Đà Nẵng chạy lại sau bản sửa khung đầu máy khách. Đây là đo liên nền tảng trên một máy với WebRTC cục bộ. Chưa đo qua Internet, đổi vai web làm máy chủ phòng, hay GPU tích hợp. [Dữ liệu 16 tổ hợp online](fps-online-cross-matrix.json)

## Chốt đường chuẩn bị shader và kiểm tra kết nối công cộng

Chuẩn bị shader ở đúng đích vẽ Three.js đang dùng. Khi bật hậu kỳ, biên dịch vật liệu cảnh, tay súng và map dựng trước với bộ đệm composer; đường vẽ thẳng dùng canvas. Bỏ yêu cầu đổi kích thước khi kích thước và hệ số pixel đã đúng để hạn chế cấp phát lại bộ đệm hậu kỳ. Hai thay đổi giữ nguyên lựa chọn hiệu ứng và mức phân giải của từng preset.

Chẩn đoán khung đầu Tử chiến Huế Cực cao trên RTX 3060, viewport 1280×720, cho thấy hai mẫu mặc định dao động 1.440–3.155 ms. Phép thử tắt từng hiệu ứng được dùng để khảo sát, chưa đủ để kết luận hiệu ứng nào gây toàn bộ cú khựng. [Dữ liệu chẩn đoán](fps-dm-hue-cold-diagnostic.json)

So A/B với cùng đội hình và góc xuất phát bằng seed cố định, ba lượt xen kẽ mỗi đích biên dịch. Số chương trình shader mới trong khung đầu giảm từ trung vị 19 xuống 13. Thời gian tới khi hàng rào GPU báo xong giảm từ trung vị 1.077 xuống 862 ms. Lượt đầu của lịch cũ là 3.493 ms; bộ nhớ đệm của driver và thứ tự chạy vẫn có thể ảnh hưởng thời gian. [Dữ liệu chuẩn bị shader](fps-cold-precompile-ab.json)

Sau khi chạy phép đo với quyền kết nối mạng, hai phiên web trên cùng máy tạo phòng qua PeerJS công cộng, vào trận Huế mức Trung bình và nhận đủ 10 nhân vật. p95 khoảng cách callback là 8,4 ms ở cả hai phiên. Phép đo này xác nhận báo hiệu công cộng với hai đầu cùng máy. [Phiên dùng PeerJS công cộng](fps-web-online-public-authorized.json)

Máy thử nhận RTX 3060. Đã chạy thử đường render bằng SwiftShader ở mức Thấp, viewport 640×360. Cả bốn map vào Tử chiến với 15 nhân vật, game nhận đúng GPU yếu và không ghi lỗi JavaScript. SwiftShader vẽ bằng CPU; các khoảng khung thô chỉ phục vụ kiểm tra chức năng, không dùng thay số đo GPU tích hợp. [Dữ liệu SwiftShader](fps-software-low-smoke.json)

Launcher Electron 45.6.1 mở đúng bản production cục bộ `40f52a0538eb` từ `dist`. Từ lúc chọn Bắt đầu đến lúc đóng màn hình chờ Tử chiến Huế Cực cao mất 3.423 ms ở 1920×1080, với đủ 15 nhân vật và không có lỗi JavaScript. Lượt thử launcher trước đó là 4.193 ms ở cùng kích thước cửa sổ. Đây là hai lượt UI riêng, không dùng để cam kết mức giảm trên cấu hình khác. [Dữ liệu launcher bản cuối](fps-launcher-production-cold.json)

Phép thử buộc WebRTC dùng TURN tạo được phòng qua máy chủ báo hiệu nhưng hết thời gian chờ khi máy khách vào. Kiểm tra từ máy này cho kết quả `ENOTFOUND` với cả `eu-0.turn.peerjs.com` và `us-0.turn.peerjs.com`. Cần TURN khả dụng hoặc hai máy trên các mạng kiểm tra để hoàn tất nghiệm thu đường truyền Internet. [Dữ liệu TURN](fps-web-online-turn.json)

`npm.cmd run build` tạo bản local `40f52a0538eb`. Lượt test chạy đồng thời với các probe báo 515/517. Lượt chạy lại sau khi đóng phiên đo đạt 517/517 trên 74 file. `git diff --check -- src` thành công.

## Rà soát cuối

Phản chiếu nước ở Cao và Cực cao cập nhật khoảng 30 lần/giây trên màn hình nhanh. Đổi map hoặc đổi kích thước vùng vẽ làm ảnh cũ hết hiệu lực ngay. Kiểm thử hồi quy xác nhận khung nhanh dùng lại ảnh, và hai sự kiện trên đều kích hoạt vẽ lại.

Ở mức Thấp, GPU được nhận diện là yếu có thể giảm từ 75% xuống 67,5% kích thước vùng vẽ nếu dưới khoảng 50 FPS liên tục. Mức này giảm 19% số pixel nội bộ so với mức Thấp cơ sở. Game trả độ phân giải về mức cơ sở khi tải ổn định. Các bước giảm hiệu ứng của preset cao hơn không áp dụng cho mức Thấp.

`npm.cmd run build` tạo bản cục bộ `5bebc7ac00ec`. `npm.cmd test` đạt 518/518 bài trên 74 file. `git diff --check -- src tests/lakeWater.test.ts` thành công.

Launcher production `5bebc7ac00ec` vào Tử chiến Huế Cực cao với 15 nhân vật và không có lỗi JavaScript. Lượt mở trận này mất 4.525 ms; thời gian khởi động vẫn dao động giữa các lượt. So lịch phản chiếu trong cùng góc nhìn trên mặt nước, ba lô xen kẽ mỗi phương án, số lượt vẽ trung vị giảm từ 84,6 xuống 29,1 lần/giây ở 1920×1080. [Dữ liệu phản chiếu trên launcher](fps-launcher-water-final.json)

SwiftShader chạy Tử chiến mức Thấp với 15 nhân vật trên cả bốn map. Tái tạo nhịp khung 30 Hz cho bộ điều khiển độ phân giải cho kết quả 67,5%, không tăng bậc giảm hiệu ứng. Khi áp nhịp ổn định, game giữ mức đã giảm trong thời gian chờ và phục hồi đúng 75% sau đó. [Dữ liệu mức Thấp bản cuối](fps-software-low-final.json)
