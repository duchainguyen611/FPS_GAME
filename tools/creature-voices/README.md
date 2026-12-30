# Tiếng quái con, giọng boss Vượt ải và quái vật Đại Dịch

Tất cả ở `public/assets/audio/creatures/`; nguồn và giấy phép trong `NGUON.txt` cùng thư mục.

| Tệp | Dùng ở đâu |
|---|---|
| `<mã>_gam.wav`, `<mã>_gu.wav` (`BOSS_IDS`) | Tiếng loài vật của quái con trong ải đó, mỗi con kêu một lần lúc ra khỏi hang (con to gầm, con nhỏ gừ) |
| `noi/<mã>_0…3.wav` | Boss nói lúc ra mắt, sang pha 2, sang pha 3, gục. Lời ở `src/game/vucDa/data/thoai.json` |
| `noi/<mã>_A1…F1.wav`, `_shut1`, `_kill1` | Boss nói lúc ra chiêu, lúc giáp khép lại, lúc hạ được người (2026-12-30). Lời ở `src/game/vucDa/data/thoai_chieu.json`, hai câu cách nhau ít nhất 14 giây (`BOSS.gap` trong `talk.ts`) |
| `noi/quai_<câu>.wav` | Quái vật Đại Dịch nói bộ đàm (`HORDE_LINES` trong `src/game/infection/talk.ts`) |
| `../announcer_v2/hunt_begin.wav` | Đại Dịch hết giờ đếm ngược: "Let the hunt begin!" (`OPENING` trong `src/game/infection/talk.ts`) |

Từ 2026-12-30 cả 180 câu (168 câu boss, 12 câu Đại Dịch) là giọng quái mới người dùng tự tạo ở một trang đọc chữ rồi đưa bản ghi, dùng nguyên giọng đó, không thêm hiệu ứng. Trước đó là giọng đổi từ `monster_voice.mp3` (cách cũ ở cuối mục dưới).

Boss Vượt ải chỉ nói, không gầm, không gừ (người dùng: "có voice rồi mà"). Nói nhiều hơn khi ra chiêu nhưng không được liên tục (người dùng 2026-12-30).

Lời đồng đội trong Vượt ải ở `src/game/vucDa/data/dong_doi.json`, trình duyệt tự đọc nên không cần tệp tiếng.

## Đổi hoặc thêm lời
1. Sửa `thoai.json`, `thoai_chieu.json` hoặc `HORDE_LINES`: tiếng Anh ngắn, chữ tiếng Việt cùng nghĩa.
2. `node tools/creature-voices/cat_giong.mjs soan <thư mục lời>`: ghi `doan-1…5.txt` và trang `dan-loi.html` có nút chép từng đoạn. Người dùng dán vào trang đọc chữ, chọn đúng giọng cũ, tải mp3 về.
3. `node tools/creature-voices/cat_giong.mjs cat <thư mục mp3> <thư mục đã cắt> <thư mục lời>`: Whisper chạy trong Chrome trên máy (cần mạng để tải mô hình, không gửi tiếng đi đâu) tự nhận ra tệp nào là đoạn nào, cắt từng câu ở quãng nghỉ, nghe lại từng câu rồi cân độ to. Tên tệp mp3 đặt sao cũng được.
4. `node tools/creature-voices/cat_giong.mjs vao <thư mục đã cắt>`: chép vào game và ghi độ dài từng câu boss ở `src/game/vucDa/data/giong_dai.json` (luật nói dựa vào độ dài này để không chen nhau).
5. `node tools/creature-voices/nghe_giong.mjs`: dựng lại trang nghe đủ mọi câu ở `production/qa/evidence/vuot-ai/giong-boss/nghe-giong.html`.
6. `node scripts/creature-cry-check.mjs boss <mã>`, `… chieu <mã>`, `… quai`, `… dongdoi <mã>`, `… infection`: vào trận thật xem có phát đúng lúc, chữ đúng câu, tiếng không quá ngưỡng loa và hàm boss có khít không.

Cách cũ, chỉ dùng khi quay lại giọng `monster_voice.mp3`: `doc_thoai.mjs` (đọc bằng Kokoro) → `doi_giong.mjs` (đổi giọng bằng Chatterbox, giữ `RAISE = 1.3`; để 1 là ra giọng rè, người dùng đã chê) → `make_talk.py`.

