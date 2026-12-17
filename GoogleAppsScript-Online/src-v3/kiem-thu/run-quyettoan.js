#!/usr/bin/env node
// Kiểm thử Nghiệm thu khối lượng + Giá trị quyết toán (16/12/2026, domain/quyetToan.js, theo file mẫu HSCT trong mau-excel/, sheet NT KLUONG / gt quyết toán).
// Chạy: node kiem-thu/run-quyettoan.js — phải ra 0 lỗi trước khi build/push.
'use strict';
const { moTruong, gieoMau } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet) : '')); } }
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }
const gan = (a, b, sai) => typeof a === 'number' && Math.abs(a - b) <= (sai === undefined ? 1e-6 : sai);

const T = moTruong();
const { DomSoDo: S, DomChungTu: CTU, DomQuyetToan: QT } = T.g('({ DomSoDo, DomChungTu, DomQuyetToan })');

// Hai tầng giống đầu file mẫu (T6: 1410×1530, 1410×1428; T5: 1410×1430 ×2) + một phụ kiện.
const SD = () => ({
  tang: [{ id: 't6', ten: 'T6', kieuLap: 'lot_khung', tam: [{ id: 'a1', kyHieu: 'T6', rong: 1410, cao: 1530, sl: 1 }, { id: 'a2', rong: 1410, cao: 1428, sl: 1 }] },
    { id: 't5', ten: 'T5', kieuLap: 'lot_khung', tam: [{ id: 'b1', kyHieu: 'T5', rong: 1410, cao: 1430, sl: 2 }] }],
  phuKien: [{ id: 'pk1', ten: 'Tay vịn', donVi: 'cây', sl: 2 }], nghiemThu: { a2: { cao: 1420 } } });
const CT = { id: 'TK-26-050', tenKhach: 'Công ty Thang máy ABC', diaChi: 'Lô 12, Khu đô thị mới, Hải Phòng', loaiKinh: 'An toàn 8,38mm', loaiSap: 'Đế sập 25 màu cà phê' };
const CTY = { ten: 'Công ty TNHH Kính Thành Tín PV', nguoiDaiDien: 'Nguyễn Văn Bán', chucVu: 'Giám đốc' };

phan('Nghiệm thu khối lượng: bên trái theo số đo, bên phải theo thực tế, phát sinh tùy chọn', () => {
  const sd = SD(), kq = S.tinh(sd);
  const dcKL = { coPhatSinh: '', psTen: { p1: 'Keo silicone bổ sung', p2: 'Nhân công tháo lắp lại' }, psDonVi: { p1: 'tuýp', p2: 'công' }, psSL: { p1: 4, p2: 1 } };
  const kl = J(QT.khoiLuong(sd, kq, dcKL));
  ok(kl.dong.length === 3 && kl.dong[0].dat.rong === 1410 && kl.dong[0].dat.cao === 1530 && gan(kl.dong[0].dat.m2Tam, 2.1573) && kl.dong[0].thucTe.cao === 1530, 'tấm chưa nhập thực tế: bên phải = bên trái (m²/bộ = 2,1573)', kl.dong[0]);
  ok(kl.dong[1].dat.cao === 1428 && kl.dong[1].thucTe.cao === 1420 && gan(kl.dong[1].thucTe.m2, 1.41 * 1.42) && kl.dong[1].daNhap, 'tấm có số thực tế (cao 1420) chỉ đổi bên phải', kl.dong[1]);
  ok(kl.datTam === 4 && kl.thucTam === 4 && gan(kl.datM2, 2.1573 + 2.01348 + 2 * 2.0163) && gan(kl.thucM2, 2.1573 + 2.0022 + 2 * 2.0163), 'tổng tấm, tổng m² hai bên', [kl.datM2, kl.thucM2]);
  ok(kl.phatSinh.length === 0, 'chưa bật "Có chi phí phát sinh": không có dòng phát sinh (dữ liệu vẫn giữ)');
  const kl2 = J(QT.khoiLuong(sd, kq, Object.assign({}, dcKL, { coPhatSinh: '1' })));
  ok(kl2.phatSinh.length === 2 && kl2.phatSinh[0].noiDung === 'Keo silicone bổ sung' && kl2.phatSinh[0].sl === 4 && kl2.phatSinh[1].donVi === 'công', 'bật phát sinh: theo thứ tự mã', kl2.phatSinh);
  ok(kl2.dong[0].kieuLap === 'lot_khung' && kl2.dong[0].kyHieu === 'T6', 'giữ ký hiệu, kiểu lắp (gộp ô Ký hiệu như file mẫu)');
  // Lưu nháp: số phát sinh, bật/tắt, xóa dòng
  const ap = J(CTU.apDieuChinh({}, { coPhatSinh: true, 'psSL.p9': '2,5', 'psTen.p9': 'Vận chuyển', 'psGia.p9': '300.000' }));
  ok(ap.dieuChinh.coPhatSinh === '1' && ap.dieuChinh.psSL.p9 === 2.5 && ap.dieuChinh.psGia.p9 === 300000 && ap.dieuChinh.psTen.p9 === 'Vận chuyển', 'nháp: bật phát sinh, SL và giá là số', ap.dieuChinh);
  const xoa = J(CTU.apDieuChinh(ap.dieuChinh, { 'psSL.p9': '', 'psTen.p9': '', coPhatSinh: '' }));
  ok(!xoa.dieuChinh.psSL && !xoa.dieuChinh.psTen && !xoa.dieuChinh.coPhatSinh && J(QT.phatSinh(xoa.dieuChinh)).length === 0, 'xóa dòng phát sinh = xóa các ô của dòng', xoa.dieuChinh);
});

