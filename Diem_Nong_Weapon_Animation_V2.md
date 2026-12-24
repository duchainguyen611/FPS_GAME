# ĐIỂM NÓNG — ĐẶC TẢ ANIMATION SÚNG VÀ BÀN TAY FPS V2

**Dành cho:** Codex Code / AI lập trình game trong VS Code  
**Dự án:** Điểm Nóng  
**Ưu tiên:** Góc nhìn thứ nhất, rút súng (Equip/Draw), bàn tay và từng ngón tay, thay đổi trạng thái giảm thanh trong game.  
**Tư liệu tham khảo:** Video MP4 người dùng cung cấp, “Biểu diễn tất cả Weapons trong CS2”, nguồn: https://www.youtube.com/watch?v=m1VYPKNr1oE

---

## 1. Yêu cầu cốt lõi dành cho Codex

Hãy đọc toàn bộ tài liệu này, sau đó khảo sát mã nguồn, các model GLB, skeleton, animation, hệ thống vũ khí và camera hiện có của Điểm Nóng trước khi sửa bất kỳ file nào.

Mục tiêu là làm cho tay và súng FPS có chất lượng chuyển động tự nhiên, có trọng lượng và sự tiếp xúc đáng tin như các FPS chất lượng cao. Tham khảo video về nguyên lý chuyển động, nhưng thiết kế tư thế, nhịp điệu, đường chuyển động, găng tay, âm thanh và clip **nguyên bản dành riêng cho Điểm Nóng**. Không sao chép asset, rig, keyframe, texture, găng tay hay animation của CS2.

Không được chỉ di chuyển nguyên khối model súng và hai bàn tay như một object cứng. Tay, cổ tay, cẳng tay, từng ngón và phụ kiện phải có khả năng chuyển động phối hợp. Tay không được bay lơ lửng, xuyên mesh, đổi kích thước hay dịch chuyển tức thời.

- Giữ nguyên mô hình, màu sắc đặc trưng của Điểm Nóng, trừ khi người dùng duyệt phương án sửa asset.
- Không sửa sát thương, tốc độ bắn, độ giật gameplay, đạn, thông số ADS, tính năng mạng, inventory hoặc các cơ chế cân bằng hiện có.
- Mọi thời lượng trong tài liệu là **đề xuất thiết kế hình ảnh**, không phải số liệu đo chính xác của video. Nếu hệ thống đã có thời gian equip, dùng thời gian gameplay hiện hành để retime clip.
- Ưu tiên asset thực tế có trong repo. Danh mục bên dưới là bộ profile tham khảo; không tự thêm vũ khí, thay đổi danh sách mua súng hay tạo cơ chế giảm thanh mới nếu game chưa hỗ trợ.
- Chỉ mô phỏng đồ họa phụ kiện trong game, không mô hình hóa cấu tạo hoặc thao tác kỹ thuật cơ khí ngoài đời.

## 2. Kết quả quan sát video

Video đã được kiểm tra bằng các khung hình lấy mẫu: dài khoảng 13 phút 26 giây, 1280 × 720, 60 FPS. Các mốc dưới đây là những khung hình quan sát được, không phải timecode bắt đầu/kết thúc chính xác của animation. Video có âm thanh nhưng chưa đánh giá âm thanh. Các khung hình rời không cho phép xác nhận thông số rig, từng góc xương hoặc toàn bộ chuyển động từng frame.

