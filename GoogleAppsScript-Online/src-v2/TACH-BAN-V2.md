# Tách bản thử nghiệm "Thành Kính V2"

Mục đích: có một bản Bảng Tổng Hợp riêng để thêm/bớt chức năng, **không đụng** dữ liệu, file khách, File Mẫu, Web App và nhóm Telegram của bản thật.

## Vì sao bản sao vẫn quét ra khách cũ

"Tạo bản sao" chép cả mã script **và bộ nhớ cài đặt (Document Properties)**. Code lấy thư mục để quét từ bộ nhớ này, nên V2 vẫn trỏ về bản thật:

| Bộ nhớ (tên khóa) | Ý nghĩa | V2 lúc mới chép |
|---|---|---|
| `TH_FOLDER_CHUNG_ID` | Thư mục khách để quét | thư mục khách **thật** |
| `TH_FILE_MAU_ID` | File Mẫu dùng khi thêm khách | File Mẫu **thật** |
| `TH_REGISTERED_FILE_IDS` | Danh sách khách đã đăng ký | 30 khách **thật** |
| `TH_V23_MASTER_ID` | Bảng Tổng Hợp mà Web App mở | Bảng Tổng Hợp **thật** |
| `TH_WEB_USERS`, `TH_WEB_TELEGRAM` | Người dùng web, nhóm Telegram | giống bản thật |

→ Khi chưa tách xong thì **không** dùng các lệnh Thêm khách, Sửa khách, Đồng bộ hay Xuất file trên V2: chúng sẽ ghi vào file khách thật và gửi vào nhóm Telegram thật.

## Các ID

| Thứ | ID / link |
|---|---|
| Thư mục TEST Thành Kính | https://drive.google.com/drive/folders/1lreVbAtsYCKVPBQ4SUwf4ea7efbQiqAw |
| Bảng Tổng Hợp V2 | https://docs.google.com/spreadsheets/d/1csxL4ensI3jXJjKrPBMQcr-CY3AbOFd9GrTxoNyUuZg/edit |
| Thư mục khách test ("Test Khách") | https://drive.google.com/drive/folders/1IxAUts3Apeu8bT7tSwTtEWKNlgmTz_Vx |
| File Mẫu test ("File Mẫu TEST – V2") | https://docs.google.com/spreadsheets/d/10XPeHmhslq61TX3LyBtTEsOPOcTz9uBQ2Sx1bmt41bo/edit |
| Script ID của V2 | `1P_KhSRnRlnFHSmhtoARI2Q15CpH92EjGF7Uk1GH2-uO-Kn5hu-4oTbBI` |
| Mã triển khai Web App V2 | `AKfycbwXHaJ8Yq-Mq8DfIfejU7Hl6rcVp2fXv8xUlWL-L0dyFxxJHcQeULu7gCZwhzbu7M2l` (phiên bản 5, 07-12) |
| Link Web App V2 | https://script.google.com/macros/s/AKfycbwXHaJ8Yq-Mq8DfIfejU7Hl6rcVp2fXv8xUlWL-L0dyFxxJHcQeULu7gCZwhzbu7M2l/exec |

Bản thật để nguyên: Script ID `1Vv_u8doUZeRWPWbHd8MckEI5fnmvigYJUlqB36hvYx5L8vPT7IaiHdGB`, code ở `src/`.

## Phần A: Tách dữ liệu (làm trong file V2, menu **TỔNG HỢP CẦU THANG**)

Làm đúng thứ tự:

