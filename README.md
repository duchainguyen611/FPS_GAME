# Điểm Nóng — FPS chiến thuật 5v5 trên web

Game bắn súng góc nhìn thứ nhất theo vòng, chạy thẳng trên trình duyệt (Three.js + TypeScript, đóng gói bằng Vite). Bạn cùng 4 đồng đội đấu với 5 đối thủ trong chế độ **Đặt lõi / Gỡ lõi** (Lõi Nóng: khối năng lượng, quá nhiệt thì nổ), trên bốn bản đồ đô thị Việt Nam: **Huế, Hà Nội, Sài Gòn, Đà Nẵng**. Ngoài ra có chế độ **Tử chiến tự do** (chết thì hồi sinh sau vài giây). Có thể chơi một mình với bot hoặc chơi online cùng bạn bè.

Tên khu, tên phố và biển hiệu trong các bản đồ đều là tên hư cấu, chỉ lấy cảm hứng từ các thành phố thật.

Thiết kế đầy đủ: [Thiet-ke-game-FPS-5v5.md](Thiet-ke-game-FPS-5v5.md).

- **Chơi ngay:** `https://duchainguyen611.github.io/FPS_GAME/play/`
- **Cài launcher (chơi offline):** `https://duchainguyen611.github.io/FPS_GAME/app/`

## Lối chơi

- **Hai phe:** **Phe tấn công** (màu cam) và **Phe phòng thủ** (màu xanh). Mỗi phe có 5 nhân vật dùng mô hình 3D (.glb) có hoạt ảnh. Phe phòng thủ mặc đồng phục giống nhau. Ở Tử chiến, 5 nhân vật phe tấn công khác màu thay cho phe phòng thủ.
- **Luật vòng:** Tấn công thắng khi hạ hết đối thủ hoặc lõi nổ (40 giây sau khi đặt). Phòng thủ thắng khi hạ hết đối thủ trước khi lõi được đặt, gỡ được lõi, hoặc hết giờ mà lõi chưa đặt. Đặt lõi mất 3 giây, gỡ mất 10 giây (5 giây nếu có bộ gỡ). Mỗi người có 1 mạng mỗi vòng. Đội thắng 7 vòng trước thì thắng trận, và hai đội đổi phe sau vòng 6.
- **Kinh tế:** bắt đầu với 800, tối đa 16.000. Thắng vòng được 3.250 hoặc 3.500. Thua được 1.400, cộng thêm 500 cho mỗi vòng thua liên tiếp (tối đa 3.400). Hạ địch được thưởng theo loại súng. Đặt hoặc gỡ lõi được +300.
- **Vũ khí:** 36 loại gồm súng trường, tiểu liên, súng săn, súng máy, bắn tỉa, súng lục, dao và lõi. Mỗi súng có tên riêng (Cọp Vằn, Gấu Ngựa, Diều Hâu, Chào Mào…), mẫu giật cố định và sức xuyên riêng. Có 4 loại lựu: nổ, khói, chớp, cháy. Ngoài ra có giáp, mũ giáp và bộ gỡ lõi.
- **Cảm giác bắn kiểu CS:** đứng yên hoặc ngồi bắn chuẩn hơn chạy. Sát thương theo vùng trúng (đầu ×4). Đạn xuyên được vật mỏng như ván gỗ hay thùng. Có dấu trúng, biểu tượng trúng đầu và chỉ báo hướng bị bắn.
- **Bắn trúng đồng đội** (tùy chọn): gây nửa sát thương, và hạ đồng đội bị trừ 300.

### Bản đồ

| Bản đồ | Đặc điểm |
| --- | --- |
| **Cung Đình** | Phố cổ, chợ, hào thành; biển hiệu và biển tên "kiệt". 2 khu đặt lõi: A · Sân Điện (chính điện mái ngói), B · Chợ Mái. Phía xa là kinh thành, cầu sắt qua sông, lăng tẩm |
| **Ngõ Nhỏ** | Phố cổ, phố đường tàu, chợ. 2 khu đặt lõi: A · Chợ, B · Hồ Sen (quanh hồ có đảo và cầu đỏ, dưới nước không đặt lõi được), giữa là Cây đa. Phía xa là cầu sắt, tháp cờ, nhà hát, nhà thờ |
| **Thành Phố** | Bản đồ lớn nhất, có **3 khu đặt lõi**: A · Bến Cảng Sông, B · Chợ, C · Bến Kênh. Phía xa là tòa tháp cao, nhà thờ, chợ, bưu điện, đặt cách nhau không chạm nhau |
| **Phố Biển** | Phố ven kênh có cầu, ghe và thúng chai. 2 khu đặt lõi: A · Tháp Gạch, B · Chợ Sông, giữa là Cầu Kỳ Lân. Phía xa là núi có tượng Quan Âm, chùa trên đồi, cầu bàn tay |