## Làm lại tiếng loài vật
1. Giải mã các bản ghi gốc thành WAV 44,1 kHz trong một thư mục, tên tệp theo tên dùng trong `cut(...)`. Bản gốc không nằm trong repo.
2. `python -I tools/creature-voices/make_voices.py <thư mục WAV> [mã…]`; `--thu <thư mục> quai` ghi các bản quái để nghe chọn.
3. `node tools/creature-voices/ear.mjs public/assets/audio/creatures/*.wav`: bộ nhận dạng YAMNet cho biết nghe ra con gì (cần mạng, Chrome).

## Nối hàm khi đổi hình boss
Cả 12 boss đã nối hàm theo tiếng (trâu là con cuối, 2026-12-30). Ai đổi hình một con thì:
1. Đo lại góc hàm lúc ngậm và lúc há to nhất, ghi vào `JAW` trong `src/game/vucDa/mouth.ts`.
2. Giữ tham số `voice` (tham số thứ năm của `update`, sau `floorAt`) và dòng `q.jaw = singing(b.kind, q.jaw, voice)` ngay trước chỗ xoay xương hàm.
3. Dời nhịp `roar` trong `cutscene.ts` cho trùng lúc há miệng, rồi chạy `creature-cry-check.mjs boss <mã>` một mình, không chạy cùng trình duyệt khác.

## Bài học
- Hạ cao độ quá khoảng 0,7 lần thì nghe ra tiếng xe hoặc còi. Riêng khỉ mũ hạ 0,35 đến 0,4 lần lại ra đúng mèo gào.
- Tiếng gầm chỉ có dải 500 Hz, cao độ đứng yên thì nghe cũ: cần phần rít trên 1500 Hz (`shine`) và cao độ vút lên rồi đổ xuống (`bend`).
- Mỗi con một giọng chính rõ ràng. Chồng nhiều lớp hoặc thêm tiếng gằn liên tục là mất loài.
- Chuột, khỉ, rắn con: người dùng chê bản pha giọng quái "khó nghe quá", muốn tự nhiên. Dùng bản thu thật để nguyên (`plain`), trong game cũng gần như không đổi cao độ (`NATURAL_RATE` trong `src/audio/monster.ts`).
- YAMNet không có nhãn khỉ. Mô hình CLAP (`Xenova/clap-htsat-unfused`, so tiếng với câu mô tả) chấm được cả loài lẫn độ dữ; dùng cả hai vì mỗi bộ bắt được lỗi bộ kia bỏ sót.
- Hàm boss tự đọc độ to của tệp (`src/audio/envelope.ts`), đổi tệp tiếng thì không phải căn lại hoạt ảnh.
- Giọng quái: người dùng chê bản đầu "rè quá". Thứ gây rè là rung gằn, bão hòa và lớp họng thấp hơn một quãng tám (khoảng 40 lần/giây, nghe lạch xạch). Chỉ hạ trầm, dày tiếng, thêm chút vang; vang quá 0,2 hoặc hạ cả âm sắc thì mất chữ. Đừng cắt sát đầu câu.
- Lồng theo giọng mẫu: mẫu rất trầm (68 Hz), đưa thẳng vào mô hình thì ra tiếng bẩn, máy nghe sai 29% số từ. Nâng mẫu lên 1,3 lần, đổi giọng, rồi hạ lại và chỉnh âm sắc theo mẫu thì sạch và rõ chữ hơn nhiều. Trộn hai bản khác cao độ thì hai giọng đánh nhau, lại rè.
- Hạ trầm kéo khuôn miệng xuống theo nên mất chữ: `mouth` kéo riêng khuôn miệng lên lại 1,2 lần, máy nghe sai từ 21% còn khoảng 12% số từ. Kéo 1,32 lần rõ hơn chút nữa nhưng hết giống mẫu.
- Mở màn Đại Dịch (`opening` trong `make_talk.py`): câu "Let the hunt begin!" bằng giọng quái, thêm độ dày, độ vang. Đừng kéo dài hay uốn cao độ: bản kéo chữ "No" của giọng mẫu bị chê không giống giọng (đo giống mẫu 0,43; để nguyên câu 0,75). Không ghép tiếng khác: "dùng voice của tôi mà biến chứ đừng tạo".
