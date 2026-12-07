# GĐ0 – Chuẩn bị và kiểm tra nền tảng V3

Mục tiêu (KE-HOACH.md mục 5): dựng khung V3 riêng, rồi đo bằng số thật 4 điều quyết định cách làm của V3.

## Đã dựng (07/12/2026)

| Thứ | ID / link |
|---|---|
| Thư mục "Thành Kính V3 (TEST)" (trong thư mục TEST) | https://drive.google.com/drive/folders/1d2L6brmiJIjkNpjOx-eeHtrChYXsoOCj |
| File "Thành Kính – Dữ liệu V3 (TEST)" | https://docs.google.com/spreadsheets/d/1a22dRxsl6ugfBXhtRqCuCISEnNz8ffVPuEgLxRzk5F0/edit |
| Dự án Apps Script "Thành Kính V3 (TEST)", gắn vào file Dữ liệu | Script ID `1EPS9Qbc-xlQnm9VIyq6L8ho8gf4Qut35SEx7xbiJOpPR8MmqEUcPB1z_` |
| Web App V3 (trang Kiểm tra nền tảng) | https://script.google.com/macros/s/AKfycbxhWJcvuwKabiGClII6m0cmltHAg_evOGodGoJ796m3K3qYcPJ45gqRHM96SmfPG4-O/exec (mã triển khai `AKfycbxhWJ…`, phiên bản 1) |

Lúc mới tạo, file Dữ liệu nằm ở thư mục gốc My Drive với tên "Thành Kính V3 (TEST)". Lệnh cài đặt (bước 1 bên dưới) tự đổi tên và chuyển file vào thư mục V3.

Lệnh cài đặt tạo các phần sau, tất cả nằm trong thư mục V3:
- 11 bảng theo DU-LIEU.md. Mỗi bảng có hàng tên cột và được bảo vệ ở chế độ "chỉ cảnh báo".
- Danh mục: 11 bước, 6 trạng thái, 5 thợ.
- Tài khoản chạy lệnh trở thành quản trị đầu tiên.
- Hai thư mục "Hồ sơ V3" và "Sao lưu V3".
- File "Thành Kính – Mẫu in V3 (TEST)": bản sao của File Mẫu TEST – V2, chỉ giữ 5 sheet in, công thức đã đổi thành giá trị. Bố cục sẽ làm lại ở GĐ5. Bản sao có mang theo script của File Mẫu; không dùng menu đó.

Mã nguồn:
- `server/`, `client/`, `appsscript.json`. Lệnh `node build.js` gom chúng vào `app/` (thư mục clasp, không đưa lên git).
- Muốn dựng lại `app/` trên máy khác: chép `.clasp.json.example` thành `app/.clasp.json`.

## Bạn cần làm (khoảng 15 phút)

1. **Cài đặt:** mở file Dữ liệu V3 (link ở bảng trên) và tải lại trang. Chọn menu **THÀNH KÍNH V3 → 1. Cài đặt / kiểm tra cấu trúc**, rồi cấp quyền khi Google hỏi.
   - Nếu lần đầu chỉ hiện màn cấp quyền thì chạy lại lệnh một lần nữa.
   - Kết quả đúng: hộp báo liệt kê các bảng, thư mục, Mẫu in, rồi dòng "Xong. Người chạy: <email của bạn>".
2. **Dữ liệu thử:** chọn menu **2. Tạo dữ liệu thử 2.000 dòng**.
3. **Thử bằng tài khoản chủ file:** mở link Web App và cấp quyền. Bấm chạy **a**, **c** và **d** (cả hai cách in). Mở thử file PDF trong kết quả **d**.
4. **Thử bằng tài khoản thứ hai:**
   - Chia sẻ thư mục "Thành Kính V3 (TEST)" cho một tài khoản Gmail khác với quyền **Người chỉnh sửa**.
   - Mở link Web App bằng tài khoản đó (cửa sổ ẩn danh).
   - Chạy **a**, **b**, rồi **c**, **d** nếu muốn so tốc độ.
5. **Báo lại cho Claude.** Claude tự đọc kết quả từ sheet `_THU_KET_QUA` và điền vào bảng dưới.

## Kết quả

| Phép thử | Đạt khi | Chủ file | Tài khoản 2 | Kết luận |
|---|---|---|---|---|
| a. Danh tính | Đọc được email của cả 2 tài khoản | | | |
| b. Bảo vệ chỉ cảnh báo | Tài khoản 2 (không phải chủ) vẫn ghi được qua script | (không tính) | | |
| c. Đọc nhanh | batchGet 3 bảng × 2.000 dòng ≤ 1,5 giây; bộ đệm ≤ 0,3 giây | | | |
| d. Bản in | Chép sheet hoặc chép file + ghi + xuất PDF ≤ 8 giây; PDF đúng bố cục | | | |

Nếu phép thử không đạt thì đổi kế hoạch như sau:
- **a không đạt:** phải có cách đăng nhập riêng (mã nhân viên).
- **b không đạt:** bỏ bảo vệ, chỉ ẩn sheet và dựa vào `version`, nhật ký, sao lưu.
- **c chậm:** giảm số bảng đọc lúc mở app và dựa nhiều hơn vào bộ đệm.
- **d chậm:** in ở chế độ chạy nền, xong thì báo trên app.

## Còn lại của GĐ0

- [ ] Chạy 4 phép thử (ở trên).
- [ ] Chốt 9 câu hỏi ở KE-HOACH.md mục 7 với sếp.
- [ ] Sếp duyệt bản thiết kế: https://claude.ai/artifact/FAi22DfAWZhf8Evv39TDhE
