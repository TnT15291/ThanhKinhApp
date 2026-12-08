/**
 * THÀNH KÍNH V3 — menu và lệnh cài đặt (GĐ0).
 * Lệnh cài đặt chạy lại bao nhiêu lần cũng được: chỉ tạo phần còn thiếu, không xóa dữ liệu.
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  if (v3LaBanSaoLuu_(SpreadsheetApp.getActiveSpreadsheet().getName())) {
    ui.createMenu('BẢN SAO LƯU V3').addItem('Đây là bản sao lưu – chỉ xem', 'lenhBanSaoLuuChiXem').addToUi();
    return;
  }
  ui.createMenu('THÀNH KÍNH V3')
    .addItem('1. Cài đặt / kiểm tra cấu trúc', 'lenhCaiDatV3')
    .addItem('2. Tạo dữ liệu thử 2.000 dòng (cho phép thử đọc nhanh)', 'lenhTaoDuLieuThu')
    .addItem('3. Sao lưu ngay', 'lenhSaoLuuNgay')
    .addItem('4. Bật sao lưu tự động 23:00 (bằng tài khoản này)', 'lenhBatSaoLuu')
    .addSeparator()
    .addItem('Mở app V3', 'lenhMoApp')
    .addItem('Mở trang Kiểm tra nền tảng', 'lenhMoTrangKiemTra')
    .addToUi();
}

function lenhCaiDatV3() { v3Menu_('Cài đặt V3', () => caiDatV3Core_(v3Ss_()).join('\n')); }
function lenhTaoDuLieuThu() { v3Menu_('Tạo dữ liệu thử', () => taoDuLieuThuCore_(v3Ss_())); }
function lenhSaoLuuNgay() { v3Menu_('Sao lưu ngay', () => { const r = v3SaoLuuCore_(v3Ss_(), 'bấm tay'); return 'Đã sao lưu: "' + r.ten + '". Đang giữ ' + r.giu + ' bản, vừa bỏ ' + r.daXoa + ' bản cũ.'; }); }
function lenhBatSaoLuu() { v3Menu_('Sao lưu tự động', () => { v3DatSaoLuuTuDong_({ bat: true }); return 'Đã bật: mỗi ngày khoảng 23:00 chép file Dữ liệu vào thư mục "' + V3.tenThuMucSaoLuu + '" (giữ 30 bản ngày + 12 bản tháng). Tắt ở Cài đặt → Sao lưu.'; }); }
function lenhMoApp() { v3MoLink_('', 'Thành Kính V3'); }
function lenhMoTrangKiemTra() { v3MoLink_('?trang=kiem-tra', 'Trang Kiểm tra nền tảng V3'); }
function v3MoLink_(duoi, tieuDe) {
  const goc = ScriptApp.getService().getUrl(), ui = SpreadsheetApp.getUi();
  if (!goc) { ui.alert('Chưa triển khai Web App. Vào Triển khai → Quản lý bản triển khai.'); return; }
  const url = goc + duoi;
  const html = HtmlService.createHtmlOutput('<p style="font:14px sans-serif">Mở trang: <a target="_blank" href="' + url + '">' + url + '</a></p>').setWidth(560).setHeight(90);
  ui.showModalDialog(html, tieuDe);
}
function v3Menu_(title, fn) {
  const ui = SpreadsheetApp.getUi();
  // Bản sao lưu mang theo script này (SaoLuu.gs). Chỉ kiểm tra ở menu, không kiểm tra trong v3Ss_: mỗi lần gọi từ web sẽ tốn thêm một lần đọc tên file.
  const ten = SpreadsheetApp.getActiveSpreadsheet().getName();
  if (v3LaBanSaoLuu_(ten)) { ui.alert(title, 'Đây là bản sao lưu "' + ten + '". Lệnh V3 chỉ chạy trên file Dữ liệu chính.', ui.ButtonSet.OK); return; }
  try { ui.alert(title, fn(), ui.ButtonSet.OK); }
  catch (e) { ui.alert(title + ' – lỗi', v3Loi_(e), ui.ButtonSet.OK); }
}

function v3Khoa_(fn, choMs) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(choMs || 20000)) throw Error('Đang có thao tác khác, thử lại sau ít giây.');
  try { return fn(); } finally { lock.releaseLock(); }
}

// ---------- CauHinh (khóa – giá trị) ----------
function v3CauHinhDoc_(ss) {
  const sh = ss.getSheetByName('CauHinh');
  const out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => { if (r[0] !== '') out[String(r[0])] = r[1]; });
  return out;
}
function v3CauHinhGhi_(ss, khoa, giaTri, ghiChu) {
  const sh = ss.getSheetByName('CauHinh');
  const n = sh.getLastRow();
  const keys = n >= 2 ? sh.getRange(2, 1, n - 1, 1).getValues().map(r => String(r[0])) : [];
  const i = keys.indexOf(khoa);
  const v = typeof giaTri === 'object' ? JSON.stringify(giaTri) : giaTri;
  if (i >= 0) sh.getRange(i + 2, 2).setValue(v);
  else sh.appendRow([khoa, v, ghiChu || '']);
}

// ---------- Cài đặt ----------
function caiDatV3Core_(ss) {
  return v3Khoa_(() => {
    const log = [], email = v3Email_();
    const file = DriveApp.getFileById(ss.getId());
    const v3 = DriveApp.getFolderById(V3.thuMucV3Id);

    // 1. Tên file và chỗ để
    if (ss.getName() !== V3.tenFileDuLieu) { ss.rename(V3.tenFileDuLieu); log.push('Đổi tên file thành "' + V3.tenFileDuLieu + '".'); }
    if (!v3TrongThuMuc_(file, V3.thuMucV3Id)) { file.moveTo(v3); log.push('Chuyển file Dữ liệu vào thư mục "' + v3.getName() + '".'); }
    if (ss.getSpreadsheetTimeZone() !== 'Asia/Ho_Chi_Minh') { ss.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh'); log.push('Đặt múi giờ file: Asia/Ho_Chi_Minh.'); }

    // 2. Các bảng
    Object.keys(V3_BANG).forEach(ten => log.push(v3DamBaoBang_(ss, ten)));
    const thua = ss.getSheets().filter(sh => /^(Sheet|Trang tính)\s*\d+$/i.test(sh.getName()) && sh.getLastRow() === 0);
    // Lấy tên TRƯỚC khi xóa: đọc sheet đã xóa sẽ báo lỗi (lỗi lần chạy đầu 07/12).
    if (thua.length && ss.getSheets().length > thua.length) thua.forEach(sh => { const ten = sh.getName(); ss.deleteSheet(sh); log.push('Xóa sheet trống "' + ten + '".'); });

    // 3. Thư mục hồ sơ, sao lưu
    const hoSo = v3ThuMucCon_(v3, V3.tenThuMucHoSo), saoLuu = v3ThuMucCon_(v3, V3.tenThuMucSaoLuu);
    const ch = v3CauHinhDoc_(ss);
    v3CauHinhGhi_(ss, 'thuMucV3Id', v3.getId(), 'Thư mục V3');
    v3CauHinhGhi_(ss, 'thuMucHoSoId', hoSo.getId(), 'Thư mục chứa file xuất của từng công trình');
    v3CauHinhGhi_(ss, 'thuMucSaoLuuId', saoLuu.getId(), 'Thư mục sao lưu tự động');
    if (!ch.truMacDinh) v3CauHinhGhi_(ss, 'truMacDinh', { rong: 15, cao: 15 }, 'Mức trừ mặc định (mm) cho kính lọt khung');
    if (!ch.congTy) v3CauHinhGhi_(ss, 'congTy', { ten: 'Công ty TNHH Kính Thành Tín PV', diaChi: 'Đại Hạnh - Yên Mỹ - Hưng Yên', dienThoai: '0969595923' }, 'Đầu trang bản in');
    log.push('Thư mục: "' + V3.tenThuMucHoSo + '", "' + V3.tenThuMucSaoLuu + '" đã sẵn sàng.');

    // 4. Danh mục và người dùng mặc định (chỉ khi bảng còn trống)
    log.push(v3GieoDanhMuc_(ss));
    log.push(v3GieoQuanTri_(ss, email));
    log.push(v3ChuyenThoSangNguoi_(ss));

    // 5. Mẫu in
    log.push(v3DamBaoMauIn_(ss, v3, ch.mauInId));

    // 6. Sheet cho phép thử bảo vệ (GĐ0)
    log.push(v3DamBaoSheetThuBaoVe_(ss));
    SpreadsheetApp.flush();
    log.push('Xong. Người chạy: ' + (email || '(không đọc được email)') + '.');
    return log;
  }, 60000);
}

function v3TrongThuMuc_(file, folderId) {
  const it = file.getParents();
  while (it.hasNext()) if (it.next().getId() === folderId) return true;
  return false;
}
function v3ThuMucCon_(cha, ten) {
  const it = cha.getFoldersByName(ten);
  return it.hasNext() ? it.next() : cha.createFolder(ten);
}

function v3DamBaoBang_(ss, ten) {
  const cot = v3Cot_(ten);
  let sh = ss.getSheetByName(ten), moi = false;
  if (!sh) { sh = ss.insertSheet(ten); moi = true; }
  const cuoi = Math.max(sh.getLastColumn(), 1);
  const dau = sh.getRange(1, 1, 1, cuoi).getValues()[0].map(String).filter(Boolean);
  const thieu = cot.filter(c => dau.indexOf(c) < 0);
  if (thieu.length) sh.getRange(1, dau.length + 1, 1, thieu.length).setValues([thieu]); // chỉ thêm vào cuối, không đổi chỗ cột cũ
  const tong = dau.length + thieu.length;
  sh.getRange(1, 1, 1, tong).setFontWeight('bold').setBackground('#E3F2EF');
  sh.setFrozenRows(1);
  sh.getRange('A:Z').setNumberFormat('@'); // lưu dạng chữ: giữ số 0 đầu, không tự đổi ngày; số tiền đọc lại bằng Number()
  if (!sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) {
    sh.protect().setDescription(V3.ghiChuBaoVe).setWarningOnly(true);
  }
  return 'Bảng ' + ten + ': ' + (moi ? 'đã tạo' : 'đã có') + (thieu.length && !moi ? ', thêm cột ' + thieu.join(', ') : '') + '.';
}

function v3GieoDanhMuc_(ss) {
  const sh = ss.getSheetByName('DanhMuc');
  if (sh.getLastRow() > 1) return 'Danh mục: đã có dữ liệu, giữ nguyên.';
  const cot = v3Cot_('DanhMuc'), now = new Date().toISOString(), by = v3Email_();
  const dong = [];
  const them = (loai, ma, ten, thuTu, thuTien) => {
    const o = { id: loai + ':' + ma, loai, ma, ten, thuTu, giaMacDinh: '', thuTien: thuTien ? 'TRUE' : '', an: '', version: 1, taoLuc: now, taoBoi: by, capNhatLuc: now, capNhatBoi: by };
    dong.push(cot.map(c => o[c] === undefined ? '' : String(o[c])));
  };
  V3_BUOC_MAC_DINH.forEach((b, i) => them('buoc', b[0], b[1], i + 1, b[2]));
  V3_TRANG_THAI.forEach((t, i) => them('trang_thai', 's' + (i + 1), t, i + 1));
  V3_THO.forEach((t, i) => them('tho', 'tho' + (i + 1), t, i + 1));
  sh.getRange(2, 1, dong.length, cot.length).setValues(dong);
  return 'Danh mục: thêm 11 bước, 6 trạng thái, ' + V3_THO.length + ' thợ.';
}

/**
 * GĐ8: đội thợ chuyển từ DanhMuc loai "tho" sang Cài đặt → Người (bảng NguoiDung, vai trò Thợ, chưa có Gmail).
 * Tên đã có trong NguoiDung thì thôi. Dòng DanhMuc cũ được ẩn (giữ lại, không xóa). Chạy lại không tạo trùng.
 */
