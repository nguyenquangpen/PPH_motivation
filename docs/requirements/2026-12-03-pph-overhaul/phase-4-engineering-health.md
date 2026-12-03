# Phase 4 — Sức khỏe kỹ thuật (Engineering health) — Spec

| Field | Value |
|---|---|
| Version | v0.1 (draft) |
| Created | 2026-12-03 |
| Status | Draft — chờ Owner xác nhận seam kiểm thử |
| Nguồn | Review toàn bộ repo ngày 2026-12-03; handoff 2026-11-28 §4 (quy trình release) |
| Phụ thuộc | Phần A (CI, release, môi trường dev): không phụ thuộc, nên làm song song với Phase 1. Phần B (hiệu năng, chăm sóc CSDL): sau Phase 3, vì Phase 3 thêm endpoint Today/Tuần |

## Problem Statement

Owner vừa là người dùng vừa là người bảo trì Hub:

- **Không có CI.** 358 kịch bản BDD và test web/E2E chỉ chạy khi có người nhớ chạy trên máy có Node và Edge. Lỗi lọt vào main không ai biết, và máy hiện tại thậm chí chưa cài Node.
- **Release thủ công nhiều bước.** Bump version, build installer, sao lưu, cài đè, đẩy lại lịch. Version nằm rải rác (gói desktop 0.2.7, gói server 0.1.0).
- **Chậm dần theo dữ liệu.**
  - Danh sách Task trả về *toàn bộ* Task từng có, và dựng mỗi Task bằng nhiều truy vấn riêng.
  - Bảng gửi một request phiên làm việc cho *mỗi* thẻ.
  - Job nhắc hạn dựng lại toàn bộ Task mỗi 60 giây.
  
  Với vài Task mỗi ngày, sau một năm sẽ có hàng nghìn Task.
- **Dữ liệu không được giám sát.** Không có kiểm tra định kỳ tính toàn vẹn SQLite hay đối soát ledger. Backup hằng ngày không được kiểm tra là mở được.

## Solution

- **Phần A:**
  - CI trên GitHub Actions (Windows) chạy typecheck + test server/web cho mọi PR và main; E2E chạy ở job riêng.
  - Gắn tag `v*` thì tự build installer và tạo bản nháp GitHub Release.
  - Phiên bản Node được ghi rõ; tài liệu chạy test không cần Edge.
- **Phần B:**
  - Danh sách Task dựng theo lô và lọc theo phạm vi.
  - Phiên kế tiếp nằm sẵn trong Task.
  - Job chỉ truy vấn dòng cần thiết; thêm index.
  - Job kiểm tra toàn vẹn + đối soát hằng tuần báo lỗi bằng dòng cảnh báo (Phase 6).
  - Kiểm tra backup mới nhất mở được.

## User Stories

1. As the maintainer, I want every pull request and every push to main to run typecheck and the server and web tests automatically, so that regressions are caught before merging.
2. As the maintainer, I want CI to run on Windows, so that the native SQLite module and the Edge-based E2E match the platform the app ships on.
3. As the maintainer, I want E2E to run in a separate job, so that a flaky browser test doesn't hide unit-test results.
4. As the maintainer, I want the BDD report and E2E screenshots uploaded as CI artifacts, so that I can review acceptance status and screens without running anything locally.
5. As the maintainer, I want CI to skip downloading the Electron binary in test jobs, so that runs are fast.
6. As the maintainer, I want CI status visible on each pull request, so that I can merge with confidence.
7. As the maintainer, I want pushing a tag like v0.3.0 to build the Windows installer and attach it to a draft GitHub Release, so that releasing is one command.
8. As the maintainer, I want the release build to fail if the tag and the desktop app version differ, so that installers are never mislabelled.
9. As the maintainer, I want the release workflow never to install or run the app anywhere, so that my live data is only touched when I install manually.
10. As the maintainer, I want the required Node version declared in the project, so that tools and contributors use the right runtime.
11. As the maintainer, I want separate scripts for unit tests and E2E, with docs on running unit tests without Edge, so that I can test on any machine.
12. As an Owner, I want the Task list to load quickly no matter how many old Tasks I have, so that the app stays snappy after years of use.
13. As an Owner, I want the Board to show each card's next session without extra requests per card, so that the Board opens instantly.
14. As an Owner, I want old completed Tasks to load page by page in the "done" views, so that history doesn't slow everyday screens.
15. As a planning agent, I want the existing Task list API to keep working without new parameters, so that existing scripts don't break.
16. As a planning agent, I want optional scope, date-range and paging parameters on the Task list API, so that I can fetch only what I need.
17. As an Owner, I want background jobs to stay light, so that the desktop app doesn't use CPU every minute for nothing.
18. As an Owner, I want the Hub to check its database integrity and ledger consistency weekly, so that corruption is noticed early.
19. As an Owner, I want a warning line if that check fails, with details in the activity history, so that I can restore a backup before things get worse.
20. As an Owner, I want each new daily backup to be verified as openable, so that I can trust my backups when I need them.

