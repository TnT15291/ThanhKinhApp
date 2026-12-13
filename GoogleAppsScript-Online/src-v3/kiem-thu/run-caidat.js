#!/usr/bin/env node
// Kiểm thử GĐ8 · Lịch, Cài đặt, sao lưu (KE-HOACH.md mục 5: "E2E-10 đạt; thêm 1 bước quy trình không làm lệch dữ liệu cũ; thợ chỉ thấy việc của mình").
// Chạy: node kiem-thu/run-caidat.js — phải ra 0 lỗi trước khi build/push (chạy cùng run.js, run-thuchi.js, run-vattu.js).
'use strict';
const fs = require('fs'), path = require('path');
const { moTruong, gieoMau } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet) : '')); } }
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const T = moTruong();
const { DomLich: L, DomCaiDat: CD, DomTienDo: TD, DomChung: K } = T.g('({ DomLich, DomCaiDat, DomTienDo, DomChung })');
const BUOC = T.g('V3_BUOC_MAC_DINH').map((b, i) => ({ ma: b[0], ten: b[1], thuTu: i + 1, thuTien: b[2] }));
const BG = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../src-v2/loi/kiem-thu/du-lieu/bao-gia-dong-hp.json'), 'utf8')).rows;

// ---------- Google giả lập thêm: Drive, Properties, UrlFetch, trigger ----------
function giaLapGoogle(D) {
  const items = new Map(), log = [];
  let n = 0;
  const lap = ds => { let i = 0; return { hasNext: () => i < ds.length, next: () => ds[i++] }; };
  function item(id, ten, o) {
    const it = { id, ten, editors: new Set(), viewers: new Set(), owner: 'chu@gmail.com', files: [], trashed: false, created: (o && o.created) || new Date(), sheets: o && o.sheets,
      getId: () => id, getName: () => it.ten, getUrl: () => 'https://drive.google.com/' + id, getOwner: () => ({ getEmail: () => it.owner }),
      getEditors: () => [...it.editors].map(e => ({ getEmail: () => e })), getViewers: () => [...it.viewers].map(e => ({ getEmail: () => e })),
      addEditor: e => { it.viewers.delete(e); it.editors.add(e); log.push(['them_sua', id, e]); return it; },
      addViewer: e => { if (!it.editors.has(e)) it.viewers.add(e); log.push(['them_xem', id, e]); return it; },
      removeEditor: e => { it.editors.delete(e); log.push(['bo_sua', id, e]); return it; },
      removeViewer: e => { it.viewers.delete(e); log.push(['bo_xem', id, e]); return it; },
      makeCopy: (t, thuMuc) => { const c = item('SAO' + (++n), t); thuMuc.files.push(c); log.push(['copy', id, t]); return c; },
      getFiles: () => lap(it.files.filter(f => !f.trashed)), getFilesByType: () => lap(it.files.filter(f => !f.trashed)),
      isTrashed: () => it.trashed, setTrashed: b => { it.trashed = b; }, getDateCreated: () => it.created };
    items.set(id, it);
    return it;
  }
  const lay = id => { const x = items.get(String(id)); if (!x) throw Error('Không tìm thấy mục Drive ' + id); return x; };
  D.ctx.DriveApp = { getFileById: lay, getFolderById: lay };
  D.ctx.MimeType = { GOOGLE_SHEETS: 'application/vnd.google-apps.spreadsheet' };
  const props = {};
  D.ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); } }) };
  const guiTG = [];
  D.ctx.UrlFetchApp = { fetch: (url, o) => { guiTG.push({ url, o }); const sai = /SAI/.test(url); return { getResponseCode: () => (sai ? 401 : 200), getContentText: () => JSON.stringify(sai ? { ok: false, description: 'Unauthorized' } : { ok: true }) }; } };
  const trig = [];
  Object.assign(D.ctx.ScriptApp, {
    getProjectTriggers: () => trig.slice(),
    deleteTrigger: t => { trig.splice(trig.indexOf(t), 1); },
    newTrigger: ham => { const b = { gio: null, ham, timeBased: () => b, everyDays: () => b, atHour: h => { b.gio = h; return b; }, inTimezone: () => b,
      create: () => { const t = { getHandlerFunction: () => ham, gio: b.gio }; trig.push(t); return t; } }; return b; }
  });
  // File khách cũ để nhập danh mục: Đồng HP + một file thiếu sheet.
  const fileCu = { ['F' + 'x'.repeat(30)]: { ten: 'Đồng Hải Phát', rows: BG }, ['G' + 'y'.repeat(30)]: { ten: 'File lạ', rows: null } };
  D.ctx.SpreadsheetApp.openById = id => {
    const f = fileCu[id]; if (!f) throw Error('Không mở được file ' + id);
    const sh = f.rows ? { getName: () => 'Bảng Chốt Báo Giá Khách Hàng', getLastRow: () => f.rows.length, getRange: (r, c, nr, nc) => ({ getValues: () => f.rows.slice(r - 1, r - 1 + nr).map(x => Array.from({ length: nc }, (_, j) => (x[c - 1 + j] === undefined ? '' : x[c - 1 + j]))) }) } : null;
    return { getName: () => f.ten, getSheetByName: n => (sh && n === sh.getName() ? sh : null), getSheets: () => (sh ? [sh] : [{ getName: () => 'Trang tính1' }]) };
  };
  // Các mục V3: file Dữ liệu (DATA, mã của bảng giả lập), Mẫu in, thư mục Hồ sơ, Sao lưu
  item('DATA', 'Thành Kính – Dữ liệu V3'); item('MAUIN', 'Mẫu in V3'); item('HOSO', 'Hồ sơ V3'); item('SAOLUU', 'Sao lưu V3');
  [['mauInId', 'MAUIN'], ['thuMucHoSoId', 'HOSO'], ['thuMucSaoLuuId', 'SAOLUU']].forEach(([k, v]) => D.g('v3CauHinhGhi_')(D.ss, k, v, ''));
  return { items, log, props, guiTG, trig, item };
}
function moi() {
  const D = moTruong(); gieoMau(D);
  const G = giaLapGoogle(D);
  const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  // Sửa thẳng một ô (cột không sửa qua Db được, vd taoLuc) để giả lập công trình tạo từ trước.
  const datO = (bang, id, cot, v) => { const b = D.g('dbBang_')(D.ss, bang), hang = D.g('dbHangCuaId_')(b, id); b.sh.data[hang - 1][b.viTri[cot]] = v; D.cache.clear(); };
  return { D, G, goi, datO };
}

// ======================= Lịch =======================
phan('Lịch · nhóm của bước, tháng, tuần', () => {
  ok(['b01', 'b02'].every(m => L.nhomCua({ ma: m }) === 'do') && L.nhomCua({ ma: 'b06', thuTien: true }) === 'giao' && L.nhomCua({ ma: 'b07' }) === 'lap', 'B1–B2 đo, B6 giao kính (dù có thu tiền), B7 lắp');
  ok(['b09', 'b10', 'b11'].every(m => L.nhomCua({ ma: m }) === 'thu') && L.nhomCua({ ma: 'b03', thuTien: true }) === 'thu' && L.nhomCua({ ma: 'b04' }) === 'khac', 'B9–B11 + bước thu tiền là Thu tiền; B4 việc khác');
  ok(L.nhomCua({ ma: 'b07', lich: 'khong' }) === 'khong' && L.nhomCua({ ma: 'b12', lich: 'lap' }) === 'lap' && L.nhomCua({ ma: 'b12', lich: 'lung tung' }) === 'khac', 'chọn tay ở Cài đặt thắng mặc định; giá trị lạ bỏ qua');
  const th = L.thang('2026-12-15');
  ok(th.length === 5 && th[0][0] === '2026-11-30' && th[4][6] === '2027-01-03' && th.every(t => t.length === 7), 'tháng 12/2026: 5 tuần, từ thứ Hai 30/11 đến CN 03/01', [th.length, th[0][0], th[th.length - 1][6]]);
  ok(L.thang('2027-02-10').length === 4 && L.thang('2027-02-10')[0][0] === '2027-02-01' && L.thang('2026-02-10')[0][0] === '2026-01-26', 'tháng 2/2027 bắt đầu thứ Hai: đúng 4 tuần; 2/2026 bắt đầu CN nên tuần đầu từ 26/01');
  ok(J(L.tuan('2026-12-13'))[0] === '2026-12-07' && J(L.tuan('2026-12-07'))[6] === '2026-12-13', 'tuần thứ Hai → Chủ nhật (CN 13/12 thuộc tuần 07/12)');
  ok(L.congThang('2026-12-31', 1) === '2027-01-01' && L.congThang('2026-01-15', -1) === '2025-12-01' && L.congThang('2026-03-01', -14) === '2025-01-01', 'cộng/trừ tháng qua năm');
});

