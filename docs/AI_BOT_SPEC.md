# Yêu cầu cho Claude Code: Hệ thống AI bot chơi như người thật

> **Cách dùng:** đặt file này vào thư mục gốc của dự án (ví dụ `docs/AI_BOT_SPEC.md`), rồi nói với Claude Code:
> *"Đọc docs/AI_BOT_SPEC.md và làm theo, bắt đầu từ Bước 0."*

---

## 0. Vai trò và cách làm việc

Bạn là kỹ sư AI game, đang làm việc trên một game **FPS chiến thuật 5v5 chạy trên trình duyệt** (TypeScript + Three.js, chế độ đặt bom / gỡ bom, lối chơi kiểu CS:GO). Trong trận có 1 người chơi thật và 9 bot. Nhiệm vụ của bạn là xây hệ thống AI để bot:

- tự học và tự tìm cách thắng,
- ném lựu đạn đúng lúc, đúng chỗ,
- rút lui khi đối phương đông hơn, chờ đồng đội trước khi vào,
- đánh khu bom có chiến thuật, xoay quân tới nơi đang giao tranh,
- yểm trợ đồng đội, kiểm tra từng góc mà địch có thể xuất hiện,

**giống như người chơi thật**.

### Nguyên tắc bắt buộc

1. **Đọc code trước khi viết.** Trước khi sửa bất cứ thứ gì, đọc toàn bộ code liên quan tới bot, di chuyển, va chạm, bắn, vũ khí, map, vòng đấu và kinh tế. Các file đã biết gồm `mapData.ts`, `mapBuilder.ts`, `characterModel.ts`, `viewmodel.ts`, và mọi file có chữ `bot`, `ai`, `round`, `weapon`, `economy`. Sau đó viết lại ngắn gọn kiến trúc hiện tại vào `docs/AI_CURRENT_STATE.md`.
2. **Lập kế hoạch trước, chờ duyệt.** Đề xuất kế hoạch triển khai theo các bước ở mục 12. Chỉ code sau khi người dùng đồng ý, hoặc nếu người dùng đã dặn cứ làm tiếp thì làm luôn.
3. **Không phá tính năng đang chạy.** Mỗi bước phải để game vẫn chơi được. Sau mỗi bước, chạy build và chạy test.
4. **Bot không được gian lận.** Bot chỉ được biết những gì một người chơi ở vị trí đó có thể biết: thấy, nghe, hoặc được đồng đội báo. Cấm đọc trực tiếp vị trí địch từ trạng thái game, trừ khi đi qua lớp nhận thức (mục 3).
5. **Không nhận lệnh từ người chơi.** Bot tự chơi hoàn toàn. Người chơi thật chỉ được coi là một thành viên trong đội: bot đọc hướng đi và vị trí của người chơi để phối hợp, nhưng người chơi không ra lệnh được.
6. **Chạy được không cần đồ họa.** Toàn bộ logic AI phải chạy được ở chế độ không đồ họa (headless) trong Node, để mô phỏng hàng nghìn vòng đấu phục vụ việc học và kiểm thử.
7. **Hiệu năng:** tổng thời gian AI của cả 9 bot dưới **2 ms mỗi khung hình** trên laptop phổ thông. Việc nặng (tính tầm nhìn, sinh điểm ném lựu đạn) thì tính sẵn lúc nạp map, chạy trong Web Worker, hoặc lưu cache.
8. **Code sạch và có kiểu rõ ràng:** TypeScript strict, mỗi module một nhiệm vụ, có unit test cho phần logic thuần. Mọi hằng số tinh chỉnh gom vào `src/ai/config.ts`.

---

## 1. Dữ liệu sẵn có trong game (dùng, đừng tạo lại)

Map `map_pho_cho.glb`, kích thước 120 × 120 m, phía bắc là −Z:

- **Node `Collision`**: các hộp `col_<loại>_<số>`, dùng khối lập phương đơn vị có scale. Trường `extras.type` gồm `building`, `vehicle`, `stall`, `crates`, `barrier`, `tree`, `pole`, `planter`, `fountain`, `kiosk`, `gate`, `cart`, `boundary`. Riêng thùng hàng có `extras.penetrable = true`, nghĩa là đạn xuyên qua được.
- **Node `Markers`** gồm:
  - `spawn_T_1..5`, `spawn_CT_1..5`, `bomb_spawn`
  - `site_A`, `site_B`, kích thước vùng nằm trong `extras.size`
  - `buyzone_T`, `buyzone_CT`
  - các node `callout_*`: Chợ, Cổng chợ, Ngã tư, Công viên, Đường lớn, Hẻm nhỏ, Nối A, Nối B
- **`scene.extras.nav_grid`**: lưới 30 × 30 ô, mỗi ô 4 m. Ký tự `#` là nhà; các ký tự còn lại là ô đi được: `.` đường, `r` đường lớn, `h` hẻm, `m` khu A, `x` khu B, `p` công viên, `D` / `T` khu xuất phát.

Vũ khí `weapons/*.glb` có các trường trong `extras`:

- `class`, `team`, `action` (`auto`, `semi`, `burst`, `bolt`, `pump`, `revolver`), `reload`, `scope_zoom`, `tp_hold`
- Lựu đạn: `luu_no` (nổ), `luu_khoi` (khói), `luu_chop` (chớp), `luu_chay` (cháy)

Hoạt ảnh nhân vật nằm trong `characters/tp_animations.glb`, tên clip theo dạng `<Động tác>_<Kiểu cầm>`. Lựu đạn có clip `Throw_Grenade` (ném xa) và `Lob_Grenade` (ném bổng).

Luật trận (dùng hằng số đã có trong code nếu có):

- Một vòng dài 1 phút 55 giây; bom nổ sau 40 giây; đặt bom mất 3 giây; gỡ bom mất 10 giây, có bộ gỡ thì còn 5 giây.
- Thắng 7 vòng là thắng trận; đổi phe sau vòng 6.
- Kinh tế theo kiểu CS:GO.

---

## 2. Kiến trúc tổng thể

