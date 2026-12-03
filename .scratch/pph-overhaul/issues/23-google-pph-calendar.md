# 23: Lịch "PPH" trên Google

**What to build:** Khi kết nối Google, app tạo lịch riêng "PPH"; mọi Event của app đi vào đó, Event tương lai đang có được chuyển sang. Nguồn: Phase 5.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Tạo lịch "PPH" một lần (tạo lại nếu đã bị xóa), lưu id
- [ ] Event mới của Hub đẩy vào lịch PPH
- [ ] Migration: Event tương lai trên lịch chính được tạo lại trong PPH và xóa khỏi lịch chính; Event quá khứ giữ nguyên
- [ ] Lịch PPH luôn được kéo về và tính là giờ bận
- [ ] Test với fake calendar provider