Trong khu chơi không cắm cờ (`FLAGS_IN_PLAY` ở `src/world/wallFlags.ts`), chỉ còn cờ trên công trình ngoài map. Cờ và công trình phía xa không bị dính vết đạn, vết dao.

Mô hình bản đồ nằm ở `public/assets/map/*.glb`. Dữ liệu chơi của từng bản đồ (khu đặt lõi, vùng mua, lưới đi lại, hộp va chạm) nằm ở `src/world/maps/*.json`, sinh từ mô hình bằng `scripts/import-map.mjs`.

### Bot AI

- **Vai trò theo tính cách:** mở đường, yểm trợ (mang khói, chớp, lửa), bắn tỉa, đánh lén, linh hoạt.
- **Đọc bản đồ như người:** bot xem radar và bản đồ lớn. Thấy từ 2 địch trở lên ở một khu thì cả đội kéo về, kể cả khi người chơi mải bắn không ping. Bên thủ thấy địch là có người tới yểm trợ.
- **Phối hợp đội:** tập kết rồi ập vào khu cùng lúc, ném lựu theo bài của từng khu. Bot tính đường bay đúng vật lý của lựu, đọc từ kho điểm ném của mỗi bản đồ (`src/ai/lineups_*.json`). Bot còn biết chiếm lại khu (ít người hơn thì đi bộ lặng lẽ, đã nổ súng hoặc đông bằng thì chạy; hạ hết địch thì chạy thẳng vào gỡ lõi), đổi mạng cho đồng đội, nhặt AWP của đồng đội đã chết, rút lui giữ súng và chạy khỏi lõi sắp nổ.
- **Nhìn, nghe, nhớ:** bot nghe tiếng bước chân, tiếng súng, tiếng gỡ lõi; nhớ vị trí địch; ló góc kiểm tra; phản xạ nhanh hơn khi đứng canh với tâm đặt sẵn.
- **Tự học:** sau mỗi vòng, bot chấm điểm lối đánh vừa dùng (lấy mẫu Thompson, multi-armed bandit). Bot có trí nhớ dài hạn lưu trên máy và trí nhớ riêng trong trận. Đội nào thua 2 vòng liền thì bắt buộc đổi chiến thuật.
- **Kinh tế đội:** bot mua theo tiền cả đội (mua đủ, mua liều) và nhờ đồng đội giàu mua hộ.
- **Bộ đàm và ping:** giọng nói tiếng Anh, chữ trên thanh bộ đàm tiếng Việt (ví dụ ném lựu: "Fire in the hole!"). Bot chỉ ping tin thật (địch, lõi, lựu, súng rơi), không báo giả, và đáp lại ping của bạn.
- **3 mức độ khó:** Dễ, Thường, Khó. Chơi online luôn dùng bot Khó.

### Chơi online với bạn bè

Một người tạo phòng rồi gửi mã cho bạn bè. Người chơi kết nối trực tiếp với nhau qua WebRTC (PeerJS), không cần máy chủ game riêng. Máy chủ phòng chạy toàn bộ trận và gửi trạng thái 30 lần/giây. Máy khách tự dự đoán chuyển động của mình nên không thấy trễ. Đội nào thiếu người thì bot vào thay. Có chat đội và chat chung.

### Đồ họa

Có 4 mức chất lượng: **Thấp, Trung bình, Cao, Cực cao**.

- **Đường ống vẽ:** cảnh → súng trên tay → bloom → chỉnh màu → nén tông ACES → khử răng cưa. Mức Thấp vẽ thẳng, không có hậu kỳ.
- **Khử răng cưa theo card:** Trung bình dùng FXAA. Cao dùng MSAA 4× trên card rời và SMAA trên card tích hợp. Cực cao dùng MSAA 8×.
- **Tự cứu khi gặp sự cố:** khi card vẽ hỏng (màn hình đen), game lần lượt tắt bloom, rồi chuyển sang bộ đệm 8 bit, rồi vẽ thẳng không hậu kỳ. Khi máy yếu vẫn giật dù đã hạ độ phân giải, game chuyển sang khử răng cưa rẻ hơn rồi tắt bloom.
- **Giới hạn FPS:** 60, 120, 180 hoặc không giới hạn. Nhấn F3 để xem tên card đồ họa và độ phân giải vẽ.
- **Hiệu ứng:** hiệu ứng trúng đạn theo vật liệu (bụi gạch, mảnh gỗ, tia lửa kim loại), lửa đầu nòng, viền đỏ quanh địch dưới tâm ngắm, bầu trời chiều có mặt trời.

