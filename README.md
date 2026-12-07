# Điểm Nóng — FPS 5v5 trên web

Game FPS chiến thuật 5v5 chạy trên trình duyệt (Three.js + TypeScript). Thiết kế đầy đủ: [Thiet-ke-game-FPS-5v5.md](Thiet-ke-game-FPS-5v5.md).

**Bản hiện tại: giai đoạn 5 (hoàn thiện)** — khu phố Việt Nam chi tiết, hiệu ứng theo vật liệu, giọng báo và tiếng phố, bảng cài đặt, thống kê cuối trận, sẵn sàng xuất bản lên web. Từ giai đoạn 4: AI chiến thuật: bot chia vai trò, tập kết rồi ập vào khu cùng lúc, ném khói / chớp / lửa đúng chỗ, đổi mạng, giả vờ gỡ bom, báo tin qua bộ đàm. Nền là luật đặt bom, kinh tế, 8 súng + 4 lựu đạn trên bản đồ Phố Chợ.

## Chạy

```bash
npm install
npm run dev      # mở http://localhost:5173 (trang tải về) · /play/ (game)
npm test         # kiểm thử luật trận, bom, kinh tế, sát thương, bản đồ, đường ném lựu
npm run build    # đóng gói vào dist/ (≈190 KB sau nén)
npm run preview  # chạy thử bản đóng gói
```

## Trang tải về + launcher

Khi đẩy code lên nhánh `main`, GitHub Pages (`https://duchainguyen611.github.io/FPS_GAME/`) có:

- `/`: trang giới thiệu, nút **Cài launcher bằng Chrome** mở `/app/` để cài launcher (không còn nút tải file .exe), và nút chơi ngay trên trình duyệt.
- `/play/`: game chạy thẳng trên trình duyệt (luôn bản mới nhất).
- `/app/`: launcher cài được bằng Chrome / Edge (PWA): nút CÀI ĐẶT / CẬP NHẬT / CHƠI, game tải về bộ nhớ của ứng dụng (chỉ file đã đổi, có kiểm tra mã băm) và chạy từ đó qua service worker [public/app/sw.js](public/app/sw.js), nên chỉ lên bản mới khi người chơi bấm CẬP NHẬT và chơi được khi mất mạng. Không có file .exe nên Windows không chặn.
- `/manifest.json`: danh sách file + mã băm của bản game. Launcher đọc file này mỗi lần mở; có bản game mới thì hiện nút **CẬP NHẬT**, người chơi bấm mới tải (chỉ những file đã đổi). Game chạy từ bản trên máy, mất mạng vẫn chơi được.

Cập nhật game: chỉ cần đẩy lên `main`. Launcher cài bằng bộ cài cũng tự cập nhật: mỗi lần workflow đóng gói launcher chạy ra một bản `1.1.<số lần chạy>` kèm `latest.yml`, launcher đã cài (bằng bộ cài) kiểm tra ngay lúc mở, có bản mới thì tự tải, cài đè rồi mở lại trước khi vào màn hình chính. Launcher (thư mục [launcher/](launcher/)) được workflow [launcher.yml](.github/workflows/launcher.yml) đóng gói trên máy Windows của GitHub mỗi khi thư mục đó thay đổi (hoặc bấm tay trong tab Actions). Đóng gói trên máy: `npm run launcher:build` (ra `release/`).

## Xuất bản lên web

Bản đóng gói `dist/` là web tĩnh, dùng đường dẫn tương đối nên đặt ở đâu cũng chạy (kể cả thư mục con).

- **GitHub Pages**: đẩy code lên nhánh `main` của một repo GitHub, vào *Settings → Pages → Source: GitHub Actions*. Workflow [.github/workflows/deploy.yml](.github/workflows/deploy.yml) tự chạy kiểm thử, đóng gói và xuất bản.
- **Netlify / Cloudflare Pages**: nối repo, cấu hình có sẵn trong [netlify.toml](netlify.toml) (lệnh `npm run build`, thư mục `dist`).
- Hoặc kéo-thả thư mục `dist/` vào Netlify Drop.

> Windows: chạy `npm test` từ đường dẫn ổ đĩa viết hoa (`E:\...`), nếu không Vitest báo "failed to find the current suite".

