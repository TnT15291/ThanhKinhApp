# Thành Kính V3 – Kế hoạch (hướng A: dữ liệu trung tâm trên Google)

Ngày lập: 07/12/2026. Bản thiết kế giao diện (bấm thử được): https://claude.ai/artifact/FAi22DfAWZhf8Evv39TDhE
Cấu trúc dữ liệu: [DU-LIEU.md](DU-LIEU.md).

## 1. Một câu tóm tắt

Vẫn chạy trên Google (Sheets + Apps Script), nhưng **dữ liệu nằm ở một file trung tâm** chứ không rải ở ~170 file khách.
File khách và 5 biểu mẫu trở thành **bản in xuất ra một chiều**, tính từ dữ liệu.
Giao diện được làm lại từ đầu, lấy **việc cần làm** và **từng công trình** làm trung tâm.

Hướng B (app riêng, Firebase) để sau. V3 cố ý chọn cấu trúc dữ liệu (công trình → tầng → tấm, bước, phiếu thu) giống B, để sau này chuyển chỉ là đổi chỗ lưu.

## 2. So với bản hiện tại (V2.3 + Web V2)

| | Bản hiện tại | V3 |
|---|---|---|
| Dữ liệu gốc | Mỗi khách 1 file Sheets (Bảng Số Liệu Gốc + 5 sheet) | 1 file "Thành Kính – Dữ liệu V3", mỗi loại dữ liệu 1 bảng |
| Bảng Tổng Hợp | Chép từ file khách sang bằng Quét/Đồng bộ, trigger 5 phút | **Bỏ.** App đọc thẳng dữ liệu trung tâm, không cần đồng bộ |
| 5 biểu mẫu | 5 sheet liên kết bằng công thức, thêm/xóa hàng phải đồng bộ 5 sheet | Tính từ số đo khi in. Không còn "đồng bộ 5 sheet" |
| Trừ hao | Theo vị trí hàng (vùng T1–T7 trừ 15, Tr không trừ) | Theo **kiểu lắp của tầng**, sửa được từng tấm |
| Phụ kiện | Gõ chữ vào cột Rộng, dễ lỗi `#VALUE!`, cộng nhầm SL | Danh sách riêng, không bao giờ cộng vào số tấm/m² |
| Sửa báo giá độc lập | Sửa tay trên sheet, dễ lệch | Lớp điều chỉnh riêng + **phiên bản chốt** + báo khác biệt |
| Tiền | "Tiền liên quan" ghi vào ô của bước | **Phiếu thu** (ngày, số tiền, gắn bước), chi phí, giá vốn |
| Script | 2 dự án + 1 bản script trong mỗi file khách + thư viện TKLoi | **1 dự án** duy nhất |
| Giới hạn | ~170 khách (danh sách 9KB) | Hàng chục nghìn dòng; lưu trữ theo năm |
| Giao diện | Tab Tổng quan (số liệu), danh sách, tấm trượt chi tiết | Hôm nay (việc) · Công trình (bảng tiến độ) · trang công trình có tab · Lịch · Thu chi · Cài đặt |
| Điện thoại | Tab "Thao tác điện thoại" tích ô B6 + web | Web điện thoại có màn riêng cho hiện trường: việc, xong/dời/sự cố, nhập số đo, ghi thu |

**Bỏ hẳn trong V3:** Quét khách mới, Đồng bộ toàn bộ, trigger 5 phút, điều khiển điện thoại, Note File ID, registry, thêm/bớt cột bước, bộ thêm/xóa hàng 5 sheet (TKLoi), NangCapCongThuc, script trong file khách.

**Mang sang V3 (viết lại cho dữ liệu mới, giữ cách làm đã kiểm chứng):**
- Phân quyền viewer/staff/admin, nhật ký, kiểm tra xung đột từng ô.
- Gửi Telegram (XuatFileServer: nhóm, nhóm mặc định theo biểu mẫu, PDF, ảnh từng trang bằng pdf.js).
- Bộ tính vật tư và cắt sập (`loi/VatTu.gs`).
- Bộ lọc công việc: Đã/Đang/Sắp thực hiện, quá hạn, "Việc của tôi".
- Bộ dữ liệu thử Đồng HP.

## 3. Kiến trúc

```
Thành Kính – Dữ liệu V3 (Google Sheets)        Thành Kính – Mẫu in V3 (Google Sheets)
  bảng CongTrinh, SoDo, Buoc, ThanhToan,          sheet BaoGia, NhaMay, BangKe, BienBan,
  ChiPhi, ChungTu, VatTu, DanhMuc,                VatTu, CatSap (định dạng như file mẫu cũ)
  NguoiDung, NhatKy, CauHinh                               │ chép → điền số → xuất PDF/Excel
        ▲  ▲                                                ▼
        │  └─ Apps Script "Thành Kính V3" (gắn vào file Dữ liệu) ── Thư mục "Hồ sơ V3/<mã CT>/"
        │       Db · Domain · Api · InAn · VatTu · Telegram · SaoLuu       (PDF, xlsx, bản Sheets)
        │
   Web App V3 (HtmlService) ── máy tính + điện thoại
```

### 3.1 Lưu dữ liệu
- **Một bảng = một sheet.** Hàng 1 là tên cột (tiếng Việt không dấu). Mỗi bản ghi có `id`, `version`, `capNhatLuc`, `capNhatBoi`.
- **Số đo của một công trình nằm trong một ô JSON** của bảng `SoDo`, gồm tầng, tấm và phụ kiện. Một lần lưu chỉ ghi 1 dòng, không xé lẻ. Một ô chứa được 50.000 ký tự, đủ cho khoảng 600 tấm. Quá 45.000 ký tự thì chia sang cột `json2`.
- Bảng nhỏ, đọc nhiều (`CongTrinh`, `Buoc`, `ThanhToan`) để dạng hàng/cột đọc được bằng mắt. Mở file Dữ liệu vẫn xem, lọc, xuất được.
- Mã công trình: `TK-26-031` (năm + số thứ tự, cấp dưới khóa). Mỗi tấm có `id` ngắn, cố định, không đổi khi sắp xếp (YC-026).

### 3.2 Đọc nhanh
- Màn Hôm nay và Công trình chỉ cần `CongTrinh` + `Buoc` + `ThanhToan`. Server đọc 3 bảng trong **1 lần gọi** `Sheets.Spreadsheets.Values.batchGet`.
- Kết quả được giữ trong `CacheService`: chia nhiều khóa, mỗi khóa dưới 100KB, bỏ ngay khi có lần ghi.
- Trình duyệt giữ bản gần nhất trong `localStorage` (cách đang làm ở V2) nên mở app là có dữ liệu ngay.
- Số đo, báo giá, chứng từ chỉ tải khi mở một công trình.
- Mục tiêu: mở app dưới 1 giây khi đã có bản lưu, dưới 3 giây khi chưa có; lưu một thay đổi dưới 1,5 giây.

### 3.3 Ghi an toàn
- Mọi lần ghi đi qua `Db.ghi_(bang, id, thayDoi, versionCu)`:
  1. Giữ `LockService.getScriptLock()`. Lần ghi ngắn nên chỉ giữ vài trăm ms.
  2. Đọc lại dòng, so `version`. Nếu khác thì so **từng trường đã sửa** như V2: trùng trường thì báo xung đột, khác trường thì gộp.
  3. Ghi, tăng `version`, thêm 1 dòng `NhatKy` (trước/sau).
- Không còn khóa theo file khách hay khóa Bảng Tổng Hợp. Hai người sửa hai công trình không chờ nhau quá vài trăm ms.

### 3.4 Quyền và tài khoản (cần thử ở GĐ0)
- Web App chạy **dưới quyền người truy cập** (giống bây giờ). Chạy dưới quyền chủ file thì với tài khoản Gmail thường, `Session.getActiveUser()` trả về rỗng, nên app không biết ai đang dùng.
- Hệ quả: nhân viên cần quyền **Sửa** file Dữ liệu. Cách giảm rủi ro người dùng sửa tay:
  - Sheet dữ liệu bị ẩn và bảo vệ chế độ "chỉ cảnh báo".
  - Mỗi dòng có `version` và nhật ký.
  - Sao lưu tự động mỗi ngày (mục 3.6).
  - Mẫu in và thư mục hồ sơ chỉ chia sẻ quyền Xem.
- Vai trò trong app: Xem / Nhân viên / Quản trị, cộng thêm "Thợ" (chỉ thấy việc và công trình được giao, YC-091), sau GĐ8.

### 3.5 Bản in (thay 5 sheet liên kết)
- File "Mẫu in V3" giữ đúng bố cục và định dạng các sheet đang dùng: đầu trang công ty, 6 dòng thông tin, bảng, TỔNG, bằng chữ, chữ ký.
- Khi in, server làm lần lượt:
  1. Chép sheet mẫu sang một file tạm.
  2. Ghi toàn bộ giá trị bằng 1 lần `setValues`, chỉ giá trị, không công thức. Nhờ vậy hết lỗi dấu `,`/`;` theo ngôn ngữ file.
  3. Xuất PDF hoặc xlsx bằng đường xuất đang dùng ở `xfExport_`.
  4. Lưu vào thư mục hồ sơ công trình.
- **"Mở bản Google Sheets":** giữ lại file tạm cho người quen Sheet chỉnh tay. Bản này chỉ xuất ra một chiều, sửa trên đó không quay về dữ liệu.
- **Chốt chứng từ** (YC-056): lưu ảnh chụp JSON vào bảng `ChungTu` cùng PDF. Chứng từ đã chốt luôn in lại đúng như lúc chốt.

### 3.6 Sao lưu và khôi phục (YC-027, 039, 098, E2E-10)
- Trigger mỗi ngày 23:00, chạy dưới tài khoản quản trị: chép file Dữ liệu vào thư mục "Sao lưu V3". Giữ 30 bản ngày và 12 bản tháng.
- Lịch sử từng công trình lấy từ `NhatKy`. Màn "Hồ sơ & lịch sử" cho xem và **khôi phục một công trình về một phiên bản**. Khôi phục cũng ghi nhật ký, nên hoàn tác được.
- Xóa công trình chỉ là chuyển `trangThai` sang "Đã xóa", ẩn khỏi danh sách và khôi phục được.

### 3.7 Mã nguồn

```
src-v3/
  domain/          hàm thuần, dùng chung server + trình duyệt, có test Node
    soDo.js        tầng/tấm: m², nhà máy (trừ hao), kiểm tra số, dọn tấm trống, phân tích chuỗi dán
    baoGia.js      đơn giá, phụ kiện, chiết khấu, VAT, làm tròn, bằng chữ, so khác biệt với bản chốt
    tienDo.js      bước hiện tại, quá hạn, Hôm nay, lọc việc (chuyển từ App.html V2)
    congNo.js      đã thu, còn nợ, tất toán, giá vốn, lợi nhuận
  server/          Apps Script: Db.gs, Api.gs (phân quyền, nhật ký), InAn.gs, VatTu.gs, Telegram.gs, SaoLuu.gs, ChuyenDuLieu.gs
  client/          Index.html, Styles.html (token màu/chữ), App.html (router, store, cache), Views-*.html
  kiem-thu/        test Node domain + Db giả lập; Playwright giao diện trên server mock
  build.js         ghép domain/*.js thành Domain.gs và DomainJs.html, rồi đưa vào thư mục clasp
  app/             thư mục clasp (sinh ra từ build, không sửa tay)
```