phan('Lịch · việc trên lịch: lọc ngày, người, nhóm, chưa hẹn', () => {
  const ct = [{ id: 'A', tenKhach: 'Anh A' }, { id: 'B', tenKhach: 'Chị B' }, { id: 'X', tenKhach: 'Đã xóa', trangThai: 'da_xoa' }];
  const buoc = [
    { congTrinh: 'A', buoc: 'b02', ngay: '2026-12-08', nguoi: 'Phú', trangThai: 'Chưa làm' },
    { congTrinh: 'A', buoc: 'b04', ngay: '2026-12-08', nguoi: 'Tuấn', trangThai: 'Chưa làm' },
    { congTrinh: 'A', buoc: 'b07', ngay: '2026-12-10', nguoi: 'Hải, Hoàng', trangThai: 'Chưa làm' },
    { congTrinh: 'B', buoc: 'b06', ngay: '2026-12-01', nguoi: 'Tuấn', trangThai: 'Đã xong' },
    { congTrinh: 'B', buoc: 'b07', nguoi: 'Hải', trangThai: 'Chưa làm' },
    { congTrinh: 'B', buoc: 'b11', ngay: '2027-01-05', trangThai: 'Chưa làm' },
    { congTrinh: 'X', buoc: 'b07', ngay: '2026-12-09', nguoi: 'Hải', trangThai: 'Chưa làm' }];
  const v = TD.viec(ct, buoc, BUOC, '2026-12-08');
  const thang = J(L.suKien(v, BUOC, { tu: '2026-11-30', den: '2027-01-03' }));
  ok(thang.map(x => x.congTrinh + x.ma).join() === 'Bb06,Ab02,Ab07' && thang[0].loai === 'xong' && thang[1].nhom === 'do', 'tháng 12: giao B (đã xong, vẫn hiện), đo A, lắp A; không có B4 (việc khác), công trình đã xóa, ngày tháng 1', thang.map(x => x.congTrinh + x.ma + ':' + x.nhom));
  ok(J(L.suKien(v, BUOC, { tu: '2026-11-30', den: '2027-01-03', nhom: ['do', 'giao', 'lap', 'thu', 'khac'] })).length === 4, 'bật "Việc khác" thì có thêm B4');
  ok(J(L.suKien(v, BUOC, { tu: '2026-11-30', den: '2027-01-03', xong: false })).length === 2, 'ẩn việc đã xong');
  ok(J(L.suKien(v, BUOC, { nguoi: 'hai' })).map(x => x.congTrinh + x.ma).join() === 'Ab07', 'lọc người không dấu: "hai" khớp ô "Hải, Hoàng"');
  ok(J(L.suKien(v, BUOC, { tu: '2027-01-01', den: '2027-01-31' }))[0].nhom === 'thu', 'tháng 1: hẹn tất toán B11 (thu tiền)');
  const ch = J(L.chuaHen(v, BUOC, {}));
  ok(ch.length === 1 && ch[0].congTrinh === 'B' && ch[0].nhom === 'lap', 'chưa hẹn ngày: lắp ở B', ch);
  const ngay = J(L.theoNgay(thang));
  ok(Object.keys(ngay).join() === '2026-12-01,2026-12-08,2026-12-10', 'gom theo ngày');
});

// ======================= Cài đặt · quy tắc =======================
phan('Cài đặt · người dùng: kiểm tra, quản trị cuối, quyền file theo vai trò', () => {
  const ds = [{ id: 'chu@gmail.com', email: 'chu@gmail.com', tenTho: 'Tân', vaiTro: 'quan_tri' }, { id: 'nv@gmail.com', email: 'nv@gmail.com', tenTho: 'Tuấn', vaiTro: 'nhan_vien' }, { id: 'ND-1', email: '', tenTho: 'Hải', vaiTro: 'tho', an: true }];
  const kt = o => J(CD.kiemTraNguoi(o, ds, null));
  ok(kt({ email: ' Moi@Gmail.com ', tenTho: '  Lan  ', vaiTro: 'nhan_vien' }).sach.email === 'moi@gmail.com' && kt({ email: 'moi@gmail.com', tenTho: 'Lan', vaiTro: 'nhan_vien' }).ok, 'chuẩn hóa Gmail chữ thường, tên gọn');
  ok(kt({ tenTho: 'Phú', vaiTro: 'tho' }).ok && kt({ tenTho: 'Lan', vaiTro: 'nhan_vien' }).loi.email, 'thợ không cần Gmail; nhân viên cần');
  ok(kt({ email: 'nv@gmail.com', tenTho: 'Lan', vaiTro: 'xem' }).loi.email && kt({ email: 'x@gmail.com', tenTho: 'tuan', vaiTro: 'tho' }).loi.tenTho, 'trùng Gmail; trùng tên (không dấu)');
  ok(kt({ tenTho: 'Hải', vaiTro: 'tho' }).ok, 'trùng tên người đã ẩn thì được');
  ok(kt({ tenTho: 'Hải, Hoàng', vaiTro: 'tho' }).loi.tenTho && kt({ email: 'a@b', tenTho: 'A', vaiTro: 'xem' }).loi.email && kt({ email: 'xem@gmail.com', vaiTro: 'xem' }).ok && kt({ tenTho: 'A', vaiTro: 'sep' }).loi.vaiTro, 'tên có dấu phẩy, Gmail sai, Xem không cần tên, vai trò lạ');
  ok(CD.kiemTraQuanTri(ds, 'chu@gmail.com', { email: 'chu@gmail.com', vaiTro: 'nhan_vien' }, 'nv@gmail.com') === 'Phải còn ít nhất một Quản trị đang dùng.', 'không hạ quản trị cuối cùng');
  ok(/Không tự hạ quyền/.test(CD.kiemTraQuanTri(ds.concat([{ id: 'q2', email: 'q2@gmail.com', vaiTro: 'quan_tri' }]), 'chu@gmail.com', { email: 'chu@gmail.com', vaiTro: 'quan_tri', an: true }, 'chu@gmail.com')), 'quản trị không tự ẩn mình');
  ok(CD.kiemTraQuanTri(ds, null, { email: 'q2@gmail.com', vaiTro: 'quan_tri' }, 'chu@gmail.com') === '', 'thêm quản trị mới: được');
  ok(J(CD.quyenFile('nhan_vien')).duLieu === 'sua' && CD.quyenFile('nhan_vien').hoSo === 'sua' && CD.quyenFile('nhan_vien').saoLuu === null && CD.quyenFile('nhan_vien').mauIn === 'xem', 'nhân viên: sửa Dữ liệu + Hồ sơ, xem Mẫu in, không thấy Sao lưu');
  ok(CD.quyenFile('tho').duLieu === 'sua' && CD.quyenFile('tho').hoSo === 'sua' && CD.quyenFile('xem').duLieu === 'xem' && CD.quyenFile('quan_tri').saoLuu === 'sua', 'thợ sửa Dữ liệu (ghi bước) + Hồ sơ (tải ảnh), Xem chỉ xem, quản trị có Sao lưu');
  ok(Object.values(J(CD.quyenFile('quan_tri', true))).every(x => x === null), 'người bị ẩn: gỡ hết');
  ok(J(CD.viecChiaSe('sua', 'xem')).join() === 'bo_sua,them_xem' && J(CD.viecChiaSe('xem', 'sua')).join() === 'them_sua' && J(CD.viecChiaSe('chu', null)).length === 0 && J(CD.viecChiaSe(null, null)).length === 0 && J(CD.viecChiaSe('xem', null)).join() === 'bo_xem', 'việc chia sẻ: hạ, nâng, chủ file không đụng');
});