### Âm thanh

Âm thanh 3D có hướng gồm tiếng súng, bước chân, đặt và gỡ lõi. Có tiếng phố làm nền, nhạc khi mua đồ, cuối vòng và khi có MVP. Giọng báo tiếng Việt dùng giọng có sẵn trong máy.

## Điều khiển

| Phím | Chức năng |
| --- | --- |
| WASD · Space · Ctrl/C · Shift | Di chuyển · nhảy · ngồi · đi chậm không tiếng |
| Chuột trái | Bắn / ném lựu xa / đặt lõi (khi cầm lõi) |
| Chuột phải | Ống ngắm · bắn loạt (súng có chế độ này) · ném lựu gần (bấm cả hai nút để ném vừa) |
| 1 2 3 4 5 | Súng chính, súng lục, dao, lựu (bấm lại để đổi loại), lõi |
| Q · R · G | Đổi nhanh · nạp đạn (hết băng thì tự nạp) · vứt vũ khí (đứng trên súng thì đổi lấy khẩu dưới chân) |
| E (giữ) | Đặt lõi trong khu, gỡ lõi |
| B | Menu mua đồ (R mua lại như vòng trước, F1 mua đủ bộ) |
| Z / X | Ping: báo địch (đỏ) hoặc đánh dấu chỗ cần chú ý (vàng) |
| M (giữ) | Bản đồ lớn. Click để báo địch hoặc gọi đồng đội tới, ping vào khu đặt lõi thì cả đội đánh khu đó |
| Tab · Esc · F3 | Bảng điểm (có tiền của đồng đội) · tạm dừng · thông tin card đồ họa |

## Cài đặt trong game

Cài đặt mở được ở màn hình chính và khi tạm dừng, và được lưu tự động.

- **Điều khiển:** độ nhạy chuột, góc nhìn (FOV).
- **Tâm ngắm:** màu, cỡ, độ dày, khoảng hở, kiểu chữ thập hoặc chấm, chấm giữa, viền, nở khi chạy hoặc bắn.
- **Tay súng:** vị trí ngang, khoảng cách, độ lắc khi chạy.
- **Hình ảnh:** chất lượng, hạt khi trúng người, bộ đếm FPS, giới hạn FPS.
- **Âm thanh:** âm lượng, giọng báo, nhạc, tiếng phố.
- **Luật chơi:** bắn trúng đồng đội.

## Chạy và phát triển

```bash
npm install
npm run dev          # http://localhost:5173 (tự chuyển vào game) · /play/ (game) · /app/ (launcher)
npm test             # kiểm thử Vitest: luật trận, lõi, kinh tế, sát thương, bản đồ, đường ném lựu, AI
npm run build        # kiểm kiểu, đóng gói vào dist/, tạo manifest.json
npm run preview      # chạy thử bản đóng gói
npm run sim          # mô phỏng trận bot đấu bot trên trình duyệt (Playwright)
npm run gen:lineups  # sinh lại kho điểm ném lựu cho bot
```

> Windows: chạy `npm test` từ đường dẫn có ký tự ổ đĩa viết hoa (`D:\...`), nếu không Vitest báo "failed to find the current suite".

### Playtest tự động

```bash
npm run playtest -- --trials=10 --ticks=900
npm run playtest -- --trials=1000 --ticks=480 --budget-ms=200000
npm run playtest -- --trials=4 --full-round --ticks=10000
npm run playtest -- --replay=.scratch/playtest/<run>/<finding>.json --expect-clean
```

Mỗi lượt khởi tạo 10 bot trên bốn bản đồ luân phiên. Một lượt ngắn kết thúc khi đủ số nhịp 60 Hz, còn `--full-round` giữ thời gian mua đồ và dừng khi vòng thật kết thúc hoặc chạm giới hạn nhịp. Có thể đặt `--map=hue`, `--seed=...`, `--out=...` và `--fail-on-findings`. Mặc định lượt thử có tình huống thả súng, nhặt lại và gửi lần nhặt thứ hai. Dùng `--natural-only` để chỉ chạy hành vi bot.

Báo cáo và tình huống tái hiện nằm trong `.scratch/playtest/`. Báo cáo tách lượt hoàn tất, lượt gián đoạn, lượt chưa chạy và số vòng kết thúc. Nhật ký `trials.ndjson` ghi ngay từng lần bắt đầu và kết quả, kể cả khi tiến trình bị dừng giữa hai lần lưu báo cáo. Tệp lỗi chứa seed, log, trạng thái, tọa độ nếu gắn được với đối tượng trong map và lịch sử lệnh game. Replay chạy lại các lượt dẫn đến lỗi để giữ các điều kiện phụ thuộc vào trận trước.