phan('Giá trị quyết toán: thực tế × đơn giá báo giá + phụ kiện + phát sinh, VAT', () => {
  const sd = SD(), kq = S.tinh(sd);
  const dcGia = { donGia: 706000, giaTang: { t5: 700000 }, giaPhuKien: { pk1: 150000 } };
  const dcKL = { coPhatSinh: '1', psTen: { p1: 'Keo bổ sung' }, psDonVi: { p1: 'tuýp' }, psSL: { p1: 4 } };
  const thieu = J(QT.quyetToan({ sd, kq, dcKL, dc: {}, dcGia }));
  ok(thieu.thieuGia === 1 && !thieu.duGia && thieu.phatSinh[0].donGia === null, 'phát sinh chưa có giá → thiếu 1 giá', thieu.phatSinh);
  const q = J(QT.quyetToan({ sd, kq, dcKL, dc: { psGia: { p1: 50000 } }, dcGia }));
  const kinh = Math.round(2.1573 * 706000 * 100) / 100 + 2.0022 * 706000 + 2 * 2.0163 * 700000;
  ok(gan(q.tienKinh, kinh, 0.01) && q.dong[1].cao === 1420 && q.dong[2].donGia === 700000, 'tiền kính theo số thực tế; giá tầng T5 ghi đè giá chung', [q.tienKinh, kinh]);
  ok(q.tienPhuKien === 300000 && q.tienPhatSinh === 200000 && q.phatSinh[0].noiDung === 'Keo bổ sung' && q.phuKien.length === 1, 'phụ kiện 2 × 150.000; phát sinh 4 × 50.000 (tách riêng phụ kiện)', [q.tienPhuKien, q.tienPhatSinh]);
  ok(q.tong === Math.round(kinh + 300000 + 200000) && q.duGia && q.tongTam === 4, 'tổng quyết toán', q.tong);
  const v = J(QT.quyetToan({ sd, kq, dcKL, dc: { psGia: { p1: 50000 } }, dcGia: Object.assign({}, dcGia, { vat: { phanTram: 8 } }) }));
  ok(v.vat === Math.round(q.tong * 0.08) && v.tong === q.tong + v.vat, 'VAT theo báo giá', [v.vat, v.tong]);
  const tat = J(QT.quyetToan({ sd, kq, dcKL: Object.assign({}, dcKL, { coPhatSinh: '' }), dc: { psGia: { p1: 50000 } }, dcGia }));
  ok(tat.phatSinh.length === 0 && tat.tong === q.tong - 200000, 'tắt phát sinh ở NT khối lượng → quyết toán không tính phát sinh');
});