## Implementation Decisions

**Part A — CI, release, dev environment**
- **CI workflow** on pull requests and pushes to main, runner `windows-latest`, Node 22 with npm cache, Electron binary download disabled.
  - Job `test`: install from lockfile, typecheck, server + web test projects, upload BDD report.
  - Job `e2e` (needs `test`): E2E project using the runner's Microsoft Edge (availability to be confirmed on the first run), upload screenshots.
  - No secrets are required.
- Root scripts: unit-only and E2E-only test commands; the existing all-in-one `test` stays.
- **Release workflow** on tags `v*`:
  - Build the installer on `windows-latest`.
  - Fail if the tag doesn't equal the desktop package version.
  - Upload the installer to a draft GitHub Release.
  - No code signing, no auto-update. Installing on the Owner's machine stays manual per the handoff doc.
- The Node version is declared once (engines field + version file); the README documents it.
- Branch protection requiring the `test` check is configured by the Owner in GitHub settings, not by code.

**Part B — performance and database care**
- **Batched DTOs.** Building Task DTOs for a list uses one query per related table for the whole set (Milestone links, active completions with their XP status, reason-tag names, next sessions) instead of per Task. Single-Task reads may reuse the same path.
- **Task list API parameters** (all optional):
  - scope: open or all (default all, for backward compatibility);
  - completed-from / completed-to;
  - limit and an opaque cursor for history.
  
  Web views request open Tasks plus completed Tasks only for the window they show; the "done" tab pages.
- **Task DTO** gains next upcoming session (start/end or null) and the count of upcoming sessions. The Board stops fetching sessions per card.
- **Scheduler jobs** (session-start reminder, penalty evaluation, recurring generation, Google PPH import) select candidate rows with SQL filters on status and time window, never full DTO lists.
- **New migration with indexes:** tasks by deadline, tasks by status + deadline, completions by completion time, notifications by object, activity by Task, activity by Goal.
- **Performance budget**, measured on seeded data of 5,000 Tasks and 20,000 ledger rows:
  - open-Task list, Today and dashboard reads each ≤ 100 ms;
  - one scheduler tick ≤ 200 ms.
- **Weekly integrity job:** SQLite quick check plus the existing ledger reconciliation. On failure: one warning line (deduplicated per week) and an activity entry with the failing checks. No automatic repair.
- **Backup verification:** after each backup, open it read-only and run a quick check; a failure is logged and raises a warning line.

## Testing Decisions

- **What makes a good test:** external behaviour. Batching and indexes must not change any API response, so the full existing suite passing unchanged is the main regression guard.
- **Seam A — server HTTP API:**
  - Task list scope/range/paging and backward-compatible default.
  - Next-session fields.
  - Performance budget on seeded bulk data with timing assertions.
  - Integrity job raising a warning when the ledger is made inconsistent in a test database.
  - Backup verification flagging an unreadable backup file.
- **Seam B — web component tests:** the Board renders next-session info from the Task payload without per-card session requests (assert on recorded fetch calls).
- **CI itself** is verified by a green run on the pull request that introduces it; the release workflow by a test tag on a fork or a pre-release tag (Owner's choice).
- **Prior art:** the existing NFR performance scenario that seeds many Tasks; ledger reconciliation scenarios (F-09); backup behaviour; tasks-list web test with recorded fetch calls.

## Out of Scope

- Code signing, auto-update, macOS/Linux builds.
- Replacing better-sqlite3 (e.g. a built-in SQLite module) — worth evaluating later, because it pins Electron to 42.x.
- Adding CHECK constraints or foreign keys to existing tables (SQLite needs table rebuilds; risky on live data).
- Telemetry or crash reporting.

## Further Notes

- Part A is independent of every other phase; doing it first gives Phases 1–3 an automatic safety net.
- The local machine used for the review had no Node.js; until CI exists, someone must install Node ≥ 22 to run the suite.
