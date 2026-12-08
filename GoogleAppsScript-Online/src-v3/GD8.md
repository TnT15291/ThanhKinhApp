# GĐ8 – Lịch, Cài đặt, sao lưu, Hồ sơ & lịch sử, chế độ tối

Mục tiêu (KE-HOACH.md mục 5): Lịch thi công; Cài đặt (danh mục, quy trình bước, đội thợ, người dùng, Telegram, thông tin công ty); trigger sao lưu; khôi phục phiên bản; chế độ tối; vai trò Thợ.
Xong khi: E2E-10 đạt; thêm 1 bước quy trình không làm lệch dữ liệu cũ; thợ chỉ thấy việc của mình.

Các quyết định đã chốt với chủ: KE-HOACH.md mục 7.1.

Hai phiên làm song song, đưa lên cùng một commit:
- Lịch thi công, Cài đặt, sao lưu, vai trò Thợ (phần dưới);
- Hồ sơ & lịch sử, chế độ tối (phần cuối).

## Lịch thi công, Cài đặt, sao lưu (08/12/2026)

| Phần | File | Nội dung |
|---|---|---|
| Lịch | `domain/lich.js` (mới, `DomLich`), `client/ManLich.html` (mới) | Xem theo **Tháng** / **Tuần** (tuần bắt đầu thứ Hai). Mỗi ô ngày có các việc tô màu theo nhóm: Đo · Giao kính · Lắp · Thu tiền · Việc khác. Ô ngày có việc quá hạn hoặc sự cố thì có chấm đỏ.<br>Lọc theo người (Mọi người / Của tôi / từng người) và theo nhóm, tùy chọn hiện cả việc đã xong. Máy nhớ lựa chọn.<br>Bấm một ngày → danh sách việc của ngày đó, có nút Xong / Dời ngày / Báo sự cố như ở Hôm nay. Mục "Chưa hẹn ngày" gom các bước đang làm mà chưa có ngày.<br>Trên điện thoại: tháng chỉ hiện số việc mỗi ngày; tuần hiện thành danh sách 7 ngày |
| Nhóm trên lịch | `DanhMuc.lich` | Mỗi bước chọn nhóm ở Cài đặt → Quy trình, chọn được "Không hiện". Để Tự động thì: B1–B2 Đo, B6 Giao kính, B7 Lắp, B9–B11 Thu tiền, bước có thu tiền là Thu tiền, còn lại là Việc khác |
| Người dùng | `domain/caiDat.js` (mới, `DomCaiDat`), `server/CaiDatApp.gs` (mới), `client/ManCaiDat.html` (mới) | Một danh sách chung cho người dùng app và đội thợ: Tên, Gmail, Vai trò, SĐT. Thợ không dùng app thì để trống Gmail.<br>**Tên** là chữ ghi vào ô Người phụ trách của bước. "Việc của tôi" lọc theo tên của Gmail đang đăng nhập.<br>Lưu xong, app tự chia sẻ file Dữ liệu, Mẫu in và thư mục Hồ sơ theo vai trò. Đổi Gmail thì gỡ quyền của Gmail cũ. **Ngừng dùng** thì gỡ hết quyền; dữ liệu cũ vẫn giữ tên người đó.<br>Lỗi chia sẻ (vd Gmail không phải tài khoản Google) được báo nhưng không chặn việc lưu, và có nút **Chia sẻ lại**.<br>Luôn còn ít nhất 1 Quản trị có Gmail. Quản trị không tự hạ quyền hay tự ngừng dùng được. Tên không trùng giữa những người đang dùng |
| Danh mục | như trên | Loại kính (giá mặc định/m²), Phụ kiện (giá, đơn vị), Loại sập, Màu sơn, Nhà cung cấp, Trạng thái thêm của bước. Có Thêm, Sửa, Ẩn, đổi thứ tự.<br>**Dán nhiều dòng** (tên + giá, cách nhau bằng tab hoặc gạch ngang).<br>**Nhập từ file khách cũ**: dán link các file báo giá cũ hoặc link thư mục (tối đa 40 file). App đọc trang "Bảng Chốt Báo Giá Khách Hàng" và gợi ý loại kính, loại sập, phụ kiện kèm giá hay dùng nhất. Người dùng tích chọn rồi mới thêm |
| Quy trình | như trên, `domain/tienDo.js` | Đổi tên, đổi thứ tự, ẩn/hiện, đánh dấu thu tiền, chọn nhóm trên lịch.<br>**Thêm bước** cuối quy trình với mã mới `b12`, `b13`… Bước mới có `apDungTu` = hôm nay: chỉ áp cho công trình tạo từ hôm nay, trừ công trình đã có dữ liệu ở bước đó. Vì vậy công trình cũ (kể cả đã xong) không bị thêm bước và không lệch tiến độ.<br>Ẩn/hiện hay đổi thứ tự bước thì app tính lại bước hiện tại của mọi công trình |
| Công ty & bản in | như trên, `server/ChungTu.gs`, `client/ChungTu.html` | Tên, địa chỉ, điện thoại, MST, email, website, số tài khoản, ngân hàng, chủ tài khoản, người đại diện, chức vụ, logo (link ảnh), kèm xem trước đầu trang.<br>Bản in: đầu trang có logo, MST, email/website. Báo giá và Bảng kê in thêm số tài khoản. Bên B ở Biên bản và Bảng kê in sẵn tên người đại diện.<br>Mức trừ mặc định (Số đo) chuyển vào đây |
| Telegram | như trên | Giữ cách V2: nhiều nhóm (tên, chat ID, bot token), một nhóm mặc định, nút **Gửi thử**.<br>Token lưu ở Script Properties (`V3_TELEGRAM`), không lưu trong file Dữ liệu, và luôn bị che khi gửi xuống trình duyệt.<br>V3 không đọc được cài đặt của V2 (V2 lưu ở Document Properties của file khác), nên quản trị nhập lại một lần. Chat ID xem ở V2; token lấy lại bằng `/token` với @BotFather |
| Sao lưu | `server/SaoLuu.gs` (mới), `server/CaiDat.gs` | **Sao lưu ngay** và **Bật sao lưu tự động 23:00** (trigger `saoLuuV3`, giờ Việt Nam), có ở Cài đặt → Sao lưu và ở menu THÀNH KÍNH V3 (mục 3, 4).<br>Mỗi lần chép file Dữ liệu vào thư mục "Sao lưu V3". Giữ bản mới nhất mỗi ngày trong 30 ngày và bản cuối mỗi tháng trong 12 tháng; bản cũ hơn vào Thùng rác Drive.<br>Trigger thuộc tài khoản bật nó, nên app ghi `CauHinh.saoLuuTuDong` để quản trị khác biết ai đang bật |
| Vai trò Thợ | `server/CongTrinh.gs`, `SoDo.gs`, `client/App.html`, `ManHomNay.html`, `ManChiTiet.html` | Máy chủ chỉ gửi cho Thợ các công trình có bước giao cho tên của Thợ, bỏ giá trị hợp đồng và phiếu thu. Mở công trình không giao cho mình thì thấy báo "chưa giao việc cho bạn". Số đo của công trình khác bị chặn.<br>Thợ không có Thu chi và Cài đặt. Hôm nay và Lịch luôn là việc của mình |
| Chuyển dữ liệu cũ | `server/CaiDat.gs` | Menu **1. Cài đặt** thêm các cột mới. Các dòng thợ cũ trong `DanhMuc` (loai `tho`) được chuyển sang `NguoiDung` với vai trò Thợ, không Gmail. Chạy lại nhiều lần không tạo trùng |

