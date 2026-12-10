#!/usr/bin/env node
// Kiểm thử GĐ10 · vận hành (server/VanHanh.gs + domain/vanHanh.js): nhân bản công trình (YC-008), góp ý / báo lỗi,
// thông báo chung, kiểm tra dữ liệu. Chạy: node kiem-thu/run-vanhanh.js — phải ra 0 lỗi trước khi build/push.
'use strict';
const { moTruong, gieoMau, gieoDongHP } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet) : '')); } }
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const D = moTruong();
gieoMau(D); gieoDongHP(D, 'TK-26-031');
const g = D.g, ss = D.ss, VH = g('DomVanHanh');
const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(g('api')(lenh, p ? JSON.stringify(p) : '')); };
const doc = (t, o) => J(g('dbDocBang_')(ss, t, o));
// Sao lưu giả: Drive/trigger không có trong giả lập.
// Sao lưu "hôm qua" theo giờ VN, để phép kiểm không hỏng khi chạy vào ngày khác.
let saoLuu = { ds: [{ ngay: new Date(Date.now() + 7 * 3600e3 - 86400e3).toISOString().slice(0, 10) }], tuDong: { bat: true }, loi: '' };
vm('v3ThongTinSaoLuu_ = function () { return JSON.parse(SAO_LUU_GIA); }');
function vm(code) { D.ctx.SAO_LUU_GIA = JSON.stringify(saoLuu); return require('vm').runInContext(code, D.ctx); }
const datSaoLuu = s => { saoLuu = s; D.ctx.SAO_LUU_GIA = JSON.stringify(s); };

phan('Domain: góp ý, thông báo', () => {
  ok(!VH.kiemTraGopY({ noiDung: ' a ' }).ok, 'nội dung quá ngắn bị chặn');
  const k = VH.kiemTraGopY({ loai: 'xyz', noiDung: '  Bấm chốt bị lỗi\r\n ', man: 'ct' });
  ok(k.ok && k.sach.loai === 'gop_y' && k.sach.noiDung === 'Bấm chốt bị lỗi', 'loại lạ → góp ý; cắt khoảng trắng', k);
  ok(VH.kiemTraGopY({ noiDung: 'x'.repeat(5000) }).sach.noiDung.length === 2000, 'cắt còn 2000 ký tự');
  ok(!VH.kiemTraXuLyGopY({ trangThai: 'la' }).ok && VH.kiemTraXuLyGopY({ trangThai: 'da_xong', traLoi: ' ok ' }).sach.traLoi === 'ok', 'trạng thái xử lý');
  ok(VH.sachThongBao({ noiDung: '  ' }).sach === null, 'thông báo trống = tắt');
  ok(!VH.sachThongBao({ noiDung: 'a', den: '32/13/2026' }).ok, 'ngày sai bị chặn');
  const tb = VH.sachThongBao({ noiDung: 'Từ 15/12 tạo trên V3', den: '2026-12-15' }).sach;
  ok(VH.thongBaoHien(tb, '2026-12-15') && !VH.thongBaoHien(tb, '2026-12-16') && VH.thongBaoHien({ noiDung: 'x', den: '' }, '2030-01-01'), 'hết hạn sau ngày "đến"');
});

