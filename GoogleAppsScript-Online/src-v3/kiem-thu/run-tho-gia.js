#!/usr/bin/env node
// Kiểm thử: Thợ không nhận được giá qua bất kỳ lệnh nào (13/12/2026). Giá mẫu là những số không trùng số đo,
// rồi quét câu trả lời của mọi lệnh thợ gọi được. Thêm lệnh mới cho thợ / xem thì thêm vào LENH (có phép kiểm nhắc).
// Chạy: node kiem-thu/run-tho-gia.js
'use strict';
const { moTruong, gieoMau, gieoDongHP } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet).slice(0, 600) : '')); } }
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const D = moTruong(); gieoMau(D);
const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
const NV = 'nv@gmail.com', QT = 'chu@gmail.com', THO = 'tho@gmail.com', XEM = 'xem@gmail.com';
const CT = 'TK-26-033', NGOAI = 'TK-26-028'; // 033 có bước giao cho Phú, 028 thì không
const CTU = D.g('DomChungTu'), TL = D.g('DomTaiLieu');

// ---------- Dữ liệu: báo giá, đặt kính, bảng kê, biên bản đã chốt ở cả hai công trình; danh mục có giá; tệp đã lưu Drive ----------
const tong = {};
phan('Chuẩn bị: chốt đủ 4 loại chứng từ, vật tư, danh mục có giá', () => {
  [CT, NGOAI].forEach(id => {
    gieoDongHP(D, id);
    const luu = (loai, doi) => ok(goi(NV, 'luuChungTu', { congTrinh: id, loai, doi }).ok, 'lưu nháp ' + loai);
    luu('bao_gia', { donGia: 665321, 'giaTang.pb': 701123, 'giaPhuKien.pk1': 1234567, 'giaPhuKien.pk2': 2345678 });
    luu('dat_kinh', { giaNhap: 421987, 'giaNhapTang.pb': 433219, nhaCungCap: 'Nhà máy A', ghiChuIn: 'mài cạnh' });
    luu('bien_ban', { noiDung: 'đã bàn giao' });
    ['bao_gia', 'dat_kinh', 'bang_ke', 'bien_ban'].forEach(loai => { const r = goi(NV, 'chotChungTu', { congTrinh: id, loai }); ok(r.ok, 'chốt ' + loai, r.error); (tong[id] = tong[id] || {})[loai] = r.ok ? r.data.ban.tong : null; });
  });
  ok(tong[CT].bao_gia > 1e6 && tong[CT].dat_kinh > 1e6, 'có tổng tiền', tong[CT]);
  D.g('dbThem_')(D.ss, 'DanhMuc', { id: 'loai_kinh:thu', loai: 'loai_kinh', ma: 'thu', ten: 'Kính thử', thuTu: 99, giaMacDinh: 712345 });
  D.g('dbThem_')(D.ss, 'DanhMuc', { id: 'phu_kien:thu', loai: 'phu_kien', ma: 'thu', ten: 'PK thử', thuTu: 99, giaMacDinh: 723456 });
  D.g('dbThem_')(D.ss, 'VatTu', { id: CT, xacNhan: {}, donVatTu: { dau: {}, dong: { keo: { gia: 734567 } }, them: [] } });
  const tep = (id, ten, ghiChu, taoBoi) => { D.env.email = taoBoi || NV; D.g('dbThem_')(D.ss, 'TaiLieu', { id, congTrinh: CT, fileId: 'F' + id, ten, mime: 'application/pdf', kichThuoc: 10, nhom: 'giay_to', ghiChu, trangThai: '' }); };
  tep('AN-baogia0001', 'TK-26-033 · Giấy tờ · 2026-12-09 0930 · Báo giá - Nhà chị Lan - TK-26-033 - v1.pdf', 'Báo giá – bản chốt v1 · nv lưu từ app');
  tep('AN-baogia0002', 'TK-26-033 · Giấy tờ · 2026-12-09 0930 · Báo giá - Nhà chị Lan - TK-26-033 - v1.pdf', 'người dùng sửa ghi chú');
  tep('AN-bangke0001', 'tên dài bị cắt.pdf', 'Bảng kê – bản nháp · nv lưu từ app');
  tep('AN-bienban001', 'TK-26-033 · Giấy tờ · 2026-12-09 0930 · Biên bản nghiệm thu - Nhà chị Lan - TK-26-033 - v1.xlsx', '');
  tep('AN-datkinh001', 'TK-26-033 · Giấy tờ · 2026-12-09 0930 · Đặt kính nhà máy - Nhà chị Lan - TK-26-033 - v1.pdf', 'Đặt kính nhà máy – bản chốt v1 · nv lưu từ app');
  tep('AN-banve00001', 'TK-26-033 · Giấy tờ · 2026-12-09 0930 · ban ve.pdf', 'bản vẽ khách gửi, báo giá sau');
  tep('AN-cuatho0001', 'TK-26-033 · Giấy tờ · 2026-12-09 0930 · Báo giá - cửa hàng keo.pdf', '', THO);
});

