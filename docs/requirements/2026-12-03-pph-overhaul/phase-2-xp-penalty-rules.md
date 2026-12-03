# Phase 2 — Luật XP và phạt có thử thách (Challenging XP & penalty rules) — Spec

| Field | Value |
|---|---|
| Version | v0.2 |
| Created | 2026-12-03 (v0.1) · cập nhật 2026-12-03 (v0.2, sau buổi grilling với Owner) |
| Status | **Đã chốt với Owner** — trừ các mục ghi "Chưa chốt" ở Further Notes |
| Nguồn | Review repo; số liệu thật của Owner 26/11–03/12; buổi grilling 2026-12-03 |
| Phụ thuộc | Phase 1 (điều chỉnh Task đã hoàn thành, luật deadline mới) |

## Thay đổi so với v0.1

v0.1 hướng tới "luật công bằng, dễ hiểu". Owner phản hồi: **XP quá dễ kiếm, bỏ việc cũng gần như không mất gì**. v0.2 giữ phần bịt kẽ hở của v0.1 nhưng đổi hẳn cách tính XP sang **ưu tiên của Task × mức của Goal**, thêm luật chống lạm phát, và làm phạt nặng hơn, lộ rõ hơn.

| v0.1 | v0.2 |
|---|---|
| XP = Contribution (kích cỡ) × Multiplier | XP = XP gốc theo **ưu tiên Task** × **mức của Goal** |
| Chip kích cỡ Nhỏ/Vừa/Lớn | Bỏ — Contribution tự gán theo ưu tiên, ẩn khỏi form |
| Có thể tăng Multiplier 1.5 để bù | Không — giữ giá shop, XP cố ý khó hơn |
| Phạt 50%, chỉ trừ XP khả dụng | Phạt 100%, trừ cả XP tích lũy (Cấp có thể tụt) |
| Grace 24h | Grace 12h |
| — | Giới hạn: 3 Task Cao/ngày; 3 Task có XP mỗi Goal mỗi ngày |
| — | Goal chung "Việc chung" cho Task không chọn Goal |

## Problem Statement

Số liệu thật (26/11–03/12): 7 lần hoàn thành Task cho **+522 XP**; 10 lần bỏ lỡ chỉ trừ **−189 XP khả dụng** và **0 XP tích lũy**.

- **XP quá dễ kiếm.** Một buổi cầu lông 120 phút (Contribution 100) cho 200 XP = đúng giá món thưởng rẻ nhất. Hệ số thời lượng nhân tới ×2 cho Task dài.
- **XP không phản ánh điều quan trọng.** Owner đang gấp rút tiếng Nhật, nhưng một Task thể thao dài được nhiều XP hơn một Task tiếng Nhật ngắn.
- **Phạt không cảm nhận được.**
  - Phạt chỉ trừ XP khả dụng; Cấp và XP tích lũy không bao giờ giảm.
  - Phạt chạy âm thầm 24h sau deadline, không có thông báo số XP bị trừ.
  - Phạt = 50% XP của Task; Task nhỏ chỉ bị trừ 3–4 XP.
- **Né phạt được** (giữ từ v0.1): đổi deadline trong Grace không cần lý do; "Dời deadline" với lý do không miễn trừ vẫn không phạt; lịch "không khả thi" tự được miễn phạt.
- **Phải tự bịa Contribution** cho mỗi Task.
- **Đánh dấu xong vào sáng hôm sau làm gãy Streak.**

## Solution

- **XP của Task = XP gốc theo ưu tiên × mức của Goal.**
  - Ưu tiên Task: **Thấp 5 · Trung bình 10 · Cao 20** (gộp "Khẩn cấp" vào "Cao").
  - Mức của Goal: **Cao ×1.5 · Bình thường ×1 · Thấp ×0.5**. Ví dụ Tiếng Nhật = Cao → Task Cao tiếng Nhật = 30 XP.
  - Thời lượng chỉ dùng cho lịch. Không còn Pool.