phan('Domain: nhân bản', () => {
  const ct = { id: 'A', tenKhach: 'Anh A', sdt: '0912', diaChi: 'HY', loaiKinh: 'K8', loaiSap: 'S', mauSonNgoai: '', luuY: 'L', ngayDat: '2026-12-01', ngayLap: '2026-12-09', linkDrive: 'https://x', giaTri: 5 };
  const sd = { tang: [{ id: 't1', ten: 'T1', tam: [{ id: 'a1', rong: 500, cao: 600, sl: 1 }] }], phuKien: [{ id: 'pk1', ten: 'Nẹp', sl: 2 }], nghiemThu: { a1: { rong: 498 } } };
  const dc = { donGia: 665000, giaTam: { a1: 700000 }, giaTang: { t1: 1 }, giaPhuKien: { pk1: 2 }, chietKhau: { kieu: 'phan_tram', giaTri: 5 }, ngay: '2026-12-01', ghiChuIn: 'g' };
  const r = VH.nhanBan(ct, { soDo: sd, dcBaoGia: dc, chepSoDo: true, chepBaoGia: true, thongTin: { tenKhach: 'Chị B', linkDrive: 'y', giaTri: 9 } });
  ok(r.thongTin.tenKhach === 'Chị B' && r.thongTin.sdt === '0912' && r.thongTin.luuY === 'L' && !('ngayDat' in r.thongTin) && !('linkDrive' in r.thongTin) && !('giaTri' in r.thongTin), 'chép thông tin, bỏ ngày/link/tiền; ghi đè tên', r.thongTin);
  ok(r.soDo.tang[0].tam.length === 1 && r.soDo.phuKien.length === 1 && JSON.stringify(r.soDo.nghiemThu) === '{}', 'chép số đo, bỏ nghiệm thu');
  ok(sd.nghiemThu.a1 && sd.tang[0].tam.length === 1, 'không sửa bản gốc');
  ok(r.dieuChinh.donGia === 665000 && r.dieuChinh.giaTam.a1 === 700000 && !('ngay' in r.dieuChinh), 'chép điều chỉnh báo giá, bỏ ngày', r.dieuChinh);
  const r2 = VH.nhanBan(ct, { soDo: sd, dcBaoGia: dc, chepSoDo: false, chepBaoGia: true });
  ok(r2.soDo.tang.length === 0 && !r2.coSoDo && !r2.dieuChinh.giaTam && !r2.dieuChinh.giaTang && !r2.dieuChinh.giaPhuKien && r2.dieuChinh.donGia === 665000, 'không chép số đo → bỏ giá riêng tầng/tấm/phụ kiện', r2.dieuChinh);
  ok(VH.nhanBan(ct, { soDo: { _loiJson: 'x' }, chepSoDo: true }).soDo.tang.length === 0, 'số đo hỏng → số đo trống');
  ok(VH.nhanBan(ct, { dcBaoGia: { ngay: '2026-12-01' }, chepBaoGia: true }).dieuChinh === null, 'điều chỉnh chỉ có ngày → không chép');
});

// Đủ giá để có bản nháp + bản chốt báo giá cho TK-26-031
goi('nv@gmail.com', 'luuChungTu', { congTrinh: 'TK-26-031', loai: 'bao_gia', doi: { donGia: 665000, 'giaPhuKien.pk1': 250000, 'giaPhuKien.pk2': 300000, ngay: '2026-12-01', ghiChuIn: 'Giá chưa VAT' }, goc: {} });
const chot = goi('nv@gmail.com', 'chotChungTu', { congTrinh: 'TK-26-031', loai: 'bao_gia' });
// Nghiệm thu một tấm ở công trình gốc (không được chép sang)
const sdGoc = doc('SoDo').find(s => s.id === 'TK-26-031');
g('dbGhi_')(ss, 'SoDo', 'TK-26-031', { json: Object.assign({}, sdGoc.json, { nghiemThu: { a1: { rong: 1, cao: 2, sl: 1 } } }) }, {}, 'thử');
g('dbGhi_')(ss, 'CongTrinh', 'TK-26-031', { ngayDat: '2026-11-20', ngayLap: '2026-12-10', linkDrive: 'https://drive.google.com/x', sdt: '0969595923' }, {}, 'thử');

