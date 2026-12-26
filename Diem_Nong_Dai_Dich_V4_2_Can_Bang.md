# Điểm Nóng · Đại Dịch V4.2 — Đề xuất cân bằng

Dùng sau V4 Balanced Bots và V4.1.1. File này chỉ ghi phần thay đổi. Luật nào không nhắc đến thì giữ theo V4.1.1.

**Trạng thái:** đề xuất tính từ thông số trong hai file trước, chưa đo trong game. Không coi bản này là đã cân bằng khi chưa có số liệu ở mục 6.

## 1. Chỉ thị cho Claude Code

- Sửa trực tiếp chế độ Đại Dịch hiện có. Không tạo chế độ thứ hai, không đổi chế độ khác.
- Mỗi mục M1–M13 có một cờ bật/tắt riêng. Tắt hết cờ thì game phải chạy đúng như V4.1.1. M14 là việc chỉnh map dựa trên số liệu, không có cờ.
- Khi một cờ bật, luật mới **ghi đè** luật cũ tương ứng. Không chạy song song hai luật.
- Mặc định chỉ bật **M1, M2, M4**. Các mục khác viết sẵn nhưng để tắt, bật dần theo mục 6.
- Máy chủ quyết định mọi kết quả. Bot và người dùng chung luật.
- Giữ nguyên 16 slot, 9 vòng, 20 giây chuẩn bị, 1 Boss + 2 Zombie ban đầu, một huyết thanh mỗi vòng, 60 hòm mỗi vòng đủ dài, 8 ngoại hình Zombie và 3 Hero.
- Các bù trừ phải hiện công khai trên HUD, không buff ngầm.

## 2. Vấn đề cần giải quyết

Hỏa lực dưới đây = số người × buff súng × phần sát thương Zombie còn nhận. I là số lần lây thành công trong vòng.

| I | Người / Zombie | Hỏa lực phe người | Hỏa lực trên mỗi Zombie |
|---:|---|---:|---:|
| 0 | 13 / 3 | 10,4 | 3,47 |
| 3 | 10 / 6 | 13,0 | 2,17 |
| 6 | 7 / 9 | 11,2 | 1,24 |
| 9 | 4 / 12 | 7,6 | 0,63 |

Áp lực lên mỗi Zombie giảm khoảng 5,5 lần từ I = 0 đến I = 9. Zombie khó lây người đầu tiên, nhưng sau đó dễ thắng dồn. Hướng sửa là giúp Zombie đầu vòng và hãm lại cuối vòng.

Bảng này là phép tính đơn giản. Nó chưa tính kỹ năng, huyết thanh, độ chính xác, địa hình và tiến hóa.

## 3. Tóm tắt thay đổi

"Có lợi cho" là hướng tác động dự kiến lên tỷ lệ thắng.

| Mã | Thay đổi | Có lợi cho | Độ tin cậy | Mặc định |
|---|---|---|---|---|
| M1 | Trần lực đẩy nhân với hệ số kháng | Zombie đầu vòng | Có cơ sở, cần kiểm tra | **Bật** |
| M2 | Chặn Lưỡi Kiếm chạy đến hết giờ | Zombie cuối vòng | Có cơ sở, cần kiểm tra | **Bật** |
| M3 | Giới hạn sát thương vây Hero | Người | Có cơ sở, cần kiểm tra | Tắt |
| M4 | Giới hạn số Zombie cùng chủng | Người | Khá chắc | **Bật** |
| M5 | Hồi sinh 3 / 5 / 7 giây | Zombie đầu vòng, người cuối vòng | Phải thử | Tắt |
| M6 | Chống bế tắc sau 45 giây | Zombie | Phải thử | Tắt |
| M7 | Giới hạn pha Hero 75 giây | Người | Phải thử | Tắt |
| M8 | +25% HP cho Hero duy nhất | Người | Phải thử | Tắt |
| M9 | Khóa lây lại 1,2 giây sau vỡ huyết thanh | Người | Phải thử | Tắt |
| M10 | Mốc tiến hóa thấp hơn, HP tăng ít hơn | Tùy số lượt lây | Phải thử | Tắt |
| M11 | Cân lại điểm Zombie | Không đổi trực tiếp | Khá chắc | Tắt |
| M12 | Bù điểm và luân phiên lượt làm Zombie | Không đổi trực tiếp | Khá chắc | Tắt |
| M13 | Giới hạn nhặt đạn | Zombie | Phải thử | Tắt |
| M14 | Sửa điểm thủ quá mạnh | Zombie | Chỉ làm khi có số liệu | Không có cờ |

