# 15: Luật Task quá hạn: dời phải có lý do, phạt ngay, bỏ tự miễn phạt

**What to build:** Mọi cách đổi deadline Task quá hạn phải qua Missed Review có lý do; dời/hủy với lý do không miễn thì phạt ngay; không còn tự miễn phạt "lịch không khả thi". Nguồn: Phase 2 (D5–D7).

**Blocked by:** 14 — Phạt mới: 100%, trừ cả Cấp, dừng ở 0, Grace 12h

**Status:** done

- [x] Đổi deadline Task Missed ngoài Missed Review → 422 `REASON_REQUIRED`
- [x] Kéo thả/đổi ngày Task quá hạn mở Missed Review với ngày mới điền sẵn
- [x] RESCHEDULE/CANCEL: lý do miễn → không phạt; không miễn → phạt ngay; KEEP chờ hết Grace
- [x] Hoàn thành trong Grace không bị phạt
- [x] Bỏ tự gán SCHEDULE_INFEASIBLE; tag vẫn chọn tay được và được miễn
- [x] BDD F-29 viết lại