let nb;
phan('API nhân bản: chép thông tin + số đo + báo giá nháp', () => {
  ok(chot.ok, 'chốt báo giá gốc', chot.error);
  ok(/Nhân viên/.test(goi('tho@gmail.com', 'nhanBanCongTrinh', { id: 'TK-26-031' }).error), 'thợ không nhân bản được');
  nb = goi('nv@gmail.com', 'nhanBanCongTrinh', { id: 'TK-26-031', thongTin: { tenKhach: 'Anh Dũng, Văn Lâm', sdt: '0912 345 678' }, chepSoDo: true, chepBaoGia: true });
  ok(nb.ok && nb.data.id === 'TK-26-034' && nb.data.chepSoDo && nb.data.chepBaoGia, 'mã mới TK-26-034', nb);
  const ct = doc('CongTrinh').find(c => c.id === 'TK-26-034');
  ok(ct && ct.tenKhach === 'Anh Dũng, Văn Lâm' && /0912/.test(ct.sdt) && ct.loaiKinh === 'Kính 8.38 trà Thanh Đồng' && ct.luuY === 'T7 có hộp 40 × 40 sơn 3 đoạn', 'thông tin: tên/sđt mới, loại kính + lưu ý chép', ct);
  ok(ct && !ct.ngayDat && !ct.ngayLap && !ct.linkDrive && ct.giaTri === null && ct.trangThai === 'dang_lam' && ct.nguon === 'nhan_ban' && ct.fileCuId === 'TK-26-031', 'không chép ngày/link/giá trị; nguồn nhân bản', ct);
  const sd = doc('SoDo').find(s => s.id === 'TK-26-034');
  ok(sd && sd.tongTam === sdGoc.tongTam && sd.tongTam > 50 && sd.soTang === sdGoc.soTang && JSON.stringify(sd.json.nghiemThu) === '{}' && sd.json.phuKien.length === 2, 'số đo chép đủ (' + (sd && sd.tongTam) + ' tấm), bỏ nghiệm thu', sd && { tongTam: sd.tongTam, nt: sd.json.nghiemThu });
  const ctu = doc('ChungTu').filter(r => r.congTrinh === 'TK-26-034');
  ok(ctu.length === 1 && ctu[0].id === 'TK-26-034:bao_gia:nhap' && ctu[0].dieuChinh.donGia === 665000 && ctu[0].dieuChinh.giaPhuKien.pk1 === 250000 && !ctu[0].dieuChinh.ngay, 'chỉ một bản nháp báo giá, không chép bản chốt, bỏ ngày', ctu);
  ok(!doc('Buoc').some(b => b.congTrinh === 'TK-26-034') && !doc('ThanhToan').some(t => t.congTrinh === 'TK-26-034') && !doc('ChiPhi').some(t => t.congTrinh === 'TK-26-034'), 'không có bước, phiếu thu, chi phí');
  const nk = doc('NhatKy').filter(x => x.banGhi === 'TK-26-034' || x.banGhi === 'TK-26-034:bao_gia:nhap');
  ok(nk.length === 3 && nk.every(x => /nhân bản từ TK-26-031/.test(x.ghiChu)), 'nhật ký ghi "nhân bản từ"', nk.map(x => x.ghiChu));
  // Báo giá của công trình mới tính được ngay, khớp số với bản gốc
  const bg = goi('nv@gmail.com', 'docChungTu', { congTrinh: 'TK-26-034' });
  ok(bg.ok && bg.data.nhap.bao_gia && bg.data.nhap.bao_gia.dieuChinh.donGia === 665000 && !Object.keys(bg.data.moiNhat).length, 'tab Báo giá mở được, chưa có bản chốt', bg.error);
  const c2 = goi('nv@gmail.com', 'chotChungTu', { congTrinh: 'TK-26-034', loai: 'bao_gia' });
  ok(c2.ok && c2.data.ban.tong === chot.data.ban.tong, 'chốt báo giá công trình mới = cùng tổng tiền với gốc', [c2.error, c2.data && c2.data.ban.tong, chot.data.ban.tong]);
  const kd = goi('nv@gmail.com', 'khoiDong');
  ok(kd.ok && kd.data.congTrinh.some(c => c.id === 'TK-26-034'), 'có trong danh sách');
  ok(!goi('nv@gmail.com', 'chiTiet', { id: 'TK-26-031' }).data.congTrinh.nguon, 'công trình gốc không đổi nguồn');
});