- Lõi tính toán **chỉ viết một lần** (`domain/`), dùng cho cả server (lưu, in) và trình duyệt (tính ngay khi gõ). Đây là cách giữ "nhập một lần" mà không còn công thức Sheets.
- Giao diện viết JavaScript thuần như hiện tại, chia nhiều file theo màn hình. (Câu hỏi 8: có thể dùng Preact + htm qua CDN cho gọn.)

## 4. Thiết kế giao diện và trải nghiệm

Bản thiết kế có 7 màn bấm thử được (link ở đầu). Nguyên tắc:

1. **Mở vào việc, không mở vào số liệu.** Màn đầu là "Hôm nay": quá hạn, hôm nay, 7 ngày tới, cần thu tiền. Mỗi việc có nút làm ngay (Xong, Dời ngày, Báo sự cố, Ghi phiếu thu), không phải mở form.
2. **Một công trình = một trang** có địa chỉ riêng (`?ct=TK-26-031&tab=so-do`), gửi link cho nhau được. Các tab: Tổng quan · Số đo · Báo giá · Đặt kính · Vật tư · Nghiệm thu · Thu chi · Hồ sơ & lịch sử. Thanh tiến độ 11 bước luôn ở đầu trang.
3. **Nhập một lần.** Số đo chỉ nhập ở tab Số đo. Các tab khác hiện kết quả tính từ số đo và chỉ cho sửa phần của riêng tab đó (giá, ghi chú nhà máy, số nghiệm thu thực tế).
4. **Chốt và phiên bản** thay cho "đừng sửa sheet này". Sửa số đo sau khi chốt thì app báo khác biệt và đề nghị chốt bản mới.
5. **Máy tính cho văn phòng, điện thoại cho hiện trường.**
   - Máy tính: bảng nhập dạng lưới (Enter xuống dòng, Tab sang ô, dán nhiều dòng từ Excel/Zalo), bảng tiến độ, xem trước A4.
   - Điện thoại: thẻ việc to, nhập số đo từng tấm với ô số lớn, "Lặp tấm trước", nhập được khi mất sóng.
6. **Lưu tự động, hoàn tác thay cho hỏi lại.**
   - Sửa một ô thì lưu sau khoảng 1 giây và hiện "Đã lưu".
   - Thao tác đảo ngược được (Xong, Dời ngày, xóa tấm) có nút Hoàn tác trong 8 giây.
   - Chỉ hỏi xác nhận khi xóa công trình, khôi phục phiên bản, hoặc gửi ra ngoài (Telegram).
7. **Trạng thái có chữ, không chỉ màu.** Xanh kính = Đã xong, hổ phách = Đang làm/Đang chờ, đỏ = Sự cố/Quá hạn, xám = Chưa làm. Chữ đạt tương phản 4.5:1; vùng bấm từ 44px.

### 4.1 Điều hướng
- Máy tính: thanh trái màu xanh kính đậm gồm Hôm nay · Công trình · Lịch thi công · Thu chi · Cài đặt. Ô tìm kiếm chung (Ctrl K) tìm theo tên, địa chỉ, số điện thoại, mã. Nút "Tạo mới".
- Điện thoại: thanh dưới gồm Hôm nay · Công trình · [+] · Lịch · Thêm. Nút [+] mở: Công trình mới, Nhập số đo, Ghi phiếu thu, Báo sự cố.

### 4.2 Danh sách màn hình
| Màn | Nội dung chính | Thay cho |
|---|---|---|
| Hôm nay | Đếm quá hạn/hôm nay/7 ngày/cần thu; danh sách việc theo nhóm, nút làm ngay; lịch tuần; cần thu tiền; vừa thay đổi. Chọn "Việc của tôi / Cả đội" | Tổng quan + Công việc |
| Công trình | 2 kiểu xem: **Bảng tiến độ** (5 cột giai đoạn: Tiếp nhận & đo · Báo giá & cọc · Sản xuất & vật tư · Giao & thi công · Thu tiền) và **Danh sách** (bảng, sắp xếp). Lọc: Của tôi, Còn nợ, Sự cố/quá hạn, đã xong, lưu trữ | Khách hàng + Bảng TH |
| CT · Tổng quan | Thông tin khách (gọi, chỉ đường), bước hiện tại, tiến độ 11 bước (5 trường mỗi bước), tóm tắt tiền, các bản in, việc tiếp theo | Chi tiết khách |
| CT · Số đo | Tầng là thẻ: tên, kiểu lắp (Lọt khung −15 / Phủ bì / tùy chỉnh rộng–cao), lưới tấm (ký hiệu, rộng, cao, SL, m², → kích thước nhà máy). Phụ kiện riêng. Ô tổng; "Cần xem lại" (thiếu chiều, số lạ, tấm 1×1, trùng); Dán từ Excel/Zalo; Dọn tấm trống | Bảng Số Liệu Gốc + menu thêm/xóa hàng |
| CT · Báo giá | Đơn giá theo loại kính (ghi đè theo tầng hoặc theo tấm), phụ kiện, chiết khấu, VAT; xem trước A4; Chốt vN; khác biệt; PDF/Excel/Telegram/bản Sheets | Bảng Chốt Báo Giá |
| CT · Đặt kính | Kích thước nhà máy tự tính, ghi chú từng tấm, giá nhập/m² → tiền hàng nhập; trạng thái đơn (nháp/đã gửi/đã nhận); "Cảnh báo trước khi đặt" (YC-057) | Bảng Đặt Hàng Nhà Máy |
| CT · Vật tư | Bộ tính vật tư: mục cần xác nhận, đơn vật tư (sửa SL/giá/nhà cung cấp, giữ khi tính lại), sơ đồ cắt cho thợ | 3 sheet vật tư |
| CT · Nghiệm thu | Bảng kê (lấy từ báo giá đã chốt); Biên bản: nhập kích thước/SL thực tế từng tấm, chênh lệch tự tính, ô chữ ký | In Bảng Kê + Biên Bản |
| CT · Thu chi | Phiếu thu (gắn bước), công nợ; chi phí: kính nhập (từ Đặt kính), vật tư (từ Vật tư), nhân công, chi phí khác → lợi nhuận gộp | Tài chính + "Tiền liên quan" |
| CT · Hồ sơ & lịch sử | Link Drive ảnh/video, các file đã xuất, chứng từ đã chốt, nhật ký, khôi phục phiên bản | Nhật ký Web App |
| Lịch thi công | Tháng/tuần: đo, giao kính, lắp, hẹn thu tiền; lọc theo thợ | (mới) |
| Thu chi | Theo kỳ: đã thu, phải thu, nợ quá hạn, giá vốn, lãi gộp; danh sách nợ; theo tháng (YC-071, 075) | Tổng quan tiền |
| Cài đặt | Danh mục (loại kính + đơn giá mặc định, loại sập, màu sơn, phụ kiện thường dùng + giá, nhà cung cấp); Quy trình (thêm/sửa/sắp xếp bước, đánh dấu bước thu tiền); Đội thợ; Người dùng & vai trò; Telegram; Thông tin công ty trên bản in; Sao lưu; Nhật ký | Hệ thống (Lệnh + Cài đặt) |

### 4.3 Hệ thống thiết kế
- **Làm lại 08/12/2026 bằng ui-ux-pro-max** (nhóm "Construction/Architecture", kiểu Swiss/tối giản): xám công nghiệp + cam an toàn. Token ở đầu `client/Styles.html`; tên class không đổi nên JS không phải sửa.
- **Màu theo nghĩa:** nền `#F1F5F9`, bề mặt `#FFFFFF`, viền `#E2E8F0`, chữ `#0F172A` / `#475569`. Thanh điều hướng `#0F172A`, điểm nhấn logo/mục đang chọn `#F97316`. Hành động chính (nút, focus, tab đang mở) cam đậm `#C2410C` (chữ trắng đạt 5,2:1). Xong = xanh lá `#15803D`; đang làm = xanh dương `#1D4ED8`; tiền / hôm nay / lưu ý = hổ phách `#92400E` trên `#FEF3C7`; sự cố, quá hạn = `#B91C1C` trên `#FEE7E7`. Có chế độ tối, làm ở GĐ8.
- **Chữ:** Fira Sans (nội dung, tiêu đề, tiền và số đếm dùng chữ số đều cột), Fira Code (mã TK-…, ô nhập số đo, nhãn nhỏ viết hoa), đều có tiếng Việt.
- **Hình khối:** bo góc 6–10px, bóng nhẹ 3 mức, viền trái màu cho khối trạng thái (bước hiện tại, sự cố, cần xem lại), chuyển động 160ms và tắt khi máy bật "giảm chuyển động". Điện thoại: thanh trên tối, thanh dưới có vạch cam ở mục đang mở, hộp thoại trượt từ dưới lên.
- **Thành phần:** nút (chính/phụ/nguy hiểm), nhóm chọn (segmented), chip lọc, thẻ việc, thẻ tầng + lưới số, thanh tiến độ 11 đoạn, khung xem trước A4, hộp "cần xem lại", thông báo có Hoàn tác, ô ngày (giữ lịch tự viết của V2).

## 5. Lộ trình

Mỗi giai đoạn làm ra phần dùng được từ dữ liệu tới màn hình, có tiêu chí "xong" kiểm chứng được. Làm trên **bản test V3 riêng**, không đụng `src/` (bản thật) hay `src-v2/`.
Cỡ việc: S ≈ 1–2 buổi, M ≈ 3–5 buổi, L ≈ 6–10 buổi.