Ô "Người phụ trách" của bước lấy danh sách từ người dùng đang dùng (trừ vai trò Xem) và thợ cũ chưa chuyển. Danh sách này không gửi Gmail xuống trình duyệt.

Mặc định của phạm vi việc:

| Vai trò | Hôm nay | Lịch |
|---|---|---|
| Quản trị | Cả đội | Mọi người |
| Nhân viên | Việc của tôi | Mọi người |
| Thợ | chỉ việc của mình | chỉ việc của mình |

Nhân viên và Quản trị đổi qua lại được; máy nhớ lựa chọn.

### Tiêu chí "xong khi" – kết quả trên máy

| Tiêu chí | Kết quả |
|---|---|
| E2E-10 (phần sao lưu) | Đạt trên mô phỏng: sao lưu ngay chép đúng file vào thư mục Sao lưu V3. Với 400 ngày bản cũ: giữ 30 bản ngày + bản cuối của 10 tháng trước đó (= 40), còn lại vào thùng rác. Bật/tắt trigger 23:00 đúng; Nhân viên không bấm được. Phần khôi phục phiên bản: xem mục Hồ sơ & lịch sử |
| Thêm 1 bước không làm lệch dữ liệu cũ | Đạt: thêm `b12` → công trình cũ vẫn 11 bước, bước hiện tại và "xong hết" giữ nguyên; công trình tạo sau có 12 bước; công trình cũ đã nhập dữ liệu cho `b12` thì hiện `b12`. Ẩn bước → tính lại bước hiện tại đúng |
| Thợ chỉ thấy việc của mình | Đạt: `khoiDong` của Thợ chỉ có công trình được giao, không có giá trị / phiếu thu. `chiTiet` công trình khác trả "chưa giao". `docSoDo` công trình khác bị chặn. Thu chi, Cài đặt bị chặn ở máy chủ |