## Điều khiển

| Phím | Chức năng |
| --- | --- |
| WASD · Space · Ctrl/C · Shift | Di chuyển · nhảy · ngồi · đi chậm không tiếng |
| Chuột trái | Bắn / ném lựu xa / đặt bom (khi cầm bom) |
| Chuột phải | Ống ngắm (Diều Hâu) · bật bắn loạt (Ong Vò Vẽ) · ném lựu gần (cả hai nút: ném vừa) |
| 1 2 3 4 5 | Súng chính, súng lục, dao, lựu (bấm lại để đổi loại), bom |
| Q · R · G | Đổi nhanh · nạp đạn · vứt vũ khí |
| E (giữ) | Đặt bom trong khu A/B, gỡ bom, nhặt súng |
| B | Menu mua đồ (ở khu xuất phát, trong 15 giây đầu + 20 giây sau khi vào vòng) |
| Tab · Esc | Bảng điểm (có tiền của đồng đội) · tạm dừng |

## Đã có

### Giai đoạn 5 — Hoàn thiện

- **Khu phố Việt Nam**: cửa cuốn và quán mở hàng ở tầng trệt, biển hiệu tự phát sáng nhẹ, cục nóng điều hòa, đèn đường vàng có quầng sáng, chậu cây, thùng xốp, xe máy đỗ dọc tường (có va chạm, chắn đạn một phần), dây điện; bầu trời chiều chuyển màu, mặt trời và dãy nhà cao tầng phía xa.
- **Ánh sáng nướng sẵn**: bóng tiếp đất (ambient occlusion) vẽ sẵn vào mặt đường sát chân tường và dưới đạo cụ; tường tối dần xuống chân. Chỉnh tông màu ACES.
- **Hiệu ứng theo vật liệu**: trúng tường bung bụi gạch, trúng gỗ văng mảnh, trúng xe tóe tia lửa kim loại; hạt trúng người theo màu đội (tắt được).
- **Hoạt ảnh nhân vật**: nhảy co chân, giật súng khi bắn, nạp đạn, vung tay ném lựu, cúi người khi đặt/gỡ bom, vung dao, ngã khi chết.
- **Âm thanh**: giọng báo tiếng Việt (Bom đã đặt, Đội Xanh thắng, Đổi phe, Chiến thắng…) bằng giọng có sẵn trong máy — máy không có giọng tiếng Việt thì kêu chuông báo; tiếng phố làm nền (xe cộ ù ù, còi xe máy, chim sẻ) có hướng 3D.
- **Cài đặt** (màn hình chính và khi tạm dừng): độ nhạy, góc nhìn FOV, màu và cỡ tâm ngắm (xem trước ngay), chất lượng, hạt trúng người, bộ đếm FPS, âm lượng, giọng báo, tiếng phố. Lưu tự động.
- **Cuối trận**: lịch sử từng vòng (ai thắng, thắng kiểu gì, vạch đổi phe), bảng hạ / chết / hỗ trợ / sát thương mỗi vòng / % hạ bằng phát vào đầu / số lần MVP, ngôi sao cho người xuất sắc nhất. Mỗi vòng có MVP hiện trên màn hình.
- **Phát hành**: màn hình chờ khi tải, biểu tượng trang, báo lỗi rõ ràng nếu trình duyệt không có WebGL 2, cảnh báo trên máy cảm ứng; cấu hình GitHub Pages và Netlify.
- **Cân bằng phe**: Phòng thủ canh đúng các lối địch đi vào (không còn quay lưng), đứng canh thì đứng yên bắn chuẩn; thấy địch dồn trên đường dẫn vào khu (42 m) là xoay quân; bị ập đông thì lùi về chờ đồng đội rồi cùng chiếm lại. Mô phỏng AI 4 đấu 4: phe Tấn công thắng khoảng 65–70% số vòng (trước là ~80%) — vẫn hơi lệch, dao động lớn giữa các trận.
- **Hiệu năng**: khoảng 80 lệnh vẽ và 24 nghìn tam giác mỗi khung hình (giới hạn thiết kế 300 / 150 nghìn); va chạm lựu dùng lưới chia ô.

### Giai đoạn 4 — AI chiến thuật

