// Kiểm thử TÍNH VẬT TƯ (thư viện TKLoi: loi/VatTu.gs) với báo giá thật Đồng Hải Phát.
//  1. Số liệu theo bản bàn giao MS-1.1: 57 tấm, 108,671188 m², 42 lọt khung → 168 đoạn 253.620 mm, cận dưới 43 cây.
//  2. Thư viện cho 3 sheet GIỐNG bản VatTu.gs chạy trong file (git HEAD:file-mau/VatTu.gs) trên cùng lựa chọn.
//  3. Xác nhận từ Web ghi vào cột E Kiểm Tra Vật Tư; xung đột không ghi; số sửa tay ở Đơn được giữ.
//  4. Ba cửa: Web api('vatTuTinh'/'vatTu'), menu (vỏ file-mau/VatTu.gs), tab điện thoại – cùng kết quả.
// Chạy: node src-v2/loi/kiem-thu/run-vattu.js
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), cp = require('child_process');
const { makeEnv } = require('./mock');
const SRC = path.resolve(__dirname, '../..');
const read = f => fs.readFileSync(f, 'utf8'), NL = String.fromCharCode(10);
const BG = 'Bảng Chốt Báo Giá Khách Hàng', KT = 'Kiểm Tra Vật Tư', DON = 'Đơn Đặt Vật Tư', CAT = 'Cắt Sập';
const DATA = JSON.parse(read(path.join(__dirname, 'du-lieu/bao-gia-dong-hp.json')));

let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log('FAIL: ' + msg); } };

