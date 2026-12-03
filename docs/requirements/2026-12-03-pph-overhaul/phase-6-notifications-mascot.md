# Phase 6 — Thông báo gọn và nhân vật Sócc — Spec

| Field | Value |
|---|---|
| Version | v0.1 |
| Created | 2026-12-03 |
| Status | **Đã chốt với Owner** (grilling 2026-12-03, Q24–Q25, Q30–Q49) |
| Phụ thuộc | Phase 2 (sự kiện `xp.penalized`, `level.down`) |

## Problem Statement

- **Thông báo quá nhiều.** Một tuần: 69 thông báo (46 "sắp đến hạn", 23 "quá hạn"). Luật "sắp đến hạn" bắn khi còn 24h (`notifications/service.ts:102`); Task hạn 23:59 nên cứ qua nửa đêm là cả loạt Task ngày mới cùng báo.
- **Chuông thông báo** gần như không được dùng.
- **App khô khan, dễ chán.** Không có gì sống động khi xong việc hay bị phạt.

## Solution

**Thông báo**
- Chỉ 2 loại bật lên: **đến giờ một phiên làm việc đã lên lịch**, và **bị trừ XP**.
- Việc quá hạn → một dòng cảnh báo chung trên màn hình (chỉ hiển thị, không lọc).
- Lỗi đồng bộ Google → dòng cảnh báo tương tự.
- **Bỏ chuông thông báo.** Lên Cấp / Milestone / Goal xong do Sócc nói.

**Nhân vật Sócc** — một chú cáo pixel (CraftPix "Free Top-Down Hunt Animals"), đứng góc dưới phải.
- Nói bằng bong bóng thoại khi có sự kiện, khi được bấm, và tự nói linh tinh sau mỗi 10–30 phút.
- Câu nói chọn ngẫu nhiên từ file theo trạng thái. Tính cách: **huấn luyện viên vui tính** — khen ngắn, nhắc thẳng, trêu nhẹ khi bỏ việc.
- App ẩn/thu nhỏ → thông báo Windows thay cho Sócc.
- Bật/tắt trong Cài đặt.

## User Stories

**Notifications**
1. As an Owner, I want a reminder exactly when a scheduled work session starts ("Đến giờ: Tiếng Nhật – ngữ pháp (19:00–20:00)"), so that I'm told when to start, not hours before.
2. As an Owner, I want no reminder for Tasks without a scheduled session.
3. As an Owner, I want no "sắp đến hạn" or "quá hạn" pop-ups at all.
4. As an Owner, I want an immediate pop-up when XP is deducted, naming the Task and the amount, so that penalties are felt.
5. As an Owner, I want a single warning line at the top of the app while I have overdue Tasks ("Bạn có 3 việc quá hạn"), with no extra interaction.
6. As an Owner, I want Google sync errors shown as the same kind of warning line.
7. As an Owner, I want the notification bell removed.

**Sócc**
8. As an Owner, I want a small animated fox, Sócc, in the bottom-right corner while the app is open, so that the app feels alive.
9. As an Owner, I want to drag Sócc elsewhere and have the position remembered.
10. As an Owner, I want Sócc to announce session starts, completions (+XP), penalties (−XP), level up, level down, Milestone/Goal completion and overdue Tasks in a speech bubble, with a matching animation.
11. As an Owner, I want Sócc to greet me on the first app open of the day.
12. As an Owner, I want Sócc to say a random line every 10–30 minutes while the app window is visible, so that it is fun.
13. As an Owner, I want clicking Sócc to make it say something (no menu, no input).
14. As an Owner, I want every line picked at random from a per-state list, with the Task title and XP filled in, so that it doesn't repeat the same sentence.
15. As an Owner, I want Sócc's tone to be a cheerful coach that teases me lightly when I skip work.
16. As an Owner, when the app is hidden or minimised, I want session-start and penalty messages to come as Windows notifications instead.
17. As an Owner, I want one switch in Settings to turn Sócc off (notifications then use Windows notifications even when the app is open).

## Implementation Decisions

