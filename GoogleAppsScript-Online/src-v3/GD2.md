# GĐ2 – Khung giao diện

Mục tiêu (KE-HOACH.md mục 5): giao diện mới của app V3, màn Công trình đọc dữ liệu thật, tạo công trình bằng cách dán thông tin khách.

## Đã làm (08/12/2026)

| Phần | File | Nội dung |
|---|---|---|
| Trang chính | `client/Index.html`, `client/Styles.html` | Màu, chữ, khoảng cách theo bản thiết kế. Máy tính: thanh trái + thanh trên (tìm, trạng thái cập nhật, Tạo mới). Điện thoại (dưới 900px): thanh trên gọn + thanh dưới (Hôm nay, Công trình, nút +, Lịch, Thêm) |
| Lõi trình duyệt | `client/App.html` | Gọi máy chủ (tự thử lại 1 lần với lệnh chỉ đọc), kho dữ liệu + bộ đệm trong máy theo từng email, đường dẫn `?ct=&tab=` / `?man=` và nút Back, tìm nhanh Ctrl K (hoặc `/`), thông báo có Hoàn tác 8 giây, hộp thoại, trang "chưa được cấp quyền" |
| Màn Công trình | `client/ManCongTrinh.html` | Bảng tiến độ 5 cột (Tiếp nhận & đo · Báo giá & cọc · Sản xuất & vật tư · Giao & thi công · Thu tiền) và Danh sách (bảng trên máy tính, thẻ trên điện thoại). Lọc: Tất cả, Của tôi, Còn nợ, Sự cố/quá hạn, Đã xong, Lưu trữ; ô lọc chữ; sắp xếp. Sự cố và quá hạn luôn lên đầu cột |
| Trang công trình | `client/ManChiTiet.html` | Tab Tổng quan: bước hiện tại, 11 bước, thông tin khách (Gọi, Chỉ đường, Drive), tiền (giá trị, đã thu, còn nợ). Sửa thông tin (có xử lý xung đột), Xóa (có Hoàn tác), Chép link. Các tab khác hiện "GĐx" |
| Tạo công trình | `client/ManTaoMoi.html`, `domain/congTrinh.js` | Dán 6 dòng thông tin (có nhãn hoặc không, kèm số điện thoại / link Drive) → tự điền form; ô đã gõ tay không bị ghi đè. Hẹn ngày đi đo + người đi đo → bước 1 "Đã xong", bước 2 có ngày và người |
| Máy chủ | `server/CongTrinh.gs`, `server/Api.gs`, `server/Db.gs` | `khoiDong` (đọc 4 bảng một lần bằng Sheets API, bộ đệm theo phiên dữ liệu; không đổi thì không gửi lại), `chiTiet`, `taoCongTrinh`, `suaCongTrinh`, `xoaCongTrinh`, `khoiPhucCongTrinh`. `doGet` trả trang app, `?trang=kiem-tra` trả trang Kiểm tra nền tảng cũ |
| Menu | `server/CaiDat.gs` | Thêm "Mở app V3" |
| Xem thử trên máy | `kiem-thu/xem-thu.js`, `kiem-thu/xem-thu-shim.js` | `node kiem-thu/xem-thu.js` → http://localhost:8765/?email=nv@gmail.com (dữ liệu mẫu 5 công trình; `?email=xem@gmail.com`, `chu@gmail.com`, email lạ để thử quyền) |

Web App **@7**. Trang Kiểm tra nền tảng chuyển sang `…/exec?trang=kiem-tra`.

## Tiêu chí "xong khi" – kết quả

| Tiêu chí | Trên máy (giả lập + trình duyệt thật) | Trên Google |
|---|---|---|
| Tạo công trình trên điện thoại, máy tính thấy sau khi tải lại | Đạt (tạo ở trang 1, trang 2 của người khác thấy) | Chờ thử |
| Link `?ct=` mở đúng trang | Đạt | Chờ thử |
| Người chưa có quyền bị chặn | Đạt: trang chặn + máy chủ từ chối mọi lệnh đọc/ghi; vai trò Xem không thấy nút Sửa/Tạo và máy chủ từ chối nếu gọi thẳng | Chờ thử |

Đã thử thêm bằng trình duyệt (23 bước, không lỗi trang): dán tự điền, sửa gộp khi người khác sửa ô khác, xung đột khi sửa cùng ô (hiện giá trị của người kia, bấm Lưu lần nữa để giữ của mình), xóa + Hoàn tác, Ctrl K, nút Back, giao diện điện thoại.

Kiểm thử máy: `node kiem-thu/run.js` → 160 phép kiểm đạt (thêm nhóm GĐ2: phân tích chữ dán, dòng bảng tiến độ, lọc, tạo/sửa/xóa/khôi phục, quyền, doGet).

## Ghi chú kỹ thuật

- Bộ đệm máy chủ gắn với "phiên dữ liệu" (`v3:phien`), đổi sau mỗi lần ghi. Phải đọc phiên **trước** khi đọc dữ liệu, nếu không có thể lưu bản cũ dưới phiên mới.
- Trình duyệt gửi phiên đang có; máy chủ trả `khongDoi` nếu không ai ghi gì, nên tải lại rất nhẹ. Quay lại tab sau hơn 60 giây thì tự tải lại.
- Sửa thông tin gửi `version` + giá trị gốc của các ô đã sửa. Người khác sửa ô khác → gộp; sửa cùng ô → `XUNG_DOT`, form giữ chữ của bạn, ô không sửa lấy giá trị mới của họ.
- Hoàn tác "Tạo công trình" = xóa mềm; Hoàn tác "Xóa" = khôi phục. Đều qua `version`, không ghi đè nếu có người vừa sửa.
- Trang không có thẻ viewport trong HTML; máy chủ thêm bằng `addMetaTag` (Apps Script yêu cầu vậy).

## Còn để sau

- Hồ sơ & lịch sử, khôi phục công trình đã xóa từ giao diện: GĐ8.
- Sửa ngày/người/trạng thái từng bước, màn Hôm nay: GĐ3.
