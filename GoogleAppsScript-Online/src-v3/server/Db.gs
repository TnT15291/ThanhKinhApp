/**
 * THÀNH KÍNH V3 — Db: đọc/ghi các bảng của file Dữ liệu (KE-HOACH.md mục 3.1–3.3, DU-LIEU.md).
 *
 * - Ô lưu dạng chữ (định dạng '@'). Db đổi kiểu khi đọc/ghi theo V3_KIEU: số, đúng/sai, JSON.
 *   Ô trống của cột số đọc ra null ("chưa xác định"), khác với 0 (YC-073).
 * - Mọi lần ghi: giữ khóa script → đọc lại dòng → so version → ghi → tăng version → 1 dòng NhatKy.
 *   version khác: so TỪNG TRƯỜNG đang sửa với giá trị gốc người dùng đã thấy (dk.goc):
 *   người khác đã đổi đúng trường đó → báo xung đột (không ghi gì); đổi trường khác → gộp.
 * - Không xóa dòng: xóa = trangThai 'da_xoa' (khôi phục được).
 * Hàm đuôi K_ phải được gọi khi ĐÃ giữ khóa (trong dbGiaoDich_); hàm thường tự lấy khóa.
 */
const V3_KIEU = {
  so: ['version', 'giaTri', 'buocHienTai', 'soTien', 'tongTam', 'tongM2', 'soTang', 'thuTu', 'giaMacDinh', 'tong', 'phienBan', 'kichThuoc'],
  bool: ['suCo', 'tuDong', 'thuTien', 'an', 'daGui'],
  json: ['json', 'dieuChinh', 'anhChup', 'ketQua', 'xacNhan', 'donVatTu', 'truoc', 'sau']
};
const V3_O_TOI_DA = 45000; // một ô chứa tối đa 50.000 ký tự; quá mức này thì chia sang cột <tên>2 (vd json → json2)
const V3_KHONG_SUA = ['id', 'version', 'taoLuc', 'taoBoi', 'capNhatLuc', 'capNhatBoi'];

function dbKieu_(cot) {
  return V3_KIEU.so.indexOf(cot) >= 0 ? 'so' : V3_KIEU.bool.indexOf(cot) >= 0 ? 'bool' : V3_KIEU.json.indexOf(cot) >= 0 ? 'json' : 'chu';
}
// Số trong ô do Db ghi luôn dạng String(n) ("1.284" là một phẩy hai tám tư), nên đọc bằng Number, KHÔNG dùng DomChung.so
// (hàm đó dành cho chữ người dùng gõ, coi "1.284" là một nghìn hai trăm tám tư).
function dbSo_(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v === null || v === undefined ? '' : v).trim();
  return /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(s) ? Number(s) : null;
}
function dbDocO_(v, cot) {
  const k = dbKieu_(cot);
  if (k === 'so') return dbSo_(v);
  if (k === 'bool') return v === true || /^(true|1|x|có)$/i.test(String(v).trim());
  if (k === 'json') { if (v === '' || v === null || v === undefined) return null; try { return JSON.parse(String(v)); } catch (e) { return { _loiJson: String(v).slice(0, 200) }; } }
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : v.toISOString();
  return v === null || v === undefined ? '' : String(v);
}
function dbVietO_(v, cot) {
  const k = dbKieu_(cot);
  if (v === null || v === undefined) return '';
  if (k === 'so') { if (v === '') return ''; const n = dbSo_(v); if (n === null) throw Error('Cột ' + cot + ' cần số, nhận "' + v + '".'); return String(n); }
  if (k === 'bool') return v === true || v === 'TRUE' ? 'TRUE' : '';
  if (k === 'json') return JSON.stringify(v);
  return String(v);
}