phan('API nhân bản: không chép, ghi đè sai, gốc đã xóa', () => {
  const r = goi('nv@gmail.com', 'nhanBanCongTrinh', { id: 'TK-26-028', chepSoDo: true, chepBaoGia: true });
  ok(r.ok && r.data.id === 'TK-26-035' && !r.data.chepBaoGia, 'gốc chưa có số đo/báo giá vẫn tạo được', r);
  const sd = doc('SoDo').find(s => s.id === 'TK-26-035');
  ok(sd && sd.tongTam === 0 && Array.isArray(sd.json.tang) && sd.json.tang.length === 0, 'số đo trống hợp lệ');
  ok(!doc('ChungTu').some(x => x.congTrinh === 'TK-26-035'), 'không có chứng từ');
  const r2 = goi('nv@gmail.com', 'nhanBanCongTrinh', { id: 'TK-26-031', chepSoDo: false, chepBaoGia: false });
  ok(r2.ok && doc('SoDo').find(s => s.id === r2.data.id).tongTam === 0 && !doc('ChungTu').some(x => x.congTrinh === r2.data.id), 'bỏ chọn cả hai → chỉ chép thông tin');
  ok(/Cần tên khách/.test(goi('nv@gmail.com', 'nhanBanCongTrinh', { id: 'TK-26-031', thongTin: { tenKhach: '  ' } }).error || ''), 'tên trống bị chặn');
  ok(/Điện thoại|số điện thoại/i.test(goi('nv@gmail.com', 'nhanBanCongTrinh', { id: 'TK-26-031', thongTin: { sdt: 'abc' } }).error || ''), 'sđt sai bị chặn');
  const ct = doc('CongTrinh').find(c => c.id === 'TK-26-027');
  goi('nv@gmail.com', 'xoaCongTrinh', { id: 'TK-26-027', version: ct.version });
  ok(/đã bị xóa/.test(goi('nv@gmail.com', 'nhanBanCongTrinh', { id: 'TK-26-027' }).error || ''), 'gốc đã xóa → báo lỗi');
  ok(/Không thấy/.test(goi('nv@gmail.com', 'nhanBanCongTrinh', { id: 'TK-99-999' }).error || ''), 'mã không có → báo lỗi');
});

phan('Góp ý: gửi, xem của mình, quản trị xử lý', () => {
  ok(/Thợ/.test(goi('xem@gmail.com', 'guiGopY', { noiDung: 'abc' }).error || ''), 'vai trò Xem không gửi được (chỉ có quyền xem file)');
  ok(/vài chữ/.test(goi('tho@gmail.com', 'guiGopY', { noiDung: ' ' }).error || ''), 'nội dung trống bị chặn');
  const a = goi('tho@gmail.com', 'guiGopY', { loai: 'loi', noiDung: 'Tab Số đo không dán được', man: 'ct TK-26-033 · so-do' });
  const b = goi('nv@gmail.com', 'guiGopY', { loai: 'gop_y', noiDung: 'Thêm nút in phiếu cắt' });
  ok(a.ok && b.ok && a.data.gopY.trangThai === 'moi' && a.data.gopY.nguoi === 'Phú' && a.data.gopY.taoBoi === 'tho@gmail.com', 'gửi được, có tên người gửi', a);
  const dsTho = goi('tho@gmail.com', 'dsGopY'), dsQT = goi('chu@gmail.com', 'dsGopY');
  ok(dsTho.ok && dsTho.data.ds.length === 1 && dsTho.data.ds[0].noiDung === 'Tab Số đo không dán được', 'thợ chỉ thấy góp ý của mình', dsTho);
  ok(dsQT.ok && dsQT.data.ds.length === 2, 'quản trị thấy tất cả');
  ok(/Quản trị/.test(goi('nv@gmail.com', 'suaGopY', { id: a.data.gopY.id, trangThai: 'da_xong' }).error || ''), 'nhân viên không xử lý được');
  const s = goi('chu@gmail.com', 'suaGopY', { id: a.data.gopY.id, trangThai: 'da_xong', traLoi: 'Đã sửa ở bản @17', version: a.data.gopY.version, goc: { trangThai: 'moi', traLoi: '' } });
  ok(s.ok && s.data.gopY.trangThai === 'da_xong' && s.data.gopY.version === 2, 'quản trị trả lời', s);
  ok(goi('tho@gmail.com', 'dsGopY').data.ds[0].traLoi === 'Đã sửa ở bản @17', 'thợ thấy câu trả lời');
  const xd = goi('chu@gmail.com', 'suaGopY', { id: a.data.gopY.id, trangThai: 'bo_qua', traLoi: 'x', version: 1, goc: { trangThai: 'moi', traLoi: '' } });
  ok(!xd.ok && xd.ma === 'XUNG_DOT', 'sửa trên bản cũ → xung đột', xd);
  ok(!goi('chu@gmail.com', 'suaGopY', { id: a.data.gopY.id, trangThai: 'abc' }).ok, 'trạng thái lạ bị chặn');
});

