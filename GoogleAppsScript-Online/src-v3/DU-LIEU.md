# Thành Kính V3 – Cấu trúc dữ liệu trung tâm

File "Thành Kính – Dữ liệu V3" có 11 sheet, mỗi sheet là một bảng. Xem lý do chọn cách lưu này ở [KE-HOACH.md](KE-HOACH.md) mục 3.

Quy ước:
- Hàng 1 là tên cột, viết không dấu. App tìm cột theo tên, không theo vị trí, nên chèn thêm cột không làm hỏng gì.
- Mọi bảng có `id`, `version` (tăng 1 mỗi lần ghi), `taoLuc`, `taoBoi`, `capNhatLuc`, `capNhatBoi` (email).
- Ngày lưu dạng `yyyy-mm-dd`, giờ dạng ISO. Tiền là số nguyên đồng. Ô trống nghĩa là "chưa xác định", khác với 0 (YC-073).
- Không xóa dòng. Bản ghi bị xóa có `trangThai = "da_xoa"` và khôi phục được.

## CongTrinh – một dòng mỗi công trình

| Cột | Ví dụ | Ghi chú |
|---|---|---|
| `id` | `TK-26-031` | Năm + số thứ tự, cấp dưới khóa. Cùng một khách có thể có nhiều công trình (YC-001) |
| `tenKhach`, `sdt` | Đồng Hải Phát, 09… | `sdt` lưu dạng chữ để giữ số 0 đầu |
| `diaChi` | Số 43, ngõ 548, Nguyễn Văn Cừ | |
| `loaiKinh` | Kính Cường Lực 8.38 mm Hải Long Màu Trà | Từ GĐ13b ghép từ 4 ô chọn (loại, độ dày, hãng, màu; `DomCongTrinh.ghepKinh`), phần trống bỏ qua. Chữ cũ gõ tay ("Kính 8.38 trà Thanh Đồng") giữ nguyên tới khi chọn lại |
| `loaiSap` | Sập 25mm, Màu sập: Màu ghi | Ô chọn sập + màu sập (`ghepSap`). Chỉ có màu: "Màu sập: Màu ghi". Thay cho ô C8/D8 |
| `mauSonNgoai` | "" / Không / CÓ / Đen mờ | Trống = chưa rõ; "Không" = không sơn; "CÓ" = có sơn, chưa ghi màu; chữ khác = có sơn, màu đó (`tachSon`). Thay cho G8 |
| `ngayDat`, `ngayLap` | | YC-003 |
| `luuY` | Bát to = 4, Kẹp định vị = 6, T7 có hộp 40×40 | Nhiều dòng. Mở đầu bằng số Bát to / Bát nhỏ / Kẹp định vị / V inox (như phiếu nhập; form đầu Số đo sửa phần này, `tachLuuY` / `ghepLuuY`), sau là chữ ghi thêm |
| `linkDrive` | | Thư mục ảnh/video (cũ là N11) |
| `thuMucHoSo` | Drive folder id | Do app tạo, chứa file xuất |
| `trangThai` | `dang_lam` / `xong` / `luu_tru` / `da_xoa` | |
| `giaTri` | 78046340 | Lấy từ báo giá **đã chốt** mới nhất; trống nếu chưa chốt |
| `suCo` | TRUE/FALSE | Tính lại mỗi lần ghi Buoc, để lọc nhanh |
| `buocHienTai` | 6 | Tính lại mỗi lần ghi Buoc |
| `nguon`, `fileCuId` | `v2` + id file khách cũ | Chỉ có ở công trình được chuyển sang (GĐ9, Cài đặt → Dữ liệu cũ). Một file cũ chỉ chuyển một lần (trừ khi công trình đã xóa) |
| `mauKeo` | "" / Màu Trắng | Thêm 17/12/2026, cột cuối (tự thêm khi lưu lần đầu). Trống = theo màu sập thật (`DomCongTrinh.mauSapThat`: sơn ngoài có màu thì màu sơn, không thì màu sập). Chỉ ghi khi keo khác màu sập; đổi màu sập ở đâu cũng xóa màu keo riêng (`keoTheoSap`). Sửa ở form thông số đầu Số đo |
|  | `nhan_ban` + mã công trình gốc | GĐ10: tạo bằng "Tạo mới từ đây" (YC-008). Trống = tạo mới bình thường |

