# GĐ9 – Chuyển dữ liệu cũ

Mục tiêu (KE-HOACH.md mục 5): `ChuyenDuLieu.gs` đọc file khách V2.3/V2.4, chỉ đọc, không sửa file cũ. Màn "Duyệt trước khi nhập" cho từng khách.

Xong khi đạt E2E-08:
- nhập 50 file thử;
- tổng giá trị, đã thu, còn nợ khớp Tổng Hợp Tháng;
- Đồng HP qua V3 in ra khớp file cũ.

## Đã làm (08/12/2026)

| Phần | File | Nội dung |
|---|---|---|
| Đọc file cũ | `domain/chuyenDuLieu.js` (mới, `DomChuyen`) | Hàm thuần `doc(raw, opts)`: nhận mảng ô của 5 sheet, trả công trình, số đo, điều chỉnh báo giá, bước, phiếu thu, chi phí, đối chiếu và cảnh báo. Chạy được trong Node, trên máy chủ và trên trình duyệt |
| Máy chủ | `server/ChuyenDuLieu.gs` (mới), `server/Db.gs` (`dbThemNhieuK_`), `server/Api.gs` | Ba lệnh ngắn, chỉ Quản trị dùng: `chuyenDanhSach` (link file hoặc thư mục, tối đa 200 file), `chuyenDoc` (đọc một file, không ghi gì), `chuyenNhap` (đọc lại, so dấu, ghi, rồi chốt báo giá nếu được chọn). Mỗi bảng ghi một lần: nhập một khách chỉ mất vài lần ghi |
| Màn hình | `client/ManChuyen.html` (mới), `client/ManCaiDat.html`, `client/Index.html` | Cài đặt có thêm phần **Dữ liệu cũ**: dán link → Lấy danh sách → **Đọc tất cả** (đọc lần lượt từng file) → mỗi file có trạng thái Khớp / Lệch – xem lại / Lỗi / Đã chuyển. **Duyệt** mở hộp "Duyệt trước khi nhập" (chi tiết ở dưới). **Nhập các file khớp** nhập hàng loạt, có hỏi xác nhận |
| Kiểm thử | `kiem-thu/run-chuyen.js` (mới, 85 phép kiểm), `kiem-thu/du-lieu/dong-hp-v2.json` (mới), `kiem-thu/gia-lap.js` (`giaLapFileCu`), `kiem-thu/xem-thu.js` | Đồng HP thật (đọc từ file xlsx của khách), file V2.4 tự dựng, máy chủ, và E2E-08 với 50 file |

Hộp "Duyệt trước khi nhập" có:
- thông tin khách;
- bảng đối chiếu 5 số với file cũ;
- các điều cần biết;
- số đo theo tầng, có kiểu lắp;
- đơn giá;
- tiến độ;
- tiền;
- ô "Chốt báo giá v1 ngay khi nhập".

## Lấy gì từ đâu