function v3ChuyenThoSangNguoi_(ss) {
  const tho = dbDocBang_(ss, 'DanhMuc').filter(r => r.loai === 'tho' && !r.an && String(r.ten || '').trim());
  if (!tho.length) return 'Đội thợ: không có thợ cũ cần chuyển.';
  const co = dbDocBang_(ss, 'NguoiDung'), daCo = new Set(co.map(r => DomChung.fold(r.tenTho)).filter(Boolean));
  let them = 0;
  tho.forEach((t, i) => {
    const f = DomChung.fold(t.ten);
    if (!daCo.has(f)) { dbThemK_(ss, 'NguoiDung', { id: 'ND-tho' + String(i + 1).padStart(2, '0') + '-' + f.replace(/[^a-z0-9]/g, '').slice(0, 12), vaiTro: 'tho', tenTho: String(t.ten).trim(), thuTu: co.length + them + 1 }, 'chuyển thợ sang Người dùng'); daCo.add(f); them++; }
    dbGhiK_(ss, 'DanhMuc', t.id, { an: true }, {}, 'đã chuyển sang Người dùng');
  });
  return 'Đội thợ: chuyển ' + them + ' thợ sang Cài đặt → Người' + (tho.length > them ? ' (' + (tho.length - them) + ' tên đã có)' : '') + '.';
}