## SoDo – một dòng mỗi công trình

| Cột | Ghi chú |
|---|---|
| `id` | = id công trình |
| `json` (+ `json2` nếu dài) | Xem cấu trúc bên dưới |
| `tongTam`, `tongM2`, `soTang` | Tính sẵn để danh sách hiện nhanh |

```json
{
  "tang": [
    { "id": "t1", "ten": "T1", "viTri": "Trệt", "kieuLap": "lot_khung", "truRong": 15, "truCao": 15, "loaiKinh": null,
      "tam": [
        { "id": "a7k2", "kyHieu": "T1", "rong": 1284, "cao": 1823, "sl": 1, "ghiChuNM": "",
          "truRong": null, "truCao": null }
      ] },
    { "id": "pb", "ten": "Phủ bì", "kieuLap": "phu_bi", "truRong": 0, "truCao": 0, "tam": [ … ] }
  ],
  "phuKien": [ { "id": "p1", "ten": "V inox cây 3m", "donVi": "cây", "sl": 14 } ],
  "nghiemThu": { "a7k2": { "rong": 1284, "cao": 1823, "sl": 1 } }
}
```

- Thứ tự in theo thứ tự mảng; `id` của tầng và tấm không đổi khi sắp xếp (YC-026).
- `kieuLap`: `lot_khung` (trừ theo tầng, mặc định 15/15), `phu_bi` và `khung_hem` (không trừ), `tuy_chinh` (mức trừ tự nhập).
- `kieuLap` của tấm (thêm 17/12/2026, GĐ13c): không có = theo kiểu tầng (kiểu tầng là mặc định của mọi tấm). Có thì là kiểu riêng của tấm: mức trừ, mài xiết đặt kính, ô Kiểu lắp bản số đo gốc theo kiểu này. Mức trừ ghi ở tầng chỉ áp cho tấm cùng kiểu tầng (tấm Tùy chỉnh trong tầng Lọt khung cũng lấy được); tấm Tùy chỉnh ghi mức trừ ở `truRong`/`truCao` của tấm.
- `truRong`/`truCao` của tấm để `null` thì lấy theo tầng; tầng để `null` thì lấy mặc định trong Cài đặt (15/15).
- `hinhVe` của tấm (thêm 15/12/2026): `'1'` = tấm cần hình vẽ riêng để đặt kính. Số đo vẫn dùng cho báo giá; đơn đặt kính bỏ số đo, ghi "Theo hình vẽ", in hình của tầng (TaiLieu.`tangId`).
- Kích thước nhà máy = `rong − trừ`, `cao − trừ`, chỉ tính khi đủ hai chiều > 0 (YC-019). Đơn giá **không** nằm ở đây mà ở chứng từ báo giá, để sửa báo giá không đụng số đo (YC-017, 045).

## Buoc – một dòng mỗi (công trình, bước)

| Cột | Ghi chú |
|---|---|
| `id` | `TK-26-031:b06` |
| `congTrinh`, `buoc` | `buoc` là id trong DanhMuc (`b01`…). Thêm bước mới không phải dời cột như Sheets |
| `ngay`, `nguoi`, `trangThai`, `ghiChu` | 4 trong 5 trường cũ. Trường thứ năm, "Tiền liên quan", chuyển sang ThanhToan |

## ThanhToan – phiếu thu

`id`, `congTrinh`, `ngay`, `soTien`, `buoc` (không bắt buộc), `hinhThuc` (tiền mặt/chuyển khoản), `nguoiThu`, `ghiChu`.

Đã thu = tổng `soTien`. Còn nợ = `giaTri − đã thu`. Chưa có `giaTri` thì còn nợ là "Chưa xác định".

## ChiPhi – giá vốn

