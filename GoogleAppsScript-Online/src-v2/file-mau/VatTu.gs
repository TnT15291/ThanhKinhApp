/**
 * VatTu.gs – VỎ lệnh TÍNH VẬT TƯ của file khách (File Mẫu đặt hàng) | bản 05-12-2026, vỏ TKLoi 07-12-2026
 * Bộ tính (MS-1.1: đọc báo giá → Kiểm Tra Vật Tư / Đơn Đặt Vật Tư / Cắt Sập) nằm ở thư viện TKLoi
 * (src-v2/loi/VatTu.gs), dùng chung với Web App (mục Vật tư → nút Tính vật tư) và tab Thao tác điện thoại.
 * Sửa quy tắc vật tư một lần ở thư viện là mọi file khách dùng bản mới.
 *
 * Cần: Mã.gs bản vỏ TKLoi (khoa_), DieuKhienDienThoai_BoSung.gs (dtCapNhatLenh_), thư viện TKLoi.
 */
/** Menu máy tính: QUẢN LÝ ĐẶT KÍNH → Tính vật tư. */
function vtTinhVatTu() {
  khoa_(() => {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const kq = TKLoi.tinhVatTu(ss);
    // Thêm lệnh "Tính vật tư" vào tab điện thoại của file cũ (nếu tệp DieuKhienDienThoai_BoSung đã có hàm).
    if (typeof dtCapNhatLenh_ === 'function') { try { dtCapNhatLenh_(ss); } catch (e) { console.warn(e); } }
    const sh = ss.getSheetByName(kq.sheet);
    if (sh) ss.setActiveSheet(sh);
    ss.toast(kq.thongBao, 'TÍNH VẬT TƯ', 10);
  });
}
/** Tên cũ (vỏ điện thoại bản 06-12 đưa hàm này cho TKLoi; thư viện 07-12 tự dùng bộ tính của nó). */
function vtChay_(ss) { return TKLoi.tinhVatTu(ss); }
