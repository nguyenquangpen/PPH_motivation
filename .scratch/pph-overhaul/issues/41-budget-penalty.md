# 41: Phạt trừ ngân sách

**What to build:** Mỗi lần Task bị phạt, ngoài XP, app trừ ngân sách theo ưu tiên (Low 2k · Medium 5k · High 10k), kể cả khi XP đã về 0, sàn 0. Lý do miễn trừ thì không trừ; đổi sang lý do miễn (kể cả qua hủy Task) thì hoàn cả ngân sách lẫn XP. Owner nhận một thông báo nêu số ₫ bị trừ (gộp với thông báo phạt XP cũ). Phát event `penalty.applied` cho mọi lần phạt. Nguồn: Phase 8 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-8-rewards-penalty-mascot.md`).

**Blocked by:** 40 — Ngân sách thưởng tiền thật

**Status:** ready-for-agent

- [ ] Trừ ngân sách tại cùng điểm đánh giá phạt (job sau grace, hủy Task bị bỏ lỡ, dời deadline với lý do không miễn)
- [ ] Mỗi (task, deadline) tối đa một khoản trừ ngân sách đang hiệu lực; không trùng khi catch-up
- [ ] Phạt áp dụng cả khi XP thực trừ = 0; số thực trừ = min(mức, số dư)
- [ ] Đổi lý do sang miễn → REVERSAL ngân sách (và XP nếu có); đường cancel cũng hoàn
- [ ] Event `penalty.applied` {taskId, title, xpApplied, budgetApplied}; một thông báo duy nhất thay cho XP_PENALIZED
- [ ] Test server: mỗi mức ưu tiên, XP = 0, sàn 0, hoàn qua đổi lý do và qua cancel, không trùng