## 4. Chi tiết

### M1. Trần lực đẩy
**Ghi đè:** V4.1.1 mục 2.1.

- **Vấn đề:** 13 người cùng bắn dễ làm lực đẩy chạm trần 0,35V, dù Zombie chỉ nhận 45%. Khi đó phần kháng đẩy gần như mất tác dụng.
- **Luật mới:** trần mỗi cửa sổ 0,25 giây = `0,35 × V × hệ số lực đẩy còn nhận`.

| I | Hệ số còn nhận | Trần mỗi cửa sổ |
|---|---:|---:|
| 0 | 45% | khoảng 0,16V |
| 1–2 | 70% | khoảng 0,25V |
| ≥ 3 | 100% | 0,35V |

- Nếu có cả kháng đội và kháng cá nhân, lấy hệ số còn nhận thấp hơn, không nhân chồng.
- Áp hệ số lên từng lực đẩy, gộp lại, rồi mới so với trần.

### M2. Lưỡi Kiếm và tốc độ pha Hero
**Ghi đè:** V4.1.1 mục 2.1, 2.3 và 4.2.

- **Vấn đề:** Lưỡi Kiếm chạy 115% V, trong khi pha Hero bỏ sàn tốc độ của Zombie. Hero có thể chỉ chạy đến hết giờ.
- Trong pha Hero, giữ sàn tốc độ mặt đất của Zombie ở **1,05V**. Vẫn tắt sàn bám đuổi và kháng đội.
- Lưỡi Kiếm chạy **105% V**. Khi chém trúng và gây HP thật, tăng lên **115% V trong 3 giây**. Trúng tiếp thì làm mới thời gian, không cộng dồn.
- Chém hụt, trúng tường hoặc trúng bảo hộ không kích hoạt.
- **Theo dõi:** ở 105%, Zombie không có kỹ năng tốc độ vẫn khó bắt Hero trên đường thẳng. Chúng cần cắt đường hoặc dùng kỹ năng.

### M3. Giới hạn sát thương vây Hero
**Ghi đè:** V4.1.1 mục 4.1.

- **Vấn đề:** bốn Zombie cào nhẹ cùng lúc hạ Hộ Vệ 12.000 HP trong khoảng 1,7 giây.
- Mỗi Hero nhận tối đa **2.400 sát thương từ Zombie thường trong 1 giây trượt**.
- Tính trần trước Thủ thế. Khi Thủ thế bật, 2.400 còn 1.200.
- Đòn vượt trần chỉ gây phần còn lại. Nếu đã hết trần, đòn gây 0 HP.
- **Boss không bị giới hạn** và không dùng chung trần với Zombie thường.
- Trong ví dụ bốn Zombie trên, Hộ Vệ trụ khoảng 4–5 giây nếu không né và không hồi HP.

### M4. Giới hạn số Zombie cùng chủng
**Bổ sung:** V4 mục 4 và V4.1.1 mục 1, 3.

- **Vấn đề:** bốn Hắc Vụ thay phiên có thể phủ khói liên tục. Nhiều Dược Thi có thể lây từ xa liên tục.

| Chủng | Tối đa cùng lúc |
|---|---:|
| Dược Thi | 2 |
| Hắc Vụ | 2 |
| Đột Biến, Thiết Giáp, Ẩn Ảnh, Vượn Dịch, Cuồng Thi | 3 mỗi chủng |
| Chúa Dịch | 1, theo luật Boss |

