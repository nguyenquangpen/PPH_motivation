# 34: Rewards dễ hiểu

**What to build:** Trang Rewards chỉ nói Level và XP balance, cửa hàng dạng thẻ, lịch sử đổi quà, lịch sử XP dạng câu với một bộ lọc loại. Không còn chữ Lifetime/Spendable. Nguồn: Phase 7 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-7-ui-redesign.md`), bản mẫu `phase-7-prototype/`.

**Blocked by:** 29 — Dashboard mới (dùng chung hàm dựng câu XP)

**Status:** ready-for-agent

- [ ] Thẻ Level (thanh tới cấp sau) và XP balance
- [ ] Shop dạng thẻ: tên, giá, nút Redeem (vô hiệu khi không đủ XP); thêm/sửa vật phẩm vẫn làm được
- [ ] Lịch sử XP: câu dễ hiểu + số ±, lọc theo loại (All / Earned / Lost / Redeemed); bỏ bảng 6 cột và lọc ngày
- [ ] Seam B: activity-rewards test cập nhật (phần rewards)