// Bảng: sheet + tên cột (đọc từ hàng 1, nên chèn/đổi chỗ cột trong sheet không làm hỏng gì).
function dbBang_(ss, ten) {
  const sh = ss.getSheetByName(ten);
  if (!sh) throw Error('Thiếu bảng ' + ten + '. Chạy menu THÀNH KÍNH V3 → 1. Cài đặt.');
  const n = Math.max(sh.getLastColumn(), 1);
  const cot = sh.getRange(1, 1, 1, n).getValues()[0].map(String);
  const viTri = {};
  cot.forEach((c, i) => { if (c && viTri[c] === undefined) viTri[c] = i; });
  if (ten !== 'NhatKy' && ten !== 'CauHinh' && viTri.id === undefined) throw Error('Bảng ' + ten + ' thiếu cột id.');
  return { ten, sh, cot, viTri };
}
function dbTuDong_(b, row) {
  const o = {};
  b.cot.forEach((c, i) => { if (c) o[c] = dbDocO_(row[i], c); });
  // Ô JSON dài được chia sang cột <tên>2: ghép lại trước khi đọc.
  V3_KIEU.json.forEach(c => {
    const i = b.viTri[c], j = b.viTri[c + '2'];
    if (i !== undefined && j !== undefined && row[j] !== '' && row[j] !== null && row[j] !== undefined) {
      try { o[c] = JSON.parse(String(row[i]) + String(row[j])); } catch (e) { o[c] = { _loiJson: 'không ghép được ' + c + '/' + c + '2' }; }
    }
    if (j !== undefined) delete o[c + '2'];
  });
  return o;
}
function dbThanhDong_(b, o) {
  const row = b.cot.map(c => (c && o[c] !== undefined ? dbVietO_(o[c], c) : ''));
  V3_KIEU.json.forEach(c => {
    const i = b.viTri[c], j = b.viTri[c + '2'];
    if (i === undefined) return;
    const s = row[i];
    if (s.length <= V3_O_TOI_DA) { if (j !== undefined) row[j] = ''; return; }
    if (j === undefined || s.length > 2 * V3_O_TOI_DA) throw Error('Dữ liệu ' + c + ' quá dài (' + s.length + ' ký tự).');
    row[i] = s.slice(0, V3_O_TOI_DA); row[j] = s.slice(V3_O_TOI_DA);
  });
  return row;
}

