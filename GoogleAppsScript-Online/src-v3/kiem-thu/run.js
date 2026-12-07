#!/usr/bin/env node
// Kiểm thử GĐ1 (KE-HOACH.md mục 5, "Xong khi"). Chạy: node kiem-thu/run.js — phải ra 0 lỗi trước khi build/push.
'use strict';
const fs = require('fs'), path = require('path');
const { moTruong } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x)); // bỏ khác biệt "realm" của vm
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet) : '')); } }
const gan = (a, b, sai) => typeof a === 'number' && Math.abs(a - b) <= (sai === undefined ? 1e-6 : sai);
function nem(fn) { try { fn(); return null; } catch (e) { return e; } }
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const T = moTruong();
const { DomChung, DomSoDo, DomBaoGia, DomTienDo, DomCongNo } = T.g('({ DomChung, DomSoDo, DomBaoGia, DomTienDo, DomCongNo })');

// ---------- Đồng HP: dựng số đo V3 từ Bảng Chốt Báo Giá (74×9) ----------
const BG = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../src-v2/loi/kiem-thu/du-lieu/bao-gia-dong-hp.json'), 'utf8')).rows;
function dongHP() {
  const sd = { tang: [], phuKien: [], nghiemThu: {} }, dc = { donGia: 665000, giaPhuKien: {} };
  let tg = null, n = 0;
  for (let r = 13; r <= 71; r++) {
    const row = BG[r - 1];
    if (r >= 70) { const id = 'pk' + (r - 69); sd.phuKien.push({ id, ten: String(row[2]).trim(), donVi: '', sl: row[5] }); dc.giaPhuKien[id] = row[7]; continue; }
    if (r === 13 || (r < 55 && row[1])) { tg = { id: 'tg' + (sd.tang.length + 1), ten: row[1], kieuLap: 'lot_khung', truRong: null, truCao: null, tam: [] }; sd.tang.push(tg); }
    if (r === 55) { tg = { id: 'pb', ten: 'Phủ bì', kieuLap: 'phu_bi', truRong: 0, truCao: 0, tam: [] }; sd.tang.push(tg); }
    tg.tam.push({ id: 'a' + (++n), kyHieu: row[1], rong: row[2], cao: row[3], sl: row[5], ghiChuNM: '' });
  }
  return { sd, dc };
}

phan('Đồng HP: 57 tấm, 108,671188 m², 78.046.340 đ', () => {
  const { sd, dc } = dongHP();
  const kq = DomSoDo.tinh(sd), bg = DomBaoGia.tinh(kq, dc);
  ok(kq.tongTam === 57, 'tổng tấm 57', kq.tongTam);
  ok(gan(kq.tongM2, 108.671188, 1e-9), 'tổng m² 108,671188', kq.tongM2);
  ok(bg.tong === 78046340, 'tổng tiền 78.046.340', bg.tong);
  ok(gan(bg.tamTinh, 78046340.02, 0.005), 'chưa làm tròn = 78.046.340,02 như file', bg.tamTinh);
  ok(bg.bangChu === 'Bảy mươi tám triệu không trăm bốn mươi sáu nghìn ba trăm bốn mươi đồng', 'bằng chữ', bg.bangChu);
  ok(kq.soTang === 8 && kq.canXem.length === 0 && bg.duGia, '8 nhóm, không có gì cần xem lại, đủ giá', [kq.soTang, J(kq.canXem), bg.duGia]);
  let lech = 0;
  bg.dong.forEach((d, i) => { const r = BG[12 + i]; if (!gan(d.thanhTien, r[8], 0.005) || !gan(d.m2Tam, r[4], 1e-9)) lech++; });
  ok(lech === 0 && bg.dong.length === 57, 'từng dòng: m²/tấm và thành tiền khớp file (cột E, I)', lech);
  ok(bg.phuKien[0].thanhTien === 3780000 && bg.phuKien[1].thanhTien === 2000000, 'phụ kiện 14 × 270.000 và 1 × 2.000.000', J(bg.phuKien));
  const tron = DomBaoGia.tinh(kq, Object.assign({}, dc, { lamTron: 'dong' }));
  const tay = bg.dong.reduce((a, d) => a + Math.round(d.thanhTien), 0) + 5780000;
  ok(tron.tong === tay, 'chế độ làm tròn từng dòng = cộng các dòng đã làm tròn', [tron.tong, tay]);
});

