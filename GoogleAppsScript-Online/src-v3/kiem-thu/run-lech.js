#!/usr/bin/env node
// Kiểm thử GĐ15: tấm đo 4 cạnh (rộng trên / dưới, cao trái / phải, đường chéo). Chạy: node kiem-thu/run-lech.js
// Quy tắc sếp chốt 23/12/2026: lệch ≤ 20 mm coi bằng, lấy trung bình làm tròn mm; lệch hơn: báo giá lấy cạnh lớn,
// đơn nhà máy ghi 4 cạnh, m² theo đúng hình (có đường chéo thì tính theo 2 tam giác, không thì rộng TB × cao TB).
'use strict';
const { moTruong } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet) : '')); } }
const gan = (a, b, sai) => typeof a === 'number' && Math.abs(a - b) <= (sai === undefined ? 1e-6 : sai);
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const T = moTruong();
const { DomSoDo: S, DomBaoGia, DomChungTu: CT } = T.g('({ DomSoDo, DomBaoGia, DomChungTu })');

// Tấm vuông góc trái, cạnh phải nghiêng: trên 1000, dưới 1040, cao 2000 → cao phải √(40² + 2000²), chéo trên trái → dưới phải √(1040² + 2000²).
const CAO_PHAI = Math.hypot(40, 2000), CHEO = Math.hypot(1040, 2000);
const sd = { tang: [
  { id: 'lk', ten: 'T1', kieuLap: 'lot_khung', tam: [
    { id: 'a', kyHieu: 'T1', rong: 1284, cao: 1823, sl: 1 },
    { id: 'b', kyHieu: 'T1', rong: 1284, rong2: 1290, cao: 1823, cao2: 1830, sl: 1 },
    { id: 'c', kyHieu: 'T1', rong: 1280, rong2: 1300, cao: 1823, sl: 1 },
    { id: 'd', kyHieu: 'T1', rong: 1280, rong2: 1301, cao: 1823, sl: 2 },
    { id: 'e', kyHieu: 'T1', rong: 1000, rong2: 1040, cao: 2000, cao2: Math.round(CAO_PHAI), cheo: Math.round(CHEO), sl: 1 },
    { id: 'f', kyHieu: 'T1', rong: 1000, rong2: 1040, cao: 2000, cheo: 500, sl: 1 },
    { id: 'g', kyHieu: 'T1', rong: 1000, rong2: 1040, cao: 2000, cheo: 2400, sl: 1 },
    { id: 'h', kyHieu: 'T1', rong2: 1200, cao: 1500, sl: 1 },
    { id: 'i', kyHieu: 'T1', rong: 1200, rong2: 'abc', cao: 1500, sl: 1 },
    { id: 'j', kyHieu: 'T1', rong: 1200, cao: 1500, cheo: 1900, sl: 1 }
  ] },
  { id: 'pb', ten: 'Phủ khung', kieuLap: 'phu_bi', tam: [
    { id: 'k', kyHieu: 'Tr1', rong: 900, rong2: 950, cao: 1500, sl: 1 },
    { id: 'l', kyHieu: 'Tr1', cao2: 1500, sl: 1 }
  ] }
], phuKien: [], nghiemThu: {} };
const kq = J(S.tinh(sd)), D = id => kq.dong.find(d => d.tamId === id), ly = id => (kq.canXem.find(c => c.tamId === id) || { lyDo: [] }).lyDo;

phan('Cặp cạnh: bằng, lệch ≤ 20 mm, lệch hơn 20 mm', () => {
  ok(J(S.capCanh(1284, null)).v === 1284 && J(S.capCanh(null, null)).v === null, 'một số: cạnh kia bằng nó; trống cả hai: null');
  const b = J(S.capCanh(1284, 1287));
  ok(b.v === 1286 && !b.laLech && b.lech === 3, '1284 / 1287 → trung bình 1285,5 làm tròn 1286', b);
  const c = J(S.capCanh(1280, 1300));
  ok(c.v === 1290 && !c.laLech && c.hai.join() === '1290,1290', 'lệch đúng 20 mm: vẫn coi bằng', c);
  const d = J(S.capCanh(1301, 1280));
  ok(d.v === 1301 && d.laLech && d.hai.join() === '1301,1280', 'lệch 21 mm: tấm lệch, báo giá cạnh lớn, giữ thứ tự hai cạnh', d);
});