phan('Góp ý: chưa có bảng GopY thì tự tạo', () => {
  ss.sheets = ss.sheets.filter(s => s.name !== 'GopY');
  ok(goi('chu@gmail.com', 'dsGopY').data.ds.length === 0, 'chưa có bảng → danh sách trống, không lỗi');
  // v3DamBaoBang_ thật cần bảo vệ sheet (không có trong giả lập): thay bằng bản tạo sheet + hàng tiêu đề.
  require('vm').runInContext("v3DamBaoBang_ = function (ss, t) { const sh = ss.insertSheet(t); sh.getRange(1, 1, 1, v3Cot_(t).length).setValues([v3Cot_(t)]); return 'ok'; }", D.ctx);
  const r = goi('tho@gmail.com', 'guiGopY', { noiDung: 'Lần đầu gửi' });
  ok(r.ok && doc('GopY').length === 1, 'gửi lần đầu tạo bảng', r.error);
});

phan('Thông báo chung: quản trị đặt, mọi người thấy qua khoiDong', () => {
  const p0 = goi('tho@gmail.com', 'khoiDong').data;
  ok(p0.thongBao === null, 'chưa có thông báo', p0.thongBao);
  ok(/Quản trị/.test(goi('nv@gmail.com', 'luuThongBao', { noiDung: 'x' }).error || ''), 'nhân viên không đặt được');
  const r = goi('chu@gmail.com', 'luuThongBao', { noiDung: 'Từ 15/12 tạo công trình mới trên V3', den: '2026-12-31' });
  ok(r.ok && r.data.thongBao.noiDung === 'Từ 15/12 tạo công trình mới trên V3' && r.data.thongBao.den === '2026-12-31', 'đặt được', r);
  const kd = goi('tho@gmail.com', 'khoiDong', { phien: p0.phien });
  ok(kd.ok && !kd.data.khongDoi && kd.data.thongBao && kd.data.thongBao.noiDung === 'Từ 15/12 tạo công trình mới trên V3', 'thợ thấy (phiên đổi sau khi lưu)', kd.data.khongDoi);
  ok(doc('NhatKy').some(x => x.bang === 'CauHinh' && x.banGhi === 'thongBao'), 'có nhật ký');
  ok(!goi('chu@gmail.com', 'luuThongBao', { noiDung: 'a', den: 'abc' }).ok, 'ngày sai bị chặn');
  goi('chu@gmail.com', 'luuThongBao', { noiDung: '' });
  ok(goi('nv@gmail.com', 'khoiDong').data.thongBao === null, 'xóa nội dung = tắt');
});

