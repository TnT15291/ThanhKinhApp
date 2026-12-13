# GĐ6 – Thu chi

Mục tiêu (KE-HOACH.md mục 5): ghi phiếu thu gắn với bước, theo dõi công nợ, ghi chi phí (giá vốn) và lợi nhuận gộp của từng công trình. Có thêm màn Thu chi xem theo kỳ cho cả công ty. Làm trước GĐ5 theo yêu cầu (08/12/2026). Hai phần chạy song song và được đưa lên cùng một lần.

## Đã làm (08/12/2026)

| Phần | File | Nội dung |
|---|---|---|
| Tính toán | `domain/congNo.js` | `docTien`: đọc số tiền gõ tắt như "2tr", "2,5tr", "500k", "2.000.000".<br>`sachPhieu` / `sachChi`: kiểm phiếu thu và khoản chi.<br>`bangCongNo`: mỗi công trình có giá trị, đã thu, còn nợ, tình trạng (còn nợ / đã tất toán / thu thừa / **chưa xác định**), bước thu tiền tới hạn, số ngày quá hạn, lần thu gần nhất, tổng chi, lãi gộp.<br>`locCongNo`, `tongDong` (tổng chỉ cộng các dòng đang hiện).<br>`ky`: tháng này, tháng trước, quý này, năm nay, tất cả.<br>`soKy`: thu, chi, chênh lệch, sổ thu chi, theo tháng, chi theo loại.<br>`csv` |
| Máy chủ | `server/ThuChi.gs` (mới), `Api.gs` | `docThuChi` (Xem, Thợ bị chặn), `ghiPhieu` và `xoaPhieu` (Nhân viên).<br>Mã phiếu do trình duyệt tạo (`PT-…`, `CP-…`), nên gửi lại do mất mạng không ghi hai lần.<br>Khi sửa, máy chủ chỉ ghi những ô thật sự đổi. Hai người sửa hai ô khác nhau thì gộp; sửa cùng một ô thì báo xung đột.<br>Xóa mềm, có khôi phục. Dòng chi phí tự động (kính nhập từ Đặt kính) không sửa hay xóa tay được.<br>Mỗi lần ghi có 1 dòng nhật ký |
| Tab Thu chi | `client/ThuChi.html` (mới), `ManChiTiet.html` | Bảng phiếu thu (ngày, số tiền, bước, hình thức, người thu, ghi chú), bảng chi phí (kính nhập, vật tư, nhân công, chi phí khác, nhãn "tự động").<br>Ô Tài chính: giá trị, đã thu, còn nợ / thu thừa, chi theo loại, lãi gộp, ngày hoàn thiện (B8).<br>Ô "Thu theo bước" có nút Thu cho từng bước.<br>Ô Tiền ở Tổng quan có nút "Ghi thu" và "Thu chi →" |
| Hộp ghi phiếu | `client/ThuChi.html` | Gõ "2tr" thì hiện ngay "= 2.000.000 đ".<br>Bước thu tiền xếp lên đầu. Hình thức chọn bằng nút. Người thu có gợi ý.<br>Lỗi báo ngay tại ô. Có Hoàn tác. Xử lý xung đột |
| Màn Thu chi | `client/ThuChi.html`, `App.html` | Chọn kỳ (có Tùy chọn từ ngày – đến ngày).<br>6 ô số: đã thu, đã chi, thu − chi trong kỳ, còn phải thu, nợ quá hạn, chưa xác định.<br>Bảng công nợ: lọc Còn nợ / Quá hạn / Chưa xác định / Đã tất toán, ô tìm, dòng tổng, Tải CSV.<br>Sổ thu chi trong kỳ (Thu / Chi, Tải CSV). Bảng theo tháng, chi theo loại.<br>Mục Thu chi ở thanh trái và trong hộp "Thêm" trên điện thoại |
| Lối tắt | `ManHomNay.html`, `Buoc.html` | "Cần thu tiền" ở màn Hôm nay có nút Ghi thu. Mỗi bước ở trang công trình và hộp Sửa bước có nút Chi; bước thu tiền có thêm nút Thu (`V3.THU.oBuoc`, từ @38) |
| Quyền | | Quản trị, Nhân viên thấy hết; Xem chỉ đọc. **Thợ** (YC-091, đổi 13/12/2026): chỉ thấy khoản mình đã thu / chi, xem mục dưới |

Web App: **@12** (08/12/2026), đưa lên cùng GĐ5, `phienBan` 'V3 GĐ5+6'.

