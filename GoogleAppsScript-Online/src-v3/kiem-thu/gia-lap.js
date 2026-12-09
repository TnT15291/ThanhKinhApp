// Google Apps Script giả lập trong bộ nhớ, đủ cho Db.gs / Api.gs / domain chạy trong Node.
// Ô lưu như sheet định dạng '@': ghi gì đọc lại đúng thế (chuỗi).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');

class Range {
  constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nr; i++) {
      const row = this.sh.data[this.r - 1 + i] || [];
      out.push(Array.from({ length: this.nc }, (_, j) => (row[this.c - 1 + j] === undefined ? '' : row[this.c - 1 + j])));
    }
    return out;
  }
  getValue() { return this.getValues()[0][0]; }
  setValues(v) {
    if (v.length !== this.nr || v.some(r => r.length !== this.nc)) throw Error('setValues: sai kích thước ' + v.length + '×' + (v[0] || []).length + ' ≠ ' + this.nr + '×' + this.nc);
    this.sh.ghi++;
    v.forEach((row, i) => {
      const k = this.r - 1 + i;
      while (this.sh.data.length <= k) this.sh.data.push([]);
      row.forEach((x, j) => { this.sh.data[k][this.c - 1 + j] = x; });
    });
    return this;
  }
  setValue(x) { return this.setValues([[x]]); }
  setNumberFormat() { return this; } setFontWeight() { return this; } setBackground() { return this; }
}
class Sheet {
  constructor(name) { this.name = name; this.data = []; this.ghi = 0; }
  getName() { return this.name; }
  getLastRow() { for (let i = this.data.length - 1; i >= 0; i--) if ((this.data[i] || []).some(x => x !== '' && x !== undefined && x !== null)) return i + 1; return 0; }
  getLastColumn() { return this.data.reduce((m, r) => { for (let j = (r || []).length - 1; j >= 0; j--) if (r[j] !== '' && r[j] !== undefined) return Math.max(m, j + 1); return m; }, 0); }
  getRange(r, c, nr, nc) {
    if (typeof r === 'string') throw Error('Giả lập không hỗ trợ getRange("' + r + '")');
    if (r < 1 || c < 1 || (nr || 1) < 1 || (nc || 1) < 1) throw Error('getRange ngoài bảng: ' + [r, c, nr, nc]);
    return new Range(this, r, c, nr || 1, nc || 1);
  }
  appendRow(row) { this.getRange(this.getLastRow() + 1, 1, 1, row.length).setValues([row.map(x => (x instanceof Date ? x.toISOString() : x))]); }
  setFrozenRows() {}
}
class Spreadsheet {
  constructor(id) { this.id = id; this.sheets = []; }
  getId() { return this.id; }
  getName() { return 'Thành Kính – Dữ liệu V3 (giả lập)'; }
  getSheets() { return this.sheets.slice(); }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
  insertSheet(n) { if (this.getSheetByName(n)) throw Error('Đã có sheet ' + n); const s = new Sheet(n); this.sheets.push(s); return s; }
}

