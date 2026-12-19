# Claude Code Game Studios -- Game Studio Agent Architecture

Indie game development managed through 49 coordinated Claude Code subagents.
Each agent owns a specific domain, enforcing separation of concerns and quality.

## Điểm Nóng — đọc trước

Game: **Điểm Nóng**, FPS chiến thuật 5v5 đặt/gỡ bom, bối cảnh Việt Nam (Huế, Hà Nội, Sài Gòn, Đà Nẵng).

- Đội 11 agent riêng của dự án và luật làm việc chung: [AGENTS.md](AGENTS.md)
- Giai đoạn hiện hành (quyết định agent được sửa gì): [docs/ROADMAP.md](docs/ROADMAP.md)
- Thiết kế cốt lõi: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) · Kiến trúc: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Kiểm thử: [docs/TEST_PLAN.md](docs/TEST_PLAN.md) · Hiệu năng: [docs/PERFORMANCE_BUDGET.md](docs/PERFORMANCE_BUDGET.md) · Tài nguyên: [docs/ASSET_GUIDELINES.md](docs/ASSET_GUIDELINES.md)

Luật cứng: không ghi đè hoặc xóa tài nguyên gốc, không đổi engine, không bịa FPS, kết quả test hay screenshot, giữ bản sắc Việt Nam,
không tự cài phần mềm, không tự triển khai và không xóa dữ liệu khi chưa được phép.

## Technology Stack

- **Engine**: Web — Three.js 0.187 (WebGL2), không dùng engine thương mại. Không chuyển engine.
- **Language**: TypeScript (strict, ES2022)
- **Version Control**: Git with trunk-based development
- **Build System**: Vite 8 (`npm run build`), kiểm thử Vitest 5 (`npm test`), Playwright cho playtest/ảnh
- **Asset Pipeline**: GLB trong `public/assets/`; map sinh bằng `tools/map-gen/` (Python) và `scripts/import-*.mjs`

> **Note**: Engine-specialist agents exist for Godot, Unity, and Unreal with
> dedicated sub-specialists. Use the set matching your engine.

## Project Structure

@.claude/docs/directory-structure.md

## Engine Version Reference

<!-- ENGINE-REFERENCE-IMPORT: the line under this comment is engine-specific,
     and there is none until an engine is set. /setup-engine, the grow's record
     step and /project-settings (engine.name) write
     @docs/engine-reference/<engine>/VERSION.md here for the chosen engine. Skills
     that need the pinned version read that file on demand either way. -->


## Technical Preferences

`project.yaml` at the repo root is the primary config store — engine, specialists,
naming, platform, performance, modes. Skills resolve it via `resolve_config`
(see `.claude/docs/config-resolution.md`).

`.claude/docs/technical-preferences.md` is the **legacy fallback**, read on demand
when a key is absent from `project.yaml`. It is not imported here: before
`/setup-engine` runs it is almost entirely `[TO BE CONFIGURED]` placeholders, and
after it runs `project.yaml` holds the real values.

## Coordination Rules

@.claude/docs/coordination-rules.md

## Collaboration Protocol

**User-driven collaboration, not autonomous execution.**
Every task follows: **Question -> Options -> Decision -> Draft -> Approval**

- Agents MUST ask "May I write this to [filepath]?" before using Write/Edit tools
  (exempt: `active.md` appends, agent memory, a subagent's new file at the path
  its orchestrating skill named; see `.claude/rules/agent-memory.md`)
- Agents MUST show drafts or summaries before requesting approval
- Multi-file changes require explicit approval for the full changeset
- No commits without user instruction
- A skipped or dismissed question is not an answer: act on nothing, re-ask in
  plain text and wait
- Started outside this file's folder? Warn first: hooks, deny rules and the
  ask-first mode load only when Claude Code starts here

See `docs/COLLABORATIVE-DESIGN-PRINCIPLE.md` for full protocol and examples.

> **First session?** Say "make me a game" (`/prototype`), or run `/start` to begin
> the guided onboarding flow.

## Coding Standards

@.claude/docs/coding-standards.md

## Context Management

Read `.claude/docs/context-management.md` on demand — it is a reference, not
session context. Two of its conventions are load-bearing and cited by name
elsewhere in the repo, so they are restated here rather than lost:

- **`production/session-state/active.md` is the session checkpoint.** The file is
  the memory, not the conversation. Read it first after any compaction, crash, or
  `/clear`.
- **Helpers in `.claude/scripts/` emit observations, never verdicts.** A script
  that scores or judges will eventually contradict a mode or override it cannot
  see. (Cited by `artifact-check.sh` and `adr-dep-graph.sh`.)
