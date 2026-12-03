# 17: Sửa trực tiếp Task đã hoàn thành

**What to build:** Task đã xong sửa được Goal, Milestone, ưu tiên, thời lượng mà không cần hoàn tác; Hub đảo bút toán cũ và ghi bút toán mới, giữ nguyên thời điểm hoàn thành. Nguồn: Phase 1 (dùng công thức XP v2).

**Blocked by:** 12 — Công thức XP mới: ưu tiên × mức Goal

**Status:** done

- [x] Thay TASK_LOCKED bằng điều chỉnh trong một giao dịch
- [x] Thời điểm hoàn thành và Streak không đổi
- [x] Milestone của Goal cũ/mới được đánh giá lại, kể cả mở lại và đảo thưởng
- [x] Giá trị không đổi → không làm gì
- [x] Mỗi thay đổi XP có lý do nêu tên Task; Event Google cập nhật khi đổi Goal
- [x] Kịch bản hồi quy: hoàn thành trước hạn → qua deadline + Grace → điều chỉnh → chạy scheduler: không phạt, Streak như cũ
