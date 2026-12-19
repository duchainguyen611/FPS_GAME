# AGENTS.md — Đội agent của Điểm Nóng

Tài liệu này là luật chung cho 11 custom subagent trong `.claude/agents/`. Mỗi agent phải đọc file này trước khi làm việc.
File agent riêng chỉ ghi chuyên môn, phạm vi file và cách nghiệm thu của agent đó.

Cập nhật: 2026-12-18 · Người duyệt: chủ dự án (duchainguyen611)

## 1. Dự án trong một đoạn

Điểm Nóng là game FPS chiến thuật 5v5 theo vòng, chế độ Đặt bom / Gỡ bom, bối cảnh đô thị Việt Nam (Huế, Hà Nội, Sài Gòn, Đà Nẵng).
Game chạy trên trình duyệt: **TypeScript + Three.js 0.187, đóng gói bằng Vite 8, kiểm thử bằng Vitest 5 và Playwright**.
Không dùng Unity, Unreal hay Godot. Online là P2P WebRTC qua PeerJS, máy chủ phòng (host) chạy toàn bộ trận.
Chi tiết: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 2. Danh sách agent

| Agent | Lĩnh vực | Sở hữu (được sửa khi giai đoạn cho phép) |
| --- | --- | --- |
| `lead-agent` | Quản lý, phân công, tích hợp, review | `AGENTS.md`, `CLAUDE.md`, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md`, `docs/GAME_DESIGN.md`; quyết định file chung (§4) |
| `gameplay-agent` | Di chuyển, bắn, luật trận, kinh tế | `src/game/{match,economy,damage,weapons,grenades,grenadePhysics,items,character,deathmatchSpawns}.ts`, `src/core/` |
| `weapon-agent` | Mô hình súng, viewmodel, hoạt ảnh súng | `src/game/{viewmodel,gunPaint,weaponIcons}.ts`, `public/assets/weapons/`, `public/assets/fp/` (chỉ thêm file mới) |
| `character-agent` | Nhân vật GLB, rig, ngoại hình | `src/game/{characterModel,appearance,portraits}.ts`, `public/assets/characters/` (chỉ thêm file mới) |
| `animation-agent` | Hoạt ảnh, IK, blend | `src/game/glbCharacter.ts` |
| `map-agent` | Level design, cân bằng map, va chạm | `src/world/` (trừ file của graphics-agent), `tools/map-gen/`, `scripts/{import-map,import-mesh-map,map-holes,trap-scan,float-hole-scan}.mjs`, `public/assets/map/` (chỉ thêm file mới) |
| `graphics-agent` | PBR, ánh sáng, hậu kỳ, chất lượng hình | `src/game/{graphics,effects,meshes}.ts`, `src/world/{lakeWater,marketLights,decals}.ts`, `public/assets/tex/` |
| `network-agent` | Online, đồng bộ, phòng | `src/net/` |
| `audio-agent` | Âm thanh 3D, che âm | `src/audio/` |
| `qa-agent` | Test tự động, playtest bằng bot, hồi quy | `tests/`, `scripts/{playtest,sim-browser,sim-balance,sim-par}.mjs`, `scripts/lib/playtest-runtime.mjs`, `production/qa/` |
| `performance-agent` | Đo FPS, CPU, GPU, RAM | `docs/PERFORMANCE_BUDGET.md`, `scripts/gfx-cost.mjs`, `production/qa/evidence/perf/` (chỉ đo, không sửa mã game) |

Phần không thuộc 11 agent trên do agent có sẵn của bộ khung đảm nhận, qua lead-agent:
`src/ai/` → `ai-programmer` · `src/ui/` → `ui-programmer` · `src/app/`, `src/site/`, `launcher/`, `.github/` → `devops-engineer`.

Mỗi agent tự sở hữu file test của hệ thống mình (ví dụ `tests/economy.test.ts` thuộc gameplay-agent).
qa-agent sở hữu bộ khung test, công cụ playtest và test hồi quy liên hệ thống.

## 3. Giai đoạn hiện hành

Xem mục "Giai đoạn hiện hành" trong [docs/ROADMAP.md](docs/ROADMAP.md). Đó là nguồn duy nhất.

**Giai đoạn 0 (Thiết lập, đang chạy):** mọi agent chỉ được đọc, chạy lệnh đọc/đo/test và viết báo cáo hoặc kế hoạch.
Không sửa `src/`, `public/assets/`, `tools/`, `scripts/`, `tests/`. Không sửa gameplay. Không sửa tài nguyên 3D.

## 4. File chung (điểm nóng xung đột)

Các file sau bị nhiều hệ thống chạm vào. Chỉ chủ sở hữu được sửa, và chỉ khi lead-agent đã xếp lịch. Agent khác gửi đề xuất patch dạng diff trong báo cáo.

| File | Chủ | Lý do |
| --- | --- | --- |
| `src/game/game.ts` (3.670 dòng) | gameplay-agent | Vòng lặp game, gọi mọi hệ thống |
| `src/game/assets.ts` | character-agent | Tải GLB nhân vật, súng, map |
| `src/main.ts`, `play/index.html`, `index.html` | lead-agent | Khởi động, menu, cài đặt |
| `src/world/mapData.ts`, `src/world/maps/*.json` | map-agent | Dữ liệu map mà AI, net, gameplay đều đọc |
| `src/ai/types.ts` (`BotWorld`) | ai-programmer | Hợp đồng giữa game và AI |
| `package.json`, `vite.config.ts`, `tsconfig.json` | lead-agent | Build |

## 5. Luật bắt buộc

1. **Không xóa, không ghi đè tài nguyên gốc.** Cấm ghi đè file trong `public/assets/`, `DiemNong_5v5_V4/`, `character-backup-*/`, `Thiet-ke-game-FPS-5v5.md`. Bản mới dùng tên mới (ví dụ `police_dac_nhiem_v2.glb`) và đổi đường dẫn trong mã sau khi được duyệt. Không chạy `rm -rf`, `git clean`, `git reset --hard`, `git push --force`.
2. **Dùng Git.** Mỗi việc một nhánh `agent/<tên-agent>/<việc>`. Commit theo Conventional Commits, tiếng Việt được, có dòng `Task:` trỏ tới mục trong ROADMAP. Chỉ commit khi người dùng cho phép.
3. **Song song phải tách phạm vi.** Hai agent chạy cùng lúc thì hoặc phạm vi file không giao nhau (§2), hoặc mỗi agent một Git worktree. Xem §6.
4. **Lead-agent tích hợp.** Agent chuyên môn không tự merge vào `main`. Lead đọc diff, chạy lại build và test, rồi mới tích hợp.
5. **Build và test thật.** Kết luận "chạy được" phải kèm lệnh đã chạy và kết quả thật (§7).
6. **Không bịa số liệu.** Không bịa FPS, ms/khung, kết quả test, số tam giác, kích thước file hay screenshot. Chưa đo thì ghi `CHƯA ĐO` và nêu lệnh để đo. Screenshot phải là file có thật trong `production/qa/evidence/`.
7. **Không đổi engine.** Giữ TypeScript + Three.js + Vite. Không đề xuất thay bằng Unity, Unreal, Godot, Babylon hay React Three Fiber.
8. **Giữ bản sắc Việt Nam và thiết kế cốt lõi.** Giữ 5v5, đặt/gỡ bom, kinh tế theo vòng, bối cảnh và tên gọi tiếng Việt (tên súng, tên map, câu báo). Thay đổi luật cốt lõi phải qua lead-agent và người dùng.
9. **Không tự cài phần mềm, không triển khai, không xóa dữ liệu** khi người dùng chưa cho phép. Gồm `npm install` gói mới, cài Blender, đẩy lên GitHub Pages, phát hành launcher, xóa `localStorage` của người chơi.
10. **Báo công cụ còn thiếu** thay vì đoán kết quả. Xem §8.
11. **Subagent không hỏi trực tiếp người dùng.** Câu hỏi và quyết định cần duyệt ghi ở mục "Cần quyết định" trong báo cáo. Lead-agent hoặc phiên chính chuyển cho người dùng.

## 6. Làm song song bằng Git worktree

Worktree tạo từ commit `HEAD`. Thay đổi chưa commit ở thư mục chính **không** có trong worktree.
Vì vậy trước khi chạy song song, lead-agent kiểm tra `git status`. Nếu còn thay đổi chưa commit, báo người dùng và chờ người dùng commit.

```bash
# Lead tạo worktree cho từng agent (ngoài thư mục repo)
git worktree add ../FPS_GAME-wt/gameplay -b agent/gameplay/<viec>
git worktree add ../FPS_GAME-wt/network  -b agent/network/<viec>
# Mỗi worktree cần node_modules riêng: npm ci (cần người dùng cho phép vì tải gói từ mạng)
# Xong việc: lead review diff, chạy test, merge
git diff main...agent/gameplay/<viec>
git worktree remove ../FPS_GAME-wt/gameplay   # chỉ sau khi đã merge hoặc người dùng đồng ý bỏ
```

Cách khác trong Claude Code: gọi agent với `isolation: "worktree"`. Cài đặt `.claude/settings.json` đặt `worktree.baseRef = head`, nên điều kiện commit trước vẫn áp dụng.

## 7. Lệnh build, chạy và kiểm thử

Chạy từ đường dẫn có ổ đĩa viết hoa (`D:\Code\FPSGame\FPS_GAME`), nếu không Vitest báo "failed to find the current suite".

| Việc | Lệnh | Ghi chú |
| --- | --- | --- |
| Chạy dev | `npm run dev` | `http://localhost:5173/play/` là game |
| Kiểm kiểu | `npx tsc --noEmit` | |
| Đóng gói | `npm run build` | Ghi vào `dist/`. Để kiểm tra mà không đụng `dist/`: `npx vite build --outDir <thư mục tạm>` |
| Unit test | `npm test` | Vitest, `tests/**/*.test.ts` |
| Playtest bot | `npm run playtest -- --trials=10 --ticks=900` | Báo cáo ở `.scratch/playtest/` |
| Trận bot đầy đủ | `npm run sim -- 10 --map=hue` | Playwright, headless, SwiftShader |
| Giá đồ họa | `node scripts/gfx-cost.mjs --map=da_nang --q=ultra` | Ra `production/qa/evidence/gfx-cost/` |
| Kho điểm ném lựu | `npm run gen:lineups` | Chạy lại sau khi sửa hình học map |