`id`, `congTrinh`, `loai` (`kinh_nhap` / `vat_tu` / `nhan_cong` / `khac`), `ngay`, `soTien`, `nhaCungCap` (trả cho ai), `ghiChu`, `tuDong`, `nguoiChi` (ai đứng ra chi; thêm 13/12/2026, cột tự thêm khi lưu khoản chi đầu tiên), `buoc` (bước phát sinh khoản chi, trống = không gắn bước; thêm 13/12/2026, cột tự thêm như trên). `ghiChu` trên màn hình là "Chi cho việc gì".

Thợ chỉ xem được phiếu thu có tên mình ở `nguoiThu` và khoản chi có tên mình ở `nguoiChi`.

Khi `tuDong = TRUE`, dòng này do đơn Đặt kính hoặc Vật tư sinh ra và tự cập nhật theo đơn.

## ChungTu – báo giá, đặt kính, bảng kê, biên bản đã chốt

| Cột | Ghi chú |
|---|---|
| `id` | `TK-26-031:bao_gia:v2` |
| `congTrinh`, `loai`, `phienBan` | `loai`: `bao_gia`, `dat_kinh`, `bang_ke`, `bien_ban`, `so_do`, `nt_khoi_luong` (nghiệm thu khối lượng), `quyet_toan` (giá trị quyết toán) – hai loại cuối từ 16/12/2026, xem `domain/quyetToan.js` |
| `dieuChinh` (JSON) | Đơn giá, ghi đè theo tầng/tấm, giá phụ kiện, chiết khấu, VAT, chữ thêm trên bản in (YC-050). Bản nháp cũng lưu ở đây với `phienBan = 0` |
| `anhChup` (JSON) | Toàn bộ số liệu lúc chốt, để in lại y nguyên (YC-056) và so khác biệt |
| `tong`, `pdfId`, `chotLuc`, `chotBoi`, `daGui` | |

Loại `so_do` (thêm 15/12/2026) = **bản số đo gốc**. Nháp không lưu dòng (dựng từ SoDo). "Xác nhận" = chốt `TK-…:so_do:vN`: `anhChup.sd` (các dòng tấm, phụ kiện, tổng), `anhChup.thoDo` (tên thợ phụ trách bước đi đo), `anhChup.xacNhan` = `{ten, email, vaiTro}` người bấm xác nhận, `anhChup.vt` (thêm 15/12/2026, xác nhận cả vật tư) = vật tư lúc xác nhận theo `DomVatTu.banXacNhan`: như `VatTu.ketQua` nhưng **không có giá** (thợ đọc được), chỉ dòng đơn có SL đặt; công trình rất lớn thì `rutGon` (bỏ bảng loại số đo). Bản xác nhận trước 15/12/2026 không có `vt`. `tong` để trống. GĐ13e (17/12/2026): `anhChup.hinh` = `{ tangId: mã TaiLieu }` hình vẽ từng tầng lúc xác nhận (bản cũ không có).

## VatTu – kết quả bộ tính vật tư

`id` (= công trình), `ketQua` (JSON tóm tắt như `TKVT_KET_QUA` hiện tại), `xacNhan` (JSON), `donVatTu` (JSON: các dòng đã sửa tay, giữ lại khi tính lại), `tinhLuc`. Từ GĐ13d (17/12/2026) `xacNhan` chỉ còn dùng `PS:…` (vật tư phát sinh), `DONG:…`; khóa cũ `KIEU_SAP`, `MAU_SAP`, `MAU_KEO` (màu keo chuyển sang cột `mauKeo` của CongTrinh, 17/12/2026), `LOAI:…`, `VAI:…`, `V_OPT`, `KEP`, `BAT_NHO` còn đọc được nhưng không ảnh hưởng: sơn ngoài, màu sập, bát, kẹp định vị, V inox lấy từ `mauSonNgoai`, `loaiSap`, `luuY` của CongTrinh; loại kính theo `kieuLap` từng tấm.

## DanhMuc

