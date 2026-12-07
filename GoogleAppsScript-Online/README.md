# Thành Kính – Bản Google Apps Script (online)

Web App V1 chạy trên nền V2.3. Đây là bản **đang dùng thật**, chạy trên máy chủ Google và cần có mạng.

## Thư mục

| Thư mục | Nội dung |
|---|---|
| `src/` | **Bản nguồn** script của **Bảng Tổng Hợp** (kèm Web App), đẩy lên Apps Script. Chạy `clasp` trong thư mục này. |
| `src-v2/` | **Bản phát triển V2**: `bang-tong-hop/` (Bảng Tổng Hợp V2 + Web App V2, clasp), `file-mau/` (script File Mẫu bản tối ưu 05-12 + `VatTu`, dán tay, xem [mục riêng](#script-file-mẫu-đặt-hàng)), `tai-lieu/` (yêu cầu, vật tư, xlsx mẫu mới). Xem [src-v2/README.md](src-v2/README.md). |
| `src-v3/` | **Kế hoạch V3 (hướng A, 07-12-2026)**: dữ liệu trung tâm trong 1 file Sheets, file khách thành bản in xuất ra, giao diện mới. Đã xong mã GĐ1 (lõi dữ liệu) GĐ2 (khung giao diện, màn Công trình, Tạo công trình) GĐ3 (Tiến độ, màn Hôm nay) và GĐ4 (Số đo; Web App @9), GĐ0 còn vài phép thử (dự án Apps Script V3 riêng: `node kiem-thu/run.js`, `node build.js` rồi `clasp push` trong `src-v3/app/`), xem [src-v3/GD0.md](src-v3/GD0.md), [src-v3/GD1.md](src-v3/GD1.md), [src-v3/GD2.md](src-v3/GD2.md), [src-v3/GD3.md](src-v3/GD3.md), [src-v3/GD4.md](src-v3/GD4.md). Xem thử trên máy: `node kiem-thu/xem-thu.js`. Xem thêm [src-v3/KE-HOACH.md](src-v3/KE-HOACH.md), [src-v3/DU-LIEU.md](src-v3/DU-LIEU.md). |
| `ban-goc-truoc-web/Bảng tổng hợp/` | `Code.txt`, `4QuanLyKhachHangMoRong.txt`: script Bảng Tổng Hợp V2.3 trước khi có web. Giữ nguyên để đối chiếu. |
| `ban-goc-truoc-web/Mẫu đặt hàng/` | `Mã.gs.txt`, `DieuKhienDienThoai_BoSung.txt`: script File Mẫu bản 18-11-2026, trước khi tối ưu. Giữ nguyên để đối chiếu. |
| `mau-excel/` | Bản xuất Excel của Bảng Tổng Hợp và File Mẫu V2.3 ngày 28-11 (file Excel không chứa script). Bản mẫu mới hơn ở `src-v2/tai-lieu/3-file-mau-xlsx/`. |

Hai dự án Apps Script tách biệt:

| Google Sheet | Tên file trên Apps Script | Bản gốc | Bản nguồn |
|---|---|---|---|
| Bảng Tổng Hợp | `Mã`, `4QuanLyKhachHangMoRong`, `WebApi`, `WebData`, `XuatFileServer`, `Index`, `Styles`, `App`, `XuatFile` | `ban-goc-truoc-web/Bảng tổng hợp/` | `src/` (`Mã` = `Code.gs`, `4QuanLyKhachHangMoRong` = `QuanLyKhachHangMoRong.gs`) |
| File Mẫu đặt hàng (và mỗi file khách sao từ nó) | `Mã`, `DieuKhienDienThoai_BoSung`, `NangCapCongThuc` (V2), `VatTu` (mới, mới dán lên File Mẫu TEST – V2) | `ban-goc-truoc-web/Mẫu đặt hàng/` | `src-v2/file-mau/` |

Web App nằm **trong cùng dự án Apps Script của Bảng Tổng Hợp**. Mọi lệnh gọi lại đúng các hàm Core_ của V2.3, nên vẫn giữ nguyên: khóa dùng chung, kiểm tra Note ID, nhật ký loại khách, cursor đồng bộ. Sheet "Thao tác điện thoại" và menu vẫn dùng song song.

## Các file trong `src/`

| File | Vai trò |
|---|---|
| `Code.gs` | Từ `Code.txt`. Các điểm có ghi `[WEB]`: tách `thietLapNguonDriveCore_`, `kiemTraCauTrucCore_`, `caiDatDieuKhienDienThoaiCore_`; thêm menu *Cài đặt Web App (quản trị)*, *Gỡ điều khiển điện thoại*, *Nhận đồng bộ tự động về tài khoản này*; lỗi "không thấy trigger điện thoại" gợi ý lệnh Gỡ. **Thêm 1 điểm sửa logic không có nhãn `[WEB]`** trong `indexBlocks_` (tìm "Note trống"): khối có Note File ID bị trống không còn bị coi là lệch; chỉ chặn khi Note trỏ sang File ID khác. Đi cùng bản sửa `th23WriteBlock_` bên dưới. |
| `QuanLyKhachHangMoRong.gs` | Từ `4QuanLyKhachHangMoRong.txt`. Chỉ sửa 1 điểm có ghi `[WEB]` trong `th23WriteBlock_`: Note File ID bị trống ở khối cũ được ghi bù thay vì chặn đồng bộ (Note trỏ sang File ID khác vẫn bị chặn). Hai câu báo của `th23AutoCore_` gợi ý lệnh *Nhận đồng bộ tự động về tài khoản này*. |
| `WebApi.gs` | `doGet`, phân quyền, bộ điều phối `api()`, nhật ký thao tác, các lệnh có xác nhận, bàn giao trigger (`goDieuKhienDienThoaiCore_`, `nhanDongBoTuDongCore_`). |
| `WebData.gs` | Đọc tổng quan, đọc chi tiết khách, sửa dữ liệu bước và thông tin khách có kiểm tra xung đột, thêm khách mới từ File Mẫu. |
| `XuatFileServer.gs`, `XuatFile.html` | Xuất file gửi Telegram. |
| `Index.html`, `Styles.html`, `App.html` | Giao diện (ưu tiên điện thoại, có chế độ tối). |
| `appsscript.json` | Múi giờ Asia/Ho_Chi_Minh, cấu hình Web App. |

`src/` là bản nguồn. Hai file `.txt` trong `ban-goc-truoc-web/Bảng tổng hợp/` được giữ nguyên làm bản trước khi có web.

## Script File Mẫu đặt hàng

Menu **QUẢN LÝ ĐẶT KÍNH** trong File Mẫu và mỗi file khách: thêm / xóa / xóa hàng thừa **đồng bộ trên 5 sheet** (Bảng Số Liệu Gốc, Đặt Hàng Nhà Máy, Chốt Báo Giá, In Bảng Kê, Biên Bản), từ hàng 13 tới dòng TỔNG; thiết lập mức trừ K5/K6; lưu mẫu công thức dự phòng (sheet ẩn `__QLDK_MAU_NOI_BO__`). Sheet "Thao tác điện thoại" của file khách làm cùng các lệnh khi tích B6. Script này không đụng hàng 1–12 nên không ảnh hưởng tới đồng bộ của Bảng Tổng Hợp.

Bản tối ưu `src-v2/file-mau/` (05-12-2026), tìm `[TỐI ƯU 05-12]`, `[GỘP 05-12]`, `[05-12]`:

- Cách làm và kết quả giữ nguyên. Chỉ gom lệnh đọc/ghi Sheets: thêm 37 hàng còn khoảng 1/3 số lệnh gọi máy chủ.
- Phần xử lý dùng chung cho menu và điện thoại (`kiemTraBang_`, `themHangCore_`, `xoaHangCore_`, `timHangThua_`), bỏ 4 hàm chép đôi trong tệp điện thoại.
- Menu có thêm **Cài điều khiển điện thoại (mỗi file 1 lần)**. Tab điện thoại có dòng gợi ý A9.
- Điện thoại: khi đang có thao tác khác, B6 được bỏ tích và B7 báo chờ (trước đây B6 kẹt tích, không báo gì).
- Đã so sánh bản gốc và bản mới trên bảng giả lập (29 bước thêm/xóa/điện thoại/mức trừ): kết quả từng ô, công thức, định dạng, ô gộp, bộ nhớ giống hệt.

**Lưu ý khi dùng:**

- **Trigger điện thoại không đi theo khi sao chép file.** File khách mới (kể cả tạo từ web) cần mở trên máy tính và chọn *Cài điều khiển điện thoại* một lần, sau đó tích B6 trên điện thoại mới chạy.
- Mỗi file khách giữ **bản script riêng**. Sửa File Mẫu chỉ áp dụng cho file khách tạo sau đó. Muốn file cũ dùng bản mới thì dán lại từng file.
- Dán **cả hai tệp cùng lúc**: `DieuKhienDienThoai_BoSung` bản mới cần các hàm chung trong `Mã` bản mới. (`Mã` bản mới vẫn chạy được với tệp điện thoại bản cũ.)

**Cách cập nhật (làm trên bản sao File Mẫu trước):**

1. Mở File Mẫu (bản sao) → Tiện ích mở rộng → Apps Script.
2. Thay toàn bộ nội dung file `Mã` bằng `src-v2/file-mau/Mã.gs`, file `DieuKhienDienThoai_BoSung` bằng `src-v2/file-mau/DieuKhienDienThoai_BoSung.gs`. Lưu.
3. Tải lại Sheet và thử: Thêm Hàng (vài hàng giữa một tầng, và tại dòng TỔNG), Xóa Hàng, Xóa Hàng Thừa. Kiểm tra 5 sheet thẳng hàng, công thức, định dạng, ô gộp H:I và cột B, dòng TỔNG.
4. Chọn *Cài điều khiển điện thoại*, rồi thử tích B6 trên điện thoại.
5. Ổn thì làm lại bước 2 trên File Mẫu thật.

## Nâng cấp công thức File Mẫu V2.4 (`NangCapCongThuc.gs`, 06-12-2026, chỉ trên V2)

Đợt 1 của bản đối chiếu Checklist 107 yêu cầu. Lệnh menu *Nâng cấp công thức File Mẫu (V2.4)* viết lại công thức hàng dữ liệu và dòng TỔNG của 5 sheet. **Chỉ chạy trên File Mẫu trống**: Bảng Số Liệu Gốc có số đo thì lệnh từ chối, để không đè dữ liệu file khách.

- **Loại dòng tự nhận, không thêm cột** (thêm cột sẽ lệch vùng 11 bước N5:X9): kính = Rộng và Cao đều là số > 0; phụ kiện = gõ **tên** vào cột Rộng, số lượng vào SL, đơn giá ở Báo Giá (Thành tiền = SL × Đơn giá, không có m², không sang Nhà Máy); còn lại là dòng trống.
- Nhà Máy: thiếu một chiều thì để trống (hết diện tích âm); trừ theo K5/K6 (mặc định 15).
- Tổng SL chỉ đếm dòng kính đủ 2 chiều (`SUMIF(G,">0",F)`); hết `#VALUE!` ở dòng phụ kiện.
- SL: Nhà Máy, Báo Giá lấy từ Gốc; Bảng Kê, Biên Bản lấy từ Báo Giá. Ký hiệu (cột B) vẫn riêng từng sheet.
- Bảng Kê: Loại sập, Ngày lắp đặt, Lưu ý lấy từ Gốc. Biên Bản: thêm Loại sập, Ngày lắp đặt; sửa diện tích thực tế tấm đầu; thêm cột M, N "Chênh lệch" (SL, m²).
- Bảng Kê: cột Thành tiền đổi định dạng thành `#,##0`, số tròn như Báo Giá.
- **Locale vi_VN:** ở các file này, `setFormula` ghi nguyên chuỗi được đưa vào. Công thức phải dùng dấu `;`, nếu dùng `,` sẽ ra `#ERROR!`. Vì vậy mọi công thức trong script được viết bằng dấu phẩy rồi đổi qua `nccLocal_(ss)`, cùng cách với `th23LocalFormula_` ở Bảng Tổng Hợp.
- `Mã.gs`: `capNhatDongTong_` nhận cả dạng `SUMIF` khi thêm/xóa hàng, với dấu `,` hoặc `;` (bộ nhớ cũ dạng `SUM` vẫn đọc được); menu chỉ hiện *Tính vật tư* khi đã có `VatTu.gs`.

## Tính vật tư trong file khách (`VatTu.gs`, 05-12-2026; 06-12 đã dán lên File Mẫu TEST – V2, CHƯA DÁN LÊN FILE MẪU THẬT)

Đưa bộ tính vật tư MS-1.1 (`src-v2/tai-lieu/2-vat-tu/THANH_KINH_MS11_Code.txt` + bản bàn giao) vào chung file khách, thay cho file V3 riêng 10 sheet.

- **Một lệnh:** menu QUẢN LÝ ĐẶT KÍNH → *Tính vật tư*, hoặc tab Thao tác điện thoại → B2 *Tính vật tư* → tích B6 (lệnh này không cần 5 sheet đồng bộ thẳng hàng).
- **Chỉ đọc** "Bảng Chốt Báo Giá Khách Hàng", từ hàng 13 đến dòng TỔNG (bỏ "Bằng chữ", "Lưu ý" bên dưới).
- **Tự tạo và ghi lại 3 sheet** cuối file: *Kiểm Tra Vật Tư* (mục cần xác nhận ở cột E, các cờ chặn, dữ liệu đã đọc), *Đơn Đặt Vật Tư* (sửa được tồn / SL đặt / đơn giá / nhà cung cấp / dòng tự thêm, tính lại vẫn giữ), *Cắt Sập* (nhóm cây cùng sơ đồ, cắt hết từng loại số đo, chi tiết từng cây → tấm kính). Cột khóa ẩn: Kiểm Tra cột L, Đơn cột L–M; đừng xóa.
- Còn mục chặn → các sheet ghi **DỰ THẢO**. Sập sơn ngoài luôn chặn (MS-04) tới khi đổi `VT.chanSonNgoai = false`.
- Gửi Telegram: dùng *Xuất file* của web app (đã liệt kê sheet của file khách; đặt nhóm mặc định theo sheet trong Cài đặt). Bỏ phần Telegram/Drive/danh sách khách của bản MS-1.1.
- Cột Thành tiền của Đơn dùng công thức `IF`: đổi dấu theo ngôn ngữ file qua `vtLocal_` (dùng `nccLocal_` nếu file có `NangCapCongThuc`), nếu không file vi_VN sẽ báo `#ERROR!`.
- Bỏ so với MS-1.1: sheet 01 Điều khiển, 02 Danh sách khách, 06 Phôi sơn (đang khóa), 09/10 Quy tắc–Cấu hình (thành hằng số `VT`), thư mục Drive lưu trạng thái.
- Sửa lỗi của MS-1.1: đọc quá dòng TỔNG làm mọi công trình bị chặn; cờ vai trò Tr không bao giờ gỡ được; trùng `onOpen`.
- Thử trên bảng giả lập với file Đồng HP thật: 57 tấm, 108,671188 m², 168 đoạn → **44 cây** (cận dưới 43), 22 chai keo, V inox 14, 11 mục chặn; sau khi xác nhận thì hết chặn, số sửa tay được giữ. Chưa chạy trên Google Sheets thật.

**Cách dán (khi được phép):** trên bản sao File Mẫu, thêm tệp `VatTu` (dán `src-v2/file-mau/VatTu.gs`), thay `Mã` và `DieuKhienDienThoai_BoSung` bằng bản trong `src-v2/file-mau/`. Chạy *Tính vật tư* một lần để tạo 3 sheet. Chạy lại *Cài điều khiển điện thoại* hoặc *Tính vật tư* để B2 tab điện thoại có lệnh mới. File khách cũ: phải dán lại cả 3 tệp vào file đó.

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