- [x] **A1.** Tạo File Mẫu test trong thư mục TEST *(Claude đã làm: "File Mẫu TEST – V2")*.
- [x] **A2.** Chọn **Làm sạch dữ liệu & bộ nhớ test** → Có. Lệnh này xóa danh sách 30 khách cũ và dữ liệu từ hàng 4 trở xuống **trong V2**. Lệnh không mở và không sửa file khách nào.
- [x] **A3.** Chọn **Thiết lập Thư mục chung & File mẫu**:
  - Hộp 1: dán link thư mục **Test Khách** (ở bảng ID phía trên).
  - Hộp 2: dán link **File Mẫu TEST – V2**.
  - Kiểm tra: sheet `Cau_hinh_he_thong`, ô B1 phải là `1IxAUts3Apeu8bT7tSwTtEWKNlgmTz_Vx` và ô B2 phải là `10XPeHmhslq61TX3LyBtTEsOPOcTz9uBQ2Sx1bmt41bo`.
- [x] **A4.** Chọn **Cài đặt Web App (quản trị)** để Web App của V2 mở V2 thay vì bản thật. Nếu báo "Web App đã có quản trị…" thì mở V2 bằng tài khoản đang là quản trị ở bản thật rồi chạy lại.
- [x] **A5.** Chọn **1. Quét khách hàng mới**. Lệnh chỉ được thấy các file trong "Test Khách" (hiện có 1 file "A Đồng HP, Hành Lạc…").
  - ⚠️ **Muốn lấy file khách thật làm khách test:** tạo bản sao của file khách đó và đặt vào "Test Khách". Sau đó mở bản sao → sheet "Bảng Số Liệu Gốc" → ô **N12** → xóa ID cũ rồi gõ `(Tự động nhận diện khi quét)`. Nếu không làm vậy, N12 vẫn giữ ID của file gốc, lệnh quét báo "N12 có dữ liệu/ID khác; không ghi đè" và **không thêm khách**. Đây là cơ chế chống nhận nhầm bản sao thành file gốc, không phải lỗi.
- [ ] **A6.** Sau khi có Web App V2 (bước B4): vào **Cài đặt** của web V2 để xóa nhóm Telegram thật (hoặc thay bằng nhóm test) và bớt nhân viên không cần thử.

### Sau A2–A4, V2 còn dính gì với bản thật?

| Thứ | Còn dính? | Ghi chú |
|---|---|---|
| Thư mục khách, File Mẫu, danh sách khách | Không | Đã trỏ sang bản test |
| Web App mở bảng nào | Không | A4 đã ghi ID của V2. Link web thật vẫn mở bản thật |
| Trigger (đồng bộ 5 phút, điều khiển điện thoại) | Không | Trigger không được chép; trigger của bản thật chỉ chạy trên bản thật |
| Tài khoản đã nhận bàn giao bản thật | Không | V2 là file riêng, chỉ người được chia sẻ mới mở được |
| **Nhóm Telegram** | **Còn** | Xuất file trên web V2 sẽ gửi vào nhóm thật → làm A6 trước khi xuất |
| **Danh sách người dùng web** | **Còn (vô hại)** | Email nhân viên vẫn có vai trò trong V2, nhưng không mở được nếu chưa được chia sẻ file V2 |
| Sheet "Báo Cáo…", "Thao tác điện thoại", "Nhật ký Web App" | Chỉ là chữ cũ | Không nối đến file thật, có thể xóa nội dung |

Không cần chạy "Cài đặt điều khiển điện thoại" hay "Bật đồng bộ tự động" trên V2, trừ khi muốn thử đúng các chức năng đó.

## Phần B: Tách code

Code của V2 lúc chép **giống hệt** bản thật (đã so ngày 06/12/2026). Thư mục `src-v2/bang-tong-hop/` là bản code riêng của V2. Sửa code ở đây không ảnh hưởng `src/` và bản thật.

Tên file trong `src-v2/bang-tong-hop/` giữ đúng tên trên trình chỉnh sửa Apps Script: `Mã.gs` (= `Code.gs` ở `src/`) và `4QuanLyKhachHangMoRong.gs` (= `QuanLyKhachHangMoRong.gs`).