phan('Tấm thường không đổi', () => {
  const a = D('a');
  ok(a.rong === 1284 && a.cao === 1823 && a.nmRong === 1269 && a.nmCao === 1808 && a.canh === null && a.nmCanh === null && a.lech === false, 'T1 1284×1823 → 1269×1808', a);
  ok(ly('a').length === 0, 'không cần xem lại');
});

phan('Lệch ≤ 20 mm: trung bình, như tấm vuông', () => {
  const b = D('b');
  ok(b.rong === 1287 && b.cao === 1827 && b.lech === false && b.nmCanh === null, 'rộng 1287, cao 1826,5 → 1827', [b.rong, b.cao]);
  ok(b.nmRong === 1272 && b.nmCao === 1812 && gan(b.m2Tam, 1287 * 1827 / 1e6) && gan(b.nmM2Tam, 1272 * 1812 / 1e6), 'nhà máy trừ 15 từ số trung bình', [b.nmRong, b.nmCao]);
  ok(b.canh && b.canh.rTren === 1284 && b.canh.rDuoi === 1290 && b.canh.cTrai === 1823 && b.canh.cPhai === 1830 && !b.canh.laLechRong, 'giữ số thợ đo để in bản số đo gốc', b.canh);
  const c = D('c');
  ok(c.rong === 1290 && c.cao === 1823 && !c.lech, 'lệch đúng 20 mm: 1290', [c.rong, c.lech]);
});

phan('Lệch hơn 20 mm: báo giá cạnh lớn, nhà máy 4 cạnh', () => {
  const d = D('d');
  ok(d.lech === true && d.rong === 1301 && d.cao === 1823 && gan(d.m2Tam, 1301 * 1823 / 1e6) && gan(d.m2, 2 * d.m2Tam), 'báo giá 1301 × 1823', [d.rong, d.cao, d.m2Tam]);
  ok(d.nmCanh && d.nmCanh.rTren === 1265 && d.nmCanh.rDuoi === 1286 && d.nmCanh.cTrai === 1808 && d.nmCanh.cPhai === 1808 && d.nmCanh.cheo === null, 'nhà máy: mỗi cạnh trừ 15', d.nmCanh);
  ok(gan(d.nmM2Tam, (1265 + 1286) / 2 * 1808 / 1e6) && d.nmRong === 1286 && d.nmCao === 1808, 'không có chéo: rộng TB × cao TB', d.nmM2Tam);
  ok(ly('d').length === 0, 'tấm lệch không phải lỗi', ly('d'));
  const k = D('k');
  ok(k.nmCanh && k.nmCanh.rTren === 900 && k.nmCanh.rDuoi === 950 && k.rong === 950, 'phủ khung: 4 cạnh không trừ', k.nmCanh);
});

phan('Đường chéo: diện tích đúng hình', () => {
  ok(gan(S.dienTich4(1000, 1040, 2000, CAO_PHAI, CHEO), 2040000, 0.5), 'hình thang vuông 1000 / 1040 × 2000 = 2,04 m²', S.dienTich4(1000, 1040, 2000, CAO_PHAI, CHEO));
  ok(S.dienTich4(1000, 1040, 2000, 2000, 500) === null, 'chéo không khớp → null');
  const e = D('e');
  ok(e.rong === 1040 && e.cao === 2000 && gan(e.m2Tam, 1040 * 2000 / 1e6), 'báo giá theo cạnh lớn (cao phải 2000,4 đo thành 2000)', [e.rong, e.cao]);
  ok(e.nmCanh && e.nmCanh.rTren === 985 && e.nmCanh.rDuoi === 1025 && e.nmCanh.cheo > 2200 && e.nmCanh.cheo < CHEO, 'nhà máy: chéo ngắn lại sau khi trừ', e.nmCanh);
  ok(gan(e.nmM2Tam, (985 + 1025) / 2 * 1985 / 1e6, 0.003), 'm² nhà máy ≈ hình thang (985 + 1025) / 2 × 1985', e.nmM2Tam);
  ok(ly('e').length === 0, 'chéo khớp: không cần xem lại', ly('e'));
  const f = D('f');
  ok(ly('f').includes('cheo_sai') && gan(f.nmM2Tam, (985 + 1025) / 2 * 1985 / 1e6) && f.nmCanh.cheo === null, 'chéo 500: báo sai, tạm tính rộng TB × cao TB', [ly('f'), f.nmM2Tam]);
  ok(ly('g').includes('cheo_la') && D('g').nmCanh.cheo !== null, 'chéo lệch > 5% so với tấm vuông: nhắc kiểm tra, vẫn tính', ly('g'));
  const j = D('j');
  ok(!j.lech && j.canh === null && j.nmM2Tam === 1185 * 1485 / 1e6 && ly('j').length === 0, 'tấm vuông có chéo: bỏ qua chéo', j);
});

