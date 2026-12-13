# Thành Kính – App Firebase (V4): Kế hoạch

Ngày lập: 11/12/2026. Kế hoạch này thay cho [PLAN.md](PLAN.md). PLAN.md (giai đoạn 0, ngày 03/12) dựng theo dữ liệu V2, nay không dùng nữa.
Gốc: bộ khung V3 trong `GoogleAppsScript-Online/src-v3/` ([KE-HOACH V3](../GoogleAppsScript-Online/src-v3/KE-HOACH.md), [DU-LIEU V3](../GoogleAppsScript-Online/src-v3/DU-LIEU.md)).

## 0. Đã chốt (11/12/2026)

| Việc | Chốt |
|---|---|
| Gói Firebase | **Blaze**, kèm cảnh báo ngân sách (đề xuất mức 10 USD/tháng, xem câu hỏi F-07) |
| Quan hệ V3 ↔ Firebase | **Firebase thay V3.** Hai bản chạy song song một thời gian. Đến ngày chốt, chuyển dữ liệu V3 sang Firestore một lần (chạy lại được), rồi V3 chỉ còn để đọc. Mỗi đêm xuất một file Google Sheets để sếp xem và lọc |
| Ảnh, video, tệp | **Google Drive** (thư mục "Hồ sơ V3" như hiện nay). Firebase Storage chỉ miễn phí 5 GB và chỉ khi đặt bucket ở Mỹ, còn video công trình sẽ vượt mức này nhanh. Anh/chị dặn "có phí thì lưu Drive" |
| Nhắc việc Telegram | Làm **cả 4 loại**: tóm tắt buổi sáng cho nhóm, nhắc riêng từng người, cảnh báo tức thì, nhắc tự tạo |
| Nhập số đo từ ảnh (thêm 13/12/2026) | Thợ đo và vẽ trên giấy → chụp trong app → AI tạo **bản nháp số đo + vật tư (Excel)** → thợ bấm **Xác nhận** → số liệu mới vào app để tính các bước sau (mục 7.2). Trong lúc chưa có app Firebase, thợ xác nhận qua Telegram |
| Các câu đã chốt ở V3 | Giữ nguyên: bản in giữ bố cục cũ, phiếu thu, mã `TK-26-031`, làm tròn tổng, một đơn giá chung, quy tắc sơn sập, cách nhận biết trán/sườn… (xem [TRA-LOI-CAU-HOI-CHOT.md](../GoogleAppsScript-Online/src-v3/TRA-LOI-CAU-HOI-CHOT.md)) |

## 1. Một câu tóm tắt

**Giữ nguyên toàn bộ giao diện và lõi tính toán của V3. Chỉ thay chỗ chạy máy chủ (Apps Script → Cloud Functions) và chỗ lưu dữ liệu (Google Sheets → Firestore).** Sau đó thêm nhắc việc Telegram và AI.

Làm được như vậy vì V3 đã tách sẵn ba lớp:
- `client/*.html` (giao diện, khoảng 6.000 dòng) chỉ nói chuyện với máy chủ qua **một hàm** `goi(action, payload)`, và hàm này gọi `google.script.run.api(...)`.
- `domain/*.js` (lõi tính toán, khoảng 4.000 dòng) là các hàm thuần, chạy được cả trong trình duyệt lẫn Node, và đã có 938 phép kiểm.
- `server/*.gs` là bảng lệnh `V3_API`, gồm khoảng 60 lệnh, mỗi lệnh có quyền riêng.

Bản xem thử trên máy (`kiem-thu/xem-thu-shim.js`) đã chứng minh cách làm này: thay `google.script.*` bằng một lớp giả, và giao diện chạy y nguyên. App Firebase làm đúng như thế, chỉ khác là lớp thay thế gọi Cloud Functions.

## 2. Nguyên tắc làm (theo Karpathy guidelines)

1. **Nghĩ trước khi viết.** Điều gì chưa rõ thì ghi vào mục 9 và hỏi. Không tự đoán quy tắc nghiệp vụ, nhất là định mức vật tư và cách nhắc việc.
2. **Đơn giản trước.**
   - Không viết lại thứ đang chạy đúng, và không đổi thư viện giao diện.
   - Không thêm tính năng ngoài 5 yêu cầu.
   - Không đọc Firestore thẳng từ trình duyệt hay đồng bộ thời gian thực, trừ khi số đo ở F0/F2 cho thấy chậm.
   - Phần tính toán (tiền, m², vật tư) luôn do **mã có test** làm, **không do AI**.
3. **Sửa đúng chỗ.**
   - Bản chuyển sang Firebase **không sửa** `client/*.html` và `domain/*.js`. Mọi khác biệt nằm ở lớp thay thế (`google-shim.js`) và ở `functions/`.
   - Tính năng mới cần chỗ gắn vào màn cũ (ví dụ nút "Đọc từ ảnh" trong tab Số đo) thì chỉ thêm một móc nhỏ, bật/tắt bằng `BOOT.tinhNang`. Nhờ vậy bản V3 trên Apps Script không bị ảnh hưởng trong lúc chạy song song.
4. **Mỗi giai đoạn có tiêu chí "Xong khi" kiểm chứng được** (test chạy qua, ảnh màn hình khớp, số khớp file cũ). Chưa đạt thì không sang giai đoạn sau. Các bộ kiểm thử V3 phải tiếp tục đạt sau mỗi giai đoạn.

