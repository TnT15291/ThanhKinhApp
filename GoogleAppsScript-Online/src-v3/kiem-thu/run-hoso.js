#!/usr/bin/env node
// Kiểm thử GĐ8 · Hồ sơ & lịch sử (KE-HOACH.md mục 3.6: xem lịch sử, khôi phục một công trình về một phiên bản, khôi phục hoàn tác được).
//  1. Quy tắc chụp phiên bản (đợt sửa 30 phút), câu nhật ký, so khác.
//  2. Máy chủ: chụp tự động khi ghi, đọc hồ sơ, khôi phục số đo / thông tin / vật tư / chứng từ nháp, DA_DOI, Hoàn tác, quyền.
// Chạy: node kiem-thu/run-hoso.js — phải ra 0 lỗi trước khi build/push (cùng run.js, run-thuchi.js, run-vattu.js).
'use strict';
const { moTruong, gieoMau } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet).slice(0, 600) : '')); } }
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const T = moTruong();
const H = T.g('DomHoSo');
const luc = phut => new Date(Date.now() - phut * 60000).toISOString();

phan('Quy tắc chụp phiên bản', () => {
  const bay = new Date().toISOString();
  ok(H.nenChup('SoDo', { capNhatLuc: luc(31) }, ['json', 'tongTam'], bay), 'đứng yên 31 phút rồi sửa → chụp');
  ok(!H.nenChup('SoDo', { capNhatLuc: luc(5) }, ['json'], bay), 'đang trong đợt sửa (5 phút) → không chụp');
  ok(!H.nenChup('CongTrinh', { capNhatLuc: luc(90) }, ['trangThai'], bay), 'chỉ đổi trạng thái (xóa / khôi phục) → không chụp');
  ok(!H.nenChup('CongTrinh', { capNhatLuc: luc(90) }, ['giaTri', 'buocHienTai'], bay), 'cột tự tính (giá trị, bước hiện tại) → không chụp');
  ok(H.nenChup('CongTrinh', { capNhatLuc: luc(90) }, ['diaChi'], bay), 'sửa địa chỉ → chụp');
  ok(!H.nenChup('ThanhToan', { capNhatLuc: luc(90) }, ['soTien'], bay), 'phiếu thu không có phiên bản');
  ok(!H.nenChup('Buoc', { capNhatLuc: luc(90) }, ['trangThai'], bay), 'bước không có phiên bản');
  ok(!H.nenChup('ChungTu', { capNhatLuc: luc(90), chotLuc: luc(90) }, ['dieuChinh'], bay), 'chứng từ đã chốt → không chụp');
  ok(H.nenChup('ChungTu', { capNhatLuc: luc(90) }, ['dieuChinh'], bay), 'chứng từ nháp → chụp');
  ok(H.nenChup('VatTu', { capNhatLuc: '' }, ['xacNhan'], bay), 'không rõ lúc sửa → chụp cho chắc');
  ok(J(H.noiDung('CongTrinh', { id: 'X', tenKhach: 'A', giaTri: 5, version: 3 })).tenKhach === 'A' && H.noiDung('CongTrinh', { giaTri: 5 }).giaTri === undefined, 'nội dung chỉ gồm cột sửa tay');
  ok(H.congTrinhCua('ChungTu', { id: 'TK-1:bao_gia:nhap', congTrinh: 'TK-1' }) === 'TK-1' && H.congTrinhCua('SoDo', { id: 'TK-1' }) === 'TK-1', 'công trình của bản ghi');
});

