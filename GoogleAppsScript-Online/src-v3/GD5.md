# GĐ5 – Bản in & chứng từ

Mục tiêu (KE-HOACH.md mục 5): thay 4 sheet in của File Mẫu bằng các tab của trang công trình. Bốn chứng từ là Báo giá, Đặt kính, Bảng kê và Biên bản. Mỗi chứng từ có bản nháp tự lưu và **chốt vN**. Bản đã chốt in lại y nguyên.

Theo cách làm đã thống nhất, phần nào đang chờ câu trả lời thì gác lại (mục "Để sau"). Phần xuất file qua Mẫu in Google Sheets chờ phép thử **d** (GD0.md). Hiện tại in bằng hộp in của trình duyệt, chọn "Lưu dưới dạng PDF" để có file.

## Đã làm (08/12/2026)

| Phần | File | Nội dung |
|---|---|---|
| Tính toán | `domain/chungTu.js` (mới) | **Điều chỉnh theo đường dẫn**: mỗi ô là một đường dẫn, ví dụ `donGia`, `giaTang.<tầng>`, `giaTam.<tấm>`, `giaPhuKien.<id>`, `chietKhau.giaTri`, `vat.phanTram`, `ghiChuIn`. Hai người sửa khác ô thì gộp; sửa cùng ô thì người sau được báo, số của người trước giữ nguyên.<br>**Ảnh chụp** (`anhChup`): toàn bộ số để in một chứng từ. Bản xem trước và bản chốt dùng **cùng một hàm**.<br>**Đặt kính**: kích thước nhà máy, giá nhập/m² chung hoặc theo tầng, tiền hàng nhập.<br>**Cảnh báo trước khi đặt** (YC-057).<br>**So khác biệt** với bản chốt |
| Số đo | `domain/soDo.js` | Thêm thao tác `suaNT` / `xoaNT` để ghi số nghiệm thu thực tế. Có Hoàn tác, xung đột theo ô, lưu chung hàng đợi của Số đo.<br>`nghiemThu()` có thêm chênh SL, tổng chênh và số tấm đã nhập |
| Máy chủ | `server/ChungTu.gs` (mới), `Api.gs`, `Cfg.gs` | `docChungTu` (Xem): bản nháp, danh sách bản chốt, ảnh chụp bản chốt mới nhất của từng loại, thông tin công ty, mức trừ.<br>`luuChungTu` (Nhân viên): áp đường dẫn trong khóa, 1 dòng nhật ký gọn.<br>`chotChungTu` (Nhân viên): tính lại từ số đo và bản nháp **mới nhất** trong khóa.<br>`docBanChot` (Xem): mở lại một bản chốt.<br>Bảng ChungTu thêm cột `anhChup2` (xem "Cần làm") |
| Quy tắc chốt | `server/ChungTu.gs` | Không chốt khi số khác số người dùng đang thấy, hoặc số đo / bản nháp vừa bị người khác sửa. Khi đó trả mã `DA_DOI`, trình duyệt tải lại.<br>Báo giá phải đủ giá mới chốt được. Bảng kê cần báo giá đã chốt.<br>**Chốt báo giá → `CongTrinh.giaTri`**, nên công nợ tính theo số đã chốt.<br>**Chốt đặt kính → `ChiPhi` "kinh_nhap" tự động** (`tuDong`). Dòng chi phí đã sửa tay (`tuDong` = sai) thì không ghi đè |
| Tab Báo giá | `client/ManBaoGia.html` | Ô đơn giá chung, ngày báo giá, chiết khấu (% hoặc đ), VAT, làm tròn (tổng / từng dòng), lưu ý trên bản in.<br>Giá theo tầng (để trống là theo giá chung), giá phụ kiện, "Giá riêng từng tấm".<br>Ô tổng ghi rõ số dòng còn thiếu giá.<br>Có danh sách bản đã chốt. Khi số đo hoặc giá đã đổi so với bản chốt, hiện khung **"Đã thay đổi sau bản chốt vN"** kèm danh sách thay đổi.<br>Xem trước A4 |
| Tab Đặt kính | `client/ManDatKinh.html` | Cảnh báo trước khi đặt, xếp theo mức: Nên sửa / Lưu ý / Thông tin.<br>Bảng hiện số đo, mức trừ, kích thước đặt, m², **ghi chú nhà máy sửa tại chỗ** (lưu vào số đo), tiền nhập.<br>Đơn hàng: trạng thái (Nháp / Đã gửi / Đã nhận), nhà cung cấp, giá nhập, ngày đặt, ngày hẹn giao, ghi chú.<br>Giá nhập riêng theo tầng.<br>Bản in **không** có giá nhập |
| Tab Nghiệm thu | `client/ManNghiemThu.html` | **Biên bản**: nhập rộng, cao, SL thực tế từng tấm; để trống là theo đơn. Enter hoặc ↑ ↓ để sang tấm khác. Chênh lệch tự tính. Nút "Trả về theo đơn" có Hoàn tác. Thợ được giao cũng nhập được. Bản in có ô chữ ký.<br>**Bảng kê**: lấy từ báo giá đã chốt mới nhất, nên sửa số đo sau đó không làm đổi bảng kê |
| Dùng chung | `client/ChungTu.html` (mới), `ManSoDo.html` | Tự lưu nháp: gom thay đổi khoảng 0,7 giây, mất mạng thì tự gửi lại, trạng thái hiển thị đúng thật.<br>Trước khi chốt thì gửi hết thay đổi đang chờ.<br>Hộp xem bản chốt, nút In / Lưu PDF.<br>Bản in A4 theo bố cục sheet cũ: đầu trang công ty, 6 dòng thông tin, bảng 2 hàng tiêu đề, TỔNG, bằng chữ, lưu ý. Chân trang ghi mã công trình và "bản chốt vN" hoặc "bản nháp".<br>`V3.SODO` cho các tab khác dùng chung số đo; Số đo chỉ vẽ khi tab Số đo đang mở |
| Trang công trình | `ManChiTiet.html`, `Index.html`, `App.html`, `Styles.html` | Bật 3 tab. Ô "Báo giá" ở Tổng quan dẫn sang tab. Thêm biểu tượng in và khóa, kiểu A4 và kiểu khi in |