## Thu chi theo tài khoản (13/12/2026)

- Máy chủ lọc (`v3ThuChiCuaTho_`, `DomCongNo.cuaNguoi`): thợ nhận phiếu thu có tên mình ở **Người thu** và khoản chi có tên mình ở **Người chi**, kể cả ở công trình không giao cho mình. So tên không dấu với tên trong Cài đặt → Người dùng; ô ghi nhiều người thì khớp từng người.
- Khoản "Trả cho" thợ (tiền công) không tính là khoản thợ chi.
- Màn và tab Thu chi của thợ chỉ có: bạn đã thu, bạn đã chi, thu − chi, danh sách khoản. Không có giá trị, công nợ, lãi gộp.
- Thợ tự ghi khoản đã thu / đã chi (từ @37): chỉ ở công trình được giao, máy chủ đặt Người thu / Người chi = tên tài khoản (`v3TraPhieu_`, `v3ThoDuocSua_`). Sửa, xóa chỉ khoản tự mình ghi (`taoBoi` là email mình); khoản nhân viên ghi hộ thì chỉ xem. Khoản tính ngay vào đã thu / còn nợ, không qua duyệt.
- Khoản chi có thêm ô **Người chi** (cột `nguoiChi`), mặc định là người đang ghi. Khoản cũ và khoản nhập từ phiếu Sheets để trống ô này nên chưa hiện với thợ nào.
- `run-thuchi.js`: 69 phép kiểm.
- Web App **@32**, cùng phần chặn giá với thợ ở chứng từ: `DomChungTu.thoXem / anhChoTho`, `v3CtGui_`, `DomTaiLieu.coGia`; kiểm thử `run-tho-gia.js`.

## Tiêu chí "xong khi" – kết quả trên máy

| Tiêu chí | Kết quả |
|---|---|
| E2E-07 đủ phần tiền | Đạt: giá trị 10tr, cọc 2tr ở B3, 3tr ở B6 → còn nợ 5tr. Thu theo bước, nhật ký, gửi lại không ghi hai lần |
| Tổng đã thu / còn nợ của 10 công trình thử khớp tính tay | Đạt: đã thu 66.345.678, giá trị 103.345.678, còn nợ 39tr trên 5 công trình, quá hạn 10tr. Tháng 12: thu 48.845.678, chi 34.145.678. Lãi gộp 67,3tr |
| Số 0 khác "chưa xác định" (YC-073) | Đạt: công trình chưa chốt báo giá hiện "Chưa xác định", không cộng vào nợ và lãi gộp, có ô đếm riêng |

Kiểm thử máy: `node kiem-thu/run-thuchi.js` đạt **53 phép kiểm**. `run.js` vẫn đạt 270.

Thử trên trình duyệt 18 bước, không có lỗi console. Đã thử:
- ghi phiếu từ màn Thu chi;
- tab Thu chi: thêm khoản chi, sửa, xóa rồi Hoàn tác;
- gõ sai số tiền;
- điện thoại 390px không tràn ngang;
- Thợ bị chặn, Xem không có nút ghi.

## Chọn tạm (đổi được không phải viết lại)

| Việc | Đang chọn |
|---|---|
| Lãi gộp | = giá trị đã chốt − tổng chi. Không tính theo số đã thu |
| Nợ quá hạn | Bước thu tiền chưa xong đã quá ngày hẹn mà công trình còn nợ; tính theo bước quá lâu nhất |
| Hình thức thu | Tiền mặt / Chuyển khoản (để trống được) |
| Nhà cung cấp, người thu | Gõ tự do có gợi ý. Danh mục làm ở GĐ8 Cài đặt |

## Cần làm trên Google

Thử trên app với tài khoản Nhân viên:
1. Ghi một phiếu thu, sửa, xóa rồi Hoàn tác.
2. Thêm một khoản chi.
3. Xem màn Thu chi và tải CSV.
4. Đăng nhập tài khoản Thợ: chỉ thấy phiếu ghi tên mình, không thấy giá trị và công nợ.

## Để sau

- Chi phí vật tư tự động: làm ở GĐ7.
- Chi phí kính nhập tự động: đã nối ở GĐ5 (chốt Đặt kính).
- Biểu đồ theo tháng: hiện là bảng, chờ sếp xem có cần không.
- Gửi báo cáo công nợ qua Telegram: cùng phần Telegram ở GĐ5.
