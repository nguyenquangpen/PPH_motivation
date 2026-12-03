# 02: Gắn tag v* tự build installer thành bản nháp Release

**What to build:** Push tag dạng `v0.3.0` → build installer Windows và tạo bản nháp GitHub Release. Không cài hay chạy app ở đâu. Nguồn: Phase 4 phần A.

**Blocked by:** None (can start immediately)

**Status:** done (chưa chạy thật: cần tag thử)

- [x] Workflow chạy trên tag `v*`, build trên Windows
- [x] Fail nếu tag khác version của gói desktop
- [x] Installer được đính kèm bản nháp Release
- [x] Không code signing, không auto-update; tài liệu release cập nhật