- **Tiến độ Goal** vẫn dùng Contribution, nhưng app tự gán theo ưu tiên: **Thấp 20 · Trung bình 50 · Cao 100**. Mức của Goal không ảnh hưởng tiến độ. Ô Contribution biến khỏi form.
- **Goal chung "Việc chung"** (mức Thấp): Task không chọn Goal tự vào đây. Mọi Task đều có Goal.
- **Chống lạm phát:**
  - Cả ngày tối đa **3 Task Cao**.
  - Mỗi Goal mỗi ngày chỉ **3 Task hoàn thành đầu tiên** được tính XP; các Task sau vẫn cộng tiến độ Goal nhưng 0 XP.
- **Phạt khi bỏ lỡ = 100% XP danh nghĩa của Task**, trừ vào **cả XP khả dụng lẫn XP tích lũy** (Cấp có thể tụt), dừng khi XP khả dụng về 0. Có thông báo rõ số XP bị trừ (Phase 6).
- **Grace 12 giờ** + nút **"Đã xong hôm qua"**.
- **Một luật cho Task quá hạn** (giữ từ v0.1): đổi deadline Task quá hạn phải qua Missed Review có lý do; dời/hủy chốt phạt ngay; bỏ miễn phạt tự động "lịch không khả thi".
- Giữ nguyên: giá shop, Cấp tuyến tính. Không phạt riêng "ngày không làm gì", không thưởng XP cho Streak.

## User Stories

**XP formula**
1. As an Owner, I want a Task's XP to depend on its priority and on how important its Goal is right now, so that the work I care most about earns the most.
2. As an Owner, I want Task priority to have three levels — Thấp, Trung bình, Cao — so that choosing is quick.
3. As an Owner, I want each Goal to have an XP level — Cao, Bình thường, Thấp — so that I can boost the Goal I'm rushing (e.g. Japanese) and dampen the rest.
4. As an Owner, I want changing a Goal's XP level to affect only future completions, so that my history stays as it was.
5. As an Owner, I want duration to have no effect on XP, so that padding estimates or long-but-easy sessions don't inflate XP.
6. As an Owner, I want every completion to give its XP immediately (no Pool), so that the rule is one sentence.
7. As an Owner, I want the Task form to show the exact XP I will get (priority × Goal level), so that I know what's at stake.
8. As an Owner, I want Goal progress to keep counting real work (Contribution derived from priority: 20/50/100), unaffected by the Goal's XP level, so that progress % stays honest.
9. As an Owner, I want the Contribution field gone from the Task form, so that I never invent numbers.
10. As an Owner, I want Tasks without a chosen Goal to land in a built-in "Việc chung" Goal with XP level Thấp, so that every Task has a Goal and chores don't inflate XP.
11. As an Owner, I want "Việc chung" to have no target or progress bar and to be impossible to delete or archive, so that it is always there.

**Anti-inflation**
12. As an Owner, I want at most 3 Tasks with priority Cao per day, so that "Cao" really means the main work of the day.
13. As an Owner, when I try to make a 4th Cao Task for a day, I want a clear message suggesting Trung bình, so that I can fix it in one click.
14. As an Owner, I want only the first 3 Tasks completed per Goal per day to earn XP, so that splitting one job into many Tasks doesn't multiply XP.
15. As an Owner, I want a capped completion to still count towards Goal progress and to say "0 XP — đã đủ 3 việc có XP cho Goal này hôm nay", so that I understand why.
16. As an Owner, I want the penalty for a missed Task to use the Task's full nominal XP even if the daily cap would have given it 0, so that creating many Tasks and skipping them is costly.

