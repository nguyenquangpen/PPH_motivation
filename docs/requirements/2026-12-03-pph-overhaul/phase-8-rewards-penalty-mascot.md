# Phase 8 — Rewards làm trang chính, phạt bằng ngân sách thật, nhân vật nhiều trạng thái — Spec

| Field | Value |
|---|---|
| Version | v0.1 |
| Created | 2026-12-06 |
| Status | **Đã chốt với Owner** (grilling 2026-12-06, Q26–Q42) |
| Bản phát hành | Desktop **0.4.0** |
| Phụ thuộc | Phase 2 (luật phạt), Phase 6 (Sócc), Phase 7 (UI) — đã xong trên main |

## Problem Statement

Owner dùng bản 0.3.1 và phản hồi:

- **Rewards mới là thứ tạo động lực**, nhưng phải bấm qua Dashboard mới tới.
- **"XP history" chiếm chỗ** trên trang Rewards. Owner gần như không đọc nó.
- **Dòng chữ "Productivity Hub"** ở đầu vùng nội dung "nhìn rất vướng mắt".
- **Phạt không có hậu quả thật:** "không thể cứ auto trừ rồi không có gì xảy ra được".
  - Phạt chỉ trừ XP. Khi XP khả dụng về 0, phạt trừ 0, tức là không có gì xảy ra (Phase 2: phạt = min(danh nghĩa, khả dụng)).
  - Ví dụ: tuần 29/11–3/12 có 21 lần phạt.
- **Sócc chỉ nhún một kiểu:**
  - Tâm trạng do sự kiện gây ra chỉ kéo dài 4,5 giây. Mặc định luôn là Idle.
  - Các hoạt ảnh Walk và Death đã có sẵn nhưng không bao giờ được dùng.

## Solution

- **Rewards là trang chính:**
  - Đổi vị trí Rewards và Dashboard trên thanh trái. Rewards là icon đầu tiên và là trang mở khi bật app.
  - Dashboard chuyển xuống vị trí thứ tư.
- **XP history thu gọn sẵn**, bấm "Show XP history" mới mở.
- **Bỏ chữ "Productivity Hub"** ở đầu vùng nội dung. Giữ logo "PH" và tiêu đề cửa sổ.
- **Ngân sách thưởng (tiền thật):**
  - 300k ₫/tháng, tiền chưa tiêu được cộng dồn sang tháng sau.
  - Mỗi món thưởng có giá tiền (VNĐ). Đổi món thì trừ cả XP lẫn ngân sách.
  - Bị phạt thì trừ ngân sách theo ưu tiên của Task: **Thấp 2k · Trung bình 5k · Cao 10k**.
  - Ngân sách không bao giờ âm.
- **Task chuộc lỗi (vận động thể chất):**
  - Ngày nào có ít nhất một lần phạt thì app tạo một Task, hạn 24h, không cho XP.
  - Khi Task này chưa xong, **cửa hàng bị khóa**.
- **Sócc có trạng thái kéo dài:**

  | Ưu tiên | Trạng thái | Khi nào |
  |---|---|---|
  | 1 | Gục (Death) | Khi vừa bị phạt |
  | 2 | Đau (Hurt) | Khi có Task quá hạn |
  | 3 | Chạy vui (Run) | Khi xong hết Task hôm nay |
  | 4 | Đứng nhún (Idle) | Mặc định; thỉnh thoảng chuyển sang đi dạo (Walk) |

- **Không làm tính năng "Quota" theo chu kỳ.** Chỉ tiêu kiểu "10 từ / 2 ngày" được quy ra Task thường lúc lên lịch tuần (quy tắc lên lịch của Assistant, không cần code).

## User Stories

**Điều hướng và Rewards**
1. As an Owner, I want the app to open on Rewards, so that the first thing I see is what I am working toward.
2. As an Owner, I want Rewards as the first rail icon and Dashboard where Rewards used to be (fourth), so that the order matches what I use most.
3. As an Owner, I want XP history collapsed by default behind "Show XP history", so that the shop is not pushed down by a log I rarely read.
4. As an Owner, I want the "Productivity Hub" text above the content gone, keeping the "PH" logo and window title, so that the top of every page is clean.