phan('Cài đặt · danh mục, dán nhiều dòng, quy trình, công ty, Telegram', () => {
  const ds = [{ ma: 'm001', ten: 'Kính 8.38 trà', giaMacDinh: 665000 }];
  ok(J(CD.kiemTraMuc('loai_kinh', { ten: 'Kính cường lực 10mm', giaMacDinh: '850k' }, ds)).sach.giaMacDinh === 850000, 'giá "850k" → 850.000');
  ok(J(CD.kiemTraMuc('loai_kinh', { ten: 'kinh 8.38 TRA' }, ds)).loi.ten && J(CD.kiemTraMuc('loai_kinh', { ten: 'Kính 8.38 trà', giaMacDinh: 700000 }, ds, 'm001')).ok, 'trùng tên khi thêm; sửa chính nó thì được');
  ok(J(CD.kiemTraMuc('loai_kinh', { ten: 'A', giaMacDinh: 'abc' }, [])).loi.giaMacDinh && J(CD.kiemTraMuc('loai_sap', { ten: 'Sập ghi', giaMacDinh: 5 }, [])).sach.giaMacDinh === undefined && !J(CD.kiemTraMuc('lung_tung', { ten: 'A' }, [])).ok, 'giá sai; loại không có giá; loại lạ');
  ok(CD.maMoi('loai_kinh', ds) === 'm002' && CD.maMoi('buoc', BUOC) === 'b12' && CD.maMoi('phu_kien', []) === 'm001', 'mã mới không trùng');
  const dan = J(CD.phanTichDan('Kính cường lực 10mm\t850000\nKính 8.38 trà - 665.000\nV inox\tcây\t270k\n\nSập ghi bạc\nKính lạ\tabc'));
  ok(dan.length === 5 && dan[0].giaMacDinh === 850000 && dan[1].ten === 'Kính 8.38 trà' && dan[1].giaMacDinh === 665000 && dan[2].donVi === 'cây' && dan[2].giaMacDinh === 270000 && dan[3].giaMacDinh === null && dan[4].ten === 'Kính lạ abc', 'dán: tab, gạch ngang, đơn vị ở giữa, dòng không giá', dan);
  ok(J(CD.kiemTraBuoc({ ten: 'Bảo hành 6 tháng', lich: 'khac' }, BUOC)).ok && J(CD.kiemTraBuoc({ ten: 'đi đo và lấy số liệu' }, BUOC)).loi.ten && J(CD.kiemTraBuoc({ lich: 'xyz' }, BUOC, 'b07')).loi.lich, 'bước: tên trùng, nhóm lịch sai');
  ok(J(CD.kiemTraBuoc({ an: true }, [{ ma: 'b01' }], 'b01')).loi.an, 'không ẩn bước cuối cùng');
  ok(J(CD.datThuTu(BUOC, ['b02', 'b01'])).map(x => x.ma + x.thuTu).join() === 'b021,b012', 'đổi chỗ B1–B2: chỉ 2 mục đổi thứ tự');
  const cty = J(CD.kiemTraCongTy({ ten: 'Công ty TNHH Kính Thành Tín PV', diaChi: 'Đại Hạnh - Yên Mỹ - Hưng Yên', dienThoai: '0969595923', maSoThue: '0901234567', soTaiKhoan: '1903 5555 0000', nganHang: 'Techcombank', chuTaiKhoan: 'CTY TNHH KINH THANH TIN PV' }));
  const d = J(CD.dongCongTy(cty.sach));
  ok(cty.ok && d.dong.length === 2 && d.dong[1] === 'Điện thoại: 0969595923 · MST: 0901234567' && /Số TK 1903 5555 0000 – Techcombank – Chủ TK/.test(d.taiKhoan), 'đầu trang: bỏ dòng trống, gộp điện thoại + MST, tài khoản', d);
  ok(!J(CD.kiemTraCongTy({ ten: '' })).ok && J(CD.kiemTraCongTy({ ten: 'A', logo: 'http://x' })).loi.logo && J(CD.kiemTraCongTy({ ten: 'A', soTaiKhoan: 'abc' })).loi.soTaiKhoan, 'thiếu tên, logo không https, số TK có chữ');
  const tk = '123456789:AAH' + 'x'.repeat(32);
  ok(CD.laToken(tk) && !CD.laToken('123:abc') && CD.cheToken(tk) === '123456789:…xxxx', 'token: đúng dạng, che');
  ok(J(CD.kiemTraNhomTG({ ten: 'Nhóm thợ', chatId: '-1001234567890', token: tk }, [])).ok && J(CD.kiemTraNhomTG({ ten: 'A', chatId: 'abc', token: tk }, [])).loi.chatId && J(CD.kiemTraNhomTG({ ten: 'A', chatId: '-100123456' }, [], 'x', true)).ok, 'nhóm Telegram: chat id sai; sửa không nhập lại token');
});