phan('Nhật ký thành câu', () => {
  const tb = { b06: 'Nhận giao hàng' };
  let d = H.dongNhatKy({ bang: 'CongTrinh', banGhi: 'TK-1', hanhDong: 'sua', truoc: { diaChi: 'Cũ' }, sau: { diaChi: 'Mới' }, ghiChu: 'sửa thông tin' }, tb);
  ok(d.nhom === 'Thông tin' && d.tieuDe === 'Sửa thông tin' && d.chiTiet[0] === 'Địa chỉ: Cũ → Mới', 'sửa thông tin', d);
  d = H.dongNhatKy({ bang: 'Buoc', banGhi: 'TK-1:b06', hanhDong: 'sua', truoc: { trangThai: 'Đang làm' }, sau: { trangThai: 'Đã xong' }, ghiChu: '' }, tb);
  ok(d.tieuDe === 'Sửa tiến độ · B6 Nhận giao hàng' && d.chiTiet[0] === 'Trạng thái: Đang làm → Đã xong', 'bước', d);
  d = H.dongNhatKy({ bang: 'ThanhToan', banGhi: 'PT-1', hanhDong: 'them', truoc: null, sau: { id: 'PT-1', congTrinh: 'TK-1', soTien: 2000000, ngay: '2026-12-01', version: 1 }, ghiChu: 'ghi phiếu thu' });
  ok(d.chiTiet.indexOf('Số tiền: 2.000.000 đ') >= 0 && d.chiTiet.indexOf('Ngày: 2026-12-01') >= 0 && !d.chiTiet.some(x => /version|congTrinh/.test(x)), 'tạo phiếu thu: tiền có dấu chấm, bỏ meta', d);
  d = H.dongNhatKy({ bang: 'SoDo', banGhi: 'TK-1', hanhDong: 'sua', sau: { ops: 3, loai: ['suaO'], mau: [] }, ghiChu: 'số đo' });
  ok(d.chiTiet[0] === '3 thay đổi' && d.tieuDe === 'Số đo', 'số đo: đếm thao tác', d);
  d = H.dongNhatKy({ bang: 'VatTu', banGhi: 'TK-1', hanhDong: 'sua', sau: { ops: [{}, {}], soOps: 2 }, ghiChu: 'vật tư' });
  ok(d.chiTiet[0] === '2 thay đổi', 'vật tư: đếm thao tác', d);
  d = H.dongNhatKy({ bang: 'VatTu', banGhi: 'TK-1', hanhDong: 'sua', sau: { lanChot: 2, chinhThuc: true, tongTien: 5371000 }, ghiChu: 'chốt đơn vật tư lần 2' });
  ok(d.chiTiet[0] === 'Lần 2 · chính thức · 5.371.000 đ', 'chốt vật tư', d);
  d = H.dongNhatKy({ bang: 'ChungTu', banGhi: 'TK-1:bao_gia:nhap', hanhDong: 'sua', sau: { doi: { donGia: 1, chietKhau: 2 } }, ghiChu: 'nháp báo giá' });
  ok(d.tieuDe === 'Nháp báo giá · Báo giá (bản nháp)', 'chứng từ nháp', d);
  ok(H.tenBanGhi('ChungTu', 'TK-1:dat_kinh:v3') === 'Đặt kính v3' && H.tenBanGhi('ChiPhi', 'TK-1:vat_tu') === 'vật tư', 'tên chứng từ / chi phí');
  d = H.dongNhatKy({ bang: 'SoDo', banGhi: 'TK-1', hanhDong: 'sua', sau: { tuPhienBan: { id: 'PB-1', luc: '2026-12-08T03:30:00.000Z', boi: 'nv@gmail.com' } }, ghiChu: 'khôi phục số đo' });
  ok(d.tieuDe === 'Khôi phục số đo' && /Về bản lúc 10:30 08\/12\/2026 \(nv@gmail.com\)/.test(d.chiTiet[0]), 'khôi phục', d);
  const g = H.gonNhatKy({ luc: 'x', boi: 'a', bang: 'SoDo', banGhi: 'TK-1', hanhDong: 'them', truoc: null, sau: { json: { tang: Array.from({ length: 50 }, (_, i) => ({ id: 't' + i, ten: 'Tầng ' + i, tam: [] })) }, tongTam: 0 } });
  ok(g.sau.json._json && g.sau.tongTam === 0 && JSON.stringify(g).length < 600, 'gọn: JSON lớn thành dấu', g);
  d = H.dongNhatKy(g);
  ok(d.chiTiet.indexOf('Số tấm: (trống)') < 0, 'tạo số đo: bỏ JSON, giữ số', d);
});