phan('Kiểm tra dữ liệu: dữ liệu sạch', () => {
  ok(/Quản trị/.test(goi('nv@gmail.com', 'kiemTraDuLieu').error || ''), 'chỉ quản trị');
  // gieoMau không tạo Số đo cho từng công trình (app thật luôn tạo) → bổ sung cho sạch
  const coSD = new Set(doc('SoDo').map(s => s.id));
  doc('CongTrinh', { caDaXoa: true }).forEach(c => { if (!coSD.has(c.id)) g('dbThem_')(ss, 'SoDo', { id: c.id, json: g('DomSoDo').rong(), tongTam: 0, tongM2: 0, soTang: 0 }); });
  const r = goi('chu@gmail.com', 'kiemTraDuLieu');
  ok(r.ok, 'chạy được', r.error);
  const loi = r.data.muc.filter(m => m.muc !== 'ok');
  ok(!loi.length, 'không có lỗi / cảnh báo', loi);
  ok(r.data.tongSo.congTrinh === 7 && r.data.tongSo.daXoa === 1 && r.data.tongSo.chungTuChot === 2 && r.data.tongSo.tam > 100, 'đếm đúng', r.data.tongSo);
  ok(r.data.muc.some(m => m.nhom === 'Sao lưu' && m.muc === 'ok'), 'sao lưu ổn');
});

