# Phase 2 — Luật XP và phạt nhất quán (Coherent XP & penalty rules) — Spec

| Field | Value |
|---|---|
| Version | v0.1 (draft) |
| Created | 2026-12-03 |
| Status | Draft — **các quyết định D1–D9 là đề xuất, chờ Owner xác nhận** |
| Nguồn | Review toàn bộ repo ngày 2026-12-03; BDD F-07, F-08, F-13, F-15, F-29 hiện hành |
| Phụ thuộc | Phase 1 (dùng cơ chế điều chỉnh Task đã hoàn thành và luật deadline mới) |

## Problem Statement

Luật XP và luật phạt hiện tại vừa phức tạp vừa tự mâu thuẫn, nên Owner thấy XP "khó hiểu" và hình phạt "tùy hứng":

- **XP thưởng cho việc khai khống.** XP = Contribution × hệ số thời lượng, mà thời lượng lấy min(ước tính, thực tế). Ước tính càng dài thì XP càng cao (tới ×2); làm nhanh hơn ước tính thì bị *giảm* XP; làm lâu hơn thì không được gì. UI cũng không bao giờ hỏi thời gian thực tế, nên "ước tính" thực chất là hệ số nhân XP.
- **Vách ngăn ở 20 và Pool khó hiểu.** Contribution 19 hiện "0 XP + 19 vào Pool"; 20 thì nhận XP ngay. Task nhỏ bỏ qua thời lượng khi thưởng nhưng vẫn tính thời lượng khi phạt. Pool có thể âm sau khi hoàn tác.
- **Phải tự bịa con số Contribution** cho mọi Task, không có mặc định.
- **Phạt né được bằng 3 cách, trong khi trung thực lại bị phạt:**
  - đổi deadline (hoặc kéo sang "Ngày mai") trong 24h Grace thì deadline cũ không bao giờ bị đánh giá, không cần lý do;
  - Missed Review chọn "Dời deadline" với lý do *không* miễn trừ cũng không bị phạt;
  - xếp phiên làm việc *ít hơn* ước tính thì Task bị coi là "lịch không khả thi" và tự được miễn phạt.
  
  Ngược lại, hủy một Task quá hạn một cách trung thực thì bị phạt ngay.
- **Spendable XP có thể âm** vì phạt không có sàn.
- **Đánh dấu xong vào sáng hôm sau làm gãy Streak**, vì ngày hoàn thành luôn là lúc bấm nút; Freeze bị tiêu cho ngày đó.

## Solution

Một bộ luật ngắn, giải thích được trong vài câu:

- **XP của Task = Kích cỡ (Contribution) × Multiplier.** Thời lượng chỉ dùng cho lịch và thống kê. Mọi Task nhận XP ngay; Pool được tất toán một lần rồi ngừng.
- **Kích cỡ chọn bằng 3 chip** Nhỏ / Vừa / Lớn (10 / 50 / 100), mặc định Vừa; vẫn có ô "Tùy chỉnh".
- **Một luật cho Task quá hạn:** mọi cách đổi deadline của Task đang quá hạn đều phải qua Missed Review có lý do. Dời hay hủy đều "chốt" deadline cũ ngay: lý do miễn trừ thì không phạt, lý do không miễn trừ thì phạt ngay. Hoàn thành trong Grace vẫn không bị phạt. Không còn miễn phạt tự động vì "lịch không khả thi".
- **Spendable XP không bao giờ âm.**
- **"Đã xong hôm qua":** ghi nhận hoàn thành lùi tối đa về hôm qua, Streak tính đúng ngày, Freeze đã tiêu nhầm được hoàn lại.

## User Stories

