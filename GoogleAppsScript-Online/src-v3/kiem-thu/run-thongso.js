#!/usr/bin/env node
// Kiểm thử GĐ13b: form thông số đầu tab Số đo, lệnh suaThongSo (server/CongTrinh.gs).
// Thợ sửa được 4 ô (loại kính, sập, sơn ngoài, lưu ý) ở công trình mình phụ trách, không sửa được ô khác, không thấy giaTri.
// Chạy: node kiem-thu/run-thongso.js
'use strict';
const { moTruong, gieoMau } = require('./gia-lap');
let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet).slice(0, 400) : '')); } }
function phan(ten, fn) { nhom = ten; const t = soLoi; fn(); console.log((soLoi === t ? '✓ ' : '✗ ') + ten); }

const D = moTruong(); gieoMau(D);
const g = D.g, ss = D.ss;
const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(g('api')(lenh, p ? JSON.stringify(p) : '')); };
const NV = 'nv@gmail.com', THO = 'tho@gmail.com', XEM = 'xem@gmail.com';
const CT = 'TK-26-033', NGOAI = 'TK-26-028'; // 033 có bước giao cho Phú (tho@), 028 thì không
const ct = id => g('dbTim_')(ss, 'CongTrinh', id);
const DomKeo = c => g('DomCongTrinh').mauKeo(c);

phan('Thợ sửa thông số công trình mình phụ trách', () => {
  const v = ct(CT).version, kinh = 'Kính An Toàn 8.38 mm Hải Long Màu Trà';
  const r = goi(THO, 'suaThongSo', { id: CT, thayDoi: { loaiKinh: kinh, mauSonNgoai: 'Không', luuY: 'Bát to = 4, Kẹp định vị = 6' }, version: v, goc: { loaiKinh: ct(CT).loaiKinh || '' } });
  ok(r.ok && r.data.banGhi.loaiKinh === kinh && r.data.banGhi.mauSonNgoai === 'Không' && r.data.banGhi.giaTri === undefined, 'lưu 3 ô, câu trả lời không có giaTri', r);
  ok(ct(CT).luuY === 'Bát to = 4, Kẹp định vị = 6' && ct(CT).version === v + 1, 'ghi vào CongTrinh, tăng version');
  const nk = g('dbDocBang_')(ss, 'NhatKy').filter(x => x.banGhi === CT && x.ghiChu === 'sửa thông số');
  ok(nk.length === 1, 'có nhật ký "sửa thông số"', nk.length);
});

phan('Chặn: ô khác, công trình không giao, vai trò Xem, xung đột', () => {
  const ten = ct(CT).tenKhach;
  const r = goi(THO, 'suaThongSo', { id: CT, thayDoi: { tenKhach: 'Tên khác', sdt: '0900000000', loaiSap: 'Sập 38mm' } });
  ok(r.ok && ct(CT).tenKhach === ten && ct(CT).loaiSap === 'Sập 38mm' && !ct(CT).sdt, 'chỉ nhận 4 ô, bỏ tên và số điện thoại', [ct(CT).tenKhach, ct(CT).sdt]);
  ok(/không có gì để lưu/i.test(goi(THO, 'suaThongSo', { id: CT, thayDoi: { diaChi: 'x' } }).error), 'không có ô hợp lệ → báo');
  ok(/chưa giao việc/.test(goi(THO, 'suaThongSo', { id: NGOAI, thayDoi: { loaiSap: 'x' } }).error) && ct(NGOAI).loaiSap !== 'x', 'thợ không sửa được công trình không giao');
  ok(!goi(XEM, 'suaThongSo', { id: CT, thayDoi: { loaiSap: 'x' } }).ok && ct(CT).loaiSap === 'Sập 38mm', 'vai trò Xem bị chặn');
  ok(goi(NV, 'suaThongSo', { id: NGOAI, thayDoi: { loaiSap: 'Sập 25mm' } }).ok && ct(NGOAI).loaiSap === 'Sập 25mm', 'nhân viên sửa được mọi công trình');
  const v = ct(CT).version;
  goi(NV, 'suaThongSo', { id: CT, thayDoi: { loaiSap: 'Sập 25mm' }, version: v, goc: { loaiSap: 'Sập 38mm' } });
  const x = goi(THO, 'suaThongSo', { id: CT, thayDoi: { loaiSap: 'Khung hèm' }, version: v, goc: { loaiSap: 'Sập 38mm' } });
  ok(!x.ok && ct(CT).loaiSap === 'Sập 25mm', 'người khác vừa sửa đúng ô này → xung đột, không ghi đè', x.error);
});