phan('Ảnh chụp, chữ trên bản in, công nợ sau quyết toán, khác biệt sau chốt', () => {
  const sd = SD();
  const dcKL = { ngay: '2026-10-31', canCuHD: '0108/HĐNT/2026/TK-ABC ký ngày 01/08/2026', canCuPO: '1510/2026/ABC-TK ký ngày 15/10/2026', gioBatDau: '9:30', gioKetThuc: '10h30',
    daiDienMua: 'Trần Văn Mua', chucVuMua: 'Giám đốc', coPhatSinh: '1', psTen: { p1: 'Keo' }, psSL: { p1: 2 } };
  const a = J(CTU.anhChup({ loai: 'nt_khoi_luong', congTrinh: CT, congTy: CTY, soDo: sd, dieuChinh: dcKL, homNay: '2026-12-16' }));
  ok(a.tieuDe === 'Biên bản nghiệm thu khối lượng hoàn thành và bàn giao đưa vào sử dụng' && a.tong === null && a.kl.dong.length === 3 && a.kl.phatSinh.length === 1 && a.ngay === '2026-10-31', 'ảnh chụp NT khối lượng', a.tieuDe);
  ok(/^- Về số lượng & chất lượng/.test(a.ketLuan) && a.hd.daiDienMua === 'Trần Văn Mua', 'kết luận mặc định khi để trống');
  // Chữ như file mẫu (16/12/2026): dòng cố định chép đúng, ô cũ đã ghi "ký ngày" thì không thêm ngày ký
  const c = J(QT.chuBan(a, null)), t = ds => ds.map(x => x.t);
  ok(c.canCu.length === 3 && c.canCu[0].t === '• Căn cứ vào Hợp đồng nguyên tắc số: 0108/HĐNT/2026/TK-ABC ký ngày 01/08/2026.' && c.canCu[1].t === '• Căn cứ Đơn đặt hàng (PO) số: 1510/2026/ABC-TK ký ngày 15/10/2026'
    && /^• Địa điểm công trình \(Nơi lắp đặt\): Lô 12, Khu đô thị mới/.test(c.canCu[2].t), 'các dòng căn cứ', t(c.canCu));
  // 17/12/2026: SĐT khách in dưới địa điểm (bản gửi khách); không có số thì không có dòng
  const coSo = J(CTU.anhChup({ loai: 'quyet_toan', congTrinh: Object.assign({}, CT, { sdt: '0912345678' }), congTy: CTY, soDo: sd, dieuChinh: {}, homNay: '2026-12-17' }));
  const cs = J(QT.chuBan(coSo, null)).canCu;
  ok(cs[cs.length - 1].t === '• Điện thoại liên hệ: 0912345678' && cs[cs.length - 2].t.indexOf('• Địa điểm công trình') === 0, 'quyết toán: dòng điện thoại sau địa điểm', t(cs));
  ok(c.thoiGian.t === '- Thời gian tiến hành nghiệm thu: Bắt đầu: 9 giờ 30 phút ngày 31/10/2026\n' + ' '.repeat(57) + 'Kết thúc: 10 giờ 30 phút ngày 31/10/2026', 'thời gian nghiệm thu: Kết thúc xuống dòng như mẫu', c.thoiGian);
  ok(c.thanhPhan[0].t === 'I. THÀNH PHẦN THAM GIA NGHIỆM THU:' && c.thanhPhan[1].t === '1. ĐẠI DIỆN BÊN MUA (BÊN ĐẶT HÀNG): CÔNG TY THANG MÁY ABC' && c.thanhPhan[1].b && /^\+ Ông: TRẦN VĂN MUA +Chức vụ: Giám đốc$/.test(c.thanhPhan[2].t) && !c.thanhPhan[2].b
    && c.thanhPhan[3].t === '2. ĐẠI DIỆN BÊN BÁN (BÊN CUNG CẤP & LẮP ĐẶT): CÔNG TY TNHH KÍNH THÀNH TÍN PV' && /^\+ Ông: NGUYỄN VĂN BÁN +Chức vụ: Giám đốc$/.test(c.thanhPhan[4].t), 'thành phần: bên mua mặc định tên khách, bên bán theo Cài đặt, tên in hoa', t(c.thanhPhan));
  ok(c.tieuDe === 'BIÊN BẢN NGHIỆM THU KHỐI LƯỢNG HOÀN THÀNH VÀ BÀN GIAO ĐƯA VÀO SỬ DỤNG' && c.ngay === 'Ngày 31 tháng 10 năm 2026' && c.phuDe === '(Theo từng đơn đặt hàng - PO)', 'tiêu đề, dòng ngày, phụ đề', [c.tieuDe, c.ngay, c.phuDe]);
  ok(JSON.stringify(t(c.noiDung)) === JSON.stringify(['II. NỘI DUNG NGHIỆM THU KHỐI LƯỢNG:', 'Các bên tiến hành kiểm tra, đo đạc khối lượng kính đã cung ứng và lắp đặt thực tế tại công trình như sau:',
    '(Lưu ý: Kích thước kính tính theo đơn vị milimet (mm) để đảm bảo độ chính xác khi gia công tại nhà máy).']), 'mục II như mẫu', t(c.noiDung));
  ok(c.kinh[0].t === 'Chủng loại kính: An toàn 8,38mm' && c.kinh[1].t === 'Màu kính: ……………' && c.kinh[2].t === 'Chủng loại sập và mầu sập: Đế sập 25 màu cà phê', 'chủng loại kính, màu kính trống in chấm, sập', t(c.kinh));
  ok(c.tieuKetLuan.t === 'III. KẾT LUẬN NGHIỆM THU:' && c.ketLuan.length === 3 && c.ketLuan[0].b && c.ketLuan[1].b && !c.ketLuan[2].b && /yêu cầu tại PO\./.test(c.ketLuan[0].t) && /Hợp đồng nguyên tắc\.$/.test(c.ketLuan[1].t),
    'kết luận như mẫu: hai dòng đầu đậm', c.ketLuan);
  // Ô mới: số + ngày ký riêng, Bà, màu kính; ô trống in chấm
  const c3 = J(QT.chuBan(Object.assign({}, a, { hd: J(QT.dauBan({ canCuHD: '01/HĐNT', ngayHD: '01/08/2026', canCuPO: '', xungMua: 'Bà', daiDienMua: 'Lê Thị A', mauKinh: 'màu Ghi Việt Nhật' })) }), null));
  ok(c3.canCu[0].t === '• Căn cứ vào Hợp đồng nguyên tắc số: 01/HĐNT ký ngày 01/08/2026.' && c3.canCu[1].t === '• Căn cứ Đơn đặt hàng (PO) số: …………… ký ngày ……………'
    && /^\+ Bà: LÊ THỊ A +Chức vụ: ……………$/.test(c3.thanhPhan[2].t) && c3.kinh[1].t === 'Màu kính: màu Ghi Việt Nhật', 'ô mới: ngày ký, Bà, màu kính; trống in chấm', [t(c3.canCu), c3.thanhPhan[2].t]);
  const ap2 = J(CTU.apDieuChinh({}, { ngayHD: '01/08/2026', ngayPO: 'abc' }));
  ok(ap2.dieuChinh.ngayHD === '2026-08-01' && !ap2.dieuChinh.ngayPO, 'nháp: ngày ký là ngày ISO', ap2.dieuChinh);
  ok(QT.gioChu('14h') === '14 giờ' && QT.gioChu('8 giờ 05') === '8 giờ 5 phút' && QT.gioChu('sáng') === 'sáng' && QT.gioChu('') === '', 'đọc giờ');
  // Quyết toán: giá theo báo giá đã chốt (dcGiaChot) chứ không theo nháp báo giá đã sửa sau đó
  const q = J(CTU.anhChup({ loai: 'quyet_toan', congTrinh: CT, congTy: CTY, soDo: sd, dieuChinh: { psGia: { p1: 100000 } }, dcKL, dcBaoGia: { donGia: 1 },
    dcGiaChot: { donGia: 700000, giaPhuKien: { pk1: 0 } }, homNay: '2026-12-16' }));
  ok(q.nguonGia === 'chot' && q.qt.dong[0].donGia === 700000 && q.tong === q.qt.tong && q.ngayKL === '2026-10-31' && q.tieuDe === 'Bảng giá trị quyết toán đơn hàng', 'quyết toán: giá theo báo giá đã chốt, ngày biên bản NT khối lượng', [q.nguonGia, q.qt.dong[0].donGia, q.ngayKL]);
  const q0 = J(CTU.anhChup({ loai: 'quyet_toan', congTrinh: CT, soDo: sd, dieuChinh: {}, dcKL: {}, dcBaoGia: { donGia: 650000 }, chotKL: { ngay: '2026-11-02' } }));
  ok(q0.nguonGia === 'nhap' && q0.qt.dong[0].donGia === 650000 && q0.ngayKL === '2026-11-02' && /^- Bên Bán có trách nhiệm/.test(q0.ketLuan), 'chưa chốt báo giá: theo nháp; ngày theo bản NT khối lượng đã chốt', [q0.nguonGia, q0.ngayKL]);
  const tt = [{ congTrinh: 'TK-26-050', ngay: '2026-10-20', soTien: 3000000, hinhThuc: 'chuyen_khoan' }, { congTrinh: 'TK-26-099', ngay: '2026-10-20', soTien: 5 }];
  const cn = J(CTU.congNoIn(q, { id: 'TK-26-050', giaTri: 999 }, tt, '2026-12-16'));
  ok(cn.giaTri === q.tong && cn.daThu === 3000000 && cn.conNo === q.tong - 3000000, 'còn lại = giá trị quyết toán − đã thu (không theo giá trị công trình)', cn);
  const c2 = J(QT.chuBan(q, cn));
  ok(c2.thanhToan.length === 5 && c2.thanhToan[0].t === 'II. TÌNH HÌNH THANH TOÁN VÀ CÔNG NỢ SAU QUYẾT TOÁN' && /^1\. Tổng giá trị quyết toán thực tế: [\d.]+ VNĐ$/.test(c2.thanhToan[1].t) && c2.thanhToan[2].i
    && c2.thanhToan[3].t === '2. Số tiền Bên Mua đã tạm ứng/thanh toán đợt 1: 3.000.000 VNĐ (Ba triệu đồng).' && /^3\. Số tiền còn lại Bên Mua phải thanh toán cho Bên Bán đợt này: [\d.]+ VNĐ \(Bằng chữ: .*\)\.$/.test(c2.thanhToan[4].t), 'mục II thanh toán như mẫu', c2.thanhToan);
  ok(/^- Hai bên thống nhất nghiệm thu giá trị quyết toán của Đơn đặt hàng \(PO\) số 1510\/2026\/ABC-TK ký ngày 15\/10\/2026 với số tiền là: [\d.]+ VNĐ\.$/.test(c2.ketLuan[0].t) && c2.ketLuan.length === 3
    && /và nhận đủ hóa đơn\.$/.test(c2.ketLuan[2].t) && c2.tieuKetLuan.t === 'III. KẾT LUẬN' && /Căn cứ Biên bản nghiệm thu khối lượng .* 31\/10\/2026$/.test(c2.canCu[2].t)
    && c2.tieuDe === 'BẢNG GIÁ TRỊ QUYẾT TOÁN ĐƠN HÀNG' && c2.phuDe === '(GIÁ TRỊ HOÀN THÀNH THỰC TẾ)' && c2.noiDung[0].t === 'I. BẢNG ĐỐI CHIẾU GIÁ TRỊ ĐẶT HÀNG VÀ QUYẾT TOÁN THỰC TẾ', 'kết luận dòng 1 có PO + số tiền; căn cứ biên bản NT; tiêu đề', c2.ketLuan[0]);
  ok(CTU.congNoIn(a, { id: 'TK-26-050', giaTri: 1 }, tt, '2026-12-16') === null, 'NT khối lượng không có công nợ');
  // Khác biệt sau chốt
  const sd2 = SD(); sd2.nghiemThu.a1 = { rong: 1400 };
  const b = J(CTU.anhChup({ loai: 'nt_khoi_luong', congTrinh: CT, soDo: sd2, dieuChinh: dcKL }));
  const k = J(CTU.soSanh(a, b));
  ok(k.coKhac && k.doi.length === 1 && k.doi[0].id === 'a1', 'NT khối lượng: đổi số thực tế sau chốt → báo khác', k);
  ok(!J(CTU.soSanh(a, J(CTU.anhChup({ loai: 'nt_khoi_luong', congTrinh: CT, soDo: SD(), dieuChinh: dcKL })))).coKhac, 'không đổi → không báo');
  const q2 = J(CTU.anhChup({ loai: 'quyet_toan', congTrinh: CT, soDo: sd, dieuChinh: { psGia: { p1: 120000 } }, dcKL, dcGiaChot: { donGia: 700000, giaPhuKien: { pk1: 0 } } }));
  const k2 = J(CTU.soSanh(q, q2));
  ok(k2.coKhac && k2.chenh === 40000, 'quyết toán: đổi giá phát sinh → khác 40.000', k2.chenh);
});

