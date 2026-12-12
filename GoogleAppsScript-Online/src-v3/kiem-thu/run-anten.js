#!/usr/bin/env node
// Kiểm thử ẩn tên khách (domain/anTen.js, v3LuuAnTen_, Api.gs): vai trò bị ẩn không nhận được tên ở BẤT KỲ lệnh đọc nào,
// không ghi đè mù tên, và chốt chứng từ vẫn lưu tên thật. Chạy: node kiem-thu/run-anten.js — phải ra 0 lỗi.
'use strict';
const { moTruong, gieoMau, gieoDongHP } = require('./gia-lap');
let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet).slice(0, 400) : '')); } }
function phan(ten, fn) { nhom = ten; const t = soLoi; fn(); console.log((soLoi === t ? '✓ ' : '✗ ') + ten); }

const D = moTruong();
gieoMau(D); gieoDongHP(D, 'TK-26-031');
const g = D.g, ss = D.ss, AN = g('DomAnTen'), CT = 'TK-26-031';
const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(g('api')(lenh, p ? JSON.stringify(p) : '')); };
const QT = 'chu@gmail.com', NV = 'nv@gmail.com', XEM = 'xem@gmail.com', THO = 'tho@gmail.com';
const TEN = ['Đồng Hải Phát', 'Cô Hằng', 'Chị Mai', 'chị Lan', 'Anh Sơn'];
const lo = x => TEN.filter(t => JSON.stringify(x).indexOf(t) >= 0);
const ctGoc = id => g('dbTim_')(ss, 'CongTrinh', id);

phan('Domain', () => {
  ok(JSON.stringify(AN.chuan('')) === '{"tho":false,"nhan_vien":false,"xem":false}' && AN.chuan('{hỏng').tho === false, 'chưa đặt / JSON hỏng = không ẩn ai');
  ok(AN.biAn('{"tho":true}', 'tho') && !AN.biAn('{"tho":true}', 'xem') && !AN.biAn('{"quan_tri":true}', 'quan_tri'), 'quản trị không bao giờ bị ẩn');
  const dau = 'TK-26-031 · Giấy tờ · 2026-12-09 0930 · ';
  ok(AN.tep(dau + 'Báo giá - Đồng Hải Phát - TK-26-031 - v1.pdf') === dau + 'Báo giá - TK-26-031 - v1.pdf', 'tên tệp chứng từ', AN.tep(dau + 'Báo giá - Đồng Hải Phát - TK-26-031 - v1.pdf'));
  ok(AN.tep('Bảng kê - Cô Hằng - Phố Nối - TK-26-028 - nháp.xlsx') === 'Bảng kê - TK-26-028 - nháp.xlsx', 'tên khách có dấu gạch');
  ok(AN.tep(dau + 'Báo giá - Một tên rất dài bị cắt.pdf') === dau + 'Báo giá - (đã ẩn).pdf', 'mất phần mã → ẩn cả đoạn');
  ok(AN.tep('Báo giá - TK-26-031 - v1.pdf') === 'Báo giá - TK-26-031 - v1.pdf' && AN.tep('IMG_1.jpg', 'Anh') === 'IMG_1.jpg', 'tệp không có tên khách giữ nguyên');
  ok(AN.tep('hop dong Cô Hằng.pdf', 'Cô Hằng') === 'hop dong (đã ẩn).pdf', 'biết tên thì bỏ cả trong tên tệp tự đặt');
  const goc = { tenKhach: 'A B', ds: [{ tenKhach: 'C', ten: 'Tuấn' }], n: null }, r = AN.an(goc);
  ok(r.tenKhach === '' && r.ds[0].tenKhach === '' && r.ds[0].ten === 'Tuấn' && r.n === null && goc.tenKhach === 'A B', 'bỏ tên ở mọi tầng, không sửa bản gốc');
});

// Dữ liệu đủ loại: sửa tên (nhật ký + phiên bản), chốt báo giá + vật tư, một tệp Giấy tờ.
g('V3_PB').phut = 0;
g('dbGhi_')(ss, 'CongTrinh', CT, { tenKhach: 'Đồng Hải Phát' }, {}, 'thử');
goi(QT, 'suaCongTrinh', { id: CT, thayDoi: { tenKhach: 'Đồng Hải Phát 2' } });
goi(QT, 'suaCongTrinh', { id: CT, thayDoi: { tenKhach: 'Đồng Hải Phát', luuY: 'gọi trước' } });
goi(NV, 'luuChungTu', { congTrinh: CT, loai: 'bao_gia', doi: { donGia: 665000, 'giaPhuKien.pk1': 250000, 'giaPhuKien.pk2': 300000 }, goc: {} });
g('dbThem_')(ss, 'TaiLieu', { id: 'AN-aaaaaaaa1', congTrinh: CT, fileId: 'F1', ten: CT + ' · Giấy tờ · 2026-12-09 0930 · Báo giá - Đồng Hải Phát - ' + CT + ' - v1.pdf', mime: 'application/pdf', kichThuoc: 9, nhom: 'giay_to' }, 'tải lên');
g('dbNhatKyK_')(ss, 'ChungTu', CT + ':bao_gia:nhap', 'gui_tg', null, { nhom: 'N', tep: ['Báo giá - Đồng Hải Phát - ' + CT + ' - nháp.pdf'] }, 'gửi Telegram');
goi(NV, 'chotVatTu', { congTrinh: CT });