| Mốc video xấp xỉ | Nội dung quan sát | Bài học cho Điểm Nóng |
|---|---|---|
| 00:00–00:03 | Glock-18 từ ngoài khung hình xuất hiện; hai tay phối hợp rồi súng ổn định ở giữa vùng nhìn. | Equip phải có giai đoạn xuất hiện, phối hợp tay, ổn định; không dùng chung một chuyển động cứng. |
| 00:05–00:11 | Glock-18 nghiêng để lộ cạnh súng; tư thế các ngón thay đổi khi một tay giữ súng và khi trở về tư thế hai tay. | Rig ngón phải có nhiều pose; cổ tay có khả năng nghiêng độc lập với cẳng tay. |
| 00:37–00:43 | USP-S: các khung hình thể hiện tay phải giữ model, tay trái tương tác với phụ kiện hình trụ; hình ảnh sau đó cho thấy súng không còn phụ kiện. | Dùng mesh phụ kiện riêng, chuyển liên kết đồ họa và trạng thái nhất quán; hình ảnh tay phải khớp điểm tiếp xúc. |
| 01:00–01:20 | P2000, P250: các tư thế một tay và hai tay xuất hiện trong phần trình diễn. | Mỗi loại súng ngắn cần pose bám phù hợp với kích thước tay cầm. |
| 01:40 | Dual Berettas: hai tay giữ hai model riêng. | Tạo hai chuỗi xương/điểm neo độc lập, tránh tay trái bị ép vào rig một súng. |
| 02:00–02:40 | Five-SeveN, CZ75-Auto, R8 Revolver: khác nhau về silhouette và tư thế cổ tay. | Không dùng một pose bàn tay giống hệt cho mọi súng ngắn. |
| 02:57–03:03 | Desert Eagle: model dài, các tư thế xoay tạo cảm giác khối lượng; ngón tay và cổ tay không tạo một khối rigid tuyệt đối. | Cần chuyển động có chịu lực và pose ngón phù hợp với thân súng lớn. |
| 03:20–04:26 | MP9, MAC-10, P90 trong những khung hình lấy mẫu. | Nhóm SMG gọn có thể dùng chuyển động ngắn, riêng biệt theo silhouette. |
| 05:33 | Sawed-Off xuất hiện ở tư thế nghiêng, lộ thân súng. | Khi trình diễn, silhouette nên rõ, nhưng equip trong trận phải nhanh gọn. |
| 06:40 | Negev có thân súng lớn và chiếm nhiều diện tích hình ảnh hơn súng ngắn. | Hạn chế overshoot, gợi trọng lượng bằng ease-in/out và cẳng tay thay vì chỉ lắc camera. |
| 07:46 | FAMAS ở tư thế sẵn sàng. | Cần điểm neo tay riêng cho thân súng compact/bullpup. |
| 07:56–08:02 | AK-47: hai tay giữ ở hai vùng khác nhau, tay trái đỡ phần thân trước; model ổn định về pose FPS. | Tay trái và tay phải phải có mục tiêu IK riêng theo geometry của từng model. |
| 08:30–08:40 | M4A1-S: có hình ảnh model gắn phụ kiện, tay phụ tương tác với phụ kiện, sau đó thấy model ở trạng thái không gắn. | Thiết kế hai trạng thái mesh và clip chuyển đổi có thể hủy đúng cách. |
| 08:51–08:55 | M4A1-S: tay trái mở lòng bàn tay trước khi đổi tư thế; sau đó quay về pose đỡ. | Phân biệt rõ pose mở, tiếp cận, tiếp xúc, bám và thả; ngón không co đồng loạt như càng kẹp. |
| 08:56 | SG 553 có ống ngắm, silhouette khác rifle không có optic. | Kiểm tra độ thoáng màn hình và tránh tay che optic trong idle. |
| 10:00 | AWP ở một pose nhìn nghiêng, model dài. | Vũ khí dài cần đường đi riêng, không vung quá gần camera. |

**Kết luận:** Chất lượng cảm nhận không chỉ đến từ model súng đẹp. Bốn yếu tố quan trọng là bàn tay có hình dáng giải phẫu đúng, tư thế nắm thay đổi theo bề mặt vật thể, sự phối hợp hai tay và độ trễ/quán tính rất nhỏ giữa các bộ phận. Phần hướng dẫn tiếp theo là thiết kế mới cho Điểm Nóng, không phải bản dựng lại các hoạt ảnh trong video.

---

## 3. ƯU TIÊN SỐ 1 — Bàn tay và từng ngón tay

### 3.1. Kiểm tra và chuẩn hóa model

Trước khi viết animation, hãy xác định viewmodel hiện tại thuộc loại nào:

1. Model đã có armature, xương ngón, skin weights và animation clips: tái sử dụng, kiểm tra và sửa pose/weight tại các vùng cần thiết.
2. Model có hình bàn tay hoàn chỉnh nhưng chưa rig: rig riêng tay/cẳng tay, gán weights và export lại GLB có skin và animation.
3. Tay hiện là khối lập phương hoặc mesh nhập liền vào súng: không cố dùng code xoay một khối để giả làm ngón tay. Tách/tạo lại viewmodel tay nguyên bản với 5 ngón rõ ràng và mesh đủ topology tại khớp, sau đó rig.
4. Nếu không có công cụ dựng 3D hoặc chưa được cấp quyền truy cập file, báo rõ thiếu gì, đề xuất script Blender chạy được khi có Blender. Không khẳng định đã tạo rig hoàn chỉnh nếu chưa kiểm tra asset.