phan('Máy chủ: nháp, chốt NT khối lượng và quyết toán, giá theo báo giá đã chốt, quyền', () => {
  const D = moTruong(); gieoMau(D);
  const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const id = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Thang máy ABC', diaChi: 'Hải Phòng' } }).data.id;
  const sd = SD();
  goi('nv@gmail.com', 'luuSoDo', { id, ops: sd.tang.map(t => ({ loai: 'themTang', tang: t })).concat(sd.phuKien.map(p => ({ loai: 'themPK', pk: p }))) });
  ok(/Chưa có|chưa có đơn giá/.test(goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'quyet_toan' }).error), 'chưa có giá → không chốt quyết toán');
  ok(/cần quyền Nhân viên/.test(goi('tho@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'nt_khoi_luong', doi: { canCuHD: 'x' } }).error), 'thợ không sửa được');
  const l = goi('nv@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'nt_khoi_luong', doi: { canCuPO: 'PO-01', coPhatSinh: '1', 'psTen.p1': 'Keo', 'psSL.p1': 2 } });
  ok(l.ok && l.data.dieuChinh.psSL.p1 === 2 && l.data.dieuChinh.coPhatSinh === '1', 'lưu nháp NT khối lượng', l.error || l.data);
  const kl = goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'nt_khoi_luong' });
  ok(kl.ok && kl.data.ban.tong === null && kl.data.anhChup.kl.phatSinh.length === 1 && kl.data.anhChup.hd.canCuPO === 'PO-01', 'chốt NT khối lượng v1', kl.error);
  // Báo giá chốt 700.000, rồi nháp báo giá sửa thành 1 → quyết toán vẫn theo 700.000
  goi('nv@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'bao_gia', doi: { donGia: 700000, 'giaPhuKien.pk1': 100000 } });
  const bg = goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'bao_gia' });
  ok(bg.ok && bg.data.dieuChinh.donGia === 700000, 'chốt báo giá trả kèm phần điều chỉnh', bg.error);
  goi('nv@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'bao_gia', doi: { donGia: 1 } });
  const doc = goi('nv@gmail.com', 'docChungTu', { congTrinh: id }).data;
  ok(doc.moiNhat.bao_gia.dieuChinh.donGia === 700000, 'docChungTu: báo giá đã chốt kèm phần điều chỉnh');
  ok(/1 dòng chưa có đơn giá/.test(goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'quyet_toan' }).error), 'phát sinh chưa có giá → không chốt');
  goi('nv@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'quyet_toan', doi: { 'psGia.p1': 50000 } });
  const xem = J(CTU.anhChup({ loai: 'quyet_toan', congTrinh: doc.congTrinh, congTy: doc.congTy, soDo: goi('nv@gmail.com', 'docSoDo', { id }).data.soDo, truMacDinh: doc.truMacDinh,
    dieuChinh: { psGia: { p1: 50000 } }, dcKL: l.data.dieuChinh, dcBaoGia: doc.nhap.bao_gia.dieuChinh, dcGiaChot: doc.moiNhat.bao_gia.dieuChinh, chotKL: doc.moiNhat.nt_khoi_luong.anhChup }));
  const qt = goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'quyet_toan', tong: xem.tong });
  ok(qt.ok && qt.data.anhChup.qt.dong[0].donGia === 700000 && qt.data.ban.tong === xem.tong && qt.data.anhChup.qt.tienPhatSinh === 100000 && qt.data.anhChup.ngayKL, 'chốt quyết toán: cùng số với bản trình duyệt tính, giá theo báo giá đã chốt', qt.error || qt.data.anhChup.qt);
  const ct = goi('nv@gmail.com', 'chiTiet', { id }).data.congTrinh;
  ok(ct.giaTri === bg.data.anhChup.tong, 'chốt quyết toán không đổi giá trị công trình');
  const tho = goi('tho@gmail.com', 'docChungTu', { congTrinh: id });
  ok(!tho.ok || (!tho.data.moiNhat.quyet_toan && !tho.data.moiNhat.nt_khoi_luong && !tho.data.ban.some(b => b.loai === 'quyet_toan')), 'thợ không thấy quyết toán');
  const moTho = goi('tho@gmail.com', 'docBanChot', { id: id + ':quyet_toan:v1' });
  ok(!moTho.ok && !JSON.stringify(moTho).includes(String(xem.tong)), 'thợ không mở được bản chốt quyết toán', moTho);
});

console.log('\n' + (soLoi ? '✗ ' + soLoi + ' lỗi, ' : '✓ ') + soDat + ' đạt');
process.exit(soLoi ? 1 : 0);
