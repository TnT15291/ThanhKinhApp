# GĐ4 – Số đo

Mục tiêu (KE-HOACH.md mục 5): tab Số đo của trang công trình. Gồm lưới số đo theo tầng trên máy tính và nhập từng tấm trên điện thoại. Dán được nhiều dòng một lần. Có kiểu lắp và mức trừ theo tầng hoặc theo tấm, phụ kiện, "Cần xem lại", dọn tấm trống. Tự lưu, và giữ thay đổi trong hàng đợi khi mất mạng.

## Đã làm (08/12/2026)

| Phần | File | Nội dung |
|---|---|---|
| Tính toán | `domain/soDo.js` | Mỗi thay đổi là một **thao tác** (sửa/thêm/xóa tấm, sửa/thêm/xóa/chuyển tầng, phụ kiện, dọn tấm trống).<br>`apDung` áp thao tác lên bản số đo mới nhất. Người khác đã đổi ô (khác giá trị gốc) thì không ghi đè mà trả về `xungDot`.<br>Thêm trùng hoặc xóa cái đã mất thì bỏ qua, nên gửi lại nhiều lần vẫn an toàn.<br>`nguocNhom` tạo thao tác ngược để Hoàn tác. Hoàn tác xóa tấm hay tầng đưa về đúng chỗ cũ.<br>`tenTangMoi` đặt tên T1, T2… và Phủ bì, Phủ bì 2 |
| Máy chủ | `server/SoDo.gs`, `server/Api.gs`, `server/Db.gs` | `docSoDo` (quyền Xem trở lên) đọc số đo kèm mức trừ mặc định ở CauHinh `truMacDinh`, không có thì dùng 15/15.<br>`luuSoDo` (Thợ trở lên) áp các thao tác lên bản mới nhất **trong khóa**, rồi ghi 1 dòng bảng SoDo (tổng tấm, m², số tầng). Một lần gửi tối đa 800 thao tác.<br>Thợ chỉ lưu được công trình có bước mình phụ trách.<br>Nhật ký ghi gọn: số thao tác, loại, mẫu 20 thao tác đầu |
| Tab Số đo | `client/ManSoDo.html` | Thanh trên có: Dán từ Excel / Zalo, Thêm tầng, Nhóm phủ bì, bật/tắt "Mức trừ từng tấm", trạng thái lưu.<br>Mỗi tầng là một thẻ gồm tên sửa tại chỗ, tổng của tầng, kiểu lắp (Lọt khung −15 / Phủ bì / Tùy chỉnh với ô trừ rộng × cao), chuyển lên/xuống, xóa (hỏi trước nếu tầng đã có số), thu gọn.<br>Lưới có các cột #, Ký hiệu, Rộng, Cao, SL, m², Nhà máy, Ghi chú NM, ×. Có thể thêm cột Trừ R / Trừ C.<br>Ngoài ra có thẻ Phụ kiện. Cột bên có ô tổng (tấm, m², nhà máy m², tầng, phụ kiện) và "Cần xem lại": bấm một mục là đến ô đó; tấm trống thì có nút Dọn n tấm trống.<br>Trên điện thoại mỗi tấm thành thẻ 2 hàng, ô cao 44px, bàn phím số |
| Bàn phím | `client/ManSoDo.html` | Gõ `1284x1823x2` vào ô Rộng là điền đủ rộng, cao, SL.<br>**Enter** xuống hàng; ở hàng cuối thì thêm tấm mới, chép ký hiệu của tấm trên.<br>**Shift+Enter**, **↑ ↓** đổi hàng. **Ctrl+Delete** xóa tấm, có Hoàn tác. **Esc** trả lại số cũ.<br>Dán nhiều dòng vào một ô thì mở hộp Dán, chọn sẵn tầng đó |
| Hộp Dán | `client/ManSoDo.html` | Đọc hàng chép từ Excel (cột tab) và tin Zalo dạng `1284x1823x2`. Xem trước số tấm đọc được, số dòng tiêu đề bỏ qua và các dòng không đọc được.<br>**Dán một lần hết các tầng** (13/12/2026): đọc tầng từ dòng tiêu đề (`Tầng 1`, `Trệt:`, `T2:`, `Phủ bì`, `Ban công:`), đầu dòng (`Tầng 1: 1284x1823, 1290x1823x2`) hoặc cột Tầng / Ký hiệu của bảng (ô gộp cũng được). Xem trước theo từng tầng, tầng có sẵn thì thêm vào, chưa có thì tạo. Mã: `phanTichDan`, `chiaTangDan`, `opsDanTang`.<br>Đưa vào một tầng có sẵn, một tầng mới, hoặc **tự chia theo tầng**; chữ dán không ghi tầng thì chia theo ký hiệu. Theo ký hiệu thì T2 vào tầng T2, chưa có thì tạo; PB… hoặc TR… tạo tầng phủ bì. Khi dán có từ 2 ký hiệu trở lên thì mặc định chọn theo ký hiệu |
| Tự lưu, mất mạng | `client/ManSoDo.html` | Thay đổi hiện ngay trên máy, gom lại gửi sau khoảng 0,7 giây.<br>Trạng thái ghi đúng sự thật (YC-101): "Chưa lưu n thay đổi…", "Đang lưu…", "Đã lưu hh:mm", "Mất mạng · n thay đổi chờ gửi, tự gửi lại".<br>Hàng đợi nằm trong localStorage nên tải lại trang vẫn còn. Tự gửi lại sau 15 giây và khi có mạng. Đóng trang khi còn thay đổi chưa gửi thì trình duyệt hỏi.<br>Người khác sửa trước cùng ô thì báo "Người khác vừa sửa trước bạn…" và giữ số của người đó; sửa khác ô thì gộp |
| Trang công trình | `client/ManChiTiet.html`, `client/App.html` | Tab Số đo đã bật, đầu trang (thanh bước, tab) và phần thân vẽ riêng. Ô Số đo ở Tổng quan hiện số tấm và dẫn sang tab |