// ---------- Mọi lệnh thợ gọi được ----------
// Dãy số của giá (đơn giá, giá nhập, giá danh mục) và tổng tiền hai công trình.
const SO = [665321, 701123, 1234567, 2345678, 421987, 433219, 712345, 723456, 734567].concat([CT, NGOAI].flatMap(id => Object.values(tong[id]).filter(v => v)));
const TEN_GIA = /"(giaTri|donGia|thanhTien|giaNhapTang|giaTang|giaTam|giaPhuKien|chietKhau|tienKinh|tamTinh|giaMacDinh)":/;
const lo = r => { const s = JSON.stringify(r); return SO.filter(n => s.indexOf(String(n)) >= 0).concat(TEN_GIA.test(s) ? [TEN_GIA.exec(s)[0]] : []); };
const LENH = {
  khoiDong: [{}], chiTiet: [{ id: CT }, { id: NGOAI }], tenKhachIn: [{ congTrinh: [CT, NGOAI] }], docSoDo: [{ id: CT }, { id: NGOAI }],
  docChungTu: [{ congTrinh: CT }, { congTrinh: NGOAI }],
  docBanChot: [CT, NGOAI].flatMap(id => CTU.LOAI ? Object.keys(CTU.LOAI).map(l => ({ id: CTU.idBan(id, l, 1) })) : []),
  ghiBuoc: [{ congTrinh: CT, buoc: 'b02', thayDoi: { trangThai: 'Sự cố' }, version: 1, goc: { trangThai: 'Chưa làm' } }, { congTrinh: CT, buoc: 'b02', thayDoi: { trangThai: 'Đã xong' }, version: 0, goc: { trangThai: 'la' } }],
  luuSoDo: [{ id: CT, ops: [{ loai: 'suaTam', tamId: 'a1', doi: { ghiChuNM: 'khoét lỗ' }, goc: { ghiChuNM: '' } }] }],
  xacNhanSoDo: [{ congTrinh: CT }, { congTrinh: NGOAI }],
  suaThongSo: [{ id: CT, thayDoi: { loaiSap: 'Sập 25mm, Màu sập: Màu ghi' } }, { id: NGOAI, thayDoi: { loaiSap: 'x' } }],
  logoCongTy: [{}], guiGopY: [{ loai: 'loi', noiDung: 'thử góp ý', man: 'hom-nay' }], dsGopY: [{}], docThuChi: [{}, { congTrinh: CT }],
  ghiPhieu: [{ bang: 'ThanhToan', id: 'PT-thogia01', congTrinh: CT, du: { ngay: '2026-12-01', soTien: 1000 } }, { bang: 'ChiPhi', id: 'CP-thogia01', congTrinh: NGOAI, du: { loai: 'khac', ngay: '2026-12-01', soTien: 1000 } }],
  xoaPhieu: [{ bang: 'ThanhToan', id: 'PT-thogia01', version: 1 }], docVatTu: [{ congTrinh: CT }, { congTrinh: NGOAI }],
  docHoSo: [{ congTrinh: CT }], docPhienBan: [{ id: 'PB-x' }], docTaiLieu: [{ congTrinh: CT }, { congTrinh: NGOAI }], anhNho: [{ congTrinh: CT, ids: ['AN-baogia0001'] }], anhTamIn: [{ congTrinh: CT, id: 'AN-baogia0001' }],
  phieuDocLink: [{ link: 'https://la' }], taiLenBatDau: [{}], taiLenPhan: [{}], suaTaiLieu: [{ id: 'AN-baogia0001', du: { ghiChu: 'x' } }], xoaTaiLieu: [{ id: 'AN-baogia0001' }]
};
phan('Quét mọi lệnh thợ gọi được: không có giá', () => {
  const api = D.g('V3_API'), duoc = Object.keys(api).filter(k => api[k].quyen === 'xem' || api[k].quyen === 'tho');
  ok(duoc.every(k => LENH[k]), 'lệnh mới cho thợ chưa có trong LENH', duoc.filter(k => !LENH[k]));
  ok(lo(goi(NV, 'docChungTu', { congTrinh: CT })).length > 5, 'phép quét bắt được giá ở câu trả lời cho nhân viên');
  duoc.filter(k => LENH[k]).forEach(k => LENH[k].forEach(p => { const r = goi(THO, k, p), x = lo(r); ok(!x.length, k + ' ' + JSON.stringify(p) + ' lộ giá', x); }));
});

