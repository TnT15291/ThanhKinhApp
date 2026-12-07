// Kiểm thử Web App V2 – khóa theo file khách và bộ đệm Tổng quan (07-12-2026).
//  1. Sửa bước / thông tin khách ghi file khách dưới KHÓA CỦA FILE (TKLoi.khoaFile), không cần khóa Bảng Tổng Hợp;
//     Bảng TH bận thì vẫn lưu file và chỉ báo; file đang bận / đang thêm-bớt bước thì không ghi.
//  2. Bộ đệm Tổng quan: lần 2 đọc từ bộ đệm; run_() / webSyncOne_ bỏ bộ đệm; bản đọc dở lúc bỏ bộ đệm không bị dùng lại;
//     dữ liệu lớn được cắt nhiều phần và ghép lại đúng.
// Chạy: node src-v2/loi/kiem-thu/run-web-khoa.js
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const { fixture, NAMES } = require('./chung');
const { makeEnv } = require('./mock');
const SRC = process.argv[2] || path.resolve(__dirname, '../..');
const LIB = [SRC + '/loi/LoiHang.gs', SRC + '/loi/LoiDienThoai.gs'];
const WEBF = ['Mã.gs', '4QuanLyKhachHangMoRong.gs', 'WebData.gs', 'WebApi.gs', 'WebSoDo.gs'].map(f => SRC + '/bang-tong-hop/' + f);
const read = fs.readFileSync, NL = String.fromCharCode(10);

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL: ' + msg); } };
function makeUi() { const ui = { log: [], queue: [], lockBusy: false, noUi: false, next() { return ui.queue.length ? ui.queue.shift() : undefined; } }; return ui; }

