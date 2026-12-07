# GĐ3 – Tiến độ & Hôm nay

Mục tiêu (KE-HOACH.md mục 5): cập nhật từng bước của công trình, màn Hôm nay làm màn đầu, nút làm ngay có Hoàn tác, Việc của tôi, quá hạn.

## Đã làm (08/12/2026)

| Phần | File | Nội dung |
|---|---|---|
| Tính toán | `domain/tienDo.js` | `nhomHomNay` (mỗi việc vào đúng 1 nhóm: Sự cố → Quá hạn → Hôm nay → 7 ngày tới → Đang làm khác, kèm số ngày quá hạn), `sachBuoc` (kiểm tra ngày, người, trạng thái, ghi chú), `themGhiChu` (thêm dòng "08/12 Tuấn: …", giữ dòng cũ), `laNguoi` |
| Máy chủ | `server/TienDo.gs`, `server/Api.gs` | Lệnh `ghiBuoc`: ghi 4 trường của một bước có version + giá trị gốc (khác ô → gộp, cùng ô → xung đột). Bước chưa có dòng thì thêm mới. Mỗi lần ghi tính lại `buocHienTai` và `suCo` của công trình. Nhật ký ghi lý do (xong, dời ngày, báo sự cố, hoàn tác…) |
| Vai trò | `server/Api.gs`, `client/App.html` | Bậc mới: Xem 1 · **Thợ 2** · Nhân viên 3 · Quản trị 4. Thợ cập nhật được bước mình phụ trách (không đổi người phụ trách, không sửa thông tin công trình); Xem chỉ đọc |
| Thao tác bước | `client/Buoc.html` | Xong (ghi ngày hôm nay nếu bước chưa có ngày), Dời ngày (Mai / Ngày kia / +1 tuần, lý do vào ghi chú), Báo sự cố (bắt buộc ghi chuyện gì), Đã xử lý (về Đang làm hoặc Đã xong + ghi cách xử lý), hộp Sửa bước (trạng thái, ngày, người phụ trách tích chọn + người khác, ghi chú). Mọi thao tác có Hoàn tác 8 giây |
| Màn Hôm nay | `client/ManHomNay.html` | Màn đầu của app. Chào + số việc cần lo; Việc của tôi / Cả đội; 4 ô đếm (Quá hạn, Sự cố, Hôm nay, 7 ngày tới); thẻ việc có nút làm ngay; thẻ vừa Xong giữ lại mờ với nút Hoàn tác; cột bên: lịch 7 ngày, Cần thu tiền (nhân viên trở lên). Số đỏ trên mục Hôm nay = sự cố + quá hạn của tôi |
| Trang công trình | `client/ManChiTiet.html` | Bấm một bước (thanh 11 bước hoặc danh sách) để sửa; ô Bước hiện tại có Xong / Dời ngày / Báo sự cố / Đã xử lý / Sửa; ghi chú từng bước hiện đủ |
| Đường dẫn | `client/App.html` | Không tham số → Hôm nay; `?man=cong-trinh` → Công trình |

Web App **@8**.

## Tiêu chí "xong khi" – kết quả

| Tiêu chí | Kết quả trên máy |
|---|---|
| E2E-07 (trừ phần tiền): một công trình 11 bước, giao việc → cập nhật người/ngày/trạng thái → tổng hợp, có 1 sự cố, cảnh báo sự cố | Đạt (`node kiem-thu/run.js`, nhóm "GĐ3 · E2E-07"): giao đủ 11 bước, thợ phụ trách báo sự cố ở B7 → công trình có cờ sự cố, màn Công trình và Hôm nay hiện sự cố kèm ghi chú; xử lý → hết cờ; xong hết → bước hiện tại 12 |
| 2 người sửa cùng ô → báo xung đột | Đạt: phép kiểm máy chủ + trình duyệt (Tân sửa ngày B8 trong lúc Tuấn đang mở hộp sửa → hộp báo, ô ghi chú lấy bản mới của Tân, Lưu lần nữa giữ ngày của Tuấn) |

Kiểm thử máy: 189 phép kiểm đạt. Thử trình duyệt 20 bước (thợ, xem, nhân viên; Xong + Hoàn tác, Dời ngày, Báo sự cố, Đã xử lý, sửa bước, xung đột), không lỗi trang; giao diện điện thoại đã xem.

## Để sau

- "Vừa thay đổi" trên màn Hôm nay (đọc nhật ký) và Thêm/bớt bước quy trình (YC-063/064): GĐ8 Cài đặt, Hồ sơ & lịch sử.
- Phần tiền của E2E-07 (2 khoản thu, tổng tiền, còn nợ): GĐ6.
- Ẩn công nợ với vai trò Thợ (YC-091): màn Hôm nay đã ẩn "Cần thu tiền"; trang công trình làm cùng GĐ6.