Yêu cầu hình ảnh:
- Hai bàn tay tỷ lệ người trưởng thành, lòng bàn tay và mu bàn tay có thể tích, phần tiếp giáp cổ tay không vuông cứng.
- Mỗi tay đủ 5 ngón; phân đốt có hình học mềm, chiều dài từng ngón khác nhau tự nhiên. Kẽ ngón rõ, không giống một miếng cao su ghép.
- Găng tay riêng của Điểm Nóng: giữ tông màu/đồng phục dự án, dùng chất liệu vải/da PBR có độ nhám tự nhiên, đường may có chủ đích, nếp gấp ở vùng ngón. Không chép thiết kế găng xanh, biểu tượng hoặc họa tiết trong video.
- Móng, da và găng phải hợp phối cảnh nguyên bản. Không bắt buộc găng hở ngón nếu không phù hợp nhân vật.
- Khi cầm model, vùng ngón chạm đúng bề mặt; không tạo khoảng hở lớn hoặc bóp xuyên mesh. Không dùng scaling bone để giả co ngón.
- Tay trái và tay phải có đối xứng giải phẫu hợp lý nhưng không mirror nguyên xi pose mọi lúc.

### 3.2. Cấu trúc skeleton (tên gợi ý, map vào rig có sẵn)

Mỗi tay có các chuỗi xương độc lập:
- upper_arm, forearm, hand/wrist;
- thumb: metacarpal / proximal / distal (tên và phân cấp theo rig);
- index, middle, ring, pinky: proximal / intermediate / distal;
- tùy chọn xương twist ở cẳng tay để xoay cổ tay không làm vặn mesh;
- IK target và elbow pole cho mỗi bên.

Đề xuất tối thiểu 15 joint ngón trên mỗi tay nếu rig dự án cho phép, cộng xương bàn tay/cẳng tay. Cấu trúc phải tương thích với glTF skin và engine của dự án; không tạo hai bộ rig chồng nhau làm biến dạng.

Với mỗi ngón:
- Đốt gần lòng bàn tay điều khiển mở/khép và độ cong chính.
- Đốt giữa và đốt đầu cong có liên hệ nhưng vẫn được điều khiển riêng.
- Ngón cái có pose đối diện lòng bàn tay, không sử dụng cùng trục/biên độ với bốn ngón còn lại.
- Áp dụng giới hạn góc giải phẫu theo trục local của rig. Không cho khớp uốn ngược, gập lệch bất thường hoặc duỗi quá mức.
- Skin weights chuyển tiếp mượt qua khớp; test khi duỗi, nắm nhẹ, nắm chặt và khi nhìn cận cảnh.

### 3.3. Thư viện pose ngón (pose library)

Tạo pose riêng được lưu theo **quaternion/local transform** của từng joint, không đặt một góc chung cho cả tay.

| Pose | Mục đích hình ảnh |
|---|---|
| Hand_Relaxed | Lòng bàn tay hơi khum, ngón co tự nhiên ở các mức khác nhau. |
| Hand_Open | Ngón mở vừa đủ, không xòe thẳng như nan quạt. |
| Hand_Reach | Cổ tay định hướng tới điểm neo; ngón hơi cong chuẩn bị tiếp xúc. |
| Grip_Pistol_R | Tay chính ôm phù hợp kích thước tay cầm của model súng ngắn. |
| Grip_Pistol_L | Tay phụ tựa vào vùng tay chính; không chồng xuyên các đốt. |
| Grip_Rifle_R | Tay chính ổn định theo grip riêng của model rifle. |
| Grip_Foreend_L | Tay phụ đỡ vùng thân trước theo hình học model, ngón có độ cong khác nhau. |
| Grip_Compact_L | Tay phụ cho model SMG/compact, khoảng cách ngón điều chỉnh theo kích thước. |
| Grip_Heavy_L | Pose tay phụ đủ chắc, phù hợp silhouette lớn của vũ khí nặng. |
| Grip_Dual_L / R | Hai tay bám hai model khác nhau, mỗi bên có pose và socket riêng. |
| Prop_Reach_L | Tay mở hướng tới prop phụ kiện hư cấu trong game. |
| Prop_Hold_L | Pose ôm prop phụ kiện 3D theo đường kính thực tế của model. |
| Prop_Release_L | Pose thả dần, ngón không bật thẳng đồng thời. |

Lưu pose dưới dạng asset tái sử dụng và có override per weapon. Có thể dùng pose blending theo weight 0–1, nhưng không blend xuyên bề mặt vật thể; cần qua pose mở/tiếp cận nếu hai pose không tương thích.

### 3.4. Cách animate từng ngón — không làm máy móc