- [x] **B1.** Lấy **Script ID** của V2: mở V2 → Tiện ích mở rộng → Apps Script → biểu tượng ⚙️ **Cài đặt dự án** → mục **Mã tập lệnh** (Script ID). Script ID bắt đầu bằng số `1…`.
  ⚠️ Chuỗi bắt đầu bằng `AKfycb…` là **Mã triển khai** (Deployment ID), không dùng được ở bước này.
- [x] **B2.** Tạo `src-v2/bang-tong-hop/.clasp.json` từ `.clasp.json.example` rồi dán Script ID vào. File này không đưa lên git.
- [x] **B3.** Kiểm tra: chạy `clasp clone <Script ID>` trong một thư mục tạm, rồi so với `src-v2/bang-tong-hop/`. Hai bên phải giống nhau trước khi đẩy code lên lần đầu.
- [x] **B4.** *(Chỉ làm sau A2–A4: trước đó web V2 sẽ mở và sửa Bảng Tổng Hợp **thật**.)* Triển khai Web App V2: trong Apps Script của V2 → **Triển khai → Tạo bản triển khai mới → Ứng dụng web**. Cài đặt quyền chạy được lấy theo `appsscript.json`, giống bản thật. Lưu **Mã triển khai** và **link /exec** vào bảng ID ở trên. Link này khác link nhân viên đang dùng.

### Khi thêm/bớt chức năng trên V2

```
cd ThanThangApp/GoogleAppsScript-Online/src-v2/bang-tong-hop
# sửa code...
clasp push                                  # đẩy code lên dự án V2
clasp deploy -i AKfycbwXHaJ8Yq-Mq8DfIfejU7Hl6rcVp2fXv8xUlWL-L0dyFxxJHcQeULu7gCZwhzbu7M2l -d "V2 – mô tả thay đổi"   # cập nhật Web App V2, giữ nguyên link
clasp deployments                           # kiểm tra số phiên bản mới
```

Mở file V2 và tải lại trang (F5) để menu nhận code mới.

### Giữ hai bản đồng bộ

- Sửa lỗi ở `src/` (bản thật) → chép phần sửa sang `src-v2/bang-tong-hop/` nếu V2 cũng cần.
- Chức năng thử trên V2 đạt yêu cầu → chép sang `src/` rồi triển khai bản thật theo quy trình cũ.
- So nhanh hai bản bằng lệnh: `diff src/Code.gs src-v2/bang-tong-hop/Mã.gs` (tương tự cho các file khác).

## Nhật ký