function v3GieoQuanTri_(ss, email) {
  const sh = ss.getSheetByName('NguoiDung');
  if (sh.getLastRow() > 1) return 'Người dùng: đã có, giữ nguyên.';
  if (!email) return 'Người dùng: không đọc được email người chạy, chưa thêm quản trị.';
  const cot = v3Cot_('NguoiDung'), now = new Date().toISOString();
  const o = { id: email, email, vaiTro: 'quan_tri', version: 1, taoLuc: now, taoBoi: email, capNhatLuc: now, capNhatBoi: email };
  sh.getRange(2, 1, 1, cot.length).setValues([cot.map(c => o[c] === undefined ? '' : String(o[c]))]);
  return 'Người dùng: ' + email + ' là quản trị đầu tiên.';
}

// Mẫu in = bản sao File Mẫu TEST – V2, chỉ giữ các sheet in, công thức đổi thành giá trị.
// (Bố cục sẽ được làm lại ở GĐ5. Bản sao có mang theo script của File Mẫu; không ảnh hưởng V3.)
function v3DamBaoMauIn_(ss, v3, idCu) {
  if (idCu) {
    try { const f = DriveApp.getFileById(String(idCu)); if (!f.isTrashed()) return 'Mẫu in: đã có (' + f.getName() + ').'; } catch (e) { /* mất file → tạo lại */ }
  }
  const nguon = DriveApp.getFileById(V3.fileMauNguonId);
  const ban = nguon.makeCopy(V3.tenFileMauIn, v3);
  const mi = SpreadsheetApp.openById(ban.getId());
  const giu = [];
  mi.getSheets().forEach(sh => {
    if (V3.sheetIn.indexOf(sh.getName()) < 0 || sh.isSheetHidden()) return;
    const r = sh.getDataRange();
    r.copyTo(r, { contentsOnly: true }); // công thức → giá trị, trước khi xóa sheet nguồn
    giu.push(sh.getName());
  });
  SpreadsheetApp.flush();
  if (!giu.length) throw Error('File Mẫu nguồn không có sheet in nào trong danh sách: ' + V3.sheetIn.join(', '));
  mi.getSheets().forEach(sh => { if (giu.indexOf(sh.getName()) < 0) mi.deleteSheet(sh); });
  v3CauHinhGhi_(ss, 'mauInId', ban.getId(), 'File Mẫu in V3');
  return 'Mẫu in: đã tạo "' + V3.tenFileMauIn + '" với ' + giu.length + ' sheet (' + giu.join(', ') + ').';
}

function v3DamBaoSheetThuBaoVe_(ss) {
  let sh = ss.getSheetByName('_THU_BAO_VE');
  if (!sh) {
    sh = ss.insertSheet('_THU_BAO_VE');
    sh.getRange('A1:C1').setValues([['Ô để thử ghi khi sheet bị bảo vệ "chỉ cảnh báo"', 'lúc', 'bởi']]);
    sh.protect().setDescription('GĐ0: thử script có ghi được vào sheet bảo vệ chỉ cảnh báo không').setWarningOnly(true);
    return 'Sheet thử bảo vệ: đã tạo.';
  }
  return 'Sheet thử bảo vệ: đã có.';
}
