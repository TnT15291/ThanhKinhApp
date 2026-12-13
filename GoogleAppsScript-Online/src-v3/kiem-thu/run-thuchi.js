#!/usr/bin/env node
// Kiểm thử GĐ6 · Thu chi (KE-HOACH.md mục 5: "E2E-07 đủ phần tiền; tổng đã thu/còn nợ của 10 công trình thử khớp tính tay; số 0 khác chưa xác định").
// Chạy: node kiem-thu/run-thuchi.js — phải ra 0 lỗi trước khi build/push (chạy cùng node kiem-thu/run.js).
'use strict';
const { moTruong, gieoMau } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet) : '')); } }
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const T = moTruong();
const { DomCongNo: CN, DomCongTrinh, DomChung } = T.g('({ DomCongNo, DomCongTrinh, DomChung })');
const BUOC = T.g('V3_BUOC_MAC_DINH').map((b, i) => ({ ma: b[0], ten: b[1], thuTu: i + 1, thuTien: b[2] }));

function moi() {
  const D = moTruong(); gieoMau(D);
  const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const tao = ten => goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: ten } }).data.id;
  const datGia = (id, giaTri) => D.g('dbGhi_')(D.ss, 'CongTrinh', id, { giaTri }, {}, 'giả lập chốt báo giá');
  let n = 0;
  const thu = (id, soTien, ngay, buoc, them) => goi('nv@gmail.com', 'ghiPhieu', { bang: 'ThanhToan', id: 'PT-thu' + String(++n).padStart(4, '0'), congTrinh: id, du: Object.assign({ ngay, soTien, buoc: buoc || '' }, them || {}) });
  const chi = (id, loai, soTien, ngay, them) => goi('nv@gmail.com', 'ghiPhieu', { bang: 'ChiPhi', id: 'CP-chi' + String(++n).padStart(4, '0'), congTrinh: id, du: Object.assign({ loai, ngay, soTien }, them || {}) });
  return { D, goi, tao, datGia, thu, chi };
}

phan('Đọc số tiền người dùng gõ', () => {
  const ca = [[2000000, 2000000], ['2000000', 2000000], ['2.000.000', 2000000], ['2,000,000', 2000000], ['2tr', 2000000], ['2,5tr', 2500000], ['2.5 triệu', 2500000],
    ['500k', 500000], ['500 nghìn', 500000], ['1 tỷ', 1e9], ['2.000.000 đ', 2000000], ['1.500.000đ', 1500000], ['3 TR', 3000000], ['1.284', 1284], ['', null], ['abc', null], ['2tr5', null]];
  const sai = ca.filter(([v, kq]) => CN.docTien(v) !== kq).map(([v, kq]) => [v, CN.docTien(v), kq]);
  ok(!sai.length, 'các cách gõ thường gặp', sai);
});

phan('Kiểm tra phiếu thu và khoản chi', () => {
  const a = CN.sachPhieu({ ngay: '3/12/2026', soTien: '2tr', buoc: 'b03', hinhThuc: 'chuyen_khoan', nguoiThu: '  Tân ', ghiChu: 'cọc' }, ['b03']);
  ok(a.ok && a.sach.ngay === '2026-12-03' && a.sach.soTien === 2000000 && a.sach.hinhThuc === 'chuyen_khoan' && a.sach.nguoiThu === 'Tân', 'phiếu hợp lệ, chuẩn hóa ngày/tiền', a);
  const b = CN.sachPhieu({ ngay: '31/2/2026', soTien: '0', buoc: 'b99', hinhThuc: 'la' }, ['b03']);
  ok(!b.ok && b.loi.ngay && b.loi.soTien && b.loi.buoc && b.sach.hinhThuc === 'tien_mat', 'ngày sai, tiền 0, bước lạ bị chặn; hình thức lạ → tiền mặt', b.loi);
  ok(!CN.sachPhieu({ ngay: '2026-12-01', soTien: '-5' }).ok, 'tiền âm bị chặn');
  const c = CN.sachChi({ loai: 'nhan_cong', ngay: '2026-12-05', soTien: '1,5tr', nhaCungCap: 'Hải' });
  ok(c.ok && c.sach.soTien === 1500000, 'khoản chi hợp lệ', c);
  ok(!!CN.sachChi({ loai: 'abc', ngay: '2026-12-05', soTien: 1 }).loi.loai, 'loại chi lạ bị chặn');
});