**Ngân sách**
5. As an Owner, I want a monthly reward budget (default 300k ₫, one number in Settings), so that real-money rewards have a real limit.
6. As an Owner, I want unspent budget to roll over to next month, so that I can save up for a big reward such as a trip.
7. As an Owner, I want each reward item to have a money cost (₫), with an XP price suggested from it (20 XP per 1,000 ₫) and still editable, so that pricing stays consistent.
8. As an Owner, I want redeeming an item to take both its XP and its money cost from the budget, so that the budget shows what I can still spend.
9. As an Owner, I want items costing more than the remaining budget to be locked with "Out of budget this month", so that I cannot overspend.
10. As an Owner, I want the top of Rewards to show the budget, e.g. "Budget: 245k ₫ left of 300k ₫ (+40k ₫ rolled over)", so that I always see it.
11. As an Owner, I want each penalty to also take money from the budget by Task priority (Low 2k, Medium 5k, High 10k), even when my XP is already 0, so that missing a Task always costs something.
12. As an Owner, I want the budget never to go below 0, so that it mirrors the "no negative XP" rule.
13. As an Owner, I want missed Tasks with an exempt reason not to cost budget, and a budget penalty refunded when I change the reason to an exempt one, so that budget follows the same fairness rules as XP.
14. As an Owner, I want budget tracking to start fresh with 300k ₫ when 0.4.0 is installed, without back-charging earlier penalties.

**Task chuộc lỗi**
15. As an Owner, I want exactly one redemption Task created on any day I get penalized, so that a penalty means doing something physical.
16. As an Owner, I want the redemption Task picked at random from a list I can edit in Settings (default: 30 push-ups, 50 squats, 25 min room cleaning, 2 min plank), so that it stays varied.
17. As an Owner, I want the redemption Task due 24h after it is created, in the Health goal, worth 0 XP, so that it is a duty rather than a way to earn.
18. As an Owner, I want the shop locked with "Finish your redemption task to unlock the shop" while a redemption Task is open, and unlocked as soon as I complete it, so that skipping it has a cost.
19. As an Owner, I want a missed redemption Task not to create another redemption Task or another budget penalty, so that debts do not snowball.

**Sócc**
20. As an Owner, I want Sócc to play its Death animation once (about 1.5 s) when a penalty lands, so that a penalty is felt.
21. As an Owner, I want Sócc to look hurt for as long as I have at least one overdue Task, so that its mood reflects reality.
22. As an Owner, I want Sócc to run happily once every Task due today is done (not on days with no Tasks), so that finishing feels rewarded.
23. As an Owner, I want Sócc idle by default but taking a short walk every 2–5 minutes, so that it feels alive.
24. As an Owner, I want state priority Death > Hurt > Run > Idle/Walk, with short event reactions (speech bubble, hop) still working on top, so that states never fight each other.

## Implementation Decisions

**Điều hướng**
- Rewards nằm ở route gốc `/`. Dashboard chuyển sang `/dashboard`. `/rewards` chuyển hướng về `/` để link cũ vẫn chạy.
- Trang Not Found ghi "Back to Rewards".
- Toàn bộ chữ trên giao diện là tiếng Anh, theo Phase 7. Sócc vẫn nói tiếng Việt.

**Sổ ngân sách (budget ledger)**
- Thêm bảng mới. Mỗi bút toán có: loại (ALLOWANCE · REDEEM · PENALTY · REVERSAL), số tiền ₫ có dấu, nguồn (tháng / redemption / (task, deadline)), lý do, thời điểm.
- **Số dư = tổng các bút toán.** Không lưu sẵn số dư ở chỗ khác.
- **ALLOWANCE:** mỗi tháng (theo giờ địa phương) thêm một bút toán, bằng số tiền ngân sách tháng lúc đó.
  - Chống trùng theo khóa tháng.
  - Bù khi khởi động: tháng đầu tiên là tháng cài 0.4.0.
  - Đổi số tiền trong Settings chỉ áp dụng từ tháng sau. Tháng hiện tại giữ nguyên.