phan('Cài đặt · đọc Báo giá file cũ (Đồng HP), gộp gợi ý, giữ bản sao lưu', () => {
  const kq = J(CD.docBaoGiaCu(BG));
  ok(kq.loaiKinh === 'Kính 8.38 trà Thanh Đồng' && kq.loaiSap === 'Sập màu ghi bạc (sơn)' && kq.donGia === 665000 && kq.khach === 'Đồng Hải Phát', 'Đồng HP: loại kính, loại sập, đơn giá 665.000', kq);
  ok(kq.phuKien.length === 2 && kq.phuKien[0].ten === 'Vinox cây 3m' && kq.phuKien[0].gia === 270000 && kq.phuKien[1].gia === 2000000, 'phụ kiện: V inox 270.000, Sơn sập 2.000.000', kq.phuKien);
  ok(kq.congTy.ten === 'Công ty TNHH Kính Thành Tín PV' && kq.congTy.diaChi === 'Đại Hạnh - Yên Mỹ - Hưng Yên' && kq.congTy.dienThoai === '0969595923', 'đầu trang công ty của file cũ', kq.congTy);
  const f2 = Object.assign({}, kq, { donGia: 700000 }), f3 = Object.assign({}, kq, { loaiKinh: 'Kính cường lực 10mm', donGia: 850000, phuKien: [] });
  const gy = J(CD.gopGoiY([kq, f2, kq, f3], { loai_kinh: [{ ma: 'm001', ten: 'kính 8.38 trà thanh đồng', giaMacDinh: 600000 }] }));
  ok(gy.loai_kinh[0].ten === 'Kính 8.38 trà Thanh Đồng' && gy.loai_kinh[0].gia === 665000 && gy.loai_kinh[0].soFile === 3 && gy.loai_kinh[0].giaKhac.join() === '700000' && gy.loai_kinh[0].daCo && gy.loai_kinh[0].giaHienTai === 600000, 'gợi ý: giá gặp nhiều nhất, giá khác, đã có trong danh mục', gy.loai_kinh[0]);
  ok(gy.loai_kinh[1].gia === 850000 && !gy.loai_kinh[1].daCo && gy.phu_kien.length === 2 && gy.loai_sap.length === 1, 'loại kính mới; phụ kiện, loại sập');
  ok(CD.idFile('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/edit#gid=0') === '1AbCdEfGhIjKlMnOpQrStUvWxYz123456' && CD.laThuMuc('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUv') && CD.idFile('xin chào') === '', 'lấy id từ link file / thư mục');
  // 400 ngày sao lưu mỗi ngày (có ngày 2 bản)
  const ds = [];
  for (let i = 0; i < 400; i++) { const ngay = K.isoCong('2026-12-08', -i); ds.push({ id: 'n' + i, ngay, luc: ngay + 'T16:00:00Z' }); if (i === 3) ds.push({ id: 'n3b', ngay, luc: ngay + 'T09:00:00Z' }); }
  const sl = J(CD.chonXoaSaoLuu(ds, '2026-12-08'));
  const giu = new Set(sl.giu), ngayGiu = ds.filter(x => giu.has(x.id)).map(x => x.ngay);
  ok(ds.slice(0, 31).filter(x => x.id !== 'n3b').every(x => giu.has(x.id)) && !giu.has('n3b'), '30 ngày gần nhất giữ đủ, ngày có 2 bản chỉ giữ bản mới');
  const thang = new Set(ngayGiu.map(x => x.slice(0, 7)));
  ok(thang.size === 12 && [...thang].sort()[0] === '2026-01' && ngayGiu.every(x => x >= '2026-01-01'), '12 tháng gần nhất mỗi tháng còn bản, không còn bản trước 01/2026', [...thang].sort());
  ok(sl.giu.length === 30 + 10 && sl.giu.length + sl.xoa.length === ds.length, 'tổng: 30 ngày + 10 tháng (01–10/2026; tháng 11 và 12 đã có bản trong 30 ngày)', sl.giu.length);
});

// ======================= Máy chủ =======================
phan('Quy trình: thêm 1 bước không làm lệch dữ liệu cũ; ẩn bước tính lại tiến độ', () => {
  const { D, goi, datO } = moi();
  ['TK-26-031', 'TK-26-028', 'TK-26-027', 'TK-26-033', 'TK-26-020'].forEach(id => datO('CongTrinh', id, 'taoLuc', '2026-11-01T02:00:00.000Z'));
  const truoc = goi('nv@gmail.com', 'khoiDong').data;
  const dong = du => J(T.g('DomCongTrinh').dsDong({ congTrinh: du.congTrinh, buoc: du.buoc, thanhToan: du.thanhToan, dsBuoc: du.danhMuc.buoc }, K.isoTuNgay(new Date())));
  const d0 = dong(truoc);
  ok(/quản trị/i.test(goi('nv@gmail.com', 'luuDanhMuc', { loai: 'buoc', du: { ten: 'Bảo hành' } }).error), 'nhân viên không sửa được quy trình');
  const them = goi('chu@gmail.com', 'luuDanhMuc', { loai: 'buoc', du: { ten: 'Gọi hỏi thăm sau 1 tháng', lich: 'khac' } });
  ok(them.ok && them.data.muc.ma === 'b12' && them.data.muc.apDungTu === K.isoTuNgay(new Date()) && them.data.muc.thuTu === 12, 'thêm b12, áp dụng từ hôm nay', them.error || them.data);
  const sau = goi('nv@gmail.com', 'khoiDong').data, d1 = dong(sau);
  ok(sau.danhMuc.buoc.length === 12 && sau.danhMuc.buoc[11].apDungTu, 'danh mục có 12 bước, gửi kèm apDungTu');
  ok(d1.every((x, i) => x.n === 11 && x.hienTai === d0[i].hienTai && x.xongHet === d0[i].xongHet), 'công trình cũ: vẫn 11 bước, bước hiện tại giữ nguyên, công trình đã xong vẫn xong', d1.map(x => [x.id, x.n, x.hienTai]));
  const moiCT = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Khách sau khi thêm bước' } }).data;
  const d2 = dong(goi('nv@gmail.com', 'khoiDong').data).find(x => x.id === moiCT.id);
  ok(d2.n === 12, 'công trình tạo sau: 12 bước');
  // Công trình cũ ghi dữ liệu vào b12 (chủ động): bước hiện ra cho công trình đó
  goi('nv@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-020', buoc: 'b12', thayDoi: { ngay: '2027-01-08', nguoi: 'Tuấn' }, goc: {} });
  ok(dong(goi('nv@gmail.com', 'khoiDong').data).find(x => x.id === 'TK-26-020').n === 12, 'công trình cũ có ghi vào bước mới thì thấy bước đó');
  // Ẩn B10 → bước hiện tại công trình đang ở sau B10 lùi 1; dữ liệu B10 vẫn còn
  const an = goi('chu@gmail.com', 'luuDanhMuc', { loai: 'buoc', ma: 'b03', du: { an: true }, version: 1, goc: { an: false } });
  const ct = J(D.g('dbTim_')(D.ss, 'CongTrinh', 'TK-26-031'));
  ok(an.ok && an.data.tinhLai >= 3 && ct.buocHienTai === 5, 'ẩn B3: tính lại bước hiện tại (Đồng HP từ B6 thành B5)', an.error || [an.data.tinhLai, ct.buocHienTai]);
  ok(J(D.g('dbTim_')(D.ss, 'Buoc', 'TK-26-031:b03')).trangThai === 'Đã xong', 'dữ liệu bước đã ẩn vẫn còn');
  const hien = goi('chu@gmail.com', 'luuDanhMuc', { loai: 'buoc', ma: 'b03', du: { an: false }, version: an.data.muc.version, goc: { an: true } });
  ok(hien.ok && J(D.g('dbTim_')(D.ss, 'CongTrinh', 'TK-26-031')).buocHienTai === 6, 'hiện lại B3: về B6');
  const sx = goi('chu@gmail.com', 'sapXepDanhMuc', { loai: 'buoc', thuTu: ['b02', 'b01'] });
  ok(sx.ok && sx.data.soDoi === 2 && goi('nv@gmail.com', 'khoiDong').data.danhMuc.buoc[0].ma === 'b02', 'sắp xếp: B2 lên đầu');
  const sua = goi('chu@gmail.com', 'luuDanhMuc', { loai: 'buoc', ma: 'b07', du: { ten: 'Thi công lắp đặt', thuTien: true, lich: 'lap' }, version: 1, goc: {} });
  ok(sua.ok && sua.data.muc.ten === 'Thi công lắp đặt' && sua.data.muc.thuTien && sua.data.muc.lich === 'lap', 'đổi tên, đánh dấu thu tiền, nhóm lịch');
  ok(goi('chu@gmail.com', 'luuDanhMuc', { loai: 'buoc', du: { ten: 'thi cong lap dat' } }).ma === 'DU_LIEU', 'bước trùng tên bị chặn');
});