phan('Nhà máy: lọt khung trừ 15, phủ bì giữ nguyên, phụ kiện không vào SL', () => {
  const { sd } = dongHP();
  const kq = DomSoDo.tinh(sd, { truMacDinh: { rong: 15, cao: 15 } });
  const t1 = kq.dong[0], pb = kq.dong.find(d => d.tangId === 'pb');
  ok(t1.nmRong === 1269 && t1.nmCao === 1808, 'T1 1284×1823 → 1269×1808', [t1.nmRong, t1.nmCao]);
  ok(pb.kyHieu === 'Tr1' && pb.nmRong === 1300 && pb.nmCao === 1475, 'Phủ bì Tr1 1300×1475 giữ nguyên', [pb.kyHieu, pb.nmRong, pb.nmCao]);
  const tay = kq.dong.reduce((a, d) => a + (d.kieuLap === 'phu_bi' ? d.rong * d.cao : (d.rong - 15) * (d.cao - 15)) / 1e6 * d.sl, 0);
  ok(gan(kq.nmTongM2, tay, 1e-9), 'tổng m² nhà máy = tính tay', [kq.nmTongM2, tay]);
  ok(kq.tongTam === 57 && kq.phuKien.length === 2 && kq.phuKien[0].sl === 14, 'phụ kiện (V inox SL 14) không cộng vào 57 tấm');
  // Mức trừ: tấm ghi đè tầng; tầng tùy chỉnh; mặc định từ Cài đặt
  const sd2 = { tang: [
    { id: 'x', ten: 'X', kieuLap: 'lot_khung', tam: [{ id: 'q1', rong: 1000, cao: 2000, sl: 1 }, { id: 'q2', rong: 1000, cao: 2000, sl: 1, truRong: 0, truCao: 5 }] },
    { id: 'y', ten: 'Y', kieuLap: 'tuy_chinh', truRong: 20, truCao: 10, tam: [{ id: 'q3', rong: 1000, cao: 2000, sl: 2 }] }] };
  const k2 = DomSoDo.tinh(sd2, { truMacDinh: { rong: 12, cao: 12 } });
  ok(k2.dong[0].nmRong === 988 && k2.dong[0].nmCao === 1988, 'mặc định Cài đặt 12/12', [k2.dong[0].nmRong, k2.dong[0].nmCao]);
  ok(k2.dong[1].nmRong === 1000 && k2.dong[1].nmCao === 1995, 'tấm ghi đè 0/5', [k2.dong[1].nmRong, k2.dong[1].nmCao]);
  ok(k2.dong[2].nmRong === 980 && k2.dong[2].nmCao === 1990 && k2.tongTam === 4, 'tầng tùy chỉnh 20/10, SL 2', [k2.dong[2].nmRong, k2.dong[2].nmCao, k2.tongTam]);
});

phan('Số đo sai: không ra m² âm, có lý do "Cần xem lại"', () => {
  const sd = { tang: [{ id: 't', ten: 'T1', kieuLap: 'lot_khung', tam: [
    { id: 'a', rong: 1284, cao: '', sl: 1 },     // thiếu cao
    { id: 'b', rong: -5, cao: 1000, sl: 1 },     // số âm
    { id: 'c', rong: 1, cao: 1, sl: 1 },         // 1×1 (dòng phụ kiện gõ nhầm)
    { id: 'd', rong: '', cao: '', sl: 1 },       // tấm trống
    { id: 'e', rong: 10, cao: 2000, sl: 1 },     // trừ 15 → âm
    { id: 'f', rong: 1000, cao: 1000, sl: '' },  // thiếu SL
    { id: 'g', rong: '1.284', cao: '1823', sl: '2' } // chữ gõ tay
  ] }] };
  const kq = DomSoDo.tinh(sd), ly = id => (kq.canXem.find(x => x.tamId === id) || { lyDo: [] }).lyDo;
  ok(kq.dong.every(d => d.m2 === null || d.m2 >= 0) && kq.dong.every(d => d.nmM2 === null || d.nmM2 >= 0), 'không có m² âm');
  ok(kq.dong.find(d => d.tamId === 'a').m2 === null && ly('a').includes('thieu_chieu'), 'thiếu cao → m² trống + thieu_chieu', ly('a'));
  ok(ly('b').includes('so_sai') && kq.dong.find(d => d.tamId === 'b').m2 === null, 'số âm → so_sai', ly('b'));
  ok(ly('c').includes('kich_thuoc_nho'), '1×1 → kich_thuoc_nho', ly('c'));
  ok(ly('d').join() === 'trong' && !kq.dong.some(d => d.tamId === 'd'), 'tấm trống không đánh số, không vào tổng', ly('d'));
  ok(ly('e').includes('nm_am') && kq.dong.find(d => d.tamId === 'e').nmRong === null, 'trừ ra âm → nm_am, không có kích thước nhà máy', ly('e'));
  ok(ly('f').includes('sl_sai') && kq.dong.find(d => d.tamId === 'f').sl === 0, 'thiếu SL → sl_sai, tính 0', ly('f'));
  const g = kq.dong.find(d => d.tamId === 'g');
  ok(g.rong === 1284 && g.sl === 2 && gan(g.m2, 2 * 2.340732), '"1.284" gõ tay = 1284 mm', [g.rong, g.sl, g.m2]);
  ok(kq.tongTam === 1 + 1 + 1 + 1 + 0 + 2 && kq.dong.length === 6, 'đếm 6 dòng, bỏ tấm trống', [kq.tongTam, kq.dong.length]);
  const don = DomSoDo.donTamTrong(sd);
  ok(don.soXoa === 1 && don.soDo.tang[0].tam.length === 6, 'Dọn tấm trống bỏ đúng 1 tấm', don.soXoa);
  ok(sd.tang[0].tam.length === 7, 'Dọn không sửa dữ liệu gốc');
});

