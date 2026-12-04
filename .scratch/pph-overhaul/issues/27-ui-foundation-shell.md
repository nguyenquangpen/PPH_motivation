# 27: Nền tảng giao diện mới + thanh biểu tượng

**What to build:** Toàn app đổi sang phong cách Outcrowd (màu, bo góc, bóng, font Plus Jakarta Sans đóng gói sẵn), thanh trái hẹp chỉ có biểu tượng với logo "PH", chữ "Productivity Hub" ở đầu vùng nội dung, bỏ trang Activity, chỉ giao diện sáng. Các trang chưa làm lại vẫn chạy và tự mang style mới qua các class dùng chung. Nguồn: Phase 7 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-7-ui-redesign.md`), bản mẫu `phase-7-prototype/`.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Token màu/bo góc/bóng/font nằm trong theme Tailwind; .card, .btn*, input, .muted, .link, .tbl được làm lại theo bản mẫu; thêm class pill, stat card, segmented control
- [x] Font Plus Jakarta Sans đóng gói trong app (không cần mạng), hiển thị đúng dấu tiếng Việt cho câu của Sócc
- [x] Thanh biểu tượng ~84px: logo PH; Dashboard, Tasks, Goals, Rewards; Settings ở đáy; mỗi mục có aria-label và tooltip tiếng Anh; bỏ sidebar kéo giãn
- [x] Header hiện "Productivity Hub"; dòng cảnh báo (Phase 6) nằm dưới, chữ tiếng Anh ("You have N overdue tasks")
- [x] /activity bị gỡ khỏi menu và route (chuyển về /); /integrations chuyển tới Settings (tạm trỏ /settings cho đến ticket 35); API activity giữ nguyên
  - Ghi chú: route /integrations vẫn hoạt động nguyên trạng (chỉ bỏ khỏi menu), chưa chuyển hướng sang /settings; việc này làm ở ticket 35.
- [x] Bỏ nút đổi giao diện; app luôn sáng
- [x] Test web cập nhật; test mới cho thanh điều hướng (5 mục, không có Activity, redirect)