phan('Tóm tắt và so khác phiên bản', () => {
  const sd = (n, m) => ({ json: { tang: [{ ten: 'T1', tam: Array.from({ length: n }, () => ({})) }].concat(m ? [{ ten: 'T2', tam: [{}] }] : []) }, tongTam: n + (m ? 1 : 0), tongM2: 2.5, soTang: m ? 2 : 1 });
  ok(H.tomTat('SoDo', sd(3)) === '3 tấm · 2,5 m² · 1 tầng', 'tóm tắt số đo', H.tomTat('SoDo', sd(3)));
  const k = H.soSanh('SoDo', sd(3), sd(4, true));
  ok(k.indexOf('Số tấm: 3 → 5') >= 0 && k.indexOf('Tầng T1: 3 → 4 tấm') >= 0 && k.indexOf('Tầng T2: mới thêm (1 tấm)') >= 0, 'so số đo theo tầng', k);
  const a = sd(3), b = sd(3); b.json.tang[0].tam[0] = { rong: 1 };
  ok(H.soSanh('SoDo', a, b)[0] === 'Kích thước / ký hiệu một số tấm khác nhau', 'cùng số tấm nhưng khác kích thước');
  ok(H.soSanh('CongTrinh', { tenKhach: 'A', diaChi: '' }, { tenKhach: 'A', diaChi: 'HY' })[0] === 'Địa chỉ: (trống) → HY', 'so thông tin');
  ok(H.soSanh('VatTu', { xacNhan: { KEP: 0 } }, { xacNhan: { KEP: 3, MAU_SAP: 'Ghi' } })[0] === '2 lựa chọn khác: KEP 0 → 3; MAU_SAP (trống) → Ghi', 'so vật tư', H.soSanh('VatTu', { xacNhan: { KEP: 0 } }, { xacNhan: { KEP: 3, MAU_SAP: 'Ghi' } }));
  ok(H.soSanh('CongTrinh', { tenKhach: 'A' }, { tenKhach: 'A' }).length === 0, 'giống nhau → không có dòng nào');
  ok(H.tomTat('VatTu', { xacNhan: { a: 1 }, donVatTu: { dong: { SAP: {} }, them: [{}, {}] } }) === '1 lựa chọn · 1 dòng sửa · 2 dòng thêm', 'tóm tắt vật tư');
});

