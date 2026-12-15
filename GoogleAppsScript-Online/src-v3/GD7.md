# GĐ7 – Vật tư & cắt sập

Mục tiêu (KE-HOACH.md mục 5): đưa bộ tính vật tư và cắt sập của V2 (`loi/VatTu.gs`) sang V3. Đọc thẳng số đo V3, xác nhận trên web, có đơn vật tư, sơ đồ cắt cho thợ, chi phí vật tư sang Thu chi. Quy tắc tính giữ nguyên như V2.

## Đã làm (08/12/2026)

| Phần | File | Nội dung |
|---|---|---|
| Tính toán | `domain/vatTu.js` (mới, `DomVatTu`) | Chép nguyên quy tắc V2: `tinh` (vtTinh_), `toiUuCat` (vtToiUuCat_: xếp lần, xếp mẫu có chặn thời gian), `dongDon` (vtDongDon_).<br>`docDuLieu` thay phần đọc sheet và đọc số đo V3:<br>- nhóm = ký hiệu tấm; tấm trống ký hiệu thì lấy theo tấm trên, nếu không có thì lấy tên tầng;<br>- tấm thiếu rộng / cao / SL thì báo chặn riêng;<br>- phụ kiện tự xếp loại: V inox, sơn sập (bỏ qua), dịch vụ, vật tư phát sinh; hộp 40×40 đọc từ Lưu ý;<br>- loại sập lấy từ thông tin công trình.<br>Tầng kiểu lắp "lọt khung" được đề xuất Lọt khung như nhóm T….<br>Lựa chọn và phần sửa đơn lưu bằng thao tác (`apDung`, `nguoc` để Hoàn tác), gộp và xung đột theo từng ô như Số đo.<br>`tomTat` (bản chụp lần chốt), `soSanh` (đổi gì sau chốt) |
| Máy chủ | `server/VatTu.gs` (mới), `Api.gs`, `Cfg.gs` | `docVatTu` (Xem; Thợ nhận dữ liệu đã bỏ giá), `luuVatTu` và `chotVatTu` (Nhân viên).<br>Chốt tính lại từ số đo và lựa chọn mới nhất trong khóa. Ai vừa sửa (version khác) thì báo "vừa được người khác sửa", không chốt.<br>Chốt ghi 1 dòng chi phí `vat_tu` tự động theo tổng tiền đơn (chưa đủ giá thì để trống). Dòng đã sửa tay ở Thu chi không bị ghi đè.<br>Cột mới `VatTu.ketQua2` cho bản tóm tắt dài |
| Tab Vật tư | `client/ManVatTu.html` (mới), `ManChiTiet.html`, `Index.html`, `App.html` | Thanh trạng thái lưu, nút In phiếu cắt / In đơn vật tư / Chốt đơn vật tư lần N.<br>Dải Dự thảo (còn N mục chặn) hoặc Đủ dữ liệu.<br>**Cần xác nhận** theo 4 nhóm như V2 (thông tin chung, loại theo nhóm ký hiệu, vai trò tấm mặt trước, vật tư phát sinh). Mỗi mục là ô chọn hoặc ô số, có đề xuất và nhãn OK / Chờ xác nhận.<br>**Đơn đặt vật tư**: sửa Tồn / SL đặt (ô trống = theo số tự tính, sửa tay thì hiện "tự tính N") / Đơn giá / Nhà cung cấp; Thêm dòng; xóa có Hoàn tác; dòng tổng.<br>**Sơ đồ cắt**: theo nhóm cây, cắt hết từng loại số đo, chi tiết từng cây (đoạn → tấm).<br>Tổng quan, Mục chặn, Thông tin đơn (ngày đặt, người phụ trách, NCC, ghi chú).<br>**Lần chốt**: các thay đổi sau lần chốt, xem lại bản đã chốt |
| In | `client/ChungTu.html` (`V3.IN.them`), `ManVatTu.html` | Đơn đặt vật tư gửi nhà cung cấp (**không có giá**, có chỗ ký) và Phiếu cắt sập giao thợ (in A4 bằng trình duyệt như GĐ5). Sập sơn ngoài in kèm dòng "chỉ để tham khảo" (MS-04) |
| Quyền | | Thợ xem sơ đồ cắt và in phiếu cắt, không thấy giá / thành tiền / tổng tiền (máy chủ bỏ giá trước khi gửi). Xem chỉ đọc. Nhân viên trở lên sửa và chốt |

