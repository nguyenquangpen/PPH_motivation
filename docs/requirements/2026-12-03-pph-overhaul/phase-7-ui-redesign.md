# Phase 7 — Giao diện mới (UI redesign) — Spec

| Field | Value |
|---|---|
| Version | v0.1 |
| Created | 2026-12-04 |
| Status | **Đã chốt với Owner** (grilling 2026-12-04, Q50–Q62; bản mẫu đã duyệt) |
| Mẫu tham khảo | Phong cách chính: [Outcrowd — Board, Dashboard Design for Task Manager](https://dribbble.com/shots/16024119-Board-Dashboard-Design-for-Task-Manager). Bố cục Dashboard: [Finley — Personal Finance Dashboard](https://dribbble.com/shots/27699563-Finley-Personal-Finance-Dashboard) |
| Bản mẫu | [phase-7-prototype/](phase-7-prototype/) — HTML tĩnh, dữ liệu giả (dashboard.html, board.html) |
| Phụ thuộc | Phase 2, Phase 6 (đã xong trên main) |

## Problem Statement

Owner: "UI khá khó dùng, không theo tiêu chuẩn nào — có function nào là hiển thị hết lên — người dùng có phải là developer đâu… khá rối mắt", "hiện UI đang xấu quá".

Đo trên app chạy dữ liệu giả ngày 2026-12-03:
- **Hiện chi tiết kỹ thuật:** trang Hoạt động in JSON thô; trang Tích hợp bắt nhập `app_id` và hiện đường dẫn tài liệu; Cài đặt là một trang dài gồm hướng dẫn OAuth 5 bước, Client Secret, 8 danh mục, lý do bỏ lỡ, check-in; form Task hiện công thức XP; khung Task hiện "Đóng góp"; trang Goal hiện 6 con số.
- **Chữ lẫn Anh–Việt:** Task, Goal, Milestone, Level, Lifetime XP, Spendable XP, Freeze, "Other"…
- **Không có trọng tâm:** Tổng quan có 5 khối ngang nhau; quá hạn báo 2 lần; thanh trên cùng trống.
- **Nhìn chung chung:** kiểu Tailwind mặc định, hộp xám viền xám, nút nào cũng giống nhau.
- **Sócc** đè lên thẻ "Chuỗi ngày".

## Solution

- **Phong cách Outcrowd** cho toàn app: nền xám tím rất nhạt có gradient nhẹ; thẻ trắng bo 20px, bóng mờ, không viền; tiêu đề đậm; màu chính tím, nhấn xanh lá và cam; nhãn viên thuốc pastel; font Plus Jakarta Sans.
- **Thanh trái hẹp chỉ có biểu tượng**: logo "PH" trên cùng; Dashboard · Tasks · Goals · Rewards; Settings ở dưới; Sócc đứng cuối thanh (vẫn kéo thả được). Chữ "Productivity Hub" ở góc trên vùng nội dung.
- **Bỏ trang Hoạt động.** Tích hợp chuyển vào Settings.
- **Toàn bộ giao diện tiếng Anh.** Sócc vẫn nói tiếng Việt. Ngày "17 Aug 2026", giờ 24h.
- **Dashboard theo bố cục Finley:** "Good morning 👋"; 4 thẻ Today · XP balance · Level · Streak; biểu đồ "XP this week" (Earned / Lost / Net, đổi Week/Month); Goals; hàng dưới Today's tasks · Up next · Recent XP.
- **Board theo Outcrowd:** 4 cột To Do · In Progress · Done · Cancelled, nút ⊕ mỗi cột; thẻ có chấm màu Goal, nhãn, mô tả 2 dòng, giờ phiên và hạn; **Task High là thẻ tối có 🔥**.
- **Chỉ hiện cái dùng hằng ngày**; phần hiếm dùng nằm trong "More options" hoặc Settings › Advanced.
- **Chỉ giao diện sáng** trong phase này; chế độ tối làm lại sau.

## User Stories

**Shell and style**
1. As an Owner, I want the whole app restyled after the Outcrowd reference (soft gradient background, white rounded cards with soft shadow, bold headings, purple primary with green/orange accents, pastel pill tags), so that it looks modern and calm.
2. As an Owner, I want a narrow icon sidebar with a "PH" logo, Dashboard, Tasks, Goals, Rewards, and Settings at the bottom, each showing its name on hover, so that navigation is short and obvious.
3. As an Owner, I want "Productivity Hub" shown at the top-left of the content area, so that the app still shows its name.
4. As an Owner, I want the Activity page gone from navigation and from Goal/Task pages, so that I don't see logs I never use.
5. As an Owner, I want the Japanese-app integration settings under Settings › Integrations, so that a developer-only page is out of my way.
6. As an Owner, I want every label, button and message in English, with dates like "17 Aug 2026" and 24-hour times, so that the UI uses one language.
7. As an Owner, I want Sócc to keep speaking Vietnamese, so that its personality stays.
8. As an Owner, I want light mode only for now (no theme toggle), so that the new style is polished before a dark version is designed.

**Sócc**
9. As an Owner, I want Sócc to stand at the bottom of the icon sidebar by default, so that it never covers cards.
10. As an Owner, I want to still drag Sócc anywhere and have the position remembered, so that I control where it sits.
11. As an Owner, I want the speech bubble to open toward the free side of the screen and hide by itself after a few seconds, so that it doesn't block content for long.

**Dashboard**
12. As an Owner, I want the Dashboard to greet me with "Good morning 👋" (or afternoon/evening by local time), without a name.
13. As an Owner, I want four stat cards — Today (done / total with a bar), XP balance (with XP earned today), Level (percent to next level with a bar), Streak (current days, longest, rest days left) — so that I see my state at a glance.
14. As an Owner, I want an "XP this week" bar chart with earned and lost XP per day plus Earned / Lost / Net totals, switchable to Month, so that I see my trend and penalties.
15. As an Owner, I want a Goals card with one progress bar per active Goal, so that I see long-term progress.
16. As an Owner, I want "Today's tasks" (overdue first, then today's open tasks, then done today with XP), "Up next" (next scheduled sessions, else next deadlines) and "Recent XP" (plain sentences like "Missed: Read 20 pages −10"), so that the bottom row tells me what to do now.
17. As an Owner, I want overdue tasks reported in one place on the Dashboard (the warning line plus the top of Today's tasks), not in a separate block.

**Tasks**
18. As an Owner, I want the Board as the default Tasks view with columns To Do, In Progress, Done and Cancelled, each with a ⊕ to add a task, so that it works like the reference.
19. As an Owner, I want each task card to show a Goal-colour dot, the title, a "⋯" menu, Goal and priority pills, up to two lines of description, the session time and the deadline (red when overdue), so that cards are readable without opening them.
20. As an Owner, I want High-priority tasks drawn as dark cards with 🔥, so that my (at most 3) key tasks stand out.
21. As an Owner, I want Done and Cancelled to show today's tasks with a "View all" link, and To Do to show today's, overdue and no-deadline tasks with a link to later ones, so that the board stays short.
22. As an Owner, I want a Board/List switch at the top right, with the List view restyled the same way.
23. As an Owner, I want the task form to show only title, priority, deadline and Goal, with estimate, description and milestones under "More options", and a small "XP: 10" chip instead of the formula.
24. As an Owner, I want the task drawer and detail page to drop Contribution and the history log.

**Goals, Rewards, Settings**
25. As an Owner, I want Goal cards and the Goal page restyled, with Edit/Delete in a "⋯" menu and the Goal page showing only progress %, contributed / target, deadline, milestones and tasks.
26. As an Owner, I want the Rewards page to show Level and XP balance cards, the shop as cards, redemption history, and XP history as plain sentences with a single type filter, so that I never see "Lifetime" or "Spendable".
27. As an Owner, I want Settings split into tabs — General, Character, Working hours, Google, Integrations, Advanced — so that each screen is short.
28. As an Owner, I want Google OAuth client fields shown only while they are not configured, so that a configured app shows just "Connect" / "Disconnect".
29. As an Owner, I want missed-reason tags, Goal categories and the daily check-in under Advanced.

## Implementation Decisions

**Design tokens and base components**
- Tokens live in the Tailwind theme: colours (page background, card, ink, muted, primary purple, green, orange, red, dark card), radius (card 20px, control 12px, pill full), shadow (soft card shadow), font family.
- Font Plus Jakarta Sans bundled with the app (npm font package, no network at runtime); weights 400–800. Verify the package and its Vietnamese subset at install time (Sócc's lines are Vietnamese).
- Existing component classes (`.card`, `.btn*`, inputs, `.muted`, `.link`, `.tbl`) are restyled in place so untouched screens inherit the look; new classes for pills, stat cards and segmented control.
- Light only: the theme toggle and stored theme are removed; the document never gets the `dark` class. Existing `dark:` utilities may stay (dead) until a dark phase.
- Prototype HTML/CSS in `phase-7-prototype/` is the visual reference (values may be adjusted for accessibility contrast ≥ 4.5:1 on text).

**Shell**
- Icon rail ~84px wide replaces the resizable sidebar; items have `aria-label` and a hover tooltip. Order: Dashboard (/), Tasks, Goals, Rewards; Settings pinned at the bottom.
- Routes: `/activity` removed (redirect to `/`); `/integrations` redirects to the Settings Integrations tab. The activity API stays (used by the planning agent and for debugging).
- Header row: "Productivity Hub" text; the warning line (Phase 6) sits under it.

**Language**
- No i18n framework (single user, single language). Vietnamese strings in the web app are replaced with English in place. Mascot line files stay Vietnamese.
- Date/time formatting moves to English (en-GB style "17 Aug 2026", 24h).
- Server error `code`s are mapped to English messages in the web client; unknown codes fall back to a generic English message plus the code.
- Labels: Task, Goal, Milestone, Level, XP balance, Streak, Rest days (Freeze), Priority Low/Medium/High, To Do / In Progress / Done / Cancelled, General (the system Goal "Việc chung" is displayed as "General"; its stored name is unchanged).

**Dashboard data**
- Dashboard DTO gains: `today.total` (done today + open due today + open overdue), `upNext` (next 5 sessions from now across open Tasks; when fewer than 5, filled with next open deadlines), and recent XP items carrying the source title so the client can build sentences.
- New read endpoint for the chart: daily XP between two local dates. Per day: earned = the same rule as "XP earned today" (positive lifetime deltas plus reward reversals, floored at 0), lost = absolute sum of penalties. Week = Monday–Sunday of the current week; Month = days of the current month. Days use the Owner timezone.
- Greeting by local hour: morning < 12, afternoon < 18, evening otherwise.

**Board**
- Columns map to statuses TODO, IN_PROGRESS, COMPLETED, CANCELLED. Drag between columns keeps current behaviour and rules (Phase 2 checks).
- The date picker on the Board is removed; filtering is by column rules in story 21 plus the existing search and Goal filter.
- Card dot = Goal colour (solid, no progress). HIGH → dark card variant with 🔥. "⋯" menu: Edit, Done yesterday (only when allowed), Cancel. Clicking the card opens the drawer.
- Estimate field stays (scheduling uses it) but moves under "More options".

**Sócc**
- Position stored as left/bottom under a new storage key (old right/bottom positions are ignored once); default = bottom of the rail. Drag stays. Bubble side = towards screen centre; auto-hide after ~6 s unless hovered.

**Settings**
- Tabs with the URL hash (`#general`, `#character`, `#hours`, `#google`, `#integrations`, `#advanced`), default General. General = timezone, penalty switch. Character = Sócc on/off, picker, name. Integrations = current Integrations page content. Advanced = missed reasons, Goal categories, check-in.

## Testing Decisions

- **Seam A (server):** daily XP endpoint (earned/lost per day, timezone boundaries, undo and penalty cases, empty days = 0); dashboard `today.total` and `upNext` (sessions first, deadlines fill, cancelled/completed excluded).
- **Seam B (web):** existing component tests are updated to English labels, never deleted; new tests for rail navigation (5 items, no Activity, /activity and /integrations redirects), Board columns and card variants (HIGH dark, overdue red, View all links), task form essentials vs More options, Settings tabs by hash, Sócc default position and bubble auto-hide, XP sentence builder.
- **Guard test:** no Vietnamese-diacritic string literals in web `src` outside `mascot/lines` and the mascot line loader.
- **Seam C (E2E):** screenshot run at 1366×768 light for Dashboard, Board, Goals, Rewards, Settings; compared by eye against the prototype.

## Out of Scope

- Dark mode (later phase).
- Mobile-specific layouts beyond "does not break" at ≥ 1024px.
- Phase 3 features (quick add, recurring tasks, Week page). Phase 3 will be revised after Phase 7: its "Hôm nay" page is replaced by the Dashboard's Today's tasks, and its Vietnamese glossary becomes the English labels above.
- New charts beyond XP per day; icons beyond the five nav items and in-card glyphs.
- Cover images on task cards.

## Further Notes

- Font choice: the reference looks like Gilroy (commercial; identification Unknown). Plus Jakarta Sans is the free substitute.
- Prototype screenshots are not committed because they show CraftPix art (licence, see Phase 6).
