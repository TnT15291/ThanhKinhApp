# Thành Kính – Bản Google Apps Script (online)

Web App V1 chạy trên nền V2.3. Đây là bản **đang dùng thật**, chạy trên máy chủ Google và cần có mạng.

## Thư mục

| Thư mục | Nội dung |
|---|---|
| `src/` | **Bản nguồn** để đẩy lên Apps Script. Chạy `clasp` trong thư mục này. |
| `ban-goc-truoc-web/` | `Code.txt`, `4QuanLyKhachHangMoRong.txt`: bản V2.3 trước khi có web. Giữ nguyên để đối chiếu. |
| `mau-excel/` | Bản xuất Excel của Bảng Tổng Hợp và File Mẫu V2.3. |

Web App nằm **trong cùng dự án Apps Script của Bảng Tổng Hợp**. Mọi lệnh gọi lại đúng các hàm Core_ của V2.3, nên vẫn giữ nguyên: khóa dùng chung, kiểm tra Note ID, nhật ký loại khách, cursor đồng bộ. Sheet "Thao tác điện thoại" và menu vẫn dùng song song.

## Các file trong `src/`

| File | Vai trò |
|---|---|
| `Code.gs` | Từ `Code.txt`. Chỉ thêm các điểm có ghi `[WEB]`: tách `thietLapNguonDriveCore_`, `kiemTraCauTrucCore_`, `caiDatDieuKhienDienThoaiCore_`; thêm menu *Cài đặt Web App (quản trị)*, *Gỡ điều khiển điện thoại*, *Nhận đồng bộ tự động về tài khoản này*; lỗi "không thấy trigger điện thoại" gợi ý lệnh Gỡ. |
| `QuanLyKhachHangMoRong.gs` | Từ `4QuanLyKhachHangMoRong.txt`. Chỉ sửa 1 điểm có ghi `[WEB]` trong `th23WriteBlock_`: Note File ID bị trống ở khối cũ được ghi bù thay vì chặn đồng bộ (Note trỏ sang File ID khác vẫn bị chặn). Hai câu báo của `th23AutoCore_` gợi ý lệnh *Nhận đồng bộ tự động về tài khoản này*. |
| `WebApi.gs` | `doGet`, phân quyền, bộ điều phối `api()`, nhật ký thao tác, các lệnh có xác nhận, bàn giao trigger (`goDieuKhienDienThoaiCore_`, `nhanDongBoTuDongCore_`). |
| `WebData.gs` | Đọc tổng quan, đọc chi tiết khách, sửa dữ liệu bước và thông tin khách có kiểm tra xung đột, thêm khách mới từ File Mẫu. |
| `Index.html`, `Styles.html`, `App.html` | Giao diện (ưu tiên điện thoại, có chế độ tối). |
| `appsscript.json` | Múi giờ Asia/Ho_Chi_Minh, cấu hình Web App. |

`src/` là bản nguồn. Hai file `.txt` trong `ban-goc-truoc-web/` được giữ nguyên làm bản trước khi có web.

## Vai trò

| Vai trò | Được làm | Quyền Drive cần chia sẻ |
|---|---|---|
| Xem | Xem tổng quan, danh sách, chi tiết khách | Xem: Bảng Tổng Hợp + thư mục khách |
| Nhân viên | + Đồng bộ, Quét khách mới, **thêm khách mới**, **sửa thông tin khách**, **sửa dữ liệu bước** | **Sửa**: Bảng Tổng Hợp + thư mục khách. **Xem**: File Mẫu |
| Quản trị | Tất cả: lệnh bảo trì, thêm/bớt bước, loại khách đã xóa, trigger 5 phút, người dùng, nguồn Drive | Sửa: như trên + File Mẫu |

Web chạy dưới quyền **người truy cập**. Vì vậy ranh giới bảo mật thật là **quyền chia sẻ trên Drive**. Vai trò trên web chỉ giới hạn nút bấm: ai có quyền Sửa trên Drive thì vẫn tự làm được mọi việc qua menu Sheet. Người chỉ được xem thì chỉ chia sẻ quyền Xem.

