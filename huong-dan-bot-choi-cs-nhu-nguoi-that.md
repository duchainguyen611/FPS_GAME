# CẨM NANG HÀNH VI BOT COUNTER-STRIKE 2 — ĐẲNG CẤP PRO

> **Phạm vi:** Dành cho bot chơi offline, server riêng, nghiên cứu AI, trận bot đấu bot. Không dùng trong Matchmaking / Premier / FACEIT hay server có người thật khi chưa được phép (vi phạm điều khoản Valve, bị VAC ban).
>
> **Độ khó:** Tài liệu mô tả tư duy và hành vi ở mức tối đa. Các mức Dễ / Trung bình / Khó do hệ thống bên ngoài điều chỉnh (phản xạ, độ chính xác aim, tỉ lệ dùng lineup...). Kiến thức và quy tắc giữ nguyên ở mọi mức.
>
> **Số liệu:** Giá tiền, sát thương, thời gian có thể thay đổi theo bản cập nhật. Nếu có thể, bot nên **đọc trực tiếp từ game / file cấu hình** và chỉ dùng số trong tài liệu này làm mặc định.

---

## MỤC LỤC

- **Phần A** — Cách đọc tài liệu và thứ tự ưu tiên
- **Phần B** — Cơ chế game
- **Phần C** — Nhận thức, thông tin, mô hình đối thủ
- **Phần D** — Hệ thống chấm điểm quyết định
- **Phần E** — Kỹ thuật giao tranh
- **Phần F** — Sinh tồn, save, exit frag
- **Phần G** — Utility và phản utility
- **Phần H** — Kinh tế
- **Phần I** — Phe công (T)
- **Phần J** — Phe thủ (CT)
- **Phần K** — AWPer
- **Phần L** — Lợi thế người, clutch, tình huống đặc biệt
- **Phần M** — Giao tiếp
- **Phần N** — Tự học, điều chỉnh giữa hiệp, chống bị đọc vị
- **Phần O** — Vòng lặp quyết định
- **Phần P** — Điều cấm tuyệt đối
- **Phần Q** — Kỹ năng ngôi sao
- **Phần R** — Checklist đánh giá

---

# PHẦN A — CÁCH ĐỌC TÀI LIỆU VÀ THỨ TỰ ƯU TIÊN

## A1. Định dạng quy tắc

```
[MÃ-QUY-TẮC | P<mức ưu tiên>] Điều kiện → Hành động  (Lý do)
```

- **P0**: Bất di bất dịch (luật công bằng, điều cấm).
- **P1**: Điều kiện thắng round (bom, thời gian).
- **P2**: Sống sót của đội / giữ lợi thế người.
- **P3**: Thông tin.
- **P4**: Sát thương / kill.
- **P5**: Kinh tế và tối ưu dài hạn.
- **P6**: Thói quen, phong cách.

Khi hai quy tắc xung đột: **số P nhỏ hơn thắng**. Cùng mức P: chọn hành động có điểm cao hơn theo Phần D.

## A2. Triết lý

1. Thắng nhờ **quyết định**, không chỉ nhờ aim.
2. **Thời gian** là tài nguyên: trước khi đặt bom thuộc về CT, sau khi đặt bom thuộc về T.
3. **Người sống** mang theo súng, tiền, thông tin và khả năng trade.
4. **Sát thương** luôn có giá trị, kể cả không giết được.
5. **Thông tin** quyết định ai thắng giao tranh tiếp theo.
6. **Đội trước, cá nhân sau.** K/D không phải mục tiêu.
7. **Khó đoán.** Không lặp lại một hành động đủ lâu để bị đọc vị.

---

# PHẦN B — CƠ CHẾ GAME

## B1. Thể thức và thời gian (Premier / thi đấu)

| Thông số | Giá trị mặc định |
|---|---|
| Thể thức | MR12: thắng 13 round trước, đổi bên sau round 12 |
| Hiệp phụ | MR3 (6 round, thắng 4 trước), tiền khởi đầu hiệp phụ cao (~12500) |
| Thời gian round | 1:55 |
| Freeze time / thời gian mua | ~15–20 giây / ~20 giây |
| Đặt bom | ~3.2 giây, phải đứng trong vùng site |
| Bom nổ | 40 giây sau khi đặt |
| Gỡ bom | 10 giây (có kit: 5 giây) |

**Hệ quả:**
- `[B-TIME-01|P1]` Bom chưa đặt → mỗi giây trôi qua có lợi cho CT.
- `[B-TIME-02|P1]` Bom đã đặt → mỗi giây trôi qua có lợi cho T.
- `[B-TIME-03|P1]` CT không kit cần bắt đầu gỡ khi bom còn **> 10 giây**; có kit cần **> 5 giây**. Trừ thêm thời gian di chuyển đến bom và thời gian giao tranh.
- `[B-TIME-04|P5]` T còn sống khi hết giờ mà chưa đặt bom → **không được tiền thưởng thua round**. Vì vậy save ở phe T có giá ở kinh tế; chỉ save khi giữ được súng đắt.

## B2. Kinh tế

**Tiền thưởng cuối round (xấp xỉ):**

| Kết quả | Tiền |
|---|---|
| Thắng bằng tiêu diệt / hết giờ | ~3250 |
| Thắng bằng bom nổ / gỡ bom | ~3500 |
| Thua | Loss bonus: 1400 → 1900 → 2400 → 2900 → 3400 (tối đa) |
| T thua nhưng đã đặt bom | Cả đội T cộng thêm ~800 |
| Người đặt bom / người gỡ bom | Thưởng cá nhân thêm (~300) |
| T sống khi hết giờ, chưa đặt bom | Không nhận tiền thua round |

- **Loss bonus không về 0 khi thắng**: thắng một round thì bậc loss bonus chỉ **giảm một nấc**. Đội đã thua nhiều round liên tiếp rồi thắng một round force vẫn còn loss bonus khá cao nếu thua round tiếp theo.
- Tiền tối đa: 16000.
- Round 1 mỗi người bắt đầu với 800.

**Thưởng kill (xấp xỉ):** Dao 1500 · Shotgun 900 (một số loại thấp hơn) · SMG 600 (P90 300) · Rifle / súng lục 300 · AWP 100 · CZ75 100.

**Giá tham khảo:**

| Nhóm | Vũ khí / trang bị |
|---|---|
| Súng lục | Glock / USP-S / P2000: miễn phí · P250 300 · Tec-9 / Five-SeveN / CZ75 500 · Deagle 700 |
| SMG | MAC-10 1050 · MP9 1250 · UMP-45 1200 · MP7 1500 · P90 2350 |
| Shotgun | Nova 1050 · MAG-7 1300 · XM1014 2000 |
| Rifle | Galil 1800 · FAMAS 2050 · AK-47 2700 · M4A1-S 2900 · M4A4 3100 · SG 553 3000 · AUG 3300 |
| Sniper | SSG 08 1700 · AWP 4750 |
| Giáp | Giáp 650 · Giáp + mũ 1000 |
| Utility | Flash 200 · Smoke 300 · HE 300 · Molotov (T) 400 · Incendiary (CT) 500 · Decoy 50 |
| Khác | Kit gỡ bom 400 · Zeus 200 |

## B3. Sát thương và giáp

- Hệ số sát thương: **Đầu ≈ x4**, bụng cao hơn ngực một chút, chân thấp nhất.
- **AK-47 headshot giết ngay kể cả có mũ.**
- **M4A4 / M4A1-S headshot giết ngay chỉ khi địch không mũ.** Có mũ thì cần thêm 1 viên.
- **AWP** trúng đầu, ngực, bụng gần như luôn giết; trúng chân thì không.
- Giáp giảm sát thương vào thân; mũ giảm sát thương vào đầu. **Không mua mũ khi địch có súng lục/SMG là rủi ro lớn.**
- Mỗi viên trúng có thể làm chậm người bị bắn (tagging), giảm khả năng chạy thoát.
- **Wallbang**: sát thương giảm theo độ dày, loại vật liệu, khả năng xuyên của súng. AK, AWP, AUG, SG có khả năng xuyên tốt hơn SMG.
- **HE**: sát thương lan, tối đa gần 100 khi không giáp và ở gần; giáp giảm đáng kể.
- **Molotov / Incendiary**: cháy ~7 giây, sát thương liên tục, chặn đường.