Web App **@12** (`phienBan` 'V3 GĐ5+6', deploy chung với GĐ6 Thu chi và giao diện mới).

## Tiêu chí "xong khi" – kết quả trên máy

| Tiêu chí | Kết quả |
|---|---|
| Báo giá Đồng HP in ra đúng từng số như file cũ | Đạt: cả 57 dòng TT, Rộng, Cao, DTích, SL, ∑ m², đơn giá, thành tiền khớp hàng 13–69; phụ kiện khớp hàng 70–71; 108,671188 m²; **78.046.340 đ**; bằng chữ; lưu ý VAT |
| Sửa số đo sau chốt → báo khác biệt | Đạt: rộng tấm 1 từ 1284 thành 1300 thì hiện "1 dòng đổi số, tổng +…" và chi tiết "rộng 1284 → 1300" |
| Chứng từ đã chốt in lại không đổi | Đạt: sau khi sửa số đo, mở lại v1 vẫn là 1284 và 78.046.340. Bảng kê theo báo giá đã chốt |
| E2E-01 (phần in) | Đạt trên máy: số đo → báo giá → chốt → đặt kính (lọt khung trừ 15, phủ bì giữ nguyên) → bảng kê → biên bản |
| E2E-06 | Đạt phần chứng từ: số thực tế, chênh lệch, Hoàn tác, chốt biên bản. **Xuất PDF/Excel vào Drive và gửi Telegram chưa làm** (chờ d) |

Kiểm thử máy: `node kiem-thu/run.js` đạt **270 phép kiểm**, có 6 nhóm GĐ5:
- đường dẫn và xung đột;
- Đồng HP từng số;
- đặt kính và cảnh báo;
- biên bản;
- máy chủ: nháp, chốt, `DA_DOI`, giá trị công trình, in lại, chi phí kính nhập, quyền, nhật ký.

Thử trình duyệt 36 bước, không trượt bước nào (kịch bản ở thư mục tạm, chạy bằng `chay.sh`, xem thử ở cổng 8766). Đã thử:
- tự lưu, chốt, khác biệt, mở bản chốt, In (vùng in 1 trang A4, tên file), tạo PDF A4;
- đặt kính có ghi chú nhà máy, chốt khi còn cảnh báo;
- biên bản bằng bàn phím, Hoàn tác, bảng kê;
- vai trò Xem chỉ đọc;
- điện thoại 390px không tràn ngang.

Kịch bản GĐ4 chạy lại vẫn đạt (`xem-thu.js --trong` giữ TK-26-031 trống như trước).

## Chọn tạm (chờ trả lời, đổi được không phải viết lại)

| Câu | Đang chọn |
|---|---|
| 1. Làm tròn | Mặc định chỉ làm tròn tổng. Tab Báo giá có nút chuyển sang "Từng dòng" cho từng báo giá |
| 2. Đơn giá | Giá chung, ghi đè theo tầng, ghi đè theo tấm |
| 5. Bản in giữ y hệt hay làm gọn | Giữ bố cục sheet cũ. Tiêu đề "Bảng Kê Khối Lượng" và "Biên Bản Nghiệm Thu – Bàn Giao" cùng ô chữ ký là chọn tạm, cần sếp xem |
| Tiền hàng nhập | = m² nhà máy (sau trừ) × giá nhập/m². Cần xác nhận cách tính ở sheet Tài chính cũ |

## Cần làm trên Google