- **Hiển thị:**
  - "Left" = số dư.
  - "Rolled over" = số dư ngay trước bút toán ALLOWANCE của tháng này.
- **Không âm:** một lần trừ phạt chỉ lấy tối đa min(mức phạt, số dư).
  - Ghi lại cả mức danh nghĩa lẫn số thực trừ, giống cách XP đang làm.
  - Nếu số thực trừ là 0 thì không tạo bút toán, nhưng vẫn ghi activity.
- **Phạt ngân sách móc vào cùng điểm đánh giá với phạt XP**, theo cặp (task, deadline):
  - Áp dụng **kể cả khi phạt XP bằng 0**.
  - Lưu liên kết bút toán vào dòng đánh giá phạt, để chỉ có một khoản trừ ngân sách đang hiệu lực cho mỗi (task, deadline).
  - Đổi lý do sang lý do miễn → hoàn ngân sách bằng bút toán REVERSAL, chạy độc lập với việc XP có giao dịch hay không.
  - Đường hủy Task (cancel) cũng phải hoàn, giống đổi lý do. Hiện tại cancel ghi lý do trực tiếp và không hoàn phạt; sửa luôn chỗ này cho cả XP.
- **Mức phạt theo ưu tiên (hard-code):** LOW 2.000 · MEDIUM 5.000 · HIGH 10.000. Không nhân theo mức của Goal.
- **Đổi thưởng:**
  - Khi đổi, ghi bút toán REDEEM (trừ giá tiền của món) trong cùng transaction với XP.
  - Đảo một lần đổi thưởng (đã có sẵn) thì hoàn cả ngân sách.
  - Món giá 0 ₫ không chạm ngân sách.
  - **Trạng thái món** thêm `OUT_OF_BUDGET`. Thứ tự kiểm tra: LOCKED (cửa hàng khóa / mở khóa theo Milestone) → OUT_OF_BUDGET → INSUFFICIENT_XP → AVAILABLE.

**Món thưởng**
- Thêm cột giá tiền ₫, mặc định 0.
- Migration điền một lần cho món hiện có: `price_xp ≥ 800 → price_xp × 50`, còn lại 0. Kết quả khớp bảng đã chốt ở Q41: 800 XP = 40k, 12.000 XP = 600k, 200 XP = 0.
- Form món: ô "Cost (₫)". Khi nhập giá tiền, gợi ý "Price (XP)" = ₫ ÷ 1.000 × 20. Owner sửa được.

**Settings**
- `monthlyBudgetVnd`: mặc định 300.000, số nguyên ≥ 0, nằm trong nhóm Penalty / Rewards.
- `redemptionChoices`: danh sách chuỗi, 1–20 mục. Mặc định:
  - "30 cái chống đẩy"
  - "50 cái squat"
  - "25 phút dọn phòng"
  - "2 phút plank"
- Chỉ thêm 2 ô này (theo nguyên tắc UX đơn giản).

**Task chuộc lỗi**
- Task có đánh dấu loại (`kind = REDEMPTION`). Tiêu đề: "Chuộc lỗi: <mục ngẫu nhiên>".
- Goal Sức khỏe: Goal có tên chuẩn hóa "sức khỏe". Nếu không có thì dùng Goal chung "Việc chung".
- Ưu tiên LOW, hạn = lúc tạo + 24h.
- **Không cho XP**: hoàn thành không ghi giao dịch XP, không tính vào giới hạn Task/ngày, không tính tiến độ Goal.
- **Tạo:** khi một phạt được áp dụng (XP hoặc ngân sách, kể cả số thực trừ bằng 0) và trong ngày địa phương đó chưa có Task chuộc lỗi nào được tạo.
- **Khi Task chuộc lỗi bị bỏ lỡ:** không phạt XP, không phạt ngân sách, không tạo Task chuộc lỗi mới. Task vẫn mở và vẫn hoàn thành muộn được.
- **Không hủy hay xóa được** Task chuộc lỗi, vì làm thế sẽ mở khóa cửa hàng mà không phải làm. Chỉ hoàn thành được.
- **Cửa hàng khóa** khi tồn tại ít nhất một Task chuộc lỗi chưa xong. Đổi thưởng trả lỗi `SHOP_LOCKED`.
- Task chuộc lỗi đồng bộ Google Calendar như mọi Task có deadline.

