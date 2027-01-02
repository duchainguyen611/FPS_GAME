# Vượt ải · Việc riêng từng ải

> Yêu cầu của người dùng (2026-12-28): "sáng tạo mỗi map 1 gameplay vừa bắn quái vừa có thể làm gì làm gì".
> Mã: `src/game/vucDa/side.ts` (luật), `sideTypes.ts` (hợp đồng dữ liệu), bảng số `SIDE` trong `config.ts`, test `tests/vucDa/side.test.ts`, đo độ khó `scripts/vuc-da-side-sim.mjs`.

## 1. Tổng quan

Mỗi ải có một trò chỉ ải đó có, làm được trong lúc đánh năm hiệp (không bắt buộc) và là đòn kết liễu trong trận boss (mục 2b). Làm xong thì hại hoặc cản quái, cả đội được thưởng, nghỉ một lúc rồi làm lại được. Mười hai ải là mười hai động tác khác nhau: vác, kéo cần, bắn van, dọn ray, dụ quái, kéo bễ, canh bẫy, rọi gương, chạy đua, bắn đồ treo, bắn nối, nhớ thứ tự.

## 2. Luật

Luật chung:

- Chạy trong cả năm hiệp. Giữa hai hiệp thì tạm dừng: tiến độ giữ nguyên, lượt đang bấm giờ bị bỏ. Hết hiệp cuối thì cất hết, vào trận boss thì bày lại từ đầu (mục 2b).
- Không đụng số quái, máu quái và năm việc của hiệp. Riêng sân 13, toa lao thêm vài mét nhưng không vượt mốc của hiệp.
- Không gây hại cho người. Không ăn lên quái còn trong hang và Hộ vệ đang rút.
- Xong việc: cả đội nhận 25% kho đạn gốc, 25 máu và súng mạnh hơn 15% trong 15 giây (người dùng chốt 2026-12-30, trước đó chỉ 5 máu và không tăng sát thương). Phần mạnh hơn không nhân vào đòn của việc riêng, không cộng dồn, về trạm thì hết. HUD ghi rõ số nhận được và đếm lùi.
- Trước khi làm: trong thẻ có dòng "Hoàn thành: …" ghi đòn đánh quái và phần thưởng của đúng việc đó, hiện suốt lúc việc làm được; ẩn khi đang bấm giờ, đang nghỉ và giữa hai hiệp. Mỗi người có góp được cộng một lần điểm mục tiêu.
- Bot làm được mọi việc, người chơi không bắt buộc phải làm (người dùng 2027-01-02). Mỗi lúc một bot nhận việc, sau 10 giây đầu hiệp, nghỉ 14 giây giữa hai lượt; riêng đá chắn ray thì bắn ngay. Bot chưa nhận việc thì đạn lạc hay chạy ngang qua không tính. Người thật bước vào bệ gương thì bot nhường.

| Sân | Việc | Cách làm | Kết quả |
|---|---|---|---|
| 1 | Cân than | Quái gục rơi sọt (nằm đất tối đa 4). Chạy qua là vác một sọt, chậm 12%. Đem đủ 5 sọt lên cân | Sóng 14 m quanh cân; đạn thưởng 50% thay vì 25% |
| 2 | Lật toa | Giữ F 2 giây ở một trong hai cần | Than đè dải 16 × 5 m trước toa đó |
| 3 | Xả van | Bắn vỡ van | Vòi nước 17 m quét 63° trong 3,2 giây, đẩy lùi và làm chậm |
| 13 | Dọn ray | Bắn vỡ 3 đá trước toa | Mỗi đá toa lao 4 m, đá cuối 7 m, tông quái trên ray |
| 6 | Gom hồn | Hạ 6 quái trong 6,5 m quanh bia đang sáng (Hộ vệ tính 3) | Sóng hồn 13 m; lượt sau sáng bia khác |
| 7 | Kéo bễ lò | Giữ F đủ 5 nhịp 1 giây, hai người hai bễ thì nhanh gấp đôi. Nhịp cuối kéo ở bễ nào thì xỉ chảy phía đó | Rãnh xỉ rộng 3,4 m chảy từ bễ tới vách rồi rẽ dọc vách, chắn cả hai miệng hang bên đó, cháy 9 giây |
| 8 | Bẫy trúc | Bắn đứt dây lúc quái trong 3,4 m; đủ 6 con dính bẫy | Mỗi bẫy tự hại và choáng; dây căng lại sau 18 giây |
| 9 | Gương trăng | Đứng vào bệ, nhìn đâu rọi đó; đủ 24 nhịp trúng | Rọi quái nào quái đó bỏng và chậm; gương sáng được 8 giây, nạp lại 16 giây |
| 10 | Đua vòng lửa | Chạm mốc 1, qua đủ 5 mốc trong 17 giây; đồng đội chạy nối được | 10 giây chạy nhanh 12%, nạp đạn nhanh 1,3 lần |
| 11 | Nhũ băng | Bắn rơi, sau 0,5 giây chạm đất; đủ 3 lần trúng quái | Đóng băng 1,6 giây trong 3,4 m; nhũ mọc lại sau 22 giây |
| 12 | Nối sét | Bắn đủ 3 cuộn dây trong 6 giây | Sét giật mọi quái trong tam giác ba cuộn, nới 2,5 m |
| 5 | Trống đồng | Bốn trống nháy theo thứ tự, bắn lại đúng thứ tự trong 10 giây | Choáng cả sân 2 giây |

