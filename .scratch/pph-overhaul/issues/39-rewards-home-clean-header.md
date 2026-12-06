# 39: Rewards làm trang chính, gọn đầu trang

**What to build:** Mở app là thấy Rewards ngay. Rewards là icon đầu tiên trên thanh trái, Dashboard xuống vị trí thứ 4 với đường dẫn riêng. Link cũ tới Rewards vẫn chạy. XP history trên trang Rewards thu gọn sẵn, bấm mới mở. Dòng chữ "Productivity Hub" ở đầu vùng nội dung biến mất (giữ logo PH, tiêu đề cửa sổ). Nguồn: Phase 8 spec (`docs/requirements/2026-12-03-pph-overhaul/phase-8-rewards-penalty-mascot.md`).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Route gốc hiện Rewards; Dashboard ở `/dashboard`; `/rewards` chuyển hướng về gốc
- [ ] Thứ tự thanh trái: Rewards · Tasks · Goals · Dashboard; icon đang chọn đúng ở mỗi trang
- [ ] Not Found ghi "Back to Rewards"; mọi link nội bộ trước đây trỏ Dashboard vẫn tới đúng trang
- [ ] XP history thu gọn mặc định với nút "Show XP history" / "Hide XP history"; bộ lọc chỉ hiện khi mở
- [ ] Không còn chữ "Productivity Hub" trong vùng nội dung
- [ ] Test web cho route gốc, `/dashboard`, trạng thái thu gọn