phan('Ô trống, ô sai', () => {
  const h = D('h');
  ok(h && h.rong === 1200 && h.cao === 1500 && ly('h').length === 0, 'chỉ có rộng dưới: dùng làm rộng', h);
  ok(ly('i').includes('so_sai'), 'rộng dưới không phải số → số sai', ly('i'));
  ok(D('l') && ly('l').includes('thieu_chieu'), 'chỉ có cao phải: tấm thiếu rộng, không phải tấm trống', ly('l'));
  ok(kq.soLech === 5, 'đếm 5 tấm lệch (d, e, f, g, k)', kq.soLech);
});

phan('Lưu, Hoàn tác các ô mới', () => {
  const r = S.apDung(sd, [{ loai: 'suaTam', tamId: 'a', doi: { rong2: '1.310', cao2: 1830, cheo: '2250' }, goc: { rong2: '', cao2: '', cheo: '' } }]);
  const t = J(S.timTam(r.soDo, 'a').tam);
  ok(t.rong2 === 1310 && t.cao2 === 1830 && t.cheo === 2250 && r.xungDot.length === 0, 'ghi rộng dưới, cao phải, chéo (đọc "1.310")', t);
  const nguoc = S.nguocNhom(sd, [{ loai: 'suaTam', tamId: 'a', doi: { rong2: 1310 }, goc: { rong2: '' } }]);
  const lai = J(S.timTam(S.apDung(r.soDo, nguoc).soDo, 'a').tam);
  ok(lai.rong2 === undefined, 'Hoàn tác bỏ rộng dưới', lai);
  const xoa = J(S.timTam(S.apDung(r.soDo, [{ loai: 'suaTam', tamId: 'a', doi: { rong2: '' }, goc: { rong2: 1310 } }]).soDo, 'a').tam);
  ok(xoa.rong2 === undefined && xoa.cao2 === 1830, 'xóa ô rộng dưới = bằng rộng trên', xoa);
});

phan('Báo giá, đơn đặt kính, bản số đo gốc', () => {
  const bg = J(DomBaoGia.tinh(S.tinh(sd), { donGia: 1000000 }));
  const bd = bg.dong.find(x => x.tamId === 'd');
  ok(bd.rong === 1301 && bd.cao === 1823 && gan(bd.m2, 2 * 1301 * 1823 / 1e6), 'báo giá: tấm lệch theo cạnh lớn', bd);
  const dk = J(CT.datKinh(S.tinh(sd), { giaNhap: 100000 }));
  const nd = dk.dong.find(x => x.tamId === 'd'), ne = dk.dong.find(x => x.tamId === 'e'), na = dk.dong.find(x => x.tamId === 'a');
  ok(nd.rong === '1265 / 1286' && nd.cao === 1808 && nd.lech === 'Tấm lệch: rộng trên / dưới', 'đặt kính: ô Rộng ghi trên / dưới', [nd.rong, nd.cao, nd.lech]);
  ok(/^Tấm lệch: rộng trên \/ dưới; chéo góc trên trái → dưới phải 2\.\d{3}$/.test(ne.lech), 'đặt kính: ghi chéo nhà máy', ne.lech);
  ok(gan(nd.tienNhap, D('d').nmM2 * 100000, 0.01) && na.lech === undefined && na.rong === 1269, 'tiền nhập theo m² đúng hình; tấm thường không đổi', [nd.tienNhap, na]);
  ok(CT.chuGhiChu(nd) === 'Tấm lệch: rộng trên / dưới', 'chuỗi ghi chú có dòng lệch', CT.chuGhiChu(nd));
  const g = J(CT.soDoGoc(S.tinh(sd)));
  const gb = g.dong.find(x => x.tamId === 'b'), gd = g.dong.find(x => x.tamId === 'd'), ga = g.dong.find(x => x.tamId === 'a');
  ok(gb.rong === '1284 / 1290' && gb.cao === '1823 / 1830' && gb.lech === '4 cạnh lệch ≤ 20 mm, tính 1.287 × 1.827', 'số đo gốc: số thợ đo + số đã lấy trung bình', gb);
  ok(gd.rong === '1280 / 1301' && gd.cao === 1823 && gd.lech === 'Tấm lệch: rộng trên / dưới', 'số đo gốc: tấm lệch', gd);
  ok(ga.rong === 1284 && ga.lech === undefined, 'số đo gốc: tấm thường không đổi', ga);
  const g2 = J(CT.soDoGoc(S.tinh(S.apDung(sd, [{ loai: 'suaTam', tamId: 'b', doi: { rong2: 1295 }, goc: { rong2: 1290 } }]).soDo)));
  ok(CT.soSanh({ sd: g }, { sd: g2 }).doi.length === 1, 'sửa rộng dưới: bản số đo gốc báo khác');
});