| V3 | File cũ |
|---|---|
| Tên, địa chỉ, loại kính, lưu ý | C5, C6, C7, C10 |
| Số điện thoại | V2 không có ô riêng. App tìm số trong tên, địa chỉ, lưu ý. Nếu số gõ kèm tên thì bỏ khỏi tên |
| Loại sập, màu sơn ngoài | V2.4 tách hàng 8 thành nhiều cặp "nhãn: giá trị". Ví dụ `C8 "Sập 25mm:"` → giá trị ở D8 → loại sập "Sập 25mm: Màu Trắng"; "Sơn ngoài màu:" → giá trị ở G8. Bản cũ hơn: C8 là giá trị |
| Ngày lắp | C9. Không đọc được thì ghi vào Lưu ý và báo |
| Ngày đặt | Ngày trong H4 "Ngày:29/11/2026". "Ngày:…./11/2026" thì để trống |
| Link Drive | N11, nếu là link |
| Bước | Hàng 3 từ cột N ("Bước 1" … "[HẾT_QUY_TRÌNH]"), hàng 4 là tên, hàng 5–9 là ngày, tiền, người, trạng thái, ghi chú. Ghép với bước V3 theo thứ tự nếu cùng tên; khác tên thì tìm theo tên; không thấy thì ghép theo thứ tự và báo. Ngày hay trạng thái lạ thì ghi vào ghi chú bước và báo |
| Phiếu thu | "Tiền liên quan" là số → phiếu thu gắn bước, ngày của bước (không có thì lấy ngày đặt). Là chữ thì ghi vào ghi chú |
| Số đo | Gốc từ hàng 13 đến dòng TỔNG, nhóm theo cột B như TKLoi. Các nhóm "Phủ Bì ( Không trừ ) n" liền nhau gộp thành tầng **Phủ bì**, ký hiệu Tr1, Tr2…; "Mặt ( Lọt Khung ) n" gộp thành tầng **Mặt**, ký hiệu M1… Hàng 0×0 và hàng trống bị bỏ. Tấm thiếu một chiều vẫn chuyển, vào "Cần xem lại" |
| Ký hiệu, đơn giá | Lấy ở Báo giá cùng hàng, vì Báo giá được sửa riêng (Đồng HP: Tr1–Tr7, M) |
| Phụ kiện | Chữ ở cột Rộng của Gốc (V2.4). Hoặc chữ chỉ có ở Báo giá (Đồng HP hàng 70–71: Gốc ghi 1×1, Báo giá ghi "Vinox cây 3m", "Sơn sập") → theo Báo giá, có báo |
| Báo giá sửa riêng kích thước / SL | V3 lấy theo số đo và báo từng hàng |
| Kiểu lắp | So Rộng/Cao của Nhà Máy với Gốc theo từng tầng, lấy mức trừ gặp nhiều nhất: 0/0 → Phủ bì; bằng mức mặc định (15/15) → Lọt khung; khác → Tùy chỉnh, kèm mức trừ. Tấm trừ khác tầng thì giữ mức trừ riêng của tấm. Không có số Nhà Máy thì đoán theo tên nhóm |
| Ghi chú nhà máy | Nhà Máy cột H (Đồng HP: "Mài siết 4 cạnh") |
| Nghiệm thu | Biên Bản H/I/K (thực tế) khác số đặt → `soDo.nghiemThu`, chỉ trường nào khác |
| Đơn giá báo giá | Giá gặp nhiều nhất là đơn giá chung. Tầng nào cùng một giá khác thì ghi đè theo tầng; còn lại ghi đè theo tấm; phụ kiện có giá riêng. Ngày báo giá = ngày đặt |
| Chi phí | Sheet Tài chính: "Tổng tiền nhập" → kính nhập, mã `<ct>:kinh_nhap`, không tự động, nên chốt đặt kính sau này không ghi đè và không cộng trùng. "chi phí công trình" và "Chi phí ngoài" → chi phí khác |
| Giá trị công trình | Z6 của file cũ, để công nợ khớp Tổng Hợp. Nếu chọn chốt báo giá v1 thì lấy theo bản chốt (lệch tối đa 1 đ do làm tròn: 78.046.340,02 → 78.046.340). File cũ ghi 0 vì chưa có giá thì V3 để trống ("chưa xác định") |
| Trạng thái công trình | Đủ bước Đã xong → Xong; còn lại → Đang làm. Bước hiện tại và sự cố tính như GĐ3 |
| Nguồn | `nguon = 'v2'`, `fileCuId` = mã file cũ |

## Đối chiếu và quy tắc nhập

So với file cũ:
- Số tấm và Tổng m² so với dòng TỔNG của Báo giá.
- Tổng giá trị so với Z6 (không có cột này thì so với I9 của Báo giá).
- Đã thanh toán so với AA6, còn nợ so với AB6.
- Tiền cho lệch tối đa ±1 đ, m² ±0,001.

Kết quả và quy tắc:
- Khớp hết → **Khớp**. Có số lệch → **Lệch – xem lại**: vẫn nhập được sau khi duyệt.
- Gợi ý chốt báo giá v1 khi đủ đơn giá, tổng giá trị không lệch, và file cũ đã có giá trị hoặc bước báo giá đã xong. Người duyệt bỏ tích được.
- Mỗi file ứng với một công trình. File đã chuyển thì **đồng bộ lại** (xem phần Bổ sung 09/12), không tạo công trình thứ hai. Muốn nhập lại từ đầu thì xóa công trình đã chuyển trước.
- Nếu file cũ đổi sau lúc duyệt (dấu FNV-1a của dữ liệu đọc được khác đi) thì báo `DA_DOI`, không ghi gì, phải đọc lại.
- App không ghi gì vào file cũ.