phan('Kiểm tra dữ liệu: bắt được lỗi', () => {
  // Mã trùng, bước mồ côi, số đo hỏng, giá trị lệch báo giá, phiếu âm
  const sh = ss.getSheetByName('Buoc'), cot = g('v3Cot_')('Buoc');
  const dong = cot.map(c => ({ id: 'TK-26-031:b01', congTrinh: 'TK-26-031', buoc: 'b01', version: '1' })[c] || '');
  sh.appendRow(dong);
  g('dbThem_')(ss, 'Buoc', { id: 'TK-99-001:b01', congTrinh: 'TK-99-001', buoc: 'b01' });
  const shSD = ss.getSheetByName('SoDo'), b = g('dbBang_')(ss, 'SoDo'), hang = g('dbHangCuaId_')(b, 'TK-26-033');
  shSD.getRange(hang, b.viTri.json + 1).setValue('{"tang":[{hỏng');
  g('dbGhi_')(ss, 'CongTrinh', 'TK-26-034', { giaTri: 1000 }, {}, 'thử sửa tay');
  g('dbThem_')(ss, 'ThanhToan', { congTrinh: 'TK-26-031', soTien: -5000, ngay: '2026-12-02' });
  datSaoLuu({ ds: [{ ngay: '2026-12-01' }], tuDong: { bat: false }, loi: '' });
  const r = goi('chu@gmail.com', 'kiemTraDuLieu').data;
  const co = (muc, re) => r.muc.some(m => m.muc === muc && re.test(m.cau));
  ok(co('loi', /Buoc có 1 mã lặp: TK-26-031:b01/), 'mã trùng', r.muc);
  ok(co('canh_bao', /1 dòng Buoc không thuộc công trình nào: TK-99-001:b01/), 'bước mồ côi');
  ok(co('loi', /không đọc được.*TK-26-033/), 'số đo hỏng');
  ok(co('canh_bao', /TK-26-034 \(1000 ≠ báo giá v1/), 'giá trị lệch báo giá đã chốt');
  ok(co('canh_bao', /phiếu thu số âm/), 'phiếu âm');
  ok(co('loi', /sao lưu mới nhất đã \d+ ngày \(01\/12\/2026\)/i) && co('canh_bao', /tự động đang tắt/), 'sao lưu cũ + tự động tắt', r.muc.filter(m => m.nhom === 'Sao lưu'));
  ok(r.muc[0].muc === 'loi' && r.muc[r.muc.length - 1].muc === 'ok', 'lỗi xếp trước');
  datSaoLuu({ ds: [], tuDong: null, loi: 'Không có quyền' });
  ok(goi('chu@gmail.com', 'kiemTraDuLieu').data.muc.some(m => m.nhom === 'Sao lưu' && m.muc === 'loi' && /Không có quyền/.test(m.cau)), 'lỗi đọc thư mục sao lưu');
  // Thiếu cột
  const shCT = ss.getSheetByName('CongTrinh'), iNguon = g('v3Cot_')('CongTrinh').indexOf('nguon');
  shCT.data[0][iNguon] = 'nguonCu';
  ok(goi('chu@gmail.com', 'kiemTraDuLieu').data.muc.some(m => m.muc === 'loi' && /CongTrinh thiếu cột nguon/.test(m.cau)), 'thiếu cột');
  shCT.data[0][iNguon] = 'nguon';
});

phan('Lỗi Google thoáng qua (DEADLINE_EXCEEDED): lệnh đọc tự đọc lại, lệnh ghi không', () => {
  const LOI = 'Rất tiếc, máy chủ đã gặp phải lỗi trong quá trình đọc từ bộ nhớ. Mã lỗi DEADLINE_EXCEEDED.';
  // Bọc một hàm máy chủ: n lần đầu ném lỗi Google, sau đó chạy thật. Trả số lần đã gọi.
  const hong = (ten, n, loi) => {
    D.ctx.__LOI = loi || LOI; D.ctx.__N = n; D.ctx.__DEM = 0;
    require('vm').runInContext(`var __goc_${ten} = typeof __goc_${ten} === 'undefined' ? ${ten} : __goc_${ten};
      ${ten} = function () { __DEM++; if (__DEM <= __N) throw Error(__LOI); return __goc_${ten}.apply(this, arguments); }`, D.ctx);
  };
  const tra = ten => require('vm').runInContext(`${ten} = __goc_${ten}`, D.ctx);
  D.env.ngu = 0;
  hong('v3DocChungTu_', 2);
  let r = goi('chu@gmail.com', 'docChungTu', { congTrinh: 'TK-26-031' });
  ok(r.ok && D.ctx.__DEM === 3 && D.env.ngu > 0, 'đọc lỗi 2 lần → lần 3 được', { ok: r.ok, dem: D.ctx.__DEM, ngu: D.env.ngu });
  hong('v3DocChungTu_', 5);
  r = goi('chu@gmail.com', 'docChungTu', { congTrinh: 'TK-26-031' });
  ok(!r.ok && r.ma === 'GOOGLE_BAN' && D.ctx.__DEM === 3 && /Đợi khoảng một phút/.test(r.error) && /DEADLINE_EXCEEDED/.test(r.error), 'lỗi mãi → dừng sau 3 lần, câu báo dễ hiểu', r);
  hong('v3DocChungTu_', 5, 'Không thấy công trình X');
  r = goi('chu@gmail.com', 'docChungTu', { congTrinh: 'TK-26-031' });
  ok(!r.ok && !r.ma && D.ctx.__DEM === 1 && r.error === 'Không thấy công trình X', 'lỗi thường không đọc lại', r);
  tra('v3DocChungTu_');
  hong('v3GhiPhieu_', 1);
  r = goi('chu@gmail.com', 'ghiPhieu', { loai: 'thu', congTrinh: 'TK-26-031', ngay: '2026-12-10', soTien: 1000 });
  ok(!r.ok && r.ma === 'GOOGLE_BAN' && D.ctx.__DEM === 1 && /mở lại công trình xem đã lưu chưa/.test(r.error), 'lệnh ghi: không tự gọi lại', r);
  tra('v3GhiPhieu_');
  hong('v3DsNguoiDung_', 1, 'Service Spreadsheets timed out while accessing document with id 1a2b.');
  r = goi('chu@gmail.com', 'chiTiet', { id: 'TK-26-031' });
  ok(r.ok && D.ctx.__DEM === 2, 'lỗi lúc đọc người dùng cũng được đọc lại', { ok: r.ok, dem: D.ctx.__DEM, loi: r.error });
  tra('v3DsNguoiDung_');
});

console.log('\n' + soDat + ' phép kiểm đạt, ' + soLoi + ' lỗi.');
process.exit(soLoi ? 1 : 0);
