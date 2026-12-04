# PPH overhaul — Lộ trình (2026-12-03)

Bản kế hoạch sau đợt review toàn bộ repo (pipeline, logic Task/XP/phạt, CSDL, UI) và buổi grilling với Owner ngày 2026-12-03. Mỗi giai đoạn có một spec riêng theo cùng mẫu: Problem Statement, Solution, User Stories, Implementation Decisions, Testing Decisions, Out of Scope, Further Notes.

> v0.1 là phân tích tĩnh. Từ 2026-12-03 máy đã có Node v24.14 và bộ test chạy được (397 test pass trên main). Mỗi lỗi vẫn phải được tái hiện bằng một kịch bản test thất bại trước khi sửa.

## Các giai đoạn

| Phase | Spec | Mục tiêu | Phụ thuộc | Trạng thái | Quy mô |
|---|---|---|---|---|---|
| 1 | [Sửa lỗi nghiêm trọng](phase-1-critical-fixes.md) | Sửa Task quá hạn/đã xong; idempotency; Goal tự "Đang thực hiện"; không giấu việc; chặn DNS rebinding/CSRF | Không | Draft (lỗi đã xác nhận trong code) | M |
| 2 | [Luật XP và phạt có thử thách](phase-2-xp-penalty-rules.md) | XP = ưu tiên Task × mức Goal; chống lạm phát; phạt 100% trừ cả Cấp; Grace 12h; "Việc chung" | Phase 1 | **Đã chốt v0.2** | M |
| 3 | [Dùng hằng ngày dễ hơn](phase-3-daily-usability.md) | Trang "Hôm nay"; thêm nhanh; toast hoàn tác; việc lặp lại; trang "Tuần"; thuật ngữ | Phase 1, 2 | Draft | L |
| 4 | [Sức khỏe kỹ thuật](phase-4-engineering-health.md) | A: CI, release tự động. B: hiệu năng, index, kiểm tra toàn vẹn/backup | A: không. B: sau Phase 3 | Draft | A: S, B: M |
| 5 | [Lịch "PPH" trên Google](phase-5-google-pph-calendar.md) | Event tạo trong lịch "PPH" tự thành Task; Goal theo màu | Phase 2 | **Đã chốt** | M |
| 6 | [Thông báo gọn và nhân vật Sócc](phase-6-notifications-mascot.md) | Chỉ nhắc khi đến giờ phiên + khi bị trừ XP; bỏ chuông; chú cáo Sócc | Phase 2 | **Đã chốt** | M |
| 7 | [Giao diện mới](phase-7-ui-redesign.md) | Phong cách Outcrowd; thanh biểu tượng; Dashboard kiểu Finley; Board 4 cột; UI tiếng Anh; bỏ trang Hoạt động | Phase 2, 6 | **Đã chốt** | L |

Quy mô là ước lượng tương đối (S < M < L), không phải số ngày.

## Thứ tự đề xuất

1. **Phase 4A (CI)** song song với **Phase 1** (các mục nhanh trước, phần "điều chỉnh Task đã xong" sau).
2. **Phase 2**.
3. **Phase 6** và **Phase 5** (độc lập với nhau, đều cần Phase 2).
4. **Phase 7** (sau khi thảo luận UI), rồi **Phase 3**, cuối cùng **Phase 4B**.

## Nhật ký quyết định (grilling 2026-12-03)

| Chủ đề | Quyết định |
|---|---|
| Công thức XP | XP gốc theo ưu tiên Task (Thấp 5 / TB 10 / Cao 20) × mức Goal (Cao ×1.5 / Bình thường ×1 / Thấp ×0.5); bỏ hệ số thời lượng và Pool |
| Ưu tiên | 3 mức; "Khẩn cấp" gộp vào "Cao" |
| Tiến độ Goal | Contribution tự gán Thấp 20 / TB 50 / Cao 100; mức Goal không ảnh hưởng tiến độ |
| Task không Goal | Vào Goal hệ thống "Việc chung" (mức Thấp) |
| Chống lạm phát | Tối đa 3 Task Cao/ngày; mỗi Goal mỗi ngày 3 Task đầu có XP; phạt tính trên XP danh nghĩa |
| Phạt | 100% XP; trừ cả XP khả dụng và tích lũy (Cấp có thể tụt); dừng khi XP khả dụng = 0 |
| Grace | 12 giờ + "Đã xong hôm qua" |
| Giữ nguyên | Giá shop; Cấp tuyến tính; không phạt "ngày không làm gì"; không thưởng Streak |
| Google | Lịch riêng "PPH"; Event trong đó → Task (TB, Goal theo màu, hạn = giờ kết thúc); xóa/dời theo luật phạt |
| Thông báo | Chỉ đến giờ phiên + bị trừ XP; quá hạn = dòng cảnh báo; bỏ chuông |
| Giao diện (2026-12-04) | Phong cách Outcrowd, Dashboard kiểu Finley; thanh biểu tượng + logo PH; UI tiếng Anh (Sócc nói tiếng Việt); bỏ trang Hoạt động; Board 4 cột, Task High thẻ tối 🔥; Sócc ở chân thanh, vẫn kéo thả; chỉ giao diện sáng; font Plus Jakarta Sans |
| Nhân vật | Cáo "Sócc" (CraftPix, file hình không vào git); huấn luyện viên vui tính; nói ngẫu nhiên 10–30 phút; bấm vào chỉ nói |

## Còn chờ Owner

- **Phase 2:** XP cho sự kiện từ app tiếng Nhật (đề xuất: tính như một Task Trung bình của Goal tương ứng, chịu giới hạn 3/Goal/ngày).
- **Phase 3:** đã chốt 2026-12-03 — thêm nhanh mặc định **không hạn**; việc lặp lại mặc định **không phạt** (chỉ gãy chuỗi thói quen); bảng thuật ngữ giữ nguyên như đề xuất. Chia ticket sau buổi bàn UI.
- **Phase 3:** cần sửa lại sau Phase 7 (trang "Hôm nay" gộp vào Dashboard; thuật ngữ thành nhãn tiếng Anh).

## Seam kiểm thử

| Seam | Dùng cho | Prior art |
|---|---|---|
| A — HTTP API của server: SQLite trong bộ nhớ, đồng hồ cố định, chạy scheduler bằng tick | Mọi luật nghiệp vụ (seam chính) | Kịch bản BDD F-05, F-06, F-13, F-15, F-17, F-29, NFR |
| B — Test component web: stub fetch + providers | Hành vi thuần UI | Test web task-form, tasks-list, dashboard |
| C — E2E Edge 1366×768 (đã có) | Không bắt buộc; ảnh chụp màn hình | E2E màn hình Release 2 |

Kịch bản nghiệm thu mới nằm trong một thư mục BDD JSON mới cho đợt này, đăng ký với BDD helper để `test:bdd` báo cáo cùng các kịch bản cũ. Kịch bản cũ mã hóa luật bị thay đổi sẽ được viết lại, không xóa trơn.

## Quy ước ngôn ngữ trong spec

Problem Statement và Solution viết tiếng Việt (cho Owner). User Stories, Implementation Decisions và Testing Decisions viết tiếng Anh (cho agent thực hiện). Thuật ngữ miền giữ như trong code và PRD: Owner, Goal, Task, Milestone, Contribution, Lifetime/Spendable XP, Grace, Missed Review, Streak, Freeze, Session.
