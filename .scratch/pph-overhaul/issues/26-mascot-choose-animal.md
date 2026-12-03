# 26: Chọn nhân vật trong Cài đặt (để sau)

**What to build:** Trong Cài đặt có chỗ chọn nhân vật trong 5 con của bộ CraftPix (Cáo, Thỏ rừng, Nai, Lợn rừng, Gà gô đen), xem trước động tác đứng yên, đổi tên nhân vật (mặc định "Sócc"). Đổi xong nhân vật trên màn hình thay ngay. Nguồn: yêu cầu Owner 2026-12-03, Phase 6.

**Blocked by:** 20 — Sócc cơ bản; 22 — Bị phạt và tụt Cấp: Sócc + thông báo Windows

**Status:** ready-for-agent (ưu tiên thấp — làm sau nhóm D)

- [x] Cài đặt có lưới chọn nhân vật với ảnh động đứng yên của từng con có trong thư mục sprite
- [x] Con nào thiếu file sprite thì không hiện (hoặc hiện mờ)
- [x] Mỗi con có bảng ánh xạ trạng thái riêng: vui/buồn/nói/đi; con không có Run (Gà gô đen) dùng Walk/Flight thay thế
- [x] Đổi tên nhân vật; câu nói dùng tên mới nếu có placeholder tên
- [x] Lựa chọn được lưu và áp dụng ngay, không cần tải lại app
- [x] Mặc định: Cáo, tên "Sócc"