phan('Dán nhiều dòng (Excel, Zalo, ghi tay)', () => {
  const r = DomSoDo.phanTichDan([
    'TT\tKý hiệu\tRộng\tcao', '1284x1823x2', 'T1 1284 × 1823', 'T2: 1284*1712 sl 3', '1\tT1\t1284\t1823\t2,340732\t1',
    '1.284 x 1.823', '', 'abc 12', 'Tr3 500x1475 (4 tấm)'].join('\n'));
  const t = J(r.tam);
  ok(r.boQua === 1, 'bỏ qua dòng tiêu đề', r.boQua);
  ok(t[0].rong === 1284 && t[0].cao === 1823 && t[0].sl === 2 && t[0].kyHieu === '', '1284x1823x2', t[0]);
  ok(t[1].kyHieu === 'T1' && t[1].sl === 1, 'T1 1284 × 1823', t[1]);
  ok(t[2].kyHieu === 'T2' && t[2].cao === 1712 && t[2].sl === 3, 'T2: 1284*1712 sl 3', t[2]);
  ok(t[3].kyHieu === 'T1' && t[3].rong === 1284 && t[3].cao === 1823 && t[3].sl === 1, 'hàng chép từ bảng (có TT, DTích)', t[3]);
  ok(t[4].rong === 1284 && t[4].cao === 1823, '1.284 x 1.823 (dấu chấm ngăn nghìn)', t[4]);
  ok(t[5].kyHieu === 'Tr3' && t[5].sl === 4, 'Tr3 500x1475 (4 tấm)', t[5]);
  ok(r.loi.length === 1 && r.loi[0].dong === 8, 'dòng "abc 12" báo lỗi ở dòng 8', J(r.loi));
});

phan('Báo giá: ghi đè giá, chiết khấu, VAT, khác biệt sau chốt', () => {
  const { sd, dc } = dongHP();
  const kq = DomSoDo.tinh(sd);
  const bg = DomBaoGia.tinh(kq, Object.assign({}, dc, { giaTang: { pb: 700000 }, giaTam: { a1: 0 } }));
  ok(bg.dong[0].donGia === 0 && bg.dong[0].nguonGia === 'tam', 'giá tấm ghi đè (kể cả 0)');
  ok(bg.dong.find(d => d.tamId === 'a43').donGia === 700000 && bg.dong.find(d => d.tamId === 'a43').nguonGia === 'tang', 'giá tầng ghi đè');
  const ck = DomBaoGia.tinh(kq, Object.assign({}, dc, { chietKhau: { kieu: 'phan_tram', giaTri: 5 }, vat: { phanTram: 8 } }));
  const truoc = Math.round(78046340.02 - Math.round(78046340.02 * 0.05));
  ok(ck.chietKhau === Math.round(78046340.02 * 0.05) && ck.truocThue === truoc && ck.vat === Math.round(truoc * 0.08) && ck.tong === truoc + ck.vat, 'chiết khấu 5% rồi VAT 8%', [ck.chietKhau, ck.truocThue, ck.vat, ck.tong]);
  const thieu = DomBaoGia.tinh(kq, { giaPhuKien: dc.giaPhuKien });
  ok(!thieu.duGia && thieu.canXem.length === 57 && thieu.dong[0].thanhTien === null, 'chưa có đơn giá → báo thiếu giá, không bịa số');
  // Chốt rồi sửa số đo → khác biệt
  const chot = J(DomBaoGia.tinh(kq, dc));
  const sd2 = J(sd); sd2.tang[0].tam[0].rong = 1300; sd2.tang[0].tam.push({ id: 'moi', kyHieu: '', rong: 500, cao: 500, sl: 1 }); sd2.tang[1].tam.shift();
  const moi = DomBaoGia.tinh(DomSoDo.tinh(sd2), dc), ss = DomBaoGia.soSanh(chot, moi);
  ok(ss.coKhac && ss.them.length === 1 && ss.bot.length === 1 && ss.doi.length === 1 && ss.doi[0].truong.some(t => t.ten === 'rong' && t.cu === 1284 && t.moi === 1300), 'thêm 1, bớt 1, đổi 1 (rộng 1284 → 1300)', { them: ss.them.length, bot: ss.bot.length, doi: J(ss.doi) });
  ok(ss.chenh === moi.tong - chot.tong && ss.chenh !== 0, 'chênh tiền', ss.chenh);
  ok(!DomBaoGia.soSanh(chot, J(DomBaoGia.tinh(kq, dc))).coKhac, 'không sửa gì → không khác');
});

