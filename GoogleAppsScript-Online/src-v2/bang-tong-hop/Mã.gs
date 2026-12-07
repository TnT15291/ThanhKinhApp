/**
 * THÀNH KÍNH — BẢNG TỔNG HỢP 11 BƯỚC | V2.3 (ĐIỂM NỐI TRÊN NỀN V2.1)
 * Code.gs — dùng cùng 2QuanLyKhachHangMoRong.gs bản vá kiểm toán, trong FILE BẢNG TỔNG HỢP.
 * KHÔNG dán vào file mẫu khách hàng. Thay thế mã cũ, giữ M2 nguyên trạng.
 * Chỉ thử trên bản sao và nguồn Drive thử nghiệm riêng; giữ trigger cũ nếu đã cài.
 */
const CFG = Object.freeze({
  shTongHop: 'Tổng Hợp Tháng',
  shDienThoai: 'Thao tác điện thoại',
  shCauHinh: 'Cau_hinh_he_thong',
  shGocKhach: 'Bảng Số Liệu Gốc',
  shBaoGia: 'Bảng Chốt Báo Giá Khách Hàng',
  baoGiaCellGiaTri: 'I9',
  rowHeader: 2,
  rowDesc: 3,
  rowStartKH: 4,
  rowsPerKH: 5,
  colSTT: 1,
  colKhach: 2,
  colThongSo: 3,
  colBuoc1: 4,
  gocColBuoc1: 14,
  mocHetQuyTrinh: '[HẾT_QUY_TRÌNH]',
  thongSo: ['Ngày', 'Tiền liên quan', 'Người phụ trách', 'Trạng thái công việc', 'Ghi chú riêng'],
  mauNenTienLienQuan: '#FFFF00',
  mauChuKhachChinh: '#111827',
  mauChuKhachPhu: '#6B7280',
  mauNenKhachChinh: '#FFFFFF',
  mauNenKhachPhu: '#FAFAFA',
  keyFolderId: 'TH_FOLDER_CHUNG_ID',
  keyTemplateId: 'TH_FILE_MAU_ID',
  keyRegIds: 'TH_REGISTERED_FILE_IDS',
  keyRowMap: 'TH_FILE_ROW_MAP',
  keyTrigger: 'TH_PHONE_TRIGGER_UID_V1',
  keyIssues: 'TH_STRUCTURE_ISSUES_V2',
  phoneHandler: 'onEditTongHopDaCapQuyen'
});

// 1. Menu và cơ chế thực thi chung
function onOpen() {
  const menu = SpreadsheetApp.getUi().createMenu('TỔNG HỢP CẦU THANG')
    .addItem('1. '+TH23.commands[0], 'lenhQuetKhachHangMoi')
    .addItem('2. '+TH23.commands[1], 'lenhDongBoToanBo')
    .addSeparator()
    .addItem('3. '+TH23.commands[2], 'lenhThemCotBuocDongBo')
    .addItem('4. '+TH23.commands[3], 'lenhBotCotBuocDongBo')
    .addSeparator()
    .addItem('5. '+TH23.commands[4], 'lenhThuGonTatCa')
    .addItem('6. '+TH23.commands[5], 'lenhMoRongTatCa')
    .addSeparator();
  th23AppendMenu_(menu);
  menu.addSeparator()
    .addItem('Thiết lập Thư mục chung & File mẫu', 'thietLapNguonDrive')
    .addItem('Cài đặt điều khiển điện thoại', 'caiDatDieuKhienDienThoai')
    .addItem('Gỡ điều khiển điện thoại', 'goDieuKhienDienThoai') // [WEB] bàn giao trigger
    .addItem('Nhận đồng bộ tự động về tài khoản này', 'nhanDongBoTuDong') // [WEB] bàn giao trigger
    .addItem('Kiểm tra file lệch cấu trúc', 'kiemTraVaMoKhoaCauTruc')
    .addItem('Cài đặt Web App (quản trị)', 'caiDatWebApp')
    .addSeparator()
    .addItem('Làm sạch dữ liệu & bộ nhớ test', 'lenhResetTestSach')
    .addToUi();
}