Web App **@9** (`phienBan` 'V3 GĐ4').

## Tiêu chí "xong khi" – kết quả

| Tiêu chí | Kết quả trên máy |
|---|---|
| E2E-01 (phần nhập), 02, 03, 04, 05 trên dữ liệu V3 | Đạt (`node kiem-thu/run.js`, nhóm "GĐ4 · Thao tác số đo"):<br>01 – 3 tấm, nhà máy trừ 15, "1.350" đọc là 1350.<br>02 – lọt khung 1185×1485, phủ bì giữ 1000×1200.<br>03 – thêm 5, xóa 2, đúng vị trí.<br>04 – Dọn tấm trống còn đúng 5 tấm; Hoàn tác về như cũ.<br>05 – tạo lại 5 tấm phủ bì không trừ |
| E2E-09: thợ nhập trên điện thoại | Đạt ở máy chủ (quyền, nhật ký) và trình duyệt. Trình duyệt dùng màn 390px, thợ Phú: Thêm tầng T1, gõ 2 tấm bằng Enter, máy chủ lưu đúng. Công trình không được giao thì chỉ đọc, máy chủ cũng chặn |
| Nhập 60 tấm bằng bàn phím không cần chuột | Đạt: gõ `rộngxcaoxSL` rồi Enter 60 lần, mất 1,9 giây, máy chủ có đúng 60 tấm, tổng 120 tấm |

Kiểm thử máy: 218 phép kiểm đạt. Thử trình duyệt 29 bước, không lỗi trang:
- 60 tấm, Esc, ↑↓, Cần xem lại.
- Ctrl+Delete rồi Hoàn tác.
- Dán theo ký hiệu, dán vào ô.
- Phủ bì.
- Mất mạng rồi có mạng lại.
- 2 người sửa cùng ô và khác ô.
- Vai trò Xem chỉ đọc, thợ trên điện thoại.

Kịch bản GĐ3 chạy lại vẫn đạt.

## Để sau

- Trên Google thật: thử 60 tấm và mất mạng (tắt wifi trên điện thoại), xem tốc độ lưu.
- Mức trừ mặc định đang là 15/15 hoặc theo CauHinh `truMacDinh`; màn sửa mức này làm ở GĐ8 Cài đặt.
- Nghiệm thu số thực tế (`nghiemThu`) và các bản in (Gốc, Nhà máy…) làm ở GĐ5.
