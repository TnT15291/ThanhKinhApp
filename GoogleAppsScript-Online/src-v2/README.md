# src-v2 – Bản phát triển "Thành Kính V2"

Mọi thứ đang làm cho V2 nằm ở đây: code, tài liệu yêu cầu, file mẫu. Bản thật (`../src/`) không bị ảnh hưởng.

Cách tách và các ID của V2: xem [TACH-BAN-V2.md](TACH-BAN-V2.md).

## Thư mục

| Thư mục | Là gì | Đưa lên Google thế nào |
|---|---|---|
| [bang-tong-hop/](bang-tong-hop/) | Script của **Bảng Tổng Hợp V2** + Web App V2 (có mục **Số đo kính** `WebSoDo.gs` và **Vật tư** `WebVatTu.gs`, đều gọi TKLoi) | `clasp push` **trong thư mục này** (Script ID `1P_KhSR…`) |
| [loi/](loi/) | **Thư viện TKLoi** (Cách A, 06-12; bản 07-12): lõi thêm/xóa hàng 5 sheet, lệnh menu, lệnh điện thoại, bộ tính vật tư `VatTu.gs` (từ 07-12). Dùng chung cho mọi file khách và Web App V2 | `clasp push` trong thư mục này (Script ID `1wbu390…`, xem `.clasp.json.example`). Sửa xong chạy kiểm thử so sánh trước khi push |
| [file-mau/](file-mau/) | Script của **File Mẫu** (mỗi file khách sao từ nó): `Mã` + `DieuKhienDienThoai_BoSung` + `VatTu` = **vỏ mỏng gọi TKLoi** (`VatTu` chỉ còn lệnh menu gọi `TKLoi.tinhVatTu`, từ 07-12); `NangCapCongThuc` chạy trong file | `clasp push` trong thư mục này ("File Mẫu TEST – V2", Script ID `1wPTrDs…`, xem `.clasp.json.example`) |
| [tai-lieu/1-yeu-cau/](tai-lieu/1-yeu-cau/) | Yêu cầu của chủ: `docs.txt` (checklist 28 mục), `Checklist_NghiemThu…xlsx` (107 YC, kịch bản E2E), phụ lục nghiệm thu | Không đưa lên |
| [tai-lieu/2-vat-tu/](tai-lieu/2-vat-tu/) | Tính vật tư / cắt sập: đặc tả MS-1.1, bản bàn giao kỹ thuật, code MS-1.1 gốc (ChatGPT), file V3 xlsx | Không đưa lên |
| [tai-lieu/3-file-mau-xlsx/](tai-lieu/3-file-mau-xlsx/) | File Mẫu mới nhất (Bản chuẩn 06-12, BOT Bản gốc: hàng 8 đã tách ô) và công trình thật Đồng HP để đối chiếu | Không đưa lên |

Dùng chung với bản thật (để nguyên chỗ cũ):

- `../ban-goc-truoc-web/`: script gốc trước khi có web, chỉ để đối chiếu, không sửa.
- `../mau-excel/`: Bảng Tổng Hợp V2.3 và File Mẫu V2.3 (28-11, hàng 8 chưa tách).

## Quy tắc

1. **Mỗi dự án Apps Script là một thư mục riêng.** `clasp push` đẩy tất cả file `.gs/.html` trong thư mục lên dự án. Chạy ở `src-v2/` (thư mục cha) hay để lẫn code File Mẫu vào `bang-tong-hop/` sẽ đẩy nhầm `onOpen`/menu của File Mẫu lên Bảng Tổng Hợp.
2. **Tên file giữ đúng tên trên Apps Script** (`Mã.gs`, `4QuanLyKhachHangMoRong.gs`), để `clasp push` không đổi tên hay xóa file trên mạng.
3. **Trước khi push:** `clasp clone` V2 vào thư mục tạm rồi so với thư mục này. Có thể có người sửa thẳng trên trình chỉnh sửa Apps Script.
4. **Tài liệu không chứa code chạy.** Code MS-1.1 gốc trong `tai-lieu/2-vat-tu/` chỉ để tham khảo; bản dùng là `loi/VatTu.gs` (thư viện TKLoi, dùng chung cho menu, điện thoại và Web).
5. Chức năng thử trên V2 đạt → chép sang `../src/` (bản thật), ghi vào nhật ký trong TACH-BAN-V2.md.

## Thư viện TKLoi (Cách A)