function props_() { return PropertiesService.getDocumentProperties(); }
function active_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(ss, n) { const sh = ss.getSheetByName(n); if (!sh) throw Error('Thiếu sheet: ' + n); return sh; }
function msg_(e) { return e && e.message ? e.message : String(e); }
function chuanHoaChuoi1Dong_(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
function norm_(v) { return chuanHoaChuoi1Dong_(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase(); }
function literal_(v) { return typeof v === 'string' && /^=/.test(v) ? "'" + v : v; }
function laLoiSheet_(v) { return typeof v === 'string' && /^#(REF!|N\/A|VALUE!|NAME\?|DIV\/0!|NUM!|NULL!|ERROR!)/i.test(v.trim()); }

function baoTrangThai_(ss, m) {
  if (m === undefined) { m = ss; ss = active_(); }
  const sh = ss.getSheetByName(CFG.shDienThoai);
  if (sh) sh.getRange('B7').setValue(literal_(String(m).slice(0, 45000)));
  console.log(m);
  try { ss.toast(String(m).slice(0, 300), 'Tổng hợp cầu thang', 5); } catch (e) {}
}

function run_(ss, fn) {
  const lock = LockService.getDocumentLock();
  if (!lock || !lock.tryLock(10000)) {
    baoTrangThai_(ss, 'Hệ thống đang bận; chưa thực hiện lệnh này.');
    return;
  }
  try {
    baoTrangThai_(ss, 'Đang xử lý...');
    const result = fn();
    SpreadsheetApp.flush();
    baoTrangThai_(ss, result || 'Đã hoàn thành.');
    return result;
  } catch (e) {
    baoTrangThai_(ss, 'Lỗi: ' + msg_(e));
    console.error(e);
    throw e;
  } finally {
    // [WEB V2] Lệnh nào giữ khóa Bảng Tổng Hợp cũng có thể đổi dữ liệu Tổng quan → bỏ bộ đệm Tổng quan của Web.
    if (typeof webDashInvalidate_ === 'function') webDashInvalidate_();
    lock.releaseLock();
  }
}
// [WEB V2] Khóa của từng file khách (thư viện TKLoi): Web sửa bước/thông tin chỉ giữ khóa này, không giữ khóa
// Bảng Tổng Hợp. Vì vậy mọi lệnh đổi CẤU TRÚC file khách (chèn/xóa cột bước) cũng phải giữ khóa file đó.
// Dự án chưa gắn TKLoi (bản thật src/) thì chạy thẳng như cũ.
function khoaFileKhach_(sh, fn) { return typeof TKLoi === 'undefined' ? fn() : TKLoi.khoaFile(sh.getParent(), fn, 30000); }

// 2. Điều khiển điện thoại (giữ UID hiện có; chỉ tạo lần đầu nếu chưa có)
function caiDatDieuKhienDienThoai() {
  const ss = active_();
  return run_(ss, () => caiDatDieuKhienDienThoaiCore_(ss));
}
// [WEB] Tách lõi để Web App gọi trong run_() của api(); logic giữ nguyên.
function caiDatDieuKhienDienThoaiCore_(ss) {
  th23NoPending_();
  const oldUid = props_().getProperty(CFG.keyTrigger);
  const matches = ScriptApp.getProjectTriggers().filter(t =>
    [CFG.phoneHandler, 'onEdit'].includes(t.getHandlerFunction()) &&
    t.getEventType() === ScriptApp.EventType.ON_EDIT &&
    t.getTriggerSourceId() === ss.getId());
  let keeper = oldUid ? matches.find(t => String(t.getUniqueId()) === String(oldUid)) : null;
  if (oldUid && !keeper) {
    throw Error('Không thấy trigger điện thoại đã đăng ký cho file này. Dùng tài khoản đã cài trigger hoặc xác minh cấu hình bản sao; không tự tạo trigger trùng. Nếu người cài cũ không còn quản lý, chạy "Gỡ điều khiển điện thoại" rồi cài lại.');
  }
  if (!oldUid && matches.length > 1) throw Error('Có nhiều trigger điện thoại nhưng chưa có UID chuẩn; kiểm tra trước khi cài.');
  if (!keeper && matches.length === 1) keeper = matches[0];
  const result = th23PreparePhoneCore_(ss);
  // Chỉ tạo lần đầu nếu file hiện tại thực sự chưa có trigger điện thoại.
  // Nếu có UID cũ, giữ nguyên; không xóa/đổi trigger đang hoạt động.
  let created = false;
  if (!keeper) { keeper = ScriptApp.newTrigger(CFG.phoneHandler).forSpreadsheet(ss).onEdit().create(); created = true; }
  try {
    if (!oldUid) th23SetProp_(CFG.keyTrigger, keeper.getUniqueId());
  } catch(e) {
    if(created) ScriptApp.deleteTrigger(keeper);
    throw e;
  }
  return result + (created ? ' Đã cài trigger điện thoại lần đầu.' : ' Giữ trigger điện thoại đã có.') +
    (matches.length > 1 ? ' Cảnh báo: có trigger khác cùng loại; chỉ UID chuẩn được thực thi.' : '');
}

function onEdit(e) { if (e && e.triggerUid) onEditTongHopDaCapQuyen(e); }

function onEditTongHopDaCapQuyen(e) {
  if (!e || !e.range || String(e.triggerUid) !== props_().getProperty(CFG.keyTrigger)) return;
  const sh = e.range.getSheet();
  if (sh.getName() !== CFG.shDienThoai) return;
  try {
    if (th23PhoneAutoEdit_(e)) return;
    if (e.range.getA1Notation() !== 'B6' || String(e.value).toUpperCase() !== 'TRUE') return;
    chayLenhDienThoai_(e.source, sh);
  } catch (err) { console.error(err); }
}

function chayLenhDienThoai_(ss, sh) {
  ss = ss || active_();
  sh = sh || sheet_(ss, CFG.shDienThoai);
  const outcome = run_(ss, () => {
    if (sh.getRange('B6').getValue() !== true) return 'Lệnh đã được tiếp nhận hoặc hủy.';
    sh.getRange('B6').setValue(false);
    const lenh = th23NormalizePhoneCommand_(sh.getRange('B2').getValue());
    const [position, description, confirm] = sh.getRange('E2:E4').getValues().flat();
    switch (lenh) {
      case TH23.commands[0]: return quetKhach_(ss);
      case TH23.commands[1]: return dongBo_(ss);
      case TH23.commands[4]: return anHienDongChiTiet_(true, ss);
      case TH23.commands[5]: return anHienDongChiTiet_(false, ss);
      case TH23.commands[2]: return thayDoiBuoc_(ss, true, position, chuanHoaChuoi1Dong_(description), null);
      case TH23.commands[3]:
        if (confirm !== true) throw Error('Tích xác nhận tại E4 trước khi xóa bước.');
        sh.getRange('E4').setValue(false);
        return thayDoiBuoc_(ss, false, position, '', null);
      default: return th23PhoneCommandCore_(ss, sh, lenh);
    }
  });
  if (outcome === undefined && sh.getRange('B6').getValue() === true) sh.getRange('B6').setValue(false);
  return outcome;
}

// 3. Cấu hình & đăng ký
function tachIdDrive_(v) {
  const s = chuanHoaChuoi1Dong_(v);
  const m = s.match(/\/(?:folders|d)\/([\w-]{10,})/) || s.match(/[?&]id=([\w-]{10,})/);
  return m ? m[1] : /^[\w-]{10,}$/.test(s) ? s : '';
}

function readJson_(key, def) {
  const raw = props_().getProperty(key);
  if (raw === null) return def;
  try { return JSON.parse(raw); } catch (e) { throw Error('Bộ nhớ cấu hình ' + key + ' bị lỗi; không tự xóa.'); }
}

function layRegIds_() {
  const a = readJson_(CFG.keyRegIds, []);
  if (!Array.isArray(a) || a.some(x => typeof x !== 'string' || !x)) throw Error('Danh sách File ID không hợp lệ.');
  return [...new Set(a)];
}

function layRowMap_() {
  const m = readJson_(CFG.keyRowMap, {});
  if (!m || typeof m !== 'object' || Array.isArray(m)) throw Error('RowMap không hợp lệ.');
  return m;
}

function saveRegistry_(ids, rowMap) {
  const values = {
    [CFG.keyRegIds]: JSON.stringify([...new Set(ids)]),
    [CFG.keyRowMap]: JSON.stringify(rowMap)
  };
  for (const v of Object.values(values)) {
    if (Utilities.newBlob(v).getBytes().length > 9000) throw Error('Bộ nhớ đăng ký vượt giới hạn 9KB.');
  }
  props_().setProperties(values, false);
}

function cachedNames_(ss) { return th23ReadConfigNames_(ss); }

function capNhatSheetCauHinh_(ss, ids, names, previousIds) { return th23WriteConfig_(ss, ids, names, previousIds === undefined ? layRegIds_() : previousIds); }

function thietLapNguonDrive() {
  const ss = active_(), ui = SpreadsheetApp.getUi();
  const a = ui.prompt('THIẾT LẬP THƯ MỤC KHÁCH HÀNG CHUNG', 'Dán link/ID thư mục. Hiện tại: ' + (props_().getProperty(CFG.keyFolderId) || 'Chưa cấu hình'), ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  const b = ui.prompt('THIẾT LẬP FILE MẪU CHUẨN', 'Dán link/ID file mẫu. Hiện tại: ' + (props_().getProperty(CFG.keyTemplateId) || 'Chưa cấu hình'), ui.ButtonSet.OK_CANCEL);
  if (b.getSelectedButton() !== ui.Button.OK) return;
  return run_(ss, () => thietLapNguonDriveCore_(ss, a.getResponseText(), b.getResponseText()));
}

// [WEB] Phần xử lý tách khỏi hộp thoại để Web App dùng chung; logic giữ nguyên.
function thietLapNguonDriveCore_(ss, folderText, tplText) {
    th23NoPending_();
    const folder = tachIdDrive_(folderText), tpl = tachIdDrive_(tplText);
    if (!folder || !tpl || tpl === ss.getId()) throw Error('ID thư mục hoặc file mẫu không hợp lệ.');
    DriveApp.getFolderById(folder).getName();
    const template = SpreadsheetApp.openById(tpl), main = layoutTongHop_(sheet_(ss, CFG.shTongHop));
    const src = layoutKhach_(sheet_(template, CFG.shGocKhach));
    checkCompatible_(main, src, template.getName());
    if (layRegIds_().includes(tpl)) throw Error('File mẫu đang nằm trong danh sách khách đã đăng ký.');
    th23FinanceCols_(sheet_(template, CFG.shGocKhach), src);
    th23CheckTemplateDropdown_(sheet_(template, CFG.shGocKhach), src.n);
    th23CheckConfigWrite_(ss, layRegIds_());
    props_().setProperties({ [CFG.keyFolderId]: folder, [CFG.keyTemplateId]: tpl }, false);
    th23InvalidateCycle_();
    props_().deleteProperty(TH23.scanCursor);
    capNhatSheetCauHinh_(ss, layRegIds_(), cachedNames_(ss));
    return 'Đã lưu cấu hình Thư mục chung và File mẫu thành công.';
}

// 4. Nhận diện cấu trúc & đọc dữ liệu khách hàng
function stepNumber_(v) { const m = norm_(v).match(/^buoc\s+(\d+)$/); return m ? Number(m[1]) : 0; }

function layoutTongHop_(sh) {
  const width = Math.max(sh.getLastColumn(), CFG.colBuoc1);
  const raw = sh.getRange(2, 1, 2, width).getDisplayValues();
  const h = raw[0], d = raw[1];
  let n = 0;
  while (stepNumber_(h[CFG.colBuoc1 - 1 + n]) === n + 1) n++;
  if (!n || h.slice(CFG.colBuoc1 - 1 + n).some(v => stepNumber_(v))) {
    throw Error('Tiêu đề Bước trên Tổng Hợp Tháng không liên tục từ D2.');
  }
  const find = (label, aliases) => {
    const found = [];
    for (let i = CFG.colBuoc1 - 1 + n; i < width; i++) {
      if ([norm_(h[i]), norm_(d[i]), norm_(h[i] + ' ' + d[i])].some(t => aliases.includes(t))) found.push(i + 1);
    }
    if (found.length !== 1) throw Error('Cần đúng một cột “' + label + '” ở hàng 2 hoặc 3; thấy ' + found.length + '.');
    return found[0];
  };
  const l = {
    n,
    desc: d.slice(CFG.colBuoc1 - 1, CFG.colBuoc1 - 1 + n).map(chuanHoaChuoi1Dong_),
    linkCol: find('Link gốc', ['link goc']),
    colGiaTri: find('Tổng giá trị đơn hàng', ['tong gia tri don hang', 'tong gia tri', 'gia tri don hang', 'tong gia tri don']),
    colDaTT: find('Tổng đã thanh toán', ['tong da thanh toan', 'da thanh toan', 'tong thanh toan']),
    colConNo: find('Tổng còn nợ', ['tong con no', 'con no', 'tong no']),
    colGhiChu: find('Ghi chú', ['ghi chu', 'ghi chu chung', 'ghi chu quan ly'])
  };
  if (new Set([l.linkCol, l.colGiaTri, l.colDaTT, l.colConNo, l.colGhiChu]).size !== 5 || l.colGiaTri >= l.colConNo || l.colDaTT >= l.colConNo) {
    throw Error('Các cột tài chính/Link/Ghi chú bị trùng hoặc sai thứ tự.');
  }
  l.width = width;
  return l;
}

function layoutKhach_(sh) {
  const start = CFG.gocColBuoc1, width = Math.max(sh.getLastColumn(), start);
  const raw = sh.getRange(3, start, 2, width - start + 1).getDisplayValues();
  const indices = raw[0].map((v, i) => chuanHoaChuoi1Dong_(v) === CFG.mocHetQuyTrinh ? i : -1).filter(i => i >= 0);
  if (indices.length !== 1 || indices[0] < 1) throw Error('Thiếu hoặc trùng mốc [HẾT_QUY_TRÌNH] tại hàng 3, từ cột N.');
  const n = indices[0];
  for (let i = 0; i < n; i++) if (stepNumber_(raw[0][i]) !== i + 1) throw Error('Tiêu đề bước không liên tục tại file khách hàng.');
  return { n, desc: raw[1].slice(0, n).map(chuanHoaChuoi1Dong_), endCol: start + n };
}

function checkCompatible_(main, src, name) {
  if (main.n !== src.n || main.desc.some((v, i) => norm_(v) !== norm_(src.desc[i]))) {
    throw Error(name + ': số bước hoặc mô tả bước khác Bảng Tổng Hợp.');
  }
}

function colToA1_(c) {
  let s = '';
  for (; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s;
  return s;
}

function parseSoTien_(v) {
  if (laLoiSheet_(v)) throw Error('Ô tiền chứa lỗi công thức: ' + v);
  if (v === '' || v === null) return 0;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  let s = String(v).trim().replace(/\s/g, '').replace(/(?:VNĐ|VND|₫|đ)$/i, '');
  if (/^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else if (/^[-+]?\d+(,\d+)?$/.test(s)) s = s.replace(',', '.');
  if (!/^[-+]?\d+(\.\d+)?$/.test(s) || !Number.isFinite(Number(s))) throw Error('Số tiền không hợp lệ: ' + v);
  return Number(s);
}

function layTenKhachSach_(shGoc, fileName) { return th23Name_(shGoc, fileName); }

function docDuLieuKhach_(id, main, opened, driveVerified, fileIssues) {
  return th23ReadCustomer_(id, main, opened, driveVerified, fileIssues);
}

// 5. Nhận diện File ID bằng Note cột B + Link gốc, ghi khối & định dạng
function idTuLink_(v) {
  const m = String(v || '').match(/\/spreadsheets\/d\/([\w-]{10,})/);
  return m ? m[1] : '';
}

function idTuNote_(v) {
  const m = String(v || '').match(/(?:^|\n)\[TH_FILE_ID:([\w-]{10,})\](?:\n|$)/);
  return m ? m[1] : '';
}

function noteVoiId_(v, id) {
  const old = String(v || '').split('\n').filter(t => !/^\[TH_FILE_ID:[\w-]+\]$/.test(t)).join('\n');
  return (old ? old + '\n' : '') + '[TH_FILE_ID:' + id + ']';
}

function ensureRows_(sh, n) {
  if (sh.getMaxRows() < n) sh.insertRowsAfter(sh.getMaxRows(), n - sh.getMaxRows());
}

function indexBlocks_(sh, l, legacyMap, writeIds) {
  const last = sh.getLastRow(), result = { map: {}, free: [], end: CFG.rowStartKH - 1, blocked: new Set(), errors: [] };
  if (last < CFG.rowStartKH) return result;
  const n = last - CFG.rowStartKH + 1;
  const rg = sh.getRange(CFG.rowStartKH, 1, n, l.width), values = rg.getValues(), allForms = rg.getFormulas();
  const links = sh.getRange(CFG.rowStartKH, l.linkCol, n, 1), rich = links.getRichTextValues();
  const notes = sh.getRange(CFG.rowStartKH, CFG.colKhach, n, 1).getNotes();
  const migrations = [], occurrences = {}, rowsToIds = {};
  for (const [id, row] of Object.entries(legacyMap)) (rowsToIds[Number(row)] || (rowsToIds[Number(row)] = [])).push(id);

  for (let off = 0; off < n; off += 5) {
    const row = CFG.rowStartKH + off, chunk = values.slice(off, off + 5);
    const names = chunk.map(a => chuanHoaChuoi1Dong_(a[CFG.colKhach - 1]));
    const noteIds = chunk.map((a, j) => idTuNote_(notes[off + j][0]));
    const linkIds = chunk.map((a, j) => idTuLink_(a[l.linkCol - 1]) || idTuLink_(allForms[off + j][l.linkCol - 1]) || idTuLink_(rich[off + j][0] && rich[off + j][0].getLinkUrl()));
    const ids = [...new Set(noteIds.concat(linkIds).filter(Boolean))];
    const saved = rowsToIds[row] || [];
    result.end = Math.max(result.end, row + 4);

    if (names.every(x => !x) && !ids.length) {
      const occupied = chunk.some(a => a.slice(1).some(v => v !== '') && (a[l.linkCol - 1] !== '' || a[l.colGhiChu - 1] !== '' || a.slice(CFG.colBuoc1 - 1, CFG.colBuoc1 - 1 + l.n).some(v => v !== '') || [l.colGiaTri, l.colDaTT, l.colConNo].some(c => a[c - 1] !== '' && a[c - 1] !== 0))) ||
        chunk.some((a, j) => allForms[off + j].slice(1).some(Boolean)) ||
        chunk.some((a, j) => notes[off + j][0]);
      if (!occupied) result.free.push(row);
      else {
        result.errors.push('Hàng ' + row + ': khối chưa có tên nhưng có dữ liệu; không tái sử dụng.');
        saved.forEach(id => result.blocked.add(id));
      }
      continue;
    }

    const valid = chunk.length === 5 && names.every(x => x && x === names[0]) && chunk.every((a, j) => norm_(a[CFG.colThongSo - 1]) === norm_(CFG.thongSo[j]));
    // Note trống (bị mất do sửa tay) không coi là lệch: File ID vẫn được xác minh bằng Note còn lại + Link gốc,
    // và phần migrations bên dưới sẽ ghi lại Note còn thiếu. Note trỏ sang File ID khác vẫn bị chặn.
    if (!valid || ids.length !== 1 || noteIds.some(x => x && x !== ids[0])) {
      result.errors.push('Hàng ' + row + ': khối lệch hoặc không xác minh được File ID; bỏ qua.');
      ids.concat(saved).forEach(id => result.blocked.add(id));
      continue;
    }

    const id = ids[0];
    if (occurrences[id]) {
      result.blocked.add(id);
      result.errors.push('File ID trùng tại hàng ' + occurrences[id] + ' và ' + row);
      continue;
    }
    occurrences[id] = row;
    result.map[id] = row;
    if (noteIds.some(x => !x)) migrations.push({ row, id, notes: notes.slice(off, off + 5) });
  }

  result.blocked.forEach(id => delete result.map[id]);
  if (writeIds) {
    migrations.filter(x => result.map[x.id] === x.row)
      .forEach(x => sh.getRange(x.row, CFG.colKhach, 5, 1).setNotes(x.notes.map(a => [noteVoiId_(a[0], x.id)])));
  }
  return result;
}

function timDongTrongDeChenKhach_(sh, index) {
  const row = index.free.length ? index.free.shift() : Math.max(CFG.rowStartKH, index.end + 1);
  ensureRows_(sh, row + 4);
  index.end = Math.max(index.end, row + 4);
  return row;
}

function ghiCongThucTienVaGiaTri_(sh, row, l, total) { return th23WriteFinance_(sh, row, l, total); }

function ghiDuLieuBlock_(sh, row, kh, l) {
  const matrix = CFG.thongSo.map((s, i) => [literal_(kh.tenKhach), s, ...kh.rows5[i].map(literal_)]);
  sh.getRange(row, CFG.colKhach, 5, l.n + 2).setValues(matrix);
  ghiCongThucTienVaGiaTri_(sh, row, l, kh.tongGiaTriDonHang);
}

function taoNhomNeuThieu_(sh, row) {
  const depth = sh.getRowGroupDepth(row + 1);
  if (depth === 0 && [2, 3, 4].every(i => sh.getRowGroupDepth(row + i) === 0)) sh.getRange(row + 1, 1, 4, 1).shiftRowGroupDepth(1);
}

function ghiBlockMoi_(sh, row, kh, l) { return th23WriteBlock_(sh, row, kh, l, true); }

function capNhatBlockHienCo_(sh, row, kh, l) { return th23WriteBlock_(sh, row, kh, l, false); }

function dinhDangLaiTongHop_(sh, l, index) { return th23FormatMain_(sh, l, index); }

// 6. Quét & đồng bộ
function lenhQuetKhachHangMoi() { const ss = active_(); return run_(ss, () => quetKhach_(ss)); }
function lenhDongBoToanBo() { const ss = active_(); return run_(ss, () => dongBo_(ss)); }

function quetKhach_(ss) { return th23ScanCore_(ss, false); }

function dongBo_(ss) { return th23SyncCore_(ss, false); }

// 7. Thêm/bớt bước: kiểm tra file trước; khi XÓA bước nếu có file vướng thì tạm dừng để bảo toàn công nợ
function layDanhSachFileDongBo_(ss) {
  const tpl = props_().getProperty(CFG.keyTemplateId);
  if (!tpl) throw Error('Chưa thiết lập File mẫu chuẩn.');
  const ids = [...new Set([tpl, ...layRegIds_()])];
  if (ids.includes(ss.getId())) throw Error('File tổng hợp không được nằm trong danh sách file khách/mẫu.');
  return ids;
}

function layoutSignature_(l) { return JSON.stringify([l.n, l.desc.map(norm_)]); }

function desktopChange_(add) {
  const ss = active_(), ui = SpreadsheetApp.getUi(), sh = sheet_(ss, CFG.shTongHop), l = layoutTongHop_(sh);
  const max = add ? l.n + 1 : l.n;
  const p = ui.prompt(add ? 'THÊM CỘT BƯỚC ĐỒNG BỘ' : 'BỚT CỘT BƯỚC ĐỒNG BỘ', 'Hiện có ' + l.n + ' bước. Nhập vị trí từ 1 đến ' + max + '.', ui.ButtonSet.OK_CANCEL);
  if (p.getSelectedButton() !== ui.Button.OK) return;
  const pos = Number(chuanHoaChuoi1Dong_(p.getResponseText()));
  if (!Number.isInteger(pos) || pos < 1 || pos > max || (!add && l.n <= 1)) throw Error('Vị trí bước không hợp lệ.');
  let desc = '';
  if (add) {
    const q = ui.prompt('MÔ TẢ BƯỚC MỚI', 'Nhập nội dung Bước ' + pos + '.', ui.ButtonSet.OK_CANCEL);
    if (q.getSelectedButton() !== ui.Button.OK) return;
    desc = chuanHoaChuoi1Dong_(q.getResponseText());
  } else if (ui.alert('XÁC NHẬN XÓA BƯỚC ' + pos, 'Dữ liệu bước này sẽ mất ở Bảng Tổng Hợp, file mẫu và các file khách. Hãy sao lưu trước khi đồng ý.', ui.ButtonSet.YES_NO) !== ui.Button.YES) {
    return;
  }
  return run_(ss, () => thayDoiBuoc_(ss, add, pos, desc, layoutSignature_(l)));
}

function lenhThemCotBuocDongBo() { return desktopChange_(true); }
function lenhBotCotBuocDongBo() { return desktopChange_(false); }

function checkSourceShift_(sh, l, add, pos) {
  const c = CFG.gocColBuoc1 + pos - 1, source = pos > 1 ? c - 1 : c;
  const width = sh.getMaxColumns() - c + 1;
  if (width < 1 || !sh.getRange(1, c, 9, width).canEdit()) throw Error('Không có quyền sửa vùng quy trình.');
  const left = Math.min(source, c);
  const merged = sh.getRange(1, left, 9, sh.getMaxColumns() - left + 1).getMergedRanges();
  for (const m of merged) {
    const a = m.getColumn(), b = m.getLastColumn();
    if (m.getLastRow() > 9 || (a < c && b >= c) || (!add && a <= c && b >= c && m.getNumColumns() > 1) || (add && a <= source && b >= source)) {
      throw Error('Ô gộp ' + m.getA1Notation() + ' cản trở thay đổi bước.');
    }
  }
  // Metadata ở N10:N12 không được dịch cùng bước. N10 là công thức cảnh báo.
  if (norm_(sh.getRange('L10').getDisplayValue()).includes('canh bao su co')) {
    const cell = sh.getRange('N10');
    th23CheckRange_(cell, 'Cảnh báo sự cố');
    if (cell.isPartOfMerge() && cell.getMergedRanges()[0].getA1Notation().split(':')[0] !== 'N10') throw Error('N10 không phải ô đầu vùng gộp.');
  }
}

function checkMainShift_(sh, add, pos) {
  const c = CFG.colBuoc1 + pos - 1, source = pos > 1 ? c - 1 : c;
  const bottom = Math.max(3, sh.getLastRow());
  if (add && sh.getRange(2, source, bottom - 1, 1).isPartOfMerge()) throw Error('Cột bước mẫu trên Bảng Tổng Hợp có ô gộp ở hàng 2 trở xuống.');
  if (!add && sh.getRange(1, c, bottom, 1).getMergedRanges().some(m => m.getNumColumns() > 1)) throw Error('Cột bước cần xóa đang cắt qua ô gộp.');
}

function preflight_(ss, main, add, pos) {
  const targets = [], errors = [], names = cachedNames_(ss), issues = issues_();
  for (const id of layDanhSachFileDongBo_(ss)) {
    let name = names[id] || id;
    try {
      if (issues[id]) throw Error('Đang có dấu lỗi cấu trúc; cần kiểm tra riêng trước.');
      if (DriveApp.getFileById(id).isTrashed()) throw Error('File đang ở thùng rác.');
      const file = SpreadsheetApp.openById(id);
      name = file.getName();
      const sh = sheet_(file, CFG.shGocKhach), l = layoutKhach_(sh);
      checkCompatible_(main, l, name);
      checkSourceShift_(sh, l, add, pos);
      targets.push({ id, name, sh });
    } catch (e) {
      errors.push(name + ': ' + msg_(e));
    }
  }
  return { targets, errors };
}

function writeStepHeaders_(sh, start, row, n) {
  sh.getRange(row, start, 1, n).setValues([Array.from({ length: n }, (_, i) => 'Bước ' + (i + 1))]);
}

function copyStepStyle_(source, target) {
  source.copyTo(target, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  target.setDataValidations(source.getDataValidations());
}

function copyFormulaOnly_(source, target) {
  const ff = source.getFormulasR1C1();
  let i = 0;
  while (i < ff.length) {
    if (!ff[i][0]) { i++; continue; }
    let j = i + 1;
    while (j < ff.length && ff[j][0]) j++;
    target.offset(i, 0, j - i, 1).setFormulasR1C1(ff.slice(i, j));
    i = j;
  }
}

function chenCotTrenTongHop_(sh, pos, desc, n) {
  const c = CFG.colBuoc1 + pos - 1;
  sh.insertColumnBefore(c);
  const src = pos > 1 ? c - 1 : c + 1;
  const height = Math.max(sh.getLastRow(), 3) - 1;
  const a = sh.getRange(2, src, height, 1), b = sh.getRange(2, c, height, 1);
  copyStepStyle_(a, b);
  copyFormulaOnly_(a, b);
  sh.setColumnWidth(c, sh.getColumnWidth(src));
  sh.getRange(3, c).setValue(literal_(desc));
  danhLaiSoBuocTongHop_(sh, n + 1);
}

function chenCotTrenFileKhach_(sh, pos, desc, n) { return th23InsertSourceStep_(sh, pos, desc, n); }

function xoaCotTrenFileKhach_(sh, pos, n) { return th23DeleteSourceStep_(sh, pos, n); }

function updateFinanceAfterStructure_(sh, l, index) {
  Object.values(index.map).forEach(row => ghiCongThucTienVaGiaTri_(sh, row, l, undefined));
  dinhDangLaiTongHop_(sh, l, index);
}

function issues_() { return readJson_(CFG.keyIssues, {}); }
function saveIssues_(issues) { th23Json_(CFG.keyIssues, issues); }

function thayDoiBuoc_(ss, add, rawPos, desc, expected) {
  th23NoPending_();
  const sh = sheet_(ss, CFG.shTongHop), main = layoutTongHop_(sh);
  const pos = Number(rawPos);
  if (expected && layoutSignature_(main) !== expected) throw Error('Cấu trúc đã thay đổi từ lúc mở hộp thoại; chọn lệnh lại.');
  if (!Number.isInteger(pos) || pos < 1 || pos > (add ? main.n + 1 : main.n) || (!add && main.n <= 1)) {
    throw Error('Vị trí bước không hợp lệ.');
  }
  desc = chuanHoaChuoi1Dong_(desc) || ('Bước ' + pos);
  const col = CFG.colBuoc1 + pos - 1;
  if (!sh.getRange(1, col, sh.getMaxRows(), sh.getMaxColumns() - col + 1).canEdit()) {
    throw Error('Không có quyền thay đổi cột trên Bảng Tổng Hợp.');
  }
  checkMainShift_(sh, add, pos);
  const before = indexBlocks_(sh, main, layRowMap_(), false);
  if (before.errors.length) throw Error('Bảng tổng hợp có khối lệch, chưa thay đổi bước: ' + before.errors.join('; '));

  const plan = preflight_(ss, main, add, pos);
  // X01: Nếu XÓA bước mà có file không qua tiền kiểm, tạm dừng để không làm lệch công nợ
  if (!add && plan.errors.length) {
    throw Error('Tạm dừng xóa Bước ' + pos + ' vì có file chưa đạt kiểm tra trước: ' + plan.errors.join('; '));
  }

  th23InvalidateCycle_();
  props_().deleteProperty(TH23.scanCursor);
  const failures = plan.errors.slice(), issues = issues_();
  let completed = 0;

  // Khi XÓA bước, sửa các file khách/mẫu trước rồi mới cập nhật bảng chính để đồng bộ tiền an toàn
  if (!add) {
    const failedIds = new Set();
    for (const t of plan.targets) {
      issues[t.id] = 'Đang xóa bước ' + pos + '.';
      saveIssues_(issues);
      try {
        khoaFileKhach_(t.sh, () => { xoaCotTrenFileKhach_(t.sh, pos, main.n); SpreadsheetApp.flush(); });
        delete issues[t.id];
        saveIssues_(issues);
        completed++;
      } catch (e) {
        issues[t.id] = msg_(e).slice(0, 240);
        saveIssues_(issues);
        failedIds.add(t.id);
        failures.push(t.name + ': ' + msg_(e));
      }
    }
    if (failedIds.size) {
      throw Error('Đã dừng xóa bước trên Bảng Tổng Hợp do lỗi ở file: ' + failures.join('; '));
    }
    sh.deleteColumn(col);
    danhLaiSoBuocTongHop_(sh, main.n - 1);
  } else {
    chenCotTrenTongHop_(sh, pos, desc, main.n);
  }

  SpreadsheetApp.flush();
  const updated = layoutTongHop_(sh);
  const idx = indexBlocks_(sh, updated, layRowMap_(), true);
  updateFinanceAfterStructure_(sh, updated, idx);
  saveRegistry_(layRegIds_(), Object.assign({}, layRowMap_(), idx.map));
  SpreadsheetApp.flush();

  if (add) {
    for (const t of plan.targets) {
      issues[t.id] = 'Đang thêm bước ' + pos + '.';
      saveIssues_(issues);
      try {
        khoaFileKhach_(t.sh, () => { chenCotTrenFileKhach_(t.sh, pos, desc, main.n); SpreadsheetApp.flush(); });
        checkCompatible_(updated, layoutKhach_(t.sh), t.name);
        delete issues[t.id];
        saveIssues_(issues);
        completed++;
      } catch (e) {
        issues[t.id] = msg_(e).slice(0, 240);
        saveIssues_(issues);
        failures.push(t.name + ': ' + msg_(e));
      }
    }
  }

  try { th23AfterMainStructureCore_(ss); }
  catch (e) { failures.push('Làm mới tài chính/định dạng/bộ lọc sau thay đổi: ' + msg_(e)); }
  return 'Đã ' + (add ? 'thêm' : 'bớt') + ' Bước ' + pos + ' trên Bảng Tổng Hợp; ' + completed + '/' + (plan.targets.length + plan.errors.length) + ' file liên kết thành công.' + (failures.length ? ' | Chưa đồng bộ: ' + failures.join('; ') : '');
}

function kiemTraVaMoKhoaCauTruc() {
  const ss = active_(), ui = SpreadsheetApp.getUi();
  if (ui.alert('KIỂM TRA FILE LỆCH', 'Bạn đã kiểm tra dữ liệu từng bước ở các file từng lỗi? Chỉ xóa dấu lỗi của file có cấu trúc khớp.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  return run_(ss, () => kiemTraCauTrucCore_(ss));
}

// [WEB] Phần xử lý tách khỏi hộp thoại để Web App dùng chung; logic giữ nguyên.
function kiemTraCauTrucCore_(ss) {
    th23NoPending_();
    const l = layoutTongHop_(sheet_(ss, CFG.shTongHop)), errors = [], issues = issues_();
    let ok = 0;
    for (const id of layDanhSachFileDongBo_(ss)) {
      let name = id;
      try {
        if (DriveApp.getFileById(id).isTrashed()) throw Error('File ở thùng rác.');
        const f = SpreadsheetApp.openById(id);
        name = f.getName();
        checkCompatible_(l, layoutKhach_(sheet_(f, CFG.shGocKhach)), name);
        delete issues[id];
        ok++;
      } catch (e) {
        errors.push(name + ': ' + msg_(e));
      }
    }
    saveIssues_(issues);
    return 'Cấu trúc khớp ' + ok + ' file.' + (errors.length ? ' | Còn lỗi: ' + errors.join('; ') : '');
}

// 8. Thu / mở nhóm
function lenhThuGonTatCa() { const ss = active_(); return run_(ss, () => anHienDongChiTiet_(true, ss)); }
function lenhMoRongTatCa() { const ss = active_(); return run_(ss, () => anHienDongChiTiet_(false, ss)); }

function anHienDongChiTiet_(hide, ss) { return th23GroupCore_(ss || active_(), hide); }

// 9. Reset test sạch
function lenhResetTestSach() {
  const ss = active_(), ui = SpreadsheetApp.getUi();
  if (ui.alert('LÀM SẠCH DỮ LIỆU TEST', 'XÓA toàn bộ dữ liệu từ hàng 4 trở xuống trên Tổng Hợp Tháng và bộ nhớ ID/lỗi test. Giữ Thư mục chung, File mẫu và hàng 1–3. Bạn đồng ý?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  return run_(ss, () => {
    th23NoPending_();
    const previousIds = layRegIds_();
    th23CheckConfigWrite_(ss, [], previousIds);
    th23BeforeResetCore_(ss);
    const sh = sheet_(ss, CFG.shTongHop), last = sh.getLastRow();
    if (last >= CFG.rowStartKH) {
      const n = last - CFG.rowStartKH + 1;
      sh.getRange(CFG.rowStartKH, 1, n, sh.getLastColumn()).clearContent();
      sh.getRange(CFG.rowStartKH, CFG.colKhach, n, 1).clearNote();
      sh.getRange(CFG.rowStartKH, 1, n, 1).shiftRowGroupDepth(-8);
      sh.showRows(CFG.rowStartKH, n);
    }
    SpreadsheetApp.flush();
    // Xóa đúng danh sách cấu hình đã xác minh trước khi bỏ bằng chứng registry.
    th23WriteConfig_(ss, [], {}, previousIds);
    props_().deleteProperty(CFG.keyRegIds);
    props_().deleteProperty(CFG.keyRowMap);
    props_().deleteProperty(CFG.keyIssues);
    return 'Đã làm sạch dữ liệu & bộ nhớ test. Giữ nguyên nguồn Drive; có thể chạy Quét khách hàng mới.';
  });
}

// Hàm tương thích tên cũ
function luuRegIds_(ids) {
  const ss = active_(), previousIds = layRegIds_(), names = cachedNames_(ss);
  th23NoPending_();
  th23CheckConfigWrite_(ss, ids, previousIds);
  saveRegistry_(ids, layRowMap_());
  th23WriteConfig_(ss, ids, names, previousIds);
}
function luuRowMap_(mapObj) { saveRegistry_(layRegIds_(), mapObj); }
function demSoBuoc_(shTh) { return layoutTongHop_(shTh).n; }
function xacDinhCacCotTongHop_(shTh, soBuoc) { const l = layoutTongHop_(shTh); if (soBuoc !== undefined && l.n !== soBuoc) throw Error('Số bước không khớp.'); return l; }
function danhLaiSoBuocTongHop_(shTh, n) { writeStepHeaders_(shTh, CFG.colBuoc1, CFG.rowHeader, n === undefined ? demSoBuoc_(shTh) : n); }
function danhLaiSoBuocKhach_(shGoc, n) {
  if (n === undefined) {
    const a = shGoc.getRange(3, CFG.gocColBuoc1, 1, shGoc.getLastColumn() - CFG.gocColBuoc1 + 1).getDisplayValues()[0];
    n = a.indexOf(CFG.mocHetQuyTrinh);
    if (n < 1) throw Error('Thiếu mốc kết thúc.');
  }
  writeStepHeaders_(shGoc, CFG.gocColBuoc1, 3, n);
}