phan('E2E-07 (phần tiền) · YC-067, 068, 069: báo giá 10tr, thu cọc 2tr + đợt 2 3tr', () => {
  const { D, goi, tao, datGia, thu } = moi();
  const id = tao('Anh Bình, Gia Lâm');
  const tinhCT = () => { const kd = goi('nv@gmail.com', 'khoiDong').data; return DomCongTrinh.dsDong({ congTrinh: kd.congTrinh, buoc: kd.buoc, thanhToan: kd.thanhToan, dsBuoc: kd.danhMuc.buoc }, '2026-12-16').find(d => d.id === id); };
  ok(tinhCT().giaTri === null && tinhCT().conNo === null, 'chưa chốt báo giá: còn nợ chưa xác định (không phải 0)');
  datGia(id, 10000000);
  const p1 = thu(id, '2tr', '03/12/2026', 'b03', { ghiChu: 'cọc' }), p2 = thu(id, '3.000.000', '2026-12-10', 'b06', { hinhThuc: 'chuyen_khoan' });
  ok(p1.ok && p2.ok && p1.data.moi && p1.data.banGhi.soTien === 2000000, 'ghi 2 phiếu thu', [p1, p2]);
  const d = tinhCT();
  ok(d.daThu === 5000000 && d.conNo === 5000000, 'đã thu 5tr, còn nợ 5tr', [d.daThu, d.conNo]);
  const tc = goi('nv@gmail.com', 'docThuChi', { congTrinh: id }).data;
  const tb = CN.theoBuoc(tc.thanhToan, id);
  ok(tb.b03 === 2000000 && tb.b06 === 3000000, 'tiền theo bước (thay ô Tiền liên quan N6:X6)', tb);
  ok(tc.thanhToan.some(r => r.ghiChu === 'cọc' && r.ngay === '2026-12-03' && r.nguoiThu === ''), 'phiếu có ngày, ghi chú, gắn công trình (YC-072)');
  const nk = J(D.g('dbDocBang_')(D.ss, 'NhatKy')).filter(r => r.bang === 'ThanhToan' && String(r.banGhi).indexOf('PT-thu') === 0);
  ok(nk.length === 2 && nk.every(r => r.boi === 'nv@gmail.com' && r.hanhDong === 'them'), 'nhật ký: mỗi phiếu một dòng, có người ghi');
  // Thu nốt 5tr → tất toán
  thu(id, 5000000, '2026-12-20', 'b11');
  const bang = CN.bangCongNo(Object.assign({ congTrinh: goi('nv@gmail.com', 'khoiDong').data.congTrinh, dsBuoc: BUOC, homNay: '2026-12-20' }, goi('nv@gmail.com', 'docThuChi').data)).find(x => x.id === id);
  ok(bang.conNo === 0 && bang.tinhTrang === 'tat_toan' && bang.thuCuoi === '2026-12-20', 'thu đủ: tất toán, ngày thu gần nhất', bang);
});

phan('Gửi lại khi mất mạng không ghi trùng; sửa (gộp/xung đột); xóa + khôi phục', () => {
  const { D, goi, tao, datGia } = moi();
  const id = tao('Chị Mai'); datGia(id, 20000000);
  const p = { bang: 'ThanhToan', id: 'PT-lan1abcdef', congTrinh: id, du: { ngay: '2026-12-01', soTien: 4000000, buoc: 'b03' } };
  const a = goi('nv@gmail.com', 'ghiPhieu', p), b = goi('nv@gmail.com', 'ghiPhieu', p);
  ok(a.data.moi && b.data.daCo && J(D.g('dbDocBang_')(D.ss, 'ThanhToan')).filter(r => r.congTrinh === id).length === 1, 'gửi 2 lần cùng mã: chỉ 1 phiếu');
  ok(!goi('nv@gmail.com', 'ghiPhieu', Object.assign({}, p, { id: 'PT-1' })).ok, 'mã phiếu sai dạng bị chặn');
  const goc = { ngay: '2026-12-01', soTien: '4000000', buoc: 'b03', hinhThuc: 'tien_mat', nguoiThu: '', ghiChu: '' };
  // Hai người cùng mở phiếu (version 1). Người A sửa ghi chú, người B sửa số tiền → gộp.
  const sA = goi('nv@gmail.com', 'ghiPhieu', Object.assign({}, p, { du: Object.assign({}, goc, { ghiChu: 'tiền mặt tại nhà' }), version: 1, goc }));
  const sB = goi('chu@gmail.com', 'ghiPhieu', Object.assign({}, p, { du: Object.assign({}, goc, { soTien: '4,5tr' }), version: 1, goc }));
  const cur = J(D.g('dbTim_')(D.ss, 'ThanhToan', 'PT-lan1abcdef'));
  ok(sA.ok && sB.ok && sB.data.gop && cur.soTien === 4500000 && cur.ghiChu === 'tiền mặt tại nhà' && cur.version === 3, 'khác trường: gộp cả hai', cur);
  const sC = goi('nv@gmail.com', 'ghiPhieu', Object.assign({}, p, { du: Object.assign({}, goc, { soTien: 5000000 }), version: 1, goc }));
  ok(!sC.ok && sC.ma === 'XUNG_DOT' && sC.chiTiet.some(x => x.truong === 'soTien'), 'cùng trường số tiền: xung đột, không ghi', sC);
  // Xóa + khôi phục
  const x = goi('nv@gmail.com', 'xoaPhieu', { bang: 'ThanhToan', id: 'PT-lan1abcdef', version: cur.version });
  ok(x.ok && x.data.banGhi.trangThai === 'da_xoa' && !goi('nv@gmail.com', 'docThuChi', { congTrinh: id }).data.thanhToan.length, 'xóa: phiếu biến khỏi thu chi');
  ok(goi('nv@gmail.com', 'khoiDong').data.thanhToan.every(r => r.congTrinh !== id), 'khởi động không còn phiếu đã xóa');
  const k = goi('nv@gmail.com', 'xoaPhieu', { bang: 'ThanhToan', id: 'PT-lan1abcdef', version: x.data.banGhi.version, khoiPhuc: true });
  ok(k.ok && k.data.banGhi.trangThai === '' && goi('nv@gmail.com', 'docThuChi', { congTrinh: id }).data.thanhToan.length === 1, 'khôi phục: phiếu trở lại', k);
  ok(!goi('nv@gmail.com', 'ghiPhieu', Object.assign({}, p, { id: 'PT-khongco123', version: 3 })).ok, 'sửa phiếu không có: báo lỗi');
  // Phiếu chuyển từ file cũ (GĐ9) có mã TH-/CH- do dbThem tự sinh: vẫn sửa được, nhưng không tạo mới bằng mã đó
  const cuTH = J(D.g('dbThem_')(D.ss, 'ThanhToan', { congTrinh: id, ngay: '2026-11-20', soTien: 1000000, buoc: 'b03', trangThai: '' }));
  const gocTH = { ngay: '2026-11-20', soTien: '1000000', buoc: 'b03', hinhThuc: '', nguoiThu: '', ghiChu: '' };
  const sTH = goi('nv@gmail.com', 'ghiPhieu', { bang: 'ThanhToan', id: cuTH.id, congTrinh: id, du: Object.assign({}, gocTH, { ghiChu: 'từ V2.3' }), version: cuTH.version, goc: gocTH });
  ok(/^TH-/.test(cuTH.id) && sTH.ok && sTH.data.banGhi.ghiChu === 'từ V2.3', 'phiếu chuyển từ file cũ (mã TH-…) sửa được', sTH.error || cuTH.id);
  ok(!goi('nv@gmail.com', 'ghiPhieu', Object.assign({}, p, { id: 'TH-moitaoabc' })).ok, 'tạo mới bằng mã không phải PT- bị chặn');
});