## Bổ sung (09/12/2026): gộp phần của bản GĐ9 làm song song

Có một bản GĐ9 khác được làm cùng lúc trên máy khác. Bản trên (đang chạy @14) giữ làm gốc. Các phần sau của bản kia được đưa vào:

| Phần | File | Nội dung |
|---|---|---|
| Bảng Tổng Hợp làm nguồn | `server/ChuyenDuLieu.gs`, `DomChuyen.docTongHop` | Dán link Bảng Tổng Hợp V2: app đọc sheet "Tổng Hợp Tháng", lấy link file của từng khách kèm Tổng giá trị / đã thanh toán / còn nợ. Chỉ mở file có tên chứa "Tổng Hợp" (mở từng file khách ở bước này thì lệnh quá lâu). Hàng trùng file, hàng thiếu link: báo ở đầu danh sách |
| Đồng bộ lại khách đã chuyển | `v3ChuyenCapNhat_`, `DomChuyen.khacBiet`, `client/ManChuyen.html` | Khách đã chuyển mà còn làm tiếp trên file cũ: bấm **Kiểm tra** → **Duyệt** thấy bảng "Đang có trên V3 / Theo file cũ" → **Cập nhật**. Ghi theo file cũ: thông tin, số đo, tiến độ, nháp báo giá, phiếu thu và chi phí *tạo từ file cũ* (ghi chú kết thúc bằng "(file cũ)"). Phiếu thu, chi phí tự ghi trên V3 giữ nguyên. Mỗi lần sửa đi qua `dbGhiK_`, nên bản trước được lưu ở Hồ sơ & lịch sử. Tích "chốt" thì chốt thêm một bản báo giá khi tổng khác bản chốt mới nhất |
| Báo giá thêm hàng riêng | `DomChuyen.soDo` (`ghepBaoGia`) | Dòng TỔNG của Báo giá khác hàng với Gốc → không đọc cùng hàng nữa: ghép đơn giá và ký hiệu theo rộng × cao, theo thứ tự. Dòng chỉ có trên Báo giá (phí vận chuyển…) có giá hoặc SL → phụ kiện; không có cả hai → dòng ghi chú, bỏ. Nhà máy / Biên bản lệch hàng → bỏ qua sheet đó (kiểu lắp theo tên nhóm), có cảnh báo |
| Thành tiền sửa tay | `DomChuyen.soDo` | Thành tiền (cột I) khác m² × đơn giá quá 1 đ → báo đúng hàng, để người duyệt biết vì sao tổng lệch |

Phần "chỉ nhập file khớp" của bản kia thì bản này đã có (nút "Nhập các file khớp"), nên không đưa thêm.

Giá trị công trình khi đồng bộ: theo Z6 của file cũ. Nếu bản chốt báo giá mới nhất bằng đúng tổng V3 tính từ file cũ thì giữ theo bản chốt, để giá trị không đổi qua đổi lại do làm tròn.

Thử trên máy xem thử: dán `TH999…` (Bảng Tổng Hợp giả, 2 khách). Nhập khách 2, mở `http://localhost:8765/doi-file-cu` (giả làm khách sửa file cũ), rồi bấm Kiểm tra → Duyệt: thấy 9 thay đổi (Lưu ý, bước hiện tại, B4–B6, phiếu thu B6) → Cập nhật → Kiểm tra lại: "giống file cũ", nút cập nhật tự tắt. Không có lỗi console.

Bản GĐ9 làm song song vẫn giữ nguyên ở nhánh git `gd9-may-nay` (chỉ trên máy này) để tra cứu.

## Kết quả kiểm thử

`node kiem-thu/run-chuyen.js`: **115 phép kiểm đạt** (09/12/2026; 85 lúc đầu + 30 cho các phần bổ sung). Các bộ khác vẫn đạt: run 273, caidat 124, hoso 60, thuchi 55, vattu 70, vanhanh 68, telegram 35, phieu 42.