Kiểm thử máy: `node kiem-thu/run-caidat.js` đạt **119 phép kiểm**, gồm:
- lịch, nhóm, tuần/tháng;
- kiểm tra người dùng, quyền file, chia sẻ/gỡ quyền;
- danh mục, dán nhiều dòng, đọc file báo giá cũ (Đồng HP);
- quy trình;
- công ty, Telegram (token không lộ);
- sao lưu, chuyển thợ cũ.

`run.js` 270, `run-thuchi.js` 53, `run-vattu.js` 70, `run-hoso.js` 60 vẫn đạt.

Đã thử trên trình duyệt (`kiem-thu/xem-thu.js`), không có lỗi console:
- Lịch tháng / tuần trên máy tính và điện thoại 390px, màu nhóm, chọn ngày, bấm Xong từ lịch.
- Cài đặt, đủ 6 tab: thêm người (thợ không Gmail), thêm bước → 12 bước. Điện thoại: bảng thành thẻ, không tràn ngang.
- Đăng nhập `tho@`:
  - menu chỉ có Hôm nay / Công trình / Lịch, và chỉ 1 công trình được giao;
  - Lịch ghi "Việc của Phú";
  - mở Cài đặt thì bị chặn.
- Nhân viên: Lịch mặc định Mọi người, chọn được Của tôi.
- Chế độ tối: Lịch và Cài đặt đổi màu theo biến chung.

### Lưu ý

- **Thợ chỉ bị giới hạn trong app.** Web App chạy bằng tài khoản người dùng, nên Thợ phải có quyền sửa file Dữ liệu. Ai mở thẳng file Sheets vẫn thấy hết dữ liệu. Chỉ cấp Gmail cho thợ khi chấp nhận điều đó; thợ chỉ cần lịch thì không cần Gmail.
- Gợi ý giá mặc định khi làm Báo giá chưa làm: giá trong Danh mục đã lưu, nhưng tab Báo giá chưa tự điền. Việc nhỏ, làm sau.

### Cần làm trên Google

1. Chạy lại menu **THÀNH KÍNH V3 → 1. Cài đặt**: thêm cột `DanhMuc.lich/apDungTu/donVi` và `NguoiDung.id/sdt/thuTu/chiaSe`, tạo **bảng `PhienBan`** (Hồ sơ & lịch sử) và cột `VatTu.ketQua2` (GĐ7), tạo thư mục Sao lưu V3, chuyển thợ cũ sang Người dùng.
2. Ở Cài đặt → Người dùng:
   - điền **Tên** cho từng Gmail (phải trùng chữ đang ghi ở ô Người phụ trách);
   - bấm **Chia sẻ lại** cho người đã thêm trước GĐ8.
3. Cài đặt → Telegram: nhập lại nhóm và token của V2. Cài đặt → Công ty: điền MST, số tài khoản, logo.
4. Cài đặt → Sao lưu: bấm **Bật sao lưu tự động** bằng tài khoản quản trị chính.
5. ~~`node build.js`, `clasp push`, triển khai~~ **Đã làm 08/12/2026:** kéo bản trên mạng về so trước khi đẩy (khớp từng byte với bản GĐ5+6, không ai sửa tay), `clasp push` (kéo lại: 40 file khớp), triển khai Web App **@13** (cùng link, gồm cả GĐ7). Bước 1–4 phải làm ngay sau đó.
6. Thử trên Google:
   - Gmail thợ chỉ thấy việc được giao;
   - Gửi thử Telegram;
   - Sao lưu ngay ra file trong thư mục.

## Hồ sơ & lịch sử, chế độ tối (08/12/2026)

### Hồ sơ & lịch sử