## 2b. Trong trận boss: điểm yếu để bào máu, nhiệm vụ để kết liễu

Người dùng 2027-01-01: "tôi muốn làm sao mà vừa dựa vào điểm yếu vừa dựa vào nhiệm vụ để chiến thắng", đã duyệt cách dưới đây. Thay cho luật cũ (mỗi hình thái làm một lần, mỗi lượt boss mất tới 3% máu).

- **Từ đầy máu tới 9%** (`SIDE.fin.at`): chỉ phá giáp rồi bắn điểm yếu như cũ. Nhiệm vụ chưa mở, món đồ tắt; thẻ nhiệm vụ còn một dòng "Kết liễu khi boss còn 9% máu".
- **Còn 9% máu, boss hoá điên**: đạn không trừ máu nữa, các bước phá giáp tắt, đồng đội đã bị loại trở lại. Boss nghỉ giữa hai đòn ngắn hơn một phần tư; sát thương và giờ báo đòn giữ nguyên. Bốc lửa, thanh máu đổi sang màu ngọc.
- **Làm xong nhiệm vụ của ải là đòn kết liễu**: đòn bay tới chỗ boss, boss đứng đâu cũng trúng và gục. Hỏng lượt thì làm lại sau 1,2 giây, boss không hồi máu.
- Quái con vẫn ra. Số phải làm giữ nguyên ở ải 1 (5 sọt) và ải 5 (6 hồn).
- Hai bot cùng làm việc kết liễu, bắt đầu sau 3 giây để người chơi kịp đọc; số còn lại giữ chân quái (người dùng 2027-01-02). Không còn người chơi nào đứng thì bot làm ngay.
- Trong hiệp quái nhỏ, nhiệm vụ vẫn theo mục 2, không đổi.

| Việc | Lúc kết liễu khác hiệp quái ở chỗ |
|---|---|
| Lật toa | Phải lật cả hai toa |
| Xả van | Vỡ cả hai van; van dày gấp 4 |
| Dọn ray | Đá dày gấp 2,5; vỡ đá cuối thì toa bật khỏi ray lao vào boss |
| Gom hồn | Vòng gom rộng gấp đôi (13 m) |
| Bẫy trúc | Bắn đứt cả bốn dây, không cần quái dính bẫy |
| Đua vòng lửa | Cổng mốc nằm dưới đất trong lúc đánh thường, trồi lên khi boss hoá điên |
| Nhũ băng | Bắn rơi cả bốn, không cần trúng quái |
| Nối sét | Cuộn dây dày gấp đôi |
| Trống hiệu | Hạn 20 giây thay vì 10 |

- Việc có bấm giờ (đua, nối sét, trống): mỗi lần lỡ hạn thì lượt sau thêm 30% thời gian, nhiều nhất gấp đôi.
- Boss đi lại, lao và gục đều tránh món đồ, toa than và cổng mốc (`SIDE.solid`, `SIDE.gate`). Sọt than dưới chân boss thì dạt ra mép thân. Đo bằng `scripts/vuot-ai-xuyen-viec.mjs`; `TAT=1` bỏ vật cản để thử lại chính công cụ.
- Quái con trong trận boss: mỗi hình thái một đợt đầu đông (9, 10, 9 suất), nhiều nhất 8 con cùng sống; còn từ 3 con trở xuống thì sau 5 giây ra thêm một đợt, lặp lại. Đông gấp đôi trước nên từng con yếu hơn: 50% máu, 45% sát thương (`RULES.spawn.weak`), không tính Hộ vệ.

## 3. Công thức và số

`máu mất = máu tối đa của con quái × phần trăm của việc`, tính theo máu tối đa nên không lệch khi quái mạnh lên theo sức đội.

