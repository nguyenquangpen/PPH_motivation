# 32: Form Task và khung chi tiết gọn

**What to build:** Form tạo/sửa Task chỉ còn những trường cần thiết, phần còn lại trong "More options"; khung chi tiết và trang chi tiết bỏ Contribution và lịch sử. Chữ tiếng Anh. Nguồn: Phase 7 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-7-ui-redesign.md`), bản mẫu `phase-7-prototype/`.

**Blocked by:** 27 — Nền tảng giao diện mới

**Status:** done

- [x] Form: Title, Priority, Deadline, Goal; "More options" chứa Estimate, Description, Milestones
- [x] Chip "XP: 10" thay cho dòng công thức; nhắc luật High ngắn gọn (cần deadline, tối đa 3/ngày)
- [x] Drawer: Deadline, Goal, Priority, XP; Sessions vẫn có; bỏ Contribution
- [x] Trang chi tiết Task bỏ phần lịch sử hoạt động
- [x] Mã lỗi server (REASON_REQUIRED, HIGH_NEEDS_DEADLINE, …) hiện câu tiếng Anh; mã lạ hiện câu chung + mã
- [x] Seam B: task-form, undo-confirm, backdate-complete, anti-inflation cập nhật
