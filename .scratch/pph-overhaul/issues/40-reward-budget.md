# 40: Ngân sách thưởng tiền thật

**What to build:** App giữ một ngân sách thưởng hằng tháng (mặc định 300k ₫, sửa trong Settings), tiền dư cộng dồn sang tháng sau. Mỗi món thưởng có giá tiền ₫; form gợi ý giá XP từ giá tiền (20 XP / 1.000 ₫). Đổi món trừ cả XP và ngân sách, đảo lần đổi thì hoàn cả hai. Món đắt hơn ngân sách còn lại bị khóa "Out of budget this month". Đầu trang Rewards hiện ngân sách còn lại và phần cộng dồn. Món hiện có được điền giá tiền một lần theo bảng đã chốt. Nguồn: Phase 8 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-8-rewards-penalty-mascot.md`).

**Blocked by:** None (can start immediately) — chạm trang Rewards cùng 39, nên merge sau 39 để tránh xung đột

**Status:** ready-for-agent

- [ ] Sổ ngân sách dạng bút toán; số dư = tổng; không bao giờ âm
- [ ] Allowance mỗi tháng địa phương, chống trùng, bù khi khởi động; tháng đầu = tháng cài; đổi số tiền chỉ áp dụng từ tháng sau
- [ ] Settings có đúng một ô "Monthly reward budget (₫)"
- [ ] Món có "Cost (₫)", gợi ý "Price (XP)"; migration: giá XP ≥ 800 → ×50 ₫, còn lại 0 ₫
- [ ] Đổi thưởng ghi REDEEM ngân sách cùng transaction với XP; đảo đổi thưởng hoàn ngân sách; món 0 ₫ không chạm ngân sách
- [ ] Trạng thái `OUT_OF_BUDGET` (thứ tự: LOCKED → OUT_OF_BUDGET → INSUFFICIENT_XP → AVAILABLE)
- [ ] Thẻ "Budget: X left of Y (+Z rolled over)" đầu trang Rewards
- [ ] Test server: allowance/rollover, redeem/reverse, out of budget, migration