phan('Máy chủ: chụp, đọc hồ sơ, khôi phục, Hoàn tác, quyền', () => {
  const D = moTruong();
  gieoMau(D);
  const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const sh = t => D.ss.getSheetByName(t);
  const soPB = () => Math.max(sh('PhienBan').getLastRow() - 1, 0);
  // Đẩy lùi "lúc sửa cuối" của một bản ghi để giả như đã đứng yên lâu.
  const lui = (bang, id, phut) => { const b = D.g('dbBang_')(D.ss, bang), h = D.g('dbHangCuaId_')(b, id); b.sh.getRange(h, b.viTri.capNhatLuc + 1).setValue(luc(phut)); };
  const tam = (id, r, c) => ({ id, kyHieu: '', rong: r, cao: c, sl: 1 });

  const id = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Chị Hoa', diaChi: 'Văn Lâm' } }).data.id;
  goi('nv@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'themTang', tang: { id: 't1', ten: 'T1', kieuLap: 'lot_khung', tam: [tam('a', 1000, 1200), tam('b', 1000, 1200), tam('c', 900, 1200)] } }] });
  goi('nv@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'suaTam', tamId: 'c', doi: { rong: 950 } }] });
  ok(soPB() === 0, 'sửa liền nhau trong đợt → chưa có phiên bản', soPB());
  lui('SoDo', id, 45);
  const v3 = goi('nv@gmail.com', 'docSoDo', { id }).data;
  goi('nv@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'themTam', tangId: 't1', tam: tam('d', 800, 1200) }] });
  ok(soPB() === 1, 'đứng yên 45 phút rồi sửa → 1 phiên bản', soPB());
  goi('nv@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'themTam', tangId: 't1', tam: tam('e', 800, 1200) }] });
  ok(soPB() === 1, 'sửa tiếp trong đợt → không thêm', soPB());

  const hs = goi('xem@gmail.com', 'docHoSo', { congTrinh: id });
  ok(hs.ok, 'Xem đọc được hồ sơ', hs.error);
  const pb = hs.data.phienBan[0];
  ok(hs.data.phienBan.length === 1 && pb.bang === 'SoDo' && pb.tomTat.indexOf('3 tấm') === 0 && pb.banVersion === v3.version && pb.lyDo === 'tự lưu', 'phiên bản = bản 3 tấm trước đợt sửa', pb);
  const nay = hs.data.hienTai.find(x => x.bang === 'SoDo');
  ok(nay && nay.tomTat.indexOf('5 tấm') === 0 && hs.data.hienTai[0].bang === 'CongTrinh', 'bản hiện tại 5 tấm', hs.data.hienTai);
  ok(hs.data.nhatKy.length >= 5 && hs.data.nhatKy[0].bang === 'SoDo' && hs.data.nhatKy[hs.data.nhatKy.length - 1].bang === 'CongTrinh' && hs.data.nhatKy[hs.data.nhatKy.length - 1].hanhDong === 'them', 'nhật ký: mới nhất trước, cuối là tạo công trình', hs.data.nhatKy.map(e => e.bang + ':' + e.hanhDong));
  ok(hs.data.nhatKy.every(e => JSON.stringify(e).length < 4000), 'nhật ký đã gọn (không gửi cả JSON số đo)');
  const khac = hs.data.nhatKy.filter(e => e.banGhi !== id && !e.banGhi.startsWith(id + ':'));
  ok(khac.every(e => e.bang === 'ThanhToan' || e.bang === 'ChiPhi'), 'không lẫn nhật ký công trình khác', khac.map(e => e.banGhi));
  ok(/Thợ/.test(goi('tho@gmail.com', 'docHoSo', { congTrinh: id }).error || ''), 'Thợ không xem hồ sơ (có tiền)');

  const xp = goi('xem@gmail.com', 'docPhienBan', { id: pb.id }).data;
  ok(xp.khac.indexOf('Số tấm: 3 → 5') >= 0 && xp.tomTatNay.indexOf('5 tấm') === 0 && xp.phienBan.noiDung === undefined, 'xem phiên bản: so với hiện tại, không gửi cả nội dung', xp);

  ok(/cần quyền Nhân viên/.test(goi('xem@gmail.com', 'khoiPhucBan', { id: pb.id }).error), 'Xem không khôi phục được');
  ok(goi('nv@gmail.com', 'khoiPhucBan', { id: pb.id, version: nay.version - 1 }).ma === 'DA_DOI', 'version cũ → DA_DOI, không khôi phục');
  const kp = goi('nv@gmail.com', 'khoiPhucBan', { id: pb.id, version: nay.version });
  ok(kp.ok && kp.data.version === nay.version + 1 && kp.data.hoanTac, 'khôi phục: tăng version, có mã hoàn tác', kp);
  let sd = goi('nv@gmail.com', 'docSoDo', { id }).data;
  ok(sd.soDo.tang[0].tam.length === 3 && sd.soDo.tang[0].tam[2].rong === 950, 'số đo về bản 3 tấm (giữ sửa 950 trong đợt trước)', sd.soDo.tang[0].tam.map(t => t.rong));
  ok(soPB() === 2, 'trước khi khôi phục đã chụp bản 5 tấm', soPB());
  const nk = D.g('dbDocBang_')(D.ss, 'NhatKy').filter(e => e.banGhi === id && e.bang === 'SoDo').pop();
  ok(nk.ghiChu === 'khôi phục số đo' && nk.sau.tuPhienBan.id === pb.id && nk.truoc.phienBan === kp.data.hoanTac, 'nhật ký khôi phục ghi nguồn và bản hoàn tác', nk);
  const ht = goi('nv@gmail.com', 'khoiPhucBan', { id: kp.data.hoanTac });
  sd = goi('nv@gmail.com', 'docSoDo', { id }).data;
  ok(ht.ok && sd.soDo.tang[0].tam.length === 5, 'Hoàn tác khôi phục → lại 5 tấm', ht);
  ok(goi('nv@gmail.com', 'khoiPhucBan', { id: kp.data.hoanTac }).data.khongDoi, 'khôi phục về đúng bản đang có → không ghi gì');

  // Thông tin công trình: chỉ khôi phục cột sửa tay, không đụng trạng thái / giá trị / bước.
  const ct0 = goi('nv@gmail.com', 'chiTiet', { id }).data.congTrinh;
  lui('CongTrinh', id, 60);
  goi('nv@gmail.com', 'suaCongTrinh', { id, thayDoi: { diaChi: 'Mỹ Hào', sdt: '0912345678' } });
  goi('nv@gmail.com', 'ghiBuoc', { congTrinh: id, buoc: 'b01', thayDoi: { trangThai: 'Đã xong' } });
  const pbCt = goi('nv@gmail.com', 'docHoSo', { congTrinh: id }).data.phienBan.find(x => x.bang === 'CongTrinh');
  ok(pbCt && pbCt.tomTat === 'Chị Hoa · Văn Lâm', 'phiên bản thông tin', pbCt);
  ok(goi('nv@gmail.com', 'docHoSo', { congTrinh: id }).data.nhatKy.some(e => e.bang === 'Buoc' && e.banGhi === id + ':b01'), 'nhật ký có cả tiến độ');
  const truocKp = D.g('dbTim_')(D.ss, 'CongTrinh', id);
  goi('nv@gmail.com', 'khoiPhucBan', { id: pbCt.id });
  const ct1 = D.g('dbTim_')(D.ss, 'CongTrinh', id);
  ok(ct1.diaChi === 'Văn Lâm' && ct1.sdt === (ct0.sdt || '') && ct1.buocHienTai === truocKp.buocHienTai && ct1.trangThai === truocKp.trangThai, 'thông tin về bản cũ, giữ bước hiện tại / trạng thái', { ct1, truocKp });

  // Vật tư
  goi('nv@gmail.com', 'luuVatTu', { congTrinh: id, ops: [{ loai: 'xn', khoa: 'KEP', giaTri: 0 }] });
  lui('VatTu', id, 40);
  goi('nv@gmail.com', 'luuVatTu', { congTrinh: id, ops: [{ loai: 'xn', khoa: 'KEP', giaTri: 6 }] });
  const pbVt = goi('nv@gmail.com', 'docHoSo', { congTrinh: id }).data.phienBan.find(x => x.bang === 'VatTu');
  ok(pbVt && goi('nv@gmail.com', 'docPhienBan', { id: pbVt.id }).data.khac[0] === '1 lựa chọn khác: KEP 0 → 6', 'phiên bản vật tư + so khác');
  goi('nv@gmail.com', 'khoiPhucBan', { id: pbVt.id });
  ok(goi('nv@gmail.com', 'docVatTu', { congTrinh: id }).data.vt.xacNhan.KEP === 0, 'vật tư về KEP = 0');

  // Chứng từ nháp: có phiên bản; bản đã chốt không bao giờ bị ghi đè.
  goi('nv@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'bao_gia', doi: { donGia: 600000 } });
  lui('ChungTu', id + ':bao_gia:nhap', 40);
  goi('nv@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'bao_gia', doi: { donGia: 650000 }, goc: { donGia: 600000 } });
  const hs2 = goi('nv@gmail.com', 'docHoSo', { congTrinh: id }).data;
  const pbCt2 = hs2.phienBan.find(x => x.bang === 'ChungTu');
  ok(pbCt2 && pbCt2.banGhi === id + ':bao_gia:nhap' && hs2.hienTai.some(x => x.bang === 'ChungTu'), 'phiên bản báo giá nháp', hs2.phienBan.map(x => x.bang));
  goi('nv@gmail.com', 'khoiPhucBan', { id: pbCt2.id });
  ok(D.g('dbTim_')(D.ss, 'ChungTu', id + ':bao_gia:nhap').dieuChinh.donGia === 600000, 'báo giá nháp về đơn giá 600.000');

  // Bản chụp dài (số đo lớn) chia sang nhiều ô, đọc lại nguyên vẹn.
  const lon = { id: 'TK-LON', version: 7, capNhatLuc: luc(99), json: { tang: [{ ten: 'T', tam: Array.from({ length: 1500 }, (_, i) => ({ id: 'x' + i, kyHieu: 'K' + i, rong: 1000 + i, cao: 2000, sl: 1 })) }] }, tongTam: 1500, tongM2: 3000, soTang: 1 };
  const m = D.g('dbGiaoDich_')(() => D.g('v3PbChupK_')(D.ss, 'SoDo', lon, 'thử'));
  const doc = D.g('v3PbTim_')(D.ss, m.id);
  ok(JSON.stringify(lon.json).length > 45000 && JSON.stringify(doc.noiDung.json) === JSON.stringify(lon.json) && doc.banVersion === 7, 'bản chụp > 45.000 ký tự đọc lại nguyên vẹn', JSON.stringify(lon.json).length);

  // Chưa chạy lại Cài đặt (chưa có bảng PhienBan): ghi vẫn chạy, hồ sơ báo thiếu bảng.
  D.ss.sheets = D.ss.sheets.filter(s => s.name !== 'PhienBan');
  lui('SoDo', id, 45);
  const l = goi('nv@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'themTam', tangId: 't1', tam: tam('f', 700, 1200) }] });
  ok(l.ok, 'thiếu bảng PhienBan vẫn lưu số đo được', l.error);
  const hs3 = goi('nv@gmail.com', 'docHoSo', { congTrinh: id });
  ok(hs3.ok && hs3.data.coBangPhienBan === false && hs3.data.phienBan.length === 0, 'hồ sơ báo chưa có bảng phiên bản', hs3.error);
  ok(goi('nv@gmail.com', 'docHoSo', { congTrinh: 'TK-KHONG' }).data.khongThay, 'mã lạ → khongThay');
});

console.log('\n' + (soLoi ? '✗ ' + soLoi + ' lỗi, ' : '✓ 0 lỗi, ') + soDat + ' phép kiểm đạt.');
process.exit(soLoi ? 1 : 0);