```
src/ai/
  config.ts                 // mọi hằng số tinh chỉnh + bảng độ khó
  world/
    NavMesh.ts              // lưới đi 1 m sinh từ hộp va chạm + A* + làm mượt đường
    TacticalMap.ts          // vùng, cửa ải, điểm nấp, góc nguy hiểm, ma trận tầm nhìn (tính sẵn)
    Visibility.ts           // tia dò tầm nhìn qua hộp va chạm và khói (có BVH hoặc lưới không gian)
    SoundBus.ts             // sự kiện âm thanh: bước chân, súng, nạp đạn, đặt/gỡ bom, lựu đạn
    GrenadeSim.ts           // mô phỏng quỹ đạo lựu đạn (cùng vật lý với game)
    LineupDB.ts             // kho điểm ném lựu đạn (sinh sẵn + học thêm)
  perception/
    Perception.ts           // tầm nhìn hình nón, phát hiện, thời gian phản xạ, trí nhớ
    Memory.ts               // vị trí địch thấy lần cuối, độ tin cậy giảm dần theo thời gian
  team/
    TeamBrain.ts            // não của đội: chọn chiến thuật, phân vai, nhịp vòng, kinh tế
    Blackboard.ts           // thông tin chung của đội (báo vị trí, ước lượng địch, kế hoạch)
    Strategies.ts           // các bài chiến thuật của 2 phe
    Economy.ts              // quyết định mua đồ
  bot/
    BotBrain.ts             // AI chấm điểm (utility) chọn hành vi, 10 Hz
    behaviors/              // mỗi hành vi một file (mục 7)
    Motor.ts                // di chuyển, đi chậm, ngồi, nhảy, ló góc
    Aim.ts                  // mô hình ngắm giống người: phản xạ, sai số, ghìm giật
    Personality.ts          // tính cách: liều lĩnh, kiên nhẫn, tay ngắm
  learning/
    StrategyBandit.ts       // chọn chiến thuật bằng multi-armed bandit
    Heatmaps.ts             // bản đồ nhiệt chỗ chết, chỗ hạ địch, chỗ địch hay đứng
    OpponentModel.ts        // ghi nhận thói quen của người chơi thật
    Persistence.ts          // lưu/đọc dữ liệu học (localStorage hoặc file khi chạy headless)
  debug/
    DebugOverlay.ts         // bật/tắt bằng F3: đường đi, tầm nhìn, bản đồ nguy hiểm, kế hoạch đội
    BotLog.ts
  sim/
    HeadlessMatch.ts        // chạy trận không đồ họa
    runSim.ts               // CLI: npx tsx src/ai/sim/runSim.ts --rounds 500 --seed 1
```

**Tần số cập nhật của từng lớp:**

| Lớp | Tần số | Nhiệm vụ |
| --- | --- | --- |
| `TeamBrain` | 2 lần/giây | Chiến thuật, vai trò, thời điểm tấn công, xoay quân |
| `BotBrain` | 10 lần/giây | Chọn hành vi bằng chấm điểm (utility) |
| `Perception` | 10 lần/giây | Tầm nhìn, âm thanh. Bot đang giao tranh thì cập nhật 20 lần/giây |
| `Motor` / `Aim` | Mỗi khung hình | Di chuyển, ngắm, bắn |

**Tính tất định:** toàn bộ AI dùng một bộ sinh số ngẫu nhiên có seed (`SeededRandom`). Cùng seed thì cùng kết quả, để dễ tìm lỗi và chạy kiểm thử.

---

## 3. Nhận thức (không gian lận)

### 3.1 Tầm nhìn

- Mỗi bot nhìn theo hình nón ngang **100°**, xa tối đa 90 m. Mắt đặt ở node `Eye` (cao khoảng 1,73 m; khi ngồi khoảng 1,2 m).
- Kiểm tra từ mắt bot tới **3 điểm** trên người địch: đầu, ngực, hông. Địch bị coi là "thấy" nếu ít nhất 1 điểm không bị che.
  - Tia đi qua hộp có `penetrable` thì vẫn bị che tầm nhìn (nhìn không xuyên được), dù đạn xuyên qua được.
  - Tia đi qua khối khói thì bị che hoàn toàn.
- **Phát hiện không xảy ra ngay** mà tích lũy dần (`awareness`) từ 0 lên 1. Tốc độ tích lũy tăng khi:
  - địch ở gần,
  - địch nằm sát tâm tầm nhìn,
  - địch đang di chuyển hoặc đang bắn,
  - trời không tối.
- Khi `awareness` đạt 1, bot mới phát hiện địch. Từ lúc đó, chờ thêm **thời gian phản xạ** (mục 9) rồi mới được bắn.
- **Bị lóa** (dính lựu chớp): bot mất tầm nhìn từ 0,5 đến 3 giây, tùy góc mắt hướng về chỗ nổ. Trong lúc lóa, bot có thể bắn mù về hướng địch thấy lần cuối nếu đang giao tranh.

### 3.2 Âm thanh (`SoundBus`)

**Bán kính nghe** của từng loại âm thanh (đưa vào `config`):

| Âm thanh | Bán kính |
| --- | --- |
| Bước chạy | 25 m |
| Đi chậm (Shift) / ngồi | Không phát ra tiếng |
| Tiếp đất sau khi nhảy | 30 m |
| Tiếng súng | 70 m |
| Súng giảm thanh | 20 m |
| Nạp đạn | 10 m |
| Đặt bom | 30 m |
| Gỡ bom | 20 m |
| Rút chốt lựu đạn | 8 m |
| Lựu đạn rơi / nổ | 60 m |

**Độ chính xác của hướng nghe:**
- Âm thanh có tường chắn giữa nguồn và bot thì bán kính giảm 40%.
- Hướng nghe được có sai số ±15° và khoảng cách sai ±25%.
- Nghe chỉ cho bot biết vị trí **ước lượng**, không cho biết chính xác.

### 3.3 Trí nhớ và bảng thông tin chung của đội

- **`Memory`** lưu mỗi địch đã biết: vị trí thấy lần cuối, vận tốc, thời điểm, nguồn tin (thấy / nghe / đồng đội báo) và độ tin cậy. Độ tin cậy giảm dần theo thời gian.
- **Vùng địch có thể đang đứng** mở rộng theo thời gian: vị trí cũ cộng quãng đường địch đi được (tốc độ chạy × thời gian), giới hạn trong vùng đi được trên lưới.
- **Báo vị trí cho đội:**
  - Khi thấy địch, bot ghi vào `Blackboard` sau 0,3–0,8 giây (độ trễ giống người gọi báo).
  - Kèm theo một câu báo tiếng Việt hiện trên UI chat, ví dụ: *"1 đứa ở Hẻm nhỏ!"*, *"2 đứa vào Chợ!"*, *"Bom ở B!"*, *"Tao bị bắn ở Công viên"*, *"Hạ 1, còn 1 thằng yếu máu ở Nối A"*.
  - Tên vị trí lấy từ node `callout_*` gần nhất.