- Khi tay tiến tới vật thể: chuyển động cổ tay và cẳng tay dẫn trước, các ngón chuyển từ relaxed sang reach.
- Khi lòng bàn tay tới vùng tiếp xúc: chuyển pose bám bằng blend mượt. Các ngón có lệch pha nhỏ, không đồng loạt giật vào cùng frame. Có thể thử lệch 1–3 frame ở 60 FPS, sau đó điều chỉnh bằng preview.
- Đầu ngón được định hướng về bề mặt model; ngón cái và các đốt không được xuyên vào vật thể.
- Khi tay đã bám: khóa hand target theo socket vật thể và giữ pose ngón ổn định. Chỉ thêm chuyển động rất nhỏ ở ngón/cẳng tay trong idle nếu không gây trượt.
- Khi thả: giảm weight của grip pose trước khi tay di chuyển ra xa; tay trở về relaxed hoặc pose tiếp theo. Không teleport cổ tay.
- Dùng pose riêng cho từng model; bề rộng grip, hướng local và vị trí contact thay đổi theo geometry chứ không theo tên súng.
- Ưu tiên ngón trỏ có pose riêng để chuyển giữa trạng thái hình ảnh nghỉ và sự kiện gameplay; không cho tất cả ngón cùng co theo hiệu ứng fire.
- Không thêm chuyển động ngón ngẫu nhiên liên tục trong lúc tay đang bám chặt.

### 3.5. Hệ thống điểm neo và giải quyết IK

Tạo hoặc ánh xạ các transform/socket trong hệ tọa độ local của model:
- right_grip, left_grip, left_grip_alt (nếu cần), right_contact, left_contact;
- attachment_visual_socket, prop_hand_socket;
- finger_contact_* tùy chọn, dùng cho các điểm tiếp xúc quan trọng;
- camera/viewmodel_root chỉ quản lý pose tổng, không thay thế skeleton;
- dual_left_grip, dual_right_grip cho cặp súng.

Mỗi socket gồm position, orientation và quy ước trục đã được kiểm tra. Không nhập tọa độ theo suy đoán khi chưa mở model GLB.

Thứ tự xử lý mỗi frame:
1. Cập nhật state machine từ trạng thái gameplay và clip đang chạy.
2. Sample animation của weapon root và các pose xương.
3. Áp dụng sway/bob rất nhẹ lên viewmodel root; tránh áp hai lần lên tay và súng.
4. Tính world/local target của tay theo socket hiện hành.
5. Giải IK cẳng tay, cổ tay, elbow pole; blend IK weight khi tay rời/tiếp xúc.
6. Blend pose ngón; áp điều chỉnh contact/giới hạn khớp với bề mặt model.
7. Cập nhật skinning, kiểm tra render clipping, sau đó render.

Quy tắc: một xương chỉ có một nguồn điều khiển cuối cùng. Không để animation clip, IK và procedural script tranh quyền ghi trục cổ tay. Nếu dùng engine không có IK sẵn, viết solver phù hợp hoặc bake đường xương bằng công cụ dựng 3D.

### 3.6. Tiêu chí nghiệm thu bàn tay

- [ ] Đủ 10 ngón hiển thị đúng khi pose mở; không dính bất thường, không mất ngón.
- [ ] Mỗi ngón có đốt xương và local pose riêng.
- [ ] Không rách mesh hoặc phồng/gãy khớp trong pose nắm.
- [ ] Tay tiếp xúc thật với mesh vũ khí hoặc prop ở góc nhìn FPS.
- [ ] Không ngón tay xuyên súng, xuyên găng tay còn lại hoặc phụ kiện trong clip.
- [ ] Không có frame tay dịch chuyển đột ngột khi IK bật/tắt.
- [ ] Grip của pistol, rifle, compact và heavy khác nhau theo kích thước model.
- [ ] Tất cả clip nhìn mượt ở tốc độ 1×, 0.5× và 0.25×.

---

## 4. Thiết kế animation rút súng (Equip/Draw) nguyên bản

Tách equip khỏi inspect. Equip là thao tác ngắn, đọc được hình dáng súng và kết thúc đúng lúc logic gameplay quy định; inspect là phần trình diễn dài tùy chọn, không phát mỗi lần đổi vũ khí.

### 4.1. Pha chuyển động chung

| Pha (tỷ lệ thời gian clip) | Yêu cầu |
|---|---|
| 0–20% | Model đi từ vùng dưới framing vào; tay chính đã gắn vào socket. Chuyển động bắt đầu có gia tốc tự nhiên. |
| 20–50% | Tay và model phối hợp chuyển vào vùng nhìn; tay phụ, nếu có, xuất hiện với pose reach riêng. |
| 50–80% | Thực hiện chuyển tiếp hình ảnh theo profile; tay phụ hoàn thành contact và grip. |
| 80–100% | Giảm tốc, ổn định pose idle; không rung lắc lớn hoặc giữ một nhịp thừa. |

Không bắt buộc mọi profile tuân theo đúng các tỷ lệ này; retime theo luật hiện có. Có thể dùng anticipation nhỏ và settle nhẹ, nhưng không dùng động tác hoa mỹ vô cớ trong equip. Các curve nên có easing, không linear trừ khi đoạn thật sự cần đều.

### 4.2. Profile riêng cho từng vũ khí