## 3. Kiến trúc

```
Trình duyệt (máy tính + điện thoại, PWA)
  client/*.html của V3 (giữ nguyên) + domain/*.js + google-shim.js (mới)
        │  goi(action, payload)  →  google-shim  →  Firebase callable "api" (kèm ID token)
        ▼
Cloud Functions (Node 22, asia-southeast1)
  api        : bảng lệnh V3_API chuyển sang Node, kiểm quyền theo nguoiDung, ghi nhật ký
  db.js      : đọc/ghi Firestore, version + gộp theo trường + xung đột (chuyển từ Db.gs)
  drive.js   : ảnh/tệp, Lưu Drive, sao lưu, xuất Sheets (tài khoản Gmail chủ, OAuth)
  telegram.js: gửi chứng từ, nhắc việc, webhook bot (liên kết người dùng)
  ai/        : docAnhSoDo (đọc ảnh số đo), troLy (chatbot); gọi Claude API
  hẹn giờ    : nhắc việc 5 phút/lần, tóm tắt sáng, sao lưu đêm, xuất Sheets đêm
        ▼
Firestore (asia-southeast1)        Google Drive (tài khoản chủ)          Telegram
  mỗi bảng V3 = 1 collection        Hồ sơ V3/<mã – tên>, Sao lưu,       nhóm + từng người
                                    "Thành Kính – Bảng xem" (Sheets)
```

### 3.1 Giữ giao diện: lớp `google-shim.js`
- `google.script.run.api(action, json)` → gọi `httpsCallable('api')({action, payload})`, trả về đúng dạng `{ok, data, error, ma}` như Apps Script. Nhờ vậy `goi()`, cách thử lại, hoàn tác và xử lý xung đột trong `App.html` chạy y nguyên.
- `google.script.history.*` / `url.getLocation` → `history.pushState` / `popstate`, giống bản xem thử.
- `window.BOOT` (trước do `doGet` điền) → lấy sau khi đăng nhập: email từ Firebase Auth; vai trò và tên từ lệnh `toi`; đường dẫn từ `?ct=&tab=&man=`.
- Thêm một **màn đăng nhập Google**. Màn này dùng lại `Styles.html` và chỉ có một nút.
- `build.js` (mới, theo kiểu build của V3) ghép `Index.html` + các `include_` thành `public/index.html`, nén bằng esbuild như V3, và thêm `manifest` + `sw.js` (lấy lại từ PLAN.md giai đoạn 0).

### 3.2 Dữ liệu: bảng V3 → collection Firestore

Giữ nguyên tên trường. Mỗi bản ghi vẫn có `id`, `version`, `taoLuc`, `taoBoi`, `capNhatLuc`, `capNhatBoi`. Xóa vẫn là xóa mềm (`trangThai = "da_xoa"`).

| V3 (sheet) | Firestore | Ghi chú |
|---|---|---|
| CongTrinh | `congTrinh/{TK-26-031}` | |
| SoDo | `soDo/{id}` | Bỏ `json2`: một doc chứa được 1 MB, so với 50.000 ký tự một ô Sheets. Lưu dạng object, không còn chuỗi JSON |
| Buoc | `buoc/{ct:b06}` | Thêm trường `gio` (tùy chọn), nếu câu F-04 chốt có |
| ThanhToan, ChiPhi, ChungTu, VatTu, TaiLieu, GopY | cùng tên, chữ đầu viết thường | |
| DanhMuc | `danhMuc/{loai:ma}` | Thêm `loai = dinh_muc` cho vật tư theo kiểu lắp (mục 7.3) |
| NguoiDung | `nguoiDung/{email viết thường}` | Thêm `tgChatId`, `tgNhac` (bật/tắt nhắc riêng). Bỏ `chiaSe`, vì không còn chia sẻ file Sheets |
| NhatKy | `nhatKy/{tự sinh}` | Mỗi lần ghi vẫn tạo đúng 1 dòng |
| CauHinh | `cauHinh/{khoa}` | `soThuTu_26` tăng trong transaction |
| Script Properties `V3_TELEGRAM` | `biMat/telegram` | Trình duyệt không đọc được (Rules chặn); token vẫn bị che khi gửi xuống |
| (mới) | `nhacViec/{id}`, `daGuiNhac/{khoa}`, `aiNhatKy/{id}`, `banNhapSoDo/{id}` (ảnh, vật tư thợ chọn, kết quả AI, trạng thái, người và giờ xác nhận) | Mục 6 và 7 |

**Firestore Rules: chặn mọi truy cập thẳng từ trình duyệt.** Mọi đọc/ghi đi qua function `api`. Đây là cách đơn giản và an toàn nhất, vì toàn bộ phân quyền của V3 (Thợ chỉ thấy công trình được giao, không thấy tiền…) đã nằm sẵn ở máy chủ và không phải viết lại thành Rules.

### 3.3 Ghi an toàn
`Db.gs` (khóa `LockService`, so `version`, gộp theo trường, ghi `NhatKy`) chuyển thành **một Firestore transaction**: đọc doc, so version, gộp hoặc báo xung đột, ghi doc và nhật ký. Quy tắc gộp và xung đột giữ nguyên, nên các phép thử xung đột của V3 dùng lại được.

Việc chuyển tốn công nhất về mặt cơ học: Apps Script chạy đồng bộ, còn Node phải `await`. Vì vậy mọi hàm `server/*.gs` thành `async`, kèm theo đó là sửa máy móc khoảng 3.500 dòng.