`loai` (`buoc` / `loai_kinh` / `loai_sap` / `mau_son` / `phu_kien` / `nha_cung_cap` / `vi_tri_tang` / `trang_thai` / `tho`), `ma`, `ten`, `thuTu`, `giaMacDinh`, `thuTien` (bước thu tiền), `an`.

Thêm ở GĐ8 (sửa ở Cài đặt):
- `lich`: nhóm của bước trên Lịch thi công (`do` / `giao` / `lap` / `thu` / `khac` / `khong` = không hiện). Trống thì tự đoán: b01–b02 Đo, b06 Giao kính, b07 Lắp, b09–b11 Thu tiền, bước có `thuTien` là Thu tiền, còn lại là Việc khác.
- `apDungTu`: ngày bước được thêm. Bước chỉ áp cho công trình có `taoLuc` từ ngày đó, trừ khi công trình đã có dữ liệu ở bước. Nhờ vậy thêm bước không làm lệch tiến độ công trình cũ.
- `donVi`: đơn vị của phụ kiện (cái, bộ, m…).
- Mã bước mới là `b12`, `b13`…; mã không đổi khi đổi tên hay thứ tự.
- `loai = tho` là cách cũ, chỉ còn để đọc: menu Cài đặt chuyển các dòng này sang `NguoiDung` (vai trò Thợ) rồi ẩn đi.

Ví dụ bước: `b01` … `b11`, đúng 11 bước của file mẫu: Nhận đơn từ KH, hẹn ngày đi đo · Đi đo và lấy số liệu · Làm báo giá và nhận cọc · Đặt kính nhà máy, hẹn ngày giao, báo thợ TC · Đặt vật tư, báo thợ xuống hàng · Nhận giao hàng, thanh toán/ứng lần 2 · Thi công và báo sự cố · Hoàn thiện và làm biên bản bàn giao · Nhận thanh toán (hẹn ngày tất toán) · Nhắc khách ngày tất toán · Nhận tiền tất toán.

Trạng thái bước giữ nguyên danh sách: Chưa làm, Đang làm, Đang chờ, Đã xong, Sự cố, Đã hủy.

## NguoiDung

`id`, `email` (viết thường; trống được với thợ không dùng app), `vaiTro` (`xem` / `nhan_vien` / `quan_tri` / `tho`), `tenTho`, `an`, `sdt`, `thuTu`, `chiaSe`.

- `tenTho` là **tên** của mọi người, không riêng thợ (giữ tên cột cũ). Đây là chữ ghi vào ô "Người phụ trách" của bước, nên "Việc của tôi" và quyền của Thợ đều lọc theo tên này. Tên không trùng giữa những người đang dùng.
- `id` = Gmail, hoặc `ND-…` với thợ không có Gmail.
- `an` = Ngừng dùng: app gỡ quyền file, dữ liệu cũ vẫn giữ tên người đó.
- `chiaSe`: kết quả lần chia sẻ file gần nhất (`OK yyyy-mm-dd: …` / `LỖI …`). Cột này được ghi riêng, không tính là sửa người dùng.
- Quyền file theo vai trò: Xem → xem Dữ liệu / Mẫu in / Hồ sơ; Thợ → sửa Dữ liệu; Nhân viên → sửa Dữ liệu + Hồ sơ; Quản trị → sửa cả Mẫu in và thư mục Sao lưu.

## NhatKy

`luc`, `boi`, `bang`, `banGhi`, `hanhDong`, `truoc` (JSON), `sau` (JSON), `ghiChu`. Mỗi lần ghi tạo đúng 1 dòng.

Dùng cho Hồ sơ & lịch sử, khôi phục phiên bản, và mục "Vừa thay đổi" trên Hôm nay. Mỗi năm chuyển nhật ký cũ sang file lưu trữ.

## CauHinh