phan('Chứng từ của thợ: còn đủ phần để làm việc', () => {
  const r = goi(THO, 'docChungTu', { congTrinh: CT }), d = r.data, n = goi(NV, 'docChungTu', { congTrinh: CT }).data;
  ok(r.ok && Object.keys(d.nhap).sort().join() === 'bien_ban,dat_kinh' && Object.keys(d.moiNhat).sort().join() === 'bien_ban,dat_kinh,so_do' && d.ban.length === 3 && d.ban.every(b => b.tong === null), 'chỉ Đặt kính, Biên bản và Số đo gốc (thợ vừa xác nhận)', r.error || [Object.keys(d.nhap), Object.keys(d.moiNhat)]);
  const xn = d.moiNhat.so_do;
  ok(xn.anhChup.xacNhan && xn.anhChup.xacNhan.email === THO && xn.chotTen === xn.anhChup.xacNhan.ten && !!xn.chotTen && xn.anhChup.sd.dong.length > 0, 'số đo gốc ghi tên thợ xác nhận', xn.anhChup.xacNhan);
  const a = d.moiNhat.dat_kinh.anhChup, b = n.moiNhat.dat_kinh.anhChup;
  ok(a.dk.dong.length === b.dk.dong.length && a.dk.dong.every((x, i) => x.rong === b.dk.dong[i].rong && x.cao === b.dk.dong[i].cao && x.m2 === b.dk.dong[i].m2) && a.nhaCungCap === 'Nhà máy A' && a.dk.tongM2 === b.dk.tongM2, 'đặt kính giữ kích thước, m², nhà cung cấp');
  ok(d.nhap.dat_kinh.dieuChinh.ghiChuIn === 'mài cạnh' && d.moiNhat.bien_ban.anhChup.noiDung === 'đã bàn giao', 'giữ ghi chú in, nội dung biên bản');
  // Bản đang xem trên máy thợ (tính từ số đo + nháp không giá) so với bản chốt không giá: không báo khác.
  const D2 = D.g('DomSoDo'), sd = goi(THO, 'docSoDo', { id: CT }).data;
  const xem = J(CTU.anhChup({ loai: 'dat_kinh', congTrinh: d.congTrinh, congTy: d.congTy, soDo: D2.chuan(b && sd.soDo), truMacDinh: d.truMacDinh, dieuChinh: d.nhap.dat_kinh.dieuChinh, homNay: '2026-12-13' }));
  const k = J(CTU.soSanh(a, xem));
  ok(!k.coKhac && xem.tong === a.tong && xem.dk.coGia === a.dk.coGia && xem.dk.thieuGia === a.dk.thieuGia, 'khớp bản chốt, không báo "đã thay đổi"', [k, xem.tong, a.tong, xem.dk.thieuGia, a.dk.thieuGia]);
  ok(goi(THO, 'docBanChot', { id: CTU.idBan(CT, 'dat_kinh', 1) }).data.anhChup.dk.dong.length === a.dk.dong.length, 'mở bản chốt đặt kính');
  ['bao_gia', 'bang_ke'].forEach(l => ok(/Thợ không xem được/.test(goi(THO, 'docBanChot', { id: CTU.idBan(CT, l, 1) }).error), 'bản chốt ' + l + ' bị chặn'));
  ok(/chưa giao việc/.test(goi(THO, 'docChungTu', { congTrinh: NGOAI }).error) && /chưa giao việc/.test(goi(THO, 'docBanChot', { id: CTU.idBan(NGOAI, 'dat_kinh', 1) }).error), 'công trình không giao: bị chặn');
  ok(goi(THO, 'ghiBuoc', { congTrinh: CT, buoc: 'b02', thayDoi: { trangThai: 'Đã xong' }, version: 2, goc: { trangThai: 'Sự cố' } }).data.congTrinh.giaTri === undefined, 'ghi bước trả công trình không có giá trị');
});

