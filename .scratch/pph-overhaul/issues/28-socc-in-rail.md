# 28: Sócc đứng ở chân thanh biểu tượng

**What to build:** Mặc định Sócc đứng ở cuối thanh trái, không che thẻ; vẫn kéo thả được và nhớ vị trí; bong bóng mở về phía trống và tự ẩn sau vài giây. Nguồn: Phase 7 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-7-ui-redesign.md`), bản mẫu `phase-7-prototype/`.

**Blocked by:** 27 — Nền tảng giao diện mới

**Status:** ready-for-agent

- [ ] Vị trí lưu dạng left/bottom với key mới; vị trí cũ (right/bottom) bị bỏ qua một lần
- [ ] Mặc định nằm gọn trong chân thanh biểu tượng
- [ ] Bong bóng mở về phía giữa màn hình; tự ẩn sau ~6 giây, rê chuột vào thì giữ
- [ ] Bong bóng và Sócc theo style mới (thẻ trắng bo tròn, bóng mờ)
- [ ] Test: vị trí mặc định, kéo + nhớ vị trí, tự ẩn bằng fake timers
