# Kiểm thử V2 trên Sheets thật (Bước 1)

Căn cứ: sheet "Kiểm thử đầu cuối" và các YC P0 trong `tai-lieu/1-yeu-cau/Checklist_NghiemThu_App_KeThua_FileMau_V23.xlsx`.

File thử: **TEST08 Nghiệm thu E2E - Kho Thử** (sao từ "File Mẫu TEST – V2", tức đã có vỏ TKLoi + công thức V2.4), trong thư mục "Test Khách":
https://docs.google.com/spreadsheets/d/1L81yVKaJtU9PUsb-ZPVED_8kcZvpZEIH5u3EYkBld2k/edit

Bố cục ban đầu (Bảng Số Liệu Gốc): T1 hàng 13–22, T2 23–32, T3 33–42, T4–T7 43–82, Mặt (Lọt Khung) 1–7 83–110, Phủ Bì (Không trừ) 1–7 111–138, TỔNG 139.

## Phần 1: Công thức (Claude nhập qua kết nối Sheets, 07/12/2026), ĐẠT

Dữ liệu: T1 = 1200×1500, 1300×1400, 1350×1600; T2 = 1000×2000, 1100×2000, 1200×2000, 1350×**0**; T3 = 2 dòng phụ kiện "Phụ kiện tay nắm" (400.000), "Công vận chuyển" (250.000); Mặt 1 = 1200×1500; Phủ Bì 1 = 1000×1200; Phủ Bì 2 = 900×1100. Đơn giá kính 1.200.000 đ/m² ở Báo Giá.

| Mã | Kiểm | Kết quả trên Sheets |
|---|---|---|
| YC thông tin đầu trang | Tên, địa chỉ, loại kính, Loại sập (D8) + Sơn ngoài (G8), ngày, lưu ý sang 4 sheet | Đạt. Bảng Kê, Biên Bản ghép "Sập 25mm: Màu ghi – Sơn ngoài màu: Đen mờ" |
| E2E-01 | 3 tấm T1 | Đạt. Nhà Máy 1185×1485, 1285×1385, 1335×1585; Báo Giá giữ số gốc |
| E2E-02 | Lọt khung 1200×1500, Phủ bì 1000×1200 | Đạt. Nhà Máy 1185×1485 (M1) và 1000×1200 (Tr1) |
| YC-019 | Rộng 1350, Cao 0 | Đạt. Không ra diện tích âm: Gốc/Báo Giá E trống, Nhà Máy chỉ hiện rộng 1335, không có cao, không có m², không cộng SL |
| YC-047 / E2E-06 | 2 dòng phụ kiện 400.000 + 250.000 | Đạt. Thành tiền đúng, Tổng tiền 20.294.000 = 16,37 m² × 1.200.000 + 650.000; Nhà Máy không có dòng phụ kiện |
| YC-048 (phần công thức) | Dòng TỔNG | Đạt. SL = 9 (không đếm phụ kiện, dòng thiếu chiều, hàng trống); m² Gốc/Báo Giá/Bảng Kê/Biên Bản 16,370; Nhà Máy 16,066 (đúng sau trừ 15) |

**Lỗi tìm thấy:** Báo Giá hàng 23–32 (nhóm T2) không có số TT. File Mẫu thật (Bản chuẩn, BOT Bản gốc) cũng bị. Bản TEST – V2 còn mất luôn ký hiệu "T2" ở B23. Đã sửa tay trên File Mẫu TEST – V2 và TEST08. File Mẫu thật: chưa sửa. Số TT tự điền lại sau lần thêm/xóa hàng đầu tiên (`danhSoLai_`), nhưng báo giá in ra trước đó sẽ thiếu TT 11–20.

## Phần 2: Thao tác thêm/xóa hàng (người dùng bấm, Claude kiểm kết quả)

Làm đúng thứ tự, vì mỗi bước làm đổi số hàng của bước sau.

**Chuẩn bị**
- C1. Mở TEST08, chờ menu **QUẢN LÝ ĐẶT KÍNH**. Lần đầu chạy lệnh sẽ hỏi cấp quyền (file sao chép có script riêng): cấp quyền.
- C2. Menu → **Cài điều khiển điện thoại (mỗi file 1 lần)**.
- C3. Mở **Bảng Tổng Hợp V2** → menu → **1. Quét khách hàng mới**. TEST08 phải hiện trên Web App V2.

**Bước 1. Menu: thêm 5 hàng (E2E-03)**
Bảng Số Liệu Gốc → bấm một ô ở **hàng 26** (dòng 1350 × 0 của T2) → menu **Thêm Hàng** → nhập `5`.
Mong đợi: 5 hàng mới 26–30 trong T2, hàng 1350×0 xuống 31, TỔNG xuống 144; cả 5 sheet thêm cùng chỗ.

**Bước 2. Điện thoại: xóa 2 hàng (E2E-03, E2E-09)**
Trên điện thoại (ứng dụng Google Sheets), tab **Thao tác điện thoại**: B2 = `Xóa hàng`, B3 = `27`, B4 = `28` → tích **B6**. Chờ B7 báo xong.
Mong đợi: T2 còn 13 hàng (23–35), TỔNG ở 142.

**Bước 3. Web App V2: Số đo kính**
Web V2 → khách TEST08 → **Số đo kính** → *Mở bảng số đo*:
- Nhóm M1: sửa hàng trống ngay dưới 1200×1500 thành Rộng `1300`, Cao `1500`, SL `2` → lưu.
- Bấm **+** trên hàng đó để thêm 1 hàng, rồi chọn hàng mới thêm → **Xóa hàng đã chọn**.
Mong đợi: M1 có 1200×1500 và 1300×1500 SL 2; số hàng M1 không đổi sau thêm + xóa.

**Bước 4. Menu: Xóa Hàng Thừa (E2E-04, YC-048)**
Menu **Xóa Hàng Thừa** → xác nhận.
Mong đợi: chỉ còn hàng có kích thước, hàng 1350×0 và 2 dòng phụ kiện; nhóm trống bị bỏ; TỔNG vẫn đúng.

**Bước 5. Menu: xóa sạch Phủ Bì rồi tạo lại (E2E-05)**
Chọn tất cả hàng nhóm **Phủ Bì** ở Bảng Số Liệu Gốc (cột B ghi "Phủ Bì ( Không trừ )…") → **Xóa Hàng**. Sau đó chọn **dòng TỔNG** → **Thêm Hàng** → `5` → khi hỏi loại nhóm, nhập `2` (Phủ Bì).
Mong đợi: 5 hàng Phủ Bì mới, công thức Nhà Máy **không trừ**.

Xong thì báo Claude để kiểm cả 5 sheet.

## Chưa kiểm ở đợt này
- E2E-07 (11 bước, thu tiền, sự cố) và E2E-08 (50 file): phần theo dõi tiến độ, đã có từ bản thật. Kiểm sau.
- E2E-10 (sao lưu, khôi phục): chưa có chức năng (YC ENH).