### 3.4 Đăng nhập và quyền
- Firebase Auth đăng nhập bằng Google. Function đọc email từ token, rồi tra vai trò trong `nguoiDung`.
- Hết vướng mắc lớn của V3: **nhân viên không còn cần quyền Sửa file dữ liệu** (V3 câu 2).
- Thợ không có Gmail: xem câu F-01.

### 3.5 Bản in, xuất file, Telegram gửi chứng từ
- PDF, Excel và ảnh trang đã được tạo ngay trên trình duyệt (`XuatFile.html`), nên giữ nguyên.
- `guiTG` và `Lưu Drive` chuyển sang function, giữ nguyên tên lệnh.

### 3.6 Google Drive (ảnh, tệp, sao lưu, bản xem Sheets)
- Function dùng **OAuth refresh token của tài khoản Gmail chủ** (tài khoản đang sở hữu thư mục Hồ sơ V3), cất trong Secret Manager. Không dùng tài khoản dịch vụ được, vì với Gmail thường tài khoản dịch vụ không có dung lượng Drive.
- Tải lên: giữ cách của V3 (`taiLenBatDau` / `taiLenPhan`, mỗi phần 4 MB, Drive resumable). Function tạo phiên tải lên; trình duyệt gửi từng phần qua function, hoặc gửi thẳng lên Drive nếu phép thử F0-b cho thấy CORS cho phép.
- Phương án dự phòng, nếu F0-b không đạt: giữ một Web App Apps Script nhỏ chạy dưới quyền chủ, dùng lại `TaiLieu.gs` có sẵn, chỉ để ghi Drive.

### 3.7 Sao lưu và bản xem cho sếp
- **Sao lưu 23:00:** xuất mọi collection ra 1 file JSON vào Drive "Sao lưu Firebase", giữ 30 bản ngày và 12 bản tháng (dùng lại quy tắc của `SaoLuu.gs`). Không dùng sao lưu có phí của Firestore.
- **Khôi phục từng công trình** vẫn lấy từ `nhatKy`, như màn Hồ sơ & lịch sử của V3.
- **Bản xem 23:30:** ghi lại file Sheets "Thành Kính – Bảng xem" (Công trình, Tiến độ, Thu chi, Công nợ). Đây là bản **chỉ xuất ra**, sửa trên đó không quay về app.

### 3.8 Mã nguồn

```
App-Firebase/
  KE-HOACH.md, F0.md, F1.md…  kế hoạch + nhật ký từng giai đoạn
  build.js                    ghép client V3 + domain + google-shim → public/
  web/google-shim.js          lớp thay google.script.* (mục 3.1)
  web/DangNhap.html           màn đăng nhập
  web/*.html                  giao diện tính năng mới (Nhắc việc, Trợ lý AI…), dùng token Styles.html
  public/                     sinh ra từ build, không sửa tay (đưa lên Hosting)
  functions/
    index.js                  khai báo api, các hẹn giờ, webhook, trigger
    api/*.js                  chuyển từ server/*.gs (mỗi file .gs một file .js)
    db.js, drive.js, telegram.js, ai/
  kiem-thu/                   test Node + emulator; chạy lại các luồng trình duyệt của V3
  firestore.rules, firebase.json
```

- **Một nguồn cho `domain/` và `client/`:** trong lúc V3 còn chạy, `build.js` chép từ `../GoogleAppsScript-Online/src-v3/`, không tách bản riêng. Sau ngày chuyển hẳn (F8), hai thư mục này mới chuyển sang `App-Firebase/`.
- Mã giai đoạn 0 cũ (`public/js/*`, `tests/*`, `firestore.rules` theo V2) được thay hết. Bản cũ vẫn còn trong git (commit e7afd25).

## 4. Giữ UI/UX: tiêu chí kiểm chứng

1. Phần chuyển sang Firebase (F1–F7) không làm đổi dòng nào trong `client/*.html` và `domain/*.js` (kiểm bằng `git diff`). Tính năng mới chỉ thêm móc nhỏ có cờ bật/tắt.
2. **So ảnh màn hình:** cùng một bộ dữ liệu thử (TK-26-001…018 + Đồng HP), Playwright chụp 14 màn (máy tính 1366px + điện thoại 390px) trên bản xem thử V3 và trên Firebase emulator. Phần khác nhau phải dưới 1% số điểm ảnh, không tính nhãn phiên bản.
3. **Luồng thao tác:** các kịch bản trình duyệt GĐ2–GĐ12 của V3 chạy trên Firebase emulator mà không phải sửa kịch bản.
4. Tốc độ (đo ở F0 và F2): mở app đã có bản lưu dưới 1 giây; lưu một thay đổi dưới 1 giây (V3 mất khoảng 1,5 giây).

## 5. Lộ trình

Cỡ việc: S ≈ 1–2 buổi, M ≈ 3–5 buổi, L ≈ 6–10 buổi. Làm **lần lượt từng giai đoạn**. Phần nào còn chờ câu trả lời thì gác lại và làm tiếp phần khác.

