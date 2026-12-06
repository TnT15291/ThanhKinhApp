// Kiểm thử Số đo kính trên Web App V2 (bang-tong-hop/WebSoDo.gs) với thư viện TKLoi thật, qua đúng cửa api().
// So sánh: cùng chuỗi thao tác làm qua WEB và qua MENU Sheet (vỏ file-mau/ + TKLoi) phải ra 5 sheet giống hệt.
// Chạy: node src-v2/loi/kiem-thu/run-web.js
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const { fixture, NAMES } = require('./chung');
const SRC = process.argv[2] || path.resolve(__dirname, '../..');
const LIB = [SRC + '/loi/LoiHang.gs', SRC + '/loi/LoiDienThoai.gs'];
const VO = [SRC + '/file-mau/Mã.gs', SRC + '/file-mau/DieuKhienDienThoai_BoSung.gs'];
const WEBF = ['Mã.gs', '4QuanLyKhachHangMoRong.gs', 'WebData.gs', 'WebApi.gs', 'WebSoDo.gs'].map(f => SRC + '/bang-tong-hop/' + f);
const { makeEnv } = require('./mock');
const read = fs.readFileSync, NL = String.fromCharCode(10);

function makeUi() { const ui = { log: [], queue: [], lockBusy: false, noUi: false, next() { return ui.queue.length ? ui.queue.shift() : undefined; } }; return ui; }
function lib(env) {
  if (env.lib) return env.lib;
  const sp = new Map(); let uuid = 0;
  const lctx = vm.createContext(Object.assign({}, env.ctx, {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => sp.has(k) ? sp.get(k) : null, setProperty: (k, v) => { sp.set(k, String(v)); }, deleteProperty: k => { sp.delete(k); } }),
      getDocumentProperties: () => { throw new Error('THƯ VIỆN KHÔNG ĐƯỢC DÙNG Document Properties'); } },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
    Utilities: { getUuid: () => 'u' + (++uuid), sleep() {} } }));
  vm.runInContext(LIB.map(f => read(f, 'utf8')).join(';' + NL), lctx, { filename: 'TKLoi' });
  const api = {};
  vm.runInContext('Object.keys(this)', lctx).filter(k => typeof lctx[k] === 'function' && !/_$/.test(k)).forEach(k => { api[k] = lctx[k]; });
  env.lib = { api, sp };
  return env.lib;
}
function loadVo(env) {
  const ctx = vm.createContext(Object.assign({}, env.ctx, { TKLoi: lib(env).api }));
  vm.runInContext(VO.map(f => read(f, 'utf8')).join(';' + NL), ctx, { filename: 'vo' });
  return ctx;
}
function loadWeb(env, role) {
  const audit = [], syncs = [];
  const ctx = vm.createContext(Object.assign({}, env.ctx, {
    TKLoi: lib(env).api,
    DriveApp: { getFileById: () => ({ isTrashed: () => false }) },
    Session: { getActiveUser: () => ({ getEmail: () => 'nv@vd.vn' }), getEffectiveUser: () => ({ getEmail: () => 'nv@vd.vn' }), getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
    Utilities: { formatDate: (d) => new Date(d).toISOString().slice(0, 19), getUuid: () => 'w' } }));
  vm.runInContext(WEBF.map(f => read(f, 'utf8')).join(';' + NL), ctx, { filename: 'web' });
  // Phần Bảng Tổng Hợp không thuộc phạm vi thử: đăng ký khách, vai trò, đồng bộ một khách, nhật ký.
  Object.assign(ctx, {
    webEmail_: () => 'nv@vd.vn', webRole_: () => role || 'staff', webSs_: () => ({ id: 'MASTER' }),
    layRegIds_: () => ['FILE_KHACH_THU_01'], issues_: () => ({}), th23NoPending_: () => {}, th23Name_: () => 'Khách thử',
    webSyncOne_: () => { syncs.push(1); return ' Đã cập nhật Bảng Tổng Hợp.'; },
    webAudit_: (ss, email, action, detail, result) => { audit.push({ action, detail, result }); }
  });
  const call = (action, p) => JSON.parse(ctx.api(action, JSON.stringify(Object.assign({ id: 'FILE_KHACH_THU_01' }, p || {}))));
  return { ctx, call, audit, syncs };
}
const dumpCmp = e => { const d = e.dump(); delete d.__triggers; return JSON.parse(JSON.stringify(d)); };

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL: ' + msg); } };

// ===== 1. Web và Menu cho cùng kết quả =====
{
  const uw = makeUi(), um = makeUi();
  const ew = makeEnv(fixture(), uw), em = makeEnv(fixture(), um);
  const W = loadWeb(ew), M = loadVo(em);
  const sel = (r, n) => em.select(NAMES[0], r, n);
  const state = () => { const r = W.call('soDo'); if (!r.ok) { console.log('READ FAIL', r.message); process.exit(1); } return r.data; };
  const steps = [
    ['thêm 3 hàng trước hàng 17', () => W.call('soDoAdd', { sig: state().sig, r: 17, n: 3 }), () => { sel(17); um.queue = ['3', 'YES']; M.themHang(); }],
    ['sửa Rộng hàng 14 = "1.215", Cao = 2000, SL = 2', () => { const s = state(), row = s.rows.find(x => x.r === 14);
        return W.call('soDoEdit', { sig: s.sig, changes: [{ r: 14, col: 'C', old: row.c.old, value: '1.215' }, { r: 14, col: 'D', old: row.d.old, value: '2000' }, { r: 14, col: 'F', old: row.f.old, value: '2' }] }); },
      () => { const g = em.sheet(NAMES[0]); g.cell(14, 3).v = 1215; g.cell(14, 4).v = 2000; g.cell(14, 6).v = 2; }],
    ['dòng phụ kiện: Rộng = "Tay nắm"', () => { const s = state(), row = s.rows.find(x => x.r === 13); return W.call('soDoEdit', { sig: s.sig, changes: [{ r: 13, col: 'C', old: row.c.old, value: 'Tay nắm' }, { r: 13, col: 'D', old: row.d.old, value: '' }] }); },
      () => { const g = em.sheet(NAMES[0]); g.cell(13, 3).v = 'Tay nắm'; g.cell(13, 4).v = ''; }],
    ['xóa hàng 16–17', () => { const s = state(); return W.call('soDoDelete', { sig: s.sig, rows: s.rows.filter(x => x.r === 16 || x.r === 17).map(x => ({ r: x.r, old: { C: x.c.old, D: x.d.old, F: x.f.old } })) }); },
      () => { sel(16, 2); um.queue = ['YES']; M.xoaHang(); }],
    ['xóa hàng thừa (giữ dòng phụ kiện)', () => { const s = state(); return W.call('soDoDeleteEmpty', { sig: s.sig, rows: s.thua }); },
      () => { sel(13); um.queue = ['YES']; M.xoaHangThua(); }],
    ['xóa cả nhóm Phủ Bì', () => { const s = state(), gi = s.groups.findIndex(g => g.loai === 'phubi');
        return W.call('soDoDelete', { sig: s.sig, rows: s.rows.filter(x => x.g === gi).map(x => ({ r: x.r, old: { C: x.c.old, D: x.d.old, F: x.f.old } })) }); },
      () => { const s = state0(em); sel(s.p.start, s.p.end - s.p.start + 1); um.queue = ['YES']; M.xoaHang(); }],
    ['thêm 2 hàng cuối bảng → hỏi nhóm → chọn Phủ Bì', () => { const s = state(); const a = W.call('soDoAdd', { sig: s.sig, r: s.tong, n: 2 });
        ok(a.ok === false && a.choose === true && /Phủ Bì/.test(a.message), 'web phải hỏi chọn nhóm: ' + JSON.stringify(a));
        ok(state().sig === s.sig, 'hỏi chọn nhóm không được đổi bảng');
        return W.call('soDoAdd', { sig: s.sig, r: s.tong, n: 2, nhom: '2' }); },
      () => { const t = M.timDongTong_(em.sheet(NAMES[0])); sel(t); um.queue = ['2', '2', 'YES']; M.themHang(); }],
    ['thêm 37 hàng trước hàng 13', () => W.call('soDoAdd', { sig: state().sig, r: 13, n: 37 }), () => { sel(13); um.queue = ['37', 'YES']; M.themHang(); }],
  ];
  function state0(e) { const g = M.nhomGoc_(e.sheet(NAMES[0]), M.timDongTong_(e.sheet(NAMES[0]))); return { p: g.find(x => x.loai === 'phubi') }; }
  for (const [name, web, menu] of steps) {
    const r = web(); menu();
    ok(r.ok, name + ': web lỗi ' + r.message);
    ok(um.log.every(x => x[1] !== 'KHÔNG THỰC HIỆN'), name + ': menu lỗi ' + JSON.stringify(um.log.filter(x => x[1] === 'KHÔNG THỰC HIỆN')));
    um.log.length = 0;
    try { assert.deepStrictEqual(dumpCmp(ew), dumpCmp(em)); } catch (e) { ok(false, name + ': web ≠ menu\n' + e.message.slice(0, 1500)); }
  }
  ok(W.syncs.length === steps.length, 'mỗi lệnh ghi phải cập nhật Bảng Tổng Hợp (' + W.syncs.length + ')');
  ok(!ew.lib.sp.has('KHOA_SSID'), 'xong phải trả khóa file');
  const s = state();
  ok(s.rows.some(x => x.kind === 'phukien' && x.c.show === 'Tay nắm'), 'dòng phụ kiện còn và nhận đúng loại');
  const okA = W.audit.filter(a => !/^LỖI/.test(a.result));
  ok(W.audit.length === steps.length + 1 && okA.length === steps.length && okA.every(a => /^File khách thử \| ./.test(a.detail)),
    'nhật ký: mỗi lệnh xong ghi tên file + chi tiết; lần hỏi nhóm ghi là LỖI');
  console.log('1. Web = Menu qua ' + steps.length + ' thao tác (thêm/sửa/phụ kiện/xóa/xóa thừa/xóa nhóm/hỏi nhóm/thêm 37): ' + (fails ? 'CÓ LỖI' : 'OK'));
}

// ===== 2. Đọc bảng =====
{
  const e = makeEnv(fixture(), makeUi()), W = loadWeb(e, 'viewer');
  const r = W.call('soDo'), d = r.data;
  ok(r.ok && d.rows.length === 9 && d.tong === 22 && d.groups.length === 3, 'đọc 9 hàng, TỔNG 22, 3 nhóm');
  ok(JSON.stringify(d.thua) === '[15,21]', 'hàng thừa 15, 21: ' + JSON.stringify(d.thua));
  ok(d.rows[0].c.old === 'n:1013' && d.rows[0].c.input === 1013 && d.rows[0].kind === 'kinh', 'ô số: old/input/kind');
  ok(d.rows.find(x => x.r === 18).kind === 'thieu', 'hàng 18 (Cao = "0") là thiếu số');
  ok(d.structErr === '' && d.canEdit === true && d.sig.startsWith('v1|22|'), 'cấu trúc ổn, sửa được, có chữ ký');
  const w = W.call('soDoEdit', { sig: d.sig, changes: [{ r: 13, col: 'C', old: 'n:1013', value: '5' }] });
  ok(!w.ok && /cần quyền Nhân viên/.test(w.message), 'người Xem không sửa được');
  console.log('2. Đọc bảng / quyền Xem: ' + (fails ? 'CÓ LỖI' : 'OK'));
}

// ===== 3. Xung đột, giá trị sai, khóa bận =====
{
  const e = makeEnv(fixture(), makeUi()), W = loadWeb(e), g = e.sheet(NAMES[0]);
  const d = W.call('soDo').data;
  let r = W.call('soDoEdit', { sig: d.sig, changes: [{ r: 13, col: 'C', old: 'n:999', value: '5' }] });
  ok(!r.ok && r.conflict && g.peek(13, 3).v === 1013, 'giá trị cũ lệch → XUNG ĐỘT, không ghi');
  r = W.call('soDoAdd', { sig: 'v1|99|x', r: 13, n: 1 });
  ok(!r.ok && r.conflict && g.rows.length === 22, 'chữ ký lệch → XUNG ĐỘT, không thêm');
  r = W.call('soDoEdit', { sig: d.sig, changes: [{ r: 13, col: 'D', old: 'n:2013', value: 'abc' }] });
  ok(!r.ok && /cần nhập số/.test(r.message) && g.peek(13, 4).v === 2013, 'Cao là chữ → báo lỗi, không ghi');
  r = W.call('soDoEdit', { sig: d.sig, changes: [{ r: 13, col: 'C', old: 'n:1013', value: '=IMPORTXML("x")' }] });
  ok(r.ok && g.peek(13, 3).v === "'=IMPORTXML(\"x\")" && !g.peek(13, 3).f, 'chữ bắt đầu "=" ghi thành chữ, không thành công thức');
  r = W.call('soDoEdit', { sig: d.sig, changes: [{ r: 22, col: 'C', old: '', value: '1' }] });
  ok(!r.ok && /không hợp lệ/.test(r.message), 'không cho sửa dòng TỔNG');
  r = W.call('soDoEdit', { sig: d.sig, changes: [{ r: 14, col: 'E', old: '', value: '1' }] });
  ok(!r.ok && /không hợp lệ/.test(r.message), 'không cho sửa cột ngoài Rộng/Cao/SL');
  const d2 = W.call('soDo').data, row = d2.rows.find(x => x.r === 14);
  g.cell(14, 3).v = 777; // người khác sửa trên Sheet sau khi web mở
  r = W.call('soDoDelete', { sig: d2.sig, rows: [{ r: 14, old: { C: row.c.old, D: row.d.old, F: row.f.old } }] });
  ok(!r.ok && r.conflict && g.rows.length === 22, 'hàng vừa bị sửa → không xóa');
  r = W.call('soDoDeleteEmpty', { sig: d2.sig, rows: [21] });
  ok(!r.ok && r.conflict, 'danh sách hàng thừa khác → không xóa');
  e.lib.sp.set('KHOA_SSID', JSON.stringify({ phieu: 'menu', het: Date.now() + 60000 }));
  r = W.call('soDoAdd', { sig: d2.sig, r: 13, n: 1 });
  ok(!r.ok && /Đang có thao tác khác/.test(r.message) && g.rows.length === 22, 'file đang bận (menu/điện thoại) → báo bận');
  e.lib.sp.delete('KHOA_SSID');
  // Cấu trúc lệch: dòng TỔNG ở sheet 2 khác sheet 1 → vẫn đọc/sửa số, không thêm/xóa hàng
  const nm = e.sheet(NAMES[1]); nm.insertRowsBefore(13, 1);
  const d3 = W.call('soDo').data;
  ok(d3.structErr && d3.thua.length === 0, 'cấu trúc lệch được báo: ' + d3.structErr);
  r = W.call('soDoAdd', { sig: d3.sig, r: 13, n: 1 });
  ok(!r.ok && /Chưa thêm\/xóa hàng được/.test(r.message), 'cấu trúc lệch → không thêm hàng');
  console.log('3. Xung đột / giá trị sai / khóa bận / cấu trúc lệch: ' + (fails ? 'CÓ LỖI' : 'OK'));
}
console.log(fails ? '\n' + fails + ' LỖI' : '\nTất cả OK');
process.exit(fails ? 1 : 0);