## 8. Công cụ

Có trên máy (đã kiểm tra 2026-12-18): Node 26.14, npm 11.21, Python 3.13 và 3.15, Git, Playwright (gói npm), Electron (gói npm).

Có thêm: Blender 5.3.1 ở `D:\Blender\blender.exe` (không nằm trong PATH, gọi bằng đường dẫn đầy đủ, chạy `--background` được).

Chưa có: `gltf-transform`, `gltfpack`, công cụ kiểm tra GLB (`gltf-validator`), GPU profiler (RenderDoc, Spector.js), công cụ đo mạng (giả lập trễ/mất gói), máy chủ TURN.
Agent cần công cụ nào thì ghi vào báo cáo, không tự cài.

## 9. Mẫu báo cáo của agent

```markdown
## Báo cáo <tên-agent> — <việc>
**Phạm vi đã đọc/sửa:** <danh sách file>
**Đã làm:** <gạch đầu dòng>
**Bằng chứng:** <lệnh đã chạy> → <kết quả thật, trích nguyên văn dòng quan trọng>; screenshot: <đường dẫn có thật>
**Chưa đo / chưa kiểm:** <gì, vì sao, lệnh để đo>
**Rủi ro và ảnh hưởng tới agent khác:** <...>
**Cần quyết định:** <câu hỏi cho người dùng hoặc lead>
**Công cụ còn thiếu:** <...>
```
