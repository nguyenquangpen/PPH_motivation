# 36: Dọn chữ tiếng Việt còn sót + ảnh chụp kiểm tra

**What to build:** Quét toàn bộ web app: không còn chữ tiếng Việt ngoài câu nói của Sócc; định dạng ngày tiếng Anh; chụp màn hình các trang chính để so với bản mẫu; ghi chú Phase 3 cần sửa theo Phase 7. Nguồn: Phase 7 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-7-ui-redesign.md`), bản mẫu `phase-7-prototype/`.

**Blocked by:** 28, 29, 30, 31, 32, 33, 34, 35

**Status:** ready-for-agent

- [ ] Test chặn: không có chuỗi có dấu tiếng Việt trong apps/web/src ngoài mascot/lines và bộ nạp câu
- [ ] Ngày "17 Aug 2026", giờ 24h ở mọi nơi
- [ ] E2E chụp 1366×768: Dashboard, Board, Goals, Rewards, Settings; không lỗi JS
- [ ] Toàn bộ test (server, web, BDD) xanh; typecheck sạch
- [ ] Phase 3 spec thêm ghi chú: trang "Hôm nay" → Dashboard Today's tasks; bảng thuật ngữ → nhãn tiếng Anh