// Đọc cả bảng → mảng bản ghi (mỗi bản ghi có _hang = số hàng trong sheet). opts.caDaXoa: lấy cả dòng đã xóa.
function dbDocBang_(ss, ten, opts) {
  const b = dbBang_(ss, ten), n = b.sh.getLastRow();
  if (n < 2) return [];
  const rows = b.sh.getRange(2, 1, n - 1, b.cot.length).getValues(), out = [];
  rows.forEach((r, i) => {
    if (r.every(v => v === '' || v === null)) return;
    const o = dbTuDong_(b, r);
    if (!(opts && opts.caDaXoa) && o.trangThai === 'da_xoa') return;
    o._hang = i + 2;
    out.push(o);
  });
  return out;
}
function dbHangCuaId_(b, id) {
  const n = b.sh.getLastRow();
  if (n < 2) return 0;
  const ids = b.sh.getRange(2, b.viTri.id + 1, n - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}
function dbTim_(ss, ten, id) {
  const b = dbBang_(ss, ten), hang = dbHangCuaId_(b, id);
  if (!hang) return null;
  const o = dbTuDong_(b, b.sh.getRange(hang, 1, 1, b.cot.length).getValues()[0]);
  o._hang = hang;
  return o;
}

function dbGiaoDich_(fn) { return v3Khoa_(fn, 10000); }
function dbBay_() { return new Date().toISOString(); }
function dbSach_(o) { const x = Object.assign({}, o); delete x._hang; return x; }
const dbGiong_ = (a, b, cot) => dbVietO_(a === undefined ? null : a, cot) === dbVietO_(b === undefined ? null : b, cot);

function dbNhatKyK_(ss, bang, id, hanhDong, truoc, sau, ghiChu) {
  const sh = ss.getSheetByName('NhatKy');
  if (!sh) throw Error('Thiếu bảng NhatKy.');
  const cat = v => (v === null || v === undefined ? '' : JSON.stringify(v).slice(0, V3_O_TOI_DA));
  sh.getRange(sh.getLastRow() + 1, 1, 1, 8).setValues([[dbBay_(), v3Email_(), bang, String(id), hanhDong, cat(truoc), cat(sau), ghiChu || '']]);
}

// Bộ đệm đọc (GĐ2) dùng khóa "v3:phien" để biết dữ liệu đã đổi. Mỗi lần ghi đổi khóa này.
function dbDaGhi_(ten) {
  try { const c = CacheService.getScriptCache(); c.put('v3:phien', String(Date.now()), 21600); if (ten === 'NguoiDung') c.remove('v3:nd'); } catch (e) { /* bộ đệm lỗi không chặn ghi */ }
}

/** Thêm bản ghi. Thiếu id thì tự tạo. Trả bản ghi đã lưu (version 1). */
function dbThemK_(ss, ten, banGhi, ghiChu) {
  const b = dbBang_(ss, ten), now = dbBay_(), by = v3Email_();
  const o = Object.assign({}, banGhi);
  Object.keys(o).forEach(k => { if (b.viTri[k] === undefined && k !== '_hang') throw Error('Bảng ' + ten + ' không có cột ' + k + '.'); });
  if (!o.id) o.id = ten.slice(0, 2).toUpperCase() + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  if (dbHangCuaId_(b, o.id)) throw Error(ten + ' đã có mã ' + o.id + '.');
  Object.assign(o, { version: 1, taoLuc: now, taoBoi: by, capNhatLuc: now, capNhatBoi: by });
  delete o._hang;
  const hang = b.sh.getLastRow() + 1;
  b.sh.getRange(hang, 1, 1, b.cot.length).setValues([dbThanhDong_(b, o)]);
  dbNhatKyK_(ss, ten, o.id, 'them', null, o, ghiChu);
  dbDaGhi_(ten);
  o._hang = hang;
  return o;
}

/**
 * Sửa bản ghi. thayDoi = {cột: giá trị mới}. dk = { version: version người dùng đang có, goc: {cột: giá trị lúc mở} }.
 * Trả { banGhi, version, gop: true nếu đã gộp với thay đổi của người khác, khongDoi: true nếu không có gì khác }.
 * Xung đột: ném lỗi có .ma = 'XUNG_DOT' và .chiTiet = [{truong, cuaBan, hienTai, boi, luc}].
 */
function dbGhiK_(ss, ten, id, thayDoi, dk, ghiChu) {
  const b = dbBang_(ss, ten), hang = dbHangCuaId_(b, id);
  if (!hang) throw Error('Không thấy ' + ten + ' ' + id + ' (có thể đã bị xóa).');
  const cur = dbTuDong_(b, b.sh.getRange(hang, 1, 1, b.cot.length).getValues()[0]);
  const td = Object.assign({}, thayDoi);
  Object.keys(td).forEach(k => {
    if (V3_KHONG_SUA.indexOf(k) >= 0) throw Error('Không được sửa trực tiếp cột ' + k + '.');
    if (b.viTri[k] === undefined) throw Error('Bảng ' + ten + ' không có cột ' + k + '.');
  });
  dk = dk || {};
  let gop = false;
  if (dk.version !== undefined && dk.version !== null && Number(dk.version) !== Number(cur.version)) {
    const goc = dk.goc || {}, xd = [];
    Object.keys(td).forEach(k => {
      if (dbGiong_(cur[k], td[k], k)) return; // người khác đã sửa giống hệt
      if (!Object.prototype.hasOwnProperty.call(goc, k) || !dbGiong_(cur[k], goc[k], k)) xd.push({ truong: k, cuaBan: td[k], hienTai: cur[k], boi: cur.capNhatBoi, luc: cur.capNhatLuc });
    });
    if (xd.length) {
      const e = Error('Người khác (' + (cur.capNhatBoi || '?') + ') vừa sửa ' + xd.map(x => x.truong).join(', ') + '. Tải lại để xem bản mới rồi sửa lại.');
      e.ma = 'XUNG_DOT'; e.chiTiet = xd; e.banGhi = dbSach_(cur);
      throw e;
    }
    gop = true;
  }
  const doi = Object.keys(td).filter(k => !dbGiong_(cur[k], td[k], k));
  if (!doi.length) return { banGhi: cur, version: cur.version, gop, khongDoi: true };
  // Hồ sơ & lịch sử (HoSo.gs): lần ghi đầu của một đợt sửa → chụp bản đang có thành một phiên bản. dk.khongChup: nơi gọi tự chụp.
  if (!dk.khongChup && typeof v3PbTuChupK_ === 'function') v3PbTuChupK_(ss, ten, cur, doi);
  const truoc = {}, sau = {};
  doi.forEach(k => { truoc[k] = cur[k] === undefined ? null : cur[k]; sau[k] = td[k]; });
  const moi = Object.assign({}, cur, sau, { version: (Number(cur.version) || 0) + 1, capNhatLuc: dbBay_(), capNhatBoi: v3Email_() });
  b.sh.getRange(hang, 1, 1, b.cot.length).setValues([dbThanhDong_(b, moi)]);
  // dk.nhatKy = {truoc, sau}: ghi nội dung riêng vào nhật ký (vd số đo: chỉ ghi các thao tác, không ghi cả bảng JSON).
  if (dk.nhatKy) dbNhatKyK_(ss, ten, id, 'sua', dk.nhatKy.truoc === undefined ? null : dk.nhatKy.truoc, dk.nhatKy.sau, ghiChu);
  else dbNhatKyK_(ss, ten, id, sau.trangThai === 'da_xoa' ? 'xoa' : 'sua', truoc, sau, ghiChu);
  dbDaGhi_(ten);
  moi._hang = hang;
  return { banGhi: moi, version: moi.version, gop };
}

function dbXoaK_(ss, ten, id, dk, ghiChu) {
  if (dbBang_(ss, ten).viTri.trangThai === undefined) throw Error('Bảng ' + ten + ' không xóa mềm được (thiếu cột trangThai).');
  return dbGhiK_(ss, ten, id, { trangThai: 'da_xoa' }, dk, ghiChu || 'xóa');
}

// Cấp mã công trình kế tiếp: CauHinh soThuTu_<yy> tăng 1. Gọi trong khóa.
function dbMaCongTrinhK_(ss, ngay) {
  const yy = Utilities.formatDate(ngay || new Date(), 'Asia/Ho_Chi_Minh', 'yy');
  const khoa = 'soThuTu_' + yy, ch = v3CauHinhDoc_(ss);
  let n = (Number(ch[khoa]) || 0) + 1;
  const b = dbBang_(ss, 'CongTrinh');
  while (dbHangCuaId_(b, DomChung.maCongTrinh(yy, n))) n++; // phòng khi bộ đếm bị sửa tay lùi lại
  v3CauHinhGhi_(ss, khoa, String(n), 'Bộ đếm mã công trình năm 20' + yy);
  return DomChung.maCongTrinh(yy, n);
}

/**
 * Thêm nhiều bản ghi vào MỘT bảng bằng một lần ghi (GĐ9 chuyển dữ liệu cũ: một khách có tới vài chục dòng Buoc/ThanhToan).
 * Như dbThemK_ từng dòng: kiểm tên cột, cấp id, không trùng id, mỗi bản ghi một dòng NhatKy (ghi gộp một lần). Gọi trong khóa.
 */
function dbThemNhieuK_(ss, ten, ds, ghiChu) {
  if (!ds || !ds.length) return [];
  const b = dbBang_(ss, ten), now = dbBay_(), by = v3Email_(), n = b.sh.getLastRow();
  const daCo = new Set(n >= 2 ? b.sh.getRange(2, b.viTri.id + 1, n - 1, 1).getValues().map(r => String(r[0])) : []);
  const out = ds.map(banGhi => {
    const o = Object.assign({}, banGhi);
    Object.keys(o).forEach(k => { if (b.viTri[k] === undefined && k !== '_hang') throw Error('Bảng ' + ten + ' không có cột ' + k + '.'); });
    if (!o.id) o.id = ten.slice(0, 2).toUpperCase() + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    if (daCo.has(String(o.id))) throw Error(ten + ' đã có mã ' + o.id + '.');
    daCo.add(String(o.id));
    Object.assign(o, { version: 1, taoLuc: now, taoBoi: by, capNhatLuc: now, capNhatBoi: by });
    delete o._hang;
    return o;
  });
  const hang = n + 1;
  b.sh.getRange(hang, 1, out.length, b.cot.length).setValues(out.map(o => dbThanhDong_(b, o)));
  const nk = ss.getSheetByName('NhatKy');
  if (!nk) throw Error('Thiếu bảng NhatKy.');
  const cat = v => JSON.stringify(v).slice(0, V3_O_TOI_DA);
  nk.getRange(nk.getLastRow() + 1, 1, out.length, 8).setValues(out.map(o => [now, by, ten, String(o.id), 'them', '', cat(o), ghiChu || '']));
  dbDaGhi_(ten);
  out.forEach((o, i) => { o._hang = hang + i; });
  return out;
}

// Bản tự lấy khóa, dùng khi chỉ có một thao tác.
function dbThem_(ss, ten, banGhi, ghiChu) { return dbGiaoDich_(() => dbThemK_(ss, ten, banGhi, ghiChu)); }
function dbGhi_(ss, ten, id, thayDoi, dk, ghiChu) { return dbGiaoDich_(() => dbGhiK_(ss, ten, id, thayDoi, dk, ghiChu)); }
function dbXoa_(ss, ten, id, dk, ghiChu) { return dbGiaoDich_(() => dbXoaK_(ss, ten, id, dk, ghiChu)); }

/**
 * Đọc nhiều bảng trong MỘT lần gọi Sheets API (batchGet; GĐ0 đo: 0,46 giây cho 3 bảng × 2.000 dòng, SpreadsheetApp mất 3,4 giây).
 * Không có dịch vụ Sheets (giả lập, hoặc bị tắt) thì đọc từng bảng bằng SpreadsheetApp. Trả { tên bảng: [bản ghi] }.
 */
function dbDocNhieu_(ss, tenList, opts) {
  const out = {};
  if (typeof Sheets === 'undefined' || !Sheets.Spreadsheets || !Sheets.Spreadsheets.Values) {
    tenList.forEach(t => { out[t] = dbDocBang_(ss, t, opts); });
    return out;
  }
  const res = Sheets.Spreadsheets.Values.batchGet(ss.getId(), { ranges: tenList.map(t => "'" + t + "'!A1:ZZ"), valueRenderOption: 'UNFORMATTED_VALUE' });
  (res.valueRanges || []).forEach((vr, k) => {
    const ten = tenList[k], rows = vr.values || [];
    const cot = (rows[0] || []).map(String), viTri = {};
    cot.forEach((c, i) => { if (c && viTri[c] === undefined) viTri[c] = i; });
    const b = { ten, cot, viTri }, ds = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] || [];
      if (!r.some(v => v !== '' && v !== null && v !== undefined)) continue;
      const o = dbTuDong_(b, cot.map((_, j) => (r[j] === undefined ? '' : r[j])));
      if (!(opts && opts.caDaXoa) && o.trangThai === 'da_xoa') continue;
      o._hang = i + 1;
      ds.push(o);
    }
    out[ten] = ds;
  });
  return out;
}