Danh mục 34 profile để hỗ trợ các tên súng thông dụng trong FPS. Không khẳng định đã xác minh từng đoạn equip của tất cả 34 vũ khí trong video. Đây là **đề xuất chuyển động riêng**, không phải bản chép animation từ video. Nếu dự án có tên khác, map theo model tương ứng. Duration là thời lượng visual gợi ý ở 60 FPS; trạng thái Ready vẫn theo gameplay hiện tại.

#### Súng ngắn (pistol)

| Model/profile | Duration gợi ý | Đặc điểm equip hình ảnh của Điểm Nóng | Pose tay |
|---|---:|---|---|
| Glock-18 | 0.48–0.62 s | Xuất hiện gọn từ dưới phải, đường đi cong nông, cân bằng nhanh ở idle. | Pistol R + L khép mềm. |
| USP-S | 0.56–0.70 s | Đường nâng hơi thấp hơn Glock để silhouette dài của bản có phụ kiện không che quá nhiều màn hình. | Pistol R + L; override theo trạng thái prop. |
| P2000 | 0.48–0.60 s | Nâng gần đường thẳng, ít xoay ngang, settle ngắn. | Pistol R + L bám sát grip riêng. |
| P250 | 0.50–0.65 s | Đường nâng lệch nhẹ về phải rồi trở lại trung tâm idle. | Pistol R + L, tùy chiều rộng tay cầm. |
| Dual Berettas | 0.60–0.78 s | Hai model vào từ hai cạnh dưới, lệch pha nhẹ rồi ổn định cân bằng. | Dual grip hai bên; IK độc lập. |
| Five-SeveN | 0.50–0.65 s | Thân súng giữ hướng tương đối ổn định, cổ tay chuyển nhẹ để làm rõ silhouette. | Pistol grip tùy chỉnh geometry. |
| Tec-9 | 0.52–0.68 s | Model dài hơn nên đường đi thấp, ít vung lên cao. | Pistol R + tay phụ theo model. |
| CZ75-Auto | 0.52–0.68 s | Chuyển động chắc, nhịp ổn định hơi chậm hơn compact pistol. | Pistol R + L riêng. |
| R8 Revolver | 0.65–0.82 s | Nâng có lực, giảm tốc rõ khi vào idle. Không xoay biểu diễn quá mức. | Pistol grip rộng, kiểm tra contact. |
| Desert Eagle | 0.62–0.80 s | Đi từ góc thấp, nhấn quán tính của model dài và nặng; settle đầm. | Pistol R + L rộng, cổ tay không bẻ cực đoan. |

#### SMG

| Model/profile | Duration gợi ý | Đặc điểm equip hình ảnh | Pose tay |
|---|---:|---|---|
| MP9 | 0.52–0.68 s | Đường nâng ngắn, ít che màn hình, pose compact. | Compact L + Rifle R. |
| MAC-10 | 0.52–0.68 s | Nâng lệch phải vừa phải, chuyển hướng nhỏ vào idle. | Compact L theo đúng thân súng. |
| MP7 | 0.58–0.72 s | Chuyển động tròn nhỏ, tay đỡ tiến vào nhẹ nhàng. | Compact L + Rifle R. |
| MP5-SD | 0.60–0.76 s | Silhouette dài, đường nâng phẳng hơn MP9. Không tạo tháo giảm thanh nếu gameplay không có. | Compact/Foreend L override. |
| UMP-45 | 0.60–0.76 s | Model lớn hơn nhóm SMG compact, settle chắc. | Foreend L + Rifle R. |
| P90 | 0.62–0.78 s | Đưa thân compact ngang vào pose gần giữa vùng dưới màn hình. | Grip riêng theo geometry P90. |
| PP-Bizon | 0.60–0.76 s | Đường đi thấp vừa, hạn chế trượt tay quanh phần thân trước đặc trưng. | Grip riêng theo model. |

#### Shotgun và machine gun

| Model/profile | Duration gợi ý | Đặc điểm equip hình ảnh | Pose tay |
|---|---:|---|---|
| Nova | 0.72–0.90 s | Đường nâng dài, kiểm soát silhouette và quán tính. | Foreend L + Rifle R dài. |
| XM1014 | 0.72–0.90 s | Chuyển động hai tay phối hợp, giảm tốc đều. | Foreend L override riêng. |
| MAG-7 | 0.65–0.82 s | Thân gọn nhưng chắc, settle ngắn hơn shotgun dài. | Compact/Foreend L. |
| Sawed-Off | 0.66–0.84 s | Nâng từ góc thấp, nhịp chắc, không vung model sát camera. | Grip theo kích thước model. |
| M249 | 0.85–1.05 s | Lên chậm hơn rifle, hai tay ổn định, overshoot tối thiểu. | Heavy L + Rifle R. |
| Negev | 0.90–1.10 s | Model nặng chuyển động trong không gian nhỏ, giảm tốc rõ. | Heavy L với contact riêng. |