phan('17/12/2026 · Màu keo: theo màu sập, sửa được, đổi màu sập thì keo theo', () => {
  const C2 = CT;
  goi(NV, 'suaCongTrinh', { id: C2, thayDoi: { loaiSap: 'Sập 25mm, Màu sập: Màu ghi', mauSonNgoai: 'Không' } });
  ok(!ct(C2).mauKeo && DomKeo(ct(C2)) === 'Màu ghi', 'chưa ghi màu keo → theo màu sập');
  let r = goi(THO, 'suaThongSo', { id: C2, thayDoi: { mauKeo: 'Màu Trắng' }, version: ct(C2).version, goc: { mauKeo: '' } });
  ok(r.ok && ct(C2).mauKeo === 'Màu Trắng' && r.data.banGhi.mauKeo === 'Màu Trắng', 'thợ sửa ô Màu keo (khác màu sập) → lưu', r);
  r = goi(THO, 'suaThongSo', { id: C2, thayDoi: { loaiSap: 'Sập 38mm, Màu sập: Màu ghi' }, version: ct(C2).version, goc: { loaiSap: 'Sập 25mm, Màu sập: Màu ghi' } });
  ok(r.ok && ct(C2).mauKeo === 'Màu Trắng', 'chỉ đổi loại sập (cùng màu) → giữ màu keo riêng');
  r = goi(NV, 'suaCongTrinh', { id: C2, thayDoi: { loaiSap: 'Sập 38mm, Màu sập: Màu đen' }, version: ct(C2).version, goc: { loaiSap: 'Sập 38mm, Màu sập: Màu ghi' } });
  ok(r.ok && ct(C2).mauKeo === '' && r.data.banGhi.mauKeo === '' && DomKeo(ct(C2)) === 'Màu đen', 'Sửa thông tin đổi màu sập → keo lấy màu sập mới', ct(C2).mauKeo);
  goi(THO, 'suaThongSo', { id: C2, thayDoi: { mauKeo: 'Ghi bạc' } });
  goi(THO, 'suaThongSo', { id: C2, thayDoi: { mauSonNgoai: 'Đen mờ' } });
  ok(ct(C2).mauKeo === '' && DomKeo(ct(C2)) === 'Đen mờ', 'chọn sơn ngoài màu khác → keo theo màu sơn (màu sập thật)', [ct(C2).mauKeo, DomKeo(ct(C2))]);
  goi(THO, 'suaThongSo', { id: C2, thayDoi: { loaiSap: 'Sập 25mm, Màu sập: Màu Trắng', mauKeo: 'Ghi bạc' } });
  ok(ct(C2).mauKeo === 'Ghi bạc', 'gửi kèm màu keo cùng lúc đổi màu sập → lấy màu keo gửi lên');
  ok(/chưa giao việc/.test(goi(THO, 'suaThongSo', { id: NGOAI, thayDoi: { mauKeo: 'x' } }).error), 'thợ không sửa màu keo công trình không giao');
});

console.log(soLoi ? '\n✗ ' + soLoi + ' lỗi, ' + soDat + ' phép kiểm đạt.' : '\n✓ ' + soDat + ' phép kiểm đạt.');
process.exit(soLoi ? 1 : 0);