Máy chủ kiểm thử chỉ lắng nghe ở `127.0.0.1`. Công cụ chạy AI, va chạm và mô phỏng thật với thời gian game cố định. Bộ đo bộ nhớ kiểm tra bộ nhớ JavaScript sau thu gom rác và trạng thái nhân vật cũ còn giữ lại. Bộ đo này không bao phủ VRAM hoặc bộ nhớ đồ họa của launcher. Cảnh báo kẹt và di chuyển bất thường cần xem lại trạng thái trước khi coi là lỗi đã xác nhận.

## Phát hành

Bản đóng gói `dist/` là web tĩnh, dùng đường dẫn tương đối nên đặt ở đâu cũng chạy được.

- **GitHub Pages:** đẩy code lên nhánh `main`. Workflow [deploy.yml](.github/workflows/deploy.yml) chạy kiểm thử, đóng gói và xuất bản.
  - `/`: tự chuyển vào `/play/`. Nút cài launcher nằm ở cuối sảnh game.
  - `/play/`: game chạy thẳng trên trình duyệt, luôn là bản mới nhất.
  - `/app/`: launcher cài bằng Chrome hoặc Edge (PWA), có nút CÀI ĐẶT, CẬP NHẬT và CHƠI. Game được tải về bộ nhớ của ứng dụng (chỉ những file đã đổi, có kiểm tra mã băm) và chạy qua service worker [public/app/sw.js](public/app/sw.js), nên chơi được khi mất mạng.
  - `/manifest.json`: danh sách file kèm mã băm, để launcher biết có bản mới.
- **Launcher Electron** (thư mục [launcher/](launcher/)): workflow [launcher.yml](.github/workflows/launcher.yml) đóng gói trên máy Windows của GitHub. Launcher tự cập nhật qua `latest.yml` và chạy game bằng card đồ họa mạnh nhất. Muốn đóng gói trên máy thì chạy `npm run launcher:build` (ra thư mục `release/`).
- **Netlify / Cloudflare Pages:** cấu hình có sẵn trong [netlify.toml](netlify.toml).

## Cấu trúc mã nguồn

| Thư mục / file | Nội dung |
| --- | --- |
| `src/main.ts` | Khởi động, màn hình chính, cài đặt, chọn bản đồ, nối chơi online |
| `src/game/game.ts` | Vòng lặp game: điều khiển, bắn, lõi, mua đồ, vẽ |
| `src/game/weapons.ts`, `damage.ts` | Bảng thông số vũ khí, cách tính sát thương |
| `src/game/match.ts`, `economy.ts` | Luật vòng, đổi phe, tiền thưởng |
| `src/game/grenades.ts`, `grenadePhysics.ts`, `items.ts` | Lựu đạn, khói, lửa, súng nằm dưới đất |
| `src/game/graphics.ts` | Hậu kỳ (bloom, chỉnh màu, khử răng cưa), các mức chất lượng, bầu trời |
| `src/game/glbCharacter.ts`, `characterModel.ts`, `appearance.ts` | Nhân vật 3D, hoạt ảnh, ngoại hình |
| `src/game/viewmodel.ts` | Tay và súng ở góc nhìn thứ nhất |
| `src/game/effects.ts`, `meshes.ts`, `assets.ts` | Hiệu ứng, mô hình phụ, tải tài nguyên .glb |
| `src/world/` | Dữ liệu bản đồ, dựng cảnh, va chạm, đường đạn xuyên, lưới đường đi, công trình nổi bật |
| `src/ai/` | Bot cá nhân (`bot.ts`), não đội (`teamBrain.ts`), cảm nhận, chiến thuật, tự học, bộ đàm, kho điểm ném lựu |
| `src/net/` | Chơi online: phòng, gửi phím, đồng bộ trận |
| `src/ui/` | HUD, menu mua đồ, ping, chat |
| `src/audio/` | Âm thanh 3D, giọng báo |
| `src/app/` | Launcher PWA |
| `public/assets/` | Mô hình .glb của bản đồ, nhân vật, súng và tay góc nhìn thứ nhất |
| `scripts/` | Nhập bản đồ, sinh kho điểm ném, tạo manifest, mô phỏng trận |
| `tests/` | Kiểm thử Vitest |

## Để sau

Hỗ trợ điện thoại, tài khoản và xếp hạng online.

---

Made by **Nguyen Duc Hai**
