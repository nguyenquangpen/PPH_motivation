# 22: Bị phạt và tụt Cấp: Sócc + thông báo Windows

**What to build:** Bị trừ XP hoặc tụt Cấp thì Sócc báo ngay (động tác buồn, trêu nhẹ); app ẩn thì thông báo Windows. Nguồn: Phase 6 + Phase 2.

**Blocked by:** 14 — Phạt mới: 100%, trừ cả Cấp, dừng ở 0, Grace 12h; 21 — Sócc phản ứng theo sự kiện

**Status:** done

- [x] Thông báo XP_PENALIZED từ sự kiện `xp.penalized`
- [x] File câu nói `penalty`, `level_down`
- [x] Buồn → động tác bị thương + biểu tượng
- [x] App ẩn hoặc Sócc tắt → thông báo Windows nêu tên Task và số XP
