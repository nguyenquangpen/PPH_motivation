# 30: Biểu đồ "XP this week"

**What to build:** Thẻ biểu đồ cột XP kiếm được và bị trừ theo ngày, tổng Earned / Lost / Net, đổi Week/Month. Nguồn: Phase 7 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-7-ui-redesign.md`), bản mẫu `phase-7-prototype/`.

**Blocked by:** 29 — Dashboard mới

**Status:** ready-for-agent

- [ ] Endpoint đọc XP theo ngày giữa 2 ngày địa phương: earned (cùng luật "XP earned today"), lost (tổng phạt), ngày trống = 0, theo múi giờ Owner
- [ ] Week = thứ Hai–Chủ nhật tuần này; Month = các ngày của tháng này
- [ ] Cột lost đủ tương phản để nhìn rõ (không dùng màu quá nhạt)
- [ ] Không thêm thư viện chart nếu vẽ được bằng HTML/SVG đơn giản
- [ ] Seam A: ranh giới ngày theo múi giờ, hoàn tác, phạt. Seam B: đổi Week/Month