phan('Chi phí, giá vốn, lãi gộp; dòng tự động chỉ đọc (YC-070)', () => {
  const { D, goi, tao, datGia, chi } = moi();
  const id = tao('Anh Sơn'); datGia(id, 30000000);
  chi(id, 'nhan_cong', '3tr', '2026-12-12', { nhaCungCap: 'Hải' }); chi(id, 'khac', 500000, '2026-12-13', { ghiChu: 'xe chở kính' }); chi(id, 'vat_tu', '1.200.000', '2026-12-11');
  D.g('dbThem_')(D.ss, 'ChiPhi', { id: id + ':kinh_nhap', congTrinh: id, loai: 'kinh_nhap', ngay: '2026-12-09', soTien: 15000000, tuDong: true, nhaCungCap: 'Kính Hải Long' });
  const tc = goi('nv@gmail.com', 'docThuChi', { congTrinh: id }).data;
  const r = CN.tinh({ id, giaTri: 30000000 }, tc.thanhToan, tc.chiPhi);
  ok(r.chiPhi.kinh_nhap === 15000000 && r.chiPhi.nhan_cong === 3000000 && r.chiPhi.vat_tu === 1200000 && r.chiPhi.khac === 500000 && r.tongChi === 19700000 && r.loiNhuanGop === 10300000, 'giá vốn theo loại, lãi gộp = 30tr − 19,7tr', r);
  const tu = goi('nv@gmail.com', 'ghiPhieu', { bang: 'ChiPhi', id: 'CP-' + 'x'.repeat(8), congTrinh: id, du: { loai: 'khac', ngay: '2026-12-01', soTien: 1 } });
  ok(tu.ok, 'thêm khoản chi tay');
  const D2 = J(D.g('dbTim_')(D.ss, 'ChiPhi', id + ':kinh_nhap'));
  ok(!goi('nv@gmail.com', 'xoaPhieu', { bang: 'ChiPhi', id: id + ':kinh_nhap', version: D2.version }).ok, 'không xóa tay được chi phí kính nhập tự động');
  ok(!goi('nv@gmail.com', 'ghiPhieu', { bang: 'ChiPhi', id: id + ':kinh_nhap', congTrinh: id, du: { loai: 'kinh_nhap', ngay: '2026-12-09', soTien: 1 }, version: 1 }).ok, 'không sửa được qua ghiPhieu (mã không phải CP-…)');
  const sai = goi('nv@gmail.com', 'ghiPhieu', { bang: 'ChiPhi', id: 'CP-saisaisai', congTrinh: id, du: { loai: 'khac', ngay: '', soTien: 'abc' } });
  ok(!sai.ok && sai.ma === 'DU_LIEU' && sai.chiTiet.ngay && sai.chiTiet.soTien, 'thiếu ngày, tiền sai: báo từng ô', sai);
});

phan('Quyền: Xem chỉ đọc, công trình đã xóa', () => {
  const { goi, tao, thu } = moi();
  const id = tao('Cô Hằng');
  ok(goi('xem@gmail.com', 'docThuChi').ok && !goi('xem@gmail.com', 'ghiPhieu', { bang: 'ThanhToan', id: 'PT-xemxem01', congTrinh: id, du: { ngay: '2026-12-01', soTien: 1 } }).ok, 'Xem: đọc được, không ghi được');
  ok(!goi('la@gmail.com', 'docThuChi').ok, 'người lạ bị chặn');
  ok(!thu(id, 1000, '2026-12-01', 'b99').ok, 'bước không có trong quy trình bị chặn');
  goi('nv@gmail.com', 'xoaCongTrinh', { id, version: 1, trangThaiCu: 'dang_lam' });
  ok(!thu(id, 1000, '2026-12-01').ok, 'công trình đã xóa: không ghi phiếu');
});