| GĐ | Việc | Xong khi | Cỡ |
|---|---|---|---|
| **0. Chuẩn bị & thử nhanh** | Chốt các câu hỏi ở mục 7 với sếp. Tạo file Dữ liệu V3 test, file Mẫu in V3, dự án Apps Script V3, thư mục Hồ sơ/Sao lưu, `src-v3/` + clasp. Thử nhanh: (a) `getActiveUser` khi chạy dưới quyền người truy cập với 2 tài khoản Gmail; (b) bảo vệ "chỉ cảnh báo" không chặn script; (c) `batchGet` 3 bảng × 2.000 dòng; (d) chép Mẫu in + ghi + xuất PDF mất bao lâu | Có số đo thời gian thật cho (c) và (d), (a) và (b) có kết quả; sếp duyệt bản thiết kế | S |
| **1. Lõi dữ liệu** | `domain/` (soDo, baoGia, tienDo, congNo) + `Db.gs` (đọc bảng, ghi có version, xung đột từng trường, nhật ký, khóa) + `Api.gs` (vai trò) | Test Node qua: Đồng HP ra **57 tấm, 108,671188 m², 78.046.340 đ**; nhà máy T1 1284×1823 → 1269×1808; phủ bì giữ nguyên; phụ kiện không vào SL; thiếu chiều không ra m² âm; hai lần ghi cùng trường → xung đột, khác trường → gộp | M |
| **2. Khung giao diện** | Index/Styles/App mới: token, thanh trái + thanh dưới, router `?ct=&tab=`, store + bộ đệm, tìm kiếm Ctrl K, thông báo Hoàn tác. Màn **Công trình** (bảng tiến độ + danh sách) đọc dữ liệu thật; **Tạo công trình** (dán 6 dòng thông tin một lần) | Tạo công trình trên điện thoại thì máy tính thấy sau khi tải lại; link `?ct=` mở đúng trang; người chưa có quyền bị chặn | M |
| **3. Tiến độ & Hôm nay** | Tab Tổng quan của công trình; sửa 5 trường của bước; nút Xong/Dời/Sự cố có Hoàn tác; màn **Hôm nay** (máy tính + điện thoại); Việc của tôi; quá hạn | E2E-07 đạt (trừ phần tiền); 2 người sửa cùng ô → báo xung đột | M |
| **4. Số đo** | Lưới số đo theo tầng (máy tính), nhập từng tấm (điện thoại), dán nhiều dòng (`1284x1823x2`, cột tab từ Excel), kiểu lắp + mức trừ theo tầng/tấm, phụ kiện, "Cần xem lại", dọn tấm trống, lưu tự động, hàng đợi khi mất mạng | E2E-01 (phần nhập), 02, 03, 04, 05, 09 đạt trên dữ liệu V3; nhập 60 tấm bằng bàn phím không cần chuột | L |
| **5. Bản in & chứng từ** | Mẫu in V3 (6 sheet); `InAn.gs`; Báo giá (giá, ghi đè, phụ kiện, chiết khấu, VAT, bằng chữ, chốt vN, khác biệt); Đặt kính (giá nhập, ghi chú, cảnh báo); Bảng kê; Biên bản (thực tế + chênh lệch); PDF/Excel/bản Sheets; Telegram dùng lại XuatFileServer | E2E-01, 06 đạt; báo giá Đồng HP in ra đúng từng số như file cũ; sửa số đo sau chốt → báo khác biệt; chứng từ đã chốt in lại không đổi | L |
| **6. Thu chi** | Phiếu thu (gắn bước), công nợ, chi phí, giá vốn, lợi nhuận; màn Thu chi theo kỳ | E2E-07 đủ phần tiền; tổng đã thu/còn nợ của 10 công trình thử khớp tính tay; số 0 khác "chưa xác định" (YC-073) | M |
| **7. Vật tư & cắt sập** | Tách `loi/VatTu.gs` thành phần đọc số đo V3 + phần tính (giữ nguyên quy tắc); xác nhận trên web; đơn vật tư; sơ đồ cắt; chi phí vật tư vào Thu chi | Đồng HP ra đúng như bộ test hiện có: **44 cây, 22 chai keo, V inox 14** (`run-vattu.js` chạy lại trên dữ liệu V3) | M |
| **8. Lịch, Cài đặt, sao lưu** | Lịch thi công; Cài đặt (danh mục, quy trình bước, đội thợ, người dùng, Telegram, thông tin công ty); trigger sao lưu; khôi phục phiên bản; chế độ tối; vai trò Thợ | E2E-10 đạt; thêm 1 bước quy trình không làm lệch dữ liệu cũ; thợ chỉ thấy việc của mình | M |
| **9. Chuyển dữ liệu cũ** | `ChuyenDuLieu.gs` đọc file khách V2.3/V2.4 (chỉ đọc, không sửa file cũ): thông tin C5:C10/D8/G8, 11 bước N5:X9, link N11, số đo từ Gốc, đơn giá từ Báo giá, phụ kiện, số nghiệm thu. Kiểu lắp suy ra bằng cách so cột Rộng/Cao của Nhà Máy với Gốc (−15 hay bằng nhau). Màn "Duyệt trước khi nhập" cho từng khách | E2E-08 đạt: nhập 50 file thử; tổng giá trị/đã thu/còn nợ khớp Tổng Hợp Tháng; Đồng HP qua V3 in ra khớp file cũ | L |
| **10. Chạy song song & chuyển hẳn** | Từ ngày X: công trình mới chỉ tạo trên V3. Khách cũ chưa tới B4 thì nhập sang V3, khách đã qua B4 làm nốt trên V2.3. Hướng dẫn sử dụng; nghiệm thu theo Checklist 107 (bảng ánh xạ mục 6) | Dùng thật 2–3 tuần không mất dữ liệu; sếp ký nghiệm thu; V2.3 chuyển sang chỉ đọc | M |

Thứ tự trên cũng là thứ tự giá trị: hết GĐ3 nhân viên đã dùng được để theo dõi việc; hết GĐ5 bỏ được 5 sheet liên kết.

## 6. Đối chiếu yêu cầu của sếp

Checklist 28 mục trong `docs.txt`:

| Mục | V3 đáp ứng bằng | GĐ |
|---|---|---|
| 1 Nhập thông tin khách | Form Tạo công trình, dán 6 dòng một lần; 5 bản in tự lấy | 2 |
| 2 Nhập kích thước | Tab Số đo, dán theo tầng hoặc cả bảng | 4 |
| 3 Đồng bộ 5 bảng | Không cần nữa: 5 bản in tính từ một số đo, quy tắc riêng từng bản nằm trong `domain/` | 4–5 |
| 4–6 Thêm / xóa / xóa hàng thừa | Thêm/xóa tấm, chọn nhiều; "Dọn tấm trống" giữ tấm có một chiều | 4 |
| 7 Quản lý tầng | Tầng là đối tượng: thêm/xóa/đổi tên/sắp xếp, giữ loại kính | 4 |
| 8–9 Lọt khung / phủ bì / mức trừ | Kiểu lắp theo tầng, mức trừ rộng–cao riêng, ghi đè từng tấm, mặc định trong Cài đặt | 4 |
| 10–11 Diện tích, số lượng | `domain/soDo.js`, có test; phụ kiện và tấm thiếu chiều không vào tổng | 1 |
| 12 Báo giá | Tab Báo giá | 5 |
| 13 Đặt nhà máy + giá nhập, giá vốn | Tab Đặt kính → Thu chi | 5–6 |
| 14–15 Bảng kê, Biên bản | Tab Nghiệm thu | 5 |
| 16 Chỉnh sửa độc lập | Lớp điều chỉnh từng bản in + chứng từ chốt | 5 |
| 17 Xuất PDF/Excel | Bản in + Telegram | 5 |
| 18–20 Hồ sơ, tiến độ, phân công | Trang công trình, Hôm nay, Bảng tiến độ | 2–3 |
| 26 Ảnh và tài liệu | Link Drive (GĐ3); tab Ảnh & tệp: chụp / tải ảnh, video, tệp vào thư mục Drive của công trình (YC-090) | 3, 12 |
| 27 Sao lưu, khôi phục | Sao lưu ngày + phiên bản từng công trình | 8 |
| 28 Dữ liệu cũ | Chuyển dữ liệu có bước duyệt | 9 |

Checklist 107 YC: nhóm 01, 02, 04, 05, 06, 09 được đáp ứng trực tiếp.

**Nhóm 03 (thêm/xóa hàng 5 sheet) và nhóm 07 (registry, quét, đồng bộ):** V3 không còn các cơ chế này nên cần sếp đồng ý nghiệm thu **theo kết quả**. Ví dụ YC-032 "giữ công thức đúng vùng khi chèn" trở thành "thêm tấm vào giữa tầng, cả 5 bản in đúng". Ghi việc này vào phụ lục trước GĐ4.

**Ngoài phạm vi V3 đợt này:** YC-021/022 (nhập số đo từ ảnh/AI), YC-093 (chữ ký điện tử), YC-106 (API). Ghi rõ để không bị tính là bỏ sót (YC-105).

## 7. Câu hỏi cần chốt trước GĐ1

1. **Làm tròn tiền:** làm tròn từng dòng hay chỉ làm tròn tổng? File Đồng HP tổng là 78.046.340,02 đ. Nếu làm tròn từng nhóm tầng thì ra 78.046.342 đ.
2. **Đơn giá:** một giá cho cả công trình rồi ghi đè theo tầng (thiết kế đang đề xuất), hay mỗi tầng tự có giá?
3. **"Tiền liên quan" theo bước đổi thành phiếu thu** (vẫn gắn được vào bước): sếp đồng ý không?
4. **Mã công trình** dạng `TK-26-031`: được không, hay muốn dạng khác?
5. **Bản in** giữ y hệt 5 sheet hiện tại, hay được làm gọn lại (ví dụ báo giá gộp theo tầng, chi tiết từng tấm ở trang 2 như bản thiết kế)?
6. **Nhân viên có quyền Sửa file Dữ liệu** (bắt buộc với cách đăng nhập Gmail, xem 3.4): chấp nhận cùng các biện pháp giảm rủi ro không?
7. **Khách cũ:** chuyển những khách nào (đề xuất: khách chưa tới B4), từ ngày nào?
8. **Thư viện giao diện:** giữ JavaScript thuần như V2, hay dùng Preact + htm (CDN, không cần build) cho dễ bảo trì?
9. **Dòng không có ký hiệu tầng** (Đồng HP tấm 50–57, 466×2300 nằm sau nhóm Phủ bì): thuộc nhóm nào? Bộ chuyển sẽ xếp theo vùng hàng của file mẫu, nhưng cần sếp xác nhận một ví dụ.

### 7.1 Đã chốt cho GĐ8 (08/12/2026)

| Việc | Chốt |
|---|---|
| Câu 6: nhân viên có quyền Sửa file Dữ liệu | **Có**, vì đăng nhập bằng Gmail thì bắt buộc (mục 3.4). Kèm các biện pháp giảm rủi ro ở 3.4. Vai trò Xem chỉ cần quyền Xem file. Khi quản trị thêm người trong Cài đặt, app tự chia sẻ file Dữ liệu đúng quyền theo vai trò; khi ẩn người thì app tự gỡ quyền |
| Người dùng, vai trò, Việc của tôi | Một danh sách **Người** trong Cài đặt: tên, Gmail, vai trò (Quản trị / Nhân viên / Thợ / Xem), ẩn. Gmail dùng để đăng nhập; tên là tên điền vào ô Người phụ trách của bước, nên "Việc của tôi" lọc theo tên này. Quản trị mặc định xem Cả đội. Nhân viên mặc định xem Việc của tôi và vẫn chuyển sang Cả đội được. Thợ chỉ thấy việc của mình (như hiện nay). Cột `tenTho` đổi nghĩa thành tên của mọi vai trò |
| Đội thợ | Chung danh sách Người ở trên, thêm, bớt, ẩn được. Thợ không dùng app thì để trống Gmail, vẫn có tên trong ô chọn Người phụ trách |
| Danh mục loại kính, đơn giá mặc định, phụ kiện, nhà cung cấp | Có form nhập, thêm, sửa, bớt trong Cài đặt. Có nút lấy từ file cũ (đọc đơn giá ở Báo giá của các file khách V2.3) để điền lần đầu |
| Thông tin công ty trên bản in | Tên công ty, địa chỉ, điện thoại, mã số thuế, tài khoản ngân hàng (số tài khoản, ngân hàng, chủ tài khoản: in ở báo giá để khách chuyển khoản), người đại diện ký biên bản, logo (không bắt buộc). Ô nào để trống thì bản in bỏ dòng đó |
| Telegram | Giữ cấu hình của V2 (token, nhóm, nhóm mặc định theo biểu mẫu). Cài đặt V3 đọc lại từ `TH_WEB_TELEGRAM`, quản trị sửa được |
| Quy trình bước | Thêm, sửa tên, sắp xếp, ẩn bước. Đánh dấu bước thu tiền. Bước chỉ ẩn chứ không xóa, mã bước (`b01`…) không đổi, nên dữ liệu cũ không lệch. Bước mới thêm vào công trình đang làm ở trạng thái Chưa làm |
| Lịch thi công | Đo: B1–B2. Giao kính: B6. Lắp: B7. Hẹn thu tiền: B9–B11 và các bước được đánh dấu thu tiền. Lọc theo người. Thợ chỉ thấy lịch của mình |