## Cài đặt (làm trên BẢN SAO trước)

1. Tạo bản sao Bảng Tổng Hợp và một thư mục khách thử, đúng như ghi chú trong code V2.3.
2. Đưa code lên dự án Apps Script của bản sao. Chọn một trong hai cách:
   - **Cách A – dán tay.** Mở Extensions → Apps Script.
     - Thay nội dung `Code.gs` bằng `src/Code.gs`.
     - Thay nội dung file QuanLy… bằng `src/QuanLyKhachHangMoRong.gs`.
     - Thêm 2 file Script `WebApi` và `WebData`.
     - Thêm 3 file HTML tên đúng là `Index`, `Styles`, `App` (không gõ đuôi .html).
   - **Cách B – clasp.**
     - Cài và đăng nhập: `npm i -g @google/clasp`, rồi `clasp login`.
     - **Lấy bản đang có trên mạng về trước** để sao lưu và so sánh: `clasp clone <scriptId>`, chạy trong một thư mục khác.
     - Trong thư mục `src/`, chép `.clasp.json.example` thành `.clasp.json`, điền scriptId, rồi chạy `clasp push`. Lưu ý: `push` thay **toàn bộ** file trên mạng, kể cả `appsscript.json`.
3. Tải lại Sheet. Vào menu **TỔNG HỢP CẦU THANG → Cài đặt Web App (quản trị)**. Người chạy lệnh trở thành quản trị đầu tiên.
4. Vào **Deploy → New deployment → Web app**:
   - Execute as: **User accessing the web app**
   - Who has access: **Anyone with Google account**

   Bấm Deploy rồi chép URL.
5. Mở `URL?diag=1`. Bảng chẩn đoán phải cho thấy `documentProperties`, `documentLock` và `activeSpreadsheet` đều là **true**. Nếu có mục false, dừng lại và báo cho người phát triển. Trigger 5 phút, menu và web phải dùng chung khóa này.
6. Vào **Cài đặt → Người dùng** để thêm email nhân viên. Sau đó chia sẻ Drive theo bảng vai trò ở trên.
7. Mỗi người mở URL lần đầu sẽ được Google hỏi cấp quyền. Trên điện thoại, chọn "Thêm vào màn hình chính" để dùng như một ứng dụng.

**Cập nhật code về sau:** vào Deploy → Manage deployments → ✏️ → Version: *New version*. URL không đổi.

## Danh sách kiểm thử trên bản sao

- [ ] Tổng quan: số tổng khớp hàng 1 (P1/Q1/R1), số khách khớp số khối trên Tổng Hợp Tháng.
- [ ] Chi tiết khách: 11 bước khớp vùng N5:X9 của file khách; dropdown Người phụ trách / Trạng thái đúng danh sách.
- [ ] Nhân viên sửa ngày, tiền, người, trạng thái, ghi chú của 1 bước: file khách đổi, khối trên Bảng Tổng Hợp đổi, sheet "Nhật ký Web App" có dòng ghi.
- [ ] Hai người mở cùng một khách, cả hai sửa cùng một ô: người lưu sau nhận báo **xung đột** và dữ liệu không bị ghi đè.
- [ ] Sửa thông tin khách (tên, địa chỉ…, link ảnh): C5:C10 / N11 của "Bảng Số Liệu Gốc" đổi; sheet Báo giá, Biên bản, Tài chính hiện thông tin mới; tên trên Bảng Tổng Hợp đổi. Nhập "0969…" vẫn giữ số 0 đầu.
- [ ] Thêm khách mới: file mới nằm trong Thư mục chung, đúng tên file; N12 có File ID; khối khách mới xuất hiện trên Bảng Tổng Hợp; web mở luôn chi tiết khách đó. Chạy "Quét khách hàng mới" sau đó báo không thêm khách nào (không trùng).
- [ ] Thêm khách trùng tên: web hỏi lại trước khi tạo.
- [ ] Thêm khách khi Thư mục chung/File Mẫu lỗi: báo lỗi, không để lại file thừa (nếu đã tạo thì nằm trong thùng rác).
- [ ] Bấm Đồng bộ trên web đúng lúc trigger 5 phút đang chạy: web báo "Hệ thống đang bận".
- [ ] Đồng bộ nhiều khách quá 3,5 phút: hiện nút "Chạy tiếp" và chạy tiếp đúng chỗ dừng.
- [ ] Người Xem không thấy tab Lệnh; Nhân viên không thấy tab Cài đặt; email lạ thấy màn hình "Chưa có quyền".
- [ ] Thêm/Bớt bước và Loại khách đã xóa từ web cho kết quả giống hệt khi chạy từ menu.
- [ ] Sheet "Thao tác điện thoại" vẫn hoạt động như trước.