// File khách thử: thêm vùng 2 bước (N3:P9) + thông tin khách (A5:C10) vào Bảng Số Liệu Gốc; thêm sheet Tổng Hợp Tháng.
function fixtureWeb() {
  const fx = fixture(), goc = fx.sheets.find(s => s.name === NAMES[0]);
  goc.cells.push([3, 14, 'Bước 1'], [3, 15, 'Bước 2'], [3, 16, '[HẾT_QUY_TRÌNH]'], [4, 14, 'Nhận đơn'], [4, 15, 'Đi đo']);
  goc.cells.push([5, 14, ''], [6, 14, 1000000], [7, 14, 'An'], [8, 14, 'Đang làm'], [9, 14, 'ghi chú 1']);
  goc.cells.push([5, 1, 'Khách hàng:'], [5, 3, 'Anh Đồng'], [6, 1, 'Địa chỉ thi công:'], [6, 3, 'Hải Phòng']);
  fx.sheets.push({ name: 'Tổng Hợp Tháng', id: 3000, cells: [], merges: [] });
  return fx;
}
function makeCache() {
  const m = new Map();
  return { m, api: {
    get: k => m.has(k) ? m.get(k) : null, put: (k, v) => { if (String(v).length > 100000) throw new Error('quá 100KB'); m.set(k, String(v)); },
    getAll: ks => { const o = {}; ks.forEach(k => { if (m.has(k)) o[k] = m.get(k); }); return o; },
    putAll: o => { Object.entries(o).forEach(([k, v]) => { if (String(v).length > 100000) throw new Error('quá 100KB'); m.set(k, String(v)); }); },
    remove: k => { m.delete(k); } } };
}
function loadWeb(env, opt) {
  opt = opt || {};
  const sp = new Map(); let uuid = 0;
  const lctx = vm.createContext(Object.assign({}, env.ctx, {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => sp.has(k) ? sp.get(k) : null, setProperty: (k, v) => { sp.set(k, String(v)); }, deleteProperty: k => { sp.delete(k); } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
    Utilities: { getUuid: () => 'u' + (++uuid), sleep() {} } }));
  vm.runInContext(LIB.map(f => read(f, 'utf8')).join(';' + NL), lctx, { filename: 'TKLoi' });
  const TKLoi = {};
  vm.runInContext('Object.keys(this)', lctx).filter(k => typeof lctx[k] === 'function' && !/_$/.test(k)).forEach(k => { TKLoi[k] = lctx[k]; });

  const cache = makeCache(), audit = [], syncs = [], hints = [];
  let g = 0;
  const ctx = vm.createContext(Object.assign({}, env.ctx, {
    TKLoi, CacheService: { getScriptCache: () => cache.api },
    DriveApp: { getFileById: () => ({ isTrashed: () => false }) },
    Session: { getActiveUser: () => ({ getEmail: () => 'nv@vd.vn' }), getEffectiveUser: () => ({ getEmail: () => 'nv@vd.vn' }), getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
    Utilities: { formatDate: d => new Date(d).toISOString().slice(0, 19), getUuid: () => 'g' + (++g), newBlob: s => ({ getBytes: () => Buffer.from(s) }) } }));
  vm.runInContext(WEBF.map(f => read(f, 'utf8')).join(';' + NL), ctx, { filename: 'web' });
  const main = { n: 2, desc: ['Nhận đơn', 'Đi đo'] };
  const st = { issues: {}, dashReads: 0, dashData: null, onDashRead: null };
  Object.assign(ctx, {
    webEmail_: () => 'nv@vd.vn', webRole_: () => opt.role || 'staff', webSs_: () => ctx.SpreadsheetApp.getActiveSpreadsheet(),
    layRegIds_: () => ['FILE_KHACH_THU_01'], issues_: () => st.issues, th23NoPending_: () => {}, th23Name_: () => 'Khách thử',
    layoutTongHop_: () => main,
    webSyncOne_: () => { syncs.push(1); return ' Đã cập nhật Bảng Tổng Hợp.'; },
    webRememberHints_: x => { hints.push(x); },
    webAudit_: (ss, email, action, detail, result) => { audit.push({ action, detail, result }); },
    webDashboard_: () => { st.dashReads++; if (st.onDashRead) st.onDashRead(); return JSON.parse(JSON.stringify(st.dashData || { customers: [{ id: 'a', name: 'Khách A' }], at: 'T' + st.dashReads })); }
  });
  const call = (action, p) => JSON.parse(ctx.api(action, JSON.stringify(Object.assign({ id: 'FILE_KHACH_THU_01' }, p || {}))));
  return { ctx, call, audit, syncs, hints, sp, cache, st, sig: ctx.layoutSignature_(main) };
}
const goc = env => env.sheet(NAMES[0]);

// ===== 1. Sửa bước dưới khóa file =====
{
  const ui = makeUi(), e = makeEnv(fixtureWeb(), ui), W = loadWeb(e);
  let r = W.call('editSteps', { signature: W.sig, changes: [{ step: 1, param: 4, old: 's:ghi chú 1', value: 'đã gọi khách' }] });
  ok(r.ok && goc(e).peek(9, 14).v === 'đã gọi khách' && W.syncs.length === 1 && /Đã cập nhật Bảng Tổng Hợp/.test(r.message), 'sửa bước: ghi file khách + cập nhật Bảng TH: ' + r.message);
  ok(!W.sp.has('KHOA_SSID'), 'sửa bước xong phải trả khóa file');
  ok(W.audit.length === 1 && /^File khách thử \| Bước 1 \/ Ghi chú riêng/.test(W.audit[0].detail), 'nhật ký có tên file + ô sửa: ' + JSON.stringify(W.audit[0]));

  ui.lockBusy = true; // Bảng TH đang bận (đồng bộ 5 phút giữ khóa)
  r = W.call('editSteps', { signature: W.sig, changes: [{ step: 1, param: 1, old: 'n:1000000', value: '2.500.000' }] });
  ok(r.ok && goc(e).peek(6, 14).v === 2500000 && W.syncs.length === 1 && /Bảng Tổng Hợp đang bận.*đã lưu ở file khách/.test(r.message),
    'Bảng TH bận: vẫn lưu file khách, chỉ báo chưa cập nhật Bảng TH: ' + r.message);
  ui.lockBusy = false;

  W.sp.set('KHOA_SSID', JSON.stringify({ phieu: 'menu', het: Date.now() + 60000 })); // menu/điện thoại đang chạy trên file này
  r = W.call('editSteps', { signature: W.sig, changes: [{ step: 2, param: 4, old: '', value: 'x' }] });
  ok(!r.ok && /Đang có thao tác khác/.test(r.message) && goc(e).peek(9, 15).v === '', 'file khách đang bận → không ghi: ' + r.message);
  W.sp.delete('KHOA_SSID');

  W.st.issues = { FILE_KHACH_THU_01: 'Đang thêm bước 2.' }; // thêm/bớt bước đang chạy trên file này
  r = W.call('editSteps', { signature: W.sig, changes: [{ step: 2, param: 4, old: '', value: 'x' }] });
  ok(!r.ok && /dấu lỗi cấu trúc/.test(r.message) && goc(e).peek(9, 15).v === '', 'file đang đổi cấu trúc → không ghi');
  W.st.issues = {};

  goc(e).cell(3, 16).v = 'Bước 3'; goc(e).cell(3, 17).v = '[HẾT_QUY_TRÌNH]'; goc(e).cell(4, 16).v = 'Mới'; // file vừa được thêm bước, Bảng TH chưa
  r = W.call('editSteps', { signature: W.sig, changes: [{ step: 2, param: 4, old: '', value: 'x' }] });
  ok(!r.ok && /số bước hoặc mô tả bước khác/.test(r.message) && goc(e).peek(9, 15).v === '', 'số bước file ≠ Bảng TH (đọc lại trong khóa) → không ghi');
  goc(e).cell(3, 16).v = '[HẾT_QUY_TRÌNH]'; goc(e).cell(3, 17).v = ''; goc(e).cell(4, 16).v = '';

  r = W.call('editSteps', { signature: W.sig, changes: [{ step: 1, param: 2, old: 's:Bình', value: 'Chi' }] });
  ok(!r.ok && r.conflict && goc(e).peek(7, 14).v === 'An', 'giá trị cũ lệch → XUNG ĐỘT, không ghi');
  r = W.call('editSteps', { signature: '[9]', changes: [{ step: 1, param: 2, old: 's:An', value: 'Chi' }] });
  ok(!r.ok && r.conflict, 'chữ ký cấu trúc lệch → XUNG ĐỘT');
  ok(!W.sp.has('KHOA_SSID'), 'lệnh lỗi cũng phải trả khóa file');
  const V = loadWeb(makeEnv(fixtureWeb(), makeUi()), { role: 'viewer' });
  r = V.call('editSteps', { signature: V.sig, changes: [{ step: 1, param: 4, old: 's:ghi chú 1', value: 'x' }] });
  ok(!r.ok && /cần quyền Nhân viên/.test(r.message), 'người Xem không sửa được');
  console.log('1. Sửa bước dưới khóa file (Bảng TH bận / file bận / đang đổi cấu trúc / xung đột / quyền): ' + (fails ? 'CÓ LỖI' : 'OK'));
}

// ===== 2. Sửa thông tin khách dưới khóa file =====
{
  const ui = makeUi(), e = makeEnv(fixtureWeb(), ui), W = loadWeb(e);
  let r = W.call('editInfo', { changes: [{ key: '6', label: 'Địa chỉ thi công', old: 's:Hải Phòng', value: '0969 Hà Nội' }] });
  ok(r.ok && goc(e).peek(6, 3).v === "'0969 Hà Nội" && W.syncs.length === 1 && W.hints.length === 1 && W.hints[0][0].label === 'Địa chỉ thi công',
    'sửa thông tin: ghi file + cập nhật Bảng TH + ghi nhớ gợi ý: ' + r.message);
  ui.lockBusy = true;
  r = W.call('editInfo', { changes: [{ key: '5', label: 'Khách hàng', old: 's:Anh Đồng', value: 'Anh Đồng HP' }] });
  ok(r.ok && goc(e).peek(5, 3).v === "'Anh Đồng HP" && W.syncs.length === 1 && W.hints.length === 1 && /Bảng Tổng Hợp đang bận/.test(r.message),
    'Bảng TH bận: vẫn lưu thông tin, bỏ qua cập nhật Bảng TH và gợi ý');
  ui.lockBusy = false;
  W.sp.set('KHOA_SSID', JSON.stringify({ phieu: 'web', het: Date.now() + 60000 }));
  r = W.call('editInfo', { changes: [{ key: '5', label: 'Khách hàng', old: "s:'Anh Đồng HP", value: 'Y' }] });
  ok(!r.ok && /Đang có thao tác khác/.test(r.message) && goc(e).peek(5, 3).v === "'Anh Đồng HP", 'file bận → không ghi thông tin');
  W.sp.delete('KHOA_SSID');
  r = W.call('editInfo', { changes: [{ key: '5', label: 'Khách hàng', old: 's:Sai', value: 'Y' }] });
  ok(!r.ok && r.conflict && !W.sp.has('KHOA_SSID'), 'thông tin: xung đột → không ghi, trả khóa');
  console.log('2. Sửa thông tin khách dưới khóa file: ' + (fails ? 'CÓ LỖI' : 'OK'));
}

// ===== 3. Bộ đệm Tổng quan =====
{
  const e = makeEnv(fixtureWeb(), makeUi()), W = loadWeb(e, { role: 'viewer' });
  let a = W.call('dashboard'), b = W.call('dashboard');
  ok(a.ok && !a.data.cached && b.ok && b.data.cached === true && W.st.dashReads === 1 && b.data.at === a.data.at, 'lần 2 lấy từ bộ đệm, không đọc lại Bảng TH');
  W.ctx.run_(W.ctx.SpreadsheetApp.getActiveSpreadsheet(), () => 'lệnh menu');
  a = W.call('dashboard');
  ok(!a.data.cached && W.st.dashReads === 2, 'run_() (menu/điện thoại/lệnh web) bỏ bộ đệm');
  W.ctx.webDashInvalidate_();
  W.st.onDashRead = () => { W.ctx.webDashInvalidate_(); W.st.onDashRead = null; }; // có lệnh ghi xong đúng lúc đang đọc
  a = W.call('dashboard'); b = W.call('dashboard');
  ok(W.st.dashReads === 4 && !b.data.cached, 'bản đọc dở lúc bị bỏ bộ đệm không được dùng lại');
  W.st.dashData = { customers: Array.from({ length: 400 }, (_, i) => ({ id: 'id' + i, name: 'Khách hàng có dấu tiếng Việt số ' + i, steps: Array(11).fill(['01/12/2026', 1500000, 'Thợ Tuấn', 'Đang làm', 'Ghi chú khá dài để làm dữ liệu lớn']) })), at: 'big' };
  W.ctx.webDashInvalidate_();
  a = W.call('dashboard'); b = W.call('dashboard');
  const n = [...W.cache.m.keys()].filter(k => /:\d+$/.test(k) && W.cache.m.get(k).length > 1000).length;
  ok(a.ok && b.ok && b.data.cached && JSON.stringify(b.data.customers) === JSON.stringify(W.st.dashData.customers) && n > 1,
    'dữ liệu lớn: cắt ' + n + ' phần, ghép lại đúng (' + JSON.stringify(W.st.dashData).length + ' ký tự)');
  W.cache.m.clear(); // bộ đệm bị Google xóa bất kỳ lúc nào
  a = W.call('dashboard');
  ok(a.ok && !a.data.cached, 'mất bộ đệm → đọc thẳng Bảng TH');
  W.ctx.CacheService = { getScriptCache: () => { throw new Error('Cache lỗi'); } };
  a = W.call('dashboard');
  ok(a.ok && !a.data.cached, 'CacheService lỗi → vẫn trả dữ liệu: ' + JSON.stringify(a).slice(0, 300));
  console.log('3. Bộ đệm Tổng quan: ' + (fails ? 'CÓ LỖI' : 'OK'));
}

// ===== 4. Thêm/bớt cột bước giữ khóa file khách =====
{
  const e = makeEnv(fixtureWeb(), makeUi()), W = loadWeb(e), sh = goc(e);
  let ran = 0;
  ok(W.ctx.khoaFileKhach_(sh, () => { ran++; return W.sp.has('KHOA_SSID'); }) === true && ran === 1 && !W.sp.has('KHOA_SSID'), 'khoaFileKhach_ giữ rồi trả khóa file');
  W.sp.set('KHOA_SSID', JSON.stringify({ phieu: 'web', het: Date.now() + 60000 }));
  let err = '';
  try { W.ctx.khoaFileKhach_(sh, () => { ran++; }); } catch (x) { err = x.message; }
  ok(ran === 1 && /Đang có thao tác khác/.test(err), 'file đang bận → chèn/xóa cột không chạy (báo lỗi file đó)');
  console.log('4. Thêm/bớt bước giữ khóa file: ' + (fails ? 'CÓ LỖI' : 'OK'));
}
console.log(fails ? '\n' + fails + ' LỖI' : '\nTất cả OK');
process.exit(fails ? 1 : 0);
