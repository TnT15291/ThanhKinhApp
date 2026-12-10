# Kế hoạch làm App-Firebase

> **Đã thay bằng [KE-HOACH.md](KE-HOACH.md) (11/12/2026)**, dựng trên bộ khung V3. Phần dưới đây là kế hoạch cũ theo dữ liệu V2, chỉ giữ để tham khảo.

## Cách làm

1. **Chia theo lát dọc.** Mỗi giai đoạn làm ra một phần dùng được trọn vẹn, từ dữ liệu tới màn hình, và vừa trong một buổi làm. Không làm kiểu "xong hết giao diện rồi mới nối dữ liệu".
2. **Mỗi giai đoạn có tiêu chí "xong" kiểm chứng được**: test chạy qua, hoặc một bước thử tay cụ thể có kết quả rõ ràng. Chưa đạt thì chưa sang giai đoạn sau.
3. **Chốt cấu trúc dữ liệu và quyền (rules) trước.** Đây là phần khó sửa nhất khi đã có dữ liệu thật. Xem [DATA-MODEL.md](DATA-MODEL.md).
4. **Logic nghiệp vụ nằm trong `public/js/domain.js`**, gồm tính tiền, bước hiện tại, sự cố, kiểm tra xung đột và kiểm tra dữ liệu nhập. Đây là các hàm thuần, có test chạy bằng `npm test`. Giao diện chỉ gọi các hàm này.
5. **Bản Apps Script vẫn chạy thật trong suốt quá trình.** Chỉ chuyển hẳn sang app mới khi app đủ chức năng và đã chạy song song một thời gian.
6. **Cuối mỗi giai đoạn:** commit, rồi cập nhật bảng trạng thái bên dưới.

## Các giai đoạn

| # | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| 0 | Cấu trúc dữ liệu, rules, khung PWA | `npm test` qua; trang chạy được ở máy (localhost), có manifest và service worker; test rules qua trên emulator | **Xong** (2026-12-03): `npm test` 7/7, `npm run test:rules` 6/6, `npm run test:e2e` 7/7 (mất mạng vẫn mở được app) |
| 1 | Tạo dự án Firebase, đăng nhập Google, phân quyền | Đăng nhập được trên điện thoại và máy tính; tài khoản chưa được cấp quyền bị chặn; cài được lên màn hình chính | |
| 2 | Chuyển dữ liệu từ Sheets sang Firestore (script một chiều, chạy lại được) | Số khách và tổng tiền (tổng giá trị / đã thanh toán / còn nợ) khớp với Tổng Hợp Tháng | |
| 3 | Danh sách khách (chỉ xem) | Hiển thị đủ như web hiện tại: bước hiện tại, sự cố, tiền, lọc khách tất toán, ẩn tên; mất mạng vẫn mở và xem được | |
| 4 | Chi tiết khách + sửa dữ liệu bước | Hai máy sửa **cùng ô**: máy lưu sau bị báo xung đột. Sửa **khác ô**: cả hai đều được lưu. Mỗi lần lưu có một dòng nhật ký | |
| 5 | Thêm khách mới, sửa thông tin khách, gắn link file Sheets báo giá | Tạo khách trên điện thoại thì máy tính thấy ngay; khách mới mở được file báo giá | |
| 6 | Chạy song song với Apps Script | Dùng thật vài tuần, không mất dữ liệu; chốt ngày chuyển hẳn | |
| 7 | Quản trị trong app: thêm/bớt bước, danh sách người phụ trách, cấp quyền | Admin làm được mà không cần vào Firebase Console | |

Báo cáo và thống kê để sau giai đoạn 7, khi đã rõ cần những báo cáo nào.

## Câu hỏi còn mở

- **Tổng giá trị đơn hàng lấy từ đâu?** Hiện nay ô này lấy từ ô I9 trên sheet "Bảng Chốt Báo Giá" của file khách. Có hai cách: nhập tay trong app, hoặc app đọc từ file báo giá. Cần chốt trước giai đoạn 4.
- **Trong lúc chạy song song (giai đoạn 6), đâu là nguồn chính?** Đề xuất: app mới là nguồn chính, Sheets chỉ để đối chiếu, để tránh phải đồng bộ hai chiều.
- **Hai người cùng sửa:** đã chọn kiểm tra theo từng ô như web hiện tại (xem DATA-MODEL.md).
