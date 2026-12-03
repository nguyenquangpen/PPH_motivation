# 13: Chống lạm phát: giới hạn Task Cao và XP mỗi Goal mỗi ngày

**What to build:** Cả ngày tối đa 3 Task Cao; Task Cao phải có hạn; mỗi Goal mỗi ngày chỉ 3 Task hoàn thành đầu tiên có XP. Nguồn: Phase 2 v0.2.

**Blocked by:** 12 — Công thức XP mới: ưu tiên × mức Goal

**Status:** ready-for-agent

- [ ] Task Cao thứ 4 cùng ngày (theo ngày của deadline, múi giờ Owner) → 422 `HIGH_PRIORITY_LIMIT`, UI gợi ý hạ xuống Trung bình
- [ ] Task Cao không hạn → 422 `HIGH_NEEDS_DEADLINE`; UI khóa "Cao" khi chưa chọn ngày
- [ ] Lần hoàn thành thứ 4+ của cùng Goal trong ngày: 0 XP, vẫn cộng tiến độ và Streak, có thông điệp giải thích
- [ ] Ngày hoàn thành lùi (backdate) dùng ngày đã chọn
- [ ] Hoàn tác một lần có XP không "nâng" lần bị giới hạn sau đó