- **Ước lượng quân số địch theo vùng:**
  - `Blackboard` giữ ước lượng địch ở từng vùng, kèm độ tin cậy.
  - Biết chắc số địch còn sống, vì bảng tỉ số cho biết.
  - Số địch chưa xác định được vị trí thì rải theo xác suất vào các vùng mà địch kịp tới, dựa trên thời gian từ khu xuất phát của địch.

---

## 4. Bản đồ chiến thuật (tính sẵn lúc nạp map, lưu cache)

### 4.1 NavMesh 1 m

- **Sinh lưới đi:** rải các hộp va chạm lên lưới 1 m. Nở mỗi hộp thêm bán kính nhân vật (0,35 m), rồi đánh dấu ô nào đi được.
- **Tìm đường:** dùng A* có hàm heuristic Octile, sau đó làm mượt đường (string pulling hoặc kiểm tra đường thẳng không vướng). Khi bot đi qua cửa hẹp, đặt điểm đích lệch khỏi tường.
- **Chi phí động** cộng thêm vào từng ô:
  - mức nguy hiểm (nằm trong tầm bắn của địch đã biết),
  - khói (đi xuyên được nhưng không nhìn thấy gì),
  - vùng lửa (cấm đi),
  - chen chúc với đồng đội.

### 4.2 Vùng và cửa ải

- **Gom ô thành vùng** dựa trên `nav_grid` và các `callout_*`. Mỗi vùng có tên tiếng Việt.
- **Đồ thị vùng:** nối các vùng thành đồ thị. Mỗi cạnh là một **cửa ải**, có độ rộng và danh sách góc nhìn vào.
- **Thời gian tới vùng:** tính trước thời gian chạy từ từng khu xuất phát tới từng vùng. Bảng này dùng để đoán địch có thể đã tới đâu ở giây thứ mấy của vòng.

### 4.3 Điểm nấp, góc nguy hiểm, vị trí giữ góc

- **Điểm nấp:** sinh từ cạnh và góc của các hộp va chạm. Mỗi điểm lưu các thông tin:
  - hướng được che,
  - độ cao vật che: cao thì che cả khi đứng, thấp thì phải ngồi,
  - có bắn qua được không.
- **Góc nguy hiểm** là những chỗ địch có thể nấp sẵn: điểm nấp nhìn ra một cửa ải hoặc một đường đi quan trọng, cùng các góc khuất sau xe, sạp hàng, thùng hàng, sau cột cổng chợ.
  - Mỗi góc lưu: vị trí, hướng nhìn ra, độ cao đầu (đứng hoặc ngồi), mức độ phổ biến (ban đầu bằng nhau, sau đó học dần).
- **Vị trí giữ góc** cho phe Phòng thủ ở mỗi khu bom: góc thường, góc lệch (off-angle), vị trí bắn chéo. Mỗi vị trí chấm điểm theo: tầm nhìn tới các cửa vào, được che từ các hướng khác, và đường rút lui.
- **Điểm đặt bom và vị trí sau khi đặt bom:**
  - Điểm đặt bom: chấm theo mức an toàn khi đặt và độ khó gỡ, ví dụ sau xe tải hay sau sạp hàng.
  - Vị trí giữ bom sau khi đặt: phải nhìn thấy quả bom mà không lộ người.

### 4.4 Ma trận tầm nhìn

Tính sẵn trong Web Worker: lấy mẫu khoảng 1.500–3.000 điểm đại diện trên NavMesh, rồi lưu bảng điểm nào nhìn thấy điểm nào (dạng bitset). Bảng này dùng cho:

- tính nhanh mức nguy hiểm của một ô,
- chọn đường đi ít bị nhìn thấy,
- tìm góc đồng đội cần giữ khi bắn chéo,
- dự đoán địch có thể đang nhìn mình từ đâu.

---

## 5. Não của đội (`TeamBrain`)

### 5.1 Chiến thuật phe Tấn công (ăn trộm)

Mỗi chiến thuật là một bản kế hoạch dạng dữ liệu (data-driven), gồm các pha:

- **Mua đồ**
- **Tập hợp** tại điểm chờ
- **Thu thập thông tin**
- **Thực hiện**: dùng lựu đạn, vào theo thứ tự
- **Đặt bom**
- **Giữ bom** sau khi đặt

Mỗi pha có điều kiện chuyển sang pha sau và điều kiện hủy.

| Chiến thuật | Mô tả |
| --- | --- |
| `Default` | Đầu vòng rải quân lấy thông tin: 1 người ở Đường lớn, 2 ở Công viên, 1 ở Hẻm nhỏ, 1 mang bom ở giữa. Khoảng giây 40–60, dồn vào khu nào yếu nhất theo bảng thông tin |
| `RushA` / `RushB` | Cả đội lao vào ngay, dùng khói và chớp lúc vào, đi sát nhau để kịp bắn trả khi đồng đội bị hạ |
| `SplitA` | 2 người đi Đường lớn, 3 người đi qua Nối A từ Công viên, **vào cùng lúc** (đồng bộ thời điểm, mục 6.2) |
| `SplitB` | 2 người đi Hẻm nhỏ, 3 người đi qua Nối B |
| `FakeA_HitB` | Ném lựu đạn và gây tiếng động ở A, 1 người ở lại ồn ào, 4 người xoay sang B |
| `Eco` / `ForceBuy` | Theo tình hình kinh tế: Eco thì đi gom 5 người, ưu tiên bắn trả nhanh; ForceBuy thì đánh nhanh |
| `Lurk` | Kết hợp với chiến thuật khác: 1 bot có tính cách "đánh lén" đi một mình về hướng ngược lại để chặn địch xoay quân |

### 5.2 Chiến thuật phe Phòng thủ (cảnh sát)