### 7.2 Sếp đã chốt 12 câu hỏi (11/12/2026, [TRA-LOI-CAU-HOI-CHOT.md](TRA-LOI-CAU-HOI-CHOT.md))

| Câu | Chốt | Đã làm (Web App @28) |
|---|---|---|
| 1 | A: giữ 5 sheet; **Biên bản, Bảng kê thêm phần đánh chữ + công nợ, ngày, real time** | Ô "Nội dung thêm trên bản in" (lưu trong bản chốt) và bảng **Công nợ (tính đến ngày …)** tính lúc in từ phiếu thu hiện tại (không đóng băng trong bản chốt); tắt được bằng ô "In kèm công nợ"; có trong PDF/Excel; Thợ không thấy |
| 2–7 | A | Đúng như đang làm |
| 8 | B: chuyển **tất cả** khách đang làm | Dữ liệu cũ: mặc định bỏ khách **đã xong**, có ô "Chuyển cả khách đã xong". **Ngày bắt đầu: sếp chưa ghi** |
| 9 | Chỉ ô gộp có chữ **Tr** (hoặc Tùy chỉnh) mới không trừ bì | Bộ chuyển đã đọc mức trừ ở Nhà Máy nên khớp; Đặt kính cảnh báo khi tấm trong nhóm Tr bị trừ / tấm lọt khung không trừ |
| 10 | Phôi sơn ≤ 3 m, ≤ 5 loại dài, dài hơn kích thước thật ≥ 1 cm | `VT.phoi`, `chiaPhoi` (chia nhóm ít hao nhất); sập sơn ngoài: Phiếu Cắt Phôi Sơn gửi xưởng, dòng "Sơn sập" trong đơn, sơ đồ cắt theo phôi; cảnh báo tấm > 3 m |
| 11 | Trán: rộng ≈ mặt sau, cao 300–1200; Sườn: rộng 250–800, cao > 2000; ≥ 4 tấm cùng rộng là 2 bên | `VT.vai`, `doanVai` gợi ý vai trò tấm ở mục Cần xác nhận (vẫn chọn tay) |
| 12 | A: danh sách NCC + giá mặc định, không tồn kho | Danh mục **Vật tư** (9 mục cố định: giá + NCC mặc định) và **Nhà cung cấp** (SĐT, vật tư cung cấp, ghi chú); đơn vật tư lấy mặc định khi ô trống (chữ xám). **Chờ sếp gửi danh sách NCC** |

### 7.3 Đã chốt 13/12/2026

| Việc | Chốt |
|---|---|
| Phiếu nhập | File "Phiếu nhập V3 - Quản trị - mẫu trống" trên Drive là mẫu chung cho mọi khách sau; phiếu app tải về phải giống mẫu này. Tên khách điền theo thực tế |
| Kiểu lắp Khung hèm | Rộng giữ nguyên, cao trừ 25 mm khi đặt nhà máy (13/12/2026, thay cho "không trừ") |
| Ghi chú đơn đặt kính | Phủ khung: "Mài xiết 4 cạnh". Khung hèm: "Mài xiết 2 cạnh" kèm chiều cao đặt. Bản in / PDF / Excel không có dòng tiêu đề tầng, chỉ cột Ký hiệu T1, T2… |
| Ảnh tấm kính đặc biệt | Gắn ở tab Số đo, in kèm đơn đặt kính (In, PDF, Telegram). Tấm đã nhập đủ rộng × cao thì không có nút máy ảnh (tránh nhập 2 lần) |

## 8. Rủi ro và cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Apps Script chậm khi dữ liệu lớn | Đọc gộp `batchGet`, bộ đệm hai tầng, chỉ tải số đo khi mở công trình; lưu trữ công trình xong quá 1 năm sang file năm |
| Người dùng sửa tay file Dữ liệu | Ẩn + bảo vệ cảnh báo, `version`, nhật ký, sao lưu ngày, lệnh "Kiểm tra dữ liệu" trong Cài đặt |
| Bản in khác file cũ, sếp không nhận | GĐ5 so từng số với Đồng HP và 2 công trình khác; giữ bố cục mẫu in cũ |
| Tranh chấp nghiệm thu vì bỏ cơ chế 5 sheet | Chốt nghiệm thu theo kết quả (mục 6) trước GĐ4 |
| Hai hệ chạy song song gây nhầm | Quy tắc rõ: công trình nào ở hệ nào; V3 hiện mã + nguồn; V2.3 chỉ đọc sau khi chuyển |
| Nhiều phiên làm việc deploy chồng nhau (đã xảy ra ở V2) | V3 có thư mục, dự án và deployment riêng; chỉ deploy từ `src-v3/app` sau build + test |
| Ô JSON vượt 50.000 ký tự | Cảnh báo ở 40.000; tự chia `json2` |

## 9. Cách làm việc

1. Lõi tính toán sửa trong `domain/`, chạy `node kiem-thu/run.js` trước mỗi lần build.
2. `node build.js`, rồi `clasp push` trong `src-v3/app/`. Trước khi push, `clasp clone` ra thư mục tạm và so sánh, giống quy tắc V2.
3. Cuối mỗi giai đoạn: commit, cập nhật bảng trạng thái dưới đây, ghi số phiên bản deploy.

## 10. Trạng thái