phan('Bằng chữ', () => {
  const c = [[0, 'Không đồng'], [5, 'Năm đồng'], [15, 'Mười lăm đồng'], [21, 'Hai mươi mốt đồng'], [24, 'Hai mươi tư đồng'], [11, 'Mười một đồng'],
    [105, 'Một trăm linh năm đồng'], [1005, 'Một nghìn không trăm linh năm đồng'], [1000000, 'Một triệu đồng'], [2000500, 'Hai triệu năm trăm đồng'],
    [1000000000, 'Một tỷ đồng'], [12345678901, 'Mười hai tỷ ba trăm bốn mươi lăm triệu sáu trăm bảy mươi tám nghìn chín trăm linh một đồng'], [-50000, 'Âm năm mươi nghìn đồng']];
  c.forEach(([n, s]) => ok(DomBaoGia.bangChu(n) === s, String(n), DomBaoGia.bangChu(n)));
});

phan('Tiến độ: bước hiện tại, sự cố, quá hạn, Hôm nay', () => {
  const ds = J(T.g('V3_BUOC_MAC_DINH')).map((b, i) => ({ ma: b[0], ten: b[1], thuTu: i + 1, thuTien: b[2] }));
  const hom = '2026-12-07';
  const buoc = [
    { congTrinh: 'A', buoc: 'b01', trangThai: 'Đã xong', ngay: '2026-11-20' },
    { congTrinh: 'A', buoc: 'b02', trangThai: 'đã xong ', ngay: '21/11/2026' },
    { congTrinh: 'A', buoc: 'b03', trangThai: 'Đang làm', ngay: '2026-12-09', nguoi: 'Tuấn, Phú' },
    { congTrinh: 'A', buoc: 'b04', trangThai: '', ngay: '2026-12-05' },
    { congTrinh: 'A', buoc: 'b05', trangThai: 'Đã hủy', ngay: '2026-12-01' },
    { congTrinh: 'A', buoc: 'b07', trangThai: 'Sự cố', ngay: '2026-12-07', nguoi: 'Hải' },
    { congTrinh: 'B', buoc: 'b01', trangThai: 'Đã hủy' }, { congTrinh: 'B', buoc: 'b02', trangThai: 'Chưa làm', ngay: '2026-12-07', nguoi: 'Tuấn' },
    { congTrinh: 'C', buoc: 'b01', trangThai: 'Chưa làm', ngay: '2026-12-01' } // C đã xóa
  ];
  const ta = DomTienDo.tomTat(ds, buoc.filter(b => b.congTrinh === 'A'));
  ok(ta.hienTai === 3 && ta.suCo && ta.soXong === 2 && ta.n === 11, 'A: bước 3, có sự cố, 2 bước xong', [ta.hienTai, ta.suCo, ta.soXong]);
  ok(DomTienDo.tomTat(ds, buoc.filter(b => b.congTrinh === 'B')).hienTai === 2, 'B: bước 1 đã hủy → bước hiện tại 2');
  const xong = ds.map(b => ({ buoc: b.ma, trangThai: 'Đã xong' }));
  ok(DomTienDo.tomTat(ds, xong).xongHet && DomTienDo.tomTat(ds, xong).hienTai === 12, 'xong hết → 12 (n + 1)');
  const v = DomTienDo.viec([{ id: 'A', tenKhach: 'Đồng HP' }, { id: 'B' }, { id: 'C', trangThai: 'da_xoa' }], buoc, ds, hom);
  ok(v.length === 6 && !v.some(x => x.congTrinh === 'C') && !v.some(x => x.ma === 'b05'), '6 việc (A 5, B 1): bỏ bước đã hủy và công trình đã xóa', v.length);
  ok(v.find(x => x.ma === 'b04').quaHan && !v.find(x => x.ma === 'b03').quaHan, 'b04 chưa làm, ngày 05/12 → quá hạn; b03 đang làm thì không');
  ok(v.find(x => x.ma === 'b02' && x.congTrinh === 'A').ngay === '2026-11-21', 'ngày gõ 21/11/2026 → 2026-11-21');
  const h = DomTienDo.homNay(v, hom);
  ok(h.quaHan.length === 1 && h.homNay.length === 2 && h.bayNgay.length === 1 && h.suCo.length === 1 && h.canThu.length === 1 && h.canThu[0].ma === 'b03',
    'Hôm nay: 1 quá hạn, 2 hôm nay, 1 trong 7 ngày, 1 sự cố, 1 cần thu', J({ q: h.quaHan.length, h: h.homNay.length, b: h.bayNgay.length, s: h.suCo.length, t: h.canThu.map(x => x.ma) }));
  ok(DomTienDo.cuaNguoi(v, 'tuan').length === 2 && DomTienDo.cuaNguoi(v, 'Phú').length === 1, 'Việc của tôi: lọc theo người (không dấu, ô nhiều người)');
});