Đã đưa lên Google cùng GĐ8: Web App **@13** (08/12/2026). Xem GD8.md.

## Tiêu chí "xong khi" – kết quả trên máy

| Tiêu chí | Kết quả |
|---|---|
| Đồng HP ra đúng như bộ test V2: **44 cây, 22 chai keo, V inox 14** | Đạt. Chưa chọn gì: 42 lọt khung / 7 mặt trước / 8 chưa phân loại (nhóm M), 168 đoạn, 253.620 mm, tối thiểu 43 cây → **44 cây, keo 22, V inox 14**.<br>Có chọn như bộ test (M bỏ qua, màu có sẵn, vai trò Tr1–Tr7): keo 21, bát to 20, chính thức |
| So từng con số với V2 thật | Đạt: chạy `VatTu.gs` V2 bằng vm trên cùng dữ liệu. Khớp số đếm, mục xác nhận, số mục chặn, nhóm cắt, từng đoạn trên từng cây, từng dòng đơn, cả khi chưa chọn và khi đã chọn |

Kiểm thử máy: `node kiem-thu/run-vattu.js` đạt **70 phép kiểm**. `run.js` vẫn đạt 270, `run-thuchi.js` đạt 53 (chạy trên bản chỉ có GĐ7).

Đã thử trên trình duyệt (Đồng HP), không có lỗi console:
- chọn các mục xác nhận → hết mục chặn, Tổng quan đổi đúng;
- nhập giá "85.000" và 65000, sửa SL đặt 46 → thành tiền đúng, hiện "tự tính 44";
- Thêm dòng → con trỏ vào ô tên; xóa rồi Hoàn tác giữ đủ dữ liệu;
- Chốt lần 1 → "Khớp lần chốt 1". Sửa bát nhỏ → hiện "Bát to 20 → 16, Bát nhỏ 0 → 4". Hộp chốt ghi số ĐẶT "46 (tự tính 44)";
- tải lại trang vẫn giữ dữ liệu;
- In đơn (không giá) và In phiếu cắt;
- Thợ không thấy chữ / số tiền nào, ô chỉ đọc. Xem không có ô sửa, không có nút Chốt;
- điện thoại 390px không tràn ngang: đơn hiện thành thẻ có nhãn, sơ đồ cắt bỏ cột vết cắt.

## Chọn tạm (đổi được không phải viết lại)

| Việc | Đang chọn |
|---|---|
| Nhóm cắt | Theo ký hiệu tấm như V2. Tấm trống ký hiệu thì theo tấm trên trong cùng tầng |
| Chi phí vật tư | = tổng tiền đơn lần chốt mới nhất (chỉ các dòng có giá). Chốt lại thì cập nhật, trừ khi đã sửa tay ở Thu chi |
| Đơn khi chốt còn mục chặn | Vẫn cho chốt, ghi là **dự thảo** (in có dòng nhắc), chi phí ghi "(dự thảo)" |

## Cần làm trên Google

1. Chạy lại menu **Cài đặt** để bảng `VatTu` có cột `ketQua2`.
2. `node build.js`, clone về thư mục tạm so với bản đang chạy, rồi `clasp push` và triển khai phiên bản mới (đổi `phienBan` trong `Cfg.gs`).
3. Thử trên Google: Đồng HP ra 44 cây / 22 keo / 14 V inox; chốt ra dòng chi phí vật tư ở Thu chi; tài khoản Thợ không thấy giá.

## Gộp vào tab Số đo (15/12/2026)

Theo yêu cầu: tab Vật tư bỏ, phần vật tư nằm ngay dưới lưới số đo; bản số đo gốc in kèm vật tư.

| Phần | File | Nội dung |
|---|---|---|
| Tab | `client/ManChiTiet.html` | Tab "Số đo & vật tư" dựng hai vùng riêng: `V3.TAB['so-do']` (lưới) và `V3.TAB['vat-tu']` (vật tư) dưới tiêu đề `#phan-vat-tu`. Hai vùng tự vẽ lại phần của mình |
| Link cũ | `client/App.html` (`tuThamSo`) | `?tab=vat-tu` → tab `so-do`, chờ số đo tải xong rồi cuộn tới phần vật tư |
| Vẽ lại | `client/ManVatTu.html` | Số đo đổi → chờ 0,8 giây rồi mới tính và vẽ lại vật tư (gõ số không giật). `V3.VATTU.banIn(id)`: đơn vật tư (không giá, thợ không có) + phiếu cắt, tính từ số đo hiện tại |
| Bản in | `client/SoDoGoc.html`, `ChungTu.html` (`inRa(a, meta, kem)`), `Styles.html` | Hộp "Xem bản" của bản số đo gốc hiện thêm các trang vật tư; In / PDF mỗi bản sang trang mới. Bản đã xác nhận (Lịch sử xác nhận) không kèm vật tư vì vật tư không lưu trong bản xác nhận |

