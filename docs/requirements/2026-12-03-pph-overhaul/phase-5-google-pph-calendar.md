# Phase 5 — Lịch "PPH" trên Google: tạo Task từ Google Calendar — Spec

| Field | Value |
|---|---|
| Version | v0.1 |
| Created | 2026-12-03 |
| Status | **Đã chốt với Owner** (grilling 2026-12-03, Q23, Q26–Q29, Q45) |
| Nguồn | Owner báo: "chèn task mới trực tiếp trên Google Calendar nhưng không đồng bộ lên app" |
| Phụ thuộc | Phase 2 ("Việc chung", ưu tiên 3 mức, luật D5 cho Task quá hạn) |

## Problem Statement

Owner thêm việc trực tiếp trên Google Calendar (nhất là trên điện thoại), nhưng việc đó không bao giờ xuất hiện trong app.

Đây **không phải lỗi mà là tính năng chưa có**. Đồng bộ hiện tại:
- App → Google: phiên làm việc của Task tạo Event trên lịch chính (primary).
- Google → App: chỉ cập nhật giờ và tiêu đề của **Event do app tạo** (`calendar/service.ts`, `applyHubEvent` bỏ qua Event không có mapping).
- Event Owner tự tạo chỉ được dùng để tính giờ bận, hoặc gắn tay vào một Task **đã có** (F-34). App không bao giờ tạo Task mới từ Event.

## Solution

- Khi kết nối Google, app **tự tạo một lịch riêng tên "PPH"**. Mọi Event của app chuyển sang lịch này (kể cả Event tương lai đang có); lịch chính chỉ còn việc cá nhân/công ty.
- **Event Owner tạo trong lịch "PPH" tự thành Task** ở lần đồng bộ kế tiếp:
  - tiêu đề Event → tiêu đề Task;
  - Event → phiên làm việc của Task; hạn của Task = giờ kết thúc Event;
  - ưu tiên mặc định Trung bình (đổi được trong app);
  - Goal lấy theo **màu Event** (app vốn đã tô màu Event theo Goal); không khớp hoặc trùng màu → "Việc chung".
- Xóa/dời Event trên Google tuân theo đúng luật phạt như trong app.

## User Stories

1. As an Owner, I want the app to create a Google calendar named "PPH" when I connect, so that my PPH work has its own calendar.
2. As an Owner, I want every Event the app creates to go to the "PPH" calendar, and existing future app Events to move there, so that my main calendar stays for other things.
3. As an Owner, I want an Event I create in the "PPH" calendar (on phone or web) to become a Task automatically, so that I can capture work from anywhere.
4. As an Owner, I want the new Task's title to be the Event title, its work session to be the Event time, and its deadline to be the Event end, so that nothing needs retyping.
5. As an Owner, I want the new Task's priority to default to Trung bình, so that it earns normal XP until I change it.
6. As an Owner, I want the Task's Goal to follow the Event color I picked (the same color the app uses for that Goal), so that I can assign a Goal from Google.
7. As an Owner, I want an Event with no color or an ambiguous color to land in "Việc chung", so that it is never lost.
8. As an Owner, I want each Goal page to show which Google color it maps to, and a warning when two Goals share a color, so that I know which color to pick.
9. As an Owner, I want deleting the Event of a Task that is not overdue to delete the Task without penalty.
10. As an Owner, I want deleting the Event of an overdue Task to count as a missed Task (penalised under Phase 2), so that Google can't be used to dodge penalties.
11. As an Owner, I want moving the Event of a Task that is not overdue to move both the session and the deadline.
12. As an Owner, I want moving the Event of an overdue Task to keep the deadline and ask me for a reason in the app (Missed Review), so that the overdue rule is the same everywhere.
13. As an Owner, I want renaming the Event to rename the Task (as today).
14. As an Owner, I want an imported Task to be created only once even if sync runs many times or the app restarts.
15. As an Owner, I want all-day Events in "PPH" to be ignored, so that reminders like birthdays never become Tasks.
16. As an Owner, I want Events on my main calendar to keep working exactly as today (busy time, manual link).

## Implementation Decisions

- **Calendar creation:** on connect (and once on upgrade for an existing connection), if no stored `pph_calendar_id` or the calendar no longer exists, call calendars.insert with summary "PPH" and the Owner timezone; store its id. Current OAuth scope `https://www.googleapis.com/auth/calendar` already allows this (`google-provider.ts:12`).
- **Push target:** all new Hub Events go to `pph_calendar_id`. Migration: future (start ≥ now) mapped Events on primary are recreated in "PPH" and deleted from primary; past Events stay.
- **Pull:** the PPH calendar is always included in pulls (alongside primary). Its Events count as busy time like primary.
- **Import rule:** an Event in PPH that is not all-day, not cancelled, and has no Hub mapping → create a Task (status TODO, priority MEDIUM, deadline = Event end, Goal from color) plus a LINKED session mapped to that Event, in one transaction. Idempotent by (calendar id, event id).
- **Color → Goal:** compute googleColorId(goal.color, goal.id) for each active Goal; if exactly one Goal has the Event's colorId → that Goal; otherwise "Việc chung". Event without colorId → "Việc chung".
- **Delete on Google:** Task not Missed → soft-delete the Task (no penalty). Task Missed → treat as CANCEL without reason → penalty under Phase 2 D6.
- **Move on Google:** Task not Missed → update session and set deadline = new Event end (deadline-in-future rule applies). Task Missed → update session only, keep deadline, Task stays in Missed Review (Phase 2 D5).
- **Activity:** "Tạo Task từ Google Calendar" entries record the event id.
- HIGH cap (Phase 2) is not triggered because imports are MEDIUM.

## Testing Decisions

- Seam A with the fake calendar provider already used by calendar tests: calendar creation once; push target; migration of future Events; import creates exactly one Task across repeated pulls and restarts; color mapping (unique, ambiguous, none); all-day ignored; delete/move rules for not-Missed vs Missed with the fixed clock; penalty on delete of a Missed Task.
- Seam B: Goal page shows its Google color and the shared-color warning.
- Prior art: F-24 (Google wins on time/title), F-34 (link existing Event), calendar topic-color tests.

## Out of Scope

- Importing from the primary calendar or other calendars.
- Parsing priority or Goal from Event title/description.
- Two-way sync of Task fields other than title/time.

## Further Notes

- Google offers 11 Event colors; with 7 Goals (6 + "Việc chung") collisions are possible — the warning in story 8 lets the Owner pick distinct Goal colors.
