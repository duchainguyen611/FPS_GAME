# Tiếng quái con, giọng boss Vượt ải và quái vật Đại Dịch

Tất cả ở `public/assets/audio/creatures/`; nguồn và giấy phép trong `NGUON.txt` cùng thư mục.

| Tệp | Dùng ở đâu |
|---|---|
| `<mã>_gam.wav`, `<mã>_gu.wav` (`BOSS_IDS`) | Tiếng loài vật của quái con trong ải đó, mỗi con kêu một lần lúc ra khỏi hang (con to gầm, con nhỏ gừ). |
| `noi/<mã>_0…3.wav` | Boss nói lúc ra mắt, sang pha 2, sang pha 3, gục. Lời ở `src/game/vucDa/data/thoai.json` |
| `noi/<mã>_A1…F1.wav`, `_shut1`, `_kill1` | Boss nói lúc ra chiêu, lúc giáp khép lại, lúc hạ được người (2026-12-30). Lời ở `src/game/vucDa/data/thoai_chieu.json`, hai câu cách nhau ít nhất 14 giây (`BOSS.gap` trong `talk.ts`) |
| `noi/<mã>_X1`, `_Y1`, `_hurt1…3`, `_mad1…2`, `_call1…2` | Hai đòn boss nào cũng có, kêu đau khi trúng điểm yếu (câu theo hình thái), hoá điên, gọi quái con (2027-01-01). Câu chưa có tệp thì game chỉ hiện chữ |
| `noi/quai_<câu>.wav` | Quái vật Đại Dịch nói bộ đàm (`HORDE_LINES` trong `src/game/infection/talk.ts`) |
| `../announcer_v2/hunt_begin.wav` | Đại Dịch hết giờ đếm ngược: "Let the hunt begin!" (`OPENING` trong `src/game/infection/talk.ts`) |

Từ 2026-12-30 cả 180 câu (168 câu boss, 12 câu Đại Dịch) là giọng quái mới người dùng tự tạo ở một trang đọc chữ rồi đưa bản ghi, dùng nguyên giọng đó, không thêm hiệu ứng. Trước đó là giọng đổi từ `monster_voice.mp3` (cách cũ ở cuối mục dưới).

Boss Vượt ải chỉ nói, không gầm, không gừ (người dùng: "có voice rồi mà"; 2027-01-01 nhắc lại: "không dùng tiếng gầm nữa"). Không có câu cho lúc máu tụt nhanh: người dùng đã bỏ. Nói nhiều hơn khi ra chiêu nhưng không được liên tục (người dùng 2026-12-30).

Lời đồng đội trong Vượt ải ở `src/game/vucDa/data/dong_doi.json`, trình duyệt tự đọc nên không cần tệp tiếng.

## Đổi hoặc thêm lời
1. Sửa `thoai.json`, `thoai_chieu.json` hoặc `HORDE_LINES`: tiếng Anh ngắn, chữ tiếng Việt cùng nghĩa.
2. `node tools/creature-voices/cat_giong.mjs soan <thư mục lời>`: ghi `doan-….txt` và trang `dan-loi.html`, mỗi boss một nút chép đủ mọi câu (người dùng 2027-01-01). Lời quái Đại Dịch thì đặt `CHI=daidich` ở cả ba bước. Người dùng dán vào trang đọc chữ, tải mp3 về.
3. `node tools/creature-voices/cat_giong.mjs cat <thư mục mp3> <thư mục đã cắt> <thư mục lời>`: Whisper chạy trong Chrome trên máy (cần mạng để tải mô hình, không gửi tiếng đi đâu) tự nhận ra tệp nào là đoạn nào, cắt từng câu ở quãng nghỉ, nghe lại từng câu rồi cân độ to. Tên tệp mp3 đặt sao cũng được.
4. `node tools/creature-voices/cat_giong.mjs vao <thư mục đã cắt>`: có boss nào thì chép boss đó vào game và ghi độ dài từng câu boss ở `src/game/vucDa/data/giong_dai.json` (luật nói dựa vào độ dài này để không chen nhau).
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
3. Phim ra mắt: boss vào sân xong, đứng lại nửa giây rồi mới nói, máy quay bám mặt suốt câu. Đổi dáng vào sân thì sửa `STOOD` (lúc đứng hẳn) và `CALM` (đoạn đứng yên) trong `entrance.ts`; mặt to nhỏ khác đi thì sửa `CLOSE`, `MUZZLE` trong `talkCam.ts`. Độ dài phim tự theo tệp giọng.
4. `node scripts/vuot-ai-mieng-phim.mjs <mã,mã>`: đo lúc đứng, độ khớp hàm với tiếng, miệng có trong khung không, chụp 8 ảnh rải đều trong câu. Rồi `creature-cry-check.mjs boss <mã>` một mình, không chạy cùng trình duyệt khác.

Miệng há theo `mouthCurve` trong `src/audio/envelope.ts`: nghe dải nguyên âm 300–2600 Hz, khép lại ở chỗ lõm giữa hai tiếng.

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

## Phim mở màn Vượt ải (`public/assets/audio/mo_man/`)

1. `node tools/creature-voices/doc_mo_man.mjs <thư mục giọng trần>`: đọc lời ở `src/game/vucDa/data/mo_man.json` bằng Kokoro-82M (Apache 2.0) trong Chrome, mỗi người một giọng.
2. `python -X utf8 -I tools/creature-voices/lam_mo_man.py <thư mục giọng trần> <trực thăng .raw>`: cân độ to, lọc bộ đàm cho phi công, làm vòng lặp cánh quạt, tiếng "bụp" đáp đất, trống kèn; ghi độ dài từng câu ở `data/mo_man_dai.json` để phim tự xếp giờ.
