# 08: API local chỉ nhận host loopback và header X-PPH-Client

**What to build:** Trang web lạ không đọc/ghi được dữ liệu Hub qua DNS rebinding hay CSRF; web, desktop, app tiếng Nhật và script lập kế hoạch vẫn chạy. Nguồn: Phase 1.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Host header khác 127.0.0.1/localhost/::1 → 403 (bỏ qua port)
- [ ] POST/PUT/PATCH/DELETE dưới prefix API thiếu `X-PPH-Client` → 403; endpoint ingest tích hợp được miễn (dùng API key)
- [ ] Web client luôn gửi header; không có CORS header thoải mái
- [ ] Tài liệu setup + handoff (script lập kế hoạch tuần) cập nhật header mới
