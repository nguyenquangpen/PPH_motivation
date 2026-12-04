> Revised by Phase 7: the 'Hôm nay' page is the Dashboard's Today's tasks card; UI labels are English per phase-7-ui-redesign.md.

# Phase 3 — Dùng hằng ngày dễ hơn (Daily usability) — Spec

| Field | Value |
|---|---|
| Version | v0.1 (draft) |
| Created | 2026-12-03 |
| Status | Draft — 3 quyết định mặc định đã chốt 2026-12-03; chờ buổi bàn UI (Phase 7) trước khi chia ticket |
| Nguồn | Review toàn bộ repo ngày 2026-12-03; handoff 2026-11-28 (quy trình lập kế hoạch tuần) |
| Phụ thuộc | Phase 2 (ưu tiên 3 mức, "Việc chung", luật Task quá hạn); Phase 6 (thông báo, Sócc); Phase 1 (hiển thị mặc định, xác nhận hoàn tác) |

## Problem Statement

Hub có nhiều tính năng nhưng không trả lời nhanh câu hỏi hằng ngày "bây giờ tôi làm gì?":

- **Không có một màn "hôm nay" đúng nghĩa.**
  - Tổng quan chỉ liệt kê Task có hạn hôm nay.
  - Task có phiên làm việc xếp hôm nay nhưng hạn ngày khác không xuất hiện.
  - Task quá hạn và Task không hạn phải tìm ở chỗ khác.
- **Tạo Task chậm.** Phải mở form, điền nhiều trường, mở "Trường tùy chọn" mới đặt được hạn hay Goal.
- **Không có việc lặp lại.** Mỗi thói quen (học tiếng Nhật, chốt ngày 23:15…) phải tạo tay một Task cho từng ngày; hiện agent đang làm việc này mỗi Chủ nhật qua API.
- **Tổng kết và lên kế hoạch tuần nằm ngoài app.** Owner phải nhờ agent đọc API để tổng kết tuần và tạo kế hoạch tuần tới.
- **Thuật ngữ lẫn Việt/Anh, nhiều khái niệm hiện cùng lúc:** Goal, Milestone, Contribution, Lifetime vs Spendable XP, Freeze…
- **Những "bẫy" im lặng:**
  - Milestone kiểu "Task liên kết" mà chưa có Task nào thì không bao giờ hoàn thành.
  - Goal đạt 100% chỉ có một thông báo; Owner phải tự tìm Goal để bấm hoàn thành.
- **Hai chế độ xem lọc khác nhau.** Bảng và Danh sách có bộ lọc riêng; đổi chế độ xem là mất bộ lọc.

## Solution

- **Trang chủ thành "Hôm nay":**
  - Một danh sách theo thứ tự hành động: Quá hạn → Đang làm → Lịch hôm nay (phiên làm việc) → Đến hạn hôm nay → Không có hạn → Đã xong hôm nay.
  - Kèm khung nhỏ XP / Cấp / Chuỗi ngày / cảnh báo lịch.
- **Thêm nhanh:** gõ tiêu đề + Enter là có Task (mặc định: ưu tiên Trung bình, **không hạn** — tránh bị phạt vì việc gõ vội); chip đổi ưu tiên / Goal / ngày.
- **Hoàn thành một chạm** với toast "Hoàn tác" trong 10 giây.
- **Việc lặp lại:** hằng ngày / ngày làm việc / các thứ chọn trong tuần, có giờ hạn và khung phiên tùy chọn. Hub tự sinh Task 7 ngày tới và tự đóng lần bỏ lỡ; mỗi việc lặp có chuỗi riêng.
- **Trang "Tuần":** tổng kết tuần trước và lên kế hoạch tuần tới ngay trong app.
- **Thuật ngữ tiếng Việt thống nhất** theo một bảng thuật ngữ; chi tiết XP chỉ ở trang Phần thưởng.
- **Cảnh báo Milestone chưa liên kết Task; nút "Đánh dấu hoàn thành" ngay trên Goal đạt 100%.**
- **Bảng và Danh sách dùng chung bộ lọc.**

## User Stories

