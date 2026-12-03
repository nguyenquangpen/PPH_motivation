# 04: Chống tạo trùng cho mọi API tạo mới

**What to build:** Mọi endpoint tạo (Task, phiên làm việc, Goal, Milestone, danh mục, vật phẩm, lý do, app tích hợp, quy tắc) tôn trọng Idempotency-Key; chạy lại kế hoạch tuần không sinh trùng Task/phiên/Event Google. Nguồn: Phase 1.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Cùng key + cùng request → trả về đối tượng gốc, không tạo mới
- [x] Cùng key nhưng khác method/route/body → 422 `IDEMPOTENCY_KEY_REUSED`
- [x] Tạo API key tích hợp không lưu response (chứa key dạng rõ)
- [x] Job xóa bản ghi idempotency cũ hơn 30 ngày
- [x] Tài liệu handoff/setup cập nhật hành vi mới