| Chiến thuật | Mô tả |
| --- | --- |
| `Standard_2_1_2` | 2 người giữ A, 1 người ở Công viên, 2 người giữ B |
| `StackA` / `StackB` | 4 người dồn về một khu, 1 người canh khu kia. Chọn khi mô hình đối thủ (mục 10.3) cho thấy phe Tấn công hay đánh khu đó |
| `AggroMid` | Đầu vòng 1–2 bot dâng lên Công viên lấy mạng, rồi lùi về |
| `Retake` | Khi một khu bị mất: không vào lẻ tẻ; tập hợp đủ người ở các hướng vào, ném khói và chớp, rồi chiếm lại cùng lúc |

### 5.3 Phân vai trong vòng

- **Vai trò:** mở đường (Entry), theo sau bắn trả (Trader), yểm trợ ném lựu (Support), bắn tỉa (AWPer), đánh lén (Lurker), giữ khu bom (Anchor, phe Phòng thủ), xoay quân (Rotator, phe Phòng thủ).
- **Cách phân:** dựa trên tính cách, súng đang cầm (AWP thì làm bắn tỉa) và vị trí hiện tại.
- **Người chơi thật:** được gán vai trò suy ra từ hướng di chuyển. Nếu trong 15 giây đầu người chơi đi về một hướng, chiến thuật được điều chỉnh để ăn khớp:
  - phe Tấn công: đánh khu đó, hoặc dùng người chơi làm mũi phụ khi đã chia quân,
  - phe Phòng thủ: dời bot khỏi chỗ người chơi đang giữ để không chồng vị trí.

### 5.4 Nhịp vòng

**Ngân sách thời gian phe Tấn công:** chỉ còn khoảng ≤ 35 giây là quyết định bắt buộc phải vào. Nếu đến giây 25 chưa vào được khu nào, chuyển sang **dồn vào khu gần nhất**.

**Đếm ngược theo quân số:** mỗi khi một bên mất người, đánh giá lại toàn bộ:
- **Phe Tấn công còn nhiều người hơn** → đẩy nhanh.
- **Phe Tấn công ít người hơn mà thời gian còn nhiều** → chờ, gom quân, dùng lựu đạn rồi đánh tập trung.
- **Phe Phòng thủ ít người hơn sau khi bom đã đặt:**
  - Gỡ bom chỉ khi kịp: thời gian còn lại lớn hơn thời gian gỡ cộng thời gian chạy tới bom cộng 1 giây.
  - Không kịp thì **lui về giữ súng** cho vòng sau.

### 5.5 Kinh tế (`Economy`)

**Quyết định theo tiền cả đội:**
- Đa số không đủ tiền mua đủ (súng trường + giáp + bộ lựu đạn) → **Eco** cả đội.
- Ngoại lệ: các vòng mua súng lục đầu hiệp.
- Thua liên tiếp thì đến vòng phải dồn hết tiền theo bảng thưởng thua.

**Chia đồ trong đội:**
- **Cho mượn súng:** người dư tiền có thể mua súng cho đồng đội, tức vứt súng xuống cho đồng đội nhặt.
- **Lựu đạn chia theo vai:** người yểm trợ mang khói và chớp, người mở đường mang chớp, người giữ khu mang lựu cháy.

**Học kinh tế:** ghi tỉ lệ thắng theo từng loại vòng (Eco, Force, Full) để điều chỉnh ngưỡng quyết định.

---

## 6. Phối hợp nhóm

### 6.1 Chờ đồng đội và tập hợp

- **Điểm tập hợp:** mỗi pha *Thực hiện* có điểm tập hợp (staging point) nằm khuất tầm nhìn của khu bom.
- **Điều kiện được tiến vào:** khi ít nhất **N** đồng đội đã có mặt trong bán kính 10 m của điểm tập hợp (mặc định N = 3, đánh nhanh thì 2), hoặc hết thời gian chờ.
- **Ngoại lệ:**
  - Người đánh lén và người cố ý làm mồi giả không phải chờ.
  - Không có ai đi lẻ vào khu bom trừ khi bảng thông tin báo khu đó **trống**.

### 6.2 Đồng bộ thời điểm khi chia quân

Hai nhóm tính thời gian tới đích. Nhóm gần hơn đi chậm lại (Shift) hoặc đứng chờ ở góc an toàn, sao cho hai nhóm ló vào cùng lúc, lệch nhau không quá ±1,5 giây.

### 6.3 Đội hình và bắn trả (trade)

- **Khoảng cách theo người mở đường:** người bắn trả đi sau người mở đường 2–4 m, lệch một bên để không cùng bị một tầm bắn ăn cả hai.
- **Khi người mở đường giao tranh:** người bắn trả có tối đa **1,2 giây** để đổi tầm nhìn sang vị trí của kẻ bắn. Nếu người mở đường chết, người bắn trả ló ngay vào góc đó (đã ngắm sẵn).
- **Không đứng thành hàng dọc** trong cửa hẹp. Không ném lựu chớp vào chỗ đồng đội đang nhìn (mục 8.4).

### 6.4 Xoay quân và tiếp viện

- **Tiếp viện của phe Phòng thủ:** tín hiệu một khu bị tấn công gồm tiếng súng liên tục, đồng đội chết, thấy từ 2 địch trở lên, hoặc nghe tiếng đặt bom. Khi nhận tín hiệu, bot xoay quân và bot ở Công viên di chuyển tới.
- **Chống bị lừa:** nếu chỉ có 1 nguồn tin yếu (ví dụ 1 tiếng lựu đạn, không thấy người), anchor **giữ nguyên vị trí**, chỉ bot xoay quân dịch lại gần.
  - Ghi lại các lần bị lừa vào dữ liệu học, để lần sau tăng ngưỡng.
- **Xoay quân phải đi đường an toàn:** đi đường có chi phí nguy hiểm thấp, không chạy thẳng qua tầm bắn đã biết. Lúc tới gần thì chuyển sang đi chậm.
- **Phe Tấn công chuyển hướng:** nếu đang đánh A mà gặp ≥ 3 phòng thủ ở A, cân nhắc đổi sang B **khi còn đủ thời gian**, tức thời gian di chuyển nhỏ hơn thời gian còn lại trừ 25 giây.

### 6.5 Yểm trợ đồng đội đang giao tranh