**Penalty**
17. As an Owner, I want missing a Task to cost 100% of the XP it would have earned, so that skipping is never cheap.
18. As an Owner, I want a penalty to reduce both XP khả dụng and XP tích lũy by the same amount, so that my Level can go down when I slack.
19. As an Owner, I want penalties to stop once XP khả dụng reaches 0, so that I never go into debt.
20. As an Owner, I want to be told immediately how much XP I lost and for which Task, so that the penalty is felt (delivery: Phase 6).
21. As an Owner, I want the Grace period to be 12 hours, so that a Task due tonight is penalised by noon tomorrow.
22. As an Owner, I want to mark a Task "Đã xong hôm qua" and pick the time, so that ticking it off the next morning keeps my Streak and avoids an unfair penalty.
23. As an Owner, I want backdating limited to yesterday and never before the Task was created, so that it can't rewrite older history.
24. As an Owner, I want a Streak Freeze spent on a day that becomes active through backdating to be refunded.
25. As an Owner, I want every deadline change of an overdue Task (form, drag-and-drop, API, Google Calendar) to require a reason through Missed Review.
26. As an Owner, I want rescheduling or cancelling an overdue Task with a non-exempt reason to apply the penalty immediately, and with an exempt reason to cost nothing.
27. As an Owner, I want under-scheduled Tasks no longer to be exempt automatically, while "Lịch quá tải/Assistant đề xuất sai" stays a manual exempt reason.
28. As an Owner, I want completing an overdue Task within Grace to stay penalty-free, so that finishing late beats giving up.
29. As an Owner, I want changing a reason to an exempt one to refund exactly what was taken.

**Migration**
30. As an Owner, I want the current Pool balance paid out once at the old rate (negative balance reset to zero for free), then the Pool removed from every screen.
31. As an Owner, I want existing "Khẩn cấp" Tasks to become "Cao", existing Tasks without a Goal to move into "Việc chung", and all my Goals to start at XP level Bình thường until I set them, so that the upgrade is predictable.
32. As an Owner, I want past transactions, past penalties and current balances left untouched by the upgrade.
33. As an Owner, I want one activity entry recording the rule change and the Pool payout.
34. As an Owner, I want short help text next to the priority picker and in Missed Review explaining XP and penalties in one or two sentences.

## Implementation Decisions

**XP formula**
- Task priority enum becomes LOW / MEDIUM / HIGH. A migration rewrites CRITICAL → HIGH. The API rejects CRITICAL with 422 after the upgrade.
- Base XP by priority: LOW 5, MEDIUM 10, HIGH 20 (hard-coded constants, not settings — Owner tunes later by release).
- Goal gets a new column `xp_level` (HIGH / NORMAL / LOW), default NORMAL. Weight: HIGH 1.5, NORMAL 1.0, LOW 0.5.
- Nominal Task XP = round_half_up(base(priority) × weight(goal.xp_level)) using the Goal's level **at completion time**.
- Contribution on create/update is derived from priority: LOW 20, MEDIUM 50, HIGH 100, and recomputed when priority changes on an open Task. A client-sent contribution is ignored for Tasks (accepted for backward compatibility). Past Tasks keep their stored Contribution.
- Estimated/actual duration no longer affect XP.
- Every completion issues an immediate TASK_REWARD; nothing is written to the Pool.
- Undo/correction reverses exactly the transactions of the completion being reversed (old-rule completions included).

**"Việc chung" Goal**
- A system Goal flagged `is_system = 1`, title "Việc chung", xp_level LOW, no target date, no target Contribution, status ACTIVE.
- It can't be deleted, archived, completed, or have Milestones; its card shows no progress bar and sorts last.
- Task create/update with no Goal assigns it. The migration moves existing Goal-less Tasks into it.

**Anti-inflation**
- **HIGH cap:** at most 3 non-deleted, non-cancelled HIGH Tasks whose deadline falls on the same Owner-local date. Creating/updating a 4th → 422 `HIGH_PRIORITY_LIMIT` with the date and the 3 existing Tasks. A HIGH Task must have a deadline (422 `HIGH_NEEDS_DEADLINE` otherwise); the UI disables "Cao" when no date is set.
- **Per-Goal daily XP cap:** when a Task is completed, count the completions already holding a non-zero TASK_REWARD for the same Goal on the same Owner-local completion date (backdated time counts). If ≥ 3 → the completion is recorded with XP 0 (no transaction) and an activity note; Contribution and Streak still apply. Undoing a rewarded completion does not promote a later capped one.
- **Penalty base** is always the nominal XP (uncapped).