## Bàn giao trigger

Hai trigger cài đặt chạy dưới tài khoản **người đã cài**:

- Đồng bộ 5 phút (`th23DongBoTheoLich`).
- Điều khiển điện thoại onEdit (`onEditTongHopDaCapQuyen`). Mọi lệnh bấm trên sheet "Thao tác điện thoại" chạy dưới tài khoản này, kể cả ô bật đồng bộ 5 phút.

Mỗi tài khoản chỉ thấy và xóa được trigger của mình. UID trigger được lưu trong Document Properties (`TH_V23_CLOCK_UID`, `TH_PHONE_TRIGGER_UID_V1`). Handler chỉ chạy khi `triggerUid` khớp UID đó, nên đổi UID là đủ để trigger cũ của tài khoản khác ngừng có tác dụng.

| Việc | Lệnh (menu hoặc web Hệ thống → Lệnh, Quản trị) |
|---|---|
| Chuyển đồng bộ 5 phút sang tài khoản đang dùng | *Nhận đồng bộ tự động về tài khoản này*. Tạo trigger mới trước, rồi mới đổi UID |
| Chuyển điều khiển điện thoại | Người cũ (hoặc người mới) chạy *Gỡ điều khiển điện thoại*. Lệnh xóa trigger của chính mình và xóa UID. Sau đó người mới chạy *Cài đặt điều khiển điện thoại* |

Khi bàn giao: người nhận đăng nhập tài khoản của họ, chạy hai việc trên, rồi người cũ xóa trigger còn sót trong Apps Script → Trình kích hoạt (không bắt buộc, vì trigger đó đã hết tác dụng). Tổng quan trên web cảnh báo khi đồng bộ tự động đang bật mà hơn 1 giờ chưa chạy thành công.

## Giới hạn đã biết

- Lệnh quét/đồng bộ dừng ở mốc khoảng 3,5 phút mỗi lượt (`TH23.limitMs`). Web hiện nút **Chạy tiếp** cho phần còn lại.
- Web sửa dữ liệu 11 bước (5 thông số mỗi bước) và thông tin khách (C5:C10, link N11). Ô có công thức, ô thuộc vùng gộp, hoặc kiểu dropdown đặc biệt thì sửa trên Sheet. Kích thước kính, báo giá vẫn nhập trên Sheet.
- Sửa tên khách trên web không đổi tên file trên Drive.
- Thêm khách mới: file do tài khoản người bấm tạo ra (người đó là chủ file). Danh sách đăng ký lưu trong Document Properties (giới hạn 9KB) nên chứa được khoảng 170 khách đăng ký cùng lúc; loại khách đã xong bằng "Loại bỏ & Lưu lịch sử" để giải phóng chỗ.
- Sửa từ web chỉ ghi vào **file khách** rồi đồng bộ riêng khách đó lên Bảng Tổng Hợp. Nếu bước đồng bộ lỗi, dữ liệu vẫn đã lưu ở file khách và lần đồng bộ sau sẽ cập nhật.