// Dựng môi trường: file Dữ liệu có đủ bảng (hàng tiêu đề theo v3Cot_), nạp domain + server.
function moTruong(opts) {
  opts = opts || {};
  const ss = new Spreadsheet('DATA');
  const cache = new Map();
  const env = { email: 'chu@gmail.com', khoaBan: false, uuid: 0, soBatchGet: 0, sheetsApi: opts.sheetsApi !== false, url: opts.url || 'https://script.google.com/macros/s/GIA_LAP/exec' };
  const cacheApi = {
    get: k => (cache.has(k) ? cache.get(k) : null), put: (k, v) => { if (String(v).length > 100000) throw Error('Giá trị bộ đệm quá 100KB'); cache.set(k, String(v)); }, remove: k => { cache.delete(k); },
    putAll: (m) => { Object.keys(m).forEach(k => cacheApi.put(k, m[k])); }, getAll: keys => { const o = {}; keys.forEach(k => { if (cache.has(k)) o[k] = cache.get(k); }); return o; }
  };
  // Sheets API v4 (batchGet): như Google, bỏ ô trống cuối hàng và hàng trống cuối bảng.
  const Sheets = { Spreadsheets: { Values: { batchGet: (id, req) => {
    env.soBatchGet++;
    return { valueRanges: req.ranges.map(r => {
      const ten = /^'?(.*?)'?!/.exec(r)[1], sh = ss.getSheetByName(ten);
      if (!sh) throw Error('Unable to parse range: ' + r);
      const rows = sh.data.slice(0, sh.getLastRow()).map(row => { const a = (row || []).map(x => (x === undefined ? '' : x)); while (a.length && a[a.length - 1] === '') a.pop(); return a; });
      return { range: r, values: rows };
    }) };
  } } } };
  const ctx = {
    console: { log() {}, error() {}, warn() {} },
    Session: { getActiveUser: () => ({ getEmail: () => env.email }), getEffectiveUser: () => ({ getEmail: () => 'chu@gmail.com' }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !env.khoaBan, waitLock() {}, releaseLock() {} }) },
    CacheService: { getScriptCache: () => cacheApi },
    ScriptApp: { getService: () => ({ getUrl: () => env.url }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {} },
    Utilities: {
      getUuid: () => (++env.uuid).toString(16).padStart(8, '0') + '-0000-4000-8000-000000000000',
      formatDate: (d, tz, f) => { if (f !== 'yy') throw Error('formatDate giả lập chỉ hỗ trợ yy'); return String(new Date(d.getTime() + 7 * 3600e3).getUTCFullYear() % 100).padStart(2, '0'); }
    }
  };
  if (env.sheetsApi) ctx.Sheets = Sheets;
  vm.createContext(ctx);
  const domain = fs.readdirSync(path.join(ROOT, 'domain')).filter(f => f.endsWith('.js'))
    .sort((a, b) => (a === 'chung.js' ? -1 : b === 'chung.js' ? 1 : a.localeCompare(b)));
  const server = fs.readdirSync(path.join(ROOT, 'server')).filter(f => f.endsWith('.gs')).sort();
  const code = domain.map(f => fs.readFileSync(path.join(ROOT, 'domain', f), 'utf8'))
    .concat(server.map(f => fs.readFileSync(path.join(ROOT, 'server', f), 'utf8'))).join('\n;\n');
  vm.runInContext(code, ctx, { filename: 'v3' });
  const g = name => vm.runInContext(name, ctx);
  if (!opts.khongBang) {
    const bang = g('Object.keys(V3_BANG)');
    bang.forEach(t => { const sh = ss.insertSheet(t); sh.getRange(1, 1, 1, g('v3Cot_')(t).length).setValues([g('v3Cot_')(t)]); });
  }
  return { ss, ctx, env, cache, g };
}

// Dữ liệu mẫu giống bản thiết kế
function gieoMau(D) {
  const g = D.g, ss = D.ss;
  g('v3GieoDanhMuc_')(ss);
  [['chu@gmail.com', 'quan_tri', 'Tân'], ['nv@gmail.com', 'nhan_vien', 'Tuấn'], ['xem@gmail.com', 'xem', ''], ['tho@gmail.com', 'tho', 'Phú']].forEach(([email, vaiTro, tenTho]) => g('dbThem_')(ss, 'NguoiDung', { id: email, email, vaiTro, tenTho }));
  const them = (id, ten, buoc, tt) => {
    g('dbThem_')(ss, 'CongTrinh', { id, tenKhach: ten, diaChi: 'Hưng Yên', trangThai: 'dang_lam', giaTri: tt ? tt.giaTri : null });
    buoc.forEach(([b, trangThai, ngay, nguoi]) => g('dbThem_')(ss, 'Buoc', { id: id + ':' + b, congTrinh: id, buoc: b, trangThai, ngay, nguoi }));
    ((tt && tt.thu) || []).forEach(x => g('dbThem_')(ss, 'ThanhToan', { congTrinh: id, soTien: x, ngay: '2026-12-01' }));
  };
  them('TK-26-031', 'Đồng Hải Phát', [['b01', 'Đã xong', '2026-11-20'], ['b02', 'Đã xong', '2026-11-22'], ['b03', 'Đã xong', '2026-11-29'], ['b04', 'Đã xong'], ['b05', 'Đã xong'], ['b06', 'Đang làm', '2026-12-07', 'Tuấn']], { giaTri: 78046340, thu: [30000000] });
  them('TK-26-028', 'Cô Hằng, Phố Nối', [['b01', 'Đã xong'], ['b02', 'Đã xong'], ['b03', 'Đã xong'], ['b04', 'Chưa làm', '2026-12-04', 'Tuấn']], { giaTri: 20000000, thu: [11800000] });
  them('TK-26-027', 'Chị Mai, Văn Lâm', [['b01', 'Đã xong'], ['b02', 'Đã xong'], ['b03', 'Đã xong'], ['b04', 'Đã xong'], ['b05', 'Đã xong'], ['b06', 'Đã xong'], ['b07', 'Sự cố', '2026-12-06', 'Hải, Hoàng']]);
  them('TK-26-033', 'Nhà chị Lan, Văn Giang', [['b01', 'Đã xong'], ['b02', 'Chưa làm', '2026-12-08', 'Phú']]);
  them('TK-26-020', 'Anh Sơn, Mỹ Hào', Array.from({ length: 11 }, (_, i) => ['b' + String(i + 1).padStart(2, '0'), 'Đã xong']), { giaTri: 9600000, thu: [9600000] });
  g('v3CauHinhGhi_')(ss, 'soThuTu_26', '33', '');
}