**Notifications (server)**
- Remove the TASK_DEADLINE_SOON job and the TASK_MISSED notification job.
- New job SESSION_START: every scheduler tick, for sessions of open Tasks with start in (now − 5 min, now] → notify once per (session id, start). Sessions moved later re-arm by the new start.
- New notification XP_PENALIZED on `xp.penalized` (Phase 2).
- Other types (LEVEL_UP, LEVEL_DOWN, MILESTONE_COMPLETED, GOAL_REACHED_100, GOAL_BEHIND, …) are still recorded (dedupe + mascot feed) but marked `silent` — never shown as pop-ups.
- The desktop shell shows a Windows notification only for SESSION_START and XP_PENALIZED, and only when the window is hidden/minimised or Sócc is off.
- The notifications table and API stay (used as the event feed for Sócc); the bell component and its route are removed from the web UI.

**Warning lines (web)**
- One component at the top of every page: overdue count ("Bạn có N việc quá hạn") and calendar sync error. Text only.

**Sócc (web)**
- **Assets:** CraftPix "Free Top-Down Hunt Animals Pixel Sprite Pack" (https://craftpix.net/freebies/free-top-down-hunt-animals-pixel-sprite-pack/), the fox. License (https://craftpix.net/file-licenses/ §2.2.1) forbids redistributing the art files, and the repo is public, so:
  - sprite files live in a git-ignored folder (`apps/web/public/mascot/sprites/<animal>/`), copied once from the Owner's download (currently in the git-ignored `docs/craftpix-*/` folder);
  - the installer build bundles them (allowed: use inside an application);
  - a committed placeholder (simple own SVG) is used when the folder is missing — dev, tests and CI.
  - A short README in the folder's parent explains where to download and which files to extract.
- **Sprite format (measured 2026-12-03):** 5 animals — Fox, Hare, Deer, Boar, Black_grouse. Each animation is one PNG sheet (with and without shadow): **32×32 px frames, 4 rows = 4 directions** (down, up, left, right — from the Fox idle sheet), frame count = width / 32 (Idle 4, Walk/Run 5–6, Hurt 4, Death 6–7). States per animal: Idle, Walk, Run (not Black_grouse), Hurt, Death; extra: Boar Attack, Black_grouse Flight. Render scaled ×2–3 with `image-rendering: pixelated`.
- **Animation mapping:** idle → idle; walk/run → short walks along the bottom edge; happy → run/jump + "🎉" overlay; sad → hurt + "💧" overlay; talk → idle + bubble. Sprites drawn with CSS `steps()` on a sprite sheet; no animation library.
- **States and line files:** `apps/web/src/mascot/lines/<state>.json`, Vietnamese, ~15 lines each, placeholders `{task}`, `{xp}`, `{level}`, `{n}`. States: `greeting`, `idle_chatter`, `clicked`, `session_start`, `task_done`, `penalty`, `level_up`, `level_down`, `milestone_goal_done`, `overdue`.
- **Random pick** avoids repeating the last line of the same state.
- **Idle chatter:** random delay 10–30 min, only while `document.visibilityState === 'visible'`; timer restarts after any speech.
- **Event feed:** the web client polls/receives new notifications (including silent ones) and maps types to states; completions use the existing completion response.
- **Name:** "Sócc". **Position:** bottom-right, ~80 px, draggable, stored in localStorage. **Setting:** `mascotEnabled` (default on).

## Testing Decisions

- Seam A: SESSION_START fires once at start, not for Tasks without sessions, re-arms after a move; no DEADLINE_SOON/MISSED notifications; XP_PENALIZED on penalty; silent flag on the rest.
- Seam B: warning line shows the overdue count; Sócc renders with the placeholder when sprites are missing; each event maps to the right state and fills placeholders; idle chatter timer within 10–30 min with fake timers and paused when hidden; click speaks; toggle off hides Sócc; bell is gone.
- Every line file parses and has ≥ 10 lines (test).

## Out of Scope

- Sócc walking to UI elements or pointing at cards; menus or input in Sócc (decided against).
- Voice/sound, more than one character on screen at once.
- Choosing another animal in Settings — planned as ticket 26 (later).
- Notifications on mobile.

## Further Notes

- License reading above is not legal advice; if the repo ever needs to ship the art openly, ask CraftPix or switch to a CC0 pack.
- Whether CraftPix requires an account to download: Unknown — the Owner downloads it.
