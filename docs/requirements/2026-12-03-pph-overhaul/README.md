# PPH overhaul — Lộ trình 4 giai đoạn (2026-12-03)

Bản kế hoạch sau đợt review toàn bộ repo (pipeline, logic Task/XP/phạt, CSDL, UI). Mỗi giai đoạn có một spec riêng theo cùng mẫu: Problem Statement, Solution, User Stories, Implementation Decisions, Testing Decisions, Out of Scope, Further Notes. Các spec sẽ được tách thành ticket sau khi Owner duyệt.

> Review là phân tích tĩnh (máy review chưa cài Node.js) — mỗi lỗi phải được tái hiện bằng một kịch bản test thất bại trước khi sửa.

## Các giai đoạn

| Phase | Spec | Mục tiêu | Phụ thuộc | Quy mô (ước lượng thô) |
|---|---|---|---|---|
| 1 | [Sửa lỗi nghiêm trọng](phase-1-critical-fixes.md) | Sửa được Task quá hạn/đã xong; điều chỉnh Task đã xong không cần hoàn tác; idempotency cho mọi API tạo; Goal tự "Đang thực hiện"; không giấu việc; chặn DNS rebinding/CSRF | Không | M |
| 2 | [Luật XP và phạt nhất quán](phase-2-xp-penalty-rules.md) | XP = kích cỡ; bỏ Pool; chip Nhỏ/Vừa/Lớn; một luật cho Task quá hạn; Spendable không âm; "Đã xong hôm qua" | Phase 1 + **Owner xác nhận D1–D9** | M |
| 3 | [Dùng hằng ngày dễ hơn](phase-3-daily-usability.md) | Trang "Hôm nay"; thêm nhanh; toast hoàn tác; việc lặp lại; trang "Tuần"; thuật ngữ thống nhất | Phase 1, 2 | L |
| 4 | [Sức khỏe kỹ thuật](phase-4-engineering-health.md) | A: CI, release tự động, môi trường dev. B: hiệu năng danh sách/job, index, kiểm tra toàn vẹn, kiểm tra backup | A: không. B: sau Phase 3 | A: S, B: M |

Quy mô là ước lượng tương đối (S < M < L), không phải số ngày.

## Thứ tự đề xuất

1. **Phase 4A (CI)** song song với **Phase 1**, để mọi thay đổi sau đó có test tự động.
2. **Phase 2**, sau khi Owner chốt các quyết định D1–D9 và cách xử lý giá Reward Shop.
3. **Phase 3**.
4. **Phase 4B**.

## Seam kiểm thử (cần Owner xác nhận)

| Seam | Dùng cho | Prior art |
|---|---|---|
| A — HTTP API của server: SQLite trong bộ nhớ, đồng hồ cố định, chạy scheduler bằng tick | Mọi luật nghiệp vụ ở cả 4 phase (seam chính) | Kịch bản BDD F-05, F-06, F-13, F-15, F-17, F-29, NFR |
| B — Test component web: stub fetch + providers | Chỉ hành vi thuần UI: hộp xác nhận, nhóm hiển thị, thêm nhanh, chip, trang Hôm nay/Tuần | Test web task-form, tasks-list, dashboard |
| C — E2E Edge 1366×768 (đã có) | Không bắt buộc; chỉ thêm ảnh chụp màn Hôm nay/Tuần | E2E màn hình Release 2 |

Kịch bản nghiệm thu mới nằm trong một thư mục BDD JSON mới cho đợt này, đăng ký với BDD helper để `test:bdd` báo cáo cùng 358 kịch bản cũ. Kịch bản cũ mã hóa luật bị thay đổi sẽ được viết lại, không xóa trơn.

## Quyết định đang chờ Owner

- **Phase 2, D1–D9:** XP chỉ theo kích cỡ; bỏ Pool (tất toán một lần); chip 10/50/100; sàn Spendable = 0; đổi deadline Task quá hạn bắt buộc có lý do; dời/hủy chốt phạt ngay; bỏ miễn phạt tự động "lịch không khả thi"; hoàn thành lùi về hôm qua; giữ tương thích settings cũ.
- **Phase 2, Reward Shop:** thu nhập XP cho Task dài sẽ giảm (tối đa còn một nửa). Giữ giá, tăng Multiplier (ví dụ 1.5), hay định giá lại?
- **Phase 3, thuật ngữ:** bảng nhãn tiếng Việt đề xuất (Việc, Mục tiêu, Cột mốc, XP khả dụng…).
- **Phase 3, việc lặp lại:** mặc định phạt theo cài đặt chung (Owner đang bật phạt 50%) hay mặc định không phạt cho thói quen?

## Bước tiếp theo

1. Owner xác nhận seam kiểm thử và các quyết định trên; spec được chỉnh theo phản hồi.
2. Cấu hình issue tracker và nhãn triage cho bộ skill (`/setup-matt-pocock-skills`). Với GitHub Issues: cài `gh` CLI và đăng nhập.
3. Đăng mỗi spec lên tracker với nhãn `ready-for-agent`.
4. Chạy `/mattpocock-skills:to-tickets` cho từng spec để tách ticket.

## Quy ước ngôn ngữ trong spec

Problem Statement và Solution viết tiếng Việt (cho Owner). User Stories, Implementation Decisions và Testing Decisions viết tiếng Anh, theo mẫu skill (cho agent thực hiện ticket). Thuật ngữ miền giữ như trong code và PRD: Owner, Goal, Task, Milestone, Contribution, Lifetime/Spendable XP, Pool, Grace, Missed Review, Streak, Freeze, Session.