// Số đo Đồng HP (57 tấm + 2 phụ kiện, từ Bảng Chốt Báo Giá cũ) cho một công trình — dùng khi xem thử GĐ5.
function gieoDongHP(D, id) {
  const BG = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../src-v2/loi/kiem-thu/du-lieu/bao-gia-dong-hp.json'), 'utf8')).rows;
  const sd = { tang: [], phuKien: [], nghiemThu: {} };
  let tg = null, n = 0;
  for (let r = 13; r <= 71; r++) {
    const row = BG[r - 1];
    if (r >= 70) { sd.phuKien.push({ id: 'pk' + (r - 69), ten: String(row[2]).trim(), donVi: '', sl: row[5] }); continue; }
    if (r === 13 || (r < 55 && row[1])) { tg = { id: 'tg' + (sd.tang.length + 1), ten: row[1], kieuLap: 'lot_khung', tam: [] }; sd.tang.push(tg); }
    if (r === 55) { tg = { id: 'pb', ten: 'Phủ bì', kieuLap: 'phu_bi', tam: [] }; sd.tang.push(tg); }
    tg.tam.push({ id: 'a' + (++n), kyHieu: row[1], rong: row[2], cao: row[3], sl: row[5] });
  }
  const t = D.g('DomSoDo').tinh(sd);
  D.g('dbThem_')(D.ss, 'SoDo', { id, json: sd, tongTam: t.tongTam, tongM2: t.tongM2, soTang: t.soTang });
  D.g('dbGhi_')(D.ss, 'CongTrinh', id, { diaChi: 'Số 43, ngõ 548, Nguyễn Văn Cừ', loaiKinh: 'Kính 8.38 trà Thanh Đồng', loaiSap: 'Sập màu ghi bạc (sơn)', luuY: 'T7 có hộp 40 × 40 sơn 3 đoạn', giaTri: '' }, {}, 'xem thử');
  D.g('v3CauHinhGhi_')(D.ss, 'congTy', { ten: 'Công ty TNHH Kính Thành Tín PV', diaChi: 'Đại Hạnh - Yên Mỹ - Hưng Yên', dienThoai: '0969595923' }, '');
}


// GĐ9 · File khách cũ (V2) giả lập: files = { id: raw } (raw như DomChuyen.doc nhận: ten, goc, bg, nm, bb, tc).
// SpreadsheetApp.openById → các sheet có dữ liệu; DriveApp.getFolderById(x) → các file có id cùng 2 ký tự đầu với x.
function giaLapFileCu(D, files) {
  const tep = files instanceof Map ? files : new Map(Object.entries(files || {}));
  const S = { goc: 'Bảng Số Liệu Gốc', bg: 'Bảng Chốt Báo Giá Khách Hàng', nm: 'Bảng Đặt Hàng Nhà Máy', bb: 'Biên Bản', tc: 'Tài chính', tongHop: 'Tổng Hợp Tháng' };
  const sheet = (ten, m) => ({ getName: () => ten, getLastRow: () => m.length, getLastColumn: () => m.reduce((a, r) => Math.max(a, r.length), 0),
    getRange: (r, c, nr, nc) => ({ getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = (m[r - 1 + i] || [])[c - 1 + j]; return v === undefined ? '' : v; })) }) });
  D.ctx.SpreadsheetApp.openById = id => {
    const raw = tep.get(id); if (!raw) throw Error('Không tìm thấy file ' + id);
    const ds = Object.keys(S).filter(k => raw[k] && raw[k].length).map(k => sheet(S[k], raw[k]));
    return { getName: () => raw.ten, getSheets: () => ds, getSheetByName: n => ds.find(s => s.getName() === n) || null };
  };
  const lap = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
  D.ctx.DriveApp = {
    getFileById: id => { if (!tep.has(id)) throw Error('Không tìm thấy'); return { getName: () => tep.get(id).ten }; },
    getFolderById: id => ({ getFilesByType: () => lap([...tep.keys()].filter(k => k.startsWith(id.slice(0, 2))).map(k => ({ getId: () => k, getName: () => tep.get(k).ten }))) })
  };
  D.ctx.MimeType = { GOOGLE_SHEETS: 'application/vnd.google-apps.spreadsheet' };
  return tep;
}

module.exports = { moTruong, gieoMau, gieoDongHP, giaLapFileCu, Spreadsheet, Sheet };
