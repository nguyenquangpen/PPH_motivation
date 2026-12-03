# Phase 1 — Sửa lỗi nghiêm trọng (Critical fixes) — Spec

| Field | Value |
|---|---|
| Version | v0.1 (draft) |
| Created | 2026-12-03 |
| Status | Draft — chờ Owner xác nhận seam kiểm thử |
| Nguồn | Review toàn bộ repo ngày 2026-12-03 (phân tích tĩnh, chưa chạy code) |
| Phụ thuộc | Không — làm được ngay |

## Problem Statement

Owner dùng Hub hằng ngày nhưng gặp những lỗi làm thao tác thất bại hoặc làm sai dữ liệu XP/Streak:

- **Không sửa được Task đã qua deadline.** Sửa tiêu đề một Task quá hạn, hoặc một Task đã hoàn thành mà deadline đã qua, đều báo "Deadline phải sau thời điểm hiện tại" dù Owner không đụng tới deadline.
- **"Hoàn tác để sửa" gây hại.** Task đã hoàn thành bị khóa Contribution, Goal, Milestone và thời lượng; app bảo "Hãy Hoàn tác trước nếu cần sửa". Làm theo thì Task quá hạn bị phạt trong khoảng 1 phút, ngày hoàn thành cũ biến khỏi Streak (chuỗi có thể gãy ngược về quá khứ), và việc sửa vẫn thất bại vì lỗi deadline ở trên.
- **Chạy lại kế hoạch tuần tạo trùng.** Agent/script lập kế hoạch gửi Idempotency-Key cố định, nhưng tạo Task và tạo phiên làm việc bỏ qua header này, nên chạy lại sinh Task, phiên và Event Google trùng.
- **Goal không bao giờ tự "Đang thực hiện".** Goal mới ở "Chưa bắt đầu" mãi nếu Owner không tự đổi, nên cảnh báo chậm tiến độ / gần hạn không bao giờ chạy.
- **Kéo nhầm là mất XP.** Kéo thẻ từ "Hoàn thành" sang "Đang làm" trên Bảng hoàn tác ngay: đảo XP, có thể mở lại Milestone và đảo thưởng của nó, không hỏi.
- **Màn hình mặc định giấu việc.** Task vừa tạo không có hạn và Task đã quá hạn không hiện ở Bảng (lọc "Hôm nay") hay tab "Hôm nay"; thẻ "Hôm nay" ở Tổng quan chỉ hiện số Task quá hạn, không hiện Task.
- **API local dễ bị trang web độc hại lợi dụng.** API không xác thực và chỉ kiểm tra IP nguồn là máy này. Một trang web mở trong trình duyệt của Owner có thể đọc/ghi dữ liệu cá nhân qua DNS rebinding, hoặc gửi request ghi kiểu CSRF.

## Solution

- Sửa Task bất kỳ lúc nào: deadline chỉ bị kiểm tra "phải ở tương lai" khi Owner thật sự đổi nó; form chỉ gửi trường đã sửa.
- Task đã hoàn thành được **điều chỉnh trực tiếp** (Contribution, Goal, Milestone, thời lượng) mà không cần hoàn tác: Hub đảo bút toán cũ và ghi bút toán mới trong một giao dịch, giữ nguyên thời điểm hoàn thành nên Streak không đổi.
- Hoàn tác luôn hỏi xác nhận, nói rõ số XP sẽ bị đảo, và cảnh báo nếu Task sẽ thành "bỏ lỡ" ngay sau khi hoàn tác.
- Mọi API tạo mới tôn trọng Idempotency-Key; dùng lại key cho request khác bị báo lỗi rõ ràng; bản ghi idempotency hết hạn sau 30 ngày.
- Goal tự chuyển "Chưa bắt đầu" → "Đang thực hiện" khi có hoạt động đầu tiên.
- Màn hình mặc định không bao giờ giấu việc đang mở: Task quá hạn và Task không có hạn luôn thấy được.
- API local chỉ nhận tên host loopback, và request ghi phải có header nhận diện client của Hub.

## User Stories

