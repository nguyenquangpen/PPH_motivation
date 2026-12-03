# Sprite của Sócc

Sócc là chú cáo pixel dùng gói **Free Top-Down Hunt Animals Pixel Sprite Pack** của CraftPix.
Giấy phép CraftPix không cho phân phối lại file ảnh, nên **sprite KHÔNG được commit** (thư mục `sprites/` bị git-ignore).
Khi chưa có sprite, app dùng hình cáo tạm tự vẽ (SVG, có trong code).

## Cách cài sprite (làm một lần)

1. Tải gói tại https://craftpix.net/freebies/free-top-down-hunt-animals-pixel-sprite-pack/ và giải nén.
2. Tạo thư mục `apps/web/public/mascot/sprites/fox/`.
3. Chép các file trong `PNG/Without_shadow/Fox/` vào đó (ít nhất `Fox_Idle.png`). Tên file giữ nguyên: `Fox_Idle.png`, `Fox_Run.png`, `Fox_Hurt.png`, ...
4. Muốn dùng con khác (Cài đặt > Chung > Chọn nhân vật): làm tương tự với `hare/`, `deer/`, `boar/`, `black_grouse/` (tên thư mục viết thường). Con nào thiếu file `<Animal>_Idle.png` sẽ bị mờ trong Cài đặt.
5. Tải lại app. Không cần sửa code.

Định dạng: mỗi file là một sprite sheet, khung 32x32 px, 4 hàng = 4 hướng (xuống, lên, trái, phải), số khung = chiều rộng / 32.
Bản đóng gói (installer) tự gồm các file này nếu chúng có mặt lúc build.

Giấy phép: https://craftpix.net/file-licenses/ (đây không phải tư vấn pháp lý).
