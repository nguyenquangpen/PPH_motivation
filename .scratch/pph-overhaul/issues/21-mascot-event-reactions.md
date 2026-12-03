# 21: Sócc phản ứng theo sự kiện

**What to build:** Sócc nói và có động tác khi đến giờ làm, xong việc (+XP), có việc quá hạn, Milestone/Goal xong, lên Cấp. Nguồn: Phase 6.

**Blocked by:** 18 — Chỉ nhắc khi đến giờ phiên làm việc; 20 — Sócc cơ bản

**Status:** ready-for-agent

- [ ] File câu nói cho `session_start`, `task_done`, `overdue`, `milestone_goal_done`, `level_up`
- [ ] Placeholder `{task}` `{xp}` `{level}` `{n}` được điền
- [ ] Vui → chạy/nhảy + biểu tượng; nói → bong bóng thoại
- [ ] Sócc tắt hoặc app ẩn → SESSION_START qua thông báo Windows