phan('Thu chi theo tài khoản: Quản trị, Nhân viên thấy hết; Thợ (Phú) chỉ thấy khoản mình thu / chi', () => {
  const { D, goi, tao, datGia, thu, chi } = moi();
  const THO = 'tho@gmail.com', giao = 'TK-26-033', ngoai = tao('Chị Ngoài'), xoa = tao('Anh Xóa'); // TK-26-033 có bước giao cho Phú
  datGia(ngoai, 50000000);
  const id = r => r.data.banGhi.id;
  const cua = [thu(giao, 2000000, '2026-12-01', 'b03', { nguoiThu: 'phú' }), thu(ngoai, 3000000, '2026-12-02', '', { nguoiThu: 'Tuấn, Phú' }), thu(xoa, 9000000, '2026-12-02', '', { nguoiThu: 'Phú' })].map(id);
  const chiCua = id(chi(ngoai, 'khac', 150000, '2026-12-03', { nguoiChi: 'Phú', nhaCungCap: 'Cây xăng' }));
  thu(giao, 7000000, '2026-12-01', 'b03', { nguoiThu: 'Tuấn' }); thu(giao, 1000000, '2026-12-01', 'b03');
  thu(giao, 1100000, '2026-12-01', 'b03', { nguoiThu: 'Phúc' });
  chi(giao, 'nhan_cong', 800000, '2026-12-03', { nhaCungCap: 'Phú', nguoiChi: 'Tuấn' }); chi(giao, 'vat_tu', 900000, '2026-12-03');
  goi('nv@gmail.com', 'xoaCongTrinh', { id: xoa, version: 1, trangThaiCu: 'dang_lam' });

  const t = goi(THO, 'docThuChi');
  ok(t.ok && t.data.thanhToan.map(r => r.id).sort().join() === cua.slice(0, 2).sort().join(), 'phiếu thu: đúng phiếu ghi tên mình (không dấu, ô nhiều người), bỏ công trình đã xóa, không lẫn "Phúc"', t);
  ok(t.data.chiPhi.length === 1 && t.data.chiPhi[0].id === chiCua, 'khoản chi: chỉ khoản mình là Người chi; "Trả cho Phú" không tính', t.data.chiPhi);
  ok(t.data.congTrinh.length === 2 && t.data.congTrinh.find(c => c.id === ngoai).tenKhach === 'Chị Ngoài' && !/giaTri|@gmail|50000000/.test(JSON.stringify(t.data)), 'có tên công trình không giao cho mình; không có giá trị, email', t.data);
  const so = CN.soKy(t.data, '2026-12-01', '2026-12-31');
  ok(so.thu === 5000000 && so.chi === 150000 && so.dong.find(d => d.kieu === 'chi').nguoiChi === 'Phú', 'sổ của thợ: thu 5tr, chi 150k', so);
  ok(goi(THO, 'docThuChi', { congTrinh: giao }).data.thanhToan.length === 1 && !goi(THO, 'docThuChi', { congTrinh: giao }).data.chiPhi.length, 'lọc theo công trình');
  ok(!goi(THO, 'khoiDong').data.thanhToan.length && !goi(THO, 'chiTiet', { id: giao }).data.thanhToan.length, 'khoiDong, chiTiet vẫn không gửi phiếu thu cho thợ');
  ok(!goi(THO, 'xoaPhieu', { bang: 'ChiPhi', id: chiCua, version: 1 }).ok && t.data.thanhToan.concat(t.data.chiPhi).every(r => !r.duocSua && r.version === undefined), 'khoản nhân viên ghi hộ: thợ chỉ xem');
  ['nv@gmail.com', 'chu@gmail.com'].forEach(e => { const r = goi(e, 'docThuChi', { congTrinh: giao }).data; ok(r.thanhToan.length === 4 && r.chiPhi.length === 2 && !r.congTrinh, e + ' thấy hết', r); });
  goi('chu@gmail.com', 'luuAnTen', { vaiTro: 'tho', an: true });
  ok(goi(THO, 'docThuChi').data.congTrinh.every(c => c.tenKhach === ''), 'bật ẩn tên với Thợ: không có tên khách');
  D.g('dbGhi_')(D.ss, 'NguoiDung', THO, { tenTho: '' }, {}, 'thử');
  const k = goi(THO, 'docThuChi').data;
  ok(!k.thanhToan.length && !k.chiPhi.length, 'tài khoản thợ chưa có tên: không thấy khoản nào (kể cả khoản để trống người thu)', k);
});

