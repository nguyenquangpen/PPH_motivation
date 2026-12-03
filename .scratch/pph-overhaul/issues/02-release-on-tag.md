# 02: Gắn tag v* tự build installer thành bản nháp Release

**What to build:** Push tag dạng `v0.3.0` → build installer Windows và tạo bản nháp GitHub Release. Không cài hay chạy app ở đâu. Nguồn: Phase 4 phần A.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Workflow chạy trên tag `v*`, build trên Windows
- [ ] Fail nếu tag khác version của gói desktop
- [ ] Installer được đính kèm bản nháp Release
- [ ] Không code signing, không auto-update; tài liệu release cập nhật
