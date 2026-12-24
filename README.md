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

## Ghi chú

- Lịch chạy của GitHub có thể trễ vài phút tới vài chục phút.
- Nếu nguồn đổi cấu trúc, bộ đồng bộ báo lỗi trong tab Actions và giữ nguyên dữ liệu cũ.
- Game tự thêm nằm ở `data/own.json`, luôn đứng đầu danh sách và không bị bộ đồng bộ ghi đè. Ảnh vuông 512×512 để trong `static/img/games`.
- Ảnh được chép về `static/img`. Lấy lại toàn bộ mô tả: `node sync.mjs --full`.
- Đổi tên và mô tả: `config.mjs`. Đổi màu: đầu file `static/style.css`.
- Chạy thử trên máy (Node 20 trở lên): `npm run build`, rồi `npx serve dist`.