phan('Thợ chỉ thấy việc của mình (khởi động, chi tiết, số đo)', () => {
  const { goi } = moi();
  const tho = goi('tho@gmail.com', 'khoiDong').data;
  ok(tho.congTrinh.map(c => c.id).join() === 'TK-26-033' && tho.buoc.every(b => b.congTrinh === 'TK-26-033') && tho.thanhToan.length === 0, 'Phú chỉ nhận công trình có bước giao cho Phú, không có phiếu thu', tho.congTrinh.map(c => c.id));
  ok(tho.congTrinh.every(c => c.giaTri === undefined), 'không có giá trị công trình');
  const nv = goi('nv@gmail.com', 'khoiDong').data;
  ok(nv.congTrinh.length === 5 && nv.thanhToan.length > 0, 'nhân viên vẫn thấy đủ (bộ đệm dùng chung không bị lọc theo thợ)');
  const ct = goi('tho@gmail.com', 'chiTiet', { id: 'TK-26-031' }).data;
  ok(ct.khongThay && ct.khongGiao, 'thợ mở công trình không được giao → không thấy');
  const ct2 = goi('tho@gmail.com', 'chiTiet', { id: 'TK-26-033' }).data;
  ok(ct2.congTrinh.id === 'TK-26-033' && ct2.thanhToan.length === 0, 'công trình được giao: xem được, không có tiền');
  ok(/chưa giao việc/.test(goi('tho@gmail.com', 'docSoDo', { id: 'TK-26-031' }).error) && goi('tho@gmail.com', 'docSoDo', { id: 'TK-26-033' }).ok, 'số đo: chặn công trình không được giao');
  ok(goi('xem@gmail.com', 'chiTiet', { id: 'TK-26-031' }).data.congTrinh.id === 'TK-26-031', 'vai trò Xem vẫn xem mọi công trình');
});

phan('Người dùng: thêm, đổi vai trò, ngừng dùng → chia sẻ Drive đúng quyền', () => {
  const { D, G, goi } = moi();
  ok(/Quản trị/.test(goi('nv@gmail.com', 'docCaiDat').error), 'nhân viên không mở được Cài đặt');
  const cd = goi('chu@gmail.com', 'docCaiDat').data;
  ok(cd.nguoi.length === 4 && cd.nguoi.some(n => n.email === 'xem@gmail.com') && cd.danhMuc.buoc.length === 11 && cd.congTy.ten === '' && cd.truMacDinh.rong === 15, 'đọc Cài đặt: 4 người, 11 bước, mức trừ 15');
  // Thêm nhân viên
  const r = goi('chu@gmail.com', 'luuNguoi', { du: { email: 'Lan@Gmail.com', tenTho: 'Lan', vaiTro: 'nhan_vien' } });
  ok(r.ok && r.data.nguoi.id === 'lan@gmail.com' && r.data.chiaSe.ok, 'thêm Lan (nhân viên)', r.error || r.data.chiaSe);
  const it = G.items;
  ok(it.get('DATA').editors.has('lan@gmail.com') && it.get('MAUIN').viewers.has('lan@gmail.com') && it.get('HOSO').editors.has('lan@gmail.com') && !it.get('SAOLUU').editors.has('lan@gmail.com') && !it.get('SAOLUU').viewers.has('lan@gmail.com'), 'Lan: sửa Dữ liệu, xem Mẫu in, sửa Hồ sơ, không có Sao lưu');
  ok(/^OK /.test(J(D.g('dbTim_')(D.ss, 'NguoiDung', 'lan@gmail.com')).chiaSe), 'ghi trạng thái chia sẻ vào cột chiaSe');
  ok(goi('lan@gmail.com', 'khoiDong').ok && goi('nv@gmail.com', 'khoiDong').data.danhMuc.tho.some(t => t.ten === 'Lan'), 'Lan đăng nhập được ngay; tên Lan có trong ô chọn người phụ trách');
  // Đổi vai trò → Xem
  const nd = goi('chu@gmail.com', 'docCaiDat').data.nguoi.find(n => n.id === 'lan@gmail.com');
  const r2 = goi('chu@gmail.com', 'luuNguoi', { id: nd.id, du: { vaiTro: 'xem' }, version: nd.version, goc: { vaiTro: 'nhan_vien' } });
  ok(r2.ok && !it.get('DATA').editors.has('lan@gmail.com') && it.get('DATA').viewers.has('lan@gmail.com') && it.get('HOSO').viewers.has('lan@gmail.com'), 'hạ xuống Xem: Dữ liệu còn quyền Xem', r2.error);
  ok(!goi('nv@gmail.com', 'khoiDong').data.danhMuc.tho.some(t => t.ten === 'Lan'), 'vai trò Xem không có trong ô chọn người phụ trách');
  // Ngừng dùng → gỡ hết, bị chặn
  const r3 = goi('chu@gmail.com', 'luuNguoi', { id: nd.id, du: { an: true }, version: r2.data.nguoi.version, goc: { an: false } });
  ok(r3.ok && ['DATA', 'MAUIN', 'HOSO', 'SAOLUU'].every(k => !it.get(k).editors.has('lan@gmail.com') && !it.get(k).viewers.has('lan@gmail.com')), 'ngừng dùng: gỡ quyền mọi mục');
  ok(/chưa được cấp quyền/.test(goi('lan@gmail.com', 'khoiDong').error), 'người đã ngừng dùng không vào được app');
  // Thợ không Gmail
  const r4 = goi('chu@gmail.com', 'luuNguoi', { du: { tenTho: 'Quang', vaiTro: 'tho', sdt: '0912 345 678' } });
  ok(r4.ok && /^ND-/.test(r4.data.nguoi.id) && r4.data.nguoi.sdt === '0912345678' && r4.data.chiaSe.ok && /Không có Gmail/.test(r4.data.chiaSe.cau), 'thêm thợ không có Gmail: mã ND-…, không chia sẻ gì', r4.error);
  // Đổi Gmail → gỡ quyền Gmail cũ
  const nv = goi('chu@gmail.com', 'docCaiDat').data.nguoi.find(n => n.id === 'nv@gmail.com');
  it.get('DATA').editors.add('nv@gmail.com');
  goi('chu@gmail.com', 'luuNguoi', { id: nv.id, du: { email: 'tuan2@gmail.com' }, version: nv.version, goc: { email: 'nv@gmail.com' } });
  ok(!it.get('DATA').editors.has('nv@gmail.com') && it.get('DATA').editors.has('tuan2@gmail.com'), 'đổi Gmail: Gmail cũ bị gỡ, Gmail mới có quyền');
  // Chặn
  ok(/ít nhất một Quản trị|tự hạ/.test(goi('chu@gmail.com', 'luuNguoi', { id: 'chu@gmail.com', du: { vaiTro: 'nhan_vien' }, version: 1, goc: {} }).error), 'quản trị không tự hạ quyền');
  ok(goi('chu@gmail.com', 'luuNguoi', { du: { email: 'xem@gmail.com', tenTho: 'X', vaiTro: 'xem' } }).ma === 'DU_LIEU', 'Gmail trùng bị chặn');
  // Chủ file: không đụng quyền
  G.items.get('DATA').owner = 'chu2@gmail.com';
  goi('chu@gmail.com', 'luuNguoi', { du: { email: 'chu2@gmail.com', tenTho: 'Chủ 2', vaiTro: 'xem' } });
  ok(!it.get('DATA').viewers.has('chu2@gmail.com') && !G.log.some(l => l[1] === 'DATA' && l[2] === 'chu2@gmail.com'), 'chủ file Dữ liệu: không thêm/gỡ quyền');
  // Drive lỗi → vẫn lưu, báo lỗi, chia sẻ lại được
  const luu = it.get('HOSO').addEditor;
  it.get('HOSO').addEditor = () => { throw Error('Bạn không có quyền chia sẻ mục này'); };
  const r5 = goi('chu@gmail.com', 'luuNguoi', { du: { email: 'minh@gmail.com', tenTho: 'Minh', vaiTro: 'nhan_vien' } });
  ok(r5.ok && !r5.data.chiaSe.ok && /Thư mục Hồ sơ: Bạn không có quyền/.test(r5.data.chiaSe.cau) && /^LỖI/.test(r5.data.nguoi.chiaSe), 'Drive lỗi: vẫn lưu người, báo rõ mục lỗi', r5.data && r5.data.chiaSe);
  it.get('HOSO').addEditor = luu;
  const r6 = goi('chu@gmail.com', 'chiaSeLai', { id: 'minh@gmail.com' });
  ok(r6.ok && r6.data.chiaSe.ok && it.get('HOSO').editors.has('minh@gmail.com'), 'Chia sẻ lại: được');
  const nk = J(D.g('dbDocBang_')(D.ss, 'NhatKy')).filter(x => x.bang === 'NguoiDung');
  ok(nk.some(x => x.ghiChu === 'ngừng dùng') && nk.some(x => x.ghiChu === 'thêm người'), 'nhật ký: thêm người, ngừng dùng');
});