- **Gọi tiếp viện:** khi đồng đội báo đang giao tranh, bot rảnh gần nhất chấm điểm việc tới hỗ trợ theo khoảng cách, nhiệm vụ hiện tại và lợi thế quân số.
- **Ưu tiên bắn chéo:** chọn vị trí nhìn được kẻ địch từ **một góc khác** với đồng đội (dùng ma trận tầm nhìn). Không ló cùng một cửa với đồng đội.
- **Hồi máu không có**, nên đồng đội yếu máu được ưu tiên rút về phía sau, còn bot đầy máu lên thế chỗ.

---

## 7. Hành vi cá nhân (`BotBrain` chấm điểm)

Mỗi hành vi có hàm `score(ctx) → [0..1]` và `run(ctx)`. Bot chọn hành vi có điểm cao nhất. Để tránh đổi qua đổi lại liên tục, giữ quán tính bằng cách cộng +0,1 điểm cho hành vi đang chạy.

| Hành vi | Khi nào điểm cao |
| --- | --- |
| `FollowPlan` | Có nhiệm vụ từ đội và chưa có giao tranh |
| `Engage` | Thấy địch và đã qua thời gian phản xạ |
| `TakeCover` / `Reposition` | Đang bị bắn mà không thấy địch, máu < 50%, hoặc đang ở chỗ trống trải |
| `Retreat` | Đối phương đông hơn ở khu vực (mục 7.1) |
| `Regroup` | Đang đi lẻ và kế hoạch cần gom quân |
| `CheckAngles` | Đang di chuyển qua khu vực chưa được kiểm tra (mục 7.2) |
| `HoldAngle` | Phòng thủ đang giữ vị trí, hoặc Tấn công giữ bom sau khi đặt |
| `Investigate` | Nghe tiếng động lạ mà chưa có thông tin |
| `UseUtility` | Có lựu đạn phù hợp với tình huống (mục 8) |
| `Trade` | Đồng đội ở gần vừa bị hạ |
| `PlantBomb` / `DefuseBomb` | Mang bom ở khu đã an toàn / bom đã đặt và kịp gỡ |
| `FakeDefuse` | Gỡ bom 1–2 giây rồi dừng để dụ địch ló ra (bot có tính cách liều lĩnh) |
| `SaveWeapon` | Vòng đã hết hy vọng thắng (mục 7.1) |
| `PickUpWeapon` | Có súng tốt hơn rơi gần đó và đang an toàn |
| `Reload` | Hết băng hoặc dưới 30% băng, và không thấy địch (núp vào chỗ nấp rồi mới nạp) |

### 7.1 Rút lui, giữ súng, không cố chấp

**Chỉ số lực lượng cục bộ** của một bot:

```
ally  = Σ (sức mạnh × độ gần) của đồng đội trong bán kính 15 m, tính cả bản thân
enemy = Σ (sức mạnh × độ tin cậy × độ gần) của địch ước lượng trong vùng và các vùng kề
sức mạnh = (máu/100) × (giáp ? 1,15 : 1) × hệ số súng (AWP 1,4; súng trường 1,0; SMG 0,8; súng lục 0,6)
R = ally / max(enemy, 0,01)
```

**Khi nào rút lui:**
- Rút lui khi **R < 0,6** và **chưa bị cam kết**.
  - Phe Tấn công bị cam kết khi bom đã đặt.
  - Phe Phòng thủ bị cam kết khi thời gian sắp hết, hoặc là người duy nhất có thể gỡ bom.
- Khi rút, lùi về điểm nấp gần nhất nằm khuất tầm nhìn của địch, phía đồng đội. Vừa lùi vừa giữ tâm ngắm về hướng địch (đi giật lùi, không quay lưng).
- Máu < 35% và đang thấy địch: chỉ đánh tiếp nếu địch cũng yếu máu (biết qua sát thương mình đã gây ra). Nếu không thì cắt tầm nhìn và lùi.

**Giữ súng (`SaveWeapon`):** khi một chọi nhiều, thời gian không đủ và súng đắt. Tính bằng:

```
P(thắng) ≈ hàm của (R, thời gian còn lại, trạng thái bom) < 0,15  và  giá súng > 2.700
```

Khi đó bot tránh giao tranh, trốn tới vùng mà địch ít khả năng tới nhất.

**Không đuổi theo địch quá xa:** sau khi hạ 1 địch, không chạy theo con thứ hai qua cửa ải khi chưa có đồng đội đi kèm.

### 7.2 Kiểm tra góc như người thật

- **Bản đồ xác suất địch nấp:** mỗi bot giữ xác suất cho các góc nguy hiểm trong vùng xung quanh.
  - Ban đầu lấy theo độ phổ biến đã học, nhân với khả năng địch kịp tới đó theo thời gian vòng.
  - Khi đã nhìn thấy góc đó trống, xác suất về 0, rồi tăng dần lại theo thời gian địch có thể quay lại.
- **Thứ tự kiểm tra:** khi di chuyển, tâm ngắm luôn đặt ở **góc có xác suất cao nhất chưa được kiểm tra**, ở độ cao đầu tương ứng (đứng hoặc ngồi). Kiểm tra lần lượt từng góc, không xoay vòng loạn xạ.
- **Ló góc kiểu cắt bánh (slice the pie):**
  - Khi tiến tới góc khuất, đứng xa tường. Đi chậm theo cung tròn để lộ ra từng phần nhỏ của góc, tâm ngắm đặt sẵn ở mép góc.
  - Góc nguy hiểm cao, nhất là khi nghi có bắn tỉa: dùng **ló nhanh rồi rút (jiggle)** để dụ địch bắn trước, hoặc ném chớp rồi mới ló.
- **Chia góc khi đi nhóm:** các bot trong một nhóm **chia nhau góc**. Mỗi góc chỉ cần một bot nhìn; `Blackboard` ghi lại góc nào đã có người ngắm. Nhờ vậy cả đội kiểm tra được nhiều hướng cùng lúc, kể cả phía sau lưng: người đi cuối thỉnh thoảng nhìn lại đường vừa đi.
- **Khi giữ vị trí:**
  - Đứng ở góc lệch (off-angle) hoặc lùi xa mép tường.
  - Sau mỗi lần bắn, đổi vị trí khoảng 1 trên 3 lần.
  - Không giữ đúng một góc quá 20–30 giây liền: thỉnh thoảng đổi vị trí theo tính cách kiên nhẫn.

---

## 8. Lựu đạn: đúng lúc, đúng chỗ

### 8.1 Mô phỏng lựu đạn (`GrenadeSim`)