**Sự kiện và thông báo**
- Event mới `penalty.applied`, phát **mỗi lần** một phạt được áp dụng (kể cả khi XP trừ 0). Nội dung gồm: taskId, title, xpApplied, budgetApplied, redemptionTaskId?.
- Thông báo dùng giọng hiện có, ví dụ "Bỏ lỡ X: −5k ₫ ngân sách" và "Chuộc lỗi: 30 cái chống đẩy trước 21:00 mai".
- Thông báo `XP_PENALIZED` cũ gộp vào thông báo này để không báo hai lần.

**Sócc**
- Thêm **tâm trạng nền** (base mood) bên cạnh tâm trạng sự kiện 4,5 giây đã có. Tâm trạng sự kiện luôn đè lên tâm trạng nền.
- Tâm trạng nền tính lại sau mỗi lần poll feed (15 giây), từ số Task quá hạn và số Task hôm nay xong / tổng:
  - Hurt khi số Task quá hạn > 0.
  - Ngược lại, Run khi tổng Task hôm nay > 0 và đã xong hết.
  - Ngược lại, Idle.
- **Đi dạo:** khi tâm trạng nền là Idle, hẹn giờ ngẫu nhiên 2–5 phút rồi chơi Walk khoảng 4 giây.
- **Death:** khi feed thấy thông báo phạt mới, chơi chuỗi Death một lần (không lặp), giữ khung cuối khoảng 1,5 giây, rồi về tâm trạng nền.
- Tôn trọng "giảm chuyển động" (reduced motion): chỉ đổi khung tĩnh, không nhún.
- Thú không có hoạt ảnh nào thì dùng Idle. Mọi thú trong pack đều có Death.

## Testing Decisions

- **Server (vitest, seam qua HTTP như các phase trước):**
  - Sổ ngân sách: allowance mỗi tháng, không trùng, cộng dồn.
  - Phạt trừ ngân sách theo ưu tiên, kể cả khi XP bằng 0; sàn 0.
  - Đổi sang lý do miễn thì hoàn ngân sách, kể cả qua đường cancel.
  - Đổi thưởng trừ / hoàn ngân sách.
  - OUT_OF_BUDGET; khóa cửa hàng khi có Task chuộc lỗi mở.
  - Task chuộc lỗi: một Task mỗi ngày, 0 XP, không hủy / xóa được, bỏ lỡ không phạt.
  - Migration điền giá tiền.
- **Web:**
  - Route `/` hiện Rewards; `/dashboard` hiện Dashboard; thứ tự trên thanh trái đúng.
  - XP history thu gọn sẵn.
  - Hàm chọn tâm trạng nền của Sócc test thuần (pure).
- **Thủ công trước khi phát hành:** chạy bản cài 0.4.0 trên bản sao dữ liệu thật, kiểm tra ngân sách 300k và giá tiền các món.

## Out of Scope

- Tính năng Quota theo chu kỳ, và mọi thay đổi với tích hợp app tiếng Nhật (Q34–Q36).
- Phạt XP âm. XP và ngân sách đều giữ sàn 0.
- Theo dõi chi tiêu tiền thật ngoài app.
- Chế độ tối.

## Further Notes

- **Đọc thêm từ Q33/Q39, Owner có thể đổi khi duyệt ticket:**
  - Task chuộc lỗi không hủy / xóa được.
  - Task chuộc lỗi bỏ lỡ vẫn giữ cửa hàng khóa tới khi làm xong.
  - Phạt XP bằng 0 vẫn tính là "ngày có phạt".
- **Quy tắc lên lịch:** Task "Từ vựng: 10 từ mới" mỗi 2 ngày, bắt đầu từ 14/12. Thêm ở buổi review 14/12.
- Trước khi cài 0.4.0: sao lưu `hub.db` (thủ công).