phan('Danh mục, công ty, mức trừ, nhập file cũ', () => {
  const { D, goi } = moi();
  const a = goi('chu@gmail.com', 'luuDanhMuc', { loai: 'loai_kinh', du: { ten: 'Kính cường lực 10mm', giaMacDinh: '850k' } });
  ok(a.ok && a.data.muc.ma === 'm001' && a.data.muc.giaMacDinh === 850000, 'thêm loại kính 850.000', a.error);
  ok(goi('nv@gmail.com', 'khoiDong').data.danhMuc.loai_kinh[0].giaMacDinh === 850000, 'khởi động có giá mặc định');
  ok(goi('chu@gmail.com', 'luuDanhMuc', { loai: 'loai_kinh', du: { ten: 'kính cường lực 10MM' } }).ma === 'DU_LIEU', 'trùng tên bị chặn');
  const b = goi('chu@gmail.com', 'luuDanhMuc', { loai: 'loai_kinh', ma: 'm001', du: { an: true }, version: a.data.muc.version, goc: { an: false } });
  ok(b.ok && b.data.muc.an && goi('nv@gmail.com', 'khoiDong').data.danhMuc.loai_kinh[0].an, 'ẩn mục (vẫn gửi xuống, màn chọn tự bỏ mục ẩn)');
  const n = goi('chu@gmail.com', 'themNhieuDanhMuc', { loai: 'phu_kien', muc: J(CD.phanTichDan('V inox\tcây\t270000\nSơn sập\t2000000\nv INOX\t280000\n\t')) });
  ok(n.ok && n.data.them === 2 && n.data.boQua.length === 1, 'dán 3 dòng phụ kiện: thêm 2, bỏ 1 trùng', n.data);
  const n2 = goi('chu@gmail.com', 'themNhieuDanhMuc', { loai: 'phu_kien', muc: [{ ten: 'v inox', giaMacDinh: 280000 }], capNhatGia: true });
  ok(n2.data.capNhat === 1 && goi('chu@gmail.com', 'docCaiDat').data.danhMuc.phu_kien[0].giaMacDinh === 280000, 'cập nhật giá cho mục đã có');
  const sx = goi('chu@gmail.com', 'sapXepDanhMuc', { loai: 'phu_kien', thuTu: ['m002', 'm001'] });
  ok(sx.ok && sx.data.tinhLai === 0 && goi('chu@gmail.com', 'docCaiDat').data.danhMuc.phu_kien[0].ten === 'Sơn sập', 'sắp xếp phụ kiện');
  // Công ty
  const c = goi('chu@gmail.com', 'luuCongTy', { du: { ten: 'Công ty TNHH Kính Thành Tín PV', diaChi: 'Đại Hạnh', maSoThue: '0901234567', soTaiKhoan: '19035555', nganHang: 'Techcombank' } });
  ok(c.ok && c.data.congTy.maSoThue === '0901234567', 'lưu thông tin công ty', c.error);
  ok(goi('nv@gmail.com', 'docChungTu', { congTrinh: 'TK-26-031' }).data.congTy.soTaiKhoan === '19035555', 'bản in lấy thông tin công ty mới (có số tài khoản)');
  ok(goi('chu@gmail.com', 'luuCongTy', { du: { ten: '' } }).ma === 'DU_LIEU', 'thiếu tên công ty bị chặn');
  ok(goi('chu@gmail.com', 'luuTruMacDinh', { rong: 10, cao: '12' }).data.truMacDinh.cao === 12 && goi('nv@gmail.com', 'docSoDo', { id: 'TK-26-031' }).data.truMacDinh.rong === 10, 'mức trừ mặc định 10/12 → số đo dùng ngay');
  ok(!goi('chu@gmail.com', 'luuTruMacDinh', { rong: -1, cao: 15 }).ok, 'mức trừ âm bị chặn');
  ok(J(D.g('dbDocBang_')(D.ss, 'NhatKy')).some(x => x.bang === 'CauHinh' && x.banGhi === 'congTy'), 'nhật ký ghi thay đổi công ty');
  // Nhập file cũ
  const links = 'https://docs.google.com/spreadsheets/d/F' + 'x'.repeat(30) + '/edit\nhttps://docs.google.com/spreadsheets/d/G' + 'y'.repeat(30) + '/edit\nrác';
  const nh = goi('chu@gmail.com', 'nhapFileCu', { links });
  ok(nh.ok && nh.data.file.length === 2 && nh.data.file[0].ok && nh.data.file[0].donGia === 665000 && !nh.data.file[1].ok && /không có sheet/.test(nh.data.file[1].loi), 'đọc 2 file: Đồng HP được, file lạ báo lỗi', nh.error || nh.data.file);
  ok(nh.data.goiY.loai_kinh[0].ten === 'Kính 8.38 trà Thanh Đồng' && nh.data.goiY.phu_kien.find(p => p.ten === 'Sơn sập').daCo, 'gợi ý: loại kính mới, "Sơn sập" đã có');
  ok(/Không đọc được link/.test(goi('chu@gmail.com', 'nhapFileCu', { links: 'abc' }).error), 'không có link hợp lệ');
});