phan('Thợ tự ghi khoản đã thu / đã chi', () => {
  const { D, goi, tao, datGia, thu } = moi();
  const THO = 'tho@gmail.com', NV = 'nv@gmail.com', giao = 'TK-26-033', ngoai = tao('Chị Ngoài');
  datGia(giao, 50000000);
  const dem = () => goi(NV, 'docThuChi').data, cu = dem();
  const pt = { bang: 'ThanhToan', id: 'PT-thotho01', congTrinh: giao, du: { ngay: '2026-12-05', soTien: '2tr', hinhThuc: 'tien_mat', nguoiThu: 'Tuấn' } };
  const cp = { bang: 'ChiPhi', id: 'CP-thotho01', congTrinh: giao, du: { loai: 'vat_tu', ngay: '2026-12-05', soTien: 150000, nhaCungCap: 'Cửa hàng keo', nguoiChi: 'Tuấn' } };
  const a = goi(THO, 'ghiPhieu', pt), b = goi(THO, 'ghiPhieu', cp);
  ok(a.ok && a.data.banGhi.nguoiThu === 'Phú' && a.data.banGhi.soTien === 2000000 && a.data.banGhi.duocSua && a.data.banGhi.version === 1, 'ghi phiếu thu: luôn đứng tên tài khoản, không theo tên gửi lên', a);
  ok(b.ok && b.data.banGhi.nguoiChi === 'Phú' && b.data.banGhi.duocSua, 'ghi khoản chi', b);
  ok(!/@gmail|giaTri|50000000/.test(JSON.stringify([a, b])), 'câu trả lời không có email, giá trị');
  ok(goi(THO, 'ghiPhieu', pt).data.daCo && dem().thanhToan.length === cu.thanhToan.length + 1, 'gửi lại: không ghi hai lần');
  const n = dem(); ok(n.thanhToan.some(r => r.id === pt.id && r.taoBoi === THO) && n.chiPhi.some(r => r.id === cp.id), 'nhân viên thấy khoản thợ ghi, biết ai ghi');
  const t = goi(THO, 'docThuChi').data; ok(t.thanhToan.length === 1 && t.chiPhi.length === 1 && t.thanhToan[0].duocSua, 'thợ thấy khoản vừa ghi', t);
  // Sửa
  const s = goi(THO, 'ghiPhieu', Object.assign({}, pt, { version: 1, goc: { ngay: '2026-12-05', soTien: '2000000', buoc: '', hinhThuc: 'tien_mat', nguoiThu: 'Phú', ghiChu: '' }, du: { ngay: '2026-12-05', soTien: 2500000, hinhThuc: 'tien_mat', nguoiThu: '' } }));
  ok(s.ok && s.data.banGhi.soTien === 2500000 && s.data.banGhi.nguoiThu === 'Phú' && s.data.banGhi.version === 2, 'sửa khoản mình ghi, tên giữ nguyên', s);
  goi(NV, 'ghiPhieu', Object.assign({}, pt, { version: 2, goc: { soTien: 2500000 }, du: { ngay: '2026-12-05', soTien: 2600000, hinhThuc: 'tien_mat', nguoiThu: 'Phú' } }));
  const x = goi(THO, 'ghiPhieu', Object.assign({}, pt, { version: 2, goc: { ngay: '2026-12-05', soTien: 2500000, hinhThuc: 'tien_mat' }, du: { ngay: '2026-12-05', soTien: 2700000, hinhThuc: 'tien_mat' } }));
  ok(!x.ok && x.ma === 'XUNG_DOT' && x.banGhi.version === 3 && !/@gmail/.test(JSON.stringify(x.banGhi)), 'nhân viên vừa sửa cùng ô: báo xung đột, không lộ email', x);
  // Chặn
  const xoaCua = goi(THO, 'xoaPhieu', { bang: 'ChiPhi', id: cp.id, version: 1 });
  ok(xoaCua.ok && xoaCua.data.banGhi.trangThai === 'da_xoa' && !goi(THO, 'docThuChi').data.chiPhi.length, 'xóa khoản mình ghi', xoaCua);
  ok(goi(THO, 'xoaPhieu', { bang: 'ChiPhi', id: cp.id, version: xoaCua.data.banGhi.version, khoiPhuc: true }).ok && goi(THO, 'docThuChi').data.chiPhi.length === 1, 'hoàn tác xóa');
  ok(/chưa giao việc/.test(goi(THO, 'ghiPhieu', Object.assign({}, pt, { id: 'PT-thotho02', congTrinh: ngoai })).error), 'công trình không giao cho mình: không ghi được');
  const ho = thu(giao, 1000000, '2026-12-01', '', { nguoiThu: 'Phú' }).data.banGhi, khac = thu(giao, 3000000, '2026-12-01', '', { nguoiThu: 'Tuấn' }).data.banGhi;
  [ho, khac].forEach(r => {
    const g = goi(THO, 'ghiPhieu', Object.assign({}, pt, { id: r.id })), v = goi(THO, 'ghiPhieu', Object.assign({}, pt, { id: r.id, version: 1 })), d = goi(THO, 'xoaPhieu', { bang: 'ThanhToan', id: r.id, version: 1 });
    ok([g, v, d].every(q => !q.ok && /tự mình ghi/.test(q.error)) && !/3000000/.test(JSON.stringify([g, v, d])), 'phiếu người khác ghi (' + r.nguoiThu + '): không sửa, xóa, đọc được qua mã', [g, v, d]);
  });
  ok(!goi('xem@gmail.com', 'ghiPhieu', Object.assign({}, pt, { id: 'PT-thotho03' })).ok, 'vai trò Xem vẫn không ghi được');
  D.g('dbGhi_')(D.ss, 'NguoiDung', THO, { tenTho: '' }, {}, 'thử');
  ok(/chưa có tên/.test(goi(THO, 'ghiPhieu', Object.assign({}, pt, { id: 'PT-thotho04' })).error), 'tài khoản chưa có tên: không ghi được');
});

