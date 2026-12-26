/**
 * THÀNH KÍNH V3 — Web App.
 * Chạy dưới quyền NGƯỜI TRUY CẬP (appsscript.json). Phân quyền theo bảng NguoiDung: xem V3_API bên dưới.
 * Đường dẫn: ?ct=TK-26-031&tab=tong-quan mở thẳng một công trình; ?trang=kiem-tra mở trang Kiểm tra nền tảng (GĐ0).
 */
function doGet(e) {
  const q = (e && e.parameter) || {};
  if (q.trang === 'kiem-tra') return v3TrangKiemTra_();
  const t = HtmlService.createTemplateFromFile('Index');
  let nd = null, loi = '';
  try { const x = v3NguoiDung_(v3Ss_()); if (x) x.anTen = v3BiAnTen_(x); nd = x; } catch (x) { loi = v3Loi_(x); }
  let url = '';
  try { url = ScriptApp.getService().getUrl(); } catch (x) { url = ''; }
  const sach = v => String(v || '').replace(/[^\w\-]/g, '').slice(0, 40);
  t.boot = JSON.stringify({
    email: v3Email_(), phienBan: V3.phienBan, url, loi,
    nguoiDung: nd ? { vaiTro: nd.vaiTro, tenVaiTro: V3_TEN_VAI_TRO[nd.vaiTro] || nd.vaiTro, tenTho: nd.tenTho || '', anTen: nd.anTen } : null,
    duongDan: { ct: sach(q.ct), tab: sach(q.tab), man: sach(q.man) }
  }).replace(/</g, '\u003c');
  return t.evaluate()
    .setTitle('Thành Kính V3')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}
function v3TrangKiemTra_() {
  const t = HtmlService.createTemplateFromFile('KiemTra');
  let tenFile = '';
  try { tenFile = SpreadsheetApp.getActiveSpreadsheet().getName(); } catch (e) { tenFile = '(không mở được file Dữ liệu: ' + v3Loi_(e) + ')'; }
  t.boot = JSON.stringify({ email: v3Email_(), phienBan: V3.phienBan, tenFile }).replace(/</g, '\u003c');
  return t.evaluate()
    .setTitle('Thành Kính V3 – Kiểm tra nền tảng')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}