phan('Tệp trong Drive: thợ không thấy báo giá, bảng kê, biên bản do app lưu', () => {
  const ids = r => r.data.ds.map(x => x.id).sort().join(), t = goi(THO, 'docTaiLieu', { congTrinh: CT }), n = goi(NV, 'docTaiLieu', { congTrinh: CT });
  ok(ids(t) === 'AN-banve00001,AN-cuatho0001,AN-datkinh001', 'còn bản vẽ, đơn đặt kính, tệp mình tải', ids(t));
  ok(n.data.ds.length === 7 && goi(XEM, 'docTaiLieu', { congTrinh: CT }).data.ds.length === 7, 'nhân viên, xem thấy đủ');
  ok(t.data.thuMuc === '', 'không có link thư mục Drive');
  ok(goi(THO, 'anhNho', { congTrinh: CT, ids: ['AN-baogia0001'] }).data.anh['AN-baogia0001'] === undefined, 'không lấy được ảnh nhỏ của báo giá');
  ok(goi(THO, 'anhTamIn', { congTrinh: CT, id: 'AN-baogia0001' }).data.dataUrl === null, 'không lấy được tệp báo giá qua ảnh in tấm');
  ok(!TL.coGia({ ten: 'TK-26-033 · Thi công · 2026-12-09 0930 · IMG_1.jpg', ghiChu: 'chờ báo giá' }), 'ảnh thường không bị ẩn nhầm');
});

phan('Máy còn giữ dữ liệu lúc là nhân viên, rồi đổi vai trò thẳng trong file', () => {
  const E = 'doi@gmail.com', dat = v => { const b = D.g('dbBang_')(D.ss, 'NguoiDung'); b.sh.getRange(D.g('dbHangCuaId_')(b, E), b.viTri.vaiTro + 1).setValue(v); };
  D.g('dbThem_')(D.ss, 'NguoiDung', { id: E, email: E, vaiTro: 'nhan_vien', tenTho: 'Phú' });
  const a = goi(E, 'khoiDong').data;
  ok(a.thanhToan.length && goi(E, 'khoiDong', { phien: a.phien }).data.khongDoi, 'nhân viên: có phiếu thu, gọi lại thì báo không đổi');
  dat('tho');
  const b = goi(E, 'khoiDong', { phien: a.phien }).data;
  ok(!b.khongDoi && !lo(b).length && !b.thanhToan.length, 'thành thợ: gửi lại bản không có tiền, không bảo máy dùng bản cũ', b.phien);
  ok(goi(E, 'khoiDong', { phien: b.phien }).data.khongDoi, 'thợ gọi lại: không đổi');
  dat('nhan_vien');
  ok(goi(E, 'khoiDong', { phien: b.phien }).data.thanhToan.length, 'trở lại nhân viên: nhận đủ');
});

phan('Vai trò khác không đổi', () => {
  [NV, QT, XEM].forEach(e => {
    const d = goi(e, 'docChungTu', { congTrinh: CT }).data;
    ok(d.ban.length === 5 && d.moiNhat.bao_gia.anhChup.tong === tong[CT].bao_gia && d.congTrinh.giaTri === tong[CT].bao_gia && d.nhap.dat_kinh.dieuChinh.giaNhap === 421987, e + ': chứng từ đủ giá');
    ok(goi(e, 'docBanChot', { id: CTU.idBan(CT, 'bao_gia', 1) }).data.tong === tong[CT].bao_gia, e + ': mở được báo giá');
    ok(goi(e, 'docVatTu', { congTrinh: CT }).data.congTrinh.giaTri === tong[CT].bao_gia && goi(e, 'khoiDong').data.danhMuc.loai_kinh.some(x => x.giaMacDinh === 712345), e + ': vật tư, danh mục có giá');
  });
});

console.log((soLoi ? '✗ ' : '✓ ') + soLoi + ' lỗi, ' + soDat + ' phép kiểm đạt.');
process.exit(soLoi ? 1 : 0);