// ---------- Bộ đệm chia mảnh (CacheService: mỗi khóa < 100KB) ----------
const V3_MANH = 90000;
function dbDemDat_(khoa, obj, giay) {
  try {
    const c = CacheService.getScriptCache(), s = JSON.stringify(obj), n = Math.ceil(s.length / V3_MANH) || 1, m = {};
    for (let i = 0; i < n; i++) m[khoa + ':' + i] = s.slice(i * V3_MANH, (i + 1) * V3_MANH);
    m[khoa] = String(n);
    c.putAll(m, giay || 600);
  } catch (e) { /* đầy bộ đệm thì thôi, lần sau đọc lại từ sheet */ }
}
function dbDemLay_(khoa) {
  try {
    const c = CacheService.getScriptCache(), n = Number(c.get(khoa));
    if (!n) return null;
    const keys = []; for (let i = 0; i < n; i++) keys.push(khoa + ':' + i);
    const m = c.getAll(keys), parts = keys.map(k => m[k]);
    if (parts.some(p => p === null || p === undefined)) return null;
    return JSON.parse(parts.join(''));
  } catch (e) { return null; }
}
// Mã phiên dữ liệu hiện tại: đổi mỗi lần ghi (dbDaGhi_). Trình duyệt gửi lại mã đã có để khỏi tải lại khi không có gì mới.
function dbPhien_() {
  try {
    const c = CacheService.getScriptCache();
    let p = c.get('v3:phien');
    if (!p) { p = String(Date.now()); c.put('v3:phien', p, 21600); }
    return p;
  } catch (e) { return String(Date.now()); }
}
