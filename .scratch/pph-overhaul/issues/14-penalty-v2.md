# 14: Phạt mới: 100%, trừ cả Cấp, dừng ở 0, Grace 12h

**What to build:** Bỏ lỡ Task bị trừ 100% XP danh nghĩa vào cả XP khả dụng lẫn tích lũy; dừng khi XP khả dụng về 0; Grace 12 giờ. Nguồn: Phase 2 v0.2.

**Blocked by:** 12 — Công thức XP mới: ưu tiên × mức Goal

**Status:** ready-for-agent

- [ ] Số bị trừ = min(XP danh nghĩa, XP khả dụng); trừ bằng nhau vào cả hai số dư
- [ ] Trừ 0 → vẫn ghi đánh giá + activity, không tạo giao dịch
- [ ] Activity ghi số danh nghĩa và số thực trừ
- [ ] Phát sự kiện `xp.penalized` (tên Task, số XP) và `level.down` khi tụt Cấp
- [ ] Hoàn phạt đảo đúng giao dịch đã trừ
- [ ] Migration đặt Grace = 12h
- [ ] BDD F-15 viết lại