| GĐ | Việc | Xong khi | Cỡ | Chờ câu |
|---|---|---|---|---|
| **F0. Chuẩn bị & thử nhanh** | Tạo dự án Firebase (`asia-southeast1`), bật Blaze + cảnh báo ngân sách, Auth Google, Secret Manager. Chốt mốc V3 (commit phần đang làm dở). Thử nhanh: **(a)** callable `api` gọi từ Việt Nam: lúc nguội và lúc nóng, có/không `minInstances: 1`; **(b)** Drive bằng refresh token của tài khoản chủ: tạo thư mục, tải video 50 MB theo phần, gửi thẳng từ trình duyệt (CORS); **(c)** webhook bot Telegram; **(d)** Claude đọc 5 ảnh số đo thật | Có số đo thật cho a–d trong `F0.md`; chọn xong cách tải lên (thẳng hay qua function) và có/không `minInstances` | S | F-02, F-12, F-14 |
| **F1. Lõi máy chủ** | `db.js` (transaction: version, gộp, xung đột, nhật ký), bảng lệnh `api` + vai trò, Firestore Rules chặn truy cập thẳng; bộ dữ liệu thử nạp vào emulator | 938 phép kiểm `domain/` đạt **không sửa**; các phép thử Db/xung đột của V3 viết lại trên emulator đều đạt; thử Rules: trình duyệt đọc/ghi thẳng bị chặn | M | |
| **F2. Khung + đăng nhập** | `google-shim.js`, `DangNhap.html`, `build.js`, PWA. Chuyển các lệnh khoiDong, chiTiet, công trình (tạo/sửa/xóa/khôi phục/nhân bản), ghiBuoc | So ảnh 4 màn đầu (Hôm nay, Công trình, Tổng quan, Tạo mới) đạt mục 4; tạo trên điện thoại thì máy tính thấy; người chưa có quyền bị chặn; link `?ct=` mở đúng trang | M | F-01 |
| **F3. Số đo, chứng từ, thu chi, vật tư** | Chuyển `SoDo`, `ChungTu`, `ThuChi`, `VatTu` | Đồng HP: **57 tấm, 108,671188 m², 78.046.340 đ**; nhà máy T1 1284×1823 → 1269×1808; **44 cây, 22 keo, V inox 14**; luồng GĐ4–GĐ7 đạt; so ảnh các tab đạt | M | |
| **F4. Cài đặt, hồ sơ, vận hành** | Chuyển `CaiDatApp` (bỏ chia sẻ file), `HoSo` (lịch sử, khôi phục phiên bản), `VanHanh` (góp ý, thông báo, kiểm tra dữ liệu), phiếu nhập .xlsx | Luồng GĐ8, GĐ10, GĐ11 đạt; thêm người trong Cài đặt thì người đó đăng nhập được ngay, ẩn người thì bị chặn ngay | M | F-13 |
| **F5. Ảnh & tệp trên Drive** | `drive.js`; chuyển `TaiLieu` + Lưu Drive theo cách chọn ở F0-b | Luồng GĐ12 đạt; video 200 MB tải lên được, mất mạng giữa chừng thì tiếp được, gửi lại không trùng; tệp nằm đúng thư mục Hồ sơ V3 | M | F-02 |
| **F6. Telegram: gửi chứng từ + nhắc việc** | Chuyển `guiTG`; làm **4 loại nhắc** (mục 6) | Mục 6.5 đạt | M | F-03, F-04, F-05 |
| **F7. Chuyển dữ liệu, sao lưu, bản xem** | Script chuyển V3 Sheets → Firestore (chạy lại được, ghi đè theo id); sao lưu JSON đêm; khôi phục từ bản sao lưu; bản xem Sheets đêm | Sau khi chuyển, đếm số bản ghi từng bảng và tổng giá trị / đã thu / còn nợ của mọi công trình **khớp V3**; chạy chuyển 2 lần kết quả như nhau; khôi phục từ JSON vào emulator ra đúng dữ liệu | M | F-13 |
| **F8. Chạy song song & chuyển hẳn** | Từ ngày X: chuyển dữ liệu lần cuối, công trình mới chỉ tạo trên Firebase, V3 khóa còn chỉ đọc. Cập nhật màn Hướng dẫn; nghiệm thu theo `Checklist_NghiemThu_V3.xlsx` | Dùng thật 2–3 tuần không mất dữ liệu; sếp ký nghiệm thu; V3 chỉ đọc | M | ngày X |
| **F9. AI: đọc ảnh số liệu gốc, thợ xác nhận** | Mục 7.2: chụp ảnh → bản nháp số đo + vật tư → thợ xác nhận → nhập vào app | Mục 7.2 đạt | M–L | F-01, F-06, F-07, F-08 |
| **F10. AI: vật tư theo từng kiểu lắp** | Mục 7.3 | Mục 7.3 đạt | M–L | **F-09** |
| **F11. AI: trợ lý chat** | Mục 7.4 | Bộ đo mục 7.4 đạt | M | F-06, F-07, F-10, F-11 |

Thứ tự trên cũng là thứ tự giá trị và rủi ro. F1–F5 là chuyển đổi thuần, nên làm xong là dùng được như V3 nhưng nhanh hơn. F6 thêm nhắc việc. F9–F11 bắt đầu được ngay trong 2–3 tuần chạy song song của F8. Làm AI sau khi đã chuyển hẳn thì nếu AI lỗi, app chính vẫn không bị ảnh hưởng.

## 6. Nhắc việc bằng Telegram

