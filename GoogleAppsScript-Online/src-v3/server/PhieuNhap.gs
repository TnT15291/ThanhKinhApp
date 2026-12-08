/**
 * THÀNH KÍNH V3 — GĐ11 · Phiếu nhập từ Sheets. Cách đọc ô và so sánh: domain/phieuNhap.js (DomPhieu).
 *
 * Máy chủ chỉ có MỘT lệnh mới: đọc một file Google Sheets (dán link) thành mảng ô. Tệp .xlsx thì trình duyệt tự đọc.
 * Việc ghi dùng đúng các lệnh sẵn có (suaCongTrinh, luuSoDo, luuChungTu, ghiBuoc, ghiPhieu, themNhieuDanhMuc), nên quyền
 * của từng vai trò và chống ghi đè giữ nguyên như khi nhập trên màn hình. App không ghi gì vào file phiếu.
 */
const V3_PHIEU = { hang: 600, cot: 20 };

/** p = { link }. Trả { id, ten, sheets: { tên sheet: mảng ô } } (chỉ các sheet của phiếu: Số đo, Tiến độ, Thu chi, Danh mục). */
function v3PhieuDocLink_(p) {
  const id = DomCaiDat.idFile(String(p.link || ''));
  if (!id || DomCaiDat.laThuMuc(p.link)) throw Error('Dán link của một file Google Sheets (dạng https://docs.google.com/spreadsheets/d/…).');
  if (id === v3Ss_().getId()) throw Error('Đây là file Dữ liệu của app, không phải phiếu nhập.');
  let f;
  try { f = SpreadsheetApp.openById(id); } catch (e) {
    throw Error('Không mở được file. Kiểm tra: link đúng; tài khoản của bạn xem được file; file là Google Trang tính (file .xlsx trên Drive thì mở ra, chọn Tệp → Lưu dưới dạng Google Trang tính, hoặc tải về rồi chọn tệp).');
  }
  const sheets = {};
  f.getSheets().forEach(sh => {
    if (!DomPhieu.laSheet(sh.getName())) return;
    const nr = Math.min(sh.getLastRow(), V3_PHIEU.hang), nc = Math.min(sh.getLastColumn(), V3_PHIEU.cot);
    sheets[sh.getName()] = nr >= 1 && nc >= 1 ? sh.getRange(1, 1, nr, nc).getValues().map(r => r.map(v3ChuyenO_)) : [];
  });
  return { id, ten: f.getName(), sheets };
}