Khóa–giá trị:
- `soThuTu_26`: bộ đếm mã công trình.
- `congTy`: tên, địa chỉ, điện thoại, MST, email, website, số tài khoản, ngân hàng, chủ tài khoản, người đại diện, chức vụ, logo (link ảnh).
- Telegram **không** nằm ở đây: lưu trong Script Properties, khóa `V3_TELEGRAM` = `{nhom:[{id,ten,chatId,token}], macDinh, theoLoai:{bao_gia: id nhóm, …}}` (`theoLoai` = nhóm chọn sẵn theo loại giấy; loại không ghi thì dùng `macDinh`), để người có quyền sửa file Dữ liệu không đọc được token. Token luôn bị che khi gửi xuống trình duyệt.
- `saoLuuCuoi` (lần sao lưu gần nhất), `saoLuuTuDong` (đang bật / ai bật).
- `mauInId`, `thuMucHoSoId`, `thuMucSaoLuuId`.
- `thuMucTongId` (GĐ13f, 17/12/2026): thư mục tổng trên Drive do quản trị dán link ở Cài đặt; thư mục công trình mới ("tên khách – mã") tạo trong đó. Trống = dùng `thuMucHoSoId` như cũ.
- `truMacDinh`: `{rong:15, cao:15}`.
- `thongBao`: `{noiDung, den, boi, luc}`: thông báo chung ở đầu màn Hôm nay (GĐ10). Trống = tắt.

## GopY (GĐ10)

`id`, `loai` (`loi` / `gop_y` / `hoi`), `noiDung`, `man` (màn đang mở khi gửi), `nguoi` (tên người gửi), `trangThai` (`moi` / `dang_xem` / `da_xong` / `bo_qua`), `traLoi`, + 6 cột meta (`taoBoi` = Gmail người gửi). Góp ý / báo lỗi trong thời gian chạy song song. Tự tạo khi có góp ý đầu tiên. Người gửi chỉ đọc được dòng của mình; quản trị đọc và sửa tất cả.

## TaiLieu (GĐ12)

`id` (`AN-…`, trình duyệt tạo để gửi lại không trùng), `congTrinh`, `fileId` (tệp trong Drive), `ten` (tên trong Drive: "TK-26-031 · Sự cố · 2026-12-09 0930 · IMG_1234.jpg"), `mime`, `kichThuoc` (byte, số), `nhom` (`so_do` (ảnh số đo viết tay, phiếu số đo trống, video lúc đo; từ 19/12/2026) / `khao_sat` / `thi_cong` / `su_co` / `nghiem_thu` / `giay_to` / `khac`), `buoc` (mã bước, có thể trống), `ghiChu`, `trangThai` (`da_xoa` = xóa mềm, tệp vào thùng rác Drive), + 6 cột meta (`taoBoi` = người tải). Ảnh, video, tệp của công trình. Tệp nằm trong thư mục Drive **Hồ sơ V3 / "<mã> – <tên khách>"**; mã thư mục ghi ở `CongTrinh.thuMucHoSo` (ghi thẳng, không tăng version). Tự tạo bảng khi tải tệp đầu tiên (hoặc khi chạy menu Cài đặt).

Cột thêm 13/12/2026: `tamId` (cuối bảng) = `id` của tấm trong `SoDo.json` khi ảnh là hình của một tấm đặc biệt (in kèm đơn đặt kính). Trống = ảnh chung của công trình. Cột tự thêm khi gắn ảnh đầu tiên.

Cột thêm 15/12/2026: `tangId` (cuối bảng) = `id` của tầng trong `SoDo.json` khi ảnh là **hình vẽ của tầng** (in kèm đơn đặt kính). Mỗi tầng chỉ một dòng có `tangId`; tải hình mới thì dòng cũ được xóa `tangId`. Từ @46 `tamId` không còn dùng (giữ cột, không xóa).

## Ước lượng dung lượng

200 công trình/năm:
- CongTrinh 200 dòng.
- Buoc 2.200 dòng.
- ThanhToan khoảng 600 dòng.
- NhatKy khoảng 20.000 dòng.
- SoDo 200 ô JSON, mỗi ô khoảng 5–10 KB.

Tổng còn rất xa giới hạn 10 triệu ô của Google Sheets. Màn danh sách chỉ đọc khoảng 3.000 dòng.