phan('Câu 12 (chốt 11/12/2026): danh mục Vật tư (giá + NCC mặc định), Nhà cung cấp có SĐT, tự thêm cột', () => {
  ok(CD.LOAI.vat_tu && CD.LOAI.vat_tu.gia && CD.LOAI.vat_tu.donVi && CD.LOAI.vat_tu.them[0][0] === 'nhaCungCap' && CD.LOAI.nha_cung_cap.them.map(t => t[0]).join() === 'sdt,ghiChu', 'loại Vật tư (giá, đơn vị, NCC); Nhà cung cấp (SĐT, vật tư cung cấp)');
  const ds = J(CD.dsVatTu([{ ma: 'KEO', ten: 'Keo Apollo A500', giaMacDinh: 65000, donVi: 'chai' }, { ma: 'm001', ten: 'Hộp 40×40', giaMacDinh: 50000 }]));
  ok(ds.length === 10 && ds[0].ma === 'SAP' && ds[0].chuaLuu && ds[2].ten === 'Keo Apollo A500' && !ds[2].chuaLuu && ds[2].coDinh && ds[9].ma === 'm001' && !ds[9].coDinh, '9 vật tư cố định theo thứ tự đơn (chưa lưu = chỗ trống) + mục tự thêm', ds.map(x => x.ma));
  const nc = J(CD.phanTichDan('Nhôm Việt\t0912 345 678\tSập nhôm, V inox\nKeo Apollo, 0987.654.321, keo silicone\nSắt Hùng', 'nha_cung_cap'));
  ok(nc.length === 3 && nc[0].sdt === '0912 345 678' && nc[0].ghiChu === 'Sập nhôm, V inox' && nc[1].ten === 'Keo Apollo' && nc[1].sdt === '0987.654.321' && nc[1].ghiChu === 'keo silicone' && nc[2].sdt === '', 'dán nhà cung cấp: Tên / SĐT / vật tư (Tab hoặc dấu phẩy)', nc);
  ok(!CD.kiemTraMuc('nha_cung_cap', { ten: 'A', sdt: 'abc' }, [], null).ok && CD.kiemTraMuc('nha_cung_cap', { ten: 'A', sdt: '+84 912 345 678' }, [], null).ok, 'SĐT sai dạng bị báo');

  const { D, goi } = moi();
  // Giả lập bảng DanhMuc cũ (chưa có 3 cột mới): bỏ hẳn 3 cột khỏi sheet.
  const b0 = D.g('dbBang_')(D.ss, 'DanhMuc'), bo = ['sdt', 'nhaCungCap', 'ghiChu'].map(c => b0.viTri[c]).sort((x, y) => y - x);
  b0.sh.data.forEach(r => bo.forEach(i => r.splice(i, 1))); D.cache.clear();
  ok(D.g('dbBang_')(D.ss, 'DanhMuc').viTri.sdt === undefined, '(giả lập bảng cũ thiếu cột)');
  const l1 = goi('chu@gmail.com', 'luuDanhMuc', { loai: 'vat_tu', ma: 'SAP', du: { ten: 'Sập nhôm 25mm', giaMacDinh: '90k', donVi: 'cây', nhaCungCap: 'Nhôm Việt' } });
  const bm = D.g('dbBang_')(D.ss, 'DanhMuc');
  ok(l1.ok && l1.data.muc.ma === 'SAP' && l1.data.muc.giaMacDinh === 90000 && l1.data.muc.nhaCungCap === 'Nhôm Việt' && bm.viTri.sdt !== undefined && bm.viTri.ghiChu !== undefined, 'lưu vật tư cố định lần đầu: tạo dòng mã SAP, tự thêm cột thiếu', l1.error || l1.data.muc);
  ok(/Không thấy/.test(goi('chu@gmail.com', 'luuDanhMuc', { loai: 'vat_tu', ma: 'XYZ', du: { ten: 'x' } }).error), 'mã lạ không tạo được');
  ok(/quản trị/i.test(goi('nv@gmail.com', 'luuDanhMuc', { loai: 'vat_tu', ma: 'KEO', du: { ten: 'Keo' } }).error), 'chỉ quản trị sửa danh mục');
  const l2 = goi('chu@gmail.com', 'luuDanhMuc', { loai: 'vat_tu', ma: 'SAP', du: { giaMacDinh: 95000 }, version: l1.data.muc.version, goc: { giaMacDinh: 90000 } });
  ok(l2.ok && l2.data.muc.giaMacDinh === 95000 && l2.data.muc.nhaCungCap === 'Nhôm Việt', 'sửa giá giữ nguyên NCC', l2.error);
  const tn = goi('chu@gmail.com', 'themNhieuDanhMuc', { loai: 'nha_cung_cap', muc: J(CD.phanTichDan('Nhôm Việt\t0912345678\tSập', 'nha_cung_cap')) });
  ok(tn.ok && tn.data.them === 1 && J(D.g('v3DmCua_')(D.ss, 'nha_cung_cap')).some(x => x.ten === 'Nhôm Việt' && x.sdt === '0912345678' && x.ghiChu === 'Sập'), 'thêm nhà cung cấp từ dán nhiều dòng (SĐT, vật tư)', tn.error || tn.data);
  const kd = goi('nv@gmail.com', 'khoiDong').data, kt = goi('tho@gmail.com', 'khoiDong').data;
  ok(kd.danhMuc.vat_tu[0].giaMacDinh === 95000 && kd.danhMuc.vat_tu[0].nhaCungCap === 'Nhôm Việt' && kd.danhMuc.nha_cung_cap.some(x => x.sdt === '0912345678'), 'khởi động gửi giá + NCC mặc định cho nhân viên');
  ok(kt.danhMuc.vat_tu[0].giaMacDinh === undefined && kt.danhMuc.vat_tu[0].nhaCungCap === 'Nhôm Việt', 'Thợ không nhận giá vật tư (giá vốn)', kt.danhMuc.vat_tu[0]);
});

phan('Telegram: lưu nhóm (token không xuống trình duyệt), mặc định, gửi thử, xóa', () => {
  const { G, goi } = moi();
  const tk = '123456789:AAH' + 'a'.repeat(32);
  ok(goi('chu@gmail.com', 'luuNhomTG', { du: { ten: 'Nhóm thợ', chatId: '-1001234567890', token: 'sai' } }).ma === 'DU_LIEU', 'token sai dạng bị chặn');
  const a = goi('chu@gmail.com', 'luuNhomTG', { du: { ten: 'Nhóm thợ', chatId: '-1001234567890', token: tk } });
  ok(a.ok && a.data.telegram.nhom[0].token === '123456789:…aaaa' && a.data.telegram.macDinh === a.data.telegram.nhom[0].id, 'lưu nhóm, token che, thành mặc định');
  ok(JSON.parse(G.props.V3_TELEGRAM).nhom[0].token === tk && !JSON.stringify(goi('chu@gmail.com', 'docCaiDat').data).includes(tk), 'token lưu ở Script Properties, docCaiDat không trả token');
  const id = a.data.telegram.nhom[0].id;
  const b = goi('chu@gmail.com', 'luuNhomTG', { id, du: { ten: 'Nhóm thợ HY', chatId: '-1001234567890' } });
  ok(b.ok && JSON.parse(G.props.V3_TELEGRAM).nhom[0].token === tk && b.data.telegram.nhom[0].ten === 'Nhóm thợ HY', 'sửa tên, để trống token = giữ token cũ');
  const c = goi('chu@gmail.com', 'luuNhomTG', { du: { ten: 'Văn phòng', chatId: '@thanhkinh_vp', token: tk } });
  ok(c.ok && c.data.telegram.nhom.length === 2 && goi('chu@gmail.com', 'macDinhTG', { id: c.data.telegram.nhom[1].id }).data.telegram.macDinh === c.data.telegram.nhom[1].id, 'thêm nhóm 2, đặt mặc định');
  // Nhóm theo loại giấy
  const id2 = c.data.telegram.nhom[1].id, l1 = goi('chu@gmail.com', 'loaiTG', { loai: 'dat_kinh', id }), l2 = goi('chu@gmail.com', 'loaiTG', { loai: 'bao_gia', id: id2 });
  ok(l1.ok && l2.ok && l2.data.telegram.theoLoai.dat_kinh === id && l2.data.telegram.theoLoai.bao_gia === id2, 'đặt nhóm cho từng loại giấy', l2);
  ok(goi('chu@gmail.com', 'luuNhomTG', { id, du: { ten: 'Nhóm thợ HY', chatId: '-1001234567890' } }).data.telegram.theoLoai.dat_kinh === id, 'sửa nhóm không làm mất nhóm theo loại');
  ok(goi('nv@gmail.com', 'dsNhomTG').data.theoLoai.bao_gia === id2, 'nhân viên gửi: nhận nhóm theo loại');
  ok(!goi('chu@gmail.com', 'loaiTG', { loai: 'la', id }).ok && !goi('chu@gmail.com', 'loaiTG', { loai: 'bao_gia', id: 'khong' }).ok && /Quản trị/.test(goi('nv@gmail.com', 'loaiTG', { loai: 'bao_gia', id }).error), 'loại lạ, nhóm lạ, nhân viên: bị chặn');
  ok(goi('chu@gmail.com', 'loaiTG', { loai: 'dat_kinh', id: '' }).data.telegram.theoLoai.dat_kinh === undefined, 'bỏ chọn → theo nhóm mặc định');
  const t = goi('chu@gmail.com', 'thuTG', { id });
  ok(t.ok && G.guiTG.length === 1 && G.guiTG[0].url.includes(tk) && G.guiTG[0].o.payload.chat_id === '-1001234567890', 'gửi thử đúng bot + chat id');
  const x = goi('chu@gmail.com', 'xoaNhomTG', { id: c.data.telegram.nhom[1].id });
  ok(x.ok && x.data.telegram.nhom.length === 1 && x.data.telegram.macDinh === id && x.data.telegram.theoLoai.bao_gia === undefined, 'xóa nhóm mặc định → nhóm còn lại thành mặc định, loại giấy trỏ tới nó về mặc định');
  ok(/Quản trị/.test(goi('nv@gmail.com', 'thuTG', { id }).error), 'nhân viên không gửi thử được');
});