**Penalty**
- Applied amount = min(nominal XP, current XP khả dụng). Both lifetime_delta and spendable_delta = −applied. Applied 0 → evaluation + activity entry, no transaction.
- The activity entry records nominal vs applied amounts.
- Level is recomputed from Lifetime XP; a drop emits `level.down` (consumed by Phase 6).
- Every applied penalty emits `xp.penalized` with Task title and amount (Phase 6 notification).
- Refund = exact reversal of the applied transaction.
- Grace default becomes 12h; the migration sets the stored Grace to 12 for existing Owners.

**Overdue rules (kept from v0.1)**
- D5: changing the deadline of a currently Missed Task outside Missed Review → 422 `REASON_REQUIRED`. UI routes form/drag/Google moves to Missed Review.
- D6: RESCHEDULE or CANCEL of a Missed Task settles the old deadline at once (exempt → no penalty; non-exempt → penalty now). KEEP waits for Grace. Completing within Grace stays penalty-free.
- D7: remove the automatic SCHEDULE_INFEASIBLE exemption; feasibility warnings stay informational; the tag stays selectable and exempt.
- D8: backdated completion — optional completion time in [start of yesterday (Owner tz), now], not before creation; completion record and Streak use it; if ≤ deadline and the deadline is not yet evaluated, it counts as on time; applied penalties are never reversed by backdating; a Freeze consumed for that day is refunded with an activity entry.

**Pool retirement and compatibility**
- One-time idempotent settlement: positive Pool P → POOL_REWARD round_half_up(P × PoolRewardXP / PoolTarget), reason "Tất toán Pool"; then zero the Pool; negative balance reset at no cost; a settings marker prevents re-runs.
- Retired settings (reference duration, min/max factor, small threshold, Pool target/reward, Multiplier, PenaltyPercent) are accepted by the settings API but ignored and hidden in the UI.
- Deprecated DTO fields (small/Pool expectations) stay with constant values.

**Unchanged:** exempt flags, Paused-Goal exemption, Milestone and Goal rewards, shop prices (200 / 800 / 1,500 / 3,000 / 6,000), Level = floor(Lifetime XP / XPPerLevel).

## Testing Decisions

- External behaviour through the HTTP API with the fixed clock and scheduler tick; assert balances, transactions, Level, Streak and activity — never internals.
- **Seam A:** XP = base × weight per priority/level; Goal-level change affects only later completions; CRITICAL migration; Contribution derivation; "Việc chung" assignment and protections; HIGH cap (3 ok, 4th 422) and HIGH-needs-deadline; per-Goal cap (4th completion 0 XP, progress still counts, backdated date used); penalty 100% of nominal, both balances, stop at 0 Spendable, Level drop event; Grace 12h; D5–D8; Pool settlement runs once.
- **Seam B:** priority picker shows exact XP; "Cao" disabled without a date and after the limit message; capped-completion message; "Đã xong hôm qua".
- **BDD to rewrite, not delete:** F-07 (formula), F-08 (Pool → settlement), F-13 (backdate, Freeze refund), F-15 (100% penalty, both balances, floor, 12h Grace, reschedule), F-29 (auto-exemption removed).

## Out of Scope

- Non-linear Level curve; Streak XP bonus; daily "do nothing" penalty; on-time bonus (all decided against for now — revisit after 1 month of use).
- Re-pricing the shop (keep prices; tune base XP after 2 weeks instead).
- Retroactive recalculation of past XP or penalties.
- Removing the Pool table or POOL_REWARD type (kept for history).

## Further Notes

- Expected income: a full day of 3 Cao tiếng Nhật (Goal Cao) + 2 Trung bình (Goal Bình thường) + 1 Thấp (Goal Thấp) ≈ 90 + 20 + 3 ≈ **110 XP/ngày, ~750 XP/tuần** — cheapest reward ≈ 2 good days, 3,000 XP ≈ 1 month.
- Base XP 5/10/20 is provisional ("tạm thế"); review after 2 weeks of real use.
- **Chưa chốt:** XP for integration events (Japanese app). Proposal: each processed event counts as a MEDIUM completion of its mapped Goal (10 × weight) and is subject to the per-Goal daily cap. Confirm before implementing the integration part.
- Owner has not separately re-confirmed D6/D7 in the 2026-12-03 grilling; they are kept because they serve the "challenge" goal. Flag if they feel too harsh in use.