1. As an Owner, I want the home page to show what to do today in the order I should act, so that I can start working without searching.
2. As an Owner, I want overdue Tasks at the top of Today with "Xong" and "Review" actions, so that I deal with them first.
3. As an Owner, I want Tasks I have started to appear in their own "Đang làm" group, so that I resume work quickly.
4. As an Owner, I want every Task with a work session today to appear under "Lịch hôm nay" in session-time order, even if its deadline is another day, so that my calendar and my list agree.
5. As an Owner, I want each Task to appear in only one group, so that Today isn't cluttered with duplicates.
6. As an Owner, I want each Task row to show its Goal, priority, XP and today's session times, so that I see context at a glance.
7. As an Owner, I want open Tasks without a deadline in a collapsible group, so that they are visible but not noisy.
8. As an Owner, I want Tasks completed today in a collapsed "Đã xong hôm nay" group with the XP each earned, so that I see my progress.
9. As an Owner, I want a compact side panel with XP khả dụng, Cấp, Chuỗi ngày and schedule warnings, so that motivation stays visible without a separate page.
10. As an Owner, I want Today to load in one request, so that it opens instantly.
11. As an Owner, I want to type a title and press Enter to create a Task, so that capturing work takes seconds.
12. As an Owner, I want quick-added Tasks to default to priority Trung bình and no deadline, so that a hurried capture can never be penalised by accident; open Tasks without a deadline still appear in Today.
13. As an Owner, I want chips to change priority, Goal and day (Hôm nay / Ngày mai / Không hạn / chọn ngày) before pressing Enter, so that I can set the essentials without opening the full form.
14. As an Owner, I want the quick-add field to stay focused after creating, so that I can add several Tasks in a row.
15. As an Owner, I want quick add on the Board too, defaulting to the Goal I'm filtering by, so that context carries over.
16. As an Owner, I want one click to complete a Task, with a toast showing the XP earned and a "Hoàn tác" button for 10 seconds, so that mistakes are instantly reversible without a dialog.
17. As an Owner, I want undo after the toast is gone to use the confirmation from Phase 1, so that late undos stay deliberate.
18. As an Owner, I want to create a recurring Task (hằng ngày, ngày làm việc T2–T6, or chosen weekdays), so that habits don't need daily manual entry.
19. As an Owner, I want to give a recurring Task a due time of day, so that each occurrence has a sensible deadline.
20. As an Owner, I want to give a recurring Task an optional session window (e.g. 19:00–20:00), so that each occurrence is blocked on my Google Calendar.
21. As an Owner, I want to set Goal, priority and estimate on the recurring Task, so that each occurrence earns XP and Goal progress like a normal Task.
22. As an Owner, I want occurrences generated 7 days ahead, so that my week and my calendar are planned in advance.
23. As an Owner, I want generation to never create two occurrences for the same day, even if the app restarts or the clock jumps, so that I never see duplicates.
24. As an Owner, I want to start and end recurrence on chosen dates, so that temporary habits stop on their own.
25. As an Owner, I want to pause a recurring Task, removing its future untouched occurrences, so that holidays don't create missed Tasks.
26. As an Owner, I want editing a recurring Task to update its future untouched occurrences, so that changes apply going forward.
27. As an Owner, I want an occurrence I edited by hand to be left alone by later rule edits, so that my one-off changes survive.
28. As an Owner, I want an occurrence that is still open when Grace ends to close itself automatically, so that missed habits don't pile up as overdue Tasks.
29. As an Owner, I want to choose per recurring Task whether a missed occurrence is penalised (default: NEVER — no penalty, only the habit streak breaks; the Owner can switch a habit to follow the global penalty), so that soft habits can be gentler than hard commitments.
30. As an Owner, I want a per-habit streak (consecutive scheduled occurrences completed) shown on Today and in the recurring list, so that each habit motivates on its own.
31. As an Owner, I want to manage all recurring Tasks in one list with their schedule, next occurrence, streak and status, so that I keep an overview.
32. As an Owner, I want a "Tuần" page summarising last week: Tasks completed, Tasks missed by reason, XP earned, penalties and redemptions, Contribution gained per Goal with progress %, Streak and check-in moods, so that my Sunday review happens inside the app.
33. As an Owner, I want the "Tuần" page to show next week day by day with Tasks due, sessions, recurring occurrences and the load versus my working hours, so that I see overloaded days before they happen.
34. As an Owner, I want to drag unplanned open Tasks onto a day of next week to set their deadline, so that weekly planning is direct manipulation.
35. As an Owner, I want dragging an overdue Task onto a day to go through Missed Review (Phase 2 rule), so that planning never bypasses the penalty rule.
36. As an Owner, I want navigation between weeks, so that I can look back at earlier reviews.
37. As an Owner, I want all screens to use one consistent Vietnamese vocabulary (except "XP"), so that I don't have to translate concepts.
38. As an Owner, I want only XP khả dụng and Cấp on everyday screens, with Lifetime XP and transactions on the Rewards page, so that the main screens stay simple.
39. As an Owner, I want a warning on a Goal when a Milestone of type "Task liên kết" has no linked Task, so that I know it can never complete.
40. As an Owner, I want a Goal that reached 100% to show a "Đánh dấu hoàn thành" button on its card and its detail page (Sócc also announces it, Phase 6), so that completing it is one click.
41. As an Owner, I want the Board and List views to share Goal, search and day filters through the URL, so that switching views keeps my context and links are shareable.

