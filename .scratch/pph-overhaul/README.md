# PPH overhaul — tickets

Nguồn: `docs/requirements/2026-12-03-pph-overhaul/`. Mỗi nhóm làm trên một branch riêng tạo từ `docs/overhaul-specs-v2`, mỗi ticket một commit, chưa merge vào main.

| Nhóm | Branch | Tickets |
|---|---|---|
| A — CI (Phase 4A) | feat/overhaul-A-ci | 01–02 |
| B — Sửa lỗi (Phase 1) | feat/overhaul-B-fixes | 03–08 (+17 sau nhóm C) |
| C — XP & phạt (Phase 2) | feat/overhaul-C-xp | 09–17 |
| D — Thông báo & Sócc (Phase 6) | feat/overhaul-D-socc | 18–22 |
| E — Lịch PPH (Phase 5) | feat/overhaul-E-gcal | 23–25 |
| UI — Giao diện mới (Phase 7) | feat/ui-<ticket> từ main, gộp vào integration/ui-1 | 27–36 |
| P8 — Rewards, phạt ngân sách, Sócc (Phase 8) | feat/p8-<ticket> từ main, gộp vào integration/p8 | 39–44 |

| # | Ticket | Blocked by |
|---|---|---|
| 01 | CI: typecheck và test trên Windows, cố định version Node | — |
| 02 | Gắn tag v* tự build installer thành bản nháp Release | — |
| 03 | Sửa Task quá hạn/đã xong không còn báo lỗi deadline | — |
| 04 | Chống tạo trùng cho mọi API tạo mới | — |
| 05 | Goal tự chuyển "Đang thực hiện" | — |
| 06 | Màn hình mặc định không giấu Task quá hạn và Task không hạn | — |
| 07 | Hộp xác nhận trước khi hoàn tác | — |
| 08 | API local chỉ nhận host loopback và header X-PPH-Client | — |
| 09 | Ưu tiên 3 mức và Contribution tự tính | — |
| 10 | Goal hệ thống "Việc chung" | — |
| 11 | Mức XP của Goal (Cao / Bình thường / Thấp) | — |
| 12 | Công thức XP mới: ưu tiên × mức Goal | 09, 10, 11 |
| 13 | Chống lạm phát: giới hạn Task Cao và XP mỗi Goal mỗi ngày | 12 |
| 14 | Phạt mới: 100%, trừ cả Cấp, dừng ở 0, Grace 12h | 12 |
| 15 | Luật Task quá hạn: dời phải có lý do, phạt ngay, bỏ tự miễn phạt | 14 |
| 16 | "Đã xong hôm qua" và hoàn Freeze | 14 |
| 17 | Sửa trực tiếp Task đã hoàn thành | 12 |
| 18 | Chỉ nhắc khi đến giờ phiên làm việc | — |
| 19 | Dòng cảnh báo quá hạn và lỗi đồng bộ; bỏ chuông | — |
| 20 | Sócc cơ bản | — |
| 21 | Sócc phản ứng theo sự kiện | 18, 20 |
| 22 | Bị phạt và tụt Cấp: Sócc + thông báo Windows | 14, 21 |
| 23 | Lịch "PPH" trên Google | — |
| 24 | Event trong lịch "PPH" tự thành Task | 09, 10, 23 |
| 25 | Xóa/dời Event trên Google tuân theo luật phạt | 15, 24 |
| 26 | Chọn nhân vật trong Cài đặt (để sau) | 20, 22 |
| 27 | Nền tảng giao diện mới + thanh biểu tượng | — |
| 28 | Sócc đứng ở chân thanh biểu tượng | 27 |
| 29 | Dashboard mới (trừ biểu đồ XP) | 27 |
| 30 | Biểu đồ "XP this week" | 29 |
| 31 | Board và List theo Outcrowd | 27 |
| 32 | Form Task và khung chi tiết gọn | 27 |
| 33 | Goals và trang Goal | 27 |
| 34 | Rewards dễ hiểu | 29 |
| 35 | Settings chia tab + Integrations | 27 |
| 36 | Dọn chữ tiếng Việt còn sót + ảnh chụp kiểm tra | 28–35 |
| 39 | Rewards làm trang chính, gọn đầu trang | — |
| 40 | Ngân sách thưởng tiền thật | — |
| 41 | Phạt trừ ngân sách | 40 |
| 42 | Task chuộc lỗi và khóa cửa hàng | 41 |
| 43 | Sócc nhiều trạng thái | 41 |
| 44 | Phát hành 0.4.0 | 39–43 |

Trạng thái 2026-12-03: **tickets 01–26 đã làm xong** trên branch integration/overhaul-1 (chưa merge main; chưa kiểm tra tay trên app thật).

Frontier ban đầu (bắt đầu ngay): 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 18, 19, 20, 23.

Phase 7 (2026-12-04): frontier = 27; sau 27 làm song song 28, 29, 31, 32, 33, 35; rồi 30, 34; cuối cùng 36.

Phase 8 (2026-12-06): frontier = 39, 40; sau 40 làm 41; sau 41 song song 42, 43; cuối cùng 44.