| GĐ | Trạng thái | Ghi chú |
|---|---|---|
| Thiết kế | Xong bản nháp 07/12/2026 | 7 màn trên canvas; chờ phản hồi |
| 0 | Còn mở | Đã dựng khung, cài đặt xong; a, c đạt (chủ file). Còn: a, b bằng tài khoản 2; d (bản in) tạm gác vì lỗi phía Google, phải xong trước GĐ5; 9 câu hỏi mục 7; sếp duyệt thiết kế. Xem [GD0.md](GD0.md) |
| 1 | Xong mã + kiểm thử (07/12/2026) | `domain/` (soDo, baoGia, tienDo, congNo), `Db.gs`, vai trò trong `Api.gs`; 114 phép kiểm đạt, Web App @6. Câu hỏi 1, 2, 3, 4, 9 đang chọn tạm, đổi được không cần viết lại. Xem [GD1.md](GD1.md) |
| 2 | Xong mã + thử trên máy (08/12/2026) | Khung giao diện (máy tính + điện thoại), màn Công trình (bảng tiến độ + danh sách), trang công trình tab Tổng quan, Tạo công trình bằng dán thông tin, sửa/xóa có Hoàn tác và xử lý xung đột; 160 phép kiểm + 23 bước thử trình duyệt đạt, Web App @7. Chờ thử 3 tiêu chí trên Google. Xem [GD2.md](GD2.md) |
| 3 | Xong mã + thử trên máy (08/12/2026) | Màn Hôm nay (màn đầu), ghi bước (`ghiBuoc`) có xung đột/gộp, Xong/Dời ngày/Báo sự cố/Đã xử lý có Hoàn tác, sửa bước trên trang công trình, vai trò Thợ; E2E-07 (trừ tiền) + xung đột đạt; 189 phép kiểm, Web App @8. Xem [GD3.md](GD3.md) |
| 4 | Xong mã + thử trên máy (08/12/2026) | Tab Số đo: lưới theo tầng / thẻ trên điện thoại, kiểu lắp + mức trừ, phụ kiện, Cần xem lại, Dọn tấm trống, Dán từ Excel/Zalo, phím tắt; lưu bằng thao tác (gộp, xung đột từng ô, hàng đợi khi mất mạng, Hoàn tác); E2E-01–05, 09 và 60 tấm bằng bàn phím đạt; 218 phép kiểm + 29 bước trình duyệt, Web App @9. Xem [GD4.md](GD4.md) |
| 5 | Xong phần không chờ d (08/12/2026) | Tab Báo giá, Đặt kính, Nghiệm thu (Biên bản + Bảng kê); bản nháp tự lưu gộp theo ô; chốt vN (ảnh chụp in lại y nguyên), khác biệt sau chốt, cảnh báo trước khi đặt; chốt báo giá → giá trị công trình, chốt đặt kính → chi phí kính nhập; in A4 / Lưu PDF bằng trình duyệt. Đồng HP in đúng từng số; 270 phép kiểm + 36 bước trình duyệt, Web App @12 (cùng GĐ6). Sau đó làm thêm, không cần phép thử d: PDF, Excel, Telegram tạo ngay trên trình duyệt (@15, @16), và **Lưu Drive** vào thư mục Hồ sơ của công trình (@24, 09/12/2026). **Chưa làm (chờ d):** Mẫu in Google Sheets. Cần chạy lại menu Cài đặt (cột `anhChup2`). Xem [GD5.md](GD5.md) |
| 6 | Xong mã + thử trên máy (08/12/2026) | Làm trước GĐ5, đưa lên cùng lần. Phiếu thu gắn bước, chi phí (kính nhập / vật tư / nhân công / khác), sửa/xóa có Hoàn tác, gộp khi sửa khác ô; tab Thu chi + màn Thu chi theo kỳ (công nợ, sổ thu chi, theo tháng, CSV); Thợ không thấy tiền; E2E-07 đủ phần tiền, 10 công trình khớp tính tay, số 0 khác "chưa xác định"; 53 phép kiểm + 18 bước trình duyệt, Web App @12 (cùng GĐ5). Xem [GD6.md](GD6.md) |
| 7 | Xong mã + thử trên máy (08/12/2026) | `domain/vatTu.js` chép nguyên quy tắc V2, đọc thẳng số đo V3; tab Vật tư: Cần xác nhận, đơn (sửa tồn/SL/giá/NCC, thêm dòng, Hoàn tác), sơ đồ cắt, chốt lần N (so khác biệt), in đơn (không giá) + phiếu cắt; chốt → chi phí vật tư ở Thu chi; Thợ không thấy giá. Đồng HP: **44 cây, 22 keo, V inox 14**, khớp V2 từng đoạn; 70 phép kiểm. Web App @13 (cùng GĐ8); cần chạy lại menu Cài đặt (cột `ketQua2`). Xem [GD7.md](GD7.md) |
| 8 | Xong mã + thử trên máy (08/12/2026) | Lịch thi công (tháng/tuần, nhóm màu theo bước, lọc người); Cài đặt 6 tab: người dùng + đội thợ theo Gmail/tên/vai trò, tự chia sẻ file; danh mục + nhập từ file báo giá cũ; quy trình (thêm bước không lệch công trình cũ nhờ `apDungTu`); công ty trên bản in; Telegram giữ cách V2; sao lưu 23:00 giữ 30 ngày + 12 tháng. Thợ chỉ thấy công trình được giao (chặn ở máy chủ). Hồ sơ & lịch sử (khôi phục phiên bản) và chế độ tối. 572 phép kiểm (5 bộ). Web App @13 (08/12/2026, gồm GĐ7); cần chạy lại menu Cài đặt. Xem [GD8.md](GD8.md) |
| 9 | Xong mã + thử trên máy (08/12/2026) | Cài đặt → **Dữ liệu cũ**: dán link thư mục/file khách V2 → đọc từng file → "Duyệt trước khi nhập" (đối chiếu 5 số với file cũ, cảnh báo, số đo theo tầng, tiến độ, tiền) → nhập (một file một lần; file đổi sau lúc duyệt thì dừng). Kiểu lắp suy từ Nhà Máy (0 → Phủ bì, 15 → Lọt khung, khác → Tùy chỉnh); ký hiệu/đơn giá/phụ kiện sửa riêng lấy từ Báo giá; tiền liên quan → phiếu thu; Tài chính → chi phí; Biên Bản → nghiệm thu; chốt báo giá v1 tùy chọn. Đồng HP khớp file cũ từng dòng (78.046.340 đ, nhà máy, 44 cây/22 keo/V inox 14); E2E-08 50 file khớp tổng giá trị/đã thu/còn nợ. 85 phép kiểm (6 bộ: 662). Câu hỏi 7 (chuyển khách nào, từ ngày nào) vẫn chờ sếp. Web App @14 (08/12/2026, kèm gia cố sao lưu: chặn lệnh V3 trên bản sao lưu, giữ khóa lúc chép). **09/12/2026:** thêm nguồn Bảng Tổng Hợp, đồng bộ lại khách đã chuyển, ghép giá khi Báo giá thêm hàng riêng; 115 phép kiểm; Web App @21. Xem [GD9.md](GD9.md) |
| 10 | Xong phần làm trước (08/12/2026); chờ chạy thật | Màn **Hướng dẫn** (theo vai trò, có quy tắc chạy song song V2.3/V3); **Góp ý / báo lỗi** (bảng GopY, quản trị trả lời); **Thông báo chung** ở Hôm nay; Cài đặt → **Vận hành** → Kiểm tra dữ liệu (cấu trúc, mã trùng, mồ côi, JSON hỏng, giá trị ≠ báo giá chốt, sao lưu); **Tạo mới từ đơn cũ** (YC-008); nhãn nguồn "Từ V2.3" / "Tạo từ …". Bảng nghiệm thu `nghiem-thu/Checklist_NghiemThu_V3.xlsx` (cập nhật 09/12/2026, sau GĐ12): 82 đạt trên máy, 5 một phần (YC-024, 050, 057, 097, 100), 15 theo kết quả, 4 ngoài phạm vi, YC-096 cần thử thật, không còn mục chưa làm. 68 phép kiểm (8 bộ: 765). Còn: câu 7, chạy thật 2–3 tuần, sếp ký, V2.3 chỉ đọc. Web App @17. Xem [GD10.md](GD10.md) |
| 11 | Xong (08/12/2026) | **Nhập từ phiếu Sheets / Excel** theo vai trò: 3 mẫu phiếu dựng theo File Mẫu (`phieu-nhap/`: Thợ = số đo, nghiệm thu, bước của mình; Nhân viên = + thông tin khách, đơn giá, thu chi, tạo công trình mới; Quản trị = + danh mục). Tải phiếu trống hoặc điền sẵn ngay trong app; nhập tệp .xlsx hoặc link Google Sheets → xem trước từng phần → ghi bằng các lệnh có sẵn (giữ phân quyền, chống ghi đè). 70 phép kiểm (9 bộ: 835); vòng tròn qua LibreOffice 0 thay đổi. Web App @18. Xem [GD11.md](GD11.md) |
| Sửa lỗi | Xong (09/12/2026) | (1) Bước mới thêm vào quy trình: công trình tạo lúc 0h–7h sáng cùng ngày bị thiếu bước, vì `taoLuc` giờ UTC so với `apDungTu` giờ VN; nay đổi `taoLuc` sang ngày VN (`DomTienDo.buocCua`). (2) Phiếu thu / khoản chi chuyển từ file cũ (mã `TH-`/`CH-`) bấm Sửa báo "mã không hợp lệ"; nay chỉ bắt dạng `PT-`/`CP-` khi tạo mới. 845 phép kiểm (9 bộ). Web App @19 |
| 12 | Xong mã + thử trên máy (09/12/2026) | **Ảnh, video, tệp** (YC-090; phần ảnh của YC-066, 092): tab **Ảnh & tệp** cho mọi vai trò (chụp ảnh / quay video / chọn tệp, kéo thả, dán; nhóm Khảo sát · Thi công · Sự cố · Nghiệm thu · Giấy tờ · Khác; xem lớn, sửa, xóa có Hoàn tác); thẻ ảnh ở Tổng quan và Nghiệm thu; Báo sự cố kèm ảnh. Tệp vào Drive **Hồ sơ V3 / "mã – tên khách"**, bảng `TaiLieu`. Ảnh nén trên máy (2048 px); video tải từng phần 4 MB (Drive resumable), mất mạng thì tiếp được, gửi lại không trùng. Thợ được quyền Sửa thư mục Hồ sơ (thợ cũ: bấm Chia sẻ lại). 68 phép kiểm (10 bộ: 880) + 34 bước trình duyệt. Web App @20. Xem [GD12.md](GD12.md) |
| Lưu Drive | Xong (09/12/2026) | Nút **Lưu Drive** cạnh PDF / Excel / Telegram (Báo giá, Đặt kính, Bảng kê, Biên bản, hộp bản đã chốt): PDF và/hoặc Excel vào thư mục Hồ sơ của công trình, nhóm Giấy tờ, qua hàng tải lên của GĐ12; báo khi bản chốt đã lưu rồi. Bảng nghiệm thu cập nhật sau GĐ12 (YC-054, 055, 102). 11 bước trình duyệt; 9 bộ kiểm thử 868 đạt. Web App @24 (@22, @23 là hai lần đẩy trước khi sửa nhãn phiên bản). Xem [GD5.md](GD5.md) |
| Chốt câu hỏi | Xong (11/12/2026) | Làm theo 12 câu sếp chốt (mục 7.2). 10 bộ kiểm thử 995 đạt + 11 bước trình duyệt. Web App @28 (@27 là lần đẩy bị clasp bỏ qua, có thể còn mã cũ). Cột mới `sdt`, `nhaCungCap`, `ghiChu` ở DanhMuc tự thêm khi lưu danh mục lần đầu. Còn chờ: ngày bắt đầu chuyển (câu 8), danh sách NCC (câu 12) |
| Sửa lỗi Cài đặt | Xong (11/12/2026) | @26–@28 trên Google: bấm **Cài đặt** hoặc **Hướng dẫn** vẫn hiện Hôm nay (trên máy không bị). Nguyên nhân: chữ ví dụ dạng thẻ HTML `<Tab>` trong mã màn Cài đặt; từ khi nén bằng esbuild nó làm hỏng mã màn Cài đặt và màn Hướng dẫn liền sau. Sửa: chữ ví dụ đổi thành `[Tab]`; `nen.js` không còn xuống dòng thật trong chuỗi (tắt template literal) và **dừng build** nếu mã có chữ dạng thẻ HTML; màn nào không tải được thì hiện dòng lỗi đỏ (App.html) thay vì lặng lẽ về Hôm nay. 10 bộ kiểm thử vẫn đạt. Web App @29, đã thử trên Google: mở được |
| Ẩn tên khách | Xong (12/12/2026) | Nút **Ẩn tên khách** ở thanh trên cho mọi vai trò (riêng từng máy, hiện mã TK-… thay tên ở mọi màn). Cài đặt → Người dùng: 3 công tắc ẩn với Thợ, Nhân viên, Xem; máy chủ bỏ tên trước khi gửi nên người bị ẩn không tự hiện lại được (`domain/anTen.js`, khóa `anTenKhach` trong CauHinh). **Chỉ ẩn trên màn hình**: bản in, PDF, Excel, CSV, phiếu điền sẵn, tệp lưu Drive và gửi Telegram giữ tên thật (vai trò bị ẩn lấy tên lúc xuất bằng lệnh `tenKhachIn`). Không ẩn: tên gõ trong ghi chú/lưu ý, file Dữ liệu và thư mục Hồ sơ mở thẳng trên Drive. 11 bộ kiểm thử đạt; thử trình duyệt với bản nén: mọi màn và mọi đường xuất. Web App @31 |
| Thu chi theo tài khoản, chặn giá với thợ | Xong (13/12/2026) | Quản trị, Nhân viên thấy hết. Thợ có màn và tab Thu chi rút gọn, máy chủ chỉ gửi khoản có tên mình ở Người thu / Người chi. Thêm ô **Người chi** cho khoản chi (cột `nguoiChi` ở ChiPhi, tự thêm khi lưu). Xem [GD6.md](GD6.md) Thợ không nhận giá ở bất kỳ lệnh nào: không có Báo giá, Bảng kê; Đặt kính, Biên bản bỏ giá; danh mục bỏ giá mặc định; tab Ảnh & tệp bỏ file báo giá / bảng kê / biên bản do app lưu (`run-tho-gia.js` quét mọi lệnh thợ gọi được). 12 bộ kiểm thử đạt. **Còn hở:** thợ có quyền Sửa file Dữ liệu và thư mục Hồ sơ trên Drive, mở thẳng ở đó vẫn thấy giá. Web App @32; **@33**: màn Công trình của thợ bỏ cột, nút lọc, kiểu xếp theo nợ; `khoiDong` có phiên riêng cho thợ và máy thợ xóa bản lưu cũ lúc còn là nhân viên |
| Góp ý của khách, đợt 1 | Xong (13/12/2026), Web App **@34** | (1) Ô **Vị trí** cho từng tầng (Hầm, Trệt, Lửng, Tầng 1…, Tum hoặc tự gõ; thêm mục ở danh mục Vị trí tầng), trường `viTri` trong JSON số đo. Bản in, PDF, Excel của Báo giá, Bảng kê, Đặt kính, Biên bản có **dòng tiêu đề tầng** "Trệt · T1 · Lọt khung"; ảnh chụp chốt có thêm `tang`, bản chốt cũ không có nên in y như cũ. Đổi tên/vị trí tầng sau khi chốt: báo riêng, không tính là đổi số. (2) Nhãn **Phủ khung (phủ bì)**, mã `phu_bi` giữ nguyên; phiếu nhập nhận cả hai cách gõ. (3) **Nhóm Telegram theo loại giấy** (Cài đặt → Telegram, lệnh `loaiTG`), thắng nhóm chọn lần trước. (4) Địa chỉ dưới tên khách: thẻ công trình, thẻ việc Hôm nay, danh sách 7 ngày tới và Cần thu tiền, việc trong Lịch, bảng công nợ ở Thu chi. (5) Tạo công trình: **gợi ý khách đã có** theo tên / số điện thoại, tắt khi đang ẩn tên khách. Sửa thêm: form tạo công trình bị mất chữ đang gõ khi app tải lại dữ liệu nền; dán số đo ký hiệu "Trệt" bị hiểu là nhóm Tr (phủ bì). |
| Chạy 10 kịch bản nghiệm thu | Xong trên máy (13/12/2026), Web App **@35** | E2E-01…10 bấm thử trên trình duyệt với dữ liệu giả lập: đạt cả 10, kết quả ở cột I sheet "Kiểm thử đầu cuối" của bảng nghiệm thu. Lỗi tìm ra và đã sửa: gõ `1200x1500` rồi Enter làm trống khung Tổng số đo / Cần xem lại và dòng "Đã lưu" (vẽ lại lồng nhau do focusout, `ManSoDo.html`); số đo vẫn lưu đúng. Chốt: đặt kính **chỉ cảnh báo, không chặn** (YC-057, 100); **không sửa dữ liệu khách cũ** đã chuyển. Còn lại: thử thật cùng khách |
| Điện thoại: Thu chi ở thanh dưới | Xong (13/12/2026), Web App **@36** | Thợ và Chỉ xem không tạo công trình nên ô giữa thanh dưới trước đây để trống; nay là **Thu chi** (trước phải vào Thêm). Quản trị, Nhân viên giữ nút Tạo mới. Chỉ đổi `App.html`, một dòng Hướng dẫn và `phienBan`; phần đang làm dở của các việc khác trong `src-v3` không nằm trong @36. |
| Thợ tự ghi thu chi | Xong (13/12/2026), Web App **@37** | Màn và tab Thu chi của thợ có nút **Ghi khoản đã thu**, **Ghi khoản đã chi**. Chỉ ở công trình được giao; máy chủ luôn lấy tên tài khoản làm Người thu / Người chi; thợ chỉ sửa, xóa khoản tự mình ghi. Khoản thợ ghi tính ngay vào đã thu, còn nợ (chưa có bước duyệt). Xem [GD6.md](GD6.md) |
| Thu chi tại từng bước | Xong (13/12/2026), Web App **@38** | Danh sách Tiến độ và hộp Sửa bước hiện từng khoản thu, chi của bước (số tiền, chi cho việc gì, ai chi) kèm nút **Chi** ở mọi bước, **Thu** chỉ ở bước đánh dấu "Thu tiền" trong Cài đặt → Quy trình (hiện B3, B6, B9, B11). Khoản chi có cột `buoc`, tự thêm khi lưu. Tab Thu chi: thẻ "Thu chi theo bước". Xem [GD6.md](GD6.md) |
| Dán số đo nhiều tầng | Xong (13/12/2026), Web App **@39** | Hộp Dán từ Excel / Zalo đọc tên tầng (dòng riêng, đầu dòng, hoặc cột Tầng của bảng) và chia tấm về đúng tầng, chưa có thì tạo; một lần Hoàn tác là gỡ hết. Đã bấm thử trên trình duyệt với bản nén (dữ liệu giả lập). Còn lại: thử với tin Zalo / file đo thật của thợ; chưa đọc được các tầng nằm cạnh nhau theo cột (chỉ cảnh báo). Xem [GD4.md](GD4.md) |
| Phiếu nhập: thông tin chia nhiều ô | Xong (13/12/2026), Web App **@40** | Loại kính, loại sập, sơn ngoài, khách, địa chỉ, lưu ý chia nhiều ô trên một hàng (phiếu có ô chọn) được ghép lại; ô gợi ý "Màu sập:", "Bát to =" chỉ lấy khi có điền; ô gộp trong .xlsx không bị lặp. run-phieu 78 đạt. Còn: kiểu lắp "Khung hèm" chưa hiểu. Xem [GD11.md](GD11.md) |
| Phiếu theo mẫu Drive, Khung hèm, ảnh tấm | Xong (13/12/2026), Web App **@41**; @42: nút ảnh chỉ ở tấm chưa đủ rộng × cao; @44: có nút ngay ở tấm mới thêm, Dọn tấm trống giữ tấm có ảnh | Phiếu app tải về giống mẫu chung trên Drive (loại kính 4 ô chọn, sập + màu, sơn CÓ/Không + màu, bát to / bát nhỏ); kiểu lắp **Khung hèm** không trừ; **ảnh / hình vẽ cho từng tấm** ở tab Số đo, in kèm đơn đặt kính (In, PDF, Telegram). Cột mới TaiLieu.`tamId`, lệnh `anhTamIn`. run-phieu 90, run-tailieu 78, run-tho-gia 85, cả 12 bộ đạt. Xem [GD11.md](GD11.md), [GD12.md](GD12.md) |
| Góp ý khách 13/12 (đợt 2): nhóm tầng, kiểu lắp theo vùng, dán tự chia, ô chọn tầng | Xong (13/12/2026), Web App **@43** | Bản in / PDF / Excel: cột Ký hiệu gộp ô theo nhóm như file V2. Phiếu nhập và hộp Dán: kiểu lắp đọc từng hàng, đổi kiểu lắp hoặc hàng trống ngăn = nhóm mới. Hộp Dán sửa lỗi SL lấy nhầm đơn giá. Phiếu tải về có ô chọn cột Tầng / nhóm. run.js 331, run-phieu 97, 12 bộ đạt. Còn: mẫu chung trên Drive chưa có ô chọn tầng. Xem [GD11.md](GD11.md) |
| Đơn đặt kính theo file nhà máy cũ | Xong (13/12/2026), Web App **@45** | Khung hèm: rộng giữ nguyên, cao trừ 25 mm. Ghi chú nhà máy tự có "Mài xiết 4 cạnh" (Phủ khung) và "Mài xiết 2 cạnh" + chiều cao (Khung hèm). Bản in / PDF / Excel bỏ dòng tiêu đề tầng; ô Ký hiệu nhóm Phủ khung tô nền. [GD11](GD11.md) |
| Tấm cần hình vẽ, bản số đo gốc thợ xác nhận | Xong (15/12/2026), Web App **@46** | Số đo: nút **Hình vẽ** đánh dấu tấm (thay nút máy ảnh từng tấm), số đo giữ cho báo giá. Đặt kính: tấm đánh dấu ghi "Theo hình vẽ", không tính m²; **mỗi tầng 1 hình vẽ** (cột mới TaiLieu.`tangId`), thiếu hình thì chặn chốt. **Bản số đo gốc** (chứng từ `so_do`): tên thợ đo ở đầu bản, nút Xác nhận, lịch sử ai xác nhận (lệnh `xacNhanSoDo`, quyền Thợ). Phiếu nhập: cột "Cần hình vẽ", ô "Thợ đo:". run 365, run-tailieu 87, run-phieu 104, run-tho-gia 90, cả 12 bộ đạt. [GD12](GD12.md), [GD11](GD11.md) |
| Gộp tab Số đo và Vật tư, bản số đo gốc in kèm vật tư | Xong (15/12/2026), Web App **@47** | Trang công trình còn một tab **Số đo & vật tư**: lưới số đo ở trên, phần Vật tư & cắt sập (cần xác nhận, đơn, sơ đồ cắt, chốt) ngay bên dưới; sửa số đo thì vật tư tính lại sau ~0,8 giây. Link cũ `?tab=vat-tu` mở tab này và cuộn tới phần vật tư. **Bản số đo gốc** (Xem bản / In) in kèm Đơn đặt vật tư (không giá; thợ không có) và Phiếu cắt sập / cắt phôi sơn, mỗi bản một trang, tính từ số đo hiện tại. Bản đã xác nhận in lại y nguyên, không kèm vật tư. Không có cột mới, không đổi máy chủ. 12 bộ kiểm thử đạt; đã bấm thử trên trình duyệt (nhân viên, thợ 390px). [GD7](GD7.md) |
| Xác nhận cả vật tư ở bản số đo gốc | Xong (15/12/2026), Web App **@48** | Nút **Xác nhận số đo & vật tư**: máy chủ lưu vật tư (không giá) vào bản số đo gốc; vật tư đổi sau xác nhận (không tính đơn giá) thì báo cần xác nhận lại; bản đã xác nhận in kèm đúng vật tư lúc đó. Sửa thêm: SL đặt sửa tay của sập / keo / bát… nay được báo là đổi (cả ở Lần chốt đơn vật tư). Công trình rất lớn: vật tư lưu rút gọn. Không có cột mới. run.js 373, cả 12 bộ đạt; đã bấm thử trên trình duyệt. [GD7](GD7.md) |
| Sắp xếp lại phần vật tư | Xong (15/12/2026), Web App **@48** | Phần Vật tư & cắt sập ngắn lại (~3.650 → ~1.250 px trên máy tính): một dòng "Đã chốt lần N" thay thẻ Lần chốt; dải Dự thảo chỉ liệt kê mục chặn không trùng mục xác nhận; dải số liệu ngang thay thẻ Tổng quan; ba phần con chọn bằng nút (**Cần xác nhận** / **Đơn đặt vật tư** / **Sơ đồ cắt sập**), mỗi lúc một phần. Cần xác nhận chỉ hiện mục còn chờ, có nút hiện cả mục đã xác nhận. Thông tin đơn nằm ngay trên bảng đơn. Điện thoại: số liệu 3 cột, mỗi dòng vật tư 3 cột. Không đổi dữ liệu, máy chủ, bản in. Build từ bản sao sạch (không lấy phần quyết toán đang làm dở). 12 bộ đạt. [GD7](GD7.md) |
| Nghiệm thu khối lượng, Giá trị quyết toán | Xong (16/12/2026), Web App **@49** | Tab Nghiệm thu thêm hai phần theo file mẫu HSCT của khách (trong `mau-excel/`, không đưa lên git) (sheet NT KLUONG, gt quyết toán), chứng từ mới `nt_khoi_luong`, `quyet_toan`. **NT khối lượng**: bên trái theo đơn (số đo), bên phải theo thực tế (ô dùng chung với Biên bản), tick "Có chi phí phát sinh" để in thêm phát sinh dưới nửa phải; phần đầu kiểu hợp đồng (căn cứ HĐ/PO, giờ nghiệm thu, đại diện hai bên), kết luận. **Quyết toán**: số thực tế × đơn giá báo giá đã chốt (chưa chốt thì nháp), phụ kiện, phát sinh (giá nhập ở đây), chiết khấu/VAT như báo giá; mục II thanh toán theo phiếu thu lúc in; thiếu giá thì chặn chốt. Chốt quyết toán **không** đổi giá trị công trình; đơn vị m² và đồng (user đồng ý 16/12/2026). Thợ không có hai phần này. In / PDF / Excel (Times New Roman, nền xanh/cam như mẫu) / Drive / Telegram. Không có cột mới. run-quyettoan 41, cả 13 bộ đạt; đã bấm thử trên trình duyệt. [domain/quyetToan.js](domain/quyetToan.js) |
| Bản số đo gốc ghi kiểu lắp và mài xiết | Xong (16/12/2026), Web App **@50** | Góp ý: số liệu gốc phải ghi lọt khung hay phủ bì, mài xiết 2 hay 4 cạnh (đã mất từ khi bỏ dòng tiêu đề tầng ở @45). Bản số đo gốc thêm cột **Kiểu lắp** gộp theo tầng (Lọt khung / Phủ khung (phủ bì) / Khung hèm / Tùy chỉnh trừ R/C); cột Ghi chú nhà máy tự ghi "Mài xiết 4 cạnh" (phủ bì), "Mài xiết 2 cạnh" (khung hèm) như đơn đặt kính, rồi ghi chú riêng. Bản xác nhận cũ in lại cũng có (đã lưu kiểu lắp). `DomChungTu.chuKieuLap`. run.js 377, cả 13 bộ đạt |
| Mẫu phiếu trống không có ô Thợ đo | Xong (16/12/2026), Web App **@51** | User: tên thợ chỉ cần ở bản nháp (bản số đo gốc), file trống tải về chỉ cần là file mẫu. Phiếu trống bỏ ô "Thợ đo:" (H9) và dòng hướng dẫn của nó; phiếu điền sẵn của công trình vẫn có (lấy người của bước đi đo); phiếu cũ có ô này vẫn đọc được. run-phieu 107 (đã chạy cả phần .xlsx), cả 13 bộ đạt |
| Bản số đo gốc in chung với vật tư; bản in = PDF = Excel | Xong (16/12/2026), Web App **@53** | User: gộp số đo và vật tư vào cùng một bản; bản in phải khớp Excel, PDF. Bản số đo gốc (nháp và đã xác nhận) in **một bản liền**: bảng số đo (Kiểu lắp, mài xiết) → Đơn đặt vật tư → Phiếu cắt sập / cắt phôi sơn → một chữ ký Thợ đo (`a._kem`, `V3.VATTU.phanIn`). Thêm nút PDF / Excel / Lưu Drive / Telegram cho bản số đo gốc (Excel `MAU.so_do`, 11 cột). Đồng bộ: Excel kích thước ghi nguyên (1284), tiền công nợ có "đ", mã cuối trang NT KL / Quyết toán như bản in; in trình duyệt không lặp dòng TỔNG cuối mỗi trang, nền trắng. Phép so tự động bản in ↔ Excel (scratchpad `so_in_excel.py`): 7 loại giấy, 0 chữ / số lệch. Cả 13 bộ kiểm thử đạt |
| Khung hèm: "Mài xiết 2 cạnh chiều cao" | Xong (16/12/2026), Web App **@54**, **@55** | User: mài xiết 2 cạnh phải ghi mặc định là "Mài xiết 2 cạnh chiều cao" ở số đo gốc và file đặt nhà máy. Đổi `DomChungTu.XIET_MAC_DINH.khung_hem`; đơn đặt nhà máy vẫn kèm chiều cao đặt (vd "Mài xiết 2 cạnh chiều cao 1.798"). Bản in, PDF, Excel đổi theo. @55 (user: "sửa luôn vào đơn đã chốt"): máy chủ đổi chữ cũ khi đọc bản chốt (`DomChungTu.nangCapAnh`, ở docChungTu và docBanChot), nên đơn đã chốt xem / in / PDF / Excel / Telegram đều ra chữ mới; dòng ChungTu trong Sheets không bị ghi lại, chiều cao đặt và số giữ nguyên. run.js 381, cả 13 bộ kiểm thử đạt |
| Tab Số đo & vật tư: thanh File tổng | Xong (16/12/2026), Web App **@58** | User: thêm nút In, xuất PDF, xuất Excel file tổng; chuyển Chốt đơn lên cùng hàng; bỏ In phiếu cắt và In đơn vật tư. Thanh trên cùng tab "File tổng (số đo + vật tư): In · PDF · Excel … Chốt đơn vật tư lần N" (`V3.SDG.nutTong`, ô `ctx.oChot` do ManVatTu vẽ). File tổng = bản số đo gốc hiện tại in chung vật tư, như nút Xem bản, tính lúc bấm; thợ không có đơn vật tư, không có nút Chốt. `V3.XUAT.nut(lay, { loai })` nhận lay async, chỉ PDF / Excel. @56, @57 trùng mã @55 (clasp push từ Git Bash bị "Skipping push" / "Content directory is a symlink"; đẩy từ PowerShell với `D:\` viết hoa thì được). Cả 13 bộ kiểm thử đạt (run-tailieu lỗi chập chờn 1 lần, không lặp lại sau 18 lần, không nạp client) |
| Tấm cần hình vẽ không ghi mài xiết | Xong (16/12/2026), Web App **@59** | User: ở file đặt hàng nhà máy và số đo gốc, tấm đã có hình vẽ thì không thêm ghi chú mài xiết các cạnh. `DomChungTu.xietNhaMay(…, hinhVe)` trả null cho tấm cần hình vẽ: đơn đặt kính chỉ ghi "Theo hình vẽ" + ghi chú riêng; bản số đo gốc (in, PDF, Excel) và dòng "Tự ghi" ở màn Đặt kính cũng bỏ. Đơn đã chốt: `nangCapAnh` bỏ mài xiết ở dòng theo hình vẽ khi đọc, bảng ChungTu không bị ghi lại. run.js 385, cả 13 bộ kiểm thử đạt |
| Nút In tab Đặt kính | Xong (16/12/2026), Web App **@60** | User: nút In của tab Đặt kính không chạy (đơn có hình vẽ). Bấm In phải chờ máy chủ đọc hình từ Drive (`anhTamIn`) quá lâu, trình duyệt bỏ qua `window.print()` vì đã xa cú bấm. Sửa: mở tab Đặt kính là tải sẵn hình vẽ (`V3.ANH.hinhIn`, các tầng song song, mỗi hình hỏi máy chủ một lần); `V3.IN.inRa` chờ quá 0,8 giây hoặc mất `navigator.userActivation` thì hiện hộp "Bản in đã sẵn sàng" với nút In. Build từ bản sao: bản không có phần sửa trùng từng file với @59, @60 chỉ khác Anh, ChungTu, ManDatKinh, Cfg. Cả 13 bộ kiểm thử đạt |
| NT khối lượng, quyết toán: chữ và định dạng như file mẫu | Xong (16/12/2026), Web App **@61** | User: hai bản ghi chữ giống file gốc HSCT (sheet NT KLUONG, gt quyết toán), phần tùy chỉnh thì thêm ô; màu, định dạng, chữ trong ô giống file gốc trừ số liệu. Chữ cố định chép đúng mẫu ("Hợp đồng nguyên tắc số … ký ngày …", "THEO ĐƠN KHỐI LƯỢNG NGHIỆM THU THỰC TẾ", "Diện Tích/ bộ (m2)", "cao", "mầu sập", lưu ý "gia công tại nhà máy", kết luận đủ câu, mục II.2 "đợt 1 … (bằng chữ)", bằng chữ ở mục II thay vì trong bảng); ô trống in "……………" để ghi tay. Ô mới ở NT khối lượng: ngày ký hợp đồng, ngày ký PO (số HĐ / PO cũ đã ghi "ký ngày" thì giữ nguyên), màu kính, Ông/Bà hai bên. Định dạng: Times New Roman 13 (quốc hiệu, tiêu đề, chữ ký 16), tiêu đề chữ 1B365D, ngày căn phải nghiêng, nền 8DB3E2 / FBE2D5, ô số căn giữa, độ rộng cột và chiều cao hàng như mẫu; bản in A4 = PDF = Excel (`DomQuyetToan.chuBan` trả dòng { t, b, i }, `DomQuyetToan.COT`). Chiết khấu, VAT, chi phí phát sinh (mẫu không có) vẫn in thêm khi có. run-quyettoan 46, cả 13 bộ kiểm thử đạt |
| Phiếu nhập: ô chọn Khách hàng | Xong (17/12/2026), Web App **@62** | User: thêm vào phiếu tải về các ô chọn của sheet Số đo trong phiếu Drive "Phiếu nhập V3 - Đồng Hải Phát"; tên khách thêm các khách đã nhập trên app. 7 ô chọn khác (loại kính, độ dày, hãng, màu kính, loại sập, màu sập, sơn ngoài, kiểu lắp) đã có sẵn, cùng danh sách; màu kính "TFD" là đúng. Ô Khách hàng (C5, chỉ phiếu nhân viên / quản trị): 8 tên mẫu (`DS_PHIEU.khach`) + tên khách trên app theo ABC, bỏ trùng (`dsKhachPhieu`), nằm ở sheet ẩn "Danh sách khách" cuối file (ô chọn ghi thẳng chỉ chứa 255 ký tự); gõ tên mới vẫn được; `doc()` bỏ qua sheet này. Vai trò bị ẩn tên chỉ có danh sách mẫu. run-phieu 112, cả 13 bộ kiểm thử đạt |
| Phiếu nhập: hàng Lưu ý như phiếu Drive | Xong (17/12/2026), Web App **@63** | User: phiếu tải về phải giống phiếu Drive; Lưu ý có thêm "Kẹp định vị =" và "V inox =". Hàng 10: Bát to, Bát nhỏ, Kẹp định vị, V inox (ô gợi ý + ô điền), ô ghi thêm từ cột J (`LUU_Y`, `tachLuuY`). Đọc phiếu nhận cả "Kẹp Định vị=", "Vinox =" và ghi thành chữ chuẩn ("Kẹp định vị = 6, V inox = 2") để phiếu điền sẵn đọc lại không báo đổi. Khác phiếu Drive có chủ ý: thêm cột "Cần hình vẽ" (15/12/2026), tiêu đề "Kiểu lắp" (đọc từng hàng). run-phieu 118, cả 13 bộ kiểm thử đạt |
| GĐ13a: Tạo mới tự hoàn thành tên khách, SĐT lên chứng từ | Xong (17/12/2026), Web App **@64** | Yêu cầu khách 17/12 (kế hoạch GĐ13a–f ở [GD13.md](GD13.md)). Tạo mới: ô tên khách tự hoàn thành (`DomCongTrinh.dsTenKhach`, không có khi ẩn tên khách); chọn khách cũ điền tên + SĐT, **địa chỉ để trống**, dòng gợi ý bỏ địa chỉ. SĐT khách (`DomChungTu.inSdt`) in dòng "Điện thoại:" ở báo giá, bảng kê, biên bản (bản in, Excel) và "• Điện thoại liên hệ:" ở NT khối lượng, quyết toán; không in ở đặt kính, bản số đo gốc, đơn vật tư, phiếu cắt. Không có số thì không có dòng. Bản đã chốt có sẵn SĐT trong ảnh chụp nên in lại cũng có. run.js 387, cả 13 bộ đạt |
| GĐ13b: thông số công trình | Xong (17/12/2026), Web App **@65** | Form **Thông số công trình** ở đầu tab Số đo & vật tư (`client/ThongSo.html`, vùng riêng trên lưới số đo): loại kính 4 ô (loại, độ dày, hãng, màu), loại sập + màu sập, sơn ngoài Có/Không + màu, ô số Bát to / Bát nhỏ / Kẹp định vị / V inox. Mỗi ô chọn có "Khác…" để gõ giá trị ngoài danh sách. Đổi ô nào lưu ngay (lệnh mới `suaThongSo`, quyền **Thợ**, chỉ 4 cột `loaiKinh`, `loaiSap`, `mauSonNgoai`, `luuY`, thợ chỉ công trình mình phụ trách). Tạo mới và Sửa thông tin dùng cùng ô chọn. Không thêm cột: chữ ghép đúng cách phiếu nhập đang ghi; hàm tách / ghép và danh sách chọn chuyển từ phieuNhap.js sang `DomCongTrinh` (thêm HL101, Màu fim). Chữ cũ gõ tay được nhận từng chữ ("Kính 8.38 trà Thanh Đồng" → 8.38 mm, Thành Đồng, Màu Trà) nhưng giữ nguyên tới khi chọn lại. Sửa thêm: bản in không còn ghi "Sơn ngoài màu: Không" ("CÓ" chưa màu ghi "Sơn ngoài"); Lưu ý có xuống dòng sau "Bát to = …" làm hỏng phiếu điền sẵn. Bộ mới run-thongso.js; run.js 398, run-phieu 118 (cả .xlsx), cả 14 bộ đạt |
| GĐ13c: kiểu lắp từng tấm | Xong (17/12/2026), Web App **@66** | Mỗi tấm có ô chọn Kiểu lắp (cột mới sau "Nhà máy"), mặc định theo kiểu tầng; tấm khác kiểu tầng chữ đỏ, nút kiểu tầng đang chọn nền đỏ. Dữ liệu `tam.kieuLap` trong SoDo.json (trống = theo tầng, chọn lại kiểu tầng = bỏ kiểu riêng; rời Tùy chỉnh thì bỏ mức trừ riêng). Mức trừ theo kiểu tấm: Phủ khung giữ nguyên, Khung hèm cao −25, Lọt khung trừ mặc định, Tùy chỉnh theo tấm (chưa ghi thì theo tầng Lọt khung); mức trừ của tầng chỉ áp cho tấm cùng kiểu. Tầng có tấm Tùy chỉnh tự hiện 2 cột Trừ R/C. Đặt kính: mài xiết theo kiểu từng tấm (như cũ), thêm dòng thông tin "N tấm có kiểu lắp riêng khác tầng"; nhóm Tr không báo với tấm đã chọn kiểu. Bản số đo gốc (in, PDF, Excel): ô Kiểu lắp gộp theo đoạn tấm liền nhau cùng kiểu; so bản đã xác nhận tính cả kiểu và mức trừ Tùy chỉnh. Báo giá: tầng có tấm khác kiểu ghi nhãn "có tấm khác kiểu". Dán / phiếu nhập: đổi kiểu lắp giữa tầng **không tách tầng**; kiểu tầng = kiểu ghi ở hàng đầu của nhóm (để phiếu tải về rồi nhập lại không đổi gì), tấm khác kiểu mang kiểu riêng; khớp tầng có sẵn theo tên ưu tiên tầng cùng kiểu. Phiếu tải về ghi kiểu lắp mọi hàng. Vật tư tạm giữ kiểu tầng (13d sẽ đọc từng tấm). run.js 412, run-phieu 122, cả 14 bộ đạt |
| GĐ13d: vật tư nối thẳng thông số + kiểu lắp | Xong (17/12/2026), Web App **@67** | Loại kính theo kiểu lắp từng tấm (Lọt khung / Tùy chỉnh → cắt sập; Phủ khung, Khung hèm → không). Sơn ngoài theo ô ở form: CÓ / màu → cắt phôi sơn, Không → màu có sẵn, trống → chưa tính sập (chặn, nút "Điền ở Thông số công trình"), keo / bát / V inox vẫn ra. Màu sập theo ô Màu sập, màu keo mặc định theo màu sập. Bát to, Bát nhỏ, Kẹp định vị, V inox chép nguyên từ form (chữ không phải số → dòng để trống, ghi chữ ở quy cách; V inox trống → theo phụ kiện). Bỏ mục xác nhận Loại kính, Vai trò, Kiểu sập, Màu sập, V inox / mài góc, Kẹp thay bát, Số bát nhỏ; bỏ dòng "Kẹp thay bát". Công trình cũ chưa chọn Sơn ngoài → "Chưa tính" tới khi chọn. Danh sách màu chưa chuyển vào Cài đặt (form đã có "Khác…"). run-vattu viết lại (92), run-chuyen 117, run.js 412, cả 14 bộ đạt |
| GĐ13e: hình vẽ ở tab Số đo & vật tư | Xong (17/12/2026), Web App **@68** | Ô hình vẽ (Thêm / Thay / Gỡ) dưới lưới của tầng có tấm cần hình vẽ; tab Đặt kính chỉ xem, có nút sang tab Số đo. Bản số đo gốc in / PDF / Excel (ảnh) / Telegram kèm mục Hình vẽ sau bảng số đo. Xác nhận ghi mã hình từng tầng (`anhChup.hinh`); thay / gỡ / thêm hình sau đó → cần xác nhận lại; bản đã xác nhận in đúng hình đã xác nhận. Câu xác nhận nhắc tầng còn thiếu hình (không chặn). run.js 422, cả 14 bộ đạt |
| Màu keo ở thông số công trình | Xong (17/12/2026), Web App **@69** | User: màu keo lấy giá trị màu sập ngay khi nhập màu sập, ô vẫn sửa được. Ô **Màu keo** ở form Thông số công trình (dưới Loại sập); đổi màu sập (hoặc màu sơn ngoài có màu) thì keo lấy ngay màu đó, đổi loại sập cùng màu thì giữ. Cột mới `mauKeo` cuối CongTrinh (tự thêm khi lưu lần đầu), chỉ ghi khi khác màu sập; Sửa thông tin / phiếu nhập đổi màu sập thì máy chủ bỏ màu keo riêng (`DomCongTrinh.keoTheoSap`). Lệnh `suaThongSo` nhận `mauKeo` (thợ). Bỏ mục Màu keo ở Cần xác nhận vật tư (`MAU_KEO` cũ không dùng). Deploy = @68 + đúng 7 file màu keo (bản sao sạch, đã so). run.js 425, run-thongso 16, run-vattu 93, cả 14 bộ đạt |
| GĐ13f: thư mục tổng trên Drive | Xong (17/12/2026), Web App **@70** | Cài đặt → Drive & sao lưu: dán link thư mục tổng (kiểm tra mở được, có quyền Sửa), lưu `CauHinh.thuMucTongId`, tự chia sẻ cho mọi người như Hồ sơ V3 (Chia sẻ lại có thêm mục Thư mục tổng). Công trình mới tạo thư mục "tên khách – mã" trong đó; công trình đã có thư mục giữ chỗ cũ; thư mục tổng không mở được thì báo lỗi. Bỏ thư mục tổng → về Hồ sơ V3. @70 = @69 (màu keo) + 13f. run-tailieu 105, cả 14 bộ đạt |
| Bản vẽ in to, rõ số | Xong (19/12/2026), Web App **@71** | User: hình vẽ trong PDF đặt hàng nhà máy chỉ chiếm nửa trang, nhà máy không đọc được số. Đơn đặt kính và bản số đo gốc: mỗi tầng một trang ở cuối bản, hình hết bề ngang vùng in (186 mm; cao quá 250 mm thì thu theo chiều cao), PDF 300 dpi vẽ thẳng từ tệp gốc. `anhTamIn` luôn trả tệp gốc trên Drive, trên 4 MB đọc từng phần, không dùng ảnh thu nhỏ. Tải lên: bản vẽ của tầng và PNG giữ nguyên tệp gốc, ảnh khác nén cạnh dài 2480 (trước 2048); bản vẽ không nhận HEIC. Bản vẽ tải trước @71 vẫn là bản nén 2048. Cần thử trên Google thật: bản vẽ trên 4 MB. run-tailieu 112, cả 14 bộ đạt |
| Số đo viết tay qua Drive | Xong (19/12/2026), Web App **@72** | Quy trình của user: thợ chụp bản viết tay → Drive → ChatGPT điền phiếu trống → nhập vào app → gửi link thợ xác nhận. Tab Số đo có thẻ "Ảnh số đo viết tay" (chụp nhiều trang, xem lại rồi Gửi; nhóm tệp mới `so_do`), nút Phiếu trống vào Drive, Chép link mở thẳng tab Số đo. Chi tiết ở GD13.md. Cần thử trên Google thật: chụp gửi bằng điện thoại, ChatGPT đọc ảnh qua kết nối Drive. Hoãn, tính sau: trang A4 ngang cho bản vẽ ngang, nút Lưu Drive cho file tổng. run-tailieu 117, cả 14 bộ đạt |
| Nút Telegram ở tab Số đo | Xong (19/12/2026), Web App **@73** | Thanh File tổng có thêm Telegram cạnh In, PDF, Excel (nhân viên, quản trị; thợ không có): chọn nhóm, gửi PDF / ảnh / Excel của file tổng. Chú thích số đo gốc kèm link mở thẳng tab Số đo để thợ xác nhận. Cả 14 bộ kiểm thử đạt, gửi thử qua Telegram giả |
| GĐ14: ảnh, tệp thuộc về chủ file Dữ liệu | Đã đưa lên (20/12/2026), Web App **@74**; chờ chủ tạo script Kho ảnh và nối | Script riêng "Kho ảnh" chạy bằng tài khoản chủ, app nhờ nó tạo thư mục và mở phiên tải lên. Thêm nút "Chuyển tệp cũ về chủ" (đưa lên 26/12/2026, Web App **@75**, link mới). Cách cài: GD14.md |
| GĐ15: tấm đo 4 cạnh, số đo trên điện thoại | Đã đưa lên (26/12/2026), Web App **@75, link mới** (link cũ giữ @74) | Rộng trên / dưới, cao trái / phải, đường chéo. Lệch ≤ 20 mm lấy trung bình; lệch hơn: báo giá cạnh lớn, đơn nhà máy ghi 4 cạnh, m² theo đúng hình. Điện thoại: mỗi tấm một dòng, chạm mở bảng sửa tấm. Chi tiết: GD15.md |
| Keo silicone ghi m² gọn | Xong (16/12/2026), Web App **@52** | Dòng Keo silicone (đơn vật tư, bản in, bản xác nhận số đo gốc) ghi m² 2 chữ số lẻ: "108,67 m²" thay "108,671188 m²". Số chai vẫn tính từ m² đủ lẻ; phép so với bản đã chốt không xét quy cách nên bản cũ không báo đổi. Deploy = đúng @51 + dòng này (việc "in chung một bản" đang dở chưa đưa lên). 13 bộ đạt. [GD7](GD7.md) |
