# 15: Luật Task quá hạn: dời phải có lý do, phạt ngay, bỏ tự miễn phạt

**What to build:** Mọi cách đổi deadline Task quá hạn phải qua Missed Review có lý do; dời/hủy với lý do không miễn thì phạt ngay; không còn tự miễn phạt "lịch không khả thi". Nguồn: Phase 2 (D5–D7).

**Blocked by:** 14 — Phạt mới: 100%, trừ cả Cấp, dừng ở 0, Grace 12h

**Status:** ready-for-agent

- [ ] Đổi deadline Task Missed ngoài Missed Review → 422 `REASON_REQUIRED`
- [ ] Kéo thả/đổi ngày Task quá hạn mở Missed Review với ngày mới điền sẵn
- [ ] RESCHEDULE/CANCEL: lý do miễn → không phạt; không miễn → phạt ngay; KEEP chờ hết Grace
- [ ] Hoàn thành trong Grace không bị phạt
- [ ] Bỏ tự gán SCHEDULE_INFEASIBLE; tag vẫn chọn tay được và được miễn
- [ ] BDD F-29 viết lại
