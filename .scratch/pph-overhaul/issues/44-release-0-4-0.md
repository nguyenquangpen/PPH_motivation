# 44: Phát hành 0.4.0

**What to build:** Gộp 39–43 vào nhánh tích hợp, kiểm tra trên bản sao dữ liệu thật, nâng phiên bản desktop lên 0.4.0 và đóng gói bản cài. Hỏi Owner trước khi merge vào main và trước khi cài lên máy; sao lưu `hub.db` trước khi cài. Nguồn: Phase 8 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-8-rewards-penalty-mascot.md`).

**Blocked by:** 39, 40, 41, 42, 43

**Status:** ready-for-agent

- [ ] Typecheck + toàn bộ test xanh trên nhánh tích hợp
- [ ] Chạy trên bản sao `hub.db`: ngân sách 300k, giá tiền các món đúng bảng Q41, không phạt bù
- [ ] Kịch bản tay: bỏ lỡ Task → trừ ₫, Task chuộc lỗi xuất hiện, cửa hàng khóa, Sócc gục rồi đau; xong Task chuộc lỗi → mở khóa
- [ ] Version 0.4.0, bản cài build được
- [ ] Owner duyệt merge; Owner duyệt cài; đã sao lưu `hub.db`