const DOC = [['khoiDong', {}], ['chiTiet', { id: CT }], ['docSoDo', { id: CT }], ['docChungTu', { congTrinh: CT }], ['docBanChot', { id: CT + ':bao_gia:v1' }], ['docThuChi', {}],
  ['docVatTu', { congTrinh: CT }], ['docHoSo', { congTrinh: CT }], ['docTaiLieu', { congTrinh: CT }]];

phan('Cài đặt: chỉ quản trị, từng vai trò', () => {
  ok(!goi(NV, 'luuAnTen', { vaiTro: 'tho', an: true }).ok, 'nhân viên không bật được');
  ok(!goi(QT, 'luuAnTen', { vaiTro: 'quan_tri', an: true }).ok, 'không ẩn được với quản trị');
  ok(goi(QT, 'docCaiDat').data === undefined || goi(QT, 'docCaiDat').data.anTen.nhan_vien === false, 'mặc định tắt');
});

let phienTruoc;
phan('Chưa bật: mọi vai trò vẫn thấy tên', () => {
  const r = goi(XEM, 'khoiDong', {});
  ok(r.ok && lo(r).length === TEN.length && r.data.anTenKhach === false, 'khoiDong có đủ tên', lo(r));
  phienTruoc = r.data.phien;
});

phan('Nhân viên chốt báo giá khi đang bị ẩn: bản lưu có tên thật, câu trả lời thì không', () => {
  const b = goi(QT, 'luuAnTen', { vaiTro: 'nhan_vien', an: true });
  ok(b.ok && b.data.anTen.nhan_vien && !b.data.anTen.tho, 'bật cho nhân viên', b);
  const r = goi(NV, 'chotChungTu', { congTrinh: CT, loai: 'bao_gia' });
  ok(r.ok && !lo(r).length, 'trả lời không có tên', r.error || lo(r));
  ok(g('dbTim_')(ss, 'ChungTu', CT + ':bao_gia:v1').anhChup.thongTin.tenKhach === 'Đồng Hải Phát', 'ảnh chụp trong bảng giữ tên thật');
  ok(lo(goi(QT, 'docBanChot', { id: CT + ':bao_gia:v1' })).length === 1, 'quản trị mở bản chốt thấy tên');
});

phan('Vai trò bị ẩn: không lệnh đọc nào trả tên', () => {
  ['tho', 'xem'].forEach(v => goi(QT, 'luuAnTen', { vaiTro: v, an: true }));
  [NV, XEM].forEach(e => DOC.forEach(([l, p]) => { const r = goi(e, l, p); ok(r.ok && !lo(r).length, e + ' ' + l, r.error || lo(r)); }));
  const coViec = goi(QT, 'khoiDong', {}).data.buoc.find(b => b.nguoi === 'Phú');
  DOC.slice(0, 3).concat([['docVatTu', { congTrinh: CT }]]).forEach(([l, p]) => { const q = Object.assign({}, p, p.id ? { id: coViec.congTrinh } : {}); const r = goi(THO, l, q); ok(r.ok && !lo(r).length, 'thợ ' + l, r.error || lo(r)); });
  const hs = goi(NV, 'docHoSo', { congTrinh: CT }).data;
  ok(hs.phienBan.length > 0 && hs.phienBan.some(p => p.bang === 'CongTrinh'), 'có phiên bản Thông tin để kiểm', hs.phienBan.length);
  hs.phienBan.filter(p => p.bang === 'CongTrinh').forEach(p => { const r = goi(NV, 'docPhienBan', { id: p.id }); ok(r.ok && !lo(r).length, 'docPhienBan ' + p.id, r.error || r.data); });
  ok(hs.nhatKy.some(e => e.sau && e.sau.tenKhach === AN.DA_AN), 'nhật ký đổi tên ghi "(đã ẩn)"');
  ok(/^Tên khách \(đã ẩn\) · /.test(hs.hienTai.find(x => x.bang === 'CongTrinh').tomTat), 'tóm tắt giữ địa chỉ', hs.hienTai[0]);
});

phan('Bật thì trình duyệt thay bản đang giữ trên máy', () => {
  const r = goi(XEM, 'khoiDong', { phien: phienTruoc }).data;
  ok(!r.khongDoi && r.anTenKhach === true, 'phiên cũ có tên không được coi là còn mới');
  ok(goi(XEM, 'khoiDong', { phien: r.phien }).data.khongDoi === true, 'phiên đã ẩn thì không gửi lại');
  ok(lo(goi(QT, 'khoiDong', {})).length === TEN.length, 'quản trị vẫn thấy đủ tên (bộ đệm chung không bị ẩn)');
});