| Việc | Quái thường | Hộ vệ | Choáng (giây) | Chậm | Nghỉ (giây) |
|---|---|---|---|---|---|
| Cân than | 40% | 12% | 1,2 | – | 34 |
| Lật toa | 45% | 12% | 1,5 | – | 32 |
| Xả van | 25% | 8% | – | còn 45%, 4 giây | 34 |
| Dọn ray | 55% | 15% | 1 | – | 20 |
| Gom hồn | 30% | 10% | 0,8 | – | 36 |
| Kéo bễ lò | 6% mỗi 0,5 giây | 2% mỗi 0,5 giây | – | còn 50% | 38 |
| Bẫy trúc | 30% | 10% | 1,2 | – | 30 |
| Gương trăng | 4% mỗi 0,5 giây | 1% mỗi 0,5 giây | – | còn 50% | 36 |
| Đua vòng lửa | – | – | – | – | 60 |
| Nhũ băng | 35% | 11% | 1,6 | còn 50%, 5 giây | 24 |
| Nối sét | 40% | 12% | 1,2 | – | 38 |
| Trống đồng | 30% | 9% | 2 | – | 42 |

Hộ vệ không bị choáng và chỉ chậm bằng nửa mức trên; máu Hộ vệ vẫn dừng ở ngưỡng rút lui như khi trúng đạn. Hỏng lượt thì nghỉ 4 giây. Mọi số chỉnh ở `SIDE`.

## 4. Trường hợp biên

- Người vác sọt gục: sọt rơi tại chỗ, ai nhặt cũng được.
- Không ai bắn đá trên ray: toa đẩy tới thì khựng, đá tự vỡ sau 4 giây đẩy. Đá không bao giờ nằm trong 3 m quanh mốc của hiệp.
- Hiệp 4 và 5 toa đã vào mốc: đá vỡ thì toa lao ra tông quái rồi tự lùi về chỗ cũ.
- Đua: hết giờ mà mới chạm mốc 1 thì coi như chạy ngang qua, về đầu lặng lẽ, không báo hỏng và không nghỉ.
- Trống: tiếng đầu bắn lệch thì bỏ qua, từ tiếng thứ hai sai mới hỏng lượt. Không ai đánh trong 12 giây thì nháy lại đúng thứ tự cũ.
- Hai đoạn rãnh xỉ giao nhau ở góc: mỗi nhịp một con quái chỉ bỏng một lần.
- Bỏ kéo bễ 4 giây thì mỗi giây nguội một nhịp; giờ nghỉ giữa hai hiệp không tính.
- Lưu game ở thang dây rồi vào lại: tiến độ và người đang vác còn nguyên. Lượt lưu từ trước khi có việc riêng thì hiệp sau mới bày.
- Chơi online: máy chủ phòng chạy luật; máy khách dựng lại đủ từ một gói (`net().si`).

## 5. Tiêu chí

- Mỗi sân đúng một việc. Mọi món đứng được, tới được, cách vật che ít nhất 0,8 m, cách miệng hang ít nhất 3 m, không chồng máy, thùng đạn hay chỗ boss.
- Từng việc: bắt đầu, làm, xong, nghỉ rồi làm lại được; hỏng lượt thì về đầu.
- Trong trận boss: đạn không bao giờ hạ được boss dưới 9% máu; việc của ải nào cũng kết liễu được boss của ải đó; thân boss không đi xuyên món đồ; giờ mở giáp không chậm đi vì các món.
- Không ai làm việc riêng thì hiệp vẫn qua bình thường, sân 13 vẫn tới đủ ba mốc.
- Người chơi làm việc riêng đều tay thì được lợi vừa phải, không làm trận dễ hẳn: tỉ lệ thua không giảm quá sai số so với tắt việc riêng. Ải 9 chưa đạt, xem mục 6.

## 6. Số đo độ khó (2026-12-28)

Cách đo: mức Thường, chỉ phần năm hiệp, năm người, đúng thứ tự ải, mỗi người đã nhận đủ kỹ năng của các ải trước. Một trong năm bot đóng vai người chơi và làm việc riêng ngay khi hết nghỉ; bên đối chứng tắt việc riêng, cùng seed. Hiệu tính theo từng cặp, ± là khoảng tin cậy 95%, dấu * là ngoài sai số. Seed đo cuối (từ 91) khác seed dùng để chọn số lần đầu (1 đến 90); riêng ải 9 chọn giờ nghỉ trên seed 91–270 rồi mới thêm 271–360.