| Phần | File | Nội dung |
|---|---|---|
| Quy tắc | `domain/hoSo.js` (mới, `DomHoSo`) | **Phiên bản** = bản chụp NỘI DUNG của một phần công trình:<br>- thông tin (tên khách, điện thoại, địa chỉ, loại kính / sập, lưu ý, link Drive…);<br>- số đo;<br>- lựa chọn + đơn vật tư;<br>- điều chỉnh của chứng từ nháp.<br>Chụp trước lần ghi đầu tiên của một **đợt sửa**: bản ghi đứng yên ≥ 30 phút rồi mới có người sửa. Như vậy mỗi bản đã dùng một thời gian đều được giữ, còn gõ liên tục không tạo hàng trăm bản.<br>Không chụp tiền và tiến độ (phiếu thu, chi phí, bước là việc đã xảy ra, có sửa / xóa / khôi phục riêng). Chứng từ đã chốt không bao giờ bị ghi đè.<br>Nhật ký thành câu dễ đọc: "Địa chỉ: A → B", "B6 Nhận giao hàng · Trạng thái: Đang làm → Đã xong", "Số tiền: 2.000.000 đ", "3 thay đổi", "Lần 2 · chính thức", "Về bản lúc 10:30 08/12/2026"; giờ Việt Nam.<br>So khác phiên bản với hiện tại: số tấm, diện tích, từng tầng; từng ô thông tin; lựa chọn vật tư |
| Máy chủ | `server/HoSo.gs` (mới), `Db.gs`, `Api.gs`, `Cfg.gs` | Bảng mới **`PhienBan`** (không có cột meta). Nội dung JSON chia 4 ô `d1…d4` (tối đa 180.000 ký tự), có cột `tomTat` để liệt kê không phải đọc nội dung.<br>`dbGhiK_` gọi `v3PbTuChupK_` trước khi ghi. Lỗi khi chụp, hoặc chưa có bảng, **không chặn** việc ghi.<br>`docHoSo` (Xem; Thợ bị chặn vì có tiền): nhật ký của công trình và mọi bản ghi con (bước, phiếu thu, chi phí, chứng từ), mới nhất trước, tối đa 400 dòng, đã gọn (bỏ JSON lớn). Kèm phiên bản, bản hiện tại từng phần, chứng từ đã chốt.<br>`docPhienBan`: tóm tắt + khác biệt với hiện tại, không gửi cả nội dung.<br>`khoiPhucBan` (Nhân viên): giữ khóa, so version người dùng đang thấy (khác thì báo `DA_DOI`), **chụp bản hiện tại** ("trước khi khôi phục"), ghi đè bằng `dbGhiK_`, nên có version mới và 1 dòng nhật ký "khôi phục …" ghi rõ nguồn. Trả mã bản vừa chụp để **Hoàn tác** |
| Tab Hồ sơ & lịch sử | `client/ManHoSo.html` (mới), `ManChiTiet.html`, `Index.html`, `App.html` | **Nhật ký**: nhóm theo ngày, chấm màu theo phần, lọc Tất cả / Thông tin / Số đo / Tiến độ / Tiền / Chứng từ / Vật tư, nút Hiện thêm.<br>**Phiên bản**: mỗi phần có bản Hiện tại và các bản cũ (lúc, người, tóm tắt, nhãn "trước khi khôi phục"). Xem → hộp so khác → Khôi phục (hỏi xác nhận) → thông báo có Hoàn tác. Sau khi khôi phục, tab Số đo / Vật tư / Chứng từ và phần đầu trang tải lại ngay.<br>**Chứng từ đã chốt**: Xem / In bản chốt, Mở tab. **Ảnh, video, file**: link Drive, thư mục hồ sơ.<br>Xem chỉ đọc (không có nút Khôi phục). Thợ thấy câu giải thích, máy không gọi lên máy chủ.<br>Công trình đã xóa: mở link thì có nút **Khôi phục công trình** ngay tại đó (trước đây chỉ khôi phục được trong 8 giây Hoàn tác) |

Kiểm thử máy: `node kiem-thu/run-hoso.js` đạt **60 phép kiểm**. Có:
- quy tắc đợt sửa 30 phút;
- câu nhật ký;
- so khác;
- chụp tự động;
- khôi phục số đo / thông tin (giữ trạng thái, giá trị, bước) / vật tư / báo giá nháp;
- `DA_DOI`, Hoàn tác, khôi phục về đúng bản đang có thì không ghi gì;
- bản chụp > 45.000 ký tự đọc lại nguyên vẹn;
- thiếu bảng PhienBan vẫn ghi được;
- quyền Xem / Thợ.

