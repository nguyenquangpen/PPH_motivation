# 25: Xóa/dời Event trên Google tuân theo luật phạt

**What to build:** Xóa/dời Event trên Google xử lý giống thao tác trong app. Nguồn: Phase 5.

**Blocked by:** 15 — Luật Task quá hạn: dời phải có lý do, phạt ngay, bỏ tự miễn phạt; 24 — Event trong lịch "PPH" tự thành Task

**Status:** ready-for-agent

- [ ] Xóa Event của Task chưa quá hạn → xóa Task, không phạt
- [ ] Xóa Event của Task quá hạn → như hủy không lý do → phạt
- [ ] Dời Event Task chưa quá hạn → dời phiên và deadline
- [ ] Dời Event Task quá hạn → chỉ dời phiên, giữ deadline, Task vẫn chờ Missed Review
- [ ] Kịch bản với đồng hồ cố định cho cả hai trường hợp
