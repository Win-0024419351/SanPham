# Tạp Hoá 24H — Bản PWA tĩnh (chạy offline trên điện thoại)

Phiên bản **PWA (Progressive Web App)** được chuyển đổi từ `SanPham` (ASP.NET Web Forms + SQL Server) sang **HTML + Bootstrap 5 + JavaScript thuần** để có thể đẩy lên **GitHub Pages**, cài thẳng lên điện thoại Android/iPhone và **dùng được cả khi mất mạng**.

## Tính năng chính
- **Tổng quan (`index.html`):** Thống kê sản phẩm, loại hàng, hóa đơn, khách hàng; xem 6 sản phẩm mới nhất & 5 hóa đơn gần đây.
- **Quản lý sản phẩm (`products.html`):** Thêm / sửa / xóa sản phẩm, tìm kiếm, lọc theo loại, phân trang 10 dòng/trang, chụp hoặc chọn ảnh sản phẩm (tự nén & lưu vào **IndexedDB**), chọn mua tính tiền ngay trên bảng.
- **Chọn mua & Tính tiền (`cart.html`):** Giao diện lưới 2 cột trên điện thoại, lọc nhanh (`Tất cả` / `Còn hàng` / `Đã chọn`), in phiếu tạm tính, **chốt & lưu hóa đơn** (tự động trừ tồn kho), xem lịch sử hóa đơn & in lại.
- **Loại sản phẩm (`categories.html`):** Xem danh sách nhóm hàng, thêm / sửa / xóa loại hàng và lọc sản phẩm theo từng loại.
- **Sao lưu / Khôi phục:** Trong menu bên trái có nút **Sao lưu / Khôi phục** để xuất/nhập toàn bộ dữ liệu + ảnh tự tải ra file `.json`, hoặc khôi phục về 28 sản phẩm mẫu ban đầu.

## Dữ liệu mặc định
- Chuyển trực tiếp từ `TapHoaShop.sql` vào `./data/seed.json` (7 loại hàng, 28 sản phẩm, 8 khách hàng, 5 hóa đơn mẫu, 10 chi tiết đơn).
- Mọi thay đổi lưu cục bộ trong trình duyệt của từng thiết bị (**localStorage** cho dữ liệu bảng & giỏ hàng, **IndexedDB** cho ảnh upload).

## Cách đưa lên GitHub Pages
1. Tạo một repository mới trên GitHub (hoặc tạo nhánh/thư mục mới), tải toàn bộ nội dung thư mục `SanPham-PWA` này lên nhánh `main` (đảm bảo `index.html`, `manifest.webmanifest`, `sw.js` nằm ngay ở gốc repository).
2. Vào **Settings → Pages**.
3. Mục **Build and deployment** chọn **Deploy from a branch**, branch `main`, thư mục `/ (root)` → bấm **Save**.
4. Chờ khoảng 1 phút, mở đường dẫn `https://<tên-github>.github.io/<tên-repo>/` trên điện thoại.

## Cách cài thành app trên điện thoại
- **Android (Chrome):** Bấm nút **Cài app** trên thanh trên cùng hoặc menu `⋮` → **Thêm vào màn hình chính**.
- **iPhone (Safari):** Bấm nút **Chia sẻ** → **Thêm vào MH chính**.

## Lưu ý khi cập nhật code
Mỗi khi sửa file HTML / CSS / JS / `data/seed.json`, hãy tăng số phiên bản `CACHE` trong `sw.js` (ví dụ `taphoa24h-v2`) để điện thoại tải bản mới nhất.