Đồng HP (file xlsx của khách):
- 57 tấm, 108,671188 m², 2 phụ kiện.
- T1–T7 là Lọt khung; Phủ bì 15 tấm (Tr1–Tr7, M + 7 tấm). Câu hỏi 9: các tấm 466×2300 xếp theo vùng hàng → Phủ bì.
- Báo giá **78.046.340 đ**, từng dòng I khớp. Kích thước nhà máy từng dòng C/D khớp. Tổng m² nhà máy 106,778488.
- Vật tư trên số đo đã chuyển: **44 cây, 22 keo, V inox 14**.
- Chốt v1 in lại được 57 dòng + 2 phụ kiện; bằng chữ "Bảy mươi tám triệu không trăm bốn mươi sáu nghìn ba trăm bốn mươi đồng".

E2E-08 với 50 file trong một thư mục:
- Cả 50 file đều đọc Khớp, nhập được, và 45 file chốt báo giá v1. 5 file chưa có số đo nên không chốt.
- Tổng giá trị và còn nợ khớp tổng Z6/AB6 (±1 đ mỗi file); đã thu khớp đúng từng đồng; 10 sự cố khớp.

Thử trên trình duyệt (xem-thu, cổng 8793):
- Danh sách 3 file: một Khớp, một Lệch, một Lỗi.
- Hộp duyệt hiện đủ phần; nhập file lệch; nhập hàng loạt file khớp; "Mở TK-26-0xx" mở đúng công trình.
- Kiểm cả trên điện thoại. Không có lỗi JavaScript.

Máy xem thử có 3 file cũ giả lập: CU111… (Đồng HP), CU222… (lệch, có tiến độ), CU333… (không phải file khách). Dán link thư mục `https://drive.google.com/drive/folders/CU` + 28 ký tự bất kỳ.

## Triển khai

Web App **@14** ngày 08/12/2026 ("V3 GĐ9: chuyển dữ liệu file khách cũ + gia cố sao lưu"). Cùng lần này đưa lên phần gia cố sao lưu của phiên khác, đã được đồng ý:
- onOpen/menu nhận ra bản sao lưu và không chạy lệnh V3 trên đó;
- chép file sao lưu trong khóa.

Không có cột mới, nên không cần chạy lại menu Cài đặt.

## Còn lại / cần làm trên Google thật

0. Phần bổ sung 09/12 đã đưa lên **Web App @21** (09/12/2026, cùng GĐ12; phienBan 'V3 GĐ12 + GĐ9 bổ sung'). Không có cột mới.
1. Thử với file thật: Cài đặt → Dữ liệu cũ, dán link thư mục khách V2 (hoặc thư mục Test Khách). Tài khoản Quản trị phải xem được các file đó.
2. **Câu hỏi 7 (mục 7) vẫn chờ sếp:** chuyển những khách nào, từ ngày nào. Màn này cho chọn từng file, nên không chặn GĐ9.
3. ~~TEST01–08 đã được chép vào V3 bằng tay ngày 08/12 (TK-26-001…008)…~~ **Đã dọn 11/12/2026:** xóa hẳn cả 20 công trình thử TK-26-001…020 khỏi file Dữ liệu V3 (mọi bảng: CongTrinh, SoDo, Buoc, ThanhToan, ChiPhi, ChungTu, VatTu, PhienBan; NhatKy chỉ giữ dòng NguoiDung/DanhMuc/CauHinh), bộ đếm `soThuTu_26` về 0. Giữ nguyên NguoiDung, DanhMuc, CauHinh, các sheet `_THU_*`. Bản trước khi xóa: "Thành Kính V3 – sao lưu 2026-12-11 trước khi xóa dữ liệu thử" (thư mục V3 TEST).
4. Tổng Hợp Tháng của V2 so theo tổng Z6/AA6/AB6 của từng file. Đó chính là số Bảng Tổng Hợp chép về, nên khi chạy thật chỉ cần so tổng ba cột với dòng tổng của Tổng Hợp Tháng.
