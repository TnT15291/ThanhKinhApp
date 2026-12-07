# GĐ1 – Lõi dữ liệu

Mục tiêu (KE-HOACH.md mục 5): viết phần tính toán và phần đọc/ghi dữ liệu một lần, có kiểm thử, trước khi làm giao diện.

## Đã làm (07/12/2026)

| Phần | File | Nội dung |
|---|---|---|
| Hàm chung | `domain/chung.js` | Đọc số người dùng gõ (`1.284`, `1,5`), ngày `yyyy-mm-dd` theo giờ Việt Nam, mã công trình `TK-26-031`, id ngắn cho tầng/tấm |
| Số đo | `domain/soDo.js` | m² từng tấm và tổng, kích thước nhà máy theo mức trừ (tấm → tầng → Cài đặt; Phủ bì = 0), "Cần xem lại", Dọn tấm trống, phân tích chữ dán từ Excel/Zalo, so số nghiệm thu thực tế |
| Báo giá | `domain/baoGia.js` | Đơn giá chung / ghi đè theo tầng / theo tấm, phụ kiện, chiết khấu, VAT, làm tròn, bằng chữ, so khác biệt với bản đã chốt |
| Tiến độ | `domain/tienDo.js` | Bước hiện tại, sự cố, danh sách việc, quá hạn, các nhóm của màn Hôm nay, lọc theo người. Giữ nguyên quy tắc của Web V2 |
| Công nợ | `domain/congNo.js` | Đã thu, còn nợ, "chưa xác định" khác 0, chi phí theo loại, lợi nhuận gộp, tiền theo bước, tổng hợp theo kỳ |
| Đọc/ghi | `server/Db.gs` | Đọc bảng theo tên cột, đổi kiểu (số/đúng-sai/JSON), thêm, sửa có `version`, gộp hoặc báo xung đột theo từng trường, nhật ký, xóa mềm, chia ô JSON dài sang `json2`, cấp mã công trình |
| Vai trò | `server/Api.gs` | Bảng NguoiDung: Xem / Thợ / Nhân viên / Quản trị. Mỗi lệnh khai báo quyền tối thiểu. Lỗi xung đột trả về mã `XUNG_DOT`, chi tiết từng trường và bản mới nhất |
| Kiểm thử | `kiem-thu/run.js`, `kiem-thu/gia-lap.js` | 114 phép kiểm, Google giả lập trong bộ nhớ |

`domain/` được `build.js` ghép thành `Domain.gs` (máy chủ) và `DomainJs.html` (trình duyệt, dùng từ GĐ2).
Web App @6 chứa mã này. Trang Kiểm tra nền tảng vẫn chạy như cũ.

## Tiêu chí "xong khi" – kết quả

| Tiêu chí | Kết quả |
|---|---|
| Đồng HP ra 57 tấm, 108,671188 m², 78.046.340 đ | Đạt. Từng dòng m²/tấm và thành tiền khớp cột E, I của file; tổng chưa làm tròn 78.046.340,02 như file |
| Nhà máy T1 1284×1823 → 1269×1808 | Đạt |
| Phủ bì giữ nguyên | Đạt (Tr1 1300×1475) |
| Phụ kiện không vào SL | Đạt (V inox SL 14 không cộng vào 57 tấm) |
| Thiếu chiều không ra m² âm | Đạt. Thiếu chiều, số âm, 1×1, trừ ra âm, thiếu SL đều vào "Cần xem lại" |
| Hai lần ghi cùng trường → xung đột; khác trường → gộp | Đạt. Xung đột thì không ghi gì và không thêm nhật ký |

Chạy lại: `node kiem-thu/run.js` (trong `src-v3/`). Phải ra "0 lỗi" trước mỗi lần build.

## Chọn tạm cho các câu hỏi chưa chốt (KE-HOACH mục 7)

Code làm sao để đổi được khi sếp trả lời, không phải viết lại:

| Câu | Đang chọn tạm | Đổi thế nào |
|---|---|---|
| 1. Làm tròn | Chỉ làm tròn tổng (ra đúng 78.046.340 như file) | `dieuChinh.lamTron = 'dong'` để làm tròn từng dòng |
| 2. Đơn giá | Một giá chung, ghi đè theo tầng, ghi đè theo tấm | "Mỗi tầng một giá" = ghi đè tất cả các tầng, không cần sửa code |
| 3. Tiền liên quan → phiếu thu | Phiếu thu (bảng ThanhToan), gắn bước tùy chọn; `DomCongNo.theoBuoc` cộng lại theo bước | |
| 4. Mã công trình | `TK-26-031` | Tham số `tienTo` của `DomChung.maCongTrinh` |
| 9. Dòng không ký hiệu sau nhóm Phủ bì | Thuộc nhóm Phủ bì (như cách trừ của Bảng Đặt Hàng Nhà Máy: hàng 55–69 không trừ) | Chỉ ảnh hưởng bộ chuyển dữ liệu (GĐ9) |

Câu 5–8 không ảnh hưởng GĐ1.

## Ghi chú kỹ thuật

- Ô trong file Dữ liệu lưu dạng chữ. Db ghi số bằng `String(n)` và đọc lại bằng `Number`, không dùng hàm đọc số người dùng gõ. Nếu dùng hàm đó, "1.284" (m²) sẽ bị đọc thành 1284.
- Quá hạn giữ quy tắc V2: chỉ bước "Chưa làm" có ngày trước hôm nay. Bước "Đang làm" có ngày cũ không tính là quá hạn.
- Sửa mà không gửi giá trị gốc, trong khi version đã đổi, thì coi là xung đột. Như vậy không bao giờ ghi đè mà không biết.
- Hàm `...K_` trong Db phải chạy trong `dbGiaoDich_`. Các hàm còn lại tự lấy khóa.
