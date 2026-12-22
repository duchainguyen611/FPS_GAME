# Chế độ Vua súng

Đấu đơn: ai cũng là địch. Người chơi hạ địch để đi qua 8 nhóm vũ khí. Ai đủ 5 mạng ở cấp Knife trước thì thắng.

Các mục có dấu (*) là đề xuất khi viết tài liệu, chưa được chốt.

## 1. Thông số chính

| Thông số | Giá trị |
|---|---|
| Kiểu chơi | Đấu đơn, không có đồng đội |
| Số cấp | 8 |
| Số mạng mỗi cấp | 5 (tổng 40 mạng) |
| Thời gian trận | Tối đa 10 phút |
| Thời gian chọn súng | 3 giây |
| Tụt cấp | Không, kể cả khi bị dao chém |
| Số người mỗi phòng | Chưa chốt, HUD đang vẽ cho 6 người |

## 2. Các cấp vũ khí

| Cấp | Nhóm | Vũ khí |
|---|---|---|
| 1 | Rifle | AK-47, M4A1-S, các rifle khác và rifle ẩn |
| 2 | MG | Các súng máy và MG ẩn |
| 3 | Sniper | Các súng ngắm và sniper ẩn |
| 4 | SMG | Các tiểu liên và SMG ẩn |
| 5 | Shotgun | Các shotgun và shotgun ẩn |
| 6 | Pistol | Các súng lục và pistol ẩn |
| 7 | Grenade | Lựu đạn, có dao để tự vệ |
| 8 | Knife | Chỉ có dao |

- Mỗi mạng hợp lệ tính là 1. Không có mạng nào được nhân đôi.
- Mạng phải được hạ bằng vũ khí của cấp hiện tại. Ở cấp Grenade, hạ bằng dao không được tính.
- Tự sát không được tính mạng và không bị trừ mạng. (*)
- Mạng dư khi lên cấp không chuyển sang cấp sau. (*)
- Không nhặt súng rơi và không mua súng.

### Súng ẩn

- Là những khẩu game bình thường không có nhưng dữ liệu vẫn còn.
- Trận nào cũng chọn được, không mở ngẫu nhiên.
- Chỉ dùng trong Vua súng, các chế độ khác giữ nguyên.
- Trước khi đưa vào, kiểm tra từng khẩu: model, hoạt ảnh, âm thanh, icon, sát thương, số đạn.

## 3. Chọn súng

| Tình huống | Trong 3 giây | Nếu không chọn |
|---|---|---|
| Khi chết | Chọn lại một khẩu trong nhóm hiện tại | Giữ khẩu đang dùng |
| Khi lên cấp lúc còn sống | Vẫn cầm súng cũ và chọn khẩu ở nhóm mới | Nhận khẩu đầu tiên của nhóm mới |

- Bảng chọn hiện mọi khẩu trong nhóm và đánh dấu sẵn khẩu đang dùng.
- Chọn bằng phím số hoặc bấm chuột.
- Cấp Grenade và Knife không có bảng chọn.
- Nếu đang mở bảng lên cấp mà bị giết, bảng chọn mở lại đủ 3 giây với nhóm mới. (*)
- Mạng hạ bằng súng cũ trong lúc chọn không được tính cho cấp mới. (*)

## 4. Hồi sinh

- Hồi sinh sau 3 giây, ở điểm xa những người chơi khác nhất.
- Bất tử 1,5 giây và mất ngay khi tấn công.
- Trong 2 phút cuối, hồi sinh gần như ngay lập tức với khẩu cũ. Bảng chọn vẫn mở đủ 3 giây, chọn xong mới đổi súng.

## 5. Thưởng và cân bằng

| Điều kiện | Tác dụng |
|---|---|
| Lên cấp | Hồi 30 máu, đầy đạn |
| 3 mạng liên tiếp không chết | Chạy nhanh hơn trong 5 giây |
| Hạ đúng người vừa giết mình | Hồi 30 máu (*) |
| Đang ở cấp Knife | Chạy nhanh hơn 15% |
| Đang ở cấp Grenade | Lựu đạn hồi sau 1,5 giây |
| Một quả lựu đạn hạ từ 2 người | Lựu đạn hồi ngay |

Máu không vượt quá mức tối đa. Khi nhiều tác dụng tăng tốc trùng nhau, chỉ lấy mức cao nhất. (*)

## 6. Diễn biến trận đấu

| Thời điểm | Diễn biến |
|---|---|
| 0:00 | Bắt đầu, tất cả ở cấp Rifle và chọn súng |
| 2:55 | Báo trước sự kiện 1, đếm ngược 5 giây |
| 3:00 đến 3:30 | Sự kiện đặc biệt 1 |
| 5:55 | Báo trước sự kiện 2, đếm ngược 5 giây |
| 6:00 đến 6:30 | Sự kiện đặc biệt 2 |
| 8:00 | Phút cuối điên cuồng: hồi sinh nhanh, nhạc dồn dập |
| 10:00 | Hết giờ, xét người thắng |

Đây là thời gian đã trôi qua. Đồng hồ trên HUD đếm ngược từ 10:00.

## 7. Sự kiện đặc biệt

Mỗi trận luôn có 2 sự kiện, mỗi sự kiện 30 giây, bốc ngẫu nhiên 2 trong 5 loại và không trùng nhau.

