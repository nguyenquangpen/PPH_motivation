# 31: Board và List theo Outcrowd

**What to build:** Trang Tasks mặc định là Board 4 cột với thẻ kiểu Outcrowd; Task High là thẻ tối có 🔥; nút chuyển Board/List góc phải; List cũng đổi style. Chữ tiếng Anh. Nguồn: Phase 7 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-7-ui-redesign.md`), bản mẫu `phase-7-prototype/`.

**Blocked by:** 27 — Nền tảng giao diện mới

**Status:** ready-for-agent

- [ ] 4 cột To Do · In Progress · Done · Cancelled, mỗi cột có ⊕ mở form tạo Task với trạng thái tương ứng
- [ ] Thẻ: chấm màu Goal, tiêu đề đậm, nút ⋯ (Edit / Done yesterday khi được phép / Cancel), pill Goal + ưu tiên, mô tả ≤ 2 dòng, 🕐 giờ phiên, 📅 hạn (đỏ khi quá hạn)
- [ ] HIGH → thẻ tối có 🔥
- [ ] To Do: việc hôm nay, quá hạn, không hạn + link tới việc sau; Done/Cancelled: chỉ hôm nay + "View all"
- [ ] Bỏ ô chọn ngày và nút Làm mới; giữ ô tìm và lọc Goal; kéo thả giữa cột giữ luật hiện tại
- [ ] List view cùng style; Board là mặc định
- [ ] Seam B: test tasks-list/board cập nhật + test biến thể thẻ