- Tính cả Zombie sống và đang chờ hồi sinh. Zombie bị loại thì trả lại suất.
- Tổng suất Zombie thường là 19, đủ cho mọi trường hợp 16 slot.
- Máy chủ giữ suất ngay khi chấp nhận lựa chọn. Hai người tranh suất cuối thì chỉ một người được.
- Chủng đã đầy hiện mờ kèm số lượng, ví dụ `2/2`. Nếu chủng mặc định đã đầy, máy chủ chọn chủng còn suất ít người dùng nhất.
- Không ép đổi chủng khi Zombie đang sống.

### M5. Hồi sinh theo giai đoạn
**Ghi đè:** thời gian 5 giây trong V4 và V4.1.1.

| Tình huống lúc Zombie bị hạ | Hồi sinh |
|---|---:|
| I = 0 | 3 giây |
| Có từ 10 Zombie sống hoặc chờ hồi sinh, tính cả con vừa bị hạ | 7 giây |
| Còn lại | 5 giây |

- Xét theo thứ tự trong bảng. Thời gian được chốt lúc bị hạ, không đổi giữa chừng.
- Zombie bị loại vĩnh viễn vẫn không hồi sinh.

### M6. Chống bế tắc
**Bổ sung:** V4.1.1 mục 2.1 và 3.

- Nếu đủ 45 giây ActiveRound mà I vẫn bằng 0, giảm hồi chiêu của mọi Zombie **30%**.
- Lúc kích hoạt, nhân thời gian hồi còn lại với 0,7 đúng một lần. Kỹ năng dùng sau đó có hồi chiêu bằng 70%.
- Tắt ngay sau lần lây đầu tiên. Lượt hồi đang chạy giữ nguyên, lượt mới dùng thời gian chuẩn.
- HUD cả hai phe báo: "Dịch bệnh bùng phát: kỹ năng Zombie hồi nhanh hơn".

### M7. Giới hạn pha Hero
**Ghi đè:** thời gian vòng cố định 180 giây.

- **Vấn đề:** nếu cửa sổ Hero mở ở giây 60, nhóm cuối phải trụ thêm 120 giây.
- Khi cửa sổ Hero mở, đặt thời gian còn lại bằng `min(thời gian còn lại, 75 giây)`.
- Chỉ áp dụng một lần mỗi vòng. Không kéo dài nếu còn dưới 75 giây.
- Kiểm tra hết giờ theo mốc kết thúc mới, không dùng cứng giây 180.
- Lịch hòm vẫn tính từ đầu ActiveRound. Hủy các đợt sau mốc kết thúc mới và dọn hòm khi hết vòng.
- HUD báo rõ khi đồng hồ được rút ngắn.

### M8. Hero duy nhất
**Bổ sung:** V4.1.1 mục 4.

- Nếu lúc mở cửa sổ chỉ có **1 người đủ điều kiện**, Hero người đó chọn được +25% HP tối đa.

| Hero | HP thường | HP khi là người duy nhất |
|---|---:|---:|
| Hộ Vệ | 12.000 | 15.000 |
| Lưỡi Kiếm | 10.000 | 12.500 |
| Lôi Kích | 11.000 | 13.750 |

- Chốt theo danh sách lúc mở cửa sổ. Không tăng HP khi đồng đội chết sau đó.

### M9. Khóa lây lại sau khi vỡ huyết thanh
**Ghi đè một phần:** V4.1.1 mục 4.1.

- **Vấn đề:** cùng một Zombie có thể cào lại sau 0,52 giây, nên huyết thanh có ít giá trị khi bị bám sát.
- Zombie vừa cào vỡ huyết thanh không thể cào lây **chính nạn nhân đó** trong **1,2 giây**.
- Zombie khác vẫn lây được ngay. Đây không phải bất tử.
- Khóa theo cặp ID Zombie và nạn nhân, giữ nguyên khi kết nối lại.
- Bom ký sinh vẫn dùng thời gian bảo vệ 8 giây hiện có.

