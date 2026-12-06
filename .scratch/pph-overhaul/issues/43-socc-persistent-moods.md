# 43: Sócc nhiều trạng thái

**What to build:** Sócc có tâm trạng nền kéo dài theo tình hình thật: đau (Hurt) khi có Task quá hạn, chạy vui (Run) khi xong hết Task hôm nay, còn lại đứng nhún (Idle) và cứ 2–5 phút đi dạo (Walk) vài giây. Khi vừa bị phạt, Sócc gục (Death) một lần rồi về tâm trạng nền. Ưu tiên Death > Hurt > Run > Idle/Walk; bong bóng nói và nhún theo sự kiện vẫn chạy đè lên. Nguồn: Phase 8 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-8-rewards-penalty-mascot.md`).

**Blocked by:** 41 — Phạt trừ ngân sách (Death lấy từ thông báo phạt mới); Hurt/Run/Walk làm được ngay

**Status:** ready-for-agent

- [ ] Hàm thuần chọn tâm trạng nền từ (số quá hạn, xong/tổng hôm nay); test đủ các nhánh, gồm ngày không có Task → Idle
- [ ] Tâm trạng nền cập nhật sau mỗi lần poll; tâm trạng sự kiện 4,5 s vẫn đè lên
- [ ] Walk ngẫu nhiên 2–5 phút khi nền là Idle, dừng khi nền đổi
- [ ] Death chơi một lần (không lặp), giữ khung cuối ~1,5 s khi có thông báo phạt mới
- [ ] Đúng cho cả 5 con thú; reduced motion → chỉ khung tĩnh