#### Rifle

| Model/profile | Duration gợi ý | Đặc điểm equip hình ảnh | Pose tay |
|---|---:|---|---|
| Galil AR | 0.65–0.82 s | Nâng theo đường chéo nhẹ, chuyển ổn định vào idle. | Foreend L + Rifle R. |
| FAMAS | 0.60–0.78 s | Thân compact vào frame gần trung tâm, ít xoay ngang. | Grip bullpup theo model, không dùng chung AK. |
| AK-47 | 0.68–0.86 s | Dáng rifle dài, đường đi cong thấp; settle có trọng lượng. | Foreend L + Rifle R theo asset AK. |
| M4A4 | 0.65–0.82 s | Đường nâng gọn, hai tay phối hợp liên tục, ít overshoot. | Foreend L + Rifle R riêng. |
| M4A1-S | 0.70–0.86 s | Đường chuyển dịu, đủ khoảng trống cho phụ kiện khi gắn. | Foreend L + Rifle R; kiểm tra 2 trạng thái prop. |
| AUG | 0.64–0.82 s | Thân compact/optic rõ, tránh bàn tay che ống ngắm trong pose cuối. | Profile bullpup/optic riêng. |
| SG 553 | 0.68–0.84 s | Đưa model vào từ dưới phải, optic giữ rõ silhouette, settle ngắn. | Foreend L theo geometry. |

#### Sniper

| Model/profile | Duration gợi ý | Đặc điểm equip hình ảnh | Pose tay |
|---|---:|---|---|
| SSG 08 | 0.72–0.90 s | Rifle dài nhưng nhẹ, đường lên vừa phải, ít dao động. | Foreend L dài/optic. |
| AWP | 0.84–1.04 s | Chậm, đầm, hạn chế xoay ngang; không cho ống ngắm chạm camera. | Heavy/Foreend L, grip riêng. |
| G3SG1 | 0.80–0.98 s | Chuyển động dài hơn rifle thường, ổn định optic. | Foreend L + Rifle R riêng. |
| SCAR-20 | 0.80–0.98 s | Nhịp có lực, ít overshoot, giữ framing ổn định. | Foreend/Heavy L tùy mesh. |

**Lưu ý:** dao, lựu đạn và thiết bị không phải súng nên không nằm trong phạm vi 34 profile này. Nếu game có chúng, giữ nguyên asset và controller hiện tại cho tới khi có yêu cầu animation riêng.

---

## 5. Animation trạng thái phụ kiện giảm thanh (USP-S, M4A1-S)

Mục này là cách triển khai **hiệu ứng đồ họa phụ kiện rời trong game**, không hướng dẫn thao tác cơ khí với vũ khí thật. Chỉ triển khai nếu game hiện có hai trạng thái phụ kiện tương ứng; nếu không, xây preview không tác động gameplay.

### 5.1. Asset và pose

- Prop giảm thanh là mesh riêng của Điểm Nóng, có pivot, transform và material riêng; không chép model của video.
- Hai trạng thái hình ảnh: ATTACHED và DETACHED. Chỉ một prop instance được hiển thị tại một thời điểm.
- Dùng attachment_visual_socket trên model và prop_hand_socket trên tay để ràng buộc đồ họa.
- Tạo pose ngón ôm prop theo kích thước mesh. Các ngón trước lúc tiếp xúc ở pose mở vừa đủ; trong lúc giữ, fingertip không xuyên prop; sau khi thả, trở về pose grip tương ứng.
- Không dùng scaling về 0 để tạo biến mất khi prop còn nhìn thấy. Nếu prop ra ngoài khung hình, ẩn hoặc trả nó về pool sau khi đã ra khỏi vùng nhìn.

### 5.2. Clip chuyển trạng thái nguyên bản

Dùng đường chuyển tiếp stylized riêng cho Điểm Nóng, không tái hiện các bước cơ khí chi tiết của video. Hình ảnh nên đọc được rằng model đang chuyển sang trạng thái có/không có phụ kiện.

| Pha | Chuyển đồ họa |
|---|---|
| Start | Weapon root vào framing chuyển tiếp, tay phụ mở pose để tiếp cận mục tiêu ảo. |
| Contact | Tay phụ tới điểm neo; IK weight và pose ngón khớp prop. |
| Visual transition | Prop chuyển visual ownership giữa socket trên model và socket tay hoặc vùng ngoài frame bằng transform liên tục. Không mô phỏng cơ chế ren, vòng xoay thực tế hay cấu tạo bên trong. |
| Settle | Tay phụ trở về vị trí grip; pose vũ khí và prop ổn định ở trạng thái mới. |

