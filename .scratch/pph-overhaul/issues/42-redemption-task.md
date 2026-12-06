# 42: Task chuộc lỗi và khóa cửa hàng

**What to build:** Ngày nào có ít nhất một lần phạt, app tạo đúng một Task "Chuộc lỗi: <việc ngẫu nhiên>" trong Goal Sức khỏe, hạn 24h, không cho XP. Danh sách việc sửa được trong Settings (mặc định: 30 cái chống đẩy, 50 cái squat, 25 phút dọn phòng, 2 phút plank). Khi còn Task chuộc lỗi chưa xong, cửa hàng khóa với dòng "Finish your redemption task to unlock the shop"; xong thì mở. Task chuộc lỗi bị bỏ lỡ không bị phạt, không sinh Task mới, vẫn hoàn thành muộn được; không hủy/xóa được. Nguồn: Phase 8 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-8-rewards-penalty-mascot.md`).

**Blocked by:** 41 — Phạt trừ ngân sách (dùng event `penalty.applied`)

**Status:** ready-for-agent

- [ ] Một Task chuộc lỗi mỗi ngày địa phương có phạt; Goal "Sức khỏe" (fallback "Việc chung"); LOW; hạn +24h
- [ ] Hoàn thành: 0 XP, không tính giới hạn ngày, không tính tiến độ Goal
- [ ] Bỏ lỡ: không phạt XP/ngân sách, không tạo Task chuộc lỗi mới
- [ ] Hủy/xóa bị từ chối với lỗi rõ ràng; UI ẩn nút hủy/xóa, gắn nhãn "Redemption"
- [ ] Cửa hàng khóa khi có Task chuộc lỗi mở: redeem trả `SHOP_LOCKED`, trang Rewards hiện banner + link tới Task
- [ ] Settings: danh sách "Redemption tasks" (1–20 mục)
- [ ] Thông báo phạt nêu Task chuộc lỗi và hạn
- [ ] Test server: 1 Task/ngày, 0 XP, không hủy được, bỏ lỡ không phạt, khóa/mở cửa hàng