### 6.1 Liên kết người dùng với Telegram
- Cài đặt → Người dùng (hoặc mục "Tôi") có nút **Liên kết Telegram**. Bấm vào thì mở `t.me/<bot>?start=<mã một lần>`. Người dùng bấm Start, webhook nhận mã và lưu `tgChatId` vào `nguoiDung`.
- Có nút "Gửi thử" và "Tắt nhắc riêng".

### 6.2 Bốn loại nhắc

| Loại | Khi nào | Gửi tới | Nội dung |
|---|---|---|---|
| Tóm tắt sáng | 07:00 mỗi ngày (giờ: câu F-03) | Nhóm mặc định | Quá hạn · Hôm nay · Ngày mai · Cần thu tiền (số tiền còn nợ) · Sự cố đang mở; mỗi dòng có link `?ct=` |
| Nhắc riêng | 07:00 + trước giờ hẹn (nếu bước có giờ, câu F-04) | Từng người đã liên kết | Như trên nhưng chỉ việc của người đó (`DomTienDo.cuaNguoi`). Thợ không thấy tiền, giống quyền trong app |
| Cảnh báo tức thì | Ngay khi ghi: bước chuyển sang **Sự cố**; 07:00: bước vừa **quá hạn**, khách **đến hạn tất toán** (B10/B11). Danh sách sự kiện: câu F-05 | Nhóm + người phụ trách | Công trình, bước, người, ghi chú, ảnh sự cố (nếu có) |
| Nhắc tự tạo | Đúng giờ đã đặt (máy quét 5 phút/lần) | Người hoặc nhóm được chọn | Nội dung tự gõ, gắn công trình (không bắt buộc), lặp: không / hằng ngày / hằng tuần |

### 6.3 Dữ liệu và cách chạy
- `nhacViec/{id}`: `noiDung`, `congTrinh`, `luc` (ISO), `gui` (danh sách tên người hoặc `nhom:<id>`), `lap`, `trangThai` (`cho` / `da_gui` / `da_huy`), + 6 cột meta.
- Mọi tin nhắc tự động đều ghi khóa vào `daGuiNhac/{khoa}`, ví dụ `sang:2026-12-12:nhom` hay `su_co:TK-26-031:b07:<version>`. Hẹn giờ chạy lại hoặc chạy trùng cũng **không gửi hai lần**.
- Nội dung tin tính bằng `domain/tienDo.js` + `congNo.js` có sẵn, thêm `domain/nhacViec.js` (hàm thuần, có test).

### 6.4 Giao diện (theo token và thành phần sẵn có)
- Trang công trình và màn Hôm nay có nút **Đặt nhắc**, mở hộp thoại kiểu sẵn có (ngày, giờ, người nhận, lặp).
- Hôm nay có mục "Nhắc của tôi", có Hoàn tác khi xóa.
- Cài đặt → Telegram thêm phần **Nhắc việc**: bật/tắt từng loại, giờ gửi, nhóm nhận.

### 6.5 Xong khi
- Test Node với Telegram giả (như `run-telegram.js`): đúng người nhận, đúng nội dung, Thợ không có tiền, chạy hẹn giờ 2 lần không gửi trùng.
- Trên nhóm thử thật: nhận đủ 4 loại; liên kết và hủy liên kết được; token không lộ ra trình duyệt.

## 7. AI trong app

### 7.1 Cách gắn AI
- Dùng **Claude API** (Anthropic), gọi từ Cloud Functions bằng `@anthropic-ai/sdk`. Model mặc định là `claude-opus-5-5`, giá 4 USD / 20 USD cho mỗi triệu token vào/ra. Ghi số token mỗi lần gọi vào `aiNhatKy` để đo chi phí thật. Khóa API nằm trong Secret Manager, không bao giờ xuống trình duyệt.
- Bật `fallbacks` của API: khi model từ chối một yêu cầu, API tự chạy lại bằng model dự phòng. Luôn kiểm `stop_reason` trước khi dùng kết quả.
- Giới hạn số lượt mỗi người mỗi ngày và ngân sách tháng (câu F-07). Hết hạn mức thì báo rõ, app vẫn chạy bình thường.
- **AI chỉ đề xuất, người duyệt rồi mới lưu.** Mọi thứ AI tạo ra đi qua đúng các lệnh `api` hiện có, nên vẫn được kiểm quyền, ghi nhật ký và hoàn tác được.
- Ước tính (đo lại ở F0-d): đọc 1 ảnh số đo khoảng 0,03–0,10 USD; 1 câu hỏi chat khoảng 0,01–0,05 USD.