| Ải | Sân | Việc | Số cặp | Thua % tắt / có | Hiệu | Gục mỗi ải tắt / có | Hiệu | Máu mất, hiệu % | Giây, hiệu | Xong mỗi ải |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | Cân than | 90 | 4 / 1 | −3 ± 5 | 0,8 / 0,4 | −0,3 ± 0,4 | −4 ± 8 | −1 ± 2 | 1,9 |
| 2 | 2 | Lật toa | 90 | 0 / 0 | 0 | 0,1 / 0,0 | −0,1 ± 0,1 | −20 ± 17* | −3 ± 2* | 2,0 |
| 3 | 3 | Xả van | 90 | 0 / 0 | 0 | 0,2 / 0,1 | −0,1 ± 0,1 | −11 ± 10* | −2 ± 2 | 2,8 |
| 4 | 13 | Dọn ray | 90 | 0 / 0 | 0 | 0,0 / 0,0 | 0,0 ± 0,1 | +16 ± 14* | +6 ± 2* | 3,1 |
| 5 | 6 | Gom hồn | 90 | 2 / 1 | −1 ± 4 | 0,7 / 0,4 | −0,3 ± 0,4 | −14 ± 10* | −6 ± 3* | 1,7 |
| 6 | 7 | Kéo bễ lò | 90 | 0 / 0 | 0 | 0,0 / 0,0 | 0,0 | +5 ± 11 | −3 ± 2* | 3,8 |
| 7 | 8 | Bẫy trúc | 90 | 3 / 6 | +2 ± 6 | 1,3 / 1,3 | −0,1 ± 0,5 | +1 ± 6 | −1 ± 3 | 1,0 |
| 8 | 9 | Gương trăng | 90 | 20 / 20 | 0 ± 12 | 3,4 / 2,8 | −0,6 ± 0,7 | −7 ± 7* | −10 ± 4* | 1,9 |
| 9 | 10 | Đua vòng lửa | 270 | 14 / 8 | −6 ± 5* | 3,9 / 2,7 | −1,2 ± 0,4* | −5 ± 3* | +8 ± 3* | 3,3 |
| 10 | 11 | Nhũ băng | 90 | 23 / 22 | −1 ± 11 | 3,4 / 3,1 | −0,3 ± 0,7 | −8 ± 6* | −3 ± 7 | 1,7 |
| 11 | 12 | Nối sét | 90 | 1 / 0 | −1 ± 2 | 0,3 / 0,1 | −0,2 ± 0,2 | −9 ± 9 | −4 ± 3* | 4,4 |
| 12 | 5 | Trống đồng | 90 | 0 / 0 | 0 | 0,4 / 0,2 | −0,2 ± 0,2 | −23 ± 9* | −9 ± 3* | 3,7 |

- Trước khi chỉnh, bộ số đầu (thưởng 15 máu) làm ải 7, 8, 9, 10 dễ hẳn: thua giảm 6, 17, 11, 17 điểm phần trăm, đều ngoài sai số (90 cặp mỗi ải).
- Ải 9 vẫn dễ hơn khi đua đều. Bỏ sạch thưởng của việc đua thì số lần gục vẫn giảm 0,8 ± 0,5 (180 cặp), nên một phần lợi có sẵn khi có người chạy vòng quanh sân; đoán là do quái bị kéo theo, chưa đo riêng. Nghỉ đã kéo từ 32 lên 60 giây.
- Ải 1 đến 6, 11, 12 hiếm khi thua ở mức Thường nên tỉ lệ thua ở đó không nói lên nhiều; nhìn số lần gục và máu mất.
- Người chơi giả ngắm và né như bot, luôn biết lúc nào nên làm việc riêng. Người thật có thể lệch khỏi các số này; chưa có số của người thật.
- Bảng trên đo với thưởng cũ (5 máu, không tăng sát thương). Thưởng mới 2026-12-30 (25 máu, súng +15% trong 15 giây), người chơi giả làm việc đều tay, so với thưởng cũ trên cùng trận: Thường 240 cặp, gục 0,58 / 0,58 (0,00 ± 0,18), máu mất +14 ± 41; Khó 252 cặp, gục −0,17 ± 0,25, máu mất −53 ± 40*, thua +1 ± 2 điểm phần trăm. Cả lượt 12 ải có boss, đội bot, 42 lượt mỗi bên: Thường 48% cũ, 52% mới; Khó 43% cũ, 48% mới; hiệu +5 ± 16 và +5 ± 18, chưa thấy khác biệt. Mức Dễ chưa đo lại.
- Bản đo cũ trong tài liệu này (216 lượt, thua 55 và 56) sai cách: đánh ải không đúng tầng và đội không có kỹ năng, nên đã bỏ.