phan('Sao lưu (E2E-10 phần sao lưu): sao lưu ngay, giữ 30 ngày + 12 tháng, bật/tắt tự động, chuyển thợ cũ', () => {
  const { D, G, goi } = moi();
  const tm = G.items.get('SAOLUU');
  // 60 bản cũ mỗi ngày trước hôm nay
  const hn = K.isoTuNgay(new Date());
  for (let i = 1; i <= 60; i++) { const ngay = K.isoCong(hn, -i); const f = G.item('OLD' + i, 'Thành Kính V3 – sao lưu ' + ngay + ' 23h00', { created: new Date(ngay + 'T16:00:00Z') }); tm.files.push(f); }
  tm.files.push(G.item('KHAC', 'Ghi chú.txt'));
  const r = goi('chu@gmail.com', 'saoLuuNgay');
  ok(r.ok && /^Thành Kính V3 – sao lưu \d{4}-\d{2}-\d{2} \d{2}h\d{2}$/.test(r.data.kq.ten) && G.log.some(l => l[0] === 'copy' && l[1] === 'DATA'), 'sao lưu ngay: chép file Dữ liệu vào thư mục Sao lưu', r.error || r.data.kq);
  const con = tm.files.filter(f => !f.trashed && /sao lưu/.test(f.ten));
  ok(con.length === r.data.kq.giu && !G.items.get('KHAC').trashed && G.items.get('OLD29').trashed === false && G.items.get('OLD40').trashed === true, 'giữ 30 ngày gần nhất (+ bản đầu mỗi tháng), bỏ bản cũ vào thùng rác, không đụng file khác', [con.length, r.data.kq.daXoa]);
  ok(r.data.saoLuu.cuoi.cach === 'bấm tay' && r.data.saoLuu.ds.length === 12 && r.data.saoLuu.ds[0].ten === r.data.kq.ten, 'Cài đặt thấy lần sao lưu gần nhất và danh sách bản mới nhất');
  ok(/Quản trị/.test(goi('nv@gmail.com', 'saoLuuNgay').error), 'nhân viên không bấm sao lưu được');
  const b = goi('chu@gmail.com', 'datSaoLuuTuDong', { bat: true });
  ok(b.ok && G.trig.length === 1 && G.trig[0].getHandlerFunction() === 'saoLuuV3' && G.trig[0].gio === 23 && b.data.saoLuu.cuaToi && b.data.saoLuu.tuDong.boi === 'chu@gmail.com', 'bật tự động: 1 trigger 23:00 của quản trị');
  goi('chu@gmail.com', 'datSaoLuuTuDong', { bat: true });
  ok(G.trig.length === 1, 'bật lại không tạo trigger thứ hai');
  D.env.email = '';
  const tg = J(D.g('saoLuuV3')());
  ok(tg.cach === 'tự động' && tg.boi === 'chu@gmail.com', 'hàm trigger chạy được (không có người dùng: ghi tài khoản chạy)');
  const t = goi('chu@gmail.com', 'datSaoLuuTuDong', { bat: false });
  ok(t.ok && G.trig.length === 0 && t.data.saoLuu.tuDong.bat === false, 'tắt tự động');
  // Chép trong khóa: đang có thao tác khác giữ khóa thì không chép dở.
  const soCopy = () => G.log.filter(l => l[0] === 'copy').length, truoc = soCopy();
  D.env.khoaBan = true;
  let loiKhoa = ''; try { D.g('saoLuuV3')(); } catch (e) { loiKhoa = e.message; }
  ok(/thao tác khác/.test(loiKhoa) && soCopy() === truoc, 'khóa bận → không chép');
  D.env.khoaBan = false;
  // Bản sao lưu mang theo script: menu chỉ xem, lệnh V3 bị chặn.
  const menu = [], baoLoi = [];
  const ui = { createMenu: ten => { const m = { ten, muc: [], addItem: (a, f) => (m.muc.push(f), m), addSeparator: () => m, addSubMenu: () => m, addToUi: () => { menu.push(m); } }; return m; },
    alert: (a, b) => { baoLoi.push(String(b)); }, ButtonSet: { OK: 'OK' } };
  const goc = D.ss.getName, chayCaiDat = [];
  D.ctx.SpreadsheetApp.getUi = () => ui;
  D.ss.getName = () => tg.ten;
  ok(D.g('v3LaBanSaoLuu_')(tg.ten) && !D.g('v3LaBanSaoLuu_')('Thành Kính – Dữ liệu V3 (TEST)'), 'nhận ra bản sao lưu theo tên');
  D.g('onOpen')();
  ok(menu.length === 1 && menu[0].ten === 'BẢN SAO LƯU V3' && menu[0].muc.join() === 'lenhBanSaoLuuChiXem', 'bản sao lưu: chỉ có menu chỉ xem', menu.map(m => m.ten));
  D.g('v3Menu_')('Cài đặt V3', () => { chayCaiDat.push(1); return 'xong'; });
  ok(!chayCaiDat.length && /bản sao lưu/.test(baoLoi.pop()), 'lệnh V3 trên bản sao lưu bị chặn');
  D.ss.getName = goc; menu.length = 0;
  D.g('onOpen')();
  ok(menu.length === 1 && menu[0].ten === 'THÀNH KÍNH V3' && menu[0].muc.includes('lenhCaiDatV3'), 'file Dữ liệu chính: menu đầy đủ');
  // Chuyển đội thợ cũ sang Người dùng (lệnh cài đặt)
  const cau = D.g('v3ChuyenThoSangNguoi_')(D.ss);
  const nd = J(D.g('dbDocBang_')(D.ss, 'NguoiDung'));
  ok(/chuyển 3 thợ/.test(cau) && ['Tuyền', 'Hải', 'Hoàng'].every(t2 => nd.some(n => n.tenTho === t2 && n.vaiTro === 'tho' && !n.email)), 'Tuyền, Hải, Hoàng thành người (Thợ, chưa có Gmail); Tuấn, Phú đã có', cau);
  ok(J(D.g('dbDocBang_')(D.ss, 'DanhMuc')).filter(r2 => r2.loai === 'tho').every(r2 => r2.an), 'dòng thợ cũ trong DanhMuc được ẩn (không xóa)');
  ok(/không có thợ cũ/.test(D.g('v3ChuyenThoSangNguoi_')(D.ss)) && goi('nv@gmail.com', 'khoiDong').data.danhMuc.tho.length === 6, 'chạy lại không tạo trùng; ô chọn vẫn đủ 6 người');
});

console.log('\n' + (soLoi ? '✗ ' + soLoi + ' lỗi, ' : '✓ 0 lỗi, ') + soDat + ' phép kiểm đạt.');
process.exit(soLoi ? 1 : 0);