Dùng **đúng vật lý trong game**: trọng lực, vận tốc ném của `Throw` và `Lob`, nảy khi va chạm các hộp với hệ số đàn hồi, ma sát, thời gian nổ của từng loại. Viết dưới dạng hàm thuần để chạy được cả trong game lẫn headless.

### 8.2 Kho điểm ném (`LineupDB`)

**Sinh sẵn** bằng script `npx tsx src/ai/sim/genLineups.ts`, chạy một lần lúc build, kết quả lưu vào `lineups_pho_cho.json`.

**Mục tiêu cần tìm điểm ném:**
- Khói: chắn đường nhìn từ khu xuất phát Phòng thủ sang khu bom, chắn cửa ải chính, chắn tầm nhìn từ góc giữ quen thuộc.
- Chớp: nổ phía trên tường, ngay trước mắt các vị trí giữ góc.
- Lựu cháy: đốt các góc khuất trong khu bom (sau xe tải, sau sạp hàng), đốt điểm đặt bom phổ biến.

**Cách tìm:** với mỗi mục tiêu, lấy mẫu vị trí đứng trong vùng an toàn (khuất tầm nhìn khu bom) và lấy mẫu góc ngắm (yaw/pitch). Mô phỏng từng lần ném, giữ lại những lần rơi trong bán kính 1,5 m của mục tiêu, ưu tiên lần ném dễ (đứng yên, không cần nhảy).

**Mỗi bản ghi trong kho gồm:**

```ts
{ id, purpose: 'smoke_cross_A' | 'flash_entry_B' | 'molly_truck_B' | ...,
  type: 'luu_khoi' | 'luu_chop' | 'luu_chay' | 'luu_no',
  from: Vec3, yaw: number, pitch: number, throwKind: 'Throw' | 'Lob',
  land: Vec3, flightTime: number, side: 'T' | 'CT', tags: string[],
  stats: { used: 0, success: 0 } }   // success cập nhật khi học
```

**Ném linh hoạt khi không có điểm ném sẵn:** tìm điểm ném ngay lúc chơi, bằng cách mô phỏng khoảng 20–40 hướng ném. Chạy trong worker, hoặc rải việc này qua nhiều khung hình.

### 8.3 Khi nào ném loại nào

| Tình huống | Hành động |
| --- | --- |
| Pha *Thực hiện* của phe Tấn công | Người yểm trợ ném khói theo kế hoạch **trước khi** mở đường 1–2 giây; khói phải "nở" xong thì mới vào |
| Sắp ló vào góc nghi có địch | Ném chớp nổ ngay trước góc đó (pop-flash), ló vào trong 0,3 giây sau khi nổ |
| Biết ≥ 2 địch đứng gần nhau (bán kính 4 m) hoặc 1 địch đang nấp cố định | Ném lựu nổ vào vị trí ước lượng |
| Địch đang gỡ bom, hoặc đang đặt bom (nghe tiếng) | Ném lựu cháy hoặc lựu nổ vào quả bom |
| Phe Phòng thủ nghe nhiều tiếng chạy tới cửa ải | Ném lựu cháy hoặc lựu nổ chặn cửa ải để câu giờ |
| Phe Phòng thủ chiếm lại khu bom (`Retake`) | Khói che các vị trí giữ bom, chớp trước khi vào |
| Sắp gỡ bom mà còn địch ở xa | Ném khói lên quả bom rồi gỡ trong khói |
| Đang rút lui | Ném khói giữa mình và địch để cắt tầm nhìn |

**Thời điểm ném:**
- Tính trước thời gian lựu đạn bay tới đích. Ném sớm hơn đúng bằng khoảng đó, sao cho lựu đạn nổ hoặc khói nở vừa lúc đồng đội cần.
- Mỗi lần ném phải tính đủ thời gian của hoạt ảnh: rút chốt khoảng 0,42 giây và vung tay ném cho tới lúc lựu đạn rời tay (khoảng 0,4 giây).

### 8.4 Không gây hại cho đồng đội

- **Lựu chớp:** không ném nếu điểm nổ nằm trong hình nón nhìn của đồng đội ở gần mà không bị che, hoặc nếu đồng đội đang ở vị trí sắp ló ra.
- **Lựu nổ và lựu cháy:** không ném nếu điểm nổ cách đồng đội dưới 6 m.
- **Báo trước khi ném:** gửi câu báo cho đội, ví dụ *"Ném chớp vào Chợ!"*. Đồng đội nhận báo sẽ quay mặt đi 0,5 giây.

---

## 9. Ngắm bắn giống người (`Aim`) và độ khó

- **Thời gian phản xạ** lấy theo phân phối log-normal, trung bình theo độ khó:

  | Độ khó | Phản xạ trung bình |
  | --- | --- |
  | Dễ | 650 ms |
  | Thường | 420 ms |
  | Khó | 250 ms |

  Phản xạ chậm thêm khi:
  - địch xuất hiện ở rìa tầm nhìn (+30%),
  - bot đang di chuyển (+15%),
  - bot vừa bị lóa.

  Phản xạ nhanh hơn 40% khi địch xuất hiện đúng chỗ bot đang ngắm sẵn (pre-aim).
- **Chuyển động tâm ngắm** mô phỏng tay người (mô hình gần với định luật Fitts):
  - Kéo tâm nhanh về phía mục tiêu nhưng **hơi lố hoặc hụt**, rồi chỉnh lại trong 2–3 nhịp nhỏ.
  - Sai số cuối cùng tỉ lệ với khoảng cách và tỉ lệ nghịch với chỉ số `tay ngắm`.
- **Nhắm vào đâu:**
  - Bot khó ưu tiên ngắm đầu.
  - Bot thường thì đầu và ngực trộn lẫn.
  - Bot dễ chủ yếu ngắm ngực.
- **Ghìm giật:** bot kéo tâm ngược theo mẫu giật của từng súng, với độ chính xác theo độ khó (từ 30% đến 90% mức bù cần thiết).
  - Bắn xa thì bắn từng phát hoặc từng loạt ngắn.
  - Bắn gần thì xả cả băng.
- **Bắn đúng tư thế:**
  - Dừng lại hẳn rồi mới bắn (counter-strafe), đúng luật độ chính xác của game. Bot dễ đôi khi quên, vẫn vừa chạy vừa bắn.
  - Súng bắn tỉa thì mở ống ngắm, chờ ổn định 0,2–0,4 giây rồi bắn. Bắn xong kéo khóa nòng thì tự lùi về chỗ nấp.