1. As an Owner, I want a Task's XP to depend only on its size, so that padding the estimate never earns more.
2. As an Owner, I want finishing faster than estimated never to reduce my XP, so that working efficiently is never punished.
3. As an Owner, I want every completed Task to give XP immediately, so that small Tasks feel rewarding too.
4. As an Owner, I want to pick a Task's size with three chips — Nhỏ, Vừa, Lớn — so that I don't have to invent numbers.
5. As an Owner, I want "Vừa" pre-selected on new Tasks, so that I can create a Task with just a title.
6. As an Owner, I want a "Tùy chỉnh" option to type any Contribution, so that unusual Tasks can still be sized precisely.
7. As an Owner, I want the size chips' values to follow my preset settings, so that the existing 10/50/100 convention keeps working.
8. As an Owner, I want the XP preview on the form to show exactly the XP I will get, in one number, so that there is no "0 XP + Pool" confusion.
9. As an Owner, I want the current Pool balance paid out once when the Pool is retired, at the old rate, so that I don't lose accumulated progress.
10. As an Owner, I want a negative Pool balance simply reset to zero without costing me XP, so that the retirement is fair.
11. As an Owner, I want the Pool to disappear from the overview and Rewards pages after the payout, so that there is one less concept to understand.
12. As an Owner, I want all past transactions to stay exactly as they were, so that my history and Level remain trustworthy.
13. As the Japanese learning app, I want my events to turn into Contribution and immediate XP under the same rule as Tasks, so that integration and manual work are treated alike.
14. As an Owner, I want a penalty never to take my Spendable XP below zero, so that I'm never "in debt".
15. As an Owner, I want the activity history to say when a penalty was reduced by that floor and by how much, so that the numbers stay traceable.
16. As an Owner, I want a penalty refund to return exactly what was taken, so that refunds never create XP from nothing.
17. As an Owner, I want to be asked for a reason whenever I move the deadline of a Task that is already overdue — from the edit form, by drag-and-drop or via the API — so that rescheduling and its reason are always recorded together.
18. As an Owner, I want dragging an overdue Task to another day to open the Missed Review dialog with that day pre-filled, so that rescheduling stays one gesture plus one reason.
19. As an Owner, I want rescheduling an overdue Task with an exempt reason to cost nothing, so that legitimate re-planning is free.
20. As an Owner, I want rescheduling an overdue Task with a non-exempt reason to apply the penalty for the old deadline immediately, so that rescheduling and cancelling follow the same rule.
21. As an Owner, I want "Giữ nguyên" in Missed Review to keep waiting until Grace ends, so that I can still finish the Task without a penalty.
22. As an Owner, I want completing an overdue Task within Grace to stay penalty-free, so that finishing late is always better than giving up.
23. As an Owner, I want changing the reason to an exempt one later to refund the penalty, as today, so that I can fix a wrong reason.
24. As an Owner, I want under-scheduled Tasks no longer to be exempt automatically, so that the penalty is predictable.
25. As an Owner, I want the schedule warnings ("thiếu giờ", "quá tải") to keep showing as advice, so that I still get help planning.
26. As an Owner, I want to keep choosing "Lịch quá tải/Assistant đề xuất sai" manually as an exempt reason, so that genuinely bad schedules are still forgiven.
27. As an Owner, I want to mark a Task "Đã xong hôm qua" and pick the time, so that ticking Tasks off the next morning keeps my Streak.
28. As an Owner, I want backdating limited to yesterday and never before the Task was created, so that the feature can't rewrite older history.
29. As an Owner, I want a Streak Freeze that was spent on a day that later becomes active through backdating to be refunded, so that I don't lose a Freeze for nothing.
30. As an Owner, I want a backdated completion before the deadline to count as on time when the penalty has not been evaluated yet, so that the rule matches what happened.
31. As an Owner, I want a penalty that was already applied to stay when I backdate, so that backdating can't be used to undo past penalties.
32. As an Owner, I want the retired XP/Pool settings to stop having any effect and disappear from every screen, while old API clients that still send them keep working, so that the upgrade breaks nothing.
33. As an Owner, I want one activity entry recording the rule change and the Pool payout, so that I can see what happened on upgrade.
34. As an Owner, I want short help text next to the size chips and in Missed Review describing the rules in one or two sentences, so that I understand XP and penalties without reading docs.

## Implementation Decisions

All decisions below are **proposals awaiting Owner confirmation**.

- **D1 — XP formula.** Task XP = round_half_up(Contribution × Multiplier). Estimated and actual duration no longer affect XP; they stay for scheduling and statistics. Penalty amount = ceil(PenaltyPercent × Task XP), before the floor in D4.
- **D2 — Retire small Tasks and the Pool.**
  - Every completion (Task or integration event) issues an immediate Task reward.
  - New completions never write to the Pool.
  - A one-time, idempotent settlement job runs on upgrade. A positive Pool balance P pays round_half_up(P × PoolRewardXP / PoolTarget) as a POOL_REWARD with reason "Tất toán Pool". The Pool is then brought to 0 with a settlement entry (a negative balance is reset at no XP cost). A settings marker prevents it from running again.
  - Undoing or correcting a pre-upgrade small-Task completion still reverses its original Pool entry, as recorded on the completion.
- **D3 — Size chips.** Task create/edit shows chips Nhỏ / Vừa / Lớn mapped to presetMinor / presetMedium / presetMajor (defaults 10 / 50 / 100), default Vừa, plus "Tùy chỉnh" revealing the numeric field. Contribution stays the stored value; there is no new column.
- **D4 — Spendable floor.** The applied penalty = min(computed penalty, max(Spendable, 0)).
  - An applied amount of 0 records the evaluation and an activity entry but creates no XP transaction.
  - The activity entry records computed versus applied amounts.
  - Refunds reverse the applied transaction only.
  - No retroactive change to existing balances.
