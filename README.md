# Simulator

Site tĩnh tổng hợp game và bài viết mới. Không có trang quản trị, không cần API key.
Mỗi giờ GitHub Actions kiểm tra nguồn. Có gì mới thì lưu vào repo và Cloudflare Pages tự deploy lại.

## Đưa lên .pages.dev (làm một lần)

1. Tạo repo mới trên GitHub và đưa toàn bộ thư mục này lên, gồm cả thư mục ẩn `.github`.
2. Vào Cloudflare, mở Workers & Pages, tạo dự án **Pages** và kết nối với repo đó.
3. Điền:
   - Project name: `simulator-id` (đây là phần đứng trước `.pages.dev`)
   - Framework preset: None
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Bấm deploy. Lần build đầu tự lấy đủ dữ liệu từ nguồn.
5. Trên GitHub, mở tab Actions, chọn "Cap nhat moi gio" và bấm Run workflow để thử ngay.

Nếu tên `simulator-id` đã có người dùng, chọn tên khác rồi sửa `siteUrl` trong `config.mjs`.

## Trang cho nước khác

Cùng một mã nguồn dựng thêm ba trang. Nội dung các trang này nhập tay, không có bộ đồng bộ hằng giờ.

| Nước | Dữ liệu | Lệnh dựng | Thư mục ra |
|---|---|---|---|
| Đài Loan | `data/tw.json` | `npm run build:tw` | `dist-tw` |
| Thái Lan | `data/th.json` | `npm run build:th` | `dist-th` |
| Nhật Bản | `data/jp.json` | `npm run build:jp` | `dist-jp` |

- Tên, địa chỉ và mã Google Analytics của từng trang: phần `sites` trong `config.mjs`.
- Chữ trên giao diện: `locales.mjs`.
- Thêm nước: thêm một mục ở cả hai file trên và một file `data/<mã>.json`.

## Thêm game và bài viết

| Trang | Game | Bài viết | Cách lên trang thật |
|---|---|---|---|
| Indonesia (`id`) | `data/own.json` | `data/own-articles.json` | đẩy lên nhánh `main`, Cloudflare tự dựng |
| Nhật, Đài Loan, Thái Lan | `games` trong `data/<mã>.json` | `articles` trong `data/<mã>.json` | dựng rồi `npx wrangler pages deploy dist-<mã> --project-name simulator-<mã> --branch main` |

- `data/content.json` do bộ đồng bộ ghi, không sửa tay. Muốn gỡ một game trong đó: thêm slug vào `hidden` trong `config.mjs`, chạy `node sync.mjs`, rồi xóa ảnh của game.
- Game: `slug`, `name`, `category` (dùng chuyên mục đã có), `play`, `developer`, `image`, `addedAt`, `excerpt`, `about` (cách đoạn bằng dòng trống), `how` (từng bước).
- Bài: `slug`, `title`, `date`, `excerpt`, `image`, `body` (mỗi phần tử một đoạn, `## ` và `### ` là tiêu đề phụ), `links` (`text`, `url`). Link `/game/<slug>/` nối bài với game, và trang game đó tự hiện bài này ở mục đọc thêm.
- Ảnh khi chia sẻ link: `static/og/<slug>.jpg` cho game, `static/og/home-<mã>.jpg` cho trang chủ và trang không có ảnh riêng, đều 1200×630. Game thiếu ảnh này thì dùng ảnh bìa, nhưng mạng xã hội hay bỏ qua ảnh webp vuông.
- Làm ảnh chia sẻ cho game mới trên trang Indonesia: `python og.py` (cần Pillow), xem trước bằng `python og.py --list`. Lịch Indonesia tự chạy lệnh này mỗi ngày.
- Game có `embed` thì chơi ngay trong trang. Chỉ dùng cho game của mình hoặc game có quyền nhúng rõ ràng.
- Dựng xong chạy `node check.mjs <mã>`: bắt trùng lặp, nội dung bị mất, chuyên mục lạ, link hỏng và mã thô.
- Đẩy dữ liệu của Nhật, Đài Loan, Thái Lan: mở đầu tin nhắn commit bằng `[CF-Pages-Skip]` để trang Indonesia không dựng lại.

## Ghi chú

- Lịch chạy của GitHub có thể trễ vài phút tới vài chục phút.
- Nếu nguồn đổi cấu trúc, bộ đồng bộ báo lỗi trong tab Actions và giữ nguyên dữ liệu cũ.
- Game tự thêm nằm ở `data/own.json`, luôn đứng đầu danh sách và không bị bộ đồng bộ ghi đè. Ảnh vuông 512×512 để trong `static/img/games`.
- Ảnh được chép về `static/img`. Lấy lại toàn bộ mô tả: `node sync.mjs --full`.
- Đổi tên và mô tả: `config.mjs`. Đổi màu: đầu file `static/style.css`.
- Chạy thử trên máy (Node 20 trở lên): `npm run build`, rồi `npx serve dist`.