| Ngày | Việc |
|---|---|
| 06/12/2026 | Tìm ra nguyên nhân quét ra khách cũ (bộ nhớ cài đặt bị chép theo). Tạo "File Mẫu TEST – V2". Tạo `src-v2/` từ code đang chạy. Chờ Script ID của V2. |
| 06/12/2026 | Nhận Script ID V2. `clasp clone` V2: code khớp 100% với `src-v2/` (appsscript.json chỉ khác thứ tự dòng). Đã tạo `src-v2/.clasp.json`; chưa cần `clasp push`. Chờ A2–A4 rồi làm B4. |
| 06/12/2026 | Quét V2 không ra khách: file test chép từ khách thật nên N12 còn ID gốc `1W_kjAQ…`. Claude đã đặt lại N12 = "(Tự động nhận diện khi quét)" trong bản sao. |
| 06/12/2026 | Người dùng làm xong A2–A5 (quét ra 1 khách, N12 đã nhận ID bản sao). Claude tạo Web App V2: `clasp deploy` → phiên bản 1, mã `AKfycbwXHaJ8…`. Còn A6 (Telegram/người dùng). |
| 06/12/2026 | Sửa gấp "hàng 8 tách ô" (File Mẫu mới: C8 là nhãn "Sập 25mm:", D8 dropdown, G8 màu sơn ngoài). Web đọc/ghi từng ô giá trị (khóa `8D`, `8G`), không ghi đè nhãn C8; file khách cũ (giá trị ở C8) giữ nguyên. Sửa trong `src/` rồi chép sang `src-v2/` (`WebData.gs`, `App.html`). Thử Node 24/24. Đẩy lên **V2 phiên bản 2**. Bản thật chưa đẩy, chờ thử trên V2. |
| 06/12/2026 | Sắp xếp lại `src-v2/`: code Bảng Tổng Hợp V2 chuyển vào `bang-tong-hop/` (chạy `clasp` ở đó), script File Mẫu (`src-mau-dat-hang/` cũ) vào `file-mau/`, tài liệu yêu cầu / vật tư / xlsx mẫu vào `tai-lieu/`. Code không đổi. Xem `src-v2/README.md`. |
| 06/12/2026 | Đợt 1 (đối chiếu 107 YC): viết `src-v2/file-mau/NangCapCongThuc.gs` + sửa `capNhatDongTong_`, menu trong `Mã.gs`. Chưa dán lên "File Mẫu TEST – V2". |
| 06/12/2026 | Gắn script vào "File Mẫu TEST – V2" (Script ID `1wPTrDs8bNgYU5qe93cBSO0WpXs2zX5AXBs5MmXOZssiQL98ZNhOgOD6o`, chưa có `VatTu.gs`). Lần chạy đầu: mọi công thức báo #ERROR! vì file locale vi_VN cần dấu `;`. Đã sửa (`nccLocal_`; `mauDongTong_` nhận cả `,` và `;`), chạy lại: hết lỗi. Đã nhập thử rồi trả về trống: kính 1215×2000 SL2, phụ kiện "Tay nắm" SL3 × 150.000, kính thiếu chiều cao, Phủ Bì 1000×1000. Kết quả đúng: Nhà Máy trừ 15, Phủ Bì không trừ, không ra số âm; TỔNG SL = 3; Báo Giá 2.880.000; Chênh lệch Biên Bản −1 / −2,43; Loại sập ghép đúng. Bảng Kê cột I đổi định dạng `#,##0.0` → `#,##0` (trên file test, và trong script cho lần nâng cấp sau). |
| 06/12/2026 | Dán `VatTu.gs` lên "File Mẫu TEST – V2" (clasp push; 3 tệp còn lại trên mạng đã khớp `src-v2/file-mau/` trước khi đẩy, đối chiếu lại sau khi đẩy: khớp). Sửa trước khi dán: công thức Thành tiền của Đơn Đặt Vật Tư viết dấu `,` → thêm `vtLocal_` đổi sang `;` cho file vi_VN. Chưa chạy *Tính vật tư* trên Sheets thật. |
| 06/12/2026 | **Cách A – thư viện TKLoi.** Tạo dự án thư viện "Thành Kính – Lõi V2 (TEST)" (Script ID `1wbu39086e4s0ISqCe-SKQblixWUWqaYc53Bzdur8mqbm6LKDzk7ppOy7`, phiên bản 1, nằm ở My Drive gốc) từ `src-v2/loi/`: lõi thêm/xóa hàng, lệnh menu, lệnh điện thoại; bộ nhớ mẫu chuyển sang sheet ẩn `__QLDK_BO_NHO__`; khóa theo file. "File Mẫu TEST – V2": `Mã` + `DieuKhienDienThoai_BoSung` thành vỏ gọi TKLoi (developmentMode), đẩy bằng clasp từ `src-v2/file-mau/`, đối chiếu lại: khớp. Kiểm thử so sánh Node: 29 thao tác × 6 lượt giống hệt bản cũ. **Chưa chạy trên Sheets thật.** Bước sau: Web App V2 gọi TKLoi để nhập/sửa số đo, thêm/xóa hàng. |
| 06/12/2026 | **Web V2: Số đo kính.** Thêm `bang-tong-hop/WebSoDo.gs` + mục *Số đo kính* trong trang khách (`App.html`, `Styles.html`): xem, sửa Rộng/Cao/SL, thêm hàng (hỏi nhóm ở ranh giới), xóa hàng chọn, xóa hàng thừa; tất cả gọi TKLoi dưới khóa file khách, chống ghi đè bằng so giá trị cũ + bố cục. Bảng TH V2 gắn thư viện TKLoi (developmentMode). Sửa lõi: *Xóa hàng thừa* không xóa dòng phụ kiện (Rộng là chữ). Kiểm thử: `run-loi.js` 6/6, `run-web.js` OK, Playwright giao diện máy tính + điện thoại OK. `clasp push` thư viện + Bảng TH V2 (trên mạng trước khi đẩy khớp commit cuối), `clasp deploy` → **V2 phiên bản 3**. **Chưa thử trên Sheets thật.** |
| 07/12/2026 | **Bản thật: sửa hàng 8 tách ô** (commit `e806217`). Trước khi đẩy: code trên mạng (HEAD và phiên bản 38 "v2" do người khác tạo, cùng code) khớp `src/` trước bản sửa. Chỉ thay `App.html` + `WebData.js`, `clasp push`, `clasp deploy` link nhân viên → **phiên bản 39** "V4.0". Kéo lại phiên bản 39 đối chiếu: khớp. |
| 07/12/2026 | **Web V2: nút Tính vật tư.** Bộ tính vật tư (MS-1.1) chuyển từ `file-mau/VatTu.gs` vào thư viện: `loi/VatTu.gs` (`TKLoi.tinhVatTu`, `TKLoi.docVatTu`); `file-mau/VatTu.gs` còn là vỏ gọi thư viện; tab điện thoại dùng bộ tính của thư viện. Web: `bang-tong-hop/WebVatTu.gs` + mục *Vật tư & cắt sập* trong trang khách: nút *Tính vật tư* (Nhân viên), chọn các mục xác nhận ngay trên web (ghi vào cột E sheet Kiểm Tra Vật Tư, chống ghi đè), xem đơn đặt vật tư + nhóm cắt sập, link sang 3 sheet, nút Xuất & gửi Telegram (Quản trị). Bản tóm tắt lần tính lưu ở sheet ẩn `__QLDK_BO_NHO__` (khóa `TKVT_KET_QUA`). Kiểm thử: `loi/kiem-thu/run-vattu.js` 50/50 (báo giá thật Đồng HP: 57 tấm, 108,671188 m², 168 đoạn, cận dưới 43, xếp 44 cây; 3 sheet giống hệt bản VatTu.gs cũ; menu/điện thoại/Web cùng kết quả), `run-loi.js` 6/6, `run-web.js` OK, Playwright máy tính + điện thoại. Trên mạng trước khi đẩy khớp commit `9e2b177`. `clasp push` thư viện + File Mẫu TEST – V2 + Bảng TH V2, `clasp deploy` → **V2 phiên bản 4**. **Chưa thử trên Sheets thật.** |
| 07/12/2026 | **Web V2: khóa theo file + bộ đệm Tổng quan** (mục #1, #3 đề xuất tối ưu). Sửa bước/thông tin ghi file khách dưới `TKLoi.khoaFile`, chỉ giữ khóa Bảng TH lúc cập nhật khách; Thêm/Bớt bước giữ khóa từng file; đồng bộ theo lịch tối đa ~1 phút/lượt. Tổng quan: `CacheService` (5 phút, bỏ khi có thay đổi) + bản lưu trên máy (`localStorage`). Kiểm thử: `run-web-khoa.js` OK, `run-web.js` OK, `run-loi.js` OK, giao diện trong Chrome (lưu/hiện ngay/lỗi mạng/mất quyền) OK. Trên mạng trước khi đẩy khớp repo; `clasp push` Bảng TH V2, kéo lại đối chiếu: khớp. TKLoi không đổi. Commit `af67591`, `clasp deploy` → **V2 phiên bản 5** (phiên bản 4 là Vật tư trên web). **Chưa thử trên Sheets thật.** |