- **Bắn xuyên vật thể:** chỉ bắn xuyên các vật có `penetrable = true`, và chỉ khi trí nhớ cho biết có địch phía sau với độ tin cậy > 0,6.
- **Tính cách** (lấy ngẫu nhiên đầu trận, nằm trong khoảng giới hạn của độ khó):
  - `liều lĩnh` (0..1): ảnh hưởng ngưỡng R khi rút lui, tần suất ló nhanh, có giả vờ gỡ bom hay không.
  - `kiên nhẫn` (0..1): thời gian giữ góc, sẵn lòng chờ đồng đội.
  - `tay ngắm` (0..1): sai số ngắm.
  - `làm việc nhóm` (0..1): độ sát sao khi bắn trả, tần suất báo vị trí.

---

## 10. Học và tự tìm cách thắng

Cách học phải **giải thích được và chạy nhẹ**, không cần mạng nơ-ron. Dữ liệu học lưu theo từng map, bằng `localStorage` trong trình duyệt hoặc file JSON khi chạy headless. Có nút **"Xóa dữ liệu học"** trong menu.

### 10.1 Chọn chiến thuật bằng bandit (`StrategyBandit`)

- Mỗi phe dùng **Thompson sampling** trên các chiến thuật hợp lệ ở tình huống hiện tại. Tình huống được xác định theo: loại vòng kinh tế, tỉ số, và vòng đó là đầu hay cuối hiệp.
- **Điểm thưởng của một vòng:**

  ```
  thắng vòng 1,0
  + 0,3 × (số địch hạ − số đồng đội chết)/5
  + 0,2 nếu đặt được bom (phe Tấn công) hoặc gỡ được bom (phe Phòng thủ)
  ```

  Tổng được kẹp trong khoảng 0..1.
- **Chống bị đoán bài:** sau khi thua 2 vòng liên tiếp cùng một chiến thuật, tạm thời giảm tham số prior của chiến thuật đó.
- **Không lặp bài:** không dùng cùng một bài quá 3 vòng liên tiếp, trừ khi bài đó thắng liên tục.

### 10.2 Bản đồ nhiệt

- **Ghi nhận:** mỗi vòng ghi lại vị trí bot chết, vị trí kẻ đã hạ bot, vị trí bot hạ được địch, và vị trí đầu tiên địch được phát hiện.
- **Cập nhật kiến thức:**
  - Tăng `độ phổ biến` của góc nguy hiểm gần chỗ địch hay nấp.
  - Tăng chi phí nguy hiểm của các ô hay bị bắn chết khi đi qua.
- **Dùng khi chơi:** bot ưu tiên kiểm tra, ném lựu chớp hoặc ném lựu cháy vào những góc này.
- **Lãng quên dần:** nhân hệ số suy giảm 0,97 sau mỗi trận, để bot thích nghi với thay đổi.

### 10.3 Mô hình người chơi thật (`OpponentModel`)

Người chơi thật được theo dõi riêng, vì đó là đối thủ đáng học nhất. Ghi nhận:

- vùng người chơi đi qua theo từng mốc thời gian vòng (0–15 giây, 15–35 giây, 35–60 giây, trên 60 giây),
- khu bom người chơi hay đánh hoặc hay giữ,
- vị trí người chơi hay giữ góc,
- loại súng hay mua,
- mức độ hay lao lên sớm (rush).

**Dùng mô hình:**
- **Phe Phòng thủ:** dồn quân hoặc đặt bẫy bắn chéo ở chỗ người chơi hay đi.
- **Phe Tấn công:** tránh hướng người chơi hay giữ, hoặc ném lựu chớp và lựu cháy vào đúng góc quen của người chơi.

**Giới hạn để vẫn công bằng:** mô hình chỉ thay đổi **xác suất chọn** chiến thuật và góc cần kiểm tra. Nó không bao giờ cho bot biết vị trí của người chơi trong vòng đang đấu.

### 10.4 Học điểm ném

- **Ghi kết quả:** mỗi lần ném theo một điểm ném trong kho, ghi lại lựu đạn có trúng mục tiêu không:
  - khói có thật sự chắn được đường nhìn không,
  - chớp có làm lóa được ai không,
  - lựu nổ hoặc lựu cháy có gây sát thương không.
- **Chọn điểm ném:** ưu tiên điểm có `success/used` cao. Điểm nào tỉ lệ dưới 20% sau 10 lần ném thì ngưng dùng.

### 10.5 Tự chơi để tinh chỉnh (headless)

Script `runSim.ts --selfplay --rounds 2000` cho bot đấu bot.

**Tinh chỉnh tham số:**
- Dùng chiến lược tiến hóa đơn giản (CEM hoặc (1+λ)-ES) cho các ngưỡng trong `config`: ngưỡng R khi rút lui, thời gian chờ tập hợp, khoảng cách bắn trả, thời điểm dồn vào khu bom...
- Mục tiêu là tỉ lệ thắng trước một bản bot cố định làm mốc.
- **Không bao giờ** được chỉnh thời gian phản xạ hay độ chính xác ngắm vượt bảng độ khó.

**Kết quả:** bộ tham số tốt nhất lưu vào `src/ai/tuned_pho_cho.json`, được commit cùng code.

**Báo cáo sau mỗi lần chạy** gồm: tỉ lệ thắng từng phe, tỉ lệ đặt bom, thời gian trung bình tới lúc đặt bom, số lần gây lóa đồng đội, số lần chết khi đi một mình, tỉ lệ bắn trả thành công, và tỉ lệ thành công của từng chiến thuật.

---

## 11. Gỡ lỗi và quan sát

**Lớp gỡ lỗi**, bật bằng phím **F3**, hiển thị:
- tầm nhìn hình nón của từng bot,
- đường đi của từng bot,
- hành vi hiện tại kèm điểm số,
- vai trò và chiến thuật của đội,
- bản đồ nguy hiểm,
- các góc đang kiểm tra,
- ước lượng địch trên `Blackboard`,
- quỹ đạo lựu đạn dự kiến,
- điểm ném đang dùng.

**Phím xem riêng một bot:** **F4** chuyển qua lại giữa các bot, **F5** hiện bảng chấm điểm của tất cả hành vi của bot đang xem.

