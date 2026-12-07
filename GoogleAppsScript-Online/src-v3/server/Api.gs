/**
 * THÀNH KÍNH V3 — Web App (GĐ0: chỉ có trang Kiểm tra nền tảng).
 * Chạy dưới quyền NGƯỜI TRUY CẬP (appsscript.json). Từ GĐ1 sẽ có phân quyền theo bảng NguoiDung.
 */
function doGet() {
  const t = HtmlService.createTemplateFromFile('Index');
  let tenFile = '';
  try { tenFile = SpreadsheetApp.getActiveSpreadsheet().getName(); } catch (e) { tenFile = '(không mở được file Dữ liệu: ' + v3Loi_(e) + ')'; }
  t.boot = JSON.stringify({ email: v3Email_(), phienBan: V3.phienBan, tenFile }).replace(/</g, '\\u003c');
  return t.evaluate()
    .setTitle('Thành Kính V3 – Kiểm tra nền tảng')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}
function include_(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

const V3_API = {
  danhTinh: () => thuDanhTinh_(),
  baoVe: () => thuBaoVe_(),
  docNhanh: () => thuDocNhanh_(),
  inChepFile: () => thuInAn_('file'),
  inChepSheet: () => thuInAn_('sheet'),
  lichSu: () => thuLichSu_()
};

// Trả {ok, data} hoặc {ok:false, error}: trình duyệt luôn nhận được câu báo dễ hiểu, kể cả khi lỗi.
function api(action) {
  const fn = V3_API[action];
  if (!fn) return { ok: false, error: 'Không có lệnh ' + action };
  try { return { ok: true, data: fn() }; }
  catch (e) { console.error(action, e); return { ok: false, error: v3Loi_(e) }; }
}