Không có cột mới, không đổi máy chủ.

## Xác nhận cả vật tư ở bản số đo gốc (15/12/2026)

Theo yêu cầu: bản nháp số đo gốc khi xác nhận thì xác nhận cả vật tư, không chỉ số đo.

| Phần | File | Nội dung |
|---|---|---|
| Lưu | `server/ChungTu.gs` (`v3ChotChungTu_` loại `so_do`), `domain/vatTu.js` (`banXacNhan`) | Lúc xác nhận, máy chủ tính vật tư từ số đo + lựa chọn mới nhất (như chốt đơn vật tư) và lưu `anhChup.vt`: không giá, chỉ dòng có SL đặt. `vatTuVersion` khác → `DA_DOI`. Ảnh chụp quá 2 ô (hàng trăm kích thước) → rút gọn (`rutGon`: bỏ bảng loại số đo, rồi bớt nhóm cắt) |
| So | `domain/vatTu.js` (`soSanh(cu, r, { khongGia })`) | Bỏ qua đơn giá. Sửa: dòng chính (sập, keo, bát, kẹp, V inox) nay báo cả khi SL đặt đổi mà số tự tính giữ nguyên (sửa tay, đổi tồn); trước đây không báo, kể cả ở phần Lần chốt |
| Thẻ | `client/SoDoGoc.html` | Nút "Xác nhận số đo & vật tư vN"; hộp hỏi ghi số cây sập, keo, bát, V inox và mục chặn. Vật tư đổi sau xác nhận → "Vật tư đã đổi sau lần xác nhận vN (…). Cần xác nhận lại". Bản xác nhận cũ không có vật tư → cũng cần xác nhận lại |
| In | `client/ChungTu.html` (`moBan`), `ManVatTu.html` (`banTuXacNhan`) | Bản đã xác nhận in kèm đơn vật tư (thợ không có) và phiếu cắt đúng như lúc xác nhận; chân trang "theo bản số đo gốc vN (đã xác nhận)" |

Không có cột mới. Xác nhận không bị chặn khi vật tư còn mục chặn (bản lưu ghi dự thảo, hộp hỏi nêu số mục chặn).

## Sắp xếp lại phần vật tư (15/12/2026)

Theo yêu cầu: phần vật tư quá dài và rối (máy tính ~3.650 px, nhiều thẻ lặp nhau). Nay ~1.150–1.350 px.

| Phần | File | Nội dung |
|---|---|---|
| Đầu phần | `client/ManVatTu.html` (`noiDung`, `dongChot`, `tomTat`) | Thanh lưu / in / chốt → một dòng "Đã chốt lần N" (bấm xem bản đã chốt; thay thẻ Lần chốt) → dải Dự thảo chỉ liệt kê mục chặn **không** gắn với mục xác nhận (mục gắn thì gom thành "N mục chờ xác nhận", bấm sang phần đó) → dải số liệu ngang (thay thẻ Tổng quan và thẻ Mục chặn) |
| Phần con | `client/ManVatTu.html`, `Styles.html` (`.vt-phan`) | Nút chọn Cần xác nhận / Đơn đặt vật tư / Sơ đồ cắt sập (hoặc Cắt phôi sơn), mỗi lúc một phần. Mở tab: còn mục chờ → Cần xác nhận; thợ → Sơ đồ cắt; còn lại → Đơn |
| Cần xác nhận | `client/ManVatTu.html` (`phanMuc`) | Còn mục chờ thì chỉ hiện mục chờ, mục vừa chọn giữ lại tới lần mở sau (`daCham`); nút "Hiện cả N mục đã xác nhận". Hết mục chờ thì các nhóm gập lại |
| Đơn | `client/ManVatTu.html` (`bangDon`, `dauDon`) | Thông tin đơn (ngày, phụ trách, NCC, ghi chú) nằm ngay trên bảng; dòng "Không tính vật tư" chuyển xuống cuối đơn. Điện thoại: mỗi dòng vật tư xếp 3 cột |

Không đổi dữ liệu, máy chủ, bản in.