phan('Khoản chi gắn với bước', () => {
  const { D, goi, tao } = moi();
  const NV = 'nv@gmail.com', THO = 'tho@gmail.com', id = tao('Cô Bước'), giao = 'TK-26-033';
  // Bảng đang chạy thiếu cả hai cột mới (nguoiChi, buoc ở cuối)
  const sh = D.ss.getSheetByName('ChiPhi'), bang = () => D.g('dbBang_')(D.ss, 'ChiPhi');
  const bo = ['nguoiChi', 'buoc'].map(c => bang().viTri[c]).sort((x, y) => y - x), n = bang().cot.length;
  for (let r = 1; r <= Math.max(1, sh.getLastRow()); r++) { const v = sh.getRange(r, 1, 1, n).getValues()[0]; bo.forEach(i => { v.splice(i, 1); v.push(''); }); sh.getRange(r, 1, 1, n).setValues([v]); }
  const du = { loai: 'khac', ngay: '2026-12-13', soTien: 150000, buoc: 'b02', ghiChu: 'Xăng xe đi đo' };
  const ghi = (ma, d, them, ai, ct) => goi(ai || NV, 'ghiPhieu', Object.assign({ bang: 'ChiPhi', id: ma, congTrinh: ct || id, du: d }, them));
  const a = ghi('CP-buoc0001', du);
  ok(a.ok && a.data.banGhi.buoc === 'b02' && a.data.banGhi.ghiChu === 'Xăng xe đi đo' && bang().viTri.buoc !== undefined && bang().viTri.nguoiChi !== undefined, 'lưu bước, tự thêm cột còn thiếu', a);
  ghi('CP-buoc0002', Object.assign({}, du, { soTien: 200000, ghiChu: 'Công đo' })); ghi('CP-buoc0003', Object.assign({}, du, { buoc: '', soTien: 70000 }));
  const ds = goi(NV, 'docThuChi', { congTrinh: id }).data, t = J(CN.theoBuoc(ds.chiPhi, id));
  ok(t.b02 === 350000 && t[''] === 70000 && CN.soKy({ congTrinh: [{ id }], chiPhi: ds.chiPhi }, '', '').dong.filter(d => d.buoc === 'b02').length === 2, 'tổng chi theo bước; sổ thu chi có bước', t);
  ok(/Không có bước/.test(ghi('CP-buoc0004', Object.assign({}, du, { buoc: 'b99' })).error), 'bước không có trong quy trình: chặn');
  const s = ghi('CP-buoc0001', { loai: 'khac', ngay: '2026-12-13', soTien: 160000, ghiChu: 'Xăng xe đi đo' }, { version: 1, goc: { soTien: 150000 } });
  ok(s.ok && s.data.banGhi.buoc === 'b02' && s.data.banGhi.soTien === 160000, 'sửa từ phiếu Sheets (không có ô Bước): giữ bước đang có', s);
  const x = ghi('CP-buoc0001', Object.assign({}, du, { soTien: 160000, buoc: 'b07' }), { version: 2, goc: { loai: 'khac', ngay: '2026-12-13', soTien: 160000, buoc: 'b02', ghiChu: 'Xăng xe đi đo' } });
  ok(x.ok && x.data.banGhi.buoc === 'b07', 'đổi bước', x);
  const p = ghi('CP-buoc0005', du, null, THO, giao);
  ok(p.ok && p.data.banGhi.buoc === 'b02' && goi(THO, 'docThuChi').data.chiPhi.find(r => r.id === 'CP-buoc0005').buoc === 'b02', 'thợ ghi và thấy bước của khoản mình chi', p);
});

phan('Cột "Người chi" ở bảng ChiPhi của file đang chạy (chưa có cột)', () => {
  const { D, goi, tao } = moi();
  const id = tao('Cô Cột'), sh = D.ss.getSheetByName('ChiPhi'), bang = () => D.g('dbBang_')(D.ss, 'ChiPhi');
  const i = bang().viTri.nguoiChi, n = bang().cot.length;
  for (let r = 1; r <= Math.max(1, sh.getLastRow()); r++) { const v = sh.getRange(r, 1, 1, n).getValues()[0]; v.splice(i, 1); v.push(''); sh.getRange(r, 1, 1, n).setValues([v]); }
  ok(bang().viTri.nguoiChi === undefined, 'giả lập bảng cũ');
  const p = { bang: 'ChiPhi', id: 'CP-cotcu001', congTrinh: id, du: { loai: 'khac', ngay: '2026-12-01', soTien: 5000 } };
  ok(goi('tho@gmail.com', 'docThuChi').ok && goi('nv@gmail.com', 'ghiPhieu', p).ok && bang().viTri.nguoiChi === undefined, 'chưa có cột: đọc được; trang bản cũ (không gửi Người chi) vẫn ghi được');
  const r = goi('nv@gmail.com', 'ghiPhieu', Object.assign({}, p, { id: 'CP-cotcu002', du: Object.assign({ nguoiChi: 'Phú' }, p.du) }));
  ok(r.ok && r.data.banGhi.nguoiChi === 'Phú' && J(D.g('dbTim_')(D.ss, 'ChiPhi', 'CP-cotcu001')).soTien === 5000, 'lần ghi đầu có Người chi: tự thêm cột, dòng cũ không lệch', r);
  const s = goi('nv@gmail.com', 'ghiPhieu', Object.assign({}, p, { id: 'CP-cotcu002', du: Object.assign({}, p.du, { soTien: 6000 }), version: 1, goc: p.du }));
  ok(s.ok && s.data.banGhi.soTien === 6000 && s.data.banGhi.nguoiChi === 'Phú', 'sửa từ phiếu Sheets (không có ô Người chi): giữ tên đang có', s);
});