1. As an Owner, I want to fix the title of an overdue Task without touching its deadline, so that my task list stays accurate.
2. As an Owner, I want to edit the description and priority of a completed Task whose deadline has passed, so that its history stays readable.
3. As an Owner, I want the edit form to submit only the fields I changed, so that untouched values can never cause an error.
4. As an Owner, I want a deadline I actually change to still be rejected if it is in the past, so that I don't set a past deadline by mistake.
5. As an Owner, I want a clear message naming the deadline field when it is rejected, so that I know what to fix.
6. As an Owner, I want to correct the Contribution of a completed Task directly, so that Goal progress and XP match reality without undoing.
7. As an Owner, I want to correct the estimated and actual duration of a completed Task directly, so that my records are right.
8. As an Owner, I want to move a completed Task to another Goal (or remove its Goal), so that progress is credited to the right Goal: the old Goal loses the Contribution and the new Goal gains it.
9. As an Owner, I want Milestones affected by a correction to be re-evaluated immediately, including reopening a Milestone that is no longer satisfied and reversing its reward, so that Milestones never stay wrongly completed.
10. As an Owner, I want a correction to keep the original completion time, so that my Streak and "completed today" counts don't change.
11. As an Owner, I want each XP change caused by a correction to appear in the transaction history with a reason that names the Task, so that every number stays traceable.
12. As an Owner, I want saving a correction with no actual change to do nothing, so that saving twice never creates extra transactions.
13. As an Owner, I want the Google Calendar Event to update when a correction changes the Task's Goal, so that the calendar color/icon matches.
14. As an Owner, I want the "locked" notice on completed Tasks to be replaced by an explanation of what a correction will do, so that I'm not told to undo.
15. As an Owner, before undoing a completed Task, I want to see how much XP will be reversed, so that I don't lose XP by accident.
16. As an Owner, when undoing a Task whose deadline plus Grace has already passed, I want a warning that it will immediately count as missed and may be penalized, so that I can choose to correct it instead.
17. As an Owner, I want dragging a card out of "Hoàn thành" on the Board to ask for the same confirmation, so that a slip of the mouse doesn't cost XP.
18. As an Owner, I want cancelling that confirmation to leave the Task completed and unchanged.
19. As a planning agent, I want creating a Task twice with the same Idempotency-Key to return the original Task, so that re-running a weekly plan is safe.
20. As a planning agent, I want creating a work session twice with the same key to return the original session, so that Google never gets duplicate Events.
21. As a planning agent, I want the same behaviour when creating Goals, Milestones, categories, reward items, reason tags, integration apps and mapping rules, so that every create works the same way.
22. As a planning agent, I want an explicit error when I reuse a key for a different request, so that I notice a key collision instead of silently getting the wrong object back.
23. As an Owner, I want a newly created integration API key never to be stored in plain text anywhere, including idempotency records, so that secrets stay secret.
24. As an Owner, I want idempotency records older than 30 days to be removed automatically, so that the database doesn't grow forever.
25. As an Owner, I want a Goal to become "Đang thực hiện" automatically when one of its Tasks is started or completed or it receives Contribution, so that I don't have to remember to change the status.
26. As an Owner, I want Goals that are Paused, Archived or Completed never to change status automatically, so that my explicit choices are respected.
27. As an Owner, I want each automatic activation recorded in the activity history, so that I can see why the status changed.
28. As an Owner, I want existing Goals that already have progress but are still "Chưa bắt đầu" to be activated once on upgrade, so that warnings start working for them.
29. As an Owner, I want a Task I just created without a deadline to stay visible on the screen where I created it, so that I trust it was saved.
30. As an Owner, I want overdue Tasks to appear in the "Cần làm" column when the Board shows today, so that I can't miss them.
31. As an Owner, I want Tasks without a deadline to appear in the "Cần làm" column when the Board shows today, marked as having no deadline, so that nothing open is hidden.
32. As an Owner, I want the "Hôm nay" tab of the list view to include open Tasks without a deadline in their own group, so that the default list shows everything open.
33. As an Owner, I want the Today card on the overview to list overdue Tasks separately from Tasks due today, with a button to review each one, so that I can act on them directly.
34. As an Owner, I want the Hub API to reject requests addressed to a host name that isn't this machine, so that a malicious website can't read my data through DNS rebinding.
35. As an Owner, I want write requests that lack the Hub client header to be rejected, so that a website I visit can't make changes in my Hub.
36. As the Japanese learning app, I want to keep sending events with only my API key, so that my integration keeps working unchanged.
37. As an Owner using planning scripts, I want the setup and handoff docs to explain the new header and the idempotency behaviour, so that my workflow keeps working.
38. As an Owner, I want the desktop app and the web UI to keep working with no visible change after the hardening.

## Implementation Decisions

**Deadline validation**
- The "deadline must be in the future" rule applies only when the submitted deadline, after normalising to UTC, differs from the stored one. Re-sending the stored deadline (even a past one) is accepted and emits no deadline-changed event.
- The Task form sends `deadline` only when the Owner edited the deadline controls (defence in depth; the server rule alone fixes the bug).

**Correcting a completed Task (replaces the "TASK_LOCKED" rule)**
- Updating a COMPLETED Task may now change Contribution, Goal, Milestone links, estimated and actual duration. When any of these differ from stored values, the Task module performs a *correction* in the same transaction: reverse the active completion's Contribution / XP / Pool entries, then issue new entries computed from the new values with the **original** completion time, and replace the active completion record.
- Status and completion time never change during a correction, so Streak and "completed today" are unaffected.
- Milestones of the old and new Goal and of old and new links are re-evaluated with reopening allowed. Goal progress events fire as for normal completions.
- A new activity type records the correction (before/after values). Content-changed is emitted so the calendar module re-pushes the Event.
- Identical values are a no-op: no ledger entries, no activity.
- The XP of the new entries uses whatever XP rule is current when the correction is made (relevant once Phase 2 changes the rule).