### M10. Tiến hóa
**Ghi đè:** V4.1.1 mục 3.2, chỉ phần mốc và HP Zombie thường.

- **Vấn đề:** mỗi vòng có tối đa 13 lượt lây. Mốc 6 cần gần một nửa số đó.

| Cấp | Lượt lây cá nhân | HP Zombie thường | HP Boss |
|---:|---:|---:|---:|
| 1 | 0 | 100% | 100% |
| 2 | 1 | 120% | 110% |
| 3 | 3 | 140% | 120% |
| 4 | 5 | 160% | 130% |

- Boss dùng mốc lây mới nhưng giữ hệ số HP cũ.

### M11. Điểm Zombie
**Ghi đè:** các dòng tương ứng ở V4.1.1 mục 6.

- **Vấn đề:** ví dụ người thường trong V4.1.1 được 21 điểm một vòng. Zombie lây 3 người rồi thắng chỉ được 4.

| Sự kiện | V4.1.1 | V4.2 |
|---|---:|---:|
| Lây thành công | +1 | **+4** |
| Phá huyết thanh bằng cào hoặc ký sinh | 0 | **+1** |
| Hạ Hero | +3 | **+5** |
| Phe Zombie thắng | +1 | **+3** |

- Với cùng ví dụ, Zombie được 15 điểm, hoặc 18 nếu tự phá cả ba huyết thanh.
- Mỗi huyết thanh chỉ cho điểm một lần. Phá huyết thanh không tăng tiến hóa hoặc I.
- Giữ nguyên điểm người thường và Hero.

### M12. Lượt làm Zombie ban đầu
**Bổ sung:** luật chọn Zombie ở V4 mục 2 và điểm ở V4.1.1 mục 6.

- **Vấn đề:** 9 vòng có 27 suất cho 16 người. Khi chia đều nhất, 11 người làm 2 lần và 5 người làm 1 lần.
- Ưu tiên người ít lượt nhất, rồi dùng seed để phá hòa.
- Không chọn một người làm Zombie ban đầu hai vòng liên tiếp.
- Không để ai làm Boss lần hai khi còn người hợp lệ chưa làm Boss.
- Cộng **2 điểm bù** mỗi lần bị chọn, đúng một lần mỗi vòng. Bị lây trong vòng không được bù.
- Bot lấp slot kế thừa lịch sử lượt của slot đó.

### M13. Nhặt đạn
**Ghi đè một phần:** V4.1.1 mục 5.1.

- **Vấn đề:** vẫn có 10 hòm mỗi đợt khi chỉ còn ít người, nên đạn gần như vô hạn.
- Giữ 10 hòm × 6 đợt.
- Mỗi người chỉ nhặt **1 hòm mỗi đợt**.
- Mỗi hòm cộng **60% mức dự trữ tối đa** cho cả súng chính và phụ, không vượt trần.
- Không đổi số viên trong băng. Đạn đã đầy cả hai thì không mất hòm hoặc lượt nhặt.
- HUD ẩn chỉ đường tới hòm của đợt mà người chơi đã nhặt.

### M14. Điểm thủ quá mạnh
- Chỉ sửa khi số liệu cho thấy một vị trí có tỷ lệ sống cao bất thường.
- Ngưỡng gợi ý để xem xét: cao hơn trung bình toàn map ít nhất 20 điểm phần trăm, lặp lại trên cả seed cũ và seed mới.
- Thêm cửa phá được hoặc lối vòng tại đúng vị trí đó. Không dựng lại map.
- Không tăng HP Zombie để bù cho lỗi địa hình.

## 5. Cấu hình tham chiếu

Ánh xạ vào cấu hình thật của dự án, giữ nguyên ID hiện có.