### 7.2 Đọc ảnh số liệu gốc của thợ (F9)
- **Luồng (chốt 13/12/2026):**
  1. **Thợ đo và vẽ tay trên giấy** như hiện nay.
  2. **Thợ chụp trong app.** Ở tab Số đo, bấm **Đọc từ ảnh**: chụp mới (một hoặc nhiều tờ), hoặc chọn ảnh có sẵn trong Ảnh & tệp, nhóm Khảo sát. Cùng lúc thợ chọn vật tư sẽ dùng: loại kính, loại sập, màu sập, màu keo, kiểu lắp; ô nào bỏ trống thì lấy theo thông tin công trình.
  3. **AI đọc ảnh.** Function `docAnhSoDo` gửi ảnh (đã nén 2048 px như V3) cùng danh sách kiểu lắp và quy ước ký hiệu, rồi nhận về JSON theo khuôn cố định (structured outputs): `tang[{ten, kieuLap?, tam[{kyHieu, rong, cao, sl, ghiChu, theoHinh, chacChan}]}]`, `phuKien[]`, `canXem[]`. Tấm không thể hiện được bằng rộng × cao thì ghi `theoHinh: true` và giữ ảnh gốc, không đoán kích thước.
  4. **App tạo bản nháp.** Số đo lấy từ AI; **số lượng vật tư do `domain/vatTu.js` tính**, không do AI (mục 7.3). Bản nháp lưu ở `banNhapSoDo/{id}`, **chưa ghi vào `soDo`**, và xuất được ra Excel theo mẫu phiếu nhập của V3 (GĐ11) kèm một sheet vật tư.
  5. **Thợ kiểm tra.** Xem bản nháp trong app, ảnh gốc đặt cạnh, ô AI không chắc được tô "Cần xem lại". Sửa ngay trong app, hoặc sửa trên Excel rồi nhập lại bằng phiếu nhập.
  6. **Thợ bấm Xác nhận.** Lúc này bản nháp mới đổi thành các thao tác `themTang`/`themTam` của `domain/soDo.js` và ghi qua `luuSoDo`. Nhật ký ghi nguồn là `anh`, người xác nhận và giờ. Còn ô "Cần xem lại" chưa xử lý thì nút Xác nhận bị khóa. **Không bao giờ tự lưu khi chưa có người xác nhận.**
  7. **Các bước tiếp theo** (báo giá, đặt kính, đơn vật tư) tính từ số đo đã xác nhận. Văn phòng được báo khi có bản vừa xác nhận.
- **Bộ đo (làm trước khi chỉnh câu lệnh):** 20–30 ảnh thật + bản gõ tay đúng (câu F-08). Script tính tỉ lệ ô đúng, tỉ lệ tấm đúng cả dòng, và tỉ lệ ô sai đã được đánh dấu "Cần xem lại".
- **Xong khi:** ≥ 95% ô đúng; **mọi ô sai đều đã nằm trong "Cần xem lại"** (không có ô sai lọt qua im lặng); nhập 1 ảnh khoảng 40 tấm mất dưới 1 phút kể cả khi duyệt; bản nháp chưa xác nhận thì số đo, báo giá, vật tư của công trình không đổi; bấm Xác nhận hai lần không nhập trùng.

### 7.3 Tính vật tư theo từng kiểu lắp đặt (F10)
- **Tính bằng mã, không bằng AI**, vì số lượng phải đúng từng cây, từng chai và có test. AI không tự đưa ra số lượng vật tư.
- **Việc làm:**
  1. Đổi quy tắc cố định trong `domain/vatTu.js` (lọt khung / phủ bì / mặt trước) thành **bảng định mức theo kiểu lắp** trong Danh mục (`loai = dinh_muc`). Mỗi kiểu lắp có danh sách vật tư; mỗi vật tư có cách tính (theo chu vi, cạnh, m², số tấm, số góc), hao hụt %, quy cách (cây 6.000 / cắt 5.950, chai, hộp…) và cách làm tròn. Quản trị sửa được trong Cài đặt.
  2. Nhận biết trán/sườn: làm theo quy tắc sếp đã trả lời ở câu 11 V3 (trán cao 300–1.200 mm, rộng ≈ rộng mặt sau; sườn rộng 250–800 mm, cao > 2.000 mm) bằng **mã có test**. Tấm không khớp quy tắc nào thì vào "Cần xác nhận" để người đánh dấu. Không cần AI cho việc này.
  3. Tab Vật tư giữ nguyên giao diện; thêm cột "Kiểu lắp" ở đơn vật tư.
- **Xong khi:** Đồng HP vẫn ra **44 cây, 22 keo, V inox 14** (không đổi kết quả cũ); mỗi kiểu lắp mới có ít nhất 1 công trình mẫu do sếp tính tay, và app ra **đúng từng dòng**.
- **Bị chặn bởi câu F-09** (danh sách kiểu lắp + định mức). Chưa có số liệu này thì không viết quy tắc.

### 7.4 Trợ lý chat (F11)
- Nút tròn ở góc phải mọi màn mở khung chat, dùng thành phần và màu sẵn có. Trên điện thoại khung trượt từ dưới lên như hộp thoại V3.
- Chỉ trả lời từ dữ liệu app, qua các công cụ **chỉ đọc** chạy với **quyền của người hỏi** (Thợ hỏi tiền thì bị từ chối, giống app):
  - `timCongTrinh`: tìm theo tên, SĐT, địa chỉ, mã.
  - `chiTietCongTrinh`: thông tin, bước hiện tại, tiến độ.
  - `viecTheoNgay`: theo người, theo khoảng ngày.
  - `congNo`: theo công trình hoặc kỳ.
  - `tomTatSoDo`: số tấm, m², theo tầng.
  - `tinhVatTu`: gọi bộ tính ở 7.3 rồi giải thích kết quả.
  - `huongDan`: nội dung màn Hướng dẫn.
- Câu trả lời có link `?ct=&tab=` để bấm mở đúng chỗ.
- Có thao tác ghi hay không: câu F-10. Đề xuất bản đầu chỉ đọc.
- Cách chạy vòng lặp: câu F-11.
- **Bộ đo:** 30 câu hỏi mẫu trên dữ liệu thử (TK-26-001…018), kèm đáp án tính từ `domain/`.
- **Xong khi:** ≥ 90% đúng; 0 lần trả lời vượt quyền (thử bằng vai Thợ và vai Xem); câu nào không có dữ liệu thì trả lời "không có", không bịa.

