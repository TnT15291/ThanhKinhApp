# ThanThangApp – Thành Kính, quản lý công trình cầu thang kính

Trả lời, viết chú thích, tên hàm và chữ giao diện bằng **tiếng Việt**. Tên hàm/biến là tiếng Việt không dấu (`luuSoDo`, `ghiBuoc`), theo cách đặt tên có sẵn.

## Thư mục nào làm gì

| Thư mục | Là gì | Được sửa? |
|---|---|---|
| `GoogleAppsScript-Online/src-v3/` | **V3, bản đang phát triển.** Dữ liệu nằm trong một file Google Sheets, Web App Apps Script | Có. Mặc định làm ở đây |
| `GoogleAppsScript-Online/src/` | V2.3, script Bảng Tổng Hợp + Web App khách đang dùng thật | Chỉ khi được yêu cầu rõ |
| `GoogleAppsScript-Online/src-v2/` | Bản thử V2 + thư viện TKLoi (`loi/`) | Chỉ khi được yêu cầu rõ. Đọc `src-v2/README.md` trước |
| `GoogleAppsScript-Online/ban-goc-truoc-web/`, `mau-excel/` | Bản gốc để đối chiếu | Không |
| `App-Firebase/` | V4 trên Firebase, theo `KE-HOACH.md` (thay `PLAN.md`). Mã đang có trong `public/` dựng theo dữ liệu V2 cũ, không dùng làm mẫu | Khi làm V4 |

Cùng một tên hàm hay màn hình có thể xuất hiện ở cả ba bản. Khi tìm mã V3, giới hạn tìm kiếm trong `src-v3/` và **bỏ qua `src-v3/app/`** (bản sinh ra từ build).

Phần còn lại của file này nói về V3. Đường dẫn tính từ `GoogleAppsScript-Online/src-v3/`.

## Kiến trúc V3

```
client/*.html ── V3.goi('lệnh', {...}) ──► server/Api.gs: api() → bảng V3_API (quyền + hàm)
     │                                          └► server/<Nhóm>.gs ─► server/Db.gs ─► Google Sheets
     └────────── domain/*.js (tính toán thuần, dùng chung cả hai phía) ──────────┘
```

- **`domain/`**: hàm thuần, không gọi dịch vụ Google, không đụng DOM. Mỗi file là một biến toàn cục `Dom…` (`DomSoDo`, `DomVatTu`…), không dùng `import`/`module.exports`. `chung.js` luôn được ghép đầu tiên. Công thức tiền, m², trừ hao, vật tư chỉ viết ở đây, không chép lại sang client hay server.
- **`server/`**: tên bảng và cột ở `Cfg.gs` (`V3_BANG`). Hàm nội bộ kết thúc bằng `_`.
- **`client/`**: JavaScript thuần, dựng DOM bằng `V3.h()`. Màn đăng ký ở `V3.MAN['…']`, tab của trang công trình ở `V3.TAB['…']`. Thứ tự nạp file ở `Index.html`.

### Muốn sửa gì thì mở file nào

| Việc | client | domain | server |
|---|---|---|---|
| Khung app, gọi máy chủ, bộ đệm, đường dẫn | `App.html` | `chung.js` | `Api.gs`, `Db.gs`, `Cfg.gs` |
| Màu, kiểu chữ, sáng/tối | `Styles.html`, `GiaoDien.html` | | |
| Hôm nay, tiến độ, thao tác trên bước | `ManHomNay`, `Buoc` | `tienDo.js` | `TienDo.gs` |
| Danh sách, tạo, trang một công trình | `ManCongTrinh`, `ManTaoMoi`, `ManChiTiet` | `congTrinh.js` | `CongTrinh.gs` |
| Số đo | `ManSoDo` | `soDo.js` | `SoDo.gs` |
| Báo giá, đặt kính, bảng kê, biên bản | `ChungTu` (chung), `ManBaoGia`, `ManDatKinh`, `ManNghiemThu` | `baoGia.js`, `chungTu.js` | `ChungTu.gs` |
| NT khối lượng, giá trị quyết toán (tab Nghiệm thu) | `QuyetToan` (màn + bản in), Excel ở `XuatFile` | `quyetToan.js` | `ChungTu.gs` |
| Xuất PDF/Excel, lưu Drive, gửi Telegram | `XuatFile` | | `Telegram.gs` |
| Vật tư, cắt sập | `ManVatTu` | `vatTu.js` | `VatTu.gs` |
| Phiếu thu, chi phí, công nợ | `ThuChi` | `congNo.js` | `ThuChi.gs` |
| Lịch thi công | `ManLich` | `lich.js` | |
| Hồ sơ, lịch sử, khôi phục phiên bản | `ManHoSo` | `hoSo.js` | `HoSo.gs` |
| Ảnh, video, tệp | `Anh` | `taiLieu.js` | `TaiLieu.gs` |
| Cài đặt, người dùng, sao lưu | `ManCaiDat` | `caiDat.js` | `CaiDatApp.gs`, `SaoLuu.gs` |
| Menu cài đặt trong file Sheets | | | `CaiDat.gs` |
| Ẩn tên khách | `App.html` | `anTen.js` | `Api.gs` |
| Nhập từ phiếu Sheets/Excel | `PhieuNhap` | `phieuNhap.js` | `PhieuNhap.gs` |
| Chuyển file khách cũ | `ManChuyen` | `chuyenDuLieu.js` | `ChuyenDuLieu.gs` |
| Hướng dẫn, góp ý, thông báo, kiểm tra dữ liệu | `VanHanh` | `vanHanh.js` | `VanHanh.gs` |