phan('Công nợ: đã thu, còn nợ, "chưa xác định" khác 0, lợi nhuận', () => {
  const tt = [{ congTrinh: 'A', soTien: 20000000, buoc: 'b03', ngay: '2026-11-25' }, { congTrinh: 'A', soTien: '30000000', buoc: 'b06', ngay: '2026-12-05' },
    { congTrinh: 'A', soTien: 5000000, trangThai: 'da_xoa' }, { congTrinh: 'B', soTien: 1000000, ngay: '2026-12-06' }];
  const cp = [{ congTrinh: 'A', loai: 'kinh_nhap', soTien: 40000000 }, { congTrinh: 'A', loai: 'vat_tu', soTien: 5000000 }, { congTrinh: 'A', loai: 'la', soTien: 100 }];
  const a = DomCongNo.tinh({ id: 'A', giaTri: 78046340 }, tt, cp);
  ok(a.daThu === 50000000 && a.conNo === 28046340 && !a.tatToan && a.soPhieu === 2, 'A: thu 50tr (bỏ phiếu đã xóa), còn 28.046.340', J(a));
  ok(a.tongChi === 45000100 && a.chiPhi.khac === 100 && a.loiNhuanGop === 78046340 - 45000100, 'chi phí theo loại, loại lạ vào "khác", lợi nhuận gộp');
  const b = DomCongNo.tinh({ id: 'B', giaTri: null }, tt, cp);
  ok(b.giaTri === null && b.conNo === null && b.loiNhuanGop === null && b.daThu === 1000000 && !b.tatToan, 'B chưa chốt giá: còn nợ = chưa xác định (null), không phải 0');
  const z = DomCongNo.tinh({ id: 'Z', giaTri: 0 }, tt, cp);
  ok(z.giaTri === 0 && z.conNo === 0 && z.tatToan, 'giá trị 0 là số 0 thật (đã tất toán)');
  ok(J(DomCongNo.theoBuoc(tt, 'A')).b03 === 20000000 && DomCongNo.theoBuoc(tt, 'A').b06 === 30000000, 'tiền theo bước');
  const th = DomCongNo.tongHop([{ id: 'A', giaTri: 78046340 }, { id: 'B', giaTri: '' }, { id: 'X', trangThai: 'da_xoa', giaTri: 5 }], tt, cp, '2026-12-01', '2026-12-31');
  ok(th.soCongTrinh === 2 && th.chuaXacDinh === 1 && th.phaiThu === 28046340 && th.daThuTrongKy === 31000000, 'tổng hợp tháng 12', J(th));
});

phan('Chung: đọc số, ngày, mã công trình', () => {
  const s = DomChung.so;
  ok(s('1284') === 1284 && s('1.284') === 1284 && s('1,5') === 1.5 && s('2.5') === 2.5 && s('1.234,5') === 1234.5 && s('') === null && s('abc') === null && s(' 12 ') === 12, 'so()');
  ok(DomChung.isoNgay('7/12/2026') === '2026-12-07' && DomChung.isoNgay('31/02/2026') === '' && DomChung.isoNgay('2026-12-07T10:00:00Z') === '2026-12-07', 'isoNgay');
  ok(DomChung.isoTuNgay(new Date('2026-12-07T18:30:00Z')) === '2026-12-08', '18:30 UTC là ngày hôm sau ở Việt Nam');
  ok(DomChung.isoCong('2026-12-28', 7) === '2027-01-04', 'cộng ngày qua năm');
  ok(DomChung.maCongTrinh(2026, 31) === 'TK-26-031' && DomChung.maCongTrinh('26', 1234) === 'TK-26-1234', 'mã TK-26-031');
});