## 8. Chuyển từng file máy chủ V3

| V3 `server/` | Firebase `functions/` | Ghi chú |
|---|---|---|
| Api.gs, Cfg.gs | index.js, api/index.js | Bảng lệnh giữ nguyên tên lệnh và quyền; bỏ `doGet` (thay bằng Hosting + shim) |
| Db.gs | db.js | Transaction (3.3) |
| CongTrinh, TienDo, SoDo, ChungTu, ThuChi, VatTu, HoSo, VanHanh, PhieuNhap | api/*.js | Chuyển gần như 1-1, thêm `async/await` |
| CaiDatApp.gs | api/caiDat.js | Bỏ chia sẻ file / `chiaSeLai` (không còn file Sheets để chia sẻ) |
| TaiLieu.gs, phần Drive của HoSo | drive.js + api/taiLieu.js | Theo F0-b |
| Telegram.gs | telegram.js | Thêm nhắc việc + webhook |
| SaoLuu.gs | hẹn giờ saoLuu | JSON vào Drive thay cho chép file Sheets |
| ChuyenDuLieu.gs (đọc file khách V2) | **không chuyển** | Khách V2 đang làm dở được chuyển sang V3 trước ngày X (V3 câu 8: chuyển tất cả), rồi theo V3 sang Firebase. Xem câu F-13 |
| CaiDat.gs (menu trong Sheets), ThuNghiem.gs, KiemTra* | **bỏ** | Chỉ dùng cho Apps Script |

## 9. Câu hỏi cần anh/chị chốt

Câu nào chưa trả lời thì làm tạm theo **đề xuất** và ghi lại, sau đổi được. Riêng câu F-09 thì phải có số liệu mới làm được.

| Câu | Nội dung | Đề xuất | Chặn GĐ |
|---|---|---|---|
| F-01 | Thợ không có Gmail đăng nhập thế nào? | Như V3: thợ không có Gmail chỉ có tên để giao việc, không vào app. Phương án khác là đăng nhập bằng số điện thoại (mã SMS), nhưng mỗi tin SMS **có phí**. Lưu ý: quy trình mục 7.2 cần thợ đăng nhập được để chụp ảnh và bấm Xác nhận; thợ không có tài khoản thì văn phòng bấm thay | F2, F9 |
| F-02 | Tài khoản Gmail nào làm chủ Drive (ảnh, tệp, sao lưu)? Dung lượng miễn phí 15 GB dùng chung với Gmail của tài khoản đó; nếu quay nhiều video có thể phải mua thêm Google One | Tài khoản đang sở hữu thư mục Hồ sơ V3 | F0, F5 |
| F-03 | Tóm tắt sáng gửi mấy giờ, vào nhóm nào? Có gửi Chủ nhật / ngày lễ không? | 07:00, nhóm Telegram mặc định, gửi cả 7 ngày | F6 |
| F-04 | Bước hiện chỉ có **ngày**, chưa có **giờ**. Để "nhắc trước giờ hẹn" (đo, giao kính, lắp) cần thêm ô Giờ cho bước. Đồng ý không, và nhắc trước bao lâu? | Thêm ô Giờ (không bắt buộc), nhắc trước 60 phút; bước không có giờ thì chỉ nhắc lúc 07:00 | F6 |
| F-05 | Cảnh báo tức thì gồm: sự cố, quá hạn, đến hạn tất toán. Có thêm sự kiện nào không (ví dụ chốt báo giá, nhận tiền, đặt kính xong)? | Chỉ 3 loại trên, thêm sau khi dùng thử | F6 |
| F-06 | AI gửi ảnh số đo và dữ liệu công trình (tên khách, địa chỉ) sang Anthropic để xử lý. Sếp có đồng ý không? | Đồng ý; trợ lý chat không gửi số điện thoại khách | F9, F11 |
| F-07 | Ngân sách AI tối đa mỗi tháng, và số lượt mỗi người mỗi ngày? | 20 USD/tháng; 30 ảnh + 50 câu hỏi/người/ngày; cảnh báo ngân sách Firebase 10 USD/tháng | F9 |
| F-08 | Gửi 20–30 **ảnh số liệu gốc thật** của thợ + bản gõ tay đúng của các ảnh đó. Thợ ghi theo mẫu chung hay mỗi người một kiểu? Đơn vị mm hay cm? Ký hiệu tầng viết thế nào? | Cần ảnh thật mới làm được bộ đo | F9 |
| **F-09** | **Danh sách đầy đủ các kiểu lắp đặt** và **định mức vật tư từng kiểu** (vật tư gì, tính theo gì, hao hụt bao nhiêu, quy cách mua), kèm 1 công trình mẫu tính tay cho mỗi kiểu | Gửi bảng theo mẫu: *Kiểu lắp · Vật tư · Tính theo (chu vi/cạnh/m²/tấm) · Định mức · Hao hụt % · Quy cách · Ghi chú* | **F10** |
| F-10 | Trợ lý chat chỉ trả lời, hay được làm thao tác (ghi phiếu thu, đánh Xong bước, đặt nhắc), có nút xác nhận trước khi ghi? | Bản đầu chỉ trả lời; thêm thao tác sau khi bộ đo đạt | F11 |
| F-11 | Cách chạy trợ lý: **Managed Agents** của Anthropic (Anthropic chạy vòng lặp hội thoại, công cụ đọc dữ liệu vẫn do function của mình trả lời; bản beta, tính thêm phí theo thời gian phiên, lịch sử hội thoại lưu ở Anthropic tới khi xóa) hay **Messages API** với vòng lặp tự viết trong Cloud Function (mình giữ lịch sử hội thoại trong Firestore) | Managed Agents là mặc định Anthropic khuyên. Tuy vậy, với trợ lý chỉ đọc, ít công cụ, cần giữ dữ liệu trong nhà, thì Messages API đơn giản hơn. Xin anh/chị chọn | F11 |
| F-12 | Địa chỉ app: `<tên-dự-án>.web.app` miễn phí, hay tên miền riêng (ví dụ `app.thanhkinh.vn`, cần có tên miền)? | `.web.app` trước, tên miền riêng sau | F0 |
| F-13 | Sau ngày chuyển hẳn còn cần nhập khách từ file V2 hay từ phiếu Google Sheets (link) không? | Không: chuyển hết khách V2 vào V3 trước ngày X; phiếu nhập chỉ nhận file .xlsx (Google Sheets thì Tải về .xlsx rồi nhập) | F4, F7 |
| F-14 | V3 vẫn đang được sửa (vật tư sơn phôi, chưa commit). Từ khi bắt đầu F1, mọi sửa nghiệp vụ chỉ làm ở `src-v3/domain` và `client/` (một nguồn, cả hai bản cùng nhận), đúng không? | Đúng | F0 |
| F-15 | Ngày X bắt đầu dùng Firebase cho công trình mới? | Chốt sau F7 | F8 |

## 10. Chi phí ước tính (mỗi tháng, khoảng 200 công trình/năm, 10 người dùng)

| Khoản | Ước tính | Ghi chú |
|---|---|---|
| Firestore, Functions, Hosting, Auth | 0–2 USD | Phần lớn nằm trong hạn mức miễn phí của Blaze (Firestore 50.000 lượt đọc/ngày, Functions 2 triệu lượt gọi/tháng) |
| `minInstances: 1` (bỏ thời gian khởi động nguội) | khoảng 0–6 USD | Chỉ bật nếu F0-a cho thấy lần mở đầu tiên chậm khó chịu |
| Cloud Scheduler (hẹn giờ) | 0 USD | Miễn phí 3 lịch; dùng 4 lịch thì khoảng 0,1 USD |
| Google Drive | 0 USD | Trong 15 GB của tài khoản chủ (câu F-02) |
| Telegram | 0 USD | |
| AI (Claude) | theo mức dùng, chặn trần ở câu F-07 | Ví dụ: 300 ảnh + 1.000 câu hỏi/tháng ≈ 10–40 USD |

## 11. Rủi ro và cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Chuyển `.gs` sang Node làm sai logic | Không viết lại logic, chỉ thêm `await`; các bộ kiểm thử V3 + luồng trình duyệt chạy lại trên emulator sau mỗi giai đoạn |
| Giao diện lệch V3 | Không sửa `client/`; so ảnh màn hình (mục 4) |
| Hai nơi cùng sửa `domain/` trong lúc song song | Một nguồn duy nhất (3.8, câu F-14); build Firebase chép từ `src-v3/` |
| Refresh token Drive hết hạn | Đưa ứng dụng OAuth sang chế độ "Production" (ở chế độ Testing token chỉ sống 7 ngày); hẹn giờ kiểm token mỗi ngày, lỗi thì báo Telegram cho quản trị; dự phòng bằng Web App Apps Script ghi Drive (3.6) |
| Khởi động nguội làm lần mở đầu chậm | Đo ở F0-a; giữ bộ nhớ `localStorage` như V3 nên app vẫn hiện ngay; bật `minInstances` nếu cần |
| Gửi Telegram trùng hoặc spam | Khóa `daGuiNhac` (6.3); có nút tắt nhắc từng loại, từng người |
| AI đọc sai số đo | Không tự lưu; ô không chắc → "Cần xem lại"; ngưỡng bộ đo (7.2); ảnh gốc đặt cạnh khi duyệt |
| AI trả lời vượt quyền hoặc bịa | Công cụ chạy với quyền người hỏi; chỉ đọc; bộ đo có câu thử vượt quyền (7.4) |
| Chi phí AI vượt dự tính | `aiNhatKy` + trần tháng + trần lượt/người (câu F-07) |
| Mất dữ liệu khi chuyển | F7 chạy lại được, có đối chiếu số; V3 giữ nguyên ở chế độ chỉ đọc; sao lưu JSON từ đêm đầu tiên |

## 12. Cách làm việc

1. Mỗi giai đoạn: viết mã, chạy test (`node kiem-thu/...` + emulator), chạy luồng trình duyệt, ghi `Fn.md`, rồi cập nhật bảng trạng thái dưới đây.
2. Đưa lên: `firebase deploy` vào dự án **thử** trước; chỉ đưa lên dự án thật từ F8.
3. Commit cuối mỗi giai đoạn khi anh/chị bảo.

## 13. Trạng thái

| GĐ | Trạng thái | Ghi chú |
|---|---|---|
| Kế hoạch | Xong bản nháp 11/12/2026 | Chờ trả lời mục 9 |
| F0–F11 | Chưa bắt đầu | |
