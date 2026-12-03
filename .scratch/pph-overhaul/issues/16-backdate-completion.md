# 16: "Đã xong hôm qua" và hoàn Freeze

**What to build:** Owner đánh dấu Task xong lùi về hôm qua (chọn giờ); Streak tính đúng ngày; Freeze tiêu nhầm được hoàn. Nguồn: Phase 2 (D8).

**Blocked by:** 14 — Phạt mới: 100%, trừ cả Cấp, dừng ở 0, Grace 12h

**Status:** done

- [x] Thời điểm hoàn thành trong [đầu ngày hôm qua, bây giờ], không trước lúc tạo Task; ngoài khoảng → 422
- [x] Bản ghi hoàn thành và Streak dùng thời điểm đã chọn
- [x] Nếu ≤ deadline và deadline chưa được đánh giá → tính đúng hạn; phạt đã trừ không bị đảo
- [x] Freeze đã tiêu cho ngày đó bị xóa, có activity
- [x] UI có nút "Đã xong hôm qua" với ô giờ (mặc định giờ deadline hoặc 21:00)
- [x] BDD F-13 bổ sung