// ---------- Db trên Google giả lập ----------
phan('Db: thêm, đọc kiểu, mã công trình, nhật ký', () => {
  const D = moTruong(), g = D.g, ss = D.ss;
  const ma1 = g('dbGiaoDich_')(() => g('dbMaCongTrinhK_')(ss, new Date('2026-12-07T03:00:00Z')));
  const ma2 = g('dbGiaoDich_')(() => g('dbMaCongTrinhK_')(ss, new Date('2026-12-07T03:00:00Z')));
  ok(ma1 === 'TK-26-001' && ma2 === 'TK-26-002', 'mã tăng dần', [ma1, ma2]);
  const a = g('dbThem_')(ss, 'CongTrinh', { id: ma1, tenKhach: 'Đồng Hải Phát', sdt: '0969595923', trangThai: 'dang_lam' });
  ok(a.version === 1 && a.taoBoi === 'chu@gmail.com', 'version 1, người tạo');
  const doc = J(g('dbTim_')(ss, 'CongTrinh', ma1));
  ok(doc.sdt === '0969595923' && doc.giaTri === null && doc.suCo === false && doc.version === 1, 'đọc lại: giữ số 0 đầu, giaTri trống = null, suCo = false', doc);
  g('v3CauHinhGhi_')(ss, 'soThuTu_26', '0', '');
  const ma3 = g('dbGiaoDich_')(() => g('dbMaCongTrinhK_')(ss, new Date('2026-12-07T03:00:00Z')));
  ok(ma3 === 'TK-26-002', 'bộ đếm bị sửa lùi về 0: bỏ qua mã đã có (001)', ma3);
  ok(nem(() => g('dbThem_')(ss, 'CongTrinh', { id: ma1 })) !== null, 'trùng mã → lỗi');
  ok(/không có cột/.test((nem(() => g('dbThem_')(ss, 'CongTrinh', { tenSai: 1 })) || {}).message), 'cột lạ → lỗi');
  const tt = g('dbThem_')(ss, 'ThanhToan', { congTrinh: ma1, soTien: 20000000, ngay: '2026-12-07' });
  ok(/^TH-/.test(tt.id) && J(g('dbTim_')(ss, 'ThanhToan', tt.id)).soTien === 20000000, 'tự tạo id, số tiền đọc lại là số');
  const m2 = g('dbThem_')(ss, 'SoDo', { id: ma1, tongM2: 1.284, json: { tang: [] } });
  ok(J(g('dbTim_')(ss, 'SoDo', ma1)).tongM2 === 1.284, '1.284 m² lưu và đọc lại đúng 1.284 (không thành 1284)');
  const nk = ss.getSheetByName('NhatKy').getLastRow() - 1;
  ok(nk === 3, 'mỗi lần thêm 1 dòng nhật ký', nk);
  ok(D.cache.has('v3:phien'), 'ghi xong đổi khóa bộ đệm');
});