```json
{
  "version": "4.2",
  "flags": {
    "M1_scaledPushCap": true,
    "M2_heroPhaseSpeed": true,
    "M3_heroSwarmCap": false,
    "M4_speciesLimit": true,
    "M5_stagedRespawn": false,
    "M6_antiStall": false,
    "M7_heroPhaseLimit": false,
    "M8_soloHeroHp": false,
    "M9_serumReinfectLock": false,
    "M10_evolution": false,
    "M11_zombiePoints": false,
    "M12_zombieRotation": false,
    "M13_ammoLimit": false
  },
  "M1": { "basePushCapV": 0.35, "windowMs": 250, "multiplyByPushTaken": true },
  "M2": {
    "zombieFloorHeroPhaseV": 1.05,
    "luoiKiemBaseV": 1.05,
    "luoiKiemOnHitV": 1.15,
    "onHitMs": 3000
  },
  "M3": { "normalZombieDamageCap": 2400, "windowMs": 1000, "applyBeforeHeroReduction": true, "affectsBoss": false },
  "M4": {
    "limits": {
      "Dược Thi": 2,
      "Hắc Vụ": 2,
      "Đột Biến": 3,
      "Thiết Giáp": 3,
      "Ẩn Ảnh": 3,
      "Vượn Dịch": 3,
      "Cuồng Thi": 3
    }
  },
  "M5": { "noInfectionSec": 3, "defaultSec": 5, "largeSwarmSec": 7, "largeSwarmCount": 10 },
  "M6": { "afterSec": 45, "cooldownMultiplier": 0.7 },
  "M7": { "maxRemainingSec": 75 },
  "M8": { "eligibleCount": 1, "hpMultiplier": 1.25 },
  "M9": { "samePairLockMs": 1200 },
  "M10": {
    "levelThresholds": [0, 1, 3, 5],
    "normalHpScale": [1, 1.2, 1.4, 1.6],
    "bossHpScale": [1, 1.1, 1.2, 1.3]
  },
  "M11": { "infect": 4, "breakSerum": 1, "killHero": 5, "zombieWin": 3 },
  "M12": { "initialZombieBonus": 2, "allowConsecutiveRounds": false },
  "M13": { "cratesPerPlayerPerWave": 1, "reserveRefillRatio": 0.6 }
}
```

## 6. Thứ tự thử

Không bật tất cả cùng lúc. M3, M7, M8, M9 và mốc hồi sinh 7 giây của M5 đều có lợi cho phe người. Cộng lại có thể làm người thắng quá nhiều.

1. **Đo gốc:** tắt mọi cờ, chạy V4.1.1 và lưu bộ seed.
2. **Bước một:** bật M1, M2, M4. Chạy lại cùng bộ seed. Nếu kết quả lệch bất thường, thử từng cờ riêng.
3. **Điểm và luân phiên:** bật M11, M12, rồi so điểm trung bình khi làm người và khi làm Zombie.
4. **Chỉ sửa tiếp theo số liệu:**

| Dấu hiệu | Thử theo thứ tự |
|---|---|
| Lây đầu tiên quá chậm | M6, rồi mốc 3 giây của M5 |
| Hero chết quá nhanh | M3. Chưa bật M7 và M8 |
| Hero duy nhất gần như luôn thua | M8, sau khi đã thử M3 |
| Pha Hero mở sớm và người luôn thua | M7 |
| Vỡ huyết thanh xong bị lây ngay | M9 |
| Zombie thắng dồn khi đã đông | Mốc 7 giây của M5 |
| Tiến hóa hiếm khi lên cấp hoặc chênh lệch quá lớn | M10 |
| Người trụ lâu nhờ đạn | M13 |
| Một vị trí gần như không thể phá | M14 |
| Người thắng quá nhiều | Không bật thêm M3, M7, M8, M9 |

5. Mỗi lần chỉ đổi một nhóm. Xác nhận lại bằng seed mới.
6. Quay lại bản trước nếu thay đổi làm kết quả xa mục tiêu hơn.

Muốn thử riêng một mốc của M5, đặt hai mốc còn lại về 5 giây.