**Undo**
- Server behaviour is unchanged: undo still returns the Task to IN_PROGRESS, and a Task past deadline plus Grace is evaluated for penalty by the next scheduler run.
- Every UI entry point to undo (drawer, detail page, Board drag) goes through one confirmation dialog showing the XP that will be reversed and, when deadline plus Grace has passed, the missed/penalty warning with the estimated penalty amount.

**Idempotency**
- All create endpoints (Task, work session, Goal, category, Milestone, reward item, reason tag, integration app, integration rule) run through the shared idempotency wrapper.
- An idempotency record stores the method, the route with path parameters, and a hash of the request body. Same key with a different method, route or body returns 422 with a new error code `IDEMPOTENCY_KEY_REUSED`.
- Integration API key creation is excluded from response caching, because its response contains the plaintext key.
- A scheduler job deletes idempotency records older than 30 days.

**Goal auto-activation**
- NOT_STARTED → ACTIVE happens automatically on the first of: a Task of the Goal is started, a Task of the Goal is completed, or Contribution is recorded for the Goal (including integration events).
- PAUSED, ARCHIVED and COMPLETED Goals are never changed automatically.
- Each automatic change writes a status-changed activity entry marked as automatic and emits the goal status-changed event.
- A one-time migration step activates NOT_STARTED Goals that already have Contribution or a started/completed Task.
- Owners can still set any manual status.

**Default views**
- Board, day filter "today": the "Cần làm" column also shows overdue TODO Tasks and TODO Tasks with no deadline (with a "Không có hạn" marker).
- List view, tab "Hôm nay": adds a "Không có hạn" group for open Tasks without a deadline. The "Sắp tới" tab no longer contains that group.
- Dashboard: the today block of the dashboard response gains a separate list of overdue open Tasks. The Today card renders it above the due-today list with a review action per Task.

**Local API hardening**
- Every request whose Host header hostname is not `127.0.0.1`, `localhost` or `::1` is rejected with 403. The port is ignored, so the Vite dev proxy keeps working.
- POST, PUT, PATCH and DELETE requests under the API prefix must carry the header `X-PPH-Client` (any non-empty value); otherwise 403. The integration event ingest endpoint is exempt and keeps API-key authentication.
- The web client always sends the header (the desktop app uses the same client). The server never sends permissive CORS headers, so cross-site browser writes fail at the preflight.
- Setup guide and agent handoff doc are updated: the header requirement, and the fact that Task/session creation is now idempotent.

## Testing Decisions

- **What makes a good test:** drive the system through its public HTTP API and assert observable outcomes (status code, response body, balances, Streak, notifications, activity). Simulate time with the fixed clock and the scheduler tick. Never assert private methods or SQL shape; reading ledger rows through the existing test factory is acceptable because the ledger is the published source of truth.
- **Seam A — server HTTP API** (in-memory SQLite + fixed clock + scheduler tick, via the existing test app factory): deadline validation, correction, idempotency, Goal auto-activation, Host/header hardening, the dashboard overdue list.
- **Seam B — web component tests** (stubbed fetch + providers): the form sends only changed fields, undo confirmation (drawer and Board drag), Board/List default grouping.
- Acceptance scenarios live in a new BDD JSON folder for this overhaul, registered with the BDD helper, so `test:bdd` reports them like the existing 358.
- Existing scenarios that encode the old "completed Task is locked, undo first" behaviour are updated to the correction behaviour.
- Mandatory regression scenario for the compound bug: complete a Task before its deadline, advance the clock past deadline plus Grace, correct its Contribution, run the scheduler. Expect no penalty, a Streak identical to before, XP equal to the corrected amount, and goal progress equal to the corrected Contribution.
- Prior art: Task management/lifecycle scenarios (F-05, F-06), penalty-with-clock scenarios (F-15), Streak (F-13), Goal warnings (F-04), the loopback NFR scenario, web task-form and tasks-list tests.
- Write each scenario first and watch it fail (TDD), because the bugs were found by static reading only.

## Out of Scope

- Any change to XP formula, Pool or penalty rules (Phase 2).
- The new Today page, quick add, recurring Tasks, weekly review (Phase 3).
- Performance work, CI, release automation (Phase 4).
- Undo restoring the previous status (TODO vs IN_PROGRESS): undo keeps returning to IN_PROGRESS as specified.
- Reversing processed integration events.
- Penalising "undo then leave open" differently: it stays a missed Task, now with an explicit warning before undo.

## Further Notes

- Findings come from a static review; the reviewer's environment had no Node.js. Reproduce each bug with a failing scenario before fixing.
- Live data: the Owner's 6 Goals have a target date but no start date on purpose. Activating them does not create warnings, because both "behind" and "near due" need a start date and a target date.
- After this phase, the handoff workflow ("missed because of re-planning → Missed Review with an exempt tag") still works unchanged.