Toàn bộ xử lý thêm/xóa hàng nằm ở **một chỗ**: dự án thư viện "Thành Kính – Lõi V2 (TEST)" (`loi/`). Script trong mỗi file khách chỉ còn vỏ: menu, cài trigger điện thoại, chuyển lệnh sang `TKLoi.*`.

- File khách gắn thư viện ở **chế độ phát triển** (`developmentMode: true` trong `file-mau/appsscript.json`): luôn chạy bản mới nhất đã `clasp push` của thư viện. Sửa thư viện một lần là mọi file khách dùng bản mới, không phải dán lại từng file.
  - Chế độ này chỉ chạy với tài khoản có **quyền Sửa dự án thư viện**. Ai dùng file khách (kể cả nhân viên thử V2) phải được chia sẻ quyền Sửa thư viện.
- **Bộ nhớ mẫu công thức** nằm ở sheet ẩn `__QLDK_BO_NHO__` trong file khách (trước ở Document Properties, thư viện và Web không đọc được). Lần chạy lệnh đầu tiên trên file cũ: tự chép bộ nhớ cũ sang.
- **Khóa theo file** (`khoaFile`): menu, điện thoại, Web chờ nhau trên cùng một file; file khác không phải chờ.
- Hàm công khai không có `_` cuối tên. Hàm có `_` là nội bộ, không gọi được qua `TKLoi.`.
- **Kiểm thử trước khi push thư viện:** bộ so sánh Node chạy bản cũ (Mã.gs 06-12 trước Cách A) và bản vỏ + TKLoi qua 29 thao tác menu/điện thoại, so từng ô, công thức, định dạng, ô gộp, bộ nhớ; thêm trường hợp file cũ chuyển sang giữa chừng, khóa bận, gọi kiểu Web. Kết quả 06-12: giống hệt (6/6 lượt, 0 lỗi).
- **Kiểm thử Web:** `loi/kiem-thu/run-web.js` nạp code `bang-tong-hop/` + TKLoi, gọi qua `api()`: sửa/thêm/xóa trên web cho kết quả giống hệt lệnh menu; kiểm tra quyền xem, xung đột, số sai, khóa bận, cấu trúc lệch.
- **Dòng phụ kiện** (cột Rộng là chữ, vd "V inox", không có Cao) không bị coi là hàng thừa khi *Xóa hàng thừa* (sửa 06-12).
- File khách tạo **trước** khi có vỏ (TEST01–07) vẫn chạy script cũ của chúng, không bị ảnh hưởng.

Mỗi file khách giữ bản **vỏ** riêng (vỏ ít khi đổi). Phần xử lý thì dùng chung.

## Số đo kính trên Web App V2

Trong trang chi tiết khách (Web App V2), mục **Số đo kính** → *Mở bảng số đo*. Đọc thẳng từ sheet Nhà Máy của file khách (hàng 13 đến TỔNG).

| Việc | Ai | Cách chạy |
|---|---|---|
| Xem Rộng / Cao / SL / m², nhóm kính, TỔNG | Mọi người có quyền xem | Chỉ đọc |
| Sửa số đo (Rộng, Cao, SL) | Nhân viên trở lên | Ghi đúng các ô đã đổi vào Nhà Máy; công thức các sheet khác tự tính. Rộng nhận chữ (phụ kiện); Cao, SL chỉ nhận số. `1.215` hiểu là 1215, `2,5` là 2,5 |
| Thêm hàng (nút + trên mỗi hàng hoặc *Thêm hàng cuối bảng*) | Nhân viên trở lên | `TKLoi.themHangCore`: thêm đồng bộ cả 5 sheet, giống menu. Ở ranh giới nhóm thì hỏi *Kính thường* / *Phủ Bì (Không trừ)* |
| Xóa hàng đã chọn / Xóa hàng thừa | Nhân viên trở lên | `TKLoi.xoaHangCore` / `timHangThua`, giống menu |