Thời lượng thẩm mỹ gợi ý: USP-S 0.9–1.3 s, M4A1-S 1.1–1.5 s; retime theo luật game. Clip gắn/tháo nên được author riêng ở mức chuyển động mỹ thuật; không bắt buộc đảo ngược clip.

### 5.3. Event và hủy animation

- AccessoryTransitionStarted: bắt đầu clip, lưu trạng thái visual trước đó.
- AccessoryVisualTransfer: sự kiện điều chuyển parent của mesh với preserve-world-transform hoặc blend pose; không thay đổi dữ liệu gameplay ở event đồ họa.
- AccessoryStateCommitted: nhận trạng thái mới từ gameplay authoritative hiện có, sync mesh tương ứng.
- AccessoryTransitionEnded: trả tay về idle và giải phóng prop phụ nếu cần.
- Nếu hủy trước commit: khôi phục trạng thái authoritative cũ, không để phụ kiện lơ lửng.
- Nếu hủy sau commit: chuyển sang trạng thái authoritative mới. Không nhân đôi phụ kiện, không cho event chạy hai lần, không phát tiếng hiệu ứng thừa.
- Nếu chuyển vũ khí, chết, respawn hoặc có sự kiện ưu tiên, mọi socket và instance prop phải dọn sạch đúng lúc.

---

## 6. Animation controller và kiến trúc tích hợp

### 6.1. Bộ state

Tái sử dụng controller hiện có. Bộ state gợi ý: Holstered, Equip, Idle, FireVisual, ReloadVisual, Inspect, AccessoryAttachVisual, AccessoryDetachVisual, Holster; sway/walk/run/jump/landing là lớp additive hoặc hệ thống riêng nếu game đã có.

- Equip/Draw và Holster có transition rõ, không lấy clip inspect làm equip.
- Input inspect không ép thay đổi logic combat.
- Khi clip kết thúc, chuyển pose idle liên tục, không reset tất cả xương một frame.
- Ready/CanFire, Ammo, AccessoryState, Aim và cooldown do hệ thống gameplay/server hiện có quyết định. Animation không được tự mở khóa bắn, thay đạn hoặc thay đổi tính năng.
- Không hardcode key binding mới; dùng input action hiện có.
- Ưu tiên bảo toàn nhịp gameplay; cancel/blend theo quy tắc hiện hữu của dự án.
- Clip FPS riêng với third-person nếu có. Không áp thẳng viewmodel vào model nhân vật toàn thân.

### 6.2. Dữ liệu profile gợi ý (điều chỉnh theo stack thực tế)

```json
{
  "weaponId": "existing_weapon_id",
  "equipClip": "dn_equip_original",
  "idleClip": "dn_idle_original",
  "gripRightPose": "grip_rifle_r",
  "gripLeftPose": "grip_foreend_l_override",
  "rightGripSocket": "right_grip",
  "leftGripSocket": "left_grip",
  "equipVisualDuration": 0.75,
  "accessoryVisual": {
    "supported": false,
    "weaponSocket": "attachment_visual_socket",
    "handSocket": "prop_hand_socket"
  }
}
```

Tên, API, duration và đường dẫn chỉ là ví dụ. Không tạo file/code giả danh hệ thống đã tồn tại. Controller cuối cùng phải có cấu hình riêng cho mỗi asset, không dùng một vị trí tay trái cho mọi model.

### 6.3. Viewmodel và camera

- Gắn viewmodel trong camera-local space hoặc cơ chế engine phù hợp.
- Giữ camera ngắm/hướng bắn thực tế độc lập với hiệu ứng trình diễn tay.
- Bảo đảm không chạm near plane, không che tâm ngắm kéo dài trong equip và không để tay bị cắt bất thường.
- Đừng tăng lắc camera để che animation kém. Sway, bob, breathing rất nhẹ và nhất quán.
- Dùng transform/quaternion, animation sampler theo delta time; không phụ thuộc FPS render. Test 30/60/120 FPS.
- Nếu dự án dùng GLB, giữ skin, animations, node hierarchy, material và scale đúng khi xuất. Đo bone orientation theo asset thật, không đoán trục Y/Z.

---

## 7. Quy trình thực hiện trong Codex Code

### Giai đoạn A — Khảo sát, không sửa bừa

1. Đọc AGENTS.md, cấu trúc repo, engine, dependency và hệ thống FPS hiện có.
2. Liệt kê tất cả súng và asset GLB đang được game dùng; kiểm tra skeleton, skin, clip, bone names, socket.
3. Báo cáo rõ bàn tay hiện có đủ 5 ngón, joint và weights hay chưa.
4. Xác định phần nào có thể sửa bằng code và phần nào phải chỉnh 3D bằng Blender/tool được cấp quyền.
5. Đề xuất file sẽ chỉnh, cách rollback và rủi ro trước khi triển khai lớn. Tạo branch hoặc backup khi phù hợp.

