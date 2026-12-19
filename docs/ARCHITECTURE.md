# Điểm Nóng — Kiến trúc kỹ thuật

Viết từ việc đọc mã nguồn ngày 2026-12-18 (commit `2dfd030` và thay đổi chưa commit trong thư mục làm việc).

## 1. Công nghệ
| Lớp | Công nghệ | Phiên bản (package.json) |
| --- | --- | --- |
| Ngôn ngữ | TypeScript, `strict`, ES2022 | `typescript ^7.0.2` |
| Render 3D | Three.js (WebGL2) | `three ^0.187.0` |
| Đóng gói | Vite (rolldown), 3 trang: `/`, `/play/`, `/app/` | `vite ^8.4.1` |
| Kiểm thử | Vitest; Playwright cho playtest/ảnh | `vitest ^5.1.2`, `playwright ^1.65.2` |
| Mạng | WebRTC P2P qua PeerJS | `peerjs ^1.5.5` |
| Âm thanh | Web Audio API (HRTF), `speechSynthesis` | trình duyệt |
| Launcher | PWA (service worker) và Electron + electron-updater | `electron ^45.6.1` |
| Công cụ map | Python 3 (`tools/map-gen/`), script Node (`scripts/`) | |
| Phát hành | GitHub Pages qua `.github/workflows/deploy.yml`; launcher qua `launcher.yml` | |

Engine: **không dùng engine thương mại**. Game tự viết trên Three.js. Quyết định: giữ nguyên, không chuyển engine (AGENTS.md §5.7).
Lưu ý: `project.yaml` chưa có khóa `engine`. Bộ khung agent xem engine "Web" theo bảng `.claude/docs/directory-structure.md` (mã ở `src/`, test ở `tests/`).

## 2. Lệnh
| Việc | Lệnh | Kết quả kiểm tra 2026-12-18 |
| --- | --- | --- |
| Kiểm kiểu | `npx tsc --noEmit` | Thoát 0 |
| Đóng gói | `npm run build` (= `tsc --noEmit && vite build && node scripts/make-manifest.mjs`) | `vite build` ra thư mục tạm: thoát 0, 3,69 s. Chunk `play` 4.077,98 kB (gzip 939,88 kB), cảnh báo chunk > 1000 kB |
| Unit test | `npm test` | 64 file, 480 test pass, 38,26 s |
| Chạy dev | `npm run dev` → `http://localhost:5173/play/` | Chưa chạy trong lần kiểm tra này |
| Playtest bot | `npm run playtest -- ...` | Chưa chạy trong lần kiểm tra này |
| Launcher | `npm run launcher`, `npm run launcher:build` | Chưa chạy |

## 3. Cấu trúc mã (`src/`, ~31.600 dòng TS)
```
src/main.ts            Khởi động, menu, cài đặt, chọn map, nối online
src/core/              input.ts, math.ts
src/game/              game.ts (vòng lặp, 3.670 dòng) · match/economy/damage/weapons · grenades/grenadePhysics/items
                       character.ts · glbCharacter.ts (hoạt ảnh 3P) · viewmodel.ts (tay súng) · graphics.ts (render)
                       effects.ts · assets.ts (tải GLB) · appearance/characterModel/portraits · gunPaint/weaponIcons
src/world/             mapData.ts · maps/*.json · mapBuilder.ts · collision.ts (AABB) · nav.ts · landmarks.ts
                       hue/ (map Huế sinh bằng mã) · daNangScenery.ts · dnStairs.ts · lakeWater.ts · decals.ts …
src/ai/                bot.ts · teamBrain.ts · perception/ · tactics/ · learning.ts · lineups_*.json · pro/ (não B để so)
src/net/               room.ts (PeerJS, NET_VERSION 8) · session.ts (Host/Client) · netInput.ts
src/ui/                hud.ts · buyMenu.ts · mapView.ts · pings/pingWheel · chat
src/audio/             audio.ts (Audio3D, HRTF, che âm lowpass) · voice.ts (giọng báo)
src/app/, src/site/    Launcher PWA, trang giới thiệu
```

## 4. Vòng lặp và luồng dữ liệu
- `requestAnimationFrame` → `Game.frame(t)`: `dt` kẹp 0,1 s, mô phỏng chạy các nhịp cố định `STEP = 1/60`, rồi vẽ một lần. Giới hạn FPS do cài đặt `fpsCap`.
- Mỗi nhịp: đọc input → di chuyển (`moveCharacter`) → bắn (`traceBullet` qua hộp va chạm, xuyên theo `PENETRABLE`) → lựu đạn → luật trận → `Bot.update` cho từng bot (10–20 Hz bên trong) và `TeamBrain.update` (2 Hz) → âm thanh.
- AI chỉ đọc thế giới qua giao diện `BotWorld` (`src/ai/types.ts`) — ranh giới chống gian lận cho bot.
- Render: cảnh → viewmodel → bloom → chỉnh màu → ACES → AA (FXAA / SMAA / MSAA theo mức và loại card). Có cơ chế tự hạ cấp khi card lỗi hoặc máy chậm.

## 5. Online
- Một người là **máy chủ phòng**: chạy toàn bộ trận như chơi đơn (luật, bot, trúng đạn).
- Khách gửi gói phím mỗi nhịp; host gửi trạng thái 30 Hz (trạng thái nhanh mỗi lần, trạng thái chậm khi đổi, sự kiện hiển thị).
- Khách dự đoán chuyển động của mình; người khác được vẽ lùi 0,1 s và nội suy.
- Không có máy chủ game riêng; dùng máy chủ signaling PeerJS mặc định.
- Rủi ro đã biết từ đọc mã (chưa kiểm chứng bằng test): host có toàn quyền (gian lận phía host), host thoát là mất trận, chưa thấy bù trễ (rewind) cho phát bắn của khách — network-agent cần xác minh.

## 6. Tài nguyên
`public/assets/` (136 MB, 138 file được Git theo dõi): `map/` 5 GLB (7–45 MB mỗi file), `characters/` 10 nhân vật (89–124 kB) + `tp_animations.glb` (1,39 MB), `weapons/` (1,1 MB), `fp/police` và `fp/thief` (12 MB), `tex/`.
Gói nguồn chỉ đọc: `DiemNong_5v5_V4/`, bản sao lưu `character-backup-20261216-174411/`.

## 7. Bộ khung agent
`.claude/` chứa bộ khung "Claude Code Game Studios" (49 agent, skill, hook) và 11 agent riêng của Điểm Nóng (xem `AGENTS.md`).
**Toàn bộ `.claude/` hiện chưa được Git theo dõi** (`git status` báo `?? .claude/`), nên agent chưa được chia sẻ qua Git.

## 8. Nợ kỹ thuật thấy khi khảo sát
| Mục | Bằng chứng | Agent |
| --- | --- | --- |
| `game.ts` 3.670 dòng, mọi hệ thống chạm vào → xung đột khi làm song song | `wc -l` | lead + gameplay |
| Chunk `play` 4 MB, không tách mã | Kết quả `vite build` | performance |
| `DaNang.glb` (36,6 MB) và `map_da_nang.glb` (45,1 MB) cùng tồn tại — cần xác minh file nào đang được dùng | `ls -la public/assets/map` | map |
| Chưa có test tự động cho online hai máy | Không thấy test nào trong `tests/` dùng `HostSession` + `ClientSession` cùng lúc (cần xác minh lại) | network + qa |
| Chưa có IK nhân vật | Không có mã IK trong `glbCharacter.ts` | animation |
| Nhiều file PNG và thư mục sao lưu ở gốc repo chưa được theo dõi | `git status` | lead |