- Chạy dưới **khóa của file khách** (`TKLoi.khoaFile`): đang có người dùng menu hay điện thoại trên cùng file thì web báo "đang có thao tác khác" và không đổi gì.
- **Chống ghi đè:** web so giá trị lúc mở với giá trị hiện tại của từng ô sửa, và so bố cục nhóm/TỔNG. Ai đó sửa file trong lúc đang mở thì báo *xung đột*, tải lại, không ghi.
- Mỗi lần sửa ghi vào nhật ký web (tên file + nội dung), rồi đồng bộ lại dòng của khách trên Bảng Tổng Hợp.
- File khách **chưa có vỏ TKLoi** (tạo trước Cách A, vd TEST01–07): xem và sửa số đo bình thường. Thêm hàng lấy công thức từ hàng cùng nhóm nên vẫn đúng; riêng nhóm đang trống thì web không đọc được bộ nhớ mẫu cũ (nằm ở Document Properties của file). Script cũ trong file đó không dùng khóa theo file, nên đừng vừa bấm menu trong file vừa thêm/xóa trên web. **Nên thử trên file tạo từ File Mẫu TEST – V2 sau Cách A.**
- Tài khoản chạy Web App phải có **quyền Sửa thư viện TKLoi** (chế độ phát triển).

## Vật tư trên Web App V2 (07-12)

Trang chi tiết khách → mục **Vật tư** (`WebVatTu.gs`). Nút *Tính vật tư* chạy đúng bộ tính của menu Sheet và tab điện thoại (`TKLoi.tinhVatTu`, ở `loi/VatTu.gs`).

- Bộ tính chỉ **đọc** "Bảng Chốt Báo Giá Khách Hàng" và ghi 3 sheet: Kiểm Tra Vật Tư, Đơn Đặt Vật Tư, Cắt Sập. Không đụng 5 sheet đồng bộ.
- **Xem** (mọi vai trò): kết quả lần tính gần nhất lưu trong file khách (`TKLoi.docVatTu`), không tính lại.
- **Tính / lưu xác nhận** (Nhân viên trở lên): chạy trong khóa của file khách (`TKLoi.khoaFile`). Lựa chọn trên web ghi vào cột Xác nhận của sheet Kiểm Tra Vật Tư như điền tay; giá trị lúc mở lệch với sheet thì báo *xung đột*, không ghi.

## Tốc độ Web App V2: khóa theo file khách + bộ đệm Tổng quan (07-12)

**Sửa bước / sửa thông tin khách không còn giữ khóa Bảng Tổng Hợp trong lúc ghi.**

- Ghi file khách dưới **khóa của file đó** (`webFileLock_` → `TKLoi.khoaFile`), cùng cách với Số đo kính và Vật tư. Hai nhân viên sửa hai khách khác nhau không chờ nhau, cũng không phải chờ lượt đồng bộ 5 phút.
- Ghi xong mới giữ khóa Bảng TH chốc lát (`webSyncOneLocked_`, chờ tối đa 15 giây) để cập nhật dòng khách. Bảng TH bận lâu hơn thì web báo *đã lưu ở file khách, lần đồng bộ sau sẽ cập nhật* (dữ liệu không mất).
- Trong khóa file, web đọc lại cấu trúc bước của file và dấu lỗi cấu trúc rồi mới ghi. *Thêm/Bớt bước* giữ khóa từng file khi chèn/xóa cột (`khoaFileKhach_` trong `Mã.gs`), nên không thể ghi lệch cột.
- Đồng bộ **theo lịch** giữ khóa Bảng TH tối đa khoảng **1 phút** mỗi lượt (`TH23.limitLichMs`), phần còn lại kỳ sau làm tiếp. Đồng bộ chạy tay vẫn 3,5 phút.

**Tổng quan mở nhanh hơn:**

- Máy chủ: bộ đệm dùng chung (`CacheService`, `webDashboardCached_`), sống 5 phút. Bị bỏ ngay khi có lệnh giữ khóa Bảng TH (`run_`: menu, điện thoại, lệnh web), khi web cập nhật một khách, hoặc khi đồng bộ theo lịch có khách đổi. Sửa tay thẳng trên Bảng TH: cũ tối đa 5 phút.
- Trình duyệt: bản Tổng quan gần nhất lưu trên máy (`localStorage`, theo email). Mở web là hiện ngay, đầu trang báo *đang xem dữ liệu lưu lúc …, đang tải bản mới*; tải lỗi thì báo rõ đang xem bản cũ. Tài khoản bị gỡ quyền thì bản lưu bị xóa. Lệnh sửa vẫn đọc lại file khách và so giá trị cũ nên bản lưu cũ không ghi đè được gì.
- Kiểm thử: `loi/kiem-thu/run-web-khoa.js` (sửa bước/thông tin khi Bảng TH bận, file bận, đang thêm bước, xung đột; bộ đệm: trúng, bỏ, đọc dở, dữ liệu lớn cắt nhiều phần, Cache lỗi).