phan('Ghi khi bị ẩn', () => {
  const r = goi(NV, 'suaCongTrinh', { id: CT, thayDoi: { tenKhach: 'Tên mò' } });
  ok(!r.ok && /đang ẩn/.test(r.error) && ctGoc(CT).tenKhach === 'Đồng Hải Phát', 'không ghi đè tên', r);
  const a = goi(NV, 'suaCongTrinh', { id: CT, thayDoi: { tenKhach: 'Đồng Hải Phát', sdt: '0912000111' } });
  ok(a.ok && !lo(a).length && ctGoc(CT).sdt === '0912000111' && ctGoc(CT).tenKhach === 'Đồng Hải Phát', 'phiếu ghi đúng tên cũ: bỏ ô tên, vẫn ghi ô khác', a);
  ok(goi(NV, 'suaCongTrinh', { id: CT, thayDoi: { tenKhach: 'Đồng Hải Phát' } }).data.khongDoi, 'chỉ có tên trùng → không đổi gì');
  const x = goi(NV, 'suaCongTrinh', { id: CT, thayDoi: { sdt: '0912000999' }, version: 1, goc: { sdt: '0900000000' } });
  ok(x.ma === 'XUNG_DOT' && x.banGhi && !lo(x).length, 'câu báo xung đột cũng không có tên', x);
  const n = goi(NV, 'nhanBanCongTrinh', { id: CT, thongTin: { tenKhach: '', sdt: '0912000111' }, chepSoDo: true });
  ok(n.ok && !lo(n).length && ctGoc(n.data.id).tenKhach === 'Đồng Hải Phát', 'tạo từ đơn cũ, để trống tên = giữ tên đơn gốc', n);
  ok(!goi(QT, 'nhanBanCongTrinh', { id: CT, thongTin: { tenKhach: '' } }).ok, 'người thấy tên thì vẫn bắt buộc nhập tên');
  const t = goi(NV, 'taoCongTrinh', { thongTin: { tenKhach: 'Chị Mai mới' } });
  ok(t.ok && !lo(t).length && ctGoc(t.data.id).tenKhach === 'Chị Mai mới', 'tạo mới lưu đúng tên', t);
});

phan('Tên thật cho bản in / tệp xuất (tenKhachIn)', () => {
  const ds = goi(QT, 'khoiDong', {}).data.congTrinh, that = {}; ds.forEach(c => { that[c.id] = c.tenKhach; });
  const r = goi(NV, 'tenKhachIn', { congTrinh: Object.keys(that) });
  ok(r.ok && JSON.stringify(r.data.ten) === JSON.stringify(Object.assign({}, r.data.ten, that)) && Object.keys(r.data.ten).length === ds.length, 'nhân viên bị ẩn: lấy được tên lúc xuất', r);
  ok(goi(XEM, 'tenKhachIn', { congTrinh: [CT] }).data.ten[CT] === 'Đồng Hải Phát', 'vai trò Xem cũng in được có tên');
  const cua = goi(THO, 'khoiDong', {}).data.congTrinh.map(c => c.id), t = goi(THO, 'tenKhachIn', { congTrinh: Object.keys(that) }).data.ten;
  ok(cua.length && Object.keys(t).sort().join() === cua.slice().sort().join() && cua.length < ds.length, 'thợ: chỉ công trình được giao', [cua, t]);
  ok(Object.keys(goi(NV, 'tenKhachIn', { congTrinh: ['TK-99-999'] }).data.ten).length === 0 && Object.keys(goi(NV, 'tenKhachIn', {}).data.ten).length === 0, 'mã lạ / không có mã → không trả gì');
  goi(QT, 'suaCongTrinh', { id: CT, thayDoi: { tenKhach: 'Tên sau khi chốt' } });
  ok(goi(NV, 'tenKhachIn', { congTrinh: [CT], ban: CT + ':bao_gia:v1' }).data.ten[CT] === 'Đồng Hải Phát' && goi(NV, 'tenKhachIn', { congTrinh: [CT] }).data.ten[CT] === 'Tên sau khi chốt', 'in lại bản chốt: tên đúng như lúc chốt');
  goi(QT, 'suaCongTrinh', { id: CT, thayDoi: { tenKhach: 'Đồng Hải Phát' } });
  ok(!lo(goi(NV, 'khoiDong', {})).length && !lo(goi(NV, 'docBanChot', { id: CT + ':bao_gia:v1' })).length, 'các lệnh khác vẫn không trả tên');
});

phan('Tắt lại', () => {
  ['tho', 'nhan_vien', 'xem'].forEach(v => goi(QT, 'luuAnTen', { vaiTro: v, an: false }));
  const r = goi(NV, 'khoiDong', {}).data;
  ok(r.anTenKhach === false && lo(r).length === TEN.length, 'nhân viên thấy lại tên');
  ok(J(g('dbDocBang_')(ss, 'NhatKy')).filter(e => e.banGhi === 'anTenKhach').length === 6, 'mỗi lần bật / tắt có một dòng nhật ký');
});

console.log('\n' + (soLoi ? '✗ ' : '✓ ') + soLoi + ' lỗi, ' + soDat + ' phép kiểm đạt.');
process.exit(soLoi ? 1 : 0);