// ---- Môi trường: mock chung + các lệnh định dạng mà VatTu.gs dùng ----
function fixture() {
  const cells = [];
  DATA.rows.forEach((r, i) => r.forEach((v, j) => { if (v !== '') cells.push([i + 1, j + 1, v]); }));
  const merges = DATA.merges.map(m => ({ r1: m[0], c1: m[1], r2: m[2], c2: m[3] }));
  return { sheets: [{ name: 'Bảng Số Liệu Gốc', id: 1000, cells: [[1, 1, 'GỐC']], merges: [] }, { name: BG, id: 1002, cells, merges },
    { name: 'Thao tác điện thoại', id: 2000, cells: [[1, 1, 'THÊM / XÓA HÀNG ĐỒNG BỘ'], [6, 2, false]], merges: [] }] };
}
function env() {
  const ui = { log: [], queue: [], lockBusy: false, noUi: false, next() { return undefined; } };
  const e = makeEnv(fixture(), ui);
  const R = e.Range.prototype, Sh = e.ss.sheets[0].constructor.prototype;
  const noop = function () { return this; };
  ['setBackgrounds', 'setFontColors', 'setFontWeights', 'setWraps', 'setVerticalAlignment', 'setFontSize', 'clearDataValidations'].forEach(k => { R[k] = noop; });
  R.setDataValidations = function (a) { this.each((r, c, i, j) => { this.sh.cell(r, c).dv = a[i][j]; }); return this; };
  R.clear = function () { this.each((r, c) => { const x = this.sh.cell(r, c); x.v = ''; x.f = ''; x.dv = null; }); return this; };
  Sh.hideColumns = function (c, n) { this.hiddenCols = (this.hiddenCols || []).concat([c + ':' + (n || 1)]); };
  Sh.insertRowsAfter = function () {};
  const SS = e.ctx.SpreadsheetApp.getActiveSpreadsheet();
  SS.getSpreadsheetLocale = () => 'vi_VN';
  SS.getSheets = () => e.ss.sheets;
  const dv = e.ctx.SpreadsheetApp.newDataValidation;
  e.ctx.SpreadsheetApp.newDataValidation = () => { const v = dv(); v.requireNumberBetween = () => v; return v; };
  e.ctx.Utilities = { formatDate: () => '07/12/2026 09:00', getUuid: () => 'u', sleep() {} };
  e.ctx.console = { log() {}, error() {}, warn: m => console.log('warn: ' + m) };
  e.SS = SS;
  return e;
}
function loadLib(e) {
  const sp = new Map();
  const ctx = vm.createContext(Object.assign({}, e.ctx, {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => sp.has(k) ? sp.get(k) : null, setProperty: (k, v) => { sp.set(k, String(v)); }, deleteProperty: k => { sp.delete(k); } }),
      getDocumentProperties: () => { throw new Error('THƯ VIỆN KHÔNG ĐƯỢC DÙNG Document Properties'); } },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) } }));
  vm.runInContext(['LoiHang.gs', 'LoiDienThoai.gs', 'VatTu.gs'].map(f => read(SRC + '/loi/' + f)).join(';' + NL), ctx, { filename: 'TKLoi' });
  const api = {};
  vm.runInContext('Object.keys(this)', ctx).filter(k => typeof ctx[k] === 'function' && !/_$/.test(k)).forEach(k => { api[k] = ctx[k]; });
  return { api, ctx };
}
const sheetVals = (e, name) => { const sh = e.sheet(name); return sh ? sh.rows.map(r => r.map(x => x.f || x.v)) : null; };
const findRow = (e, name, col, re) => { const sh = e.sheet(name); for (let r = 1; r <= sh.rows.length; r++) if (re.test(String(sh.peek(r, col).v))) return r; return 0; };
const ktRow = (e, key) => findRow(e, KT, 12, new RegExp('^' + key.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&') + '$'));
// Dùng lại môi trường cho bộ thử giao diện (require từ file khác thì không chạy các kiểm tra bên dưới).
module.exports = { env, loadLib, SRC };
if (require.main !== module) return;

// ===== 1. Đọc báo giá + xếp cắt (hàm thuần) theo số liệu bàn giao =====
{
  const e = env(), L = loadLib(e).ctx;
  const q = L.vtDocBaoGia_(e.SS);
  ok(q.kinh.length === 57, 'số dòng kính = 57, được ' + q.kinh.length);
  ok(q.congM2 === 108.671188, 'cộng m² = 108,671188, được ' + q.congM2);
  ok(q.vInox === 14, 'V inox 14 cây, được ' + q.vInox);
  ok(q.boQua.length === 1 && /Sơn sập/.test(q.boQua[0].text), 'Sơn sập là giá bán, không tính vật tư');
  ok(q.loi.length === 0, 'không có lỗi đọc: ' + JSON.stringify(q.loi));
  ok(q.phatSinh.some(p => /Hộp 40/.test(p.ten) && p.sl === 3), 'Hộp 40×40 3 đoạn từ Lưu ý hàng 10');
  const kq = L.vtTinh_(q, {});
  ok(kq.dem.lot === 42 && kq.dem.tr === 7 && kq.dem.chua === 8, 'phân loại 42 lọt / 7 Tr / 8 chưa (M): ' + JSON.stringify(kq.dem));
  ok(kq.pieces.length === 168, '168 đoạn sập, được ' + kq.pieces.length);
  const plan = L.vtToiUuCat_(kq.pieces, 5950, 4000);
  ok(plan.total === 253620, 'tổng 253.620 mm, được ' + plan.total);
  ok(plan.lb === 43, 'cận dưới 43 cây, được ' + plan.lb);
  ok(plan.bars.length === 44, 'xếp 44 cây (bản mẫu bàn giao 44), được ' + plan.bars.length);
  ok(plan.bars.every(b => b.pieces.reduce((s, p) => s + p.len, 0) <= 5950), 'mọi cây ≤ 5.950 mm');
  ok(kq.keo === 22, 'keo CEIL(108,671188/5) = 22, được ' + kq.keo);
  ok(kq.chan.some(c => /MS-04/.test(c.noiDung)), 'sập "(sơn)" → chặn MS-04');
}

// ===== 2. Thư viện == bản chạy trong file (git HEAD) =====
const XN = { 'LOAI:M': 'Bỏ qua (không tính vật tư)', KEP: 0, KIEU_SAP: 'Màu có sẵn', MAU_SAP: 'Ghi bạc' };
for (let k = 1; k <= 7; k++) XN['VAI:Tr' + k + '#1'] = k % 2 ? 'Sườn' : 'Trán';
XN['PS:hop 40×40 (son)'] = 'Đặt theo báo giá';
let oldSrc = '';
try { oldSrc = cp.execSync('git show HEAD:GoogleAppsScript-Online/src-v2/file-mau/VatTu.gs', { cwd: SRC, encoding: 'utf8' }); } catch (err) { console.log('(bỏ qua so với bản cũ: ' + err.message.split(NL)[0] + ')'); }
if (/function vtTinh_/.test(oldSrc)) {
  const run = (mk) => {
    const e = env(); const f = mk(e);
    f(); // lần 1: tạo sheet, mục chờ xác nhận
    const sh = e.sheet(KT); // điền tay cột E
    Object.keys(XN).forEach(key => { const r = ktRow(e, key); if (r) sh.cell(r, 5).v = XN[key]; else console.log('thiếu mục ' + key); });
    const d = e.sheet(DON), r = findRow(e, DON, 12, /^SAP$/); d.cell(r, 9).v = 85000; d.cell(r, 11).v = 'NCC A';
    f(); // lần 2: theo lựa chọn
    return e;
  };
  const eOld = run(e => { const c = vm.createContext(Object.assign({}, e.ctx, { khoa_: fn => fn() })); vm.runInContext(oldSrc, c); return () => c.vtChay_(e.SS); });
  const eNew = run(e => { const L = loadLib(e).api; return () => L.tinhVatTu(e.SS); });
  for (const n of [KT, DON, CAT]) {
    const a = sheetVals(eOld, n), b = sheetVals(eNew, n);
    if (n === KT) { a[4] = b[4] = ['(dòng hướng dẫn)']; } // chỉ khác câu hướng dẫn (thêm Web App)
    ok(JSON.stringify(a) === JSON.stringify(b), 'sheet ' + n + ' giống bản trong file');
  }
  ok(/ĐỦ DỮ LIỆU/.test(eNew.sheet(DON).peek(7, 1).v), 'đủ lựa chọn → Đơn ghi ĐỦ DỮ LIỆU: ' + eNew.sheet(DON).peek(7, 1).v);
}

// ===== 3. Xác nhận từ Web, chống ghi đè, giữ số sửa tay =====
{
  const e = env(), L = loadLib(e).api;
  const k1 = L.tinhVatTu(e.SS);
  ok(k1.chan > 0 && k1.sheet === KT && !k1.chinhThuc, 'lần đầu: dự thảo, mở Kiểm Tra');
  ok(JSON.stringify(L.docVatTu(e.SS)) === JSON.stringify(Object.assign({}, k1, { chan: undefined, sheet: undefined })), 'docVatTu = bản tóm tắt vừa tính');
  const muc = k1.muc.filter(m => m.key);
  ok(muc.some(m => m.key === 'LOAI:M' && m.tt === 'CHỜ XÁC NHẬN'), 'nhóm M chờ xác nhận');
  ok(muc.some(m => m.key === 'KEP' && m.so), 'KEP là ô số');
  ok(k1.don.some(d => d.ten === 'Sập nhôm' && d.can === 44 && d.dat === '44'), 'đơn: sập 44 cây');
  ok(k1.cat.reduce((s, g) => s + g.n, 0) === 44, 'nhóm cắt cộng đủ 44 cây');
  // Xung đột: Web tưởng KEP đang trống nhưng trên sheet đã có người điền 5.
  e.sheet(KT).cell(ktRow(e, 'KEP'), 5).v = 5;
  let err = '';
  const truoc = JSON.stringify(sheetVals(e, KT));
  try { L.tinhVatTu(e.SS, { xacNhan: { KEP: '2' }, cu: { KEP: '' } }); } catch (x) { err = x.message; }
  ok(/^XUNG ĐỘT/.test(err), 'lệch cột E → XUNG ĐỘT: ' + err);
  ok(JSON.stringify(sheetVals(e, KT)) === truoc, 'xung đột không ghi gì');
  // Sai kiểu
  err = ''; try { L.tinhVatTu(e.SS, { xacNhan: { KEP: 'abc' } }); } catch (x) { err = x.message; } ok(/Số kẹp/.test(err), 'KEP chữ bị từ chối');
  err = ''; try { L.tinhVatTu(e.SS, { xacNhan: { 'XYZ': '1' } }); } catch (x) { err = x.message; } ok(/không hợp lệ/.test(err), 'khóa lạ bị từ chối');
  // Sửa tay ở Đơn: SL đặt sập 50, đơn giá 85.000
  const d = e.sheet(DON), r = findRow(e, DON, 12, /^SAP$/); d.cell(r, 8).v = 50; d.cell(r, 9).v = 85000;
  const web = Object.assign({}, XN, { KEP: '5', 'VAI:Tr2#1': '' }); // '' = bỏ chọn
  const cu = {}; Object.keys(web).forEach(k => { const m = muc.find(x => x.key === k); cu[k] = k === 'KEP' ? '5' : m ? m.chon : ''; });
  const k2 = L.tinhVatTu(e.SS, { xacNhan: web, cu });
  ok(e.sheet(KT).peek(ktRow(e, 'LOAI:M'), 5).v === 'Bỏ qua (không tính vật tư)', 'lựa chọn Web ghi vào cột E');
  ok(e.sheet(KT).peek(ktRow(e, 'KEP'), 5).v === 5, 'KEP ghi dạng số');
  ok(e.sheet(KT).peek(ktRow(e, 'VAI:Tr2#1'), 5).v === '', 'bỏ chọn → cột E trống');
  ok(k2.muc.find(m => m.key === 'VAI:Tr2#1').tt === 'CHỜ XÁC NHẬN', 'bỏ chọn vai trò → lại chờ xác nhận');
  ok(k2.chanDs.length === 1, 'chỉ còn 1 mục chặn (Tr2): ' + JSON.stringify(k2.chanDs));
  const sap = k2.don.find(d => d.ten === 'Sập nhôm');
  ok(sap.dat === '50' && sap.gia === 85000 && sap.tien === 4250000, 'giữ SL đặt sửa tay + thành tiền: ' + JSON.stringify(sap));
  ok(/^=IF\(OR\(H\d+="";I\d+=""\);"";H\d+\*I\d+\)$/.test(d.peek(r, 10).f || d.peek(r, 10).v), 'công thức Thành tiền dùng ";" (vi_VN): ' + d.peek(r, 10).v);
  const k3 = L.tinhVatTu(e.SS, { xacNhan: { 'VAI:Tr2#1': 'Trán' }, cu: { 'VAI:Tr2#1': '' } });
  ok(k3.chinhThuc && k3.chan === 0 && k3.sheet === DON, 'đủ xác nhận → chính thức, mở Đơn');
  ok(k3.tong.cay === 44 && k3.tong.keo === 21, 'sập 44 cây, keo bỏ nhóm M: ' + k3.tong.keo);
  ok(JSON.stringify(k3).length < 45000, 'bản tóm tắt vừa 1 ô bộ nhớ: ' + JSON.stringify(k3).length);
}

// ===== 4. Ba cửa: menu (vỏ), điện thoại, Web =====
{
  // Menu: vỏ file-mau (Mã.gs + DieuKhienDienThoai_BoSung.gs + VatTu.gs) gọi TKLoi
  const e = env(), lib = loadLib(e);
  const vo = vm.createContext(Object.assign({}, e.ctx, { TKLoi: lib.api }));
  vm.runInContext(['Mã.gs', 'DieuKhienDienThoai_BoSung.gs', 'VatTu.gs'].map(f => read(SRC + '/file-mau/' + f)).join(';' + NL), vo, { filename: 'vo' });
  vo.vtTinhVatTu();
  ok(e.ss.toasts.some(t => /DỰ THẢO/.test(t)), 'menu: toast kết quả: ' + e.ss.toasts.join(' | '));
  ok(e.ss.active && e.ss.active.name === KT, 'menu: mở sheet Kiểm Tra Vật Tư');
  ok(!!lib.api.docVatTu(e.SS), 'menu: có bản tóm tắt cho Web');
  // Điện thoại: B2 = Tính vật tư, tích B6 (vỏ cũ đưa vatTu: null cũng chạy)
  const tab = e.sheet('Thao tác điện thoại'); tab.cell(2, 2).v = 'Tính vật tư'; tab.cell(6, 2).v = true;
  const ev = { value: 'TRUE', range: tab.getRange('B6') };
  lib.api.dienThoaiNhanLenh(ev, { layCu: () => ({}), vatTu: null });
  ok(/^DỰ THẢO – còn \d+ mục chặn/.test(tab.peek(7, 2).v), 'điện thoại: B7 = ' + tab.peek(7, 2).v);
  ok(tab.peek(6, 2).v === false, 'điện thoại: bỏ tích B6');
}
{
  // Web: qua đúng cửa api() của Bảng Tổng Hợp V2
  const e = env(), lib = loadLib(e), audit = [];
  const WEBF = ['Mã.gs', '4QuanLyKhachHangMoRong.gs', 'WebData.gs', 'WebApi.gs', 'WebSoDo.gs', 'WebVatTu.gs'].map(f => SRC + '/bang-tong-hop/' + f);
  const mk = role => {
    const ctx = vm.createContext(Object.assign({}, e.ctx, { TKLoi: lib.api, DriveApp: { getFileById: () => ({ isTrashed: () => false }) },
      Session: { getActiveUser: () => ({ getEmail: () => 'nv@vd.vn' }), getEffectiveUser: () => ({ getEmail: () => 'nv@vd.vn' }), getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' } }));
    vm.runInContext(WEBF.map(read).join(';' + NL), ctx, { filename: 'web' });
    Object.assign(ctx, { webEmail_: () => 'nv@vd.vn', webRole_: () => role, webSs_: () => ({ id: 'MASTER' }), layRegIds_: () => ['FILE_KHACH_THU_01'],
      issues_: () => ({}), th23NoPending_: () => {}, webAudit_: (ss, email, action, detail, result) => { audit.push({ action, detail, result }); } });
    return (action, p) => JSON.parse(ctx.api(action, JSON.stringify(Object.assign({ id: 'FILE_KHACH_THU_01' }, p || {}))));
  };
  const viewer = mk('viewer'), staff = mk('staff');
  let r = viewer('vatTu');
  ok(r.ok && r.data.kq === null && r.data.coBaoGia === true, 'web xem: chưa tính → kq null: ' + JSON.stringify(r).slice(0, 200));
  r = viewer('vatTuTinh', {});
  ok(!r.ok && /Nhân viên/.test(r.message), 'web: quyền Xem không tính được: ' + r.message);
  r = staff('vatTuTinh', {});
  ok(r.ok && /DỰ THẢO/.test(r.message) && r.data.kq && r.data.kq.tong.tam === 57 && r.data.url, 'web tính: ' + (r.message || ''));
  const cu = {}; r.data.kq.muc.filter(m => m.key && XN[m.key] !== undefined).forEach(m => { cu[m.key] = m.chon; });
  const xn = {}; Object.keys(XN).forEach(k => { xn[k] = String(XN[k]); });
  r = staff('vatTuTinh', { xacNhan: xn, cu });
  ok(r.ok && r.data.kq.chinhThuc && /Đã tính vật tư/.test(r.message), 'web lưu xác nhận → chính thức: ' + r.message);
  ok(audit.some(a => a.action === 'vatTuTinh' && /Xác nhận: LOAI:M = "Bỏ qua/.test(a.detail)), 'web: nhật ký ghi lựa chọn');
  r = staff('vatTuTinh', { xacNhan: { KEP: '3' }, cu: { KEP: '9' } });
  ok(!r.ok && r.conflict === true, 'web: xung đột trả conflict');
  r = viewer('vatTu');
  ok(r.ok && r.data.kq && r.data.kq.chinhThuc && r.data.kq.gid.don >= 100, 'web xem: đọc bản tóm tắt đã lưu');
}

console.log((fails ? 'CÓ LỖI: ' + fails : 'ĐẠT') + ' – ' + (checks - fails) + '/' + checks + ' kiểm tra');
process.exit(fails ? 1 : 0);