- **Vai trò**: mỗi vòng, đội chia vai theo tính cách bot — *mở đường* (liều nhất, xông vào đầu tiên), *yểm trợ* (mang khói/chớp/lửa), *bắn tỉa* (tay ngắm tốt nhất, phòng thủ thì giữ khu B đánh xa), *đánh lén* (phe Tấn công, đôi khi: đi đường còn lại, bước chậm không tiếng), *linh hoạt*. Xem vai trò đồng đội ở bảng điểm (Tab).
- **Ập vào khu cùng lúc**: phe Tấn công đi chung một đường, dừng ở điểm tập kết ngay trước khu; đủ người (hoặc chờ quá lâu) thì ném lựu theo bài của khu (khói chặn lối Phòng thủ tiếp viện, khói góc, lửa đốt góc trong, chớp trên đầu khu), chờ chớp nổ rồi người mở đường xông vào, người mang bom theo sau.
- **Ném lựu thật**: bot tính đường bay bằng đúng vật lý của lựu (nảy tường, lăn), nên khói rơi đúng chỗ — bot Khó lệch dưới 2 m, bot Dễ lệch nhiều và hiếm khi ném. Ngoài bài ập khu, bot còn: chớp trước khi ló vào góc địch vừa khuất, ném lựu nổ vào chỗ đồng đội vừa báo, Phòng thủ ném lửa/lựu chặn lối khi địch áp sát khu, chớp và khói lên bom khi chiếm lại, Tấn công ném lửa vào bom khi nghe tiếng gỡ. Đồng đội ném chớp thì bot quay mặt đi.
- **Chiếm lại khu**: Phòng thủ gom về một điểm cách bom ~14 m, đủ người mới cùng vào; người gỡ bom có thể **giả vờ gỡ** rồi bỏ để dụ địch ló ra.
- **Hành vi người thật**: đứng canh với tâm đặt sẵn thì phản xạ nhanh và chuẩn hơn hẳn (chạy vào góc bị canh là thua); ló góc ra vào khi nghe động; nạp đạn thì lùi khỏi tầm địch; máu thấp thì nấp chờ thay vì đuổi; đồng đội ngã thì 1–2 người gần nhất lao tới **đổi mạng**; còn 1 chọi 3 lúc sắp hết giờ thì **rút giữ súng**; hơn người thì dồn lên sớm.
- **Xoay quân theo tin**: nghe tiếng súng hoặc tiếng khói bung ở một khu thì người giữ giữa sang hỗ trợ; thấy từ 2 địch dồn về một khu thì xoay thêm người.
- **Bộ đàm**: đồng đội báo "Địch ở Hẻm!", "Vào B! Vào B!", "Ném khói lối Phòng thủ sang A!", "Đang gỡ bom, yểm trợ!"… ở góc trái màn hình, kèm **giọng tiếng Anh** (Web Speech, mỗi đồng đội một giọng riêng; tắt cùng mục "giọng báo" trong Cài đặt). Bot thấy địch thì tự ping vị trí đó (dấu đỏ).
- **Ping (Z hoặc X)**: đánh dấu chỗ đang nhìn — có địch gần tâm ngắm thì ping đỏ "Enemy spotted, …!" (bot đồng đội biết vị trí địch đó), không thì ping vàng "Watch …!". Dấu hiện trên màn hình (kèm khoảng cách) và trên radar 4 giây; đồng đội AI hay đáp lại "Copy that!", "On my way!".
- **Mua đồ kiểu đổi thoải mái**: trong thời gian mua, đổi sang súng khác thì súng vừa mua được hoàn tiền, click lại món vừa mua để bán; chuột phải vào súng để nhờ đồng đội giàu nhất (đủ tiền) mua giúp.
- **Bản đồ**: thêm bảng quảng cáo gỗ giữa Vườn hoa để chặn tầm nhìn thẳng giữa hai chỗ xuất phát; điểm tập kết ở Hẻm dời sát cửa B.

### Giai đoạn 3