**Nhật ký sự kiện** dạng JSON, mỗi dòng một sự kiện, cho mỗi vòng. Dùng cho trận đấu headless và để chẩn đoán lỗi.

---

## 12. Các bước triển khai (mỗi bước một commit, có test)

| Bước | Nội dung | Tiêu chí xong |
| --- | --- | --- |
| 0 | Đọc code, viết `AI_CURRENT_STATE.md`, đề xuất kế hoạch | Người dùng duyệt |
| 1 | `SeededRandom`, `config`, chạy trận headless (luật vòng, bom, kinh tế; bot di chuyển đơn giản) | `runSim --rounds 50` chạy xong, có tất định |
| 2 | NavMesh 1 m, A*, làm mượt đường, chi phí động | Unit test: tìm được đường giữa mọi cặp điểm xuất phát → khu bom; không đi xuyên hộp va chạm |
| 3 | `Visibility`, `Perception`, `SoundBus`, `Memory`, `Blackboard`, câu báo tiếng Việt | Test: không phát hiện địch sau tường; nghe tiếng chạy trong 25 m; đi chậm thì không phát ra tiếng |
| 4 | `TacticalMap`: vùng, cửa ải, điểm nấp, góc nguy hiểm, ma trận tầm nhìn (worker + cache) | Thời gian tính sẵn < 3 giây; lớp gỡ lỗi hiển thị đúng |
| 5 | `Aim` + `Motor`: phản xạ, sai số ngắm, ghìm giật, dừng rồi bắn, cắt bánh, ló nhanh | Thống kê phản xạ trung bình đúng bảng độ khó ±10% |
| 6 | `BotBrain` chấm điểm + các hành vi cơ bản: `Engage`, `TakeCover`, `Reload`, `CheckAngles`, `HoldAngle`, `Investigate` | Bot không bắn qua tường; nạp đạn sau chỗ nấp ≥ 80% số lần |
| 7 | `TeamBrain`: chiến thuật hai phe, phân vai, tập hợp, đồng bộ thời điểm, xoay quân, chiếm lại khu bom, kinh tế | Ở chế độ tự chơi, phe Tấn công đặt được bom trong ≥ 45% số vòng khi hai bên cùng độ khó |
| 8 | `Retreat`, `SaveWeapon`, `Trade`, hỗ trợ bắn chéo, `FakeDefuse`, `PickUpWeapon` | Tỉ lệ chết khi 1 chọi ≥ 3 mà không gây sát thương giảm ≥ 30% so với bước 7; tỉ lệ bắn trả thành công ≥ 35% |
| 9 | `GrenadeSim`, `genLineups`, `UseUtility`, chống gây hại đồng đội | ≥ 6 điểm ném khói và ≥ 6 điểm ném chớp cho mỗi khu bom; tỉ lệ ném chớp làm lóa đồng đội < 5% |
| 10 | Học: bandit, bản đồ nhiệt, mô hình người chơi, học điểm ném, lưu dữ liệu, nút xóa dữ liệu | Sau 300 vòng tự chơi, chiến thuật kém nhất bị chọn ít hơn chiến thuật tốt nhất ≥ 3 lần |
| 11 | Tinh chỉnh bằng tự chơi, cân bằng độ khó, lớp gỡ lỗi hoàn chỉnh | Báo cáo mô phỏng đạt mọi tiêu chí ở mục 13 |

---

## 13. Tiêu chí nghiệm thu tổng

1. **Không gian lận:** có test tự động kiểm tra bot không bao giờ nhắm hoặc bắn vào địch mà nó không thấy, không nghe được và cũng không có trong `Memory`. Ngoại lệ duy nhất là bắn xuyên vật có `penetrable = true` với độ tin cậy > 0,6.
2. **Giống người:** chạy 200 vòng ở độ khó *Thường*, mỗi chỉ số phải nằm trong khoảng:

   | Chỉ số | Khoảng chấp nhận |
   | --- | --- |
   | Phản xạ trung bình | 350–500 ms |
   | Tỉ lệ bắn trúng đầu | 15–35% |
   | Tỉ lệ ló nhanh rồi rút khi gặp góc nguy hiểm | 20–60% |
   | Tỉ lệ đi lẻ vào khu bom khi chưa có thông tin | < 10% |

3. **Chiến thuật:** phe Tấn công dùng ít nhất 4 chiến thuật khác nhau trong 13 vòng. Pha *Thực hiện* luôn có lựu đạn khi đội có đủ tiền mua.
4. **Rút lui:** khi R < 0,6 và chưa bị cam kết, bot rút lui trong vòng 1 giây ở ≥ 80% số lần.
5. **Phối hợp:** khi chia quân, độ lệch thời điểm vào khu bom giữa hai nhóm có trung vị ≤ 1,5 giây. Phe Phòng thủ xoay quân tới khu bị tấn công trong vòng 12 giây sau khi có tín hiệu mạnh.
6. **Hiệu năng:** thời gian AI ≤ 2 ms mỗi khung hình (trung bình) và ≤ 5 ms (percentile 99) với 9 bot. Phần tính sẵn chạy trong worker, không làm đơ màn hình.
7. **Học:** khi người chơi đánh một khu bom 5 vòng liên tiếp, phe Phòng thủ tăng số người giữ khu đó ở các vòng sau, nhưng vẫn để ít nhất 1 người giữ khu kia.

---

## 14. Những điều KHÔNG được làm

- Không đọc vị trí địch trực tiếp từ trạng thái game cho việc ra quyết định.
- Không cho bot nhìn xuyên tường hoặc xuyên khói, không cho bot biết chính xác vị trí địch qua âm thanh.
- Không dùng thư viện AI nặng hoặc mạng nơ-ron. Không gọi API bên ngoài trong lúc chơi.
- Không thay đổi luật chơi, sát thương súng hay kinh tế để bot dễ thắng.
- Không xóa hoặc đổi tên node trong các file `.glb`; chỉ đọc dữ liệu từ đó.
- Không gom toàn bộ AI vào một file lớn. Không để hằng số rải rác ngoài `config.ts`.

Khi gặp chỗ mơ hồ, hãy ghi giả định vào `docs/AI_DECISIONS.md` rồi tiếp tục làm. Chỉ dừng lại hỏi khi quyết định đó ảnh hưởng tới luật chơi hoặc kiến trúc chung.
