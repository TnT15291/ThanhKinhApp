/**
 * THÀNH KÍNH | WEB APP V2 | WebVatTu.gs – Vật tư & cắt sập của một khách (07-12-2026).
 * Nút "Tính vật tư" trên trang khách chạy ĐÚNG bộ tính của menu Sheet và tab điện thoại: thư viện TKLoi
 * (src-v2/loi/VatTu.gs). Bộ tính chỉ ĐỌC "Bảng Chốt Báo Giá Khách Hàng" và ghi 3 sheet của file khách:
 * Kiểm Tra Vật Tư, Đơn Đặt Vật Tư, Cắt Sập. Không đụng 5 sheet đồng bộ, không cần đồng bộ lại Bảng Tổng Hợp.
 *
 * - Xem (mọi vai trò): bản tóm tắt lần tính gần nhất, lưu trong file khách (TKLoi.docVatTu) – không tính lại.
 * - Tính / lưu xác nhận (Nhân viên trở lên): chạy trong khóa của file khách (TKLoi.khoaFile), chờ nhau với
 *   menu/điện thoại trên cùng file. Lựa chọn trên web ghi vào cột Xác nhận của sheet Kiểm Tra Vật Tư như khi
 *   điền tay; giá trị lúc mở lệch với sheet → XUNG ĐỘT, không ghi.
 */
// payload: {id} → {id, name, kq (null nếu chưa tính bằng bản thư viện), coBaoGia, coSheetCu, canEdit, url}
function webVatTu_(ss, p) {
  const { id, f } = webSoDoFile_(p.id, false);
  return webVatTuView_(id, f, TKLoi.docVatTu(f));
}
function webVatTuView_(id, f, kq) {
  const bg = f.getSheetByName('Bảng Chốt Báo Giá Khách Hàng');
  let canEdit = false;
  try { canEdit = !!bg && bg.getRange(1, 1).canEdit(); } catch (e) {}
  return {
    id, name: f.getName(), url: webUrl_(id), kq, coBaoGia: !!bg,
    coSheetCu: !!f.getSheetByName('Đơn Đặt Vật Tư'), canEdit, issue: issues_()[id] || '', lib: TKLoi.phienBan()
  };
}
// payload: {id, xacNhan?: {khóa: giá trị}, cu?: {khóa: giá trị lúc mở}} → message + data (giống webVatTu_)
function webVatTuTinhCore_(ss, p, audit) {
  const id = webCheckWritable_(p.id), f = SpreadsheetApp.openById(id);
  const xacNhan = p.xacNhan && typeof p.xacNhan === 'object' && !Array.isArray(p.xacNhan) ? p.xacNhan : null;
  const cu = p.cu && typeof p.cu === 'object' && !Array.isArray(p.cu) ? p.cu : null;
  const kq = TKLoi.khoaFile(f, () => TKLoi.tinhVatTu(f, { xacNhan, cu }), 20000);
  SpreadsheetApp.flush();
  const doi = xacNhan ? Object.keys(xacNhan) : [];
  audit.detail = f.getName() + ' | ' + (doi.length ? 'Xác nhận: ' + doi.map(k => k + ' = "' + String(xacNhan[k]) + '"').join('; ') + ' | ' : '') + kq.thongBao;
  audit.data = webVatTuView_(id, f, kq);
  return kq.thongBao;
}