phan('Db: hai người sửa — cùng trường thì xung đột, khác trường thì gộp', () => {
  const D = moTruong(), g = D.g, ss = D.ss;
  g('dbThem_')(ss, 'CongTrinh', { id: 'TK-26-001', tenKhach: 'Đồng HP', sdt: '', diaChi: 'Số 43' });
  const moA = J(g('dbTim_')(ss, 'CongTrinh', 'TK-26-001')), moB = J(moA); // A và B cùng mở bản version 1
  D.env.email = 'b@gmail.com';
  const rb = g('dbGhi_')(ss, 'CongTrinh', 'TK-26-001', { tenKhach: 'Đồng Hải Phát' }, { version: moB.version, goc: { tenKhach: moB.tenKhach } });
  ok(rb.version === 2 && !rb.gop, 'B ghi trước: version 2');
  D.env.email = 'a@gmail.com';
  const ra = g('dbGhi_')(ss, 'CongTrinh', 'TK-26-001', { sdt: '0912' }, { version: moA.version, goc: { sdt: moA.sdt } });
  const sau = J(g('dbTim_')(ss, 'CongTrinh', 'TK-26-001'));
  ok(ra.gop && ra.version === 3 && sau.tenKhach === 'Đồng Hải Phát' && sau.sdt === '0912', 'A sửa trường khác: gộp, giữ cả hai thay đổi', sau);
  const nkTruoc = ss.getSheetByName('NhatKy').getLastRow();
  const e = nem(() => g('dbGhi_')(ss, 'CongTrinh', 'TK-26-001', { tenKhach: 'Đồng H.P' }, { version: moA.version, goc: { tenKhach: moA.tenKhach } }));
  const sau2 = J(g('dbTim_')(ss, 'CongTrinh', 'TK-26-001'));
  ok(e && e.ma === 'XUNG_DOT' && J(e.chiTiet)[0].truong === 'tenKhach' && J(e.chiTiet)[0].hienTai === 'Đồng Hải Phát', 'A sửa cùng trường B đã sửa: XUNG_DOT', e && [e.ma, e.message]);
  ok(sau2.tenKhach === 'Đồng Hải Phát' && sau2.version === 3 && ss.getSheetByName('NhatKy').getLastRow() === nkTruoc, 'xung đột thì không ghi gì, không thêm nhật ký');
  const giong = g('dbGhi_')(ss, 'CongTrinh', 'TK-26-001', { tenKhach: 'Đồng Hải Phát' }, { version: 1, goc: { tenKhach: 'Đồng HP' } });
  ok(giong.khongDoi && ss.getSheetByName('NhatKy').getLastRow() === nkTruoc, 'sửa thành đúng giá trị người khác đã sửa: không xung đột, không ghi');
  const thieuGoc = nem(() => g('dbGhi_')(ss, 'CongTrinh', 'TK-26-001', { diaChi: 'Số 45' }, { version: 1 }));
  ok(thieuGoc && thieuGoc.ma === 'XUNG_DOT', 'version cũ mà không gửi giá trị gốc → coi là xung đột (an toàn)');
  const r4 = g('dbGhi_')(ss, 'CongTrinh', 'TK-26-001', { diaChi: 'Số 45' }, { version: 3 });
  ok(r4.version === 4 && !r4.gop, 'đúng version: ghi thẳng');
  const nk = J(g('dbDocBang_')(ss, 'NhatKy')).filter(x => x.hanhDong === 'sua');
  ok(nk.length === 3 && nk[0].boi === 'b@gmail.com' && nk[0].truoc.tenKhach === 'Đồng HP' && nk[0].sau.tenKhach === 'Đồng Hải Phát', 'nhật ký ghi người sửa, trước/sau', nk[0]);
  ok(/Không được sửa/.test((nem(() => g('dbGhi_')(ss, 'CongTrinh', 'TK-26-001', { version: 9 })) || {}).message), 'không cho sửa cột version');
  D.env.khoaBan = true;
  ok(/Đang có thao tác khác/.test((nem(() => g('dbGhi_')(ss, 'CongTrinh', 'TK-26-001', { diaChi: 'x' })) || {}).message), 'khóa bận → báo thử lại');
  D.env.khoaBan = false;
});

phan('Db: xóa mềm, ô JSON dài chia sang json2', () => {
  const D = moTruong(), g = D.g, ss = D.ss;
  g('dbThem_')(ss, 'CongTrinh', { id: 'TK-26-001', tenKhach: 'X', trangThai: 'dang_lam' });
  g('dbThem_')(ss, 'CongTrinh', { id: 'TK-26-002', tenKhach: 'Y', trangThai: 'dang_lam' });
  g('dbXoa_')(ss, 'CongTrinh', 'TK-26-001', { version: 1 });
  ok(J(g('dbDocBang_')(ss, 'CongTrinh')).map(x => x.id).join() === 'TK-26-002', 'đã xóa thì không hiện');
  ok(J(g('dbDocBang_')(ss, 'CongTrinh', { caDaXoa: true })).length === 2, 'vẫn còn trong bảng (khôi phục được)');
  ok(J(g('dbDocBang_')(ss, 'NhatKy')).some(x => x.hanhDong === 'xoa'), 'nhật ký ghi hành động xóa');
  ok(nem(() => g('dbXoa_')(ss, 'SoDo', 'x')) !== null, 'bảng không có trangThai thì không xóa mềm được');
  const lon = { tang: Array.from({ length: 15 }, (_, i) => ({ id: 't' + i, ten: 'T' + i, tam: Array.from({ length: 40 }, (_, j) => ({ id: 'k' + i + '_' + j, kyHieu: 'T' + i, rong: 1284, cao: 1823, sl: 1, ghiChuNM: 'Mài siết 4 cạnh' })) })) };
  const n = JSON.stringify(lon).length;
  g('dbThem_')(ss, 'SoDo', { id: 'TK-26-002', json: lon });
  const sh = ss.getSheetByName('SoDo'), cot = g('v3Cot_')('SoDo');
  const o1 = sh.getRange(2, cot.indexOf('json') + 1).getValue(), o2 = sh.getRange(2, cot.indexOf('json2') + 1).getValue();
  ok(n > 45000 && o1.length === 45000 && o2.length === n - 45000, '600 tấm (' + n + ' ký tự) chia 2 ô', [n, o1.length, o2.length]);
  ok(JSON.stringify(J(g('dbTim_')(ss, 'SoDo', 'TK-26-002')).json) === JSON.stringify(lon), 'đọc lại ghép đúng');
  const qua = { tang: [{ id: 'x', tam: Array.from({ length: 1500 }, (_, j) => ({ id: 'k' + j, kyHieu: 'T', rong: 1284, cao: 1823, sl: 1, ghiChuNM: 'Mài siết 4 cạnh' })) }] };
  ok(/quá dài/.test((nem(() => g('dbThem_')(ss, 'SoDo', { id: 'TK-26-009', json: qua })) || {}).message) && !g('dbTim_')(ss, 'SoDo', 'TK-26-009'), 'quá 2 ô → báo lỗi, không ghi nửa chừng');
  g('dbGhi_')(ss, 'SoDo', 'TK-26-002', { json: { tang: [] } }, { version: 1 });
  ok(sh.getRange(2, cot.indexOf('json2') + 1).getValue() === '', 'ghi bản ngắn thì xóa phần json2 cũ');
});