## Implementation Decisions

**Today**
- The home route becomes "Hôm nay". The old overview's Goal grid moves to the Goals page; its XP/Streak/warnings become a compact side panel. Navigation adds "Tuần" and keeps "Công việc", "Mục tiêu", "Phần thưởng", "Hoạt động", "Tích hợp", "Cài đặt".
- New read endpoint returns the Today aggregate for the Owner's local date: groups overdue, inProgress, scheduledToday, dueToday, noDeadline, doneToday.
  - Each open Task is assigned to exactly one group, by precedence overdue > inProgress > scheduledToday > dueToday > noDeadline.
  - Each item carries the Task DTO plus today's sessions and, for occurrences, the recurring Task reference and habit streak.
  - doneToday items carry the XP received.
- The existing dashboard endpoint is kept for compatibility but no longer used by the home page.

**Quick add and completion**
- Quick add creates a Task through the existing create endpoint, with an Idempotency-Key. Defaults: priority MEDIUM (Contribution derived, Phase 2), estimate 30 minutes, no deadline (the day chip sets it: Hôm nay = end of today in the Owner's timezone), Goal "Việc chung" (Board: current Goal filter).
- Completion toast shows the XP received and a "Hoàn tác" action valid for 10 seconds; this undo skips the confirmation dialog.

**Recurring Tasks (new module)**
- A recurring Task stores:
  - the template: title, description, Goal, priority, estimate (Contribution derived from priority);
  - a frequency: DAILY, WEEKDAYS, or WEEKLY with a set of weekdays;
  - an optional due time of day (default 23:59) and an optional session window (start/end time of day);
  - a start date, an optional end date, a paused flag, and a penalise mode (NEVER by default, or FOLLOW_GLOBAL);
  - timestamps and soft delete.
- Occurrences are ordinary Tasks with two new nullable attributes: the recurring Task reference and the occurrence date. They are unique per (recurring Task, occurrence date).
- An occurrence is *detached* once the Owner edits any template field on it directly. Detached occurrences are skipped by rule edits and cleanup.
- A scheduler job (idempotent, also run at start-up catch-up) ensures occurrences exist for every scheduled date in [today, today + 6] for active, non-paused rules within their date range. It creates the session for the occurrence when a window is set (which syncs to Google as usual).
- Editing the template updates future (occurrence date ≥ today), TODO, non-detached occurrences. Changing frequency or dates soft-deletes future TODO non-detached occurrences that no longer match, then regenerates.
- Pausing, ending or deleting a rule soft-deletes future TODO non-detached occurrences; past, started and completed occurrences are kept.
- At the end of Grace, an open occurrence is auto-closed as CANCELLED with a new system reason tag "Bỏ lỡ việc lặp lại". The default mode is NEVER: the miss is recorded as exempt and only breaks the habit streak. The penalty is applied only when the rule's mode is FOLLOW_GLOBAL and the global penalty is enabled. This is the one place where the rule, not the tag, decides exemption.
- Habit streak = number of consecutive scheduled occurrence dates, counting back from the most recent past or today's completed occurrence, whose occurrence is COMPLETED. Today's still-open occurrence doesn't break it.
- API: list/create/read/update/delete recurring Tasks, plus pause/resume; creates use the idempotency wrapper. Task DTO exposes the recurring reference and occurrence date.
- UI: the Task form gets a "Lặp lại" toggle that turns it into a recurring-Task form; "Công việc" gets a "Lặp lại" tab listing rules.

**Week page**
- New read endpoint for a week (Monday start, Owner timezone) returns:
  - Tasks completed;
  - Tasks missed, grouped by reason;
  - XP earned, penalised and redeemed;
  - per-Goal Contribution delta and progress at week end;
  - Streak at week end;
  - check-ins.
- New read endpoint for planning a week returns, per day: working-hours capacity, load (busy time + sessions), overloaded flag, Tasks due, sessions and recurring occurrences, plus the list of unplanned open Tasks (no deadline or overdue). It reuses the scheduling module's day statistics.
- Dropping a Task on a day sets its deadline to that day at the Task's existing time of day (end of day if none). Overdue Tasks open Missed Review instead.

**Vocabulary and simplification**
- A glossary document maps each domain term to its UI label and code name. Proposed UI labels:

  | Domain term | UI label |
  |---|---|
  | Goal | Mục tiêu |
  | Task | Việc |
  | Milestone | Cột mốc |
  | Contribution | Đóng góp (tự tính từ ưu tiên, không có trên form) |
  | Spendable XP | XP khả dụng |
  | Lifetime XP | XP tích lũy |
  | Level | Cấp |
  | Streak | Chuỗi ngày |
  | Freeze | Lượt giữ chuỗi |
  | Missed | Quá hạn |
  | Grace | Thời gian ân hạn |
  | Session | Phiên làm việc |
  | Reason tag | Lý do bỏ lỡ |
  | Recurring Task | Việc lặp lại |

- Everyday screens show only XP khả dụng and Cấp; Lifetime XP and transactions stay on the Rewards page.

**Small fixes**
- Goal detail and the Milestone form warn when a "Task liên kết" Milestone has zero linked Tasks.
- The Goal card and the Goal detail page offer (Sócc announces GOAL_REACHED_100) "Đánh dấu hoàn thành" (the existing completion endpoint and its below-100% confirmation stay).
- Board and List read and write the same URL parameters for Goal, search and day.

## Testing Decisions

- **What makes a good test:** external behaviour only — HTTP responses and persisted outcomes on the server, user-visible UI on the client; time controlled with the fixed clock and the scheduler tick.
- **Seam A — server HTTP API:**
  - Today grouping and precedence, including a Task with a session today but a later deadline.
  - Recurring generation: 7-day horizon, idempotent across repeated ticks and a restart, weekday frequencies, start/end dates.
  - Rule edit versus detached occurrences, pause cleanup.
  - Auto-close at Grace end with each penalise mode.
  - Habit streak.
  - Week summary numbers against a seeded week; plan-week capacity versus load.
- **Seam B — web component tests:** Today page groups and actions, quick add with chips and focus retention, toast undo within 10 s, the recurring form, the week page drag onto a day (and Missed Review for an overdue Task), the Milestone warning, the "Đánh dấu hoàn thành" button.
- **Seam C (optional, existing):** add the Today and Tuần pages to the existing 1366×768 light/dark screenshot E2E for visual review.
- **Prior art:** dashboard scenarios (F-17) and dashboard web test; Streak (F-13); sessions and scheduling (F-21, F-26–F-28); Release-2 screen E2E; tasks-list web test.

## Out of Scope

- Natural-language parsing in quick add ("ngày mai 9h …").
- Mobile app / PWA, reminders for habits beyond the Phase 6 session-start reminder.
- Migrating the Owner's existing per-day Tasks into recurring Tasks (old Tasks stay as they are).
- Monthly frequencies, "every N days", or exceptions on single dates (the Owner can delete one occurrence instead).
- Server-side manual ordering of Tasks; weekly free-text notes; AI-generated plans.

## Further Notes

- After this phase, the agent handoff workflow can create recurring Tasks once instead of daily Tasks every Sunday; update the handoff doc accordingly.
- The 7-day horizon means each habit with a session window keeps 7 Events on Google Calendar ahead of time.
- Occurrence generation must use the Owner's timezone and be safe across daylight-saving changes in general, even though Asia/Ho_Chi_Minh has none.
