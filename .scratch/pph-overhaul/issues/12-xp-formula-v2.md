# 12: Công thức XP mới: ưu tiên × mức Goal

**What to build:** XP mỗi lần hoàn thành = XP gốc (Thấp 5 / TB 10 / Cao 20) × mức Goal (×1.5 / ×1 / ×0.5) tại thời điểm hoàn thành; thời lượng không ảnh hưởng; không còn Pool. Nguồn: Phase 2 v0.2.

**Blocked by:** 09 — Ưu tiên 3 mức và Contribution tự tính; 10 — Goal hệ thống "Việc chung"; 11 — Mức XP của Goal (Cao / Bình thường / Thấp)

**Status:** done

- [x] Mọi lần hoàn thành phát TASK_REWARD ngay, không ghi Pool
- [x] Đổi mức Goal chỉ ảnh hưởng lần hoàn thành sau
- [x] Hoàn tác đảo đúng giao dịch của lần hoàn thành đó (kể cả theo luật cũ)
- [x] Job tất toán Pool một lần, idempotent, có activity
- [x] Các setting cũ (thời lượng, Pool, Multiplier, PenaltyPercent) bị bỏ qua và ẩn khỏi UI
- [x] Form Task hiện đúng số XP sẽ nhận
- [x] BDD F-07/F-08 viết lại
