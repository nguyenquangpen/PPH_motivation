# 01: CI: typecheck và test trên Windows, cố định version Node

**What to build:** Mỗi lần push lên main hoặc mở PR, GitHub Actions (Windows) tự chạy typecheck và test server/web; version Node được khai báo một chỗ. Nguồn: Phase 4 phần A.

**Blocked by:** None (can start immediately)

**Status:** done (còn: lần chạy xanh trên PR cần Owner mở PR)

- [x] Workflow chạy trên pull request và push main, runner Windows, có cache npm, không tải binary Electron
- [x] Job `test`: cài từ lockfile, typecheck, test server + web; upload báo cáo BDD làm artifact
- [x] Job `e2e` riêng (cần `test`), upload ảnh chụp; lỗi E2E không che kết quả unit test
- [x] Version Node khai báo trong `engines` và file version, README ghi rõ
- [x] Có script chạy unit-only và E2E-only; `npm test` cũ vẫn chạy
- [ ] PR thêm CI có lần chạy xanh