| Sự kiện | Tác dụng |
|---|---|
| Trọng lực thấp | Nhảy cao, rơi chậm |
| Chỉ headshot | Đạn chỉ gây sát thương khi trúng đầu. Lựu đạn và dao vẫn bình thường |
| Tốc độ | Cả phòng chạy nhanh hơn |
| Hút máu | Hồi máu bằng 50% sát thương gây ra. Tự gây sát thương không được hồi |
| Lộ diện | Cả phòng thấy viền sáng của nhau xuyên tường |

## 8. Cách thắng

1. Ai đủ 5 mạng ở cấp Knife trước thì thắng ngay.
2. Hết 10 phút, ai ở cấp cao nhất thì thắng.
3. Nếu bằng cấp, ai có nhiều mạng hơn ở cấp hiện tại thì thắng.
4. Nếu vẫn bằng, hai người dẫn đầu đấu dao 1 chọi 1, cả phòng xem. Ai hạ được đối thủ trước thì thắng.

Nếu từ 3 người trở lên bằng nhau, tất cả cùng vào trận đấu dao và người sống sót cuối cùng thắng. (*)

## 9. Thông báo và hiệu ứng

- **Lên cấp:** súng cũ tan biến, súng mới hiện ra, mỗi nhóm có âm thanh riêng.
- **Có người lên cấp dao:** còi, đổi nhạc, hiện "X đã tới cấp DAO!". Không lộ vị trí của người đó.
- **Mạng quyết định:** cảnh báo cả phòng khi có người còn thiếu 1 mạng để thắng. Cú hạ cuối được chiếu chậm.
- **Bám đuổi:** báo khi bị người khác vượt, hoặc khi chỉ còn kém người dẫn đầu 1 mạng.
- **Khắc tinh:** ai giết bạn 3 lần liên tiếp thì bị đánh dấu trên màn hình của bạn, chỉ khi bạn nhìn thấy họ. Hạ được thì có âm thanh và huy hiệu riêng.
- **Mạng đẹp:** huy hiệu khi hạ xuyên tường, khi đang nhảy, hoặc bằng sniper không bật ngắm. Chỉ để khoe.
- **Bình luận viên:** đọc hai mạng, ba mạng, lên cấp và chuỗi hạ gục.
- **Cuối trận:** chiếu lại cú hạ cuối và trao danh hiệu "Vua dao", "Thánh lựu đạn", "Lên cấp nhanh nhất".

## 10. HUD

Bản vẽ: https://claude.ai/artifact/K1Qzo9cKfpv3uSB49ds43t (hiện chỉ chủ sở hữu xem được, muốn người khác xem thì cần chia sẻ)

| Vị trí | Nội dung |
|---|---|
| Bên trái | Thanh đua 8 nấc với avatar từng người |
| Giữa trên | Đồng hồ đếm ngược, bên dưới là thông báo lớn |
| Góc phải trên | Danh sách hạ gục |
| Góc trái dưới | Máu |
| Giữa dưới | Cấp hiện tại, 5 ô đếm mạng, nhóm tiếp theo |
| Góc phải dưới | Tên súng, số đạn |

## 11. Cấu hình mẫu

```json
{
  "mode": "vua_sung",
  "freeForAll": true,
  "matchSeconds": 600,
  "killsPerLevel": 5,
  "levels": ["rifle", "mg", "sniper", "smg", "shotgun", "pistol", "grenade", "knife"],
  "levelDownEnabled": false,
  "weaponSelectSeconds": 3,
  "respawnSeconds": 3,
  "spawnProtectionSeconds": 1.5,
  "levelUpHeal": 30,
  "revengeHeal": 30,
  "streakKills": 3,
  "streakSpeedSeconds": 5,
  "knifeSpeedMultiplier": 1.15,
  "grenadeRefillSeconds": 1.5,
  "grenadeMultiKillInstantRefill": 2,
  "frenzyLastSeconds": 120,
  "nemesisKills": 3,
  "events": {
    "startAtSeconds": [180, 360],
    "durationSeconds": 30,
    "warningSeconds": 5,
    "allowRepeat": false,
    "pool": ["low_gravity", "headshot_only", "speed", "lifesteal", "reveal"],
    "lifestealRatio": 0.5
  }
}
```

## 12. Thứ tự làm

**Bản 1, chơi thử được**
- [ ] 8 cấp, đếm mạng, lên cấp
- [ ] Bảng chọn súng
- [ ] Hồi sinh và bất tử
- [ ] Hồi lựu đạn, tốc độ cấp dao
- [ ] Tính thắng thua
- [ ] Thanh đua và HUD cơ bản

**Bản 2, kịch tính**
- [ ] Báo động cấp dao, cảnh báo mạng quyết định
- [ ] Phút cuối điên cuồng
- [ ] Đấu dao khi hòa
- [ ] Thưởng chuỗi mạng, trả thù
- [ ] Thông báo bám đuổi

**Bản 3, hoàn thiện**
- [ ] 5 sự kiện đặc biệt
- [ ] Khắc tinh, huy hiệu mạng đẹp
- [ ] Bình luận viên, hiệu ứng đổi súng
- [ ] Chiếu lại cú hạ cuối, danh hiệu

## 13. Còn cần chốt

- [ ] Game làm bằng engine gì, hay là server/mod của game có sẵn
- [ ] Danh sách súng ẩn và nhóm của từng khẩu
- [ ] Số người tối đa mỗi phòng
- [ ] Mức tăng tốc của chuỗi 3 mạng và sự kiện Tốc độ
- [ ] Các mục có dấu (*)
- [ ] Sau khi chơi thử: 5 mạng mỗi cấp có quá nhiều cho trận 10 phút không
