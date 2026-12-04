# 29: Dashboard mới (trừ biểu đồ XP)

**What to build:** Trang chủ thành Dashboard theo bố cục Finley: lời chào theo giờ, 4 thẻ số liệu, thẻ Goals, hàng dưới Today's tasks · Up next · Recent XP. Chừa chỗ cho biểu đồ XP (ticket 30). Toàn bộ chữ tiếng Anh. Nguồn: Phase 7 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-7-ui-redesign.md`), bản mẫu `phase-7-prototype/`.

**Blocked by:** 27 — Nền tảng giao diện mới

**Status:** ready-for-agent

- [ ] "Good morning/afternoon/evening 👋" theo giờ máy, không có tên
- [ ] Thẻ Today (done/total + thanh), XP balance (+ XP earned today), Level (% tới cấp sau + thanh), Streak (hiện tại, dài nhất, rest days còn lại)
- [ ] Server: DTO dashboard có today.total và upNext (5 phiên sắp tới, thiếu thì bù bằng hạn sắp tới; bỏ Task xong/hủy); recent XP có tên nguồn
- [ ] Hàm dựng câu XP dùng chung ("Done: X +15", "Missed: X −10", "Undo: X", "Redeemed: X") có test
- [ ] Today's tasks: quá hạn trước, rồi việc hôm nay, rồi việc xong hôm nay kèm XP; tick được để hoàn thành
- [ ] Bỏ khối "Quá hạn cần xử lý", khối Cảnh báo lịch và lưới Goal cũ khỏi Dashboard
- [ ] Seam A: today.total, upNext. Seam B: dashboard test cập nhật
