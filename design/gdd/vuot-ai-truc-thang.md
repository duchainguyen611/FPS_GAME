# Vượt ải · Trực thăng: phim mở màn, thang dây lưu game, đổi thời tiết

> Người dùng 2027-01-01: "trực thăng đến cứu hộ đưa dây xuống khi xong ván đi ở bên cạnh cổng tiếp theo chứ không che cổng. Ai muốn save thì đến gần đó ấn f2"; "máy bay save game không có tiếng, cứ đánh xong boss là tự thả thang dây xuống và có chữ chỉ dẫn"; "ấn f2 khi đến gần thang dây thì màn hình về sảnh chờ luôn"; "cutscene mở màn là trực thăng bay đến rồi 5 người nhảy từ máy bay xuống", "bao nhiêu người chơi thì lấy đúng số người đó, phải chuẩn nhân vật"; "đi qua cổng mỗi màn mượt mà không bị thay đổi thời tiết đột ngột"; "gục 5 người là thua luôn, còn chỗ đấy chỉ lưu game thôi".
> Mã: `src/game/vucDa/rest.ts` (chỗ thả thang), `chopperPath.ts` (đường bay, giờ nhảy), `chopperModel.ts` (hình), `winchman.ts` (người kéo tời ngồi cửa: nhân vật Đặc nhiệm 2 của game, áo cam mũ trắng đổi màu trên bản sao), `rescue.ts` (cảnh), `ladder`, `saveAt`, `begin` trong `mode.ts`, `cutscene.ts` (`mo_dau`), `src/world/kheVong/airMix.ts` (thời tiết).
> Test: `tests/vucDa/rest.test.ts`, `chopper.test.ts`, `chopperModel.test.ts`, `winchman.test.ts`, `airMix.test.ts`. Ảnh: `scripts/vuot-ai-truc-thang-shot.mjs`, `scripts/vuot-ai-thoi-tiet-shot.mjs`.

## 1. Tổng quan

Lượt mới mở bằng phim trực thăng thả đội xuống ải 1. Hạ xong mỗi boss, chính chiếc trực thăng đó tới thả thang dây cạnh cổng; lại gần bấm F2 thì lưu game và về sảnh. Đi qua cổng thì trời đổi dần theo bước chân.

## 2. Phim mở màn

- Dài khoảng 12,6 giây với 5 người, 10,7 giây khi đi một mình (theo độ dài câu nói), chiếu khi bắt đầu lượt mới. Vào lại từ bản lưu hoặc nhảy ải thì không chiếu.
- Số người nhảy đúng bằng số người trong trận (1 tới 5), dùng đúng nhân vật và súng của từng người, đáp đúng chỗ đứng lúc vào trận.
- Giờ chuẩn bị chỉ bắt đầu đếm khi phim xong. Trong phim không ai đi, bắn hay bấm sẵn sàng được.
- Cả đội nhảy liền nhau, người sau cách người trước 0,3 giây, không có thẻ giới thiệu tên. Mỗi người chạm đất có một tiếng "bụp", bụi và rung nhẹ.
- Tiếng trực thăng (bản thu thật: bay tới to dần, bay đi xa dần, tự nhỏ xuống lúc có người nói) có ở hai chỗ: phim mở màn, và lúc nó tới lưu game sau khi boss chết (theo vị trí máy bay, xa thì nhỏ và đục); bước qua cổng sang màn sau thì tắt ngay. Trong trận và phim của boss không có (người dùng 2027-01-01).
- Lời thoại: giọng tiếng Anh, chữ tiếng Việt cùng nghĩa ở bộ đàm, nằm trong dải đen dưới. Phi công báo bãi thả rồi hô nhảy; người xuống đầu tiên hô một câu; người xuống cuối dặn cả đội. Đi một mình thì có câu riêng. Tắt giọng nói trong cài đặt thì chỉ còn chữ.
- Sau câu dặn, trống kèn nổi lên và hiện tựa "Khe Vọng".

## 3. Thang dây lưu game

- Có ở ải 1 tới 11, từ lúc boss gục tới lúc cả đội đi khỏi cổng. Thang chạm đất 4,7 giây sau khi boss gục.
- Trực thăng đứng bên cạnh cổng, không chắn lối, không có tiếng và không chặn người.
- Chữ chỉ dẫn: thông báo bên phải màn hình, dấu chỉ kèm số mét, và ô "F2 Lưu game và về sảnh" khi đứng trong 2,6 m.
- Bấm F2 trong tầm: lưu rồi về sảnh ngay, không hiện bảng kết quả. Bấm chỗ khác chỉ hiện lời nhắc.
- Bản lưu nhớ ải, ấn, súng, đạn, máu và chỗ đứng của cả đội.
- **Cả đội gục là thua và mất bản lưu.** Qua đủ 12 ải cũng xoá bản lưu.

## 4. Chơi online

- Người thật nào trong phòng bấm F2 ở thang cũng lưu được, và **cả đội cùng về phòng chờ**.
- Bản lưu nằm trong trình duyệt của chủ phòng, nên chỉ người đó mở lại được.
- Chơi tiếp không cần đủ người: bot ngồi chỗ vắng, giữ nguyên ấn và súng của người vắng. Người cũ nhận lại chỗ theo tên.

## 5. Đổi thời tiết khi qua cổng

- Nắng, trời, sương, tầm nhìn, mây và trăng đổi dần theo chỗ đứng: bắt đầu 8 m trước cổng, xong ở 14 m trong sân mới. Hết chặng đi mà chưa đổi xong thì phần còn lại trôi nốt, cả quãng 5 giây.
- Mỗi máy tính theo người đang xem, nên ai còn ở sau thì trời của người đó chưa đổi.
- Mưa, tuyết, lá, tàn lửa mờ hết ở giữa đường rồi mới thay loại.

## 6. Trường hợp biên

- Mở cùng một bản lưu ở hai cửa sổ: cửa sổ mở sau mới ghi được.
- Trình duyệt không cho ghi: báo lỗi, trận đi tiếp, không về sảnh.
- Lưu lúc đang chọn ấn: bản lưu trả đủ giờ chọn và giờ đi qua cổng.

## 7. Số chỉnh

`REST` (tầm bấm, độ cao, giờ bay tới, giờ thả), bảng `SPOTS` (chỗ thả từng sân), `LAND` (chỗ treo, chỗ đáp), bảng `T` trong `opening.ts` (giờ nhảy, khoảng cách giữa hai người, thời gian hiện tựa), `data/mo_man.json` (lời thoại), `rotorShape` trong `stage.ts` (độ to của máy bay), `PASS` (quãng đổi thời tiết).

## 8. Tiêu chí

- Thang của cả 11 sân ở chỗ trống, không che cổng, thân máy bay không cắm vào vách.
- Không lưu được khi đang đánh, khi đứng xa, khi là bot.
- Phim có đúng số người trong trận, với 1 tới 5 người; các câu nói không chồng lên nhau.
- Người kéo tời mặc áo cam, đồng đội giữ nguyên màu áo của mình.
- Qua cổng, mỗi 0,1 giây màu sương nhảy không quá 2 trên thang 255 ở bốn lối đã đo (1→2, 2→3, 4→5, 9→10).