// ---------- 10 công trình thử, số liệu tính tay ----------
// [tên, giá trị (null = chưa chốt), phiếu thu [ngày, tiền, bước], chi phí [loại, ngày, tiền], bước thu tiền chưa xong có hẹn]
const MUOI = [
  ['K01', 10000000, [['2026-11-20', 2000000, 'b03'], ['2026-12-05', 3000000, 'b06']], [['nhan_cong', '2026-12-06', 1000000]], ['b09', '2026-12-10']],
  ['K02', 25500000, [['2026-12-01', 25500000, 'b03']], [['kinh_nhap', '2026-12-02', 12000000]], null],
  ['K03', null, [['2026-12-03', 1000000, 'b03']], [], null],
  ['K04', 8000000, [], [['vat_tu', '2026-11-28', 700000]], ['b03', '2026-12-20']],
  ['K05', 12345678, [['2026-10-15', 5000000, ''], ['2026-12-15', 2345678, 'b06']], [['khac', '2026-12-16', 345678]], ['b09', '2026-12-01']],
  ['K06', 6000000, [['2026-12-08', 7000000, 'b11']], [], null],
  ['K07', null, [], [['nhan_cong', '2026-12-09', 800000]], ['b03', '2026-12-05']],
  ['K08', 40000000, [['2026-12-31', 10000000, 'b03'], ['2027-01-02', 10000000, 'b06']], [['kinh_nhap', '2026-12-30', 20000000], ['nhan_cong', '2027-01-03', 2000000]], ['b06', '2027-01-05']],
  ['K09', 1500000, [['2026-11-30', 500000, 'b03']], [], ['b06', '2026-12-17']],
  ['K10', 0, [], [], null]
];
// Tính tay (giấy nháp):
//  còn nợ: K01 5.000.000 · K02 0 · K03 chưa xác định · K04 8.000.000 · K05 5.000.000 · K06 trả thừa 1.000.000 · K07 chưa xác định
//          K08 20.000.000 · K09 1.000.000 · K10 0 (giá trị 0 là số thật, khác "chưa xác định")
//  tổng còn nợ = 5 + 8 + 5 + 20 + 1 = 39.000.000 (5 công trình); đã thu tổng = 5 + 25,5 + 1 + 7,345678 + 7 + 20 + 0,5 = 66.345.678
//  giá trị cộng (8 công trình có giá) = 10 + 25,5 + 8 + 12,345678 + 6 + 40 + 1,5 + 0 = 103.345.678
//  quá hạn (ngày 2026-12-16, còn nợ, bước thu hẹn trước hôm nay): K01 (b09 10/12, 6 ngày), K05 (b09 01/12, 15 ngày) → 10.000.000; K04 hẹn 20/12, K09 hẹn 17/12 chưa quá
//  tháng 12/2026: thu = 3 + 25,5 + 1 + 2,345678 + 7 + 10 = 48.845.678 · chi = 1 + 12 + 0,345678 + 0,8 + 20 = 34.145.678
//  lãi gộp (có giá): K01 9tr · K02 13,5tr · K04 7,3tr · K05 12tr · K06 6tr · K08 18tr · K09 1,5tr · K10 0 → 67.300.000
phan('10 công trình thử: tổng đã thu / còn nợ / quá hạn / theo kỳ khớp tính tay (YC-071, 073, 074, 075)', () => {
  const { D, goi, tao, datGia, thu, chi } = moi();
  const ma = {};
  MUOI.forEach(([ten, gia, tt, cp, bt]) => {
    const id = ma[ten] = tao(ten);
    if (gia !== null) datGia(id, gia);
    tt.forEach(([ngay, tien, buoc]) => thu(id, tien, ngay, buoc));
    cp.forEach(([loai, ngay, tien]) => chi(id, loai, tien, ngay));
    if (bt) goi('nv@gmail.com', 'ghiBuoc', { congTrinh: id, buoc: bt[0], thayDoi: { ngay: bt[1], trangThai: 'Chưa làm' }, version: null, goc: {} });
  });
  const kd = goi('nv@gmail.com', 'khoiDong').data, tc = goi('nv@gmail.com', 'docThuChi').data;
  const ids = new Set(Object.values(ma));
  const du = { congTrinh: kd.congTrinh.filter(c => ids.has(c.id)), thanhToan: tc.thanhToan, chiPhi: tc.chiPhi, buoc: kd.buoc, dsBuoc: kd.danhMuc.buoc, homNay: '2026-12-16' };
  const bang = CN.bangCongNo(du), x = t => bang.find(d => d.id === ma[t]);
  ok(bang.length === 10, '10 dòng công nợ');
  const no = { K01: 5000000, K02: 0, K03: null, K04: 8000000, K05: 5000000, K06: -1000000, K07: null, K08: 20000000, K09: 1000000, K10: 0 };
  const sai = Object.keys(no).filter(t => x(t).conNo !== no[t]).map(t => [t, x(t).conNo, no[t]]);
  ok(!sai.length, 'còn nợ từng công trình khớp tính tay', sai);
  ok(x('K03').tinhTrang === 'chua_xac_dinh' && x('K03').daThu === 1000000 && x('K10').tinhTrang === 'tat_toan' && x('K10').giaTri === 0, 'YC-073: chưa chốt giá → chưa xác định (vẫn cộng đã thu); giá trị 0 là số thật');
  ok(x('K06').tinhTrang === 'tra_thua' && x('K06').traThua === 1000000, 'thu thừa 1tr được nhận ra');
  const t = CN.tongDong(bang);
  ok(t.conNo === 39000000 && t.soNo === 5 && t.daThu === 66345678 && t.giaTri === 103345678 && t.soChuaXacDinh === 2, 'tổng toàn bộ: còn nợ 39tr (5 CT), đã thu 66.345.678, giá trị 103.345.678, 2 chưa xác định', t);
  ok(t.quaHan === 10000000 && t.soQuaHan === 2 && x('K01').quaHan === 6 && x('K05').quaHan === 15 && x('K09').quaHan === 0, 'nợ quá hạn: K01 + K05 = 10tr', [t.quaHan, x('K01').quaHan, x('K05').quaHan]);
  ok(t.loiNhuanGop === 67300000, 'lãi gộp cộng công trình có giá = 67,3tr', t.loiNhuanGop);
  // YC-074: tổng theo tập đang lọc
  const conNo = CN.locCongNo(bang, 'con_no', ''), tn = CN.tongDong(conNo);
  ok(conNo.length === 5 && tn.conNo === 39000000 && tn.daThu === 5000000 + 0 + 7345678 + 20000000 + 500000, 'lọc "Còn nợ": 5 dòng, tổng chỉ của 5 dòng', tn);
  ok(CN.locCongNo(bang, 'qua_han', '').map(d => d.id).sort().join() === [ma.K01, ma.K05].sort().join(), 'lọc "Quá hạn thu"');
  ok(CN.locCongNo(bang, 'tat_toan', '').length === 3 && CN.locCongNo(bang, 'chua_xac_dinh', '').length === 2, 'lọc "Đã tất toán" (K02, K06, K10) và "Chưa xác định" (K03, K07)');
  ok(CN.locCongNo(bang, 'tat_ca', 'k08').length === 1 && CN.locCongNo(bang, 'con_no', 'K02').length === 0 && CN.locCongNo(bang, 'tat_ca', 'K02').length === 1, 'YC-083: khách tất toán ẩn khỏi "Còn nợ" nhưng vẫn tìm thấy ở "Tất cả"');
  // YC-075: theo khoảng thời gian
  const s12 = CN.soKy(du, '2026-12-01', '2026-12-31');
  ok(s12.thu === 48845678 && s12.chi === 34145678 && s12.soThu === 6 && s12.soChi === 5, 'tháng 12: thu 48.845.678, chi 34.145.678', [s12.thu, s12.chi, s12.soThu, s12.soChi]);
  ok(s12.dong.every(d => d.ngay >= '2026-12-01' && d.ngay <= '2026-12-31') && s12.dong[0].ngay === '2026-12-31', 'chỉ lấy giao dịch trong kỳ, mới trước');
  ok(s12.theoLoaiChi.kinh_nhap === 32000000 && s12.theoLoaiChi.nhan_cong === 1800000, 'chi theo loại trong kỳ', s12.theoLoaiChi);
  const het = CN.soKy(du, '', '');
  ok(het.thu === 66345678 && het.theoThang.map(m => m.thang).join() === '2027-01,2026-12,2026-11,2026-10' && het.theoThang[0].thu === 10000000 && het.theoThang[0].chi === 2000000, 'mọi thời gian + theo tháng', het.theoThang);
  ok(CN.soKy(du, '2026-11-01', '2026-11-30').thu === 2000000 + 500000, 'tháng 11 chỉ có 2 phiếu');
});

