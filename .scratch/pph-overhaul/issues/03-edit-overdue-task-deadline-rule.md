# 03: Sửa Task quá hạn/đã xong không còn báo lỗi deadline

**What to build:** Owner sửa tiêu đề/mô tả/ưu tiên của Task quá hạn hoặc Task đã xong mà không đụng deadline thì lưu được. Luật "deadline phải ở tương lai" chỉ áp dụng khi deadline thật sự đổi. Nguồn: Phase 1.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Gửi lại deadline cũ (kể cả đã qua) được chấp nhận, không phát sự kiện deadline_changed
- [ ] Đổi sang deadline trong quá khứ vẫn bị từ chối, lỗi nêu đúng trường deadline
- [ ] Form chỉ gửi các trường đã sửa
- [ ] Kịch bản BDD viết trước và thất bại trước khi sửa