### Thêm một lệnh máy chủ
1. Viết hàm `v3…_` trong `server/`, rồi khai báo trong `V3_API` (`Api.gs`) với quyền thấp nhất cần có: `xem` < `tho` < `nhan_vien` < `quan_tri`.
2. Nếu lệnh **chỉ đọc**: thêm tên vào cả `V3_API_CHI_DOC` (`Api.gs`) và `CHI_DOC` (`client/App.html`) để được tự thử lại khi Google lỗi. **Không** thêm lệnh ghi vào đây, vì có thể ghi hai lần.
3. Nếu câu trả lời có tên khách: kiểm tra `domain/anTen.js`.
4. Thêm kiểm thử trong `kiem-thu/`.

### Quy tắc dữ liệu
- Ghi qua `dbThem_`, `dbGhi_`, `dbXoa_`. Các hàm này lo khóa, `version`, kiểm tra xung đột từng trường, `NhatKy` và bộ đệm. Nếu buộc phải ghi thẳng vào ô thì gọi `dbDaGhi_` sau đó.
- Hàm đuôi `K_` chỉ gọi khi đã giữ khóa (trong `dbGiaoDich_`).
- Xóa = đánh dấu `da_xoa`, không xóa dòng.
- Cột mới thêm vào **cuối** mảng trong `V3_BANG`. Không đổi tên, không xóa cột đã có. File dữ liệu đang chạy phải có cột mới: chạy lại menu "Cài đặt" trong file Sheets, hoặc cho mã tự thêm.
- Ô số trống là `null` (chưa xác định), khác với 0.

## Lệnh

Chạy trong `GoogleAppsScript-Online/src-v3/` (Git Bash):

```bash
npm install                                    # một lần, cài esbuild
for f in kiem-thu/run*.js; do node "$f" || echo "LỖI: $f"; done   # tất cả bộ kiểm thử
node kiem-thu/run-vattu.js                     # chạy riêng một bộ
node kiem-thu/xem-thu.js                       # xem thử: http://localhost:8765/?email=nv@gmail.com
node build.js                                  # sinh app/ (đã nén)
```

- `run.js` chỉ gồm lõi, số đo, chứng từ. Các phần khác nằm ở `run-*.js`, nên trước khi build hãy chạy hết.
- `run-phieu.js` bỏ qua phần `.xlsx` nếu không có `exceljs` (đặt `EXCELJS=<thư mục exceljs>`).
- Xem thử dùng Google giả lập (`gia-lap.js`): `?email=chu@gmail.com` là quản trị, `nv@` nhân viên, `xem@` chỉ xem. Thêm `&tre=1000` để giả mạng chậm, `--app` để chạy bản đã nén. Dữ liệu mẫu làm mới khi khởi động lại.
- Trên máy này gọi Python bằng `py`.

## Đưa lên Google

Link Web App, Script ID và mã triển khai: `GD0.md`. `app/.clasp.json` không có trong git; máy mới thì chép từ `.clasp.json.example`.

1. Kiểm thử đạt hết, đổi `phienBan` trong `server/Cfg.gs`, rồi `node build.js`.
2. So với bản đang chạy: xem số phiên bản bằng `clasp deployments`, `clasp clone <scriptId> <số phiên bản>` vào **thư mục tạm**, so với `app/`. `clasp push` thay toàn bộ file trên mạng, nên phần lạ phải hiểu rõ trước khi đẩy. Nếu `src-v3/` có việc dở của phiên khác thì build từ một bản sao sạch.
3. Trong `app/`: `clasp push`. Nếu báo "Skipping push." thì dùng `clasp push --force`.
4. `clasp deploy -i <mã triển khai> -d "mô tả"`. Luôn có `-i` để giữ nguyên link.
5. Ghi số phiên bản vào bảng trạng thái ở `KE-HOACH.md` mục 10.

Chỉ commit và push git khi người dùng yêu cầu.

## Lỗi đã gặp, đừng lặp lại

- **Không sửa trong `app/`**: `build.js` xóa và sinh lại toàn bộ.
- **Không viết chữ dạng thẻ HTML trơn trong mã client** (ví dụ `<Tab>`, hãy viết `[Tab]`): từng làm hỏng màn Cài đặt trên Google dù trên máy vẫn chạy. Build sẽ dừng nếu gặp.
- **File `.gs` và `.html` trùng tên** bị Apps Script từ chối. `build.js` tự đổi bản server thành `<Tên>May.gs`, nên tên trên Google khác tên nguồn.
- **Một lệnh gọi máy chủ chạy lâu** dễ chết với `DEADLINE_EXCEEDED`. Chia việc dài thành nhiều lệnh ngắn.
- **Tính toán nặng ở client** làm đứng trang. Vật tư chạy trong Web Worker và tìm mã theo `const DomVatTu =`, nên giữ nguyên tên này.
- **`replaceChildren(null)`** in ra chữ "null". Lọc `null` trước hoặc dùng `V3.h()`.
- **Ngày giờ**: `taoLuc` là giờ UTC, còn ngày nghiệp vụ theo giờ Việt Nam. Dùng hàm ngày trong `DomChung`, không cắt chuỗi ISO.
- **Ẩn tên khách chỉ áp dụng trên màn hình**. Bản in, PDF, Excel và tệp gửi Telegram phải giữ tên thật.

## Đọc thêm khi cần

- `KE-HOACH.md`: thiết kế, câu hỏi sếp đã chốt (mục 7), trạng thái và phiên bản (mục 10). File dài, đọc đúng mục cần.
- `DU-LIEU.md`: ý nghĩa từng bảng, từng cột. Đọc trước khi đổi cấu trúc dữ liệu.
- `GD0.md` … `GD12.md`: chi tiết từng giai đoạn.
- `TRA-LOI-CAU-HOI-CHOT.md`: quy tắc nghiệp vụ sếp đã trả lời. Điều gì chưa có ở đây thì hỏi, không tự đoán.
