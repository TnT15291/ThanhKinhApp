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
      sleep: ms => { env.ngu = (env.ngu || 0) + ms; },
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

/**
 * GĐ12 · Drive giả: thư mục, tệp, tải từng phần (Drive resumable upload qua UrlFetchApp), ảnh nhỏ.
 * Tạo thư mục Hồ sơ gốc và ghi CauHinh thuMucHoSoId. Giữ DriveApp / UrlFetchApp giả có sẵn (file cũ GĐ9, Telegram) cho mã khác.
 * Trả dr = { tep, thuMuc, phien, chan: Set(email không có quyền ghi), hongPut: số lần PUT tới sẽ lỗi mạng, goc }.
 */
function giaLapDrive(D, opts) {
  opts = opts || {};
  const ctx = D.ctx, dr = { tep: new Map(), thuMuc: new Map(), phien: new Map(), chan: new Set(), hongPut: 0, so: 0, soPut: 0 };
  const ma = p => p + String(++dr.so).padStart(14, '0');
  const kiemQuyen = () => { if (dr.chan.has(D.env.email)) throw Error('Access denied: DriveApp.'); };
  const khongCo = () => Error('No item with the given ID could be found. Possibly because you have not edited this item or you do not have permission to access it.');
  const blob = (bytes, mime, ten) => ({ getBytes: () => bytes, getContentType: () => mime, getName: () => ten });
  if (!ctx.Utilities.base64Decode) {
    Object.assign(ctx.Utilities, {
      base64Decode: s => [...Buffer.from(String(s), 'base64')].map(b => (b > 127 ? b - 256 : b)),
      base64Encode: b => Buffer.from(b.map(x => x & 255)).toString('base64'),
      newBlob: blob
    });
  }
  function thuMuc(id) {
    const f = dr.thuMuc.get(id);
    if (!f) throw khongCo();
    // GĐ13f: chia sẻ (f.sua, f.xem: Set email; f.chu: email chủ) và thư mục chỉ được xem (f.chiXem: Set email không ghi được).
    const ds = k => [...(f[k] || [])].map(e => ({ getEmail: () => e }));
    const them = (k, e) => { (f[k] = f[k] || new Set()).add(String(e).toLowerCase()); (f.log = f.log || []).push(k + ':' + e); };
    const bo = (k, e) => { if (f[k]) f[k].delete(String(e).toLowerCase()); (f.log = f.log || []).push('bo_' + k + ':' + e); };
    const ghiDuoc = () => { kiemQuyen(); if (f.chiXem && f.chiXem.has(D.env.email)) throw Error('Access denied: DriveApp (chỉ được xem thư mục).'); };
    return {
      getId: () => id, getName: () => f.ten, setName: t => { ghiDuoc(); f.ten = t; }, isTrashed: () => !!f.rac, setTrashed: v => { f.rac = !!v; },
      getOwner: () => (f.chu || f.boi ? { getEmail: () => f.chu || f.boi } : null), getEditors: () => ds('sua'), getViewers: () => ds('xem'),
      addEditor: e => them('sua', e), addViewer: e => them('xem', e), removeEditor: e => bo('sua', e), removeViewer: e => bo('xem', e),
      createFolder: ten => { ghiDuoc(); const n = ma('FD'); dr.thuMuc.set(n, { ten, cha: id, boi: D.env.email }); return thuMuc(n); },
      createFile: b => { kiemQuyen(); const n = ma('FI'); dr.tep.set(n, { ten: b.getName(), mime: b.getContentType(), bytes: b.getBytes().slice(), cha: id, boi: D.env.email }); return tep(n); }
    };
  }
  function tep(id) {
    const t = dr.tep.get(id);
    if (!t) throw khongCo();
    return {
      getOwner: () => ({ getEmail: () => t.boi }),
      moveTo: f => { if (t.boi !== D.env.email) throw Error('Access denied: DriveApp.'); t.cha = f.getId(); },
      getId: () => id, getName: () => t.ten, setDescription: d => { t.moTa = d; },
      getMimeType: () => t.mime, getSize: () => t.bytes.length, getBlob: () => blob(t.bytes, t.mime, t.ten),
      setTrashed: v => { if (t.boi !== D.env.email && D.env.email !== 'chu@gmail.com') throw Error('Access denied: chỉ chủ tệp bỏ vào thùng rác được.'); t.rac = !!v; },
      getThumbnail: () => (/^image\//.test(t.mime) ? (opts.anhThat ? blob(t.bytes, t.mime, 'thumb') : blob(t.bytes.slice(0, 64), 'image/png', 'thumb.png')) : null)
    };
  }
  const cu = ctx.DriveApp || {};
  ctx.DriveApp = Object.assign({}, cu, {
    getFolderById: id => (dr.thuMuc.has(id) || !cu.getFolderById ? thuMuc(id) : cu.getFolderById(id)),
    getFileById: id => (dr.tep.has(id) || !cu.getFileById ? tep(id) : cu.getFileById(id))
  });
  ctx.ScriptApp = Object.assign({}, ctx.ScriptApp, { getOAuthToken: () => 'tok:' + D.env.email });
  const traLoi = (code, text, headers) => ({ getResponseCode: () => code, getContentText: () => text || '', getAllHeaders: () => headers || {}, getHeaders: () => headers || {} });
  const fetchCu = ctx.UrlFetchApp && ctx.UrlFetchApp.fetch;
  ctx.UrlFetchApp = { fetch: (url, o) => {
    o = o || {};
    const hd = o.headers || {};
    if (String(url).indexOf('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable') === 0) {
      if (hd.Authorization !== 'Bearer tok:' + D.env.email) return traLoi(401, '{"error":{"message":"Invalid Credentials"}}');
      const meta = JSON.parse(o.payload), cha = meta.parents && meta.parents[0];
      if (!dr.thuMuc.has(cha)) return traLoi(404, '{"error":{"message":"File not found: ' + cha + '"}}');
      if (dr.chan.has(D.env.email)) return traLoi(403, '{"error":{"message":"The user does not have sufficient permissions for this file."}}');
      const u = 'https://upload.gia-lap/phien/' + (++dr.so);
      dr.phien.set(u, { meta, mime: hd['X-Upload-Content-Type'], tong: Number(hd['X-Upload-Content-Length']), bytes: [], boi: D.env.email });
      return traLoi(200, '', { Location: u });
    }
    if (dr.kho && url === dr.kho.url) return dr.kho.nhan(o);
    // Kho ảnh (20/12/2026): đọc thông tin tệp / thư mục, tìm bản đã chép theo dấu "goc", chép tệp.
    const mTin = /^https:\/\/www\.googleapis\.com\/drive\/v3\/files(?:\/([^?\/]+))?(\/copy)?\?(fields=.*)$/.exec(String(url));
    if (mTin) {
      if (hd.Authorization !== 'Bearer tok:' + D.env.email) return traLoi(401, '{"error":{"message":"Invalid Credentials"}}');
      const q = new URLSearchParams(mTin[3]);
      if (!mTin[1]) {
        const m = /^appProperties has \{ key='goc' and value='([\w-]+)' \} and '([\w-]+)' in parents and trashed=false$/.exec(q.get('q'));
        if (!m) return traLoi(400, '{"error":{"message":"Invalid Value"}}');
        return traLoi(200, JSON.stringify({ files: [...dr.tep].filter(([, x]) => x.dau && x.dau.goc === m[1] && x.cha === m[2] && x.boi === D.env.email && !x.rac).map(([id]) => ({ id })) }));
      }
      const t = dr.tep.get(mTin[1]), x = t || dr.thuMuc.get(mTin[1]);
      if (!x || (mTin[2] && !t)) return traLoi(404, '{"error":{"message":"File not found"}}');
      if (mTin[2]) {
        const p = JSON.parse(o.payload), n = ma('FI');
        dr.tep.set(n, { ten: p.name, mime: t.mime, bytes: t.bytes.slice(), cha: p.parents[0], boi: D.env.email, moTa: p.description, dau: p.appProperties });
        dr.soChep = (dr.soChep || 0) + 1;
        return traLoi(200, JSON.stringify({ id: n }));
      }
      const du = { ownedByMe: (x.chu || x.boi) === D.env.email, parents: x.cha ? [x.cha] : undefined, name: x.ten, description: x.moTa, appProperties: x.dau }, ra = {};
      q.get('fields').split(',').forEach(k => { if (du[k] !== undefined) ra[k] = du[k]; });
      return traLoi(200, JSON.stringify(ra));
    }
    // Đọc một phần tệp gốc (alt=media + Range), như Drive API v3.
    const mTep = /^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/([^?]+)\?alt=media/.exec(String(url));
    if (mTep) {
      const t = dr.tep.get(mTep[1]), r = /^bytes=(\d+)-(\d+)$/.exec(hd.Range || '');
      if (hd.Authorization !== 'Bearer tok:' + D.env.email) return traLoi(401, '{"error":{"message":"Invalid Credentials"}}');
      if (!t || !r) return traLoi(404, '{"error":{"message":"File not found"}}');
      dr.soDoc = (dr.soDoc || 0) + 1;
      const b = t.bytes.slice(Number(r[1]), Number(r[2]) + 1);
      return Object.assign(traLoi(206, ''), { getBlob: () => blob(b, t.mime, t.ten) });
    }
    if (dr.phien.has(url) || String(url).indexOf('https://upload.gia-lap/') === 0) {
      dr.soPut++;
      if (dr.hongPut > 0) { dr.hongPut--; throw Error('Address unavailable: ' + url); }
      const ph = dr.phien.get(url);
      if (!ph) return traLoi(404, 'Not Found');
      if (hd.Authorization && hd.Authorization !== 'Bearer tok:' + ph.boi) return traLoi(403, '{"error":{"message":"Token của tài khoản khác"}}');
      if (o.followRedirects !== false) throw Error('Phải đặt followRedirects: false (Drive trả 308 cho phần chưa xong).');
      if (/^bytes \*\/\d+$/.test(hd['Content-Range'] || '')) return traLoi(308, '', ph.bytes.length ? { Range: 'bytes=0-' + (ph.bytes.length - 1) } : {});
      const m =/^bytes (\d+)-(\d+)\/(\d+)$/.exec(hd['Content-Range'] || '');
      if (!m || Number(m[3]) !== ph.tong || Number(m[1]) !== ph.bytes.length || Number(m[2]) - Number(m[1]) + 1 !== o.payload.length) return traLoi(400, 'Content-Range sai: ' + hd['Content-Range']);
      ph.bytes = ph.bytes.concat(o.payload);
      if (ph.bytes.length < ph.tong) return traLoi(308, '', { Range: 'bytes=0-' + (ph.bytes.length - 1) });
      const n = ma('FI');
      dr.tep.set(n, { ten: ph.meta.name, mime: ph.mime, bytes: ph.bytes, cha: ph.meta.parents[0], boi: ph.boi, moTa: ph.meta.description, dau: ph.meta.appProperties });
      dr.phien.delete(url);
      return traLoi(200, JSON.stringify({ id: n }));
    }
    if (fetchCu) return fetchCu(url, o);
    throw Error('UrlFetchApp giả không biết ' + url);
  } };
  // Kho ảnh: chạy đúng mã kho-anh/KhoAnh.gs bằng tài khoản email (dự án Apps Script riêng của chủ).
  dr.moKho = email => {
    const vm = require('vm'), props = {}, kho = { url: 'https://script.google.com/macros/s/KHOANH0000000/exec', hong: false, soGoi: 0, log: [] };
    const voi = fn => { const cu = D.env.email; D.env.email = email; try { return fn(); } finally { D.env.email = cu; } };
    const k = vm.createContext({
      console: { log: x => kho.log.push(x) }, DriveApp: Object.assign({}, ctx.DriveApp, { getRootFolder: () => ({ getName: () => 'My Drive' }) }), UrlFetchApp: ctx.UrlFetchApp, ScriptApp: ctx.ScriptApp,
      Utilities: { getUuid: () => require('crypto').randomUUID() }, Session: { getEffectiveUser: () => ({ getEmail: () => email }) },
      PropertiesService: { getScriptProperties: () => ({ getProperty: n => (n in props ? props[n] : null), setProperty: (n, v) => { props[n] = v; }, deleteProperty: n => { delete props[n]; } }) },
      ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => t }) }
    });
    vm.runInContext(require('fs').readFileSync(require('path').join(__dirname, '..', 'kho-anh', 'KhoAnh.gs'), 'utf8'), k);
    voi(() => k.caiDat());
    kho.khoa = props.KHOA;
    kho.nhan = o => { kho.soGoi++; return kho.hong ? traLoi(500, '<html>lỗi</html>') : traLoi(200, voi(() => k.doPost({ postData: { contents: o.payload } }))); };
    return (dr.kho = kho);
  };
  const goc = ma('FD');
  dr.thuMuc.set(goc, { ten: 'Hồ sơ V3' });
  dr.goc = goc;
  // Thư mục do người dùng tự tạo (GĐ13f: thư mục tổng). o = { chu, chiXem: [email] }.
  dr.taoThuMuc = (ten, o) => { const n = ma('FD'); dr.thuMuc.set(n, { ten, chu: (o && o.chu) || 'chu@gmail.com', chiXem: new Set((o && o.chiXem) || []) }); return n; };
  D.g('v3CauHinhGhi_')(D.ss, 'thuMucHoSoId', goc, 'Thư mục hồ sơ (giả lập)');
  return dr;
}

module.exports = { moTruong, gieoMau, gieoDongHP, giaLapFileCu, giaLapDrive, Spreadsheet, Sheet };