### Giai đoạn B — Prototype ưu tiên bàn tay

Chỉ làm trước 5 profile mẫu nếu chúng tồn tại trong repo: Glock/USP-S (pistol), AK-47 (rifle), M4A1-S (rifle có state prop), Desert Eagle (pistol nặng), AWP (model dài). Nếu thiếu, thay bằng asset tương đương và ghi rõ.

- Tạo rig tay/pose library trước, sau đó mới animate equip.
- Cấu hình contact sockets trên asset thực tế, sửa skin weight nếu cần.
- Làm idle và equip original, kiểm tra bàn tay bằng debug bone và IK target.
- Với USP-S/M4A1-S chỉ làm visual accessory nếu đã có logic phù hợp.
- Không rollout sang toàn bộ vũ khí trước khi prototype tay được người dùng duyệt.

### Giai đoạn C — Preview và nghiệm thu

Cung cấp preview thật trong game hoặc video render từ scene kiểm thử:
1. Góc FPS đúng camera đang dùng.
2. Cận tay riêng với debug skeleton bật/tắt.
3. Tay mở, nắm, thả, xoay cổ tay, chuyển pose.
4. Equip từng súng ở 1×, 0.5×, 0.25×.
5. Trạng thái có/không có prop và cancel giữa animation.
6. Chuyển nhanh A → B → A, kiểm tra không nhảy tư thế.
7. So sánh trước/sau của chính Điểm Nóng, không cần đặt clip CS2 cạnh để làm bản sao.

Kèm danh sách file thay đổi, command chạy/test, ảnh/clip **đã tạo thật**, lỗi chưa sửa và các điểm cần người dùng quyết định. Nếu không render được, báo rõ, không tự bịa preview hoặc kết quả test.

### Giai đoạn D — Mở rộng

Sau khi bàn tay được duyệt, áp dụng pose library và controller cho các súng còn lại trong inventory. Mỗi profile phải tune socket, pose, curve và framing theo GLB của nó. Thay đổi nhỏ có kiểm soát, không đại tu hệ thống vũ khí nếu không cần.

---

## 8. Test matrix bắt buộc

| Test | Điều kiện đạt |
|---|---|
| Anatomy | Đủ ngón, đúng tỷ lệ, khớp không biến dạng khi pose cực trị. |
| Grip accuracy | Các điểm tiếp xúc không trượt thấy rõ, không chồng xuyên giữa hai tay. |
| Wrist/forearm | Không xoắn gãy mesh khi xoay, elbow pole không flip. |
| Equip | Model vào màn hình liên tục, pose cuối khớp idle; không giật frame cuối. |
| Switching spam | Đổi liên tục giữa 2–3 vũ khí; không tay treo, không mắc state. |
| Frame rates | 30/60/120 FPS có thời lượng theo thời gian thực nhất quán. |
| Movement | Equip khi đứng yên/di chuyển/chạy/nhảy theo gameplay hiện có. |
| Input interruption | State và pose phục hồi hợp lệ khi đổi súng, respawn, cancel theo luật game. |
| Accessory | Hai trạng thái hiển thị đúng, event không lặp, không nhân đôi prop. |
| Camera | Không xuyên near plane, không che màn hình quá mức, không sai ngắm. |
| Gameplay regression | Thông số và thời điểm gameplay giữ nguyên so với trước. |
| Performance | So sánh CPU/GPU frame time và draw calls trước/sau; không tăng chi phí vô cớ. |
| Originality | Không dùng asset, texture, animation hoặc keyframe trích từ game tham khảo. |

## 9. Chỉ thị cuối gửi Codex

> Hãy thực hiện theo thứ tự: khảo sát repo → sửa rig/skin của bàn tay và từng ngón → tạo pose library → kiểm tra tiếp xúc tay với asset → thiết kế clip equip nguyên bản → triển khai chuyển trạng thái prop đồ họa nếu có → test → cung cấp preview.  
> 
> Tôi muốn bàn tay của game Điểm Nóng có đủ năm ngón mỗi bên, các khớp ngón hoạt động riêng, nắm mở tự nhiên, cổ tay chuyển hướng mềm, các ngón ôm sát mesh, không xuyên súng và không còn cảm giác khối vuông cứng. Chất lượng tay và phối hợp tay-súng là ưu tiên cao hơn việc thêm hàng loạt clip.  
> 
> Video là tham khảo về chất lượng chuyển động và cách nhìn rõ sự tương tác giữa tay và vật thể, không phải mẫu để chép animation. Hãy làm phong cách riêng của Điểm Nóng. Giữ nguyên luật chơi hiện có. Làm prototype trước và cho tôi xem kết quả thực tế trong game trước khi làm toàn bộ kho súng.