- **D5 — Reason required to move a missed deadline.** An update that changes the deadline of a Task that is currently Missed is rejected with 422 `REASON_REQUIRED`. The only path is Missed Review (RESCHEDULE). The UI routes every deadline change of an overdue Task (form, drag-and-drop, quick reschedule) to the Missed Review dialog with the new date pre-filled.
- **D6 — RESCHEDULE and CANCEL settle the old deadline immediately.** On RESCHEDULE or CANCEL of a Missed Task, the evaluation for the old deadline is recorded at once: exempt reason → no penalty; non-exempt → penalty now (subject to D4). KEEP leaves evaluation to the Grace job as today. Completing within Grace stays penalty-free. Changing the reason afterwards still refunds or re-applies as today.
- **D7 — Remove the automatic "infeasible schedule" exemption.** The penalty evaluation no longer checks schedule feasibility or auto-assigns the system tag. Feasibility warnings remain informational. The system tag "Lịch quá tải/Assistant đề xuất sai" stays selectable and exempt.
- **D8 — Backdated completion.**
  - The complete request accepts an optional completion time within [start of yesterday in the Owner's timezone, now], and never earlier than the Task's creation. Outside that range → 422.
  - The completion record and Streak use that time. The XP transaction keeps the real creation time.
  - If the completion time is ≤ the deadline and that deadline has not been evaluated yet, the deadline is recorded as met. An already-applied penalty is never reversed by backdating.
  - If a Freeze was consumed for the backdated day, it is deleted and an activity entry records the refund.
  - The UI offers "Đã xong hôm qua" next to the complete action, with a time picker defaulting to the deadline time or 21:00.
- **D9 — Settings and DTO compatibility.**
  - Settings keys for reference duration, min/max factor, small threshold, Pool target and Pool reward are still accepted by the settings API but ignored, and are hidden everywhere in the UI.
  - The expected-XP fields describing small/Pool stay in the Task DTO for compatibility (always false / 0) and are marked deprecated.
- **Unchanged:** Grace (24h), PenaltyPercent (50%), Multiplier (1.0), exempt flags, the Paused-Goal exemption, Milestone and Goal rewards, Level = Lifetime XP / XPPerLevel.
- **Documentation:** the PRD sections and the BDD JSON for F-07, F-08, F-13, F-15 and F-29 are updated to the new rules; this spec is referenced as the source.

## Testing Decisions

- **What makes a good test:** as in Phase 1 — drive through the HTTP API, control time with the fixed clock and the scheduler tick, and assert balances, transactions, evaluations, Streak and activity, never internals.
- **Seam A — server HTTP API** covers D1, D2, D4–D9: XP per completion, settlement idempotency (running the job twice pays once), floor at zero, 422 on a changed missed deadline, immediate penalty on non-exempt reschedule or cancel, KEEP waiting for Grace, no auto-exemption, backdate range, Streak and Freeze refund.
- **Seam B — web component tests** cover D3 and the UI side of D5/D8: chips set Contribution and the preview, drag of an overdue Task opens Missed Review with the date filled, and the "Đã xong hôm qua" control.
- **Existing BDD scenarios to rewrite or retire:** F-07 (formula examples), F-08 (Pool, replaced by settlement scenarios), F-15 "Dời deadline" (now penalised for a non-exempt reason), F-29 (auto-exemption removed), F-13 (backdate and Freeze refund added). Each retired scenario is replaced, not just deleted, so the BDD report keeps covering the behaviour.
- **Prior art:** F-07/F-08 XP tests, F-15 penalty tests with clock and tick, F-29 penalty-fairness tests, F-13 Streak tests, web task-form test for the XP preview.

## Out of Scope

- An on-time XP bonus; a non-linear Level curve.
- Automatically changing reward-shop prices or Multiplier (the Owner decides; see Further Notes).
- Recurring Tasks and habits (Phase 3).
- Retroactive recalculation of past XP, penalties or the current Spendable balance.
- Removing the Pool ledger table or the POOL_REWARD transaction type (kept for history).

## Further Notes

- **XP income changes.** Long Tasks currently earn up to 2× Contribution (for example, Contribution 100 with a 120-minute estimate gives 200 XP). Under D1 they earn 100. Tasks estimated at 30 minutes or less currently earn 0.5× (and 30–60 minutes earn between 0.5× and 1×); under D1 they earn 1×. Small Tasks move from 1.2 XP per point (via Pool) to 1.0, but immediately.
  - The Owner's reward shop is priced at 200 / 800 / 3,000 / 6,000 XP. Decide before release whether to keep it, raise Multiplier (e.g. 1.5), or re-price items.
- Penalty stays ON at 50% as the Owner wants. With D6, the re-planning workflow from the handoff (RESCHEDULE with the exempt tag "Lịch quá tải/Assistant đề xuất sai") stays free.
- D5 and D6 make the old "free reschedule within Grace" impossible on purpose; this is the main behaviour change the Owner will notice.