### Mục tiêu thử nghiệm

| Chỉ số | Mục tiêu |
|---|---|
| Tỷ lệ thắng mỗi phe, không tính hòa | 45–55% |
| Hòa | dưới 2% |
| Lây đầu tiên | giây 20–40 |
| Mở cửa sổ Hero | giây 100–140 |

- Báo thêm tỷ lệ thắng theo số Hero, thời gian sống của Hero, số vòng chưa có ai bị lây và số vòng kết thúc sớm.
- Tỷ lệ 50/50 vẫn có thể che việc nhiều vòng kết thúc quá sớm, nên không chỉ xem tỷ lệ thắng.
- Bot giúp tìm lỗi và độ lệch lớn. Chỉ kết luận cân bằng sau khi có trận với người thật.

## 7. Kiểm thử

| Mục | Thao tác | Điều kiện đạt |
|---|---|---|
| Cờ | Tắt M1–M13 | Kết quả đúng luật V4.1.1, chế độ khác không đổi |
| M1 | Bắn dồn khi I = 0, 1, 3 | Trần khoảng 0,16V / 0,25V / 0,35V, không nhân chồng kháng cá nhân |
| M2 | Lưỡi Kiếm chạy, chém hụt rồi chém trúng | 105%, vẫn 105%, sau đó 115% đúng 3 giây. Sàn Zombie 1,05V |
| M3 | Bốn Zombie thường và Boss cùng đánh Hero | Zombie thường tối đa 2.400 trong mọi khoảng 1 giây. Sát thương Boss tính đủ |
| M4 | Hai người chọn suất Hắc Vụ cuối trong cùng tick | Một người được, người kia phải chọn chủng khác. Không vượt giới hạn |
| M5 | Hạ Zombie khi I = 0, giữa vòng, và khi có 10 Zombie | Hồi sinh sau 3 / 5 / 7 giây. Hero kết liễu thì không hồi sinh |
| M6 | Để I = 0 tới giây 45 rồi lây một người | Giảm 30% đúng một lần, tắt sau lần lây đầu |
| M7 | Mở Hero khi còn 120 giây và khi còn 40 giây | Còn 75 giây ở ca đầu, giữ 40 giây ở ca sau. Không sót hòm |
| M8 | Mở cửa sổ với 1 người, rồi với 2 người | Chỉ ca đầu có +25% HP |
| M9 | Cùng Zombie đánh lại sau 0,52 giây, Zombie khác cùng đánh | Con đầu không lây được trước 1,2 giây, con khác lây được |
| M10 | Lây 1, 3 và 5 người | Lên cấp 2, 3 và 4 với HP đúng bảng |
| M11 | Phá 3 huyết thanh, lây 3 người, thắng | Đúng 18 điểm. Gửi lại sự kiện không cộng thêm |
| M12 | Chạy đủ 9 vòng với 16 slot cố định | 11 slot làm 2 lần, 5 slot làm 1 lần, không liên tiếp. Mỗi lần được bù 2 điểm |
| M13 | Một người chạm hai hòm cùng đợt | Chỉ nhận hòm đầu, dự trữ cộng 60% và không vượt trần |
| Kết nối lại | Thoát rồi vào lại khi M3, M5, M6, M7, M9 đang chạy | Mốc thời gian giữ nguyên, không hồi HP hoặc làm mới kỹ năng |

## 8. Bàn giao

Claude Code cần báo:

- File đã sửa, lệnh đã chạy và cách bật/tắt từng cờ.
- Kết quả từng ca kiểm thử, seed lỗi và phần chưa kiểm chứng.
- Bảng trước/sau trên cùng bộ seed, kèm số vòng và khoảng tin cậy 95%.
- Các cờ đề nghị giữ, tắt hoặc chỉnh, kèm số liệu làm căn cứ.

Không báo "đã cân bằng" chỉ vì build thành công hoặc bot đạt tỷ lệ 50/50.