phan('Dán từ Excel / Zalo: đọc 4 cạnh', () => {
  const doc = (s, k) => J(S.phanTichDan(s)).tam.map(t => [t.kyHieu, t.rong, t.rong2, t.cao, t.cao2, t.cheo, t.sl].map(v => (v === undefined ? '-' : v)).join(k || ' '));
  ok(doc('T1 1284/1310x1823/1830x2 chéo 2240')[0] === 'T1 1284 1310 1823 1830 2240 2', 'chữ "rộng trên / dưới × cao trái / phải × SL, chéo"', doc('T1 1284/1310x1823/1830x2 chéo 2240'));
  ok(doc('1284 / 1310 × 1823 sl 3, 1200x1500').join('|') === ' 1284 1310 1823 - - 3| 1200 - 1500 - - 1', 'một cạnh thứ hai, nhiều tấm một dòng', doc('1284 / 1310 × 1823 sl 3, 1200x1500'));
  ok(doc('1284x1823 cheo 2.240 2')[0] === ' 1284 - 1823 - 2240 2', 'chéo không bị đọc thành SL', doc('1284x1823 cheo 2.240 2'));
  ok(doc('1284x1823 che\u0301o 2240')[0] === ' 1284 - 1823 - 2240 1', 'chữ "chéo" gõ dấu kiểu tổ hợp (NFD)', doc('1284x1823 che\u0301o 2240'));
  const bang = 'TT\tKý hiệu\tRộng\tRộng dưới\tCao\tCao phải\tChéo\tSL\n1\tT1\t1284\t1310\t1823\t\t2240\t2\n2\tT1\t1284\t\t1823\t1830\t\t';
  ok(doc(bang).join('|') === 'T1 1284 1310 1823 - 2240 2|T1 1284 - 1823 1830 - 1', 'bảng có cột Rộng dưới, Cao phải, Chéo (Rộng, Cao không đứng cạnh nhau)', doc(bang));
  const dk = '1\tT1\t1269 / 1295\t1812\t2,322924\t1\t2,322924\tTấm lệch: rộng trên / dưới; chéo góc trên trái → dưới phải 2.219';
  ok(doc(dk)[0] === 'T1 1269 1295 1812 - 2219 1', 'chép hàng đơn đặt kính: ô "1269 / 1295" và chéo trong ghi chú', doc(dk));
  const phieu = 'TT\tTầng / nhóm\tRộng\tCao\tm²/tấm\tSL\t∑ m²\tKý hiệu tấm\tKiểu lắp\tGhi chú nhà máy\tCần hình vẽ\tRộng dưới\tCao phải\tChéo\tRộng TT\n1\tT1\t1284\t1823\t2.3\t2\t4.6\tT1\tLọt khung\t\t\t1310\t1830\t2240\t';
  const kp = J(S.phanTichDan(phieu));
  ok(doc(phieu)[0] === 'T1 1284 1310 1823 1830 2240 2' && !kp.haiCap.length, 'chép bảng phiếu nhập: đủ 4 cạnh, không báo "hai cặp kích thước"', [doc(phieu), kp.haiCap]);
  const nhom = J(S.chiaTangDan(null, S.phanTichDan('Tầng 1\n1284/1310x1823 chéo 2240\n1000x2000').tam));
  ok(nhom.length === 1 && nhom[0].tam[0].rong2 === 1310 && nhom[0].tam[0].cheo === 2240 && nhom[0].tam[1].rong2 === undefined, 'chia tầng giữ 4 cạnh', nhom);
  const ops = S.opsDanTang(sd, nhom), moi = S.apDung(sd, ops).soDo, tm = moi.tang[moi.tang.length - 1].tam[0];
  ok(tm.rong2 === 1310 && tm.cheo === 2240 && J(S.tinh(moi)).dong.find(d => d.tamId === tm.id).lech === true, 'dán xong: tấm lệch trong số đo', tm);
});

console.log('\n' + (soLoi ? '✗ ' + soLoi + ' lỗi' : '✓ Tất cả đạt') + ' (' + soDat + ' phép thử)');
process.exit(soLoi ? 1 : 0);