phan('Kỳ báo cáo và CSV', () => {
  ok(J(CN.ky('thang_nay', '2026-12-08')).tu === '2026-12-01' && CN.ky('thang_nay', '2026-12-08').den === '2026-12-31', 'tháng này');
  ok(CN.ky('thang_truoc', '2026-01-15').tu === '2025-12-01' && CN.ky('thang_truoc', '2026-03-15').den === '2026-02-28', 'tháng trước (qua năm, tháng 2)');
  ok(CN.ky('quy_nay', '2026-12-08').tu === '2026-10-01' && CN.ky('quy_nay', '2026-12-08').den === '2026-12-31', 'quý này');
  ok(CN.ky('nam_nay', '2026-06-01').tu === '2026-01-01' && CN.ky('tat_ca').tu === '', 'năm nay, tất cả');
  ok(CN.csv([['a;b', 'x"y', 'dòng\nhai', 5]]) === '"a;b";"x""y";"dòng\nhai";5', 'CSV: bọc ô có ; " xuống dòng');
});

phan('Công trình V2 chuyển sang (giá trị có sẵn, chưa có phiếu)', () => {
  const r = CN.bangCongNo({ congTrinh: [{ id: 'TK-26-007', tenKhach: 'TEST07', giaTri: 21120250 }, { id: 'TK-26-001', tenKhach: 'TEST01', giaTri: '' }], thanhToan: [], chiPhi: [], buoc: [], dsBuoc: BUOC, homNay: '2026-12-08' });
  ok(r[0].conNo === 21120250 && r[0].tinhTrang === 'con_no' && r[1].tinhTrang === 'chua_xac_dinh' && r[1].conNo === null, 'giá trị chuỗi rỗng = chưa xác định, không phải 0');
});

console.log('\n' + (soLoi ? '✗ ' + soLoi + ' lỗi, ' : '✓ 0 lỗi, ') + soDat + ' phép kiểm đạt.');
process.exit(soLoi ? 1 : 0);
