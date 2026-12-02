# Thành Kính – App offline (máy tính + điện thoại)

Chưa bắt đầu. Thư mục này dành cho app mới, tách hẳn khỏi bản Google Apps Script trong `../GoogleAppsScript-Online/`.

## Mục tiêu

- Chạy được khi **không có mạng**. Dữ liệu lưu ngay trên máy nên thao tác tức thì, không phải chờ 1–3 giây như Apps Script.
- Có **bản máy tính** và **bản điện thoại**.
- **Đồng bộ dữ liệu** giữa các máy khi có mạng lại.

## Cần quyết định trước khi làm

- **Nơi giữ dữ liệu chung để đồng bộ:** vẫn dùng Google Sheets, hay chuyển sang một cơ sở dữ liệu trung tâm.
- **Xử lý khi hai người cùng sửa một khách lúc offline:** ai thắng, hay báo xung đột như web hiện tại.
- **Công nghệ:** một bộ code chạy cả máy tính lẫn điện thoại (PWA hoặc Capacitor/Tauri), hay hai app riêng.
- **Phần nào cần offline:** chỉ theo dõi 11 bước và thông tin khách, hay cả báo giá và in ấn (hiện đang nằm trong file Sheets của từng khách).