Thử trên trình duyệt, không có lỗi console:
- sửa địa chỉ và thêm tấm → mỗi phần có 1 bản cũ;
- Xem bản số đo → "Số tấm: 57 → 58, Tầng T1: 6 → 7 tấm" → Khôi phục → 57 tấm, tab Số đo cũng 57 → Hoàn tác → 58;
- khôi phục thông tin → phần đầu trang đổi địa chỉ ngay;
- Xem không có nút Khôi phục; lọc Tiền;
- Thợ thấy câu giải thích;
- công trình đã xóa → Khôi phục công trình → hiện lại trong danh sách;
- điện thoại 390px không tràn ngang.

`kiem-thu/xem-thu.js`: dữ liệu mẫu được lùi "lúc sửa cuối" về 2 giờ trước, nên lần sửa đầu tiên khi xem thử tạo 1 phiên bản để thử khôi phục.

### Chế độ tối

| Phần | File | Nội dung |
|---|---|---|
| Chọn giao diện | `client/GiaoDien.html` (mới), `Index.html`, `App.html` | Nạp trong `<head>` nên không nháy nền trắng. Ba lựa chọn **Sáng / Tối / Theo máy** (mặc định Theo máy: đổi ngay khi điện thoại chuyển sáng / tối), lưu trên máy (localStorage).<br>Máy tính: nút mặt trời / mặt trăng trên thanh trên. Điện thoại: mục "Giao diện" trong menu Thêm.<br>Đổi cả màu thanh trình duyệt (`theme-color`) |
| Màu | `client/Styles.html` (khối `:root[data-theme="dark"]` ngay sau `:root`) | Cùng tên biến, chỉ đổi giá trị: nền `#0B1220`, bề mặt `#131C2E`, chữ `#E2E8F0` / `#AAB6C8` / `#8A98AD`.<br>Màu nhấn tông sáng hơn để chữ màu trên nền tối đủ tương phản: cam `#FB923C`, xanh lá `#4ADE80`, xanh dương `#60A5FA`, hổ phách `#FCD34D`, đỏ `#F87171`. Ô nền màu (nút chính, chip đang chọn, số đếm, thông báo lỗi, ngày hôm nay ở Lịch) dùng chữ tối; quy tắc mới có chữ trắng trên nền màu thì thêm vào nhóm `color: #0B1220` ở khối này.<br>Màn Lịch / Cài đặt chỉ dùng biến nên tự theo.<br>**Bản in A4 luôn trắng / đen** |

Kiểm tra tương phản tự động (đo từng chữ trên nền thật của nó, chữ thường ≥ 4,5:1, chữ lớn ≥ 3:1) trên 13 màn: Hôm nay, Công trình, Lịch, Thu chi, Cài đặt, Tạo mới và 8 tab của công trình.
- **Tối**: 0 chỗ dưới chuẩn, sau khi sửa 3 chỗ: ngày hôm nay ở Lịch, số trên chip đang chọn, chữ cam trên thanh trái.
- **Sáng**: 0 chỗ (không có gì bị ảnh hưởng).
- Bấm đổi giao diện thì giữ sau khi tải lại; "Theo máy" theo hệ thống.

### Chọn tạm (đổi được không phải viết lại)

| Việc | Đang chọn |
|---|---|
| Khi nào tạo phiên bản | Trước lần sửa đầu tiên sau ≥ 30 phút không ai sửa phần đó (`DomHoSo.PHUT`), và trước mỗi lần khôi phục. Chưa xóa bản cũ (số bản bị giới hạn tự nhiên theo số đợt sửa) |
| Khôi phục những gì | Từng phần một (thông tin / số đo / vật tư / một chứng từ nháp), không quay cả công trình một lúc. Tiền và tiến độ không quay về theo phiên bản |
| Ai khôi phục | Nhân viên trở lên, có hỏi xác nhận (mục 6.1: "chỉ hỏi xác nhận khi … khôi phục phiên bản") |
| Thợ và Hồ sơ | Không xem (nhật ký có tiền), như Thu chi |
| Giao diện mặc định | Theo máy |

### Thử trên Google (thêm vào bước 6 ở trên)

- Sửa số đo, chờ 30 phút, sửa tiếp → Hồ sơ có 1 bản cũ; khôi phục rồi Hoàn tác.
- Đổi giao diện trên điện thoại.