- **Luật đặt bom**: bom giao ngẫu nhiên cho 1 người phe Tấn công; đặt 3 giây, nổ sau 40 giây; gỡ 10 giây (5 giây với bộ gỡ bom). Người mang chết thì bom rơi, đồng đội nhặt lại được. Đồng hồ đổi thành biểu tượng bom nhấp nháy, tiếng bíp nhanh dần.
- **Kinh tế** đúng bảng thiết kế: bắt đầu 800, tối đa 16.000, thắng 3.250/3.500, thua 1.400 +500 mỗi vòng thua liên tiếp (tối đa 3.400), đặt bom mà thua +800, thưởng hạ địch theo súng, đặt/gỡ bom +300. Đổi phe thì tiền và súng về lại từ đầu. Người sống sót giữ súng, giáp, lựu.
- **Mua đồ**: lưới theo nhóm, món không đủ tiền mờ đi, nút "mua lại như vòng trước". Menu dùng con trỏ ảo nên không phải thoát khóa chuột.
- **8 súng**: Đại Bàng, Kim Ưng, Chim Sẻ, Búa Tạ (9 viên chì, nạp từng viên), Diều Hâu (2 nấc ống ngắm, kéo khóa nòng), Ong Vò Vẽ (bắn loạt 3 viên), Sơn Ca (giảm thanh), Hổ Mang. Cộng giáp, giáp + mũ, bộ gỡ bom.
- **4 lựu**: nổ (sát thương vùng, bị tường chắn), khói (18 giây, bot không nhìn xuyên được, dập lửa), chớp (lóa theo hướng nhìn và khoảng cách), cháy (vùng lửa 7 giây, bot tránh bước vào). Lựu bay có trọng lực và nảy khi va chạm.
- **Nhặt / vứt súng**: người chết rơi súng tốt nhất; đi qua là tự nhặt nếu ô trống, E để đổi súng, G để vứt.
- **Xuyên vật mỏng**: ván gỗ (hẻm B, lối vào A, lối Phòng thủ sang B…) cho đạn xuyên với sát thương giảm; góc sạp hàng và góc thùng xuyên được với súng mạnh; tường, xe, bồn hoa chặn hẳn.
- **Bot**: mua đồ theo tiền cả đội (mua hết / tiết kiệm / mua liều khi thua liên tiếp hoặc sắp thua trận), 1 bot tay ngắm tốt nhất cầm Diều Hâu; người mang bom đi đặt khi khu yên; nhặt bom rơi; dồn vào khu khi sắp hết giờ; sau khi đặt thì đứng canh, nghe tiếng gỡ bom thì lao ra; phe Phòng thủ dồn về gỡ, không kịp thì rút để giữ súng; nhặt súng tốt hơn nằm gần.
- Từ giai đoạn 1–2: di chuyển và cảm giác bắn kiểu CS, bot nhìn / nghe / nhớ / tìm đường, tầng đội theo hướng đi của người chơi, HUD, radar, âm thanh 3D, 3 mức chất lượng.

## Cấu trúc

| Thư mục / file | Nội dung |
| --- | --- |
| `src/world` | Dữ liệu bản đồ (khu bom, điểm đặt bom, vùng mua đồ), dựng mô hình, va chạm AABB + đường đạn xuyên, lưới đường đi |
| `src/game/weapons.ts` | Bảng thông số súng, lựu, bom (giá, phe, sức xuyên, ống ngắm…) |
| `src/game/economy.ts` | Tiền thưởng/thua, quy tắc mua đồ |
| `src/game/match.ts` | Luật vòng, bom, đổi phe, chuỗi thua |
| `src/game/grenades.ts`, `items.ts` | Lựu đạn, khói, lửa; súng nằm dưới đất |
| `src/game/game.ts` | Vòng lặp game, điều khiển, bắn, bom, mua đồ |
| `src/ai` | Bot (tầng cá nhân: nhìn, nghe, ngắm, ném lựu, ló góc), TeamBrain (vai trò, tập kết, bài lựu, chiếm lại khu, đổi mạng, mua đồ), `utility.ts` (tính đường ném lựu), bảng độ khó |
| `src/ui` | HUD, menu mua đồ |
| `tests` | Vitest: luật trận + bom, kinh tế + mua đồ, sát thương + xuyên, bản đồ, đường ném lựu |

## Để sau

Theo thiết kế: chơi mạng, thêm bản đồ, chế độ đấu tử thần, điện thoại, tài khoản / xếp hạng.