phan('Api: vai trò và câu báo lỗi', () => {
  const D = moTruong(), g = D.g, ss = D.ss;
  [['chu@gmail.com', 'quan_tri'], ['nv@gmail.com', 'nhan_vien'], ['xem@gmail.com', 'xem'], ['an@gmail.com', 'nhan_vien']].forEach(([email, vaiTro]) =>
    g('dbThem_')(ss, 'NguoiDung', { id: email, email, vaiTro, an: email === 'an@gmail.com' }));
  g('dbThem_')(ss, 'CongTrinh', { id: 'TK-26-001', tenKhach: 'A' });
  const API = g('V3_API');
  API.thuSua = { quyen: 'nhan_vien', fn: p => g('dbGhi_')(ss, 'CongTrinh', 'TK-26-001', { tenKhach: p.ten }, { version: p.version, goc: { tenKhach: 'A' } }).version };
  API.thuQuanTri = { quyen: 'quan_tri', fn: () => 'ok' };
  const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(g('api')(lenh, p ? JSON.stringify(p) : '')); };
  ok(goi('nv@gmail.com', 'toi').data.vaiTro === 'nhan_vien' && goi('la@gmail.com', 'toi').data.vaiTro === null, 'toi: trả vai trò, người lạ = null');
  ok(goi('nv@gmail.com', 'thuSua', { ten: 'B', version: 1 }).data === 2, 'nhân viên sửa được');
  const x = goi('xem@gmail.com', 'thuSua', { ten: 'C', version: 2 });
  ok(!x.ok && /cần quyền Nhân viên/.test(x.error), 'quyền Xem bị chặn sửa', x.error);
  const l = goi('la@gmail.com', 'thuSua', { ten: 'C', version: 2 });
  ok(!l.ok && /chưa được cấp quyền/.test(l.error), 'người chưa có trong NguoiDung bị chặn', l.error);
  ok(!goi('an@gmail.com', 'thuSua', { ten: 'C', version: 2 }).ok, 'người bị ẩn bị chặn');
  ok(!goi('nv@gmail.com', 'thuQuanTri').ok && goi('chu@gmail.com', 'thuQuanTri').data === 'ok', 'Cài đặt chỉ cho quản trị');
  const xd = goi('chu@gmail.com', 'thuSua', { ten: 'D', version: 1 });
  ok(!xd.ok && xd.ma === 'XUNG_DOT' && xd.chiTiet[0].truong === 'tenKhach' && xd.banGhi.tenKhach === 'B', 'xung đột trả mã, chi tiết và bản mới nhất', xd);
  ok(goi('', 'thuSua', {}).error.indexOf('Không đọc được tài khoản') === 0, 'không có email → nhắc đăng nhập');
  ok(goi('nv@gmail.com', 'khongCo').error === 'Không có lệnh khongCo' && goi('nv@gmail.com', 'danhTinh').ok !== undefined, 'lệnh lạ');
  D.env.email = 'nv@gmail.com';
  ok(!J(g('api')('thuSua', '{sai')).ok, 'JSON hỏng → báo dữ liệu không hợp lệ');
  // Bộ đệm danh sách người dùng: sửa NguoiDung thì hết hiệu lực ngay
  D.cache.delete('v3:nd'); g('api')('toi', '');
  ok(D.cache.has('v3:nd'), 'danh sách người dùng được giữ trong bộ đệm');
  g('dbGhi_')(ss, 'NguoiDung', 'xem@gmail.com', { vaiTro: 'nhan_vien' }, {});
  ok(!D.cache.has('v3:nd'), 'sửa NguoiDung → bỏ bộ đệm');
});

console.log('\n' + (soLoi ? '✗ ' + soLoi + ' lỗi, ' : '✓ 0 lỗi, ') + soDat + ' phép kiểm đạt.');
process.exit(soLoi ? 1 : 0);