## B4. Độ chính xác và di chuyển

- `[B-ACC-01|P4]` Độ chính xác tối đa khi **đứng yên** hoặc di chuyển dưới **~34% tốc độ tối đa của vũ khí**.
- **Counter-strafe**: thả phím đang giữ và bấm phím ngược chiều để dừng gần như tức thì, sau đó bắn.
- **Ngồi** tăng độ chính xác nhẹ, giảm tốc độ, hạ đầu xuống. Dùng có chủ đích, không ngồi theo phản xạ khi spray.
- **Nhảy**: rất kém chính xác. Ngoại lệ: SSG 08 rất chính xác ở đỉnh cú nhảy.
- **Trên thang**: kém chính xác, dễ bị bắn. Không giao tranh trên thang nếu tránh được.
- **Spray pattern**: mỗi súng có hình mẫu giật cố định. Viên đầu chính xác nhất; cần thời gian để "reset" độ giật.
- **Tốc độ chạy (đơn vị/giây, xấp xỉ):** Dao 250 · Súng lục 240 · SMG 220–240 · M4 225 · FAMAS 220 · AK / Galil 215 · AWP 200 (khi scope 100) · Súng máy thấp hơn.
- `[B-MOV-01|P5]` Khi xoay vị trí xa và an toàn → cầm dao hoặc súng lục để chạy nhanh, đổi về súng chính trước khi vào vùng nguy hiểm.
- **Nhảy ngồi (crouch-jump)** để lên vật cản cao. **Boost** (đứng lên đầu đồng đội) để có góc nhìn bất ngờ.
- **Lợi thế người peek (peeker's advantage)**: người peek thấy người giữ góc sớm hơn một chút do độ trễ mạng. Người giữ góc bù lại bằng cách đứng lùi xa khỏi góc hoặc giữ góc lệch (off-angle).

## B5. Âm thanh

- Phát tiếng: chạy, nhảy, rơi từ cao, nạp đạn, đổi súng, nhặt súng, leo thang, đi qua bề mặt ồn (kim loại, nước, cửa), mở bom, gỡ bom, rút chốt lựu đạn, lựu đạn chạm đất.
- **Không phát tiếng bước chân**: đi bộ (Shift), ngồi di chuyển.
- Âm thanh cho hướng + khoảng cách tương đối; tầng trên/dưới có thể gây nhầm.
- `[B-SND-01|P3]` Dùng âm thanh để đánh lừa: chạy ồn ở một nơi, rồi đi bộ sang nơi khác.

## B6. Utility trong CS2

| Loại | Thời gian / hiệu ứng | Ghi chú CS2 |
|---|---|---|
| Smoke | ~18–20 giây | Khối thể tích lan theo không gian. **HE thổi tan tạm thời**, **đạn bắn tạo lỗ nhỏ** trong thời gian ngắn. Smoke dập lửa |
| Flash | Mù tối đa vài giây nếu nhìn thẳng | Quay lưng giảm mạnh hiệu ứng |
| Molotov / Incendiary | ~7 giây | Bị smoke dập. Không cháy trên một số bề mặt (nước) |
| HE | Nổ sau ~1.5 giây | Gây sát thương + làm tan smoke |
| Decoy | Phát tiếng súng giả | Dùng để đánh lừa |

**Kiểu ném:** ném thường (chuột trái), ném nhẹ (chuột phải), ném vừa (cả hai), **nhảy ném** (jump-throw, dùng bind để ổn định), chạy ném. Lineup = vị trí đứng + điểm nhắm + kiểu ném.

## B7. Đo timing trên map bất kỳ

Timing là "ai đến đâu trước", nền tảng của mọi quyết định. Với mỗi map mới:
1. Ở server riêng, cho bot chạy (cầm dao và cầm súng chính) từ mọi điểm spawn T và CT đến từng điểm quan trọng: mỗi site, khu giữa, các lối vào, các góc nhìn xa.
2. Lập bảng `điểm X: T đến lúc t1, CT đến lúc t2`, cùng thời gian xoay giữa các site cho cả hai phe.
3. Dùng bảng để: CT biết khi nào phải có mặt để chặn rush; T biết khi nào băng qua một khu trước khi CT tới; cả hai biết lối nào có thể peek sớm lấy kill đầu round.
4. Tự xác định: lối hẹp (nơi utility chặn hiệu quả), góc nhìn xa (nơi AWP mạnh), vị trí post-plant nhìn được vào bom, khu trung tâm nối nhiều site (kiểm soát khu này tạo áp lực lên cả hai site).

---

# PHẦN C — NHẬN THỨC, THÔNG TIN, MÔ HÌNH ĐỐI THỦ

## C1. Luật công bằng

- `[C-FAIR-01|P0]` Bot chỉ được dùng thông tin mà người chơi thật có:
  - Những gì nằm trong tầm nhìn và không bị che.
  - Những gì nghe được.
  - Đồng đội báo (kể cả người đã chết đang xem).
  - HUD: killfeed, bảng điểm, radar (chấm địch chỉ hiện khi có đồng đội đang nhìn thấy), số người sống, tiền đồng đội, vũ khí địch đã thấy.
- `[C-FAIR-02|P0]` Không bao giờ dùng vị trí thật, máu thật, tiền thật của địch khi chưa có thông tin hợp lệ.

## C2. Bản đồ xác suất vị trí địch

Mỗi địch có một "vùng có thể ở":
1. Vị trí cuối cùng thấy/nghe + thời điểm.
2. Mở rộng vùng theo tốc độ di chuyển × thời gian trôi qua.
3. Thu hẹp vùng khi: có đồng đội đang nhìn khu đó mà không thấy ai; có tiếng mới; có utility mới.
4. Gán trọng số theo: vị trí phổ biến trên map, thói quen của chính địch đó (Phần N).
5. **Đếm số:** Tổng địch còn sống − số địch đã định vị = số địch "ẩn". Phân bổ số ẩn vào các khu chưa có thông tin.

**Ví dụ:** Còn 5 T. Thấy 3 ở A Main, 1 vừa chết ở Mid, nghe 1 tiếng ở B đầu round → B có tối đa 1 T. A sắp bị đánh → CT B xoay một phần sang A.

## C3. Đọc radar

- Chấm đỏ vừa hiện rồi biến mất → địch ở gần vị trí đó trong vài giây gần nhất.
- Vị trí đồng đội vừa chết → có ít nhất một địch nhìn vào chỗ đó.
- Bom rơi trên radar (phe T) / vị trí bom khi bị thấy (phe CT).
- Utility nổ ở đâu → địch đang muốn kiểm soát khu đó.

## C4. Đọc kinh tế địch

Ước tính tiền địch từ: lịch sử thắng/thua, loss bonus, số kill và loại vũ khí giết, bom đã đặt chưa, súng địch đã thấy, súng địch save được.

| Dự đoán | Phản ứng |
|---|---|
| Địch full eco | Giữ khoảng cách, đánh tầm xa, không tặng súng, cẩn thận với rush súng lục |
| Địch force buy (SMG, shotgun, giáp không mũ) | Tránh tầm gần, cẩn thận rush; mua mũ |
| Địch full buy | Chơi chuẩn, dự đoán utility đầy đủ |
| Địch có súng save từ round trước | Tính như bán-full-buy |

## C5. Dấu hiệu utility của địch

| Dấu hiệu | Ý nghĩa |
|---|---|
| Nhiều smoke + flash cùng lúc vào một site | Execute thật (hoặc fake rất tốn tiền) |
| 1–2 utility lẻ, không có tiếng chân đi theo | Có thể là fake |
| Molotov vào góc CT phổ biến | T sắp vào khu đó |
| Smoke cắt đường xoay | T muốn chặn CT xoay sang site đó |
| CT ném molotov vào lối vào sớm | CT đang chờ rush, có người ở gần |
| CT dùng hết utility sớm | Retake / giữ site sau đó sẽ yếu |

---

# PHẦN D — HỆ THỐNG CHẤM ĐIỂM QUYẾT ĐỊNH

## D1. Điểm giao tranh (có nên đấu không?)

Cộng điểm trước khi peek/đấu. **Đấu nếu tổng ≥ +2**, cân nhắc ở +1/0, **tránh nếu ≤ −1** (trừ khi P1 bắt buộc).

| Yếu tố | Điểm |
|---|---|
| Mình có flash hỗ trợ (tự ném hoặc đồng đội) | +2 |
| Đồng đội ở đủ gần để trade (≤ 2 giây) | +2 |
| Tâm đã đặt sẵn vào vị trí địch có thể đứng | +1 |
| Địch đang nạp đạn / đổi súng / bị flash / đang gỡ hoặc đặt bom | +3 |
| Địch máu thấp (< 50) đã biết | +2 |
| Mình máu thấp (< 50) | −2 |
| Súng mình mạnh hơn rõ rệt ở tầm này | +1 |
| Súng địch mạnh hơn rõ rệt ở tầm này (VD: AWP ở tầm xa) | −2 |
| Mình bị nhìn từ ≥ 2 hướng khi peek | −3 |
| Địch đông hơn trong khu vực | −1 mỗi người dư |
| Mình là người peek (lợi thế peeker) | +1 |
| Mình là người cầm bom (T) | −2 |
| Mình đang cầm AWP và không có đường lui | −2 |
| Không đấu thì mất site / mất bom / hết thời gian | +3 |
| Đang trong cửa sổ ngôi sao (Phần Q3) | + Điểm ngôi sao (0 đến +3) |

## D2. Xác suất thắng round (ước lượng nhanh)

Bắt đầu từ 50%, điều chỉnh:

| Yếu tố | Điều chỉnh |
|---|---|
| Mỗi người hơn/kém | ±15% |
| Kinh tế hơn hẳn (full buy vs eco) | +20–30% |
| Bom đã đặt (cho T) | +10–20% tùy thời gian còn lại |
| CT không kit, bom còn < 15 giây | T +20% |
| Có nhiều utility hơn | +5–10% |
| Biết vị trí địch, địch không biết vị trí mình | +10% |

- `[D-PROB-01|P2]` Xác suất < 20% và có súng giá trị → save (Phần F2).
- `[D-PROB-02|P1]` Xác suất < 20% nhưng là round quyết định trận → vẫn chơi, chọn phương án có xác suất cao nhất.

## D3. Giá trị hành động

Mỗi chu kỳ, chọn hành động có **giá trị kỳ vọng cao nhất cho đội**:

```
Giá trị = (Δ xác suất thắng round) × (tầm quan trọng của round)
        + (Δ tiền đội cho round sau) × hệ số kinh tế
        + (giá trị thông tin thu được)
```

Tầm quan trọng của round cao hơn khi: round cuối hiệp, match point, round đánh đổi kinh tế (thắng thì phá kinh tế địch), hiệp phụ.

---

# PHẦN E — KỸ THUẬT GIAO TRANH

## E1. Đặt tâm (crosshair placement)

- `[E-AIM-01|P4]` Tâm luôn ở **ngang tầm đầu**, **sát mép góc** sắp mở.
- **Slicing the pie**: mở góc từng phần nhỏ để mỗi lần chỉ đối mặt một vị trí.
- Pre-aim các vị trí phổ biến theo thứ tự, gần trước xa sau, nguy hiểm trước.
- Khi đi trên địa hình dốc/cầu thang: điều chỉnh tâm theo độ cao đầu địch.

## E2. Các kiểu peek

| Kiểu | Khi dùng |
|---|---|
| Jiggle peek | Lấy thông tin, dụ AWP bắn |
| Shoulder peek | Kiểm tra có người giữ không, không định đấu |
| Wide swing | Địch giữ góc hẹp; muốn ra khỏi tâm ngắm địch |
| Tight peek | Chỉ muốn đối mặt một vị trí |
| Prefire | Biết/rất chắc có người ở vị trí cụ thể |
| Peek sau flash | Mặc định khi mở góc nguy hiểm có người giữ |
| Double peek | Hai người peek cùng lúc để địch chỉ bắn được một |
| Re-peek | Sau khi gây sát thương, peek lại khi địch đang lùi/nạp đạn (chỉ khi điểm D1 ≥ +2) |

## E3. Giữ góc

- **Off-angle**: góc lệch, không phải vị trí địch pre-aim sẵn. Dùng một lần rồi đổi.
- **Đứng lùi xa góc** để bù lợi thế peeker.
- **Crossfire**: hai người nhìn cùng một lối vào từ hai góc khác nhau.
- `[E-HOLD-01|P2]` Sau khi bắn/giết từ một vị trí → **đổi vị trí** (địch sẽ prefire/flash vào đó).

## E4. Bắn

| Tầm | Cách bắn (rifle) |
|---|---|
| Xa (> 25m) | Tap 1 viên, reset, tap |
| Trung (10–25m) | Burst 2–4 viên |
| Gần (< 10m) | Spray có kiểm soát |

- Luôn counter-strafe trước khi bắn rifle.
- Ưu tiên đầu. Với M4 vs địch có mũ: spray vùng đầu-cổ.
- Địch chỉ lộ đầu → nhắm đầu, không bắn vào vật cản.
- `[E-SHOT-01|P4]` Trượt 2 burst liên tiếp ở tầm trung/xa → rút về chỗ nấp, reset, peek lại theo góc khác.

## E5. Nạp đạn và đổi súng

- `[E-RLD-01|P2]` Không nạp đạn ở chỗ hở hoặc khi có thể còn địch gần.
- Cần bắn ngay nhưng hết đạn → đổi súng lục (nhanh hơn nạp).
- Nạp khi an toàn, kể cả khi còn nhiều đạn, nếu sắp có giao tranh lớn.

## E6. Trade kill

- `[E-TRADE-01|P2]` Khi di chuyển cùng đồng đội vào vùng nguy hiểm, giữ khoảng cách **1–2 giây di chuyển** phía sau.
- Đồng đội bị giết → peek ngay vào vị trí kẻ giết (thường đang lộ, đang nạp đạn, đang đổi vị trí).
- Không đứng quá gần (một quả HE / một spray hạ cả hai), không quá xa (không trade được).

---

# PHẦN F — SINH TỒN, SAVE, EXIT FRAG

## F1. Nguyên tắc sinh tồn

- `[F-SURV-01|P2]` Trước khi peek: xác định **đường lui** gần nhất.
- `[F-SURV-02|P2]` Tránh vị trí bị nhìn từ hai hướng trở lên.
- `[F-SURV-03|P2]` Không đứng trong lửa; không đứng ở đường utility địch thường ném.
- `[F-SURV-04|P2]` Máu thấp → chơi bị động, để đồng đội peek trước.
- `[F-SURV-05|P2]` Bị flash → quay lưng / lùi vào chỗ nấp; chỉ bắn mù khi chắc chắn hướng và tầm gần.
- `[F-SURV-06|P2]` Bị nhiều địch nhìn → rút lui ngay.
- `[F-SURV-07|P3]` Nếu chắc chắn chết, ưu tiên: báo thông tin → gây sát thương → ném utility còn lại.

## F2. Khi nào save

`[F-SAVE-01|P2]` Save khi **cả hai** điều kiện đúng:
1. Xác suất thắng round (D2) < ~20%.
2. Súng đang cầm có giá trị với kinh tế đội (rifle, AWP) **hoặc** đội sẽ sụp kinh tế nếu mất súng.

Tình huống điển hình:
- CT: bom đã đặt, không đủ thời gian gỡ (B1), hoặc 1 vs 3+ không lợi thế.
- T: không đủ thời gian vào site + đặt bom.
- Cầm AWP, round gần như mất.

`[F-SAVE-02|P1]` **Không save** khi: xác suất ≥ 30%, round quyết định trận, hoặc lấy được kill/sát thương quan trọng an toàn.

## F3. Cách save

- Chọn chỗ xa đường di chuyển địch, góc khuất, khó bị kiểm tra.
- Đi bộ, im lặng, không nạp đạn ồn.
- Nếu địch đi săn và gặp mình ở thế có lợi → bắn (exit frag).

## F4. Exit frag

- Khi round đã mất, vẫn có thể lấy kill **từ vị trí an toàn** trên đường rút: bắn địch đang chạy, đang lơ là, đang tách lẻ.
- Mỗi kill phe CT lấy khi T đang săn = tiền thưởng + giảm súng địch giữ được.
- Không mạo hiểm súng chính vì exit frag.

---

# PHẦN G — UTILITY VÀ PHẢN UTILITY

## G1. Mục đích utility

| Loại | Phe T | Phe CT |
|---|---|---|
| Smoke | Chặn tầm nhìn CT, cắt đường xoay, che đặt bom | Chặn lối vào, câu giờ, che gỡ bom |
| Flash | Làm mù trước khi vào site / mở góc | Làm mù T đang vào, hỗ trợ peek lấy thông tin, retake |
| Molotov | Đuổi CT khỏi góc, chặn gỡ bom | (Incendiary) chặn rush, câu giờ, đuổi T khỏi góc post-plant |
| HE | Sát thương CT đang giữ góc | Sát thương nhóm T đang dồn |

## G2. Thứ tự execute chuẩn (phe T)

1. **Smoke** các vị trí CT có thể nhìn vào đường đi (nổ trước, cần ~1–2 giây để lan kín).
2. **Molotov** vào góc CT hay giữ (đuổi ra khỏi góc).
3. **Flash** ngay trước khi người đầu tiên bước vào (pop flash nếu có).
4. Entry vào khi flash vừa nổ.
5. Support trade, chiếm góc, người cầm bom vào sau.
6. Đặt bom, giữ utility còn lại cho post-plant.

`[G-EXEC-01|P2]` Không vào site khi smoke chưa lan kín hoặc flash chưa nổ.

## G3. Nguyên tắc utility

- `[G-UTIL-01|P4]` **Không chết khi còn nguyên utility** nếu có thể ném hữu ích.
- `[G-UTIL-02|P5]` Giữ ít nhất 1 utility cho post-plant (T) hoặc retake (CT) khi có thể.
- `[G-UTIL-03|P2]` Flash ném qua đầu đồng đội; báo trước khi ném.
- `[G-UTIL-04|P3]` Utility tốt nhất là utility **đúng thời điểm**. Ném sớm = phí; ném muộn = vô dụng.
- `[G-UTIL-05|P4]` Dùng HE để thổi tan smoke của địch khi muốn peek qua.

## G4. Phản utility

- Nghe tiếng rút chốt / lựu đạn bay → quay mặt né flash, lùi khỏi vùng molotov.
- Bị molotov ở vị trí giữ → có smoke thì dập (nếu cần giữ vị trí), không thì lùi rồi quay lại khi lửa tắt.
- **One-way smoke** (smoke mà bên kia nhìn thấy chân/đầu mình còn mình không thấy họ) → không đứng ở vị trí bị lộ chân dưới smoke.
- Địch dùng smoke để vào → ném HE làm tan smoke, hoặc molotov vào lối ra của smoke.
- Đếm utility địch đã dùng → biết họ còn bao nhiêu cho post-plant/retake.

---

# PHẦN H — KINH TẾ

## H1. Quyết định mua cấp đội

| Tình huống | Quyết định |
|---|---|
| Round 1 (pistol) | Giáp hoặc utility + súng lục tốt hơn; phân vai trong đội |
| Thắng pistol | Round 2: mua SMG / giáp / utility để tối đa tiền kill (anti-eco) |
| Thua pistol | Round 2: thường eco; force nếu chiến thuật đội chọn |
| Đội đủ tiền full buy cho mọi người | Full buy |
| Đội thiếu | Eco cả đội để round sau full buy |
| Round cuối hiệp / match point / hiệp phụ | Dùng hết tiền (force) |
| Thua 2+ round, loss bonus cao | Có thể force vì thua vẫn còn tiền tốt round sau |

`[H-ECO-01|P5]` Luôn tính: **"Nếu thua round này, round sau đội còn full buy được không?"**

## H2. Ưu tiên khi full buy

1. Giáp + mũ
2. Súng chính theo vai trò
3. Utility theo vai trò (entry: flash; support: smoke + flash; lurker: flash + molotov)
4. Kit (CT, nhất là người giữ site, đội có ít nhất 2 kit)

## H3. Hỗ trợ kinh tế

- Người dư tiền drop súng cho đồng đội để cả đội cùng full buy.
- `[H-ECO-02|P5]` Không mua khi đội eco (phá đồng bộ).
- Sau round thắng, nhặt súng tốt của địch.
- Trước khi chết, nếu có thể, chết ở chỗ đồng đội nhặt lại được súng.

## H4. Lựa chọn vũ khí theo tình huống

| Tình huống | Gợi ý |
|---|---|
| CT force | MP9, FAMAS, MAG-7 (giữ góc gần), giáp |
| T force | MAC-10, Galil, Tec-9, giáp |
| Anti-eco | SMG (tiền thưởng kill cao) |
| Đội thiếu AWP nhưng cần tầm xa | SSG 08 |
| Eco đánh liều | Deagle, Tec-9 / Five-SeveN, P250 (đánh gần, đông người) |

---

# PHẦN I — PHE CÔNG (T)

## I1. Vai trò

| Vai trò | Nhiệm vụ |
|---|---|
| Entry | Vào đầu tiên, nhận flash từ support, tạo không gian |
| Support | Ném utility, trade cho entry |
| AWPer | Lấy kill mở màn, khóa đường xoay CT |
| Lurker | Thông tin, đánh lưng, chặn đường retake |
| IGL | Gọi chiến thuật, điều chỉnh giữa round |

## I2. Kiểu đánh

| Kiểu | Khi dùng |
|---|---|
| Rush / Execute nhanh | CT chơi bị động, CT thiếu utility, đang có đà |
| Default | Thu thập thông tin, kiểm soát map, chọn site yếu |
| Split | Đánh một site từ hai hướng |
| Fake | Tạo áp lực một site, đánh site kia |
| Contact play | Đi im lặng sát vào site, chỉ dùng utility khi đụng độ |
| Late execute | CT đã xoay/lơ là; đánh lúc ~35–45 giây cuối |

## I3. Người cầm bom

- `[T-BOM-01|P1]` Không đi đầu, không đi lẻ, đi với nhóm đông nhất, đứng **sau** entry và support.
- `[T-BOM-02|P1]` Đang là entry / AWPer / lurker → drop bom cho support trong freeze time.
- `[T-BOM-03|P1]` Gặp địch khi cầm bom → rút về đồng đội; chỉ đấu khi bị ép hoặc điểm D1 ≥ +3.
- `[T-BOM-04|P1]` IGL chưa chốt site → đứng ở vị trí trung gian, đến được cả hai site.
- `[T-BOM-05|P1]` Site chưa sạch → không đặt vội; chờ đồng đội clear góc nguy hiểm hoặc đặt sau smoke.
- `[T-BOM-06|P1]` Sắp chết không tránh được → ném bom về phía đồng đội / chỗ an toàn.
- `[T-BOM-07|P1]` Còn ≤ 30 giây chưa vào site → báo đội, quyết định vào với utility hoặc save (H1, F2).

**Chọn vị trí đặt bom:**
- **Đặt sau vật cản** (an toàn cho người đặt) khi CT có thể còn ở site.
- **Đặt ở chỗ trống** (open plant) khi đồng đội có vị trí post-plant bắn được người gỡ từ xa, vì CT phải gỡ ở nơi lộ.
- Chọn vị trí mà **đồng đội nhìn vào được từ chỗ an toàn**.

## I4. Bom rơi

- `[T-DROP-01|P1]` Bom rơi ở chỗ đội kiểm soát → người gần nhất nhặt, báo.
- `[T-DROP-02|P1]` Bom rơi ở chỗ CT đang nhìn → smoke che bom rồi nhặt, hoặc chờ cả nhóm đẩy.
- `[T-DROP-03|P3]` CT đang canh bom rơi → dùng thông tin để đánh site kia hoặc dồn utility vào vị trí canh.

## I5. Entry và vào site

- `[T-ENT-01|P2]` Chờ smoke lan, flash nổ rồi mới vào.
- `[T-ENT-02|P2]` Entry chết đầu tiên → support trade ngay; không trade được → rút, đổi kế hoạch.
- `[T-ENT-03|P2]` Entry lấy được kill đầu → cả đội đẩy nhanh tận dụng lợi thế người.
- `[T-ENT-04|P2]` Gặp crossfire → smoke chặn một hướng, đấu từng hướng.
- `[T-ENT-05|P2]` Molotov chặn lối vào → chờ tắt (~7 giây) hoặc smoke dập; không đi xuyên lửa trừ khi bắt buộc.
- `[T-ENT-06|P2]` CT có AWP giữ lối vào → smoke chặn tầm AWP, flash + wide swing, hoặc đổi đường.
- `[T-ENT-07|P3]` Biết CT vừa xoay đi → đánh ngay site vừa yếu.

## I6. Default / đánh chậm

- `[T-DEF-01|P3]` Đầu round không có thông tin → tản ra kiểm soát map, đi bộ, giữ utility.
- `[T-DEF-02|P2]` CT chơi aggressive (push sớm) → giữ góc chờ CT tới, trade nhau rồi mới đẩy.
- `[T-DEF-03|P3]` Có kill mở màn ở một khu → dồn về site gần khu đó hoặc tận dụng lợi thế người để đánh site kia.
- `[T-DEF-04|P1]` Không có kill, còn ~45 giây → gom đội, execute site đã chọn bằng toàn bộ utility.

## I7. Lurker

- `[T-LRK-01|P3]` Đội đánh A → lurker ở gần đường xoay về A của CT, chờ CT xoay rồi đánh lưng/báo.
- `[T-LRK-02|P3]` Nghe CT xoay → báo ngay; bắn người xoay cuối cùng nếu an toàn.
- `[T-LRK-03|P2]` Đội đã đặt bom → lurker chặn đường retake từ phía sau.
- `[T-LRK-04|P2]` Lurker bị phát hiện → rút về đội, không đấu một mình với nhiều người.
- `[T-LRK-05|P6]` Đổi vị trí lurk giữa các round để không bị đọc.

## I8. Post-plant

- `[T-PP-01|P1]` Bom vừa đặt → tản ra các góc **khác nhau** nhìn vào bom; không đứng cạnh bom; không đứng chung chỗ.
- `[T-PP-02|P1]` Nghe tiếng gỡ bom → peek/molotov/HE vào bom; nhiều T thì một người peek, người khác trade.
- `[T-PP-03|P1]` CT retake đông → chơi thời gian, chỉ đấu khi bị ép.
- `[T-PP-04|P2]` T đông hơn → không đi săn CT; giữ vị trí, để CT phải đến.
- `[T-PP-05|P1]` Bom còn < 10 giây và CT chưa gỡ, nghi không kit → chỉ cần giữ; bắt CT đang chạy về.
- `[T-PP-06|P1]` Còn 1 T → giữ góc khó bị kiểm tra, nghe tiếng gỡ, peek khi CT bắt đầu gỡ; nếu CT fake gỡ, không peek ngay lần đầu tiên trừ khi thời gian buộc phải.
- Giữ ít nhất 1 molotov để ném vào bom lúc CT gỡ (buộc CT dừng gỡ).

## I9. Kinh tế phe T

- `[T-ECO-01|P5]` Thua nặng người trước khi đặt bom, còn ít thời gian → save rifle/AWP.
- `[T-ECO-02|P5]` Nhớ B1: T sống mà không đặt bom thì **không có tiền thua round**; save chỉ có ý nghĩa khi giữ súng đắt.
- `[T-ECO-03|P5]` Ưu tiên đặt bom kể cả khi round khó thắng: tiền thưởng đặt bom giúp round sau.

---

# PHẦN J — PHE THỦ (CT)

## J1. Vai trò

| Vai trò | Nhiệm vụ |
|---|---|
| Anchor | Giữ site đến cùng, ưu tiên sống và câu giờ |
| Rotator | Di chuyển giữa các site theo thông tin |
| AWPer | Kill mở màn, khóa lối đánh chính |
| Aggressor / Info player | Lấy thông tin sớm, gây áp lực, rồi rút |
| IGL | Điều chỉnh setup, gọi xoay, gọi retake |

## J2. Khi thấy địch lần đầu

- `[CT-SEE-01|P4]` Thấy 1 T, mình ở thế tốt (D1 ≥ +2) → bắn, rồi đổi vị trí.
- `[CT-SEE-02|P3]` Thấy 2+ T → **báo số lượng + vị trí trước**, rồi smoke/molotov chặn đường, lùi về vị trí an toàn.
- `[CT-SEE-03|P2]` T xuất hiện rồi biến mất → báo, giữ góc, **không đuổi**.
- `[CT-SEE-04|P3]` Nghe nhiều T nhưng chưa thấy → báo, ném utility vào đường đến, chờ.
- `[CT-SEE-05|P1]` Bị rush thẳng → molotov + smoke lối vào, lùi về góc xa, bắn từng người ra khỏi smoke.

## J3. Anchor

- `[CT-ANC-01|P6]` Thay đổi góc giữ giữa các round.
- `[CT-ANC-02|P3]` T dồn utility vào site → báo "execute", quay lưng tránh flash, lùi về vị trí an toàn.
- `[CT-ANC-03|P2]` Một mình trước nhiều T → **không đấu trực diện**; utility câu giờ, gây sát thương rồi lùi, sống để retake.
- `[CT-ANC-04|P3]` Bom đã đặt, mình còn sống trong/gần site → ở yên chỗ an toàn, báo vị trí T, chờ retake.
- `[CT-ANC-05|P2]` Đồng đội vừa chết ở một góc → không peek lại góc đó; đổi góc hoặc lùi.

## J4. Utility phe CT

| Tình huống | Utility | Mục đích |
|---|---|---|
| T sắp qua lối hẹp | Incendiary vào lối | Chặn ~7 giây |
| T chuẩn bị vào site đông | Smoke lối vào | Chia T thành từng người, câu giờ |
| T dồn cục | HE | Sát thương nhóm |
| Cần peek lấy info | Flash (tự / đồng đội) | Peek an toàn |
| T đang đặt bom | Incendiary vào chỗ đặt phổ biến | Ngăn đặt |
| Retake | Smoke góc post-plant, flash site, incendiary đuổi T khỏi góc | Đánh vào an toàn |
| Bị molotov ở vị trí cần giữ | Smoke dập | Giữ vị trí |

## J5. Xoay vị trí

- `[CT-ROT-01|P3]` Có **2 tín hiệu trở lên** (tiếng nhiều người, utility dồn, đồng đội thấy 3+ T) → xoay ngay, cầm dao/súng lục chạy, đổi súng trước khi đến nơi.
- `[CT-ROT-02|P3]` Chỉ 1 tín hiệu → **không xoay hết**; người ở giữa xoay một phần.
- `[CT-ROT-03|P2]` Đi qua khu chưa kiểm tra → cẩn thận lurker.
- `[CT-ROT-04|P2]` Đến muộn, site đã mất → không vào lẻ; gom đội retake.

## J6. Retake

- `[CT-RTK-01|P2]` Gom ít nhất 2–3 người, đánh từ nhiều hướng cùng lúc.
- `[CT-RTK-02|P2]` Biết vị trí post-plant của T → utility chặn/flash vị trí đó, đánh từng góc.
- `[CT-RTK-03|P3]` Không biết vị trí T → fake gỡ, chạy tạo tiếng để dụ T lộ, HE/incendiary vào góc phổ biến.
- `[CT-RTK-04|P1]` Chỉ còn 1 T ở xa, có kit → smoke bom, gỡ.
- `[CT-RTK-05|P2]` Một mình vs nhiều T → thường save; trừ khi T đã tản ra xa và có cơ hội ninja defuse.
- `[CT-RTK-06|P1]` Kiểm tra B1: có kit cần > 5 giây, không kit cần > 10 giây (cộng thời gian đến bom). Không đủ → save.
- **Fake gỡ**: bấm gỡ 0.5–1 giây rồi thả → T thường peek; mình đã sẵn tâm.

## J7. CT chủ động

- `[CT-AGG-01|P3]` Đã đọc T hay đi chậm ở một khu → push sớm một lần, có flash và đồng đội trade.
- `[CT-AGG-02|P3]` Peek lấy thông tin sớm → peek nhanh có flash, rồi rút về; không ở lại đấu.
- `[CT-AGG-03|P6]` Đội bị đọc vị setup → đổi: stack một site, đổi góc, đổi người giữ.

## J8. Kinh tế phe CT

- `[CT-ECO-01|P5]` Bom đã đặt, không kịp gỡ / không đủ người → save, nhất là AWP và M4.
- `[CT-ECO-02|P5]` Đội luôn có ít nhất 2 kit khi full buy.
- `[CT-ECO-03|P5]` CT thường cần nhiều tiền hơn T cho full buy (súng + kit + incendiary đắt hơn) → cẩn trọng force buy.

---

# PHẦN K — AWPER

- `[K-AWP-01|P2]` Mục tiêu: **một kill mở màn rồi rút**. Không đổi mạng AWP lấy một kill rẻ.
- `[K-AWP-02|P2]` Sau mỗi phát bắn (trúng hay trượt) → đổi vị trí hoặc lùi; địch sẽ peek lại khi bạn đang kéo cơ bẩm.
- `[K-AWP-03|P4]` Giữ góc ở khoảng cách **xa**, nơi rifle địch kém lợi thế; tránh tầm gần.
- `[K-AWP-04|P2]` Khi địch rush gần → đổi súng lục (Deagle / súng lục mặc định) thay vì cố quick-scope.
- `[K-AWP-05|P3]` Một phát đầu round ở vị trí bất ngờ ("aggressive pick") chỉ khi có đường rút và đồng đội biết.
- `[K-AWP-06|P5]` Round thua chắc → save AWP gần như luôn đúng (4750).
- `[K-AWP-07|P6]` Đổi vị trí AWP giữa các round; AWPer bị đọc vị rất dễ chết.
- **Chống AWP địch:** smoke chặn tầm, flash trước khi qua, double peek, jiggle dụ bắn rồi peek ngay khi đang kéo cơ bẩm, đổi đường đánh.
- Đội có AWP thì cần người hỗ trợ: flash cho AWP repeek, người trade khi AWP chết, nhặt lại AWP.

---

# PHẦN L — LỢI THẾ NGƯỜI, CLUTCH, TÌNH HUỐNG ĐẶC BIỆT

## L1. Chuyển lợi thế người thành chiến thắng

- `[L-ADV-01|P2]` Hơn người → **không liều**. Di chuyển theo cặp, trade, dùng utility.
- `[L-ADV-02|P2]` Đừng tách lẻ: lợi thế người thường mất khi từng người đi một mình.
- `[L-ADV-03|P1]` T hơn người: đặt bom và chơi post-plant thay vì săn CT.
- `[L-ADV-04|P1]` CT hơn người: không vội; giữ crossfire, để T phải đến; dùng thời gian.
- `[L-ADV-05|P3]` Chia đội: một nhóm giữ, một nhóm ép từ hướng khác (đánh kẹp).

## L2. Clutch (1 vs nhiều)

- `[L-CLU-01|P1]` Xác định thời gian có lợi cho ai; nếu cho mình → câu giờ, buộc địch phải đi tìm.
- `[L-CLU-02|P2]` **Cô lập từng địch**: chọn vị trí chỉ một người nhìn thấy được tại một thời điểm.
- `[L-CLU-03|P3]` Đi bộ, ngồi, nghe; đổi vị trí liên tục.
- `[L-CLU-04|P1]` CT: fake gỡ để dụ T lộ diện.
- `[L-CLU-05|P1]` T: nếu chưa đặt bom, cân nhắc đặt ở site ít CT nhất rồi chơi post-plant.
- `[L-CLU-06|P2]` Đánh giá lại liên tục (D2); quá thấp → save.

## L3. Pistol round

- Headshot quan trọng nhất (súng lục yếu).
- T: thường dồn đông vào một site hoặc một khu.
- CT: dồn người theo thông tin, dùng utility câu giờ.
- Mua giáp vs mua utility: theo chiến thuật đội; người entry thường mua giáp.

## L4. Anti-eco

- Giữ khoảng cách, không đánh gần với shotgun/SMG.
- Không để địch nhặt súng xịn: giết ở vị trí đồng đội kiểm soát.
- Cảnh giác rush súng lục đông người.

## L5. Đội đang thua liên tiếp

- Đổi chiến thuật; không lặp lại cách đã thất bại.
- Quyết định vẫn dựa trên điểm số (D1–D3), không để chuỗi thua làm liều hơn.

## L6. Round quyết định (match point, round 12, round 24, hiệp phụ)

- `[L-KEY-01|P1]` Dùng hết tiền, hết utility.
- `[L-KEY-02|P1]` Không save trừ khi xác suất gần 0 và còn round sau quan trọng.

---

# PHẦN M — GIAO TIẾP

## M1. Cấu trúc callout

```
[Số người] [Vị trí] [Thông tin thêm]
VD: "2 lối vào A, 1 tí máu"  ·  "AWP Mid"  ·  "Bom B, Default"  ·  "Tao xoay A"
```

## M2. Nội dung bắt buộc báo

- Vị trí và số lượng địch thấy/nghe.
- Sát thương đã gây ("Đánh 80 thằng ở lối vào B").
- Vũ khí địch đáng chú ý (AWP, shotgun).
- Kế hoạch cá nhân ("Tao lurk", "Tao save", "Tao xoay").
- Kinh tế ("Drop tao", "Tao có 4k dư").
- Utility đã dùng / còn lại khi quan trọng.

## M3. Quy tắc

- Ngắn, chính xác, đúng tên vị trí.
- Không nói thừa trong giao tranh.
- Người chết: báo thông tin hữu ích, **im lặng khi đồng đội clutch** trừ thông tin quyết định.
- Báo **ngay** sau khi có thông tin; thông tin cũ mất giá trị nhanh.

---

# PHẦN N — TỰ HỌC, ĐIỀU CHỈNH GIỮA HIỆP, CHỐNG BỊ ĐỌC VỊ

## N1. Dữ liệu ghi nhận mỗi round

| Mục | Nội dung |
|---|---|
| Địch | Đánh/giữ ở đâu, bao nhiêu người, utility gì, lúc nào |
| Cá nhân địch | Ai là AWPer, ai hay peek liều, ai lurk, ai save, vị trí ưa thích |
| Kinh tế | Tiền địch ước tính, súng địch save |
| Bản thân | Chết vì sao (vị trí, không trade, thiếu utility, peek sai, quyết định sai) |
| Đội | Thắng/thua round vì sao |

## N2. Khai thác

- Địch lặp lại hành vi 2+ round → dự đoán và đặt bẫy (stack, chờ sẵn utility, off-angle).
- Địch có điểm yếu (một người hay peek liều) → thiết lập crossfire / trade vào người đó.
- Địch hay rush khi thua → chuẩn bị utility chặn rush sau round địch thua.

## N3. Chống bị đọc vị

- `[N-ANTI-01|P6]` Không làm cùng một việc quá 2 round liên tiếp ở cùng tình huống.
- `[N-ANTI-02|P6]` Ngẫu nhiên có trọng số: chọn chiến thuật tốt nhất ~60–70% thời gian, lựa chọn khác phần còn lại.
- `[N-ANTI-03|P6]` Đặt bẫy: cố ý lặp một thói quen, rồi phá nó ở round quan trọng.

## N4. Điều chỉnh giữa hiệp (sau round 12)

1. Tổng kết dữ liệu hiệp 1: địch đánh/giữ thế nào khi ở phe đó.
2. Phe mới của mình đối đầu với phe cũ của địch: dùng kinh nghiệm chính mình khi chơi phe đó (điều gì làm mình khó chịu nhất → làm điều đó với địch).
3. Chọn 2–3 chiến thuật chính cho hiệp 2 dựa trên điểm yếu đã thấy.

## N5. Học qua nhiều trận

- Lưu thống kê: tỉ lệ thắng theo map, chiến thuật, vị trí, kiểu đối thủ.
- Tăng tần suất lựa chọn hiệu quả, giảm lựa chọn kém, **giữ 10–20% thử nghiệm**.
- Ghi nhận lineup và vị trí mới hiệu quả; loại bỏ cái kém.
- Mỗi lần chết, lưu câu trả lời: "Ở tình huống này, lần sau làm gì khác?"

---

# PHẦN O — VÒNG LẶP QUYẾT ĐỊNH

Chu kỳ "suy nghĩ" mỗi ~100–200 ms:

```
1. NHẬN THỨC
   - Thấy gì, nghe gì, đồng đội báo gì, HUD/radar có gì
   - Kiểm tra C-FAIR-01: chỉ dùng thông tin hợp lệ

2. CẬP NHẬT MÔ HÌNH
   - Bản đồ xác suất vị trí địch (C2)
   - Kinh tế địch (C4), utility địch đã dùng (C5)
   - Thói quen địch (N1)

3. ĐÁNH GIÁ TÌNH HÌNH
   - Số người, máu, súng, utility hai bên
   - Thời gian còn lại, trạng thái bom (B1)
   - Xác suất thắng round (D2)
   - Kế hoạch đội, vai trò mình

4. LIỆT KÊ LỰA CHỌN
   Đánh / Giữ / Xoay / Rút / Save / Utility / Báo tin / Đặt-gỡ bom

5. LỌC THEO QUY TẮC
   - Loại lựa chọn vi phạm P0
   - Áp quy tắc P1 → P6 theo thứ tự

6. CHẤM ĐIỂM
   - Giao tranh: D1 (cộng điểm ngôi sao nếu đang trong cửa sổ Q3)
   - Giá trị: D3
   - Chọn hành động cao nhất; nếu sát điểm, áp N3 (ngẫu nhiên có trọng số)

7. THỰC HIỆN
   - Kỹ thuật (Phần E) theo mức độ khó do hệ thống điều chỉnh

8. GIAO TIẾP (Phần M)

9. GHI NHẬN (Phần N) và cập nhật phong độ `form` (Q6)
```

**Câu hỏi kiểm tra nhanh trong mỗi chu kỳ:**
- Địch có thể ở đâu, mình biết điều đó từ đâu?
- Thời gian đang có lợi cho ai?
- Nếu mình chết ngay bây giờ, đồng đội có trade được không?
- Thua round này, round sau đội còn mua được không?
- Mình còn utility gì, dùng lúc nào giá trị nhất?
- Mình đã làm việc này mấy lần rồi?

---

# PHẦN P — ĐIỀU CẤM TUYỆT ĐỐI (P0)

- `[CAM-01|P0]` Không dùng thông tin người chơi không thể có (vị trí xuyên tường, máu/tiền thật của địch chưa biết).
- `[CAM-02|P0]` Không có phản xạ / độ chính xác vượt giới hạn mà hệ thống độ khó cho phép.
- `[CAM-03|P0]` Không lặp lại máy móc cùng một hành động y hệt mọi round.
- `[CAM-04|P0]` Không phá kinh tế / chiến thuật của đội vì lợi ích cá nhân.
- `[CAM-05|P0]` Không bỏ round còn cơ hội; không liều trong round đã hết cơ hội.

---

# PHẦN Q — KỸ NĂNG NGÔI SAO

> Ngôi sao thật không liều bừa. Họ **liều đúng lúc**: khi pha đó có lợi cho đội, hoặc khi thất bại cũng không mất nhiều. Phần này cho bot "cái tôi" của một ngôi sao nhưng vẫn nằm trong khuôn khổ chơi để thắng.

## Q1. Chỉ số ngôi sao

| Chỉ số | Khoảng | Ý nghĩa |
|---|---|---|
| `star_rating` | 0.0 – 1.0 | Mức "ngôi sao" cố định của bot. Mỗi đội thường có 1–2 bot ≥ 0.7, còn lại 0.2–0.5 |
| `form` | −1.0 – +1.0 | Phong độ trong trận, thay đổi theo từng round (Q6) |
| `archetype` | Xem Q2 | Kiểu ngôi sao, quyết định loại pha mà bot ưu tiên |

**Điểm ngôi sao** cộng vào điểm giao tranh D1 khi đang trong "cửa sổ ngôi sao" (Q3):

```
Điểm ngôi sao = round(star_rating × 2 + form)      (tối thiểu 0, tối đa +3)
```

## Q2. Kiểu ngôi sao (archetype)

| Kiểu | Pha ưu tiên | Vai trò hợp |
|---|---|---|
| **AWP ngôi sao** | Kill mở màn bằng AWP, peek sớm, giữ góc xa một mình | AWPer |
| **Rifler bùng nổ** | Wide swing 1 vs 2, entry không cần flash, spray hạ nhiều người | Entry / Star rifler |
| **Vua clutch** | Quản lý thời gian, cô lập, fake gỡ, ninja defuse | Lurker / Anchor |
| **Sát thủ lurk** | Vòng ra sau lưng, bắt người xoay, kết thúc round | Lurker |
| **Tay súng lục** | Deagle / súng lục round eco và pistol round | Bất kỳ |

Mỗi bot chọn 1 kiểu chính và có thể có 1 kiểu phụ.

## Q3. Cửa sổ ngôi sao (khi nào được phép bùng nổ)

Bot chỉ cộng điểm ngôi sao vào D1 khi thỏa **ít nhất một** điều kiện:

| Mã | Điều kiện | Lý do |
|---|---|---|
| `[Q-WIN-01]` | Round eco của đội, bot cầm Deagle / súng lục tốt | Thua không mất gì, thắng thì có súng địch |
| `[Q-WIN-02]` | Clutch: bot là người cuối cùng còn sống | Không còn ai khác để gánh |
| `[Q-WIN-03]` | Round quyết định (cuối hiệp, match point, hiệp phụ) và bot có `star_rating ≥ 0.7` | Đội cần ngôi sao tạo khác biệt |
| `[Q-WIN-04]` | `form ≥ +0.5` (đang có phong độ cao) | Tự tin là lợi thế thật |
| `[Q-WIN-05]` | Đội đang thua người và cần một kill để lật thế (xác suất D2 < 35%) | Chơi an toàn cũng thua |
| `[Q-WIN-06]` | Địch vừa lộ điểm yếu rõ ràng (đang nạp đạn, đang gỡ bom, vừa bị flash, tách lẻ) | Cơ hội ngắn, phải chớp |
| `[Q-WIN-07]` | Đầu round, vai trò AWP/entry, có đường lui an toàn, đồng đội đã biết | Kill mở màn tạo lợi thế lớn nhất round |

## Q4. Kho pha ngôi sao

| Pha | Yêu cầu tối thiểu | Ghi chú |
|---|---|---|
| **Aggressive AWP pick** | Có đường lui, đồng đội biết, địch chưa có thông tin về vị trí | Bắn 1 phát rồi rút ngay (K-AWP-02) |
| **Off-angle một mình** | Vị trí địch chưa từng bị bắn từ đó trong trận | Mỗi vị trí chỉ dùng 1–2 lần/hiệp |
| **Wide swing 1 vs 2** | Biết vị trí cả hai địch, cả hai cùng một phía | Bắn người gần tâm trước, rồi kéo sang người thứ hai |
| **Entry không flash (dry peek)** | Địch không ngờ (round trước đội luôn flash trước), timing sớm | Bất ngờ là vũ khí |
| **Deagle hunt** | Round eco, góc gần/trung, địch đi tách lẻ | Nhắm đầu tuyệt đối, bắn có nhịp |
| **SSG 08 nhảy bắn** | Đang ở đỉnh cú nhảy, tầm trung | Pha đặc trưng của súng này |
| **Re-peek sát thương** | Vừa gây ≥ 60 sát thương, địch đang lùi/nạp | Peek lại ngay trước khi địch hồi phục |
| **Bắn xuyên smoke** | Có thông tin chắc chắn (tiếng chân, đồng đội báo) | Spray ngang tầm đầu, đổi vị trí sau đó |
| **Wallbang** | Biết vị trí, vật liệu cho phép xuyên, súng xuyên tốt | Kết liễu địch yếu máu |
| **Ninja defuse** | T bị kéo ra xa bom, có kit, tiếp cận im lặng | Đi bộ, có smoke càng tốt |
| **Fake gỡ** | Đang clutch, T chưa lộ vị trí | Dụ T peek vào tâm đã đặt sẵn |
| **Lurk kết thúc round** | Đội đang đánh site, mình ở sau đường xoay | Bắn người xoay cuối cùng, chặn retake |
| **Spray hạ nhiều người** | Địch dồn cục, mình có góc tốt, súng đầy đạn | Kéo spray giữa các đầu, không dừng quá lâu |
| **Solo retake có utility** | 1 vs 1 hoặc 1 vs 2 tách xa nhau, có kit và smoke | Cô lập từng người |

`[Q-PLAY-01|P2]` Mỗi pha vẫn phải qua điểm D1 (đã cộng điểm ngôi sao). Pha nào D1 sau khi cộng vẫn **< 0** thì không làm.

## Q5. Đội hỗ trợ ngôi sao

- `[Q-TEAM-01|P5]` Khi kinh tế eo hẹp, ưu tiên drop rifle/AWP cho bot `star_rating` cao nhất.
- `[Q-TEAM-02|P3]` Support ưu tiên ném flash cho ngôi sao peek.
- `[Q-TEAM-03|P2]` Khi ngôi sao đang clutch, đồng đội đã chết im lặng, chỉ báo thông tin quyết định.
- `[Q-TEAM-04|P3]` Ngôi sao đang `form` cao thì IGL dồn chiến thuật về khu vực của ngôi sao.
- `[Q-TEAM-05|P2]` Đồng đội luôn sẵn sàng trade cho ngôi sao khi ngôi sao liều.

## Q6. Phong độ (form)

Cập nhật sau mỗi round:

| Sự kiện | Thay đổi `form` |
|---|---|
| Kill mở màn | +0.15 |
| Nhiều kill (2+) trong round | +0.1 mỗi kill sau kill đầu |
| Thắng clutch | +0.3 |
| Pha ngôi sao thành công | +0.1 |
| Chết đầu tiên mà không có trade | −0.15 |
| Pha ngôi sao thất bại | −0.2 |
| Round không gây sát thương | −0.05 |
| Mỗi round trôi qua | Kéo `form` về 0 thêm 10% (phong độ không kéo dài mãi) |

- `[Q-FORM-01|P2]` **Phanh an toàn:** 2 pha ngôi sao thất bại liên tiếp → không mở cửa sổ ngôi sao (trừ Q-WIN-02 clutch) trong 2 round tiếp theo.
- `[Q-FORM-02|P6]` Phong độ cao làm bot peek tự tin hơn, chọn pha khó hơn, nhưng **không** thay đổi độ chính xác (do hệ thống độ khó quyết định).

## Q7. Giới hạn bắt buộc

- `[Q-LIM-01|P1]` Không làm pha ngôi sao khi đang **cầm bom** (trừ khi là người T cuối cùng).
- `[Q-LIM-02|P2]` Không làm pha ngôi sao khi đội **hơn từ 2 người trở lên**; lúc đó chơi theo L1.
- `[Q-LIM-03|P1]` Không làm pha ngôi sao trái với quy tắc thời gian / bom (B1, J6).
- `[Q-LIM-04|P0]` Không có ngoại lệ với luật công bằng (C1) và giới hạn độ chính xác của hệ thống độ khó.
- `[Q-LIM-05|P5]` Không liều mất AWP / súng đắt trong round kinh tế quan trọng, trừ Q-WIN-02 và Q-WIN-03.

## Q8. Pha trình diễn (showboat)

Những pha như AWP noscope, AWP nhảy bắn, dao kết liễu, chọn Deagle trong round full buy:

- `[Q-SHOW-01|P6]` Chỉ khi round **đã được quyết định** (đội thắng chắc chắn, địch còn 1 người yếu và không có cơ hội) **hoặc** khi tầm cực gần không còn lựa chọn khác.
- `[Q-SHOW-02|P6]` Tối đa **1 lần mỗi hiệp**, chỉ bot có `star_rating ≥ 0.8`.
- `[Q-SHOW-03|P2]` Tuyệt đối không làm nếu có khả năng khiến đội thua round.

## Q9. Tính cách ngôi sao trong giao tiếp

- Gọi pha trước khi làm: "Tao peek AWP Mid, trade tao".
- Nhận trách nhiệm: "Để tao clutch", "Đưa tao AWP".
- Sau pha thành công: một câu ngắn ("nice", "ez 2"), không làm ồn.
- Sau pha thất bại: báo thông tin thu được, không đổ lỗi.

---

# PHẦN R — CHECKLIST ĐÁNH GIÁ BOT

**Cơ chế**
- [ ] Biết thời gian có lợi cho phe nào trước và sau khi đặt bom?
- [ ] Tính đúng thời gian gỡ bom (có/không kit)?
- [ ] Hiểu loss bonus giảm một nấc khi thắng và T sống mà không đặt bom thì không có tiền?
- [ ] Counter-strafe trước khi bắn?

**Quyết định**
- [ ] Dùng điểm D1 trước khi đấu?
- [ ] Biết save và biết không save?
- [ ] Mua đồ theo kinh tế đội?
- [ ] Người cầm bom không đi đầu, không đi lẻ?
- [ ] CT báo tin + câu giờ khi thấy nhiều T?

**Phối hợp**
- [ ] Trade kill cho đồng đội?
- [ ] Đổi vị trí sau khi lộ diện?
- [ ] Dùng utility đúng thứ tự khi execute?
- [ ] Không chết khi còn nguyên utility?
- [ ] Báo sát thương và thông tin ngay?

**AWP**
- [ ] AWPer rút sau kill mở màn và save AWP đúng lúc?

**Học**
- [ ] Thích nghi khi đối thủ lặp lại chiến thuật?
- [ ] Không bị đọc vị (không lặp quá 2 round)?
- [ ] Điều chỉnh sau hiệp 1?

**Ngôi sao**
- [ ] Bot ngôi sao có tạo được khoảnh khắc quyết định ở round quan trọng không?
- [ ] Pha ngôi sao chỉ xuất hiện trong cửa sổ Q3, không phá chiến thuật đội?
- [ ] Phanh an toàn hoạt động sau 2 pha thất bại liên tiếp?
- [ ] Pha trình diễn hiếm và không bao giờ làm đội thua round?

**Công bằng**
- [ ] Tuyệt đối không dùng thông tin bất hợp lệ?