1. Chạy lại menu **THÀNH KÍNH V3 → 1. Cài đặt / kiểm tra cấu trúc** để bảng ChungTu có thêm cột `anhChup2`. Chưa có cột này thì công trình trên khoảng 250 tấm sẽ báo "quá dài" khi chốt; công trình nhỏ hơn vẫn chốt được.
2. Thử trên app: làm báo giá cho một công trình, chốt, sửa một số đo, xem khung khác biệt, rồi In / Lưu PDF.

## Để sau

- **Đã làm không cần phép thử d (08/12/2026, Web App @15) — Báo giá:** nút **PDF**, **Excel**, **Telegram** (thanh trên tab Báo giá + hộp bản đã chốt).
  - Tệp tạo trên trình duyệt từ ảnh chụp chứng từ (`client/XuatFile.html`, V3.XUAT): PDF + ảnh trang bằng html2canvas/jsPDF (cắt trang ở ranh giới dòng, lặp tiêu đề bảng), Excel bằng ExcelJS (ghi số, không công thức). Thư viện nạp từ jsDelivr khi bấm.
  - `server/Telegram.gs`: `dsNhomTG`, `guiTG` (nhân viên trở lên; kiểm tra loại tệp theo byte đầu; tài liệu trước, ảnh album ≤ 10; gửi bản chốt → `daGui`; nhật ký `gui_tg`), `logoCongTy` (logo dạng data URL).
  - Bản nháp khớp bản chốt mới nhất → xuất/gửi chính bản chốt. Gửi bản nháp có cảnh báo.
  - Test: `kiem-thu/run-telegram.js` (35). Cần thử thật: tải tệp trong khung Apps Script, gửi vào nhóm thật, logo.
- **Bảng kê, Đặt kính, Biên bản (08/12/2026, Web App @16):** cùng 3 nút ở tab Đặt kính và Nghiệm thu (cả Biên bản lẫn Bảng kê) và hộp bản đã chốt.
  - Excel theo bố cục bản in từng loại (`MAU` trong XuatFile.html): đặt kính 8 cột (không có giá nhập, như bản in), biên bản 12 cột (chênh lệch có dấu, 0 để trống), bảng kê như báo giá + chữ ký 2 bên.
  - `V3.CTU.banXuat(id, loai)`: dùng bản chốt mới nhất khi khớp cả dòng lẫn phần đầu/chân bản in (khách, lưu ý, nhà cung cấp, ngày hẹn giao, tổng); khác → bản nháp.
  - Chú thích Telegram theo loại (khung màu như V2); đặt kính không ghi tiền hàng nhập.
- **Lưu Drive (09/12/2026, Web App @24):** nút **Lưu Drive** cạnh PDF / Excel / Telegram (nhân viên trở lên; thanh trên các tab và hộp bản đã chốt).
  - Hộp thoại: chọn PDF và/hoặc Excel (nhớ lựa chọn lần trước); bản nháp có cảnh báo; bản chốt đã lưu rồi thì báo "Bản vN đã có trong Drive: PDF lúc …" (so đầu ghi chú + loại tệp, vì tên trên Drive có thể bị cắt khi tên khách dài).
  - Tệp tạo trên trình duyệt như nút PDF / Excel, rồi đưa vào hàng tải lên của tab Ảnh & tệp (`V3.ANH.themTep`, GĐ12): nhóm **Giấy tờ**, ghi chú "Báo giá – bản chốt v1 · <người> lưu từ app", có tiến độ ở góc dưới, mất mạng thì Thử lại. Máy chủ không thêm lệnh mới (dùng `taiLenBatDau` / `taiLenPhan`).
  - Đây cũng là đường thay thế nếu tải tệp thẳng về máy bị chặn trong khung Apps Script.
  - Thử trình duyệt: 11/11 bước (nháp PDF + Excel → tab Ảnh & tệp nhóm Giấy tờ; chốt v1 → lưu → lần 2 báo "đã có"; vai trò Xem không có nút; Đặt kính, Nghiệm thu có nút; điện thoại).
  - Thợ thấy các tệp này ở tab Ảnh & tệp (và trong Drive, vì thư mục Hồ sơ V3 chia sẻ quyền Sửa cho thợ từ GĐ12). Không lộ thêm gì: thợ vốn xem được tab Báo giá (chỉ đọc). Nếu sau này ẩn giá với thợ thì phải ẩn cả nhóm Giấy tờ.
- **Chờ phép thử d:**
  - File Mẫu in V3 (Google Sheets) và `InAn.gs`: chép mẫu, ghi số, xuất PDF/xlsx từ Google Sheets (lưu PDF/Excel vào thư mục Hồ sơ đã có bằng nút Lưu Drive ở trên).
  - "Mở bản Google Sheets".
  - Cột `pdfId`.
- **Chờ câu 5:** so bố cục bản in với sếp trên 2 công trình khác ngoài Đồng HP.
- Danh mục nhà cung cấp (ô gợi ý ở Đặt kính) làm ở GĐ8 Cài đặt.
