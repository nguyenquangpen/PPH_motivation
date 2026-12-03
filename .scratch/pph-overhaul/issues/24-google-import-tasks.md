# 24: Event trong lịch "PPH" tự thành Task

**What to build:** Event Owner tạo trong lịch PPH (không cả ngày) tự thành Task: tiêu đề, phiên = giờ Event, hạn = giờ kết thúc, ưu tiên Trung bình, Goal theo màu. Nguồn: Phase 5.

**Blocked by:** 09 — Ưu tiên 3 mức và Contribution tự tính; 10 — Goal hệ thống "Việc chung"; 23 — Lịch "PPH" trên Google

**Status:** ready-for-agent

- [ ] Tạo Task + phiên liên kết trong một giao dịch, idempotent theo (lịch, event)
- [ ] Màu khớp đúng một Goal → Goal đó; không màu/trùng/không khớp → "Việc chung"
- [ ] Event cả ngày bị bỏ qua
- [ ] Trang Goal hiện màu Google tương ứng và cảnh báo khi hai Goal trùng màu
- [ ] Activity "Tạo Task từ Google Calendar"
