# Agent handoff — personal plan in PPH, calendar colors, release flow (2026-11-28)

Read this before touching the owner's live PPH data, the Google Calendar sync, or cutting a desktop release.

## 1. Where things live

| What | Where |
|---|---|
| Installed desktop app (the real one the owner uses) | `%LOCALAPPDATA%\Programs\Personal Productivity Hub\Personal Productivity Hub.exe` |
| Live data (SQLite, WAL) | `%APPDATA%\Personal Productivity Hub\data\hub.db` (+ `secret.key`, `backups\`) |
| Local API of the running app | `http://127.0.0.1:4317/api/v1` (loopback only, no auth). Host header must be `127.0.0.1`, `localhost` or `::1` (any port) else 403. **Every POST/PUT/PATCH/DELETE needs the header `X-PPH-Client: <any non-empty value>`** else 403 (the only exempt write is the integration ingest `POST /integrations/events`, which uses an API key). Optional `Idempotency-Key`; see section 2 |
| Release clone used for builds | any fresh clone of `main`; installer lands in `apps/desktop/release/PPH-Setup-<ver>.exe` |

The installed app reads data by product name, so installing a new build over the old one keeps all data (goals, tasks, Google connection).

**Never commit `hub.db`, `secret.key` or OAuth client files** — they hold personal data and encrypted Google tokens. `client_secret_*.json` is git-ignored.

## 2. The owner's personal plan is stored in the live app

Since 2026-11-26 the owner's personal-development plan is loaded into the live app (not a test instance):

- **6 Goals** (each with icon + color, roadmap in the description): Tiếng Nhật (N3), Kênh đồ ăn (YouTube + Facebook), AI Engineering, Nghiên cứu khoa học, Kinh tế, Sức khỏe. Goals have `targetDate` only (no `startDate`) on purpose — this disables the BEHIND/NEAR_DUE nags, which would fire constantly on multi-year goals.
- **Milestones** use `LINKED_TASKS`. A milestone with zero linked tasks never completes, so link an *anchor* task (e.g. "Làm bài kiểm tra … 10/12") to stop it completing early when only prep tasks are done.
- **Reward shop**: 12 items in 4 tiers (200 / 800 / 3000 / 6000 XP), 2 of them locked by milestones. Budget rule: ≈300k VND/month of paid rewards.
- The goal descriptions are the source of truth for the weekly rhythm — read them via the API instead of relying on memory.

### Weekly planning workflow
1. Owner does the Sunday "Review tuần" task and asks Claude to plan next week.
2. Read current state: `GET /goals`, `GET /goals/:id` (milestones), `GET /tasks`, `GET /tasks/:id/sessions`.
3. **Back up first** with the SQLite online backup API (safe while the app runs):
   `sqlite3.connect(src).backup(sqlite3.connect(dst))` → `data\backups\manual-<reason>-<date>.db`, then `pragma integrity_check`.
4. Send `X-PPH-Client: weekly-plan` (any non-empty value) on every write request — without it the API answers 403. Create tasks (`POST /tasks`) + one session each (`POST /tasks/:id/sessions`, ISO with `+07:00`). Move existing ones with `PATCH /tasks/:id` and `PATCH /sessions/:id` — don't delete (keeps history).
5. Use deterministic `Idempotency-Key`s so a re-run is safe. Since the overhaul (ticket 04) **every create endpoint** honours the key: Task, work session (also `/sessions/link` and `/suggestions/apply`), Goal, Milestone, category, reward item, reason tag, integration app and mapping rule. The same key + same method/URL/body returns the original object (HTTP 201, no new row, no new Google Event). Reusing a key for a different method, URL or body returns **422 `IDEMPOTENCY_KEY_REUSED`** — change the key when the request changes. Creating an integration API key never caches its response (it contains the plaintext key). Keys are kept 30 days, then purged.

Conventions agreed with the owner:
- Fixed-time things = one task per day with a session; flexible habits = one weekly task.
- Contribution presets 10 / 50 / 100 (`<20` is a "small" task that feeds the pool instead of instant XP).
- No tasks for meals/rest/free time (they would be marked missed and penalised).
- Specific, actionable titles ("Tiếng Nhật – ngữ pháp (phần 2) + tự đặt câu"), 23:15–23:30 "Chốt ngày" task daily except the free evening.
- Missed tasks caused by re-planning: `POST /tasks/:id/missed-review` with `action: RESCHEDULE` and the exempt tag "Lịch quá tải/Assistant đề xuất sai" (no penalty). Look tag ids up in `missed_reason_tags` (no GET endpoint).
- Penalty is ON (50%, 24 h grace) — the owner wants it.

## 3. Google Calendar colors (0.2.6 / 0.2.7)

- Each pushed Event gets `colorId` = nearest of Google's 11 fixed event colors to the task's **Goal color** (hex or English name). Goal without color → stable auto color from its id; task without goal → grey (`8`). Code: `apps/server/src/modules/calendar/colors.ts`.
- Event title is prefixed with the Goal **icon** (emoji).
- 0.2.7: editing a Goal's title/icon/color emits `goal.appearance_changed`; the calendar module re-queues an UPDATE for every session of that goal's tasks.
- To force a full re-push (e.g. after a release that changes the Event body): set `calendar_mappings` rows with `status='SYNCED' AND event_id IS NOT NULL` to `pending_op='UPDATE', status='PENDING', attempts=0, next_attempt_at=NULL`, then `POST /calendar/sync`; watch `GET /calendar/status` → `pendingChanges` reaches 0.

## 4. Desktop release flow

1. Bump `apps/desktop/package.json` version, `npm ci`, `npm run dist -w apps/desktop`.
2. Back up `hub.db` (see above).
3. Stop `Personal Productivity Hub`, run `PPH-Setup-<ver>.exe /S`, start the app again, confirm the exe `ProductVersion`.
4. Wait for `127.0.0.1:4317` to answer, then re-push calendar events if the release changed them.
5. Commit the version bump to `main` (owner merges feature PRs themselves).

## 5. Gotchas

- `python -I` ignores `PYTHONIOENCODING`; call `sys.stdout.reconfigure(encoding='utf-8')` before printing Vietnamese/emoji.
- Some source files are CRLF; edit by exact single-line replacements or preserve `newline=''`.
- `git worktree` copies have no `node_modules`; use a fresh clone with `npm ci` rather than linking another checkout.
- The app being closed = API refused (curl exit 7). Ask the owner to open it; don't edit `hub.db` while relying on the API.