function include_(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

// ---------- Người dùng và vai trò (bảng NguoiDung) ----------
// Bậc quyền: xem = chỉ xem; tho = thợ (từ GĐ8 chỉ thấy việc được giao); nhan_vien = sửa dữ liệu; quan_tri = cả Cài đặt.
// Bậc quyền: Xem chỉ đọc · Thợ cập nhật bước mình phụ trách · Nhân viên làm mọi việc nghiệp vụ · Quản trị thêm Cài đặt.
const V3_VAI_TRO = { xem: 1, tho: 2, nhan_vien: 3, quan_tri: 4 };
const V3_TEN_VAI_TRO = { xem: 'Xem', tho: 'Thợ', nhan_vien: 'Nhân viên', quan_tri: 'Quản trị' };

function v3DsNguoiDung_(ss) {
  let c = null;
  try { c = CacheService.getScriptCache(); const s = c.get('v3:nd'); if (s) return JSON.parse(s); } catch (e) { c = null; }
  const ds = dbDocBang_(ss, 'NguoiDung').filter(r => !r.an && r.email)
    .map(r => ({ email: String(r.email).trim().toLowerCase(), vaiTro: String(r.vaiTro || '').trim(), tenTho: r.tenTho || '' }));
  try { if (c) c.put('v3:nd', JSON.stringify(ds), 300); } catch (e) { /* bộ đệm lỗi thì thôi */ }
  return ds;
}
// Người đang dùng: {email, vaiTro, tenTho} hoặc null nếu chưa có trong NguoiDung (hay bị ẩn).
function v3NguoiDung_(ss) {
  const email = v3Email_();
  if (!email) return null;
  return v3DsNguoiDung_(ss).find(n => n.email === email) || null;
}
// Ẩn tên khách theo vai trò (Cài đặt → Người dùng; domain/anTen.js): { tho, nhan_vien, xem }, giữ 5 phút trong bộ đệm.
function v3AnTenCauHinh_() {
  let c = null;
  try { c = CacheService.getScriptCache(); const s = c.get('v3:anten'); if (s) return DomAnTen.chuan(s); } catch (e) { c = null; }
  const o = DomAnTen.chuan(v3CauHinhDoc_(v3Ss_()).anTenKhach);
  try { if (c) c.put('v3:anten', JSON.stringify(o), 300); } catch (e) { /* bộ đệm lỗi thì thôi */ }
  return o;
}
function v3BiAnTen_(nd) { return !!nd && nd.vaiTro !== 'quan_tri' && DomAnTen.biAn(v3AnTenCauHinh_(), nd.vaiTro); }
function v3CanQuyen_(nd, can) {
  if (!can) return;
  if (!v3Email_()) throw Error('Không đọc được tài khoản Google của bạn. Đăng nhập rồi tải lại trang.');
  if (!nd || !V3_VAI_TRO[nd.vaiTro]) throw Error('Tài khoản ' + v3Email_() + ' chưa được cấp quyền dùng Thành Kính V3. Nhờ quản trị thêm vào Cài đặt → Người dùng.');
  if (V3_VAI_TRO[nd.vaiTro] < V3_VAI_TRO[can]) throw Error('Việc này cần quyền ' + V3_TEN_VAI_TRO[can] + '; tài khoản của bạn có quyền ' + V3_TEN_VAI_TRO[nd.vaiTro] + '.');
}

// quyen: null = ai cũng gọi được (phép thử GĐ0 cần chạy bằng tài khoản chưa được cấp quyền), còn lại là bậc tối thiểu.
const V3_API = {
  khoiDong: { quyen: 'xem', fn: (p, nd) => v3KhoiDong_(p, nd) },
  chiTiet: { quyen: 'xem', fn: (p, nd) => v3ChiTiet_(p, nd) },
  tenKhachIn: { quyen: 'xem', fn: (p, nd) => v3TenKhachIn_(p, nd) },
  taoCongTrinh: { quyen: 'nhan_vien', fn: (p, nd) => v3TaoCongTrinh_(p, nd) },
  suaCongTrinh: { quyen: 'nhan_vien', fn: (p, nd) => v3SuaCongTrinh_(p, nd) },
  suaThongSo: { quyen: 'tho', fn: (p, nd) => v3SuaThongSo_(p, nd) }, // GĐ13b: form đầu Số đo (4 ô), thợ chỉ công trình mình phụ trách
  xoaCongTrinh: { quyen: 'nhan_vien', fn: p => v3XoaCongTrinh_(p) },
  khoiPhucCongTrinh: { quyen: 'nhan_vien', fn: p => v3KhoiPhucCongTrinh_(p) },
  ghiBuoc: { quyen: 'tho', fn: (p, nd) => v3GhiBuoc_(p, nd) },
  docSoDo: { quyen: 'xem', fn: (p, nd) => v3DocSoDo_(p, nd) },
  luuSoDo: { quyen: 'tho', fn: (p, nd) => v3LuuSoDo_(p, nd) },
  docChungTu: { quyen: 'xem', fn: (p, nd) => v3DocChungTu_(p, nd) },
  docBanChot: { quyen: 'xem', fn: (p, nd) => v3DocBanChot_(p, nd) },
  luuChungTu: { quyen: 'nhan_vien', fn: p => v3LuuChungTu_(p) },
  chotChungTu: { quyen: 'nhan_vien', fn: (p, nd) => v3ChotChungTu_(p, nd) },
  // Bản số đo gốc (15/12/2026): thợ được giao cũng xác nhận được
  xacNhanSoDo: { quyen: 'tho', fn: (p, nd) => v3XacNhanSoDo_(p, nd) },
  // Xuất PDF / Excel / gửi Telegram (Telegram.gs; file do trình duyệt tạo)
  dsNhomTG: { quyen: 'nhan_vien', fn: () => v3DsNhomTG_() },
  guiTG: { quyen: 'nhan_vien', fn: p => v3GuiTG_(p) },
  logoCongTy: { quyen: 'xem', fn: () => v3LogoCongTy_() },
  // GĐ10 · vận hành (VanHanh.gs)
  nhanBanCongTrinh: { quyen: 'nhan_vien', fn: (p, nd) => v3NhanBanCongTrinh_(p, nd) },
  guiGopY: { quyen: 'tho', fn: (p, nd) => v3GuiGopY_(p, nd) },
  dsGopY: { quyen: 'tho', fn: (p, nd) => v3DsGopY_(p, nd) },
  suaGopY: { quyen: 'quan_tri', fn: p => v3SuaGopY_(p) },
  luuThongBao: { quyen: 'quan_tri', fn: p => v3LuuThongBao_(p) },
  kiemTraDuLieu: { quyen: 'quan_tri', fn: () => v3KiemTraDuLieu_() },
  docThuChi: { quyen: 'xem', fn: (p, nd) => v3DocThuChi_(p, nd) },
  // Thợ: tự ghi khoản mình thu / chi ở công trình được giao; sửa / xóa khoản tự mình ghi.
  ghiPhieu: { quyen: 'tho', fn: (p, nd) => v3GhiPhieu_(p, nd) },
  xoaPhieu: { quyen: 'tho', fn: (p, nd) => v3XoaPhieu_(p, nd) },
  docVatTu: { quyen: 'xem', fn: (p, nd) => v3DocVatTu_(p, nd) },
  luuVatTu: { quyen: 'nhan_vien', fn: p => v3LuuVatTu_(p) },
  chotVatTu: { quyen: 'nhan_vien', fn: p => v3ChotVatTu_(p) },
  docHoSo: { quyen: 'xem', fn: (p, nd) => v3DocHoSo_(p, nd) },
  docPhienBan: { quyen: 'xem', fn: (p, nd) => v3DocPhienBan_(p, nd) },
  khoiPhucBan: { quyen: 'nhan_vien', fn: p => v3KhoiPhucBan_(p) },
  // GĐ8 · Cài đặt (CaiDatApp.gs) và sao lưu (SaoLuu.gs): chỉ Quản trị
  docCaiDat: { quyen: 'quan_tri', fn: () => v3DocCaiDat_() },
  luuAnTen: { quyen: 'quan_tri', fn: p => v3LuuAnTen_(p) },
  luuNguoi: { quyen: 'quan_tri', fn: p => v3LuuNguoi_(p) },
  chiaSeLai: { quyen: 'quan_tri', fn: p => v3ChiaSeLai_(p) },
  luuThuMucTong: { quyen: 'quan_tri', fn: p => v3LuuThuMucTong_(p) },
  luuKhoAnh: { quyen: 'quan_tri', fn: p => v3LuuKhoAnh_(p) },
  chuyenVeChu: { quyen: 'quan_tri', fn: p => v3ChuyenVeChu_(p) },
  luuDanhMuc: { quyen: 'quan_tri', fn: p => v3LuuDanhMuc_(p) },
  themNhieuDanhMuc: { quyen: 'quan_tri', fn: p => v3ThemNhieuDanhMuc_(p) },
  sapXepDanhMuc: { quyen: 'quan_tri', fn: p => v3SapXepDanhMuc_(p) },
  luuCongTy: { quyen: 'quan_tri', fn: p => v3LuuCongTy_(p) },
  luuTruMacDinh: { quyen: 'quan_tri', fn: p => v3LuuTruMacDinh_(p) },
  luuNhomTG: { quyen: 'quan_tri', fn: p => v3LuuNhomTG_(p) },
  xoaNhomTG: { quyen: 'quan_tri', fn: p => v3XoaNhomTG_(p) },
  macDinhTG: { quyen: 'quan_tri', fn: p => v3MacDinhTG_(p) },
  loaiTG: { quyen: 'quan_tri', fn: p => v3LoaiTG_(p) },
  thuTG: { quyen: 'quan_tri', fn: p => v3ThuTG_(p) },
  nhapFileCu: { quyen: 'quan_tri', fn: p => v3NhapFileCu_(p) },
  // GĐ9 · Chuyển dữ liệu file khách cũ (ChuyenDuLieu.gs): chỉ Quản trị
  chuyenDanhSach: { quyen: 'quan_tri', fn: p => v3ChuyenDanhSach_(p) },
  chuyenDoc: { quyen: 'quan_tri', fn: p => v3ChuyenDoc_(p) },
  chuyenNhap: { quyen: 'quan_tri', fn: p => v3ChuyenNhap_(p) },
  // GĐ11 · Phiếu nhập từ Sheets (PhieuNhap.gs): đọc link Google Sheets; ghi bằng các lệnh ở trên
  phieuDocLink: { quyen: 'tho', fn: p => v3PhieuDocLink_(p) },
  // GĐ12 · Ảnh, video, tệp của công trình (TaiLieu.gs). Thợ: công trình được giao; sửa / xóa tệp mình tải.
  docTaiLieu: { quyen: 'xem', fn: (p, nd) => v3DocTaiLieu_(p, nd) },
  anhNho: { quyen: 'xem', fn: (p, nd) => v3AnhNho_(p, nd) },
  anhTamIn: { quyen: 'xem', fn: (p, nd) => v3AnhTamIn_(p, nd) },
  taiLenBatDau: { quyen: 'tho', fn: (p, nd) => v3TaiLenBatDau_(p, nd) },
  taiLenPhan: { quyen: 'tho', fn: p => v3TaiLenPhan_(p) },
  suaTaiLieu: { quyen: 'tho', fn: (p, nd) => v3SuaTaiLieu_(p, nd) },
  xoaTaiLieu: { quyen: 'tho', fn: (p, nd) => v3XoaTaiLieu_(p, nd) },
  saoLuuNgay: { quyen: 'quan_tri', fn: () => v3SaoLuuNgay_() },
  datSaoLuuTuDong: { quyen: 'quan_tri', fn: p => v3DatSaoLuuTuDong_(p) },
  // Phép thử GĐ0 (trang ?trang=kiem-tra)
  toi: { quyen: null, fn: (p, nd) => ({ email: v3Email_(), vaiTro: nd ? nd.vaiTro : null, tenVaiTro: nd ? V3_TEN_VAI_TRO[nd.vaiTro] || nd.vaiTro : null, tenTho: nd ? nd.tenTho : '' }) },
  danhTinh: { quyen: null, fn: () => thuDanhTinh_() },
  baoVe: { quyen: null, fn: () => thuBaoVe_() },
  docNhanh: { quyen: null, fn: () => thuDocNhanh_() },
  inBuoc1: { quyen: null, fn: p => thuInBuoc1_(p) },
  inBuoc2: { quyen: null, fn: p => thuInBuoc2_(p) },
  inBuoc3: { quyen: null, fn: p => thuInBuoc3_(p) },
  inBuoc4: { quyen: null, fn: p => thuInBuoc4_(p) },
  inGhi: { quyen: null, fn: p => thuInGhi_(p) },
  lichSu: { quyen: null, fn: () => thuLichSu_() }
};

// Trả {ok, data} hoặc {ok:false, error, ma?, chiTiet?}: trình duyệt luôn nhận được câu báo dễ hiểu, kể cả khi lỗi.
// ma = 'XUNG_DOT' khi người khác vừa sửa cùng trường (chiTiet: từng trường, banGhi: bản mới nhất).
// Lỗi thoáng qua của Google khi đọc/ghi bảng tính ("Rất tiếc, máy chủ đã gặp phải lỗi trong quá trình đọc từ bộ nhớ.
// Mã lỗi DEADLINE_EXCEEDED", "Service Spreadsheets timed out"…): không do dữ liệu, gọi lại sau một nhịp thường được.
const V3_LOI_GOOGLE = /DEADLINE_EXCEEDED|\bINTERNAL\b|UNAVAILABLE|reading from storage|đọc từ bộ nhớ|server error occurred|máy chủ đã gặp phải lỗi|Service (Spreadsheets|Drive|DriveApp)\b[^\n]*(timed out|unavailable|error)|Dịch vụ [^\n]*(hết thời gian|không khả dụng)/i;
// Lệnh CHỈ ĐỌC: gặp lỗi thoáng qua thì máy chủ tự đọc lại (tối đa 2 lần). Lệnh ghi không tự gọi lại (tránh ghi hai lần).
const V3_API_CHI_DOC = { khoiDong: 1, chiTiet: 1, docSoDo: 1, docChungTu: 1, docBanChot: 1, docThuChi: 1, docVatTu: 1, docHoSo: 1,
  docPhienBan: 1, docCaiDat: 1, chuyenDoc: 1, phieuDocLink: 1, dsNhomTG: 1, logoCongTy: 1, docTaiLieu: 1, anhNho: 1, anhTamIn: 1, tenKhachIn: 1 };

function api(action, payloadJson) {
  const lenh = V3_API[action];
  if (!lenh) return { ok: false, error: 'Không có lệnh ' + action };
  let p = {};
  try { p = payloadJson ? JSON.parse(String(payloadJson)) : {}; } catch (e) { return { ok: false, error: 'Dữ liệu gửi lên không hợp lệ.' }; }
  let anTen = false; // vai trò này bị ẩn tên khách: bỏ tên khỏi câu trả lời, kể cả câu báo xung đột
  const chay = () => {
    let nd = lenh.quyen || action === 'toi' ? v3NguoiDung_(v3Ss_()) : null;
    v3CanQuyen_(nd, lenh.quyen);
    if (lenh.quyen) { anTen = v3BiAnTen_(nd); nd = Object.assign({}, nd, { anTen }); } // đọc cấu hình TRƯỚC khi chạy lệnh (lỗi ở đây thì chưa ghi gì)
    const data = lenh.fn(p, nd);
    return anTen ? DomAnTen.traLoi(action, data) : data;
  };
  for (let lan = 0; ; lan++) {
    try {
      return { ok: true, data: chay() };
    } catch (e) {
      const tam = !(e && e.ma) && V3_LOI_GOOGLE.test(v3Loi_(e));
      if (tam && V3_API_CHI_DOC[action] && lan < 2) { console.warn(action, 'lỗi Google thoáng qua, đọc lại', lan + 1, v3Loi_(e)); Utilities.sleep(800 * (lan + 1)); continue; }
      console.error(action, e);
      const r = { ok: false, error: v3Loi_(e) };
      if (e && e.ma) { r.ma = e.ma; r.chiTiet = e.chiTiet || null; r.banGhi = (anTen ? DomAnTen.an(e.banGhi) : e.banGhi) || null; }
      else if (tam) {
        r.ma = 'GOOGLE_BAN';
        r.error = 'Máy chủ Google đang chậm, chưa đọc/ghi được bảng dữ liệu (' + v3Loi_(e) + '). Đợi khoảng một phút rồi bấm lại.' +
          (V3_API_CHI_DOC[action] ? '' : ' Nếu là thao tác lưu, mở lại công trình xem đã lưu chưa trước khi làm lại.');
      }
      return r;
    }
  }
}
