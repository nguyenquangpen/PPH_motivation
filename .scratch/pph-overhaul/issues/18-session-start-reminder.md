# 18: Chỉ nhắc khi đến giờ phiên làm việc

**What to build:** Thông báo chỉ bật khi phiên làm việc đã lên lịch bắt đầu; bỏ "sắp đến hạn" và "quá hạn". Nguồn: Phase 6.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Job mới SESSION_START: báo một lần cho mỗi (phiên, giờ bắt đầu); dời phiên thì báo theo giờ mới
- [ ] Task không có phiên không được nhắc
- [ ] Bỏ job TASK_DEADLINE_SOON và thông báo TASK_MISSED
- [ ] Các loại khác vẫn ghi nhưng đánh dấu silent
- [ ] App desktop chỉ bật thông báo Windows cho SESSION_START (và XP_PENALIZED ở ticket 22)
