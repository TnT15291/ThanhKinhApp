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
const { DomChung, DomSoDo, DomBaoGia, DomTienDo, DomCongNo, DomCongTrinh } = T.g('({ DomChung, DomSoDo, DomBaoGia, DomTienDo, DomCongNo, DomCongTrinh })');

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

phan('Dán một lần hết các tầng', () => {
  const chia = (dan, sd) => { const r = DomSoDo.phanTichDan(dan); return { r, n: J(DomSoDo.chiaTangDan(sd || null, r.tam)) }; };
  const gon = n => n.map(g => DomSoDo.tenTang(g) + '/' + g.kieuLap + ': ' + g.tam.map(t => (t.kyHieu || '-') + ' ' + t.rong + 'x' + t.cao + 'x' + t.sl).join(', ')).join(' | ');
  const la = (dan, mong, ten) => { const c = chia(dan); ok(gon(c.n) === mong && !c.r.loi.length, ten, [gon(c.n), J(c.r.loi)]); };
  la('Tầng 1\n1284x1823x2\n1290x1823\nTầng 2:\n1000x1500', 'Tầng 1/lot_khung: - 1284x1823x2, - 1290x1823x1 | Tầng 2/lot_khung: - 1000x1500x1', 'tiêu đề Tầng 1 / Tầng 2:');
  la('Tầng trệt\n1284x1823\nLửng\n1000x1500\nTum\n900x1200'.normalize('NFD'), 'Trệt/lot_khung: - 1284x1823x1 | Lửng/lot_khung: - 1000x1500x1 | Tum/lot_khung: - 900x1200x1', 'Trệt, Lửng, Tum (chữ NFD từ máy Mac)');
  la('T1:\n1284x1823\nT2\n1000x1500', 'T1/lot_khung: T1 1284x1823x1 | T2/lot_khung: T2 1000x1500x1', 'tiêu đề T1: / T2');
  la('T1\t1284\t1823\t1\n\t1290\t1823\t1\nTr\t500\t1475\t1\n\t510\t1475\t2', 'T1/lot_khung: T1 1284x1823x1, T1 1290x1823x1 | Tr/phu_bi: Tr 500x1475x1, Tr 510x1475x2', 'ô ký hiệu gộp trong Excel; Tr là phủ khung');
  la('Tầng\tKý hiệu\tRộng\tCao\tm2\tSL\nTầng 1\tT1\t1000\t2000\t2\t4\n\t\t1290\t1823\t2,35\t1\n2\tT2\t1000\t1500\t1,5\t3', 'Tầng 1 · T1/lot_khung: T1 1000x2000x4, T1 1290x1823x1 | Tầng 2 · T2/lot_khung: T2 1000x1500x3', 'cả bảng có cột Tầng, SL lấy đúng cột');
  la('Tầng 1: 1284x1823x2, 1290x1823,1000x1500 sl 3\nTầng 2 - 900x1200', 'Tầng 1/lot_khung: - 1284x1823x2, - 1290x1823x1, - 1000x1500x3 | Tầng 2/lot_khung: - 900x1200x1', 'nhiều tấm trên một dòng');
  la('Tầng 1\nT1 1284x1823\nT1 1290x1823\nPhủ bì\n500x1475\nTầng 2 (phủ khung)\n700x700', 'Tầng 1 · T1/lot_khung: T1 1284x1823x1, T1 1290x1823x1 | Tầng 1 · Phủ khung/phu_bi: - 500x1475x1 | Tầng 2 · Phủ khung 2/phu_bi: - 700x700x1', 'phủ bì trong một tầng tách riêng');
  const c = chia('Số đo anh Nam:\nBan công:\n1. 800x900\nmài cạnh\n2. 810x900');
  ok(gon(c.n) === 'Ban công/lot_khung: - 800x900x1, - 810x900x1' && c.r.dongBo.map(x => x.dong).join() === '1,4', 'tên chỗ tự ghi có dấu ":"; dòng chữ khác bỏ qua nhưng kể ra', [gon(c.n), J(c.r.dongBo)]);
  ok(DomSoDo.phanTichDan('T1\t1284\t1823\t1\t\tT2\t1000\t1500\t1').haiCap.length === 1 && !DomSoDo.phanTichDan('1\tT1\t1284\t1823\t2,34\t1\t850000\t1990000').haiCap.length, 'hai tầng nằm cạnh nhau: cảnh báo; cột giá thì không');
  // Khớp tầng đã có, hoàn tác gỡ hết
  const sd = { tang: [{ id: 'a', ten: 'T1', viTri: 'Trệt', kieuLap: 'lot_khung', tam: [{ id: 'x1', rong: 1, cao: 1, sl: 1 }] }, { id: 'b', ten: 'Tr', viTri: 'Trệt', kieuLap: 'phu_bi', tam: [] }, { id: 'c', ten: 'T2', kieuLap: 'lot_khung', tam: [] }], phuKien: [], nghiemThu: {} };
  const d = chia('Trệt\n1284x1823\nTr 500x1475\nTầng 1\nT2 1000x1500\nTầng 5\n900x900', sd);
  ok(d.n.map(g => g.tangId).join() === 'a,b,c,' && d.n[2].datViTri, 'vào đúng tầng đã có theo vị trí, kiểu lắp, tên; Tầng 5 là tầng mới', d.n.map(g => g.tangId));
  const ops = J(DomSoDo.opsDanTang(sd, d.n)), sau = DomSoDo.apDung(sd, ops);
  ok(!sau.xungDot.length && sau.soDo.tang.map(t => t.tam.length).join() === '2,1,1,1' && sau.soDo.tang[2].viTri === 'Tầng 1', 'áp thao tác: thêm tấm, ghi vị trí, tạo tầng', sau.soDo.tang.map(t => t.tam.length));
  ok(JSON.stringify(DomSoDo.apDung(sau.soDo, DomSoDo.nguocNhom(sd, ops)).soDo) === JSON.stringify(DomSoDo.chuan(sd)), 'Hoàn tác một lần về như cũ');
  ok(DomSoDo.phanTichDan('Sân sau\n800x900', { viTri: ['Sân sau'] }).tam[0].dau.viTri === 'Sân sau', 'vị trí thêm ở danh mục');
});

phan('13/12/2026 · Dán bảng chép từ phiếu nhập: kiểu lắp từng hàng, hàng trống ngăn nhóm, SL trống', () => {
  const chia = (dan, sd) => { const r = DomSoDo.phanTichDan(dan); return { r, n: J(DomSoDo.chiaTangDan(sd || null, r.tam)) }; };
  const gon = n => n.map(g => DomSoDo.tieuDeTang(g) + ': ' + g.tam.map(t => t.rong + 'x' + t.cao + 'x' + t.sl).join(', ')).join(' | ');
  // Như phiếu "Thăng test" của khách: cột Tầng chỉ ghi ở hàng đầu, hàng trống (chỉ có chữ "Lọt khung") ngăn các cụm, Phủ bì / Khung hèm ở cuối.
  const H = 'TT\tTầng / nhóm\tRộng\tCao\tm²/tấm\tSL\t∑ m²\tĐơn giá (vnđ)\tKý hiệu tấm\tKiểu lắp\tGhi chú nhà máy';
  const P = ['2\t1\t1458\t1473\t2,148\t\t0,000\t1.000\t\tLọt khung\tMài xiết', '3\t\t1458\t1455\t2,121\t\t0,000\t\t\tLọt khung\tHình vẽ', '\t\t\t\t\t\t\t\t\tLọt khung',
    '9\t2\t1458\t1468\t2,140\t2\t0,000\t\t\tLọt khung', '\t\t\t\t\t\t\t\t\tLọt khung', '33\t\t1458\t1127\t1,643\t\t0,000\t\t\tLọt khung', '34\t\t1458\t1310\t1,910\t\t0,000\t\t\tLọt khung',
    '\t\t\t\t\t\t\t\t\tLọt khung', '42\t\t355\t2400\t0,852\t\t0,000\t\t\tPhủ bì', '43\t\t355\t2400\t0,852\t\t0,000\t\t\tPhủ bì', '47\t\t355\t2400\t0,852\t\t0,000\t\t\tKhung hèm'];
  const a = chia(H + '\n' + P.join('\n'));
  ok(gon(a.n) === 'Tầng 1 · Lọt khung: 1458x1473x1, 1458x1455x1 | Tầng 2 · Lọt khung: 1458x1468x2 | T3 · Lọt khung: 1458x1127x1, 1458x1310x1 | Phủ khung (phủ bì): 355x2400x1, 355x2400x1, 355x2400x1',
    'có hàng tiêu đề: 4 nhóm, tấm Khung hèm chung nhóm Phủ khung (GĐ13c); SL trống = 1 (không lấy đơn giá 1.000); dòng trống không báo lỗi', gon(a.n));
  ok(a.r.coTang && !a.r.loi.length && !a.r.dongBo.length, 'màn hình tự chọn "Tự chia theo tầng"', [a.r.coTang, J(a.r.loi), J(a.r.dongBo)]);
  const b = chia(P.join('\n'));
  ok(gon(b.n) === 'T1 · Lọt khung: 1458x1473x1, 1458x1455x1 | T2 · Lọt khung: 1458x1468x2 | T3 · Lọt khung: 1458x1127x1, 1458x1310x1 | Phủ khung (phủ bì): 355x2400x1, 355x2400x1, 355x2400x1' && b.r.coTang,
    'không có hàng tiêu đề: vẫn đọc chữ kiểu lắp, SL', gon(b.n));
  // GĐ13c: đổi kiểu lắp giữa một tầng vẫn chung tầng; kiểu tầng = kiểu hàng đầu, tấm khác kiểu mang kiểu riêng (Tùy chỉnh mang mức trừ).
  const c = chia('Tầng\tRộng\tCao\tSL\tKiểu lắp\nT4\t1000\t1500\t1\tLọt khung\n\t1000\t1500\t1\tLọt khung\n\t400\t2300\t2\tPhủ khung (phủ bì)\n\t800\t900\t1\tTùy chỉnh 10/20');
  ok(gon(c.n) === 'T4 · Lọt khung: 1000x1500x1, 1000x1500x1, 400x2300x2, 800x900x1' && c.n[0].tam.map(t => t.kieuLap || '-').join() === '-,-,phu_bi,tuy_chinh' && c.n[0].tam[3].truRong === 10 && c.n[0].tam[3].truCao === 20,
    'kiểu lắp đổi giữa tầng → chung tầng T4, tấm mang kiểu riêng', [gon(c.n), J(c.n[0].tam)]);
  const sdT = { tang: [], phuKien: [], nghiemThu: {} }, opsT = J(DomSoDo.opsDanTang(sdT, c.n)), sauT = DomSoDo.apDung(sdT, opsT).soDo, kqT = DomSoDo.tinh(sauT);
  ok(sauT.tang.map(t => t.kieuLap).join() === 'lot_khung' && kqT.dong.map(d => d.kieuLap + ':' + d.nmRong).join() === 'lot_khung:985,lot_khung:985,phu_bi:400,tuy_chinh:790',
    'tạo một tầng; nhà máy theo kiểu từng tấm (lọt khung −15, phủ khung giữ nguyên, tùy chỉnh −10)', kqT.dong.map(d => d.kieuLap + ':' + d.nmRong));
  const ch2 = chia('Tầng\tRộng\tCao\tKiểu lắp\nT5\t400\t2300\tPhủ khung\n\t410\t2300\tPhủ khung\n\t1000\t1500\tLọt khung');
  ok(ch2.n.length === 1 && ch2.n[0].kieuLap === 'phu_bi' && ch2.n[0].tam.map(t => t.kieuLap || '-').join() === '-,-,lot_khung', 'kiểu tầng = kiểu của hàng đầu tiên', J(ch2.n));
  const sdV = { tang: [{ id: 'v', ten: 'T6', kieuLap: 'phu_bi', tam: [] }], phuKien: [], nghiemThu: {} };
  const ch3 = chia('Tầng\tRộng\tCao\tKiểu lắp\nT6\t500\t600\tLọt khung\n\t500\t700\tPhủ khung', sdV);
  ok(ch3.n[0].tangId === 'v' && ch3.n[0].tam.map(t => t.kieuLap || '-').join() === 'lot_khung,-', 'vào tầng đã có: tấm khác kiểu tầng đó mang kiểu riêng', J(ch3.n));
  // Bảng V2 (ký hiệu gộp, hàng 0 của file mẫu) vẫn như cũ, hàng 0 không báo lỗi.
  const d = chia('1\tT1\t1303\t1720\t2,241\t1\n2\t\t1303\t1642\t2,140\t1\n3\t\t0\t0\t0,000\t1\n4\tT2\t1303\t1580\t2,059\t1\n25\tTr1\t410\t2350\t0,964\t1\n26\t\t410\t2350\t0,964\t1\n29\tTr2\t750\t1170\t0,878\t1');
  ok(gon(d.n) === 'T1 · Lọt khung: 1303x1720x1, 1303x1642x1 | T2 · Lọt khung: 1303x1580x1 | Tr1 · Phủ khung (phủ bì): 410x2350x1, 410x2350x1 | Tr2 · Phủ khung (phủ bì): 750x1170x1' && !d.r.loi.length, 'bảng V2: nhóm theo ký hiệu, hàng 0 bỏ qua', [gon(d.n), J(d.r.loi)]);
  // Tiêu đề "Khung hèm" ở dòng riêng (chữ Zalo)
  ok(gon(chia('Tầng 1\n1000x1500\nKhung hèm\n500x2000').n) === 'Tầng 1 · Lọt khung: 1000x1500x1 | Tầng 1 · Khung hèm: 500x2000x1', 'dòng "Khung hèm" dưới Tầng 1', gon(chia('Tầng 1\n1000x1500\nKhung hèm\n500x2000').n));
  // Tên tầng mới: tiếp số khi các tầng đang đặt tên bằng số; Khung hèm có tên riêng
  ok(DomSoDo.tenTangMoi({ tang: [{ ten: '1' }, { ten: '2' }, { ten: 'Phủ khung' }] }, 'lot_khung') === '3' && DomSoDo.tenTangMoi({ tang: [{ ten: 'T1' }, { ten: '2' }] }, 'lot_khung') === 'T3'
    && DomSoDo.tenTangMoi({ tang: [{ ten: 'Khung hèm' }] }, 'khung_hem') === 'Khung hèm 2', 'tên tầng mới');
  ok(DomSoDo.docKieu('Mài xiết 4 cạnh', true) === null && DomSoDo.docKieu('Phủ khung (phủ bì)').kieuLap === 'phu_bi' && DomSoDo.docKieu('trừ 10/20').truCao === 20, 'đọc chữ kiểu lắp');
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
  // Bước mới apDungTu = ngày VN; công trình tạo 06:00 sáng 09/12 giờ VN (= 23:00 08/12 UTC) vẫn phải có bước đó
  const dsMoi = ds.concat([{ ma: 'b12', ten: 'Hỏi thăm', thuTu: 12, apDungTu: '2026-12-09' }]);
  ok(DomTienDo.buocCua(dsMoi, { taoLuc: '2026-12-08T23:00:00.000Z' }).length === ds.length + 1, 'bước mới: công trình tạo 0h–7h sáng giờ VN vẫn có bước (taoLuc UTC)');
  ok(DomTienDo.buocCua(dsMoi, { taoLuc: '2026-12-08T16:59:00.000Z' }).length === ds.length, 'bước mới: công trình tạo 23:59 hôm trước (giờ VN) không có bước');
  ok(DomTienDo.buocCua(dsMoi, { taoLuc: new Date('2026-12-08T23:00:00Z') }).length === ds.length + 1, 'bước mới: taoLuc kiểu Date (ô Sheets) cũng đổi sang giờ VN');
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

// ======================= GĐ2 =======================
phan('GĐ2 · Dán 6 dòng thông tin', () => {
  const P = DomCongTrinh.phanTichThongTin;
  const a = J(P('Khách hàng: Đồng Hải Phát\nĐịa chỉ thi công: Số 43, ngõ 548, Nguyễn Văn Cừ\nChủng loại kính: Kính 8.38 trà Thanh Đồng\nLoại Sập : Sập màu ghi bạc (sơn)\nNgày lắp đặt: \nLưu ý: T7 có hộp 40 × 40 sơn 3 đoạn'));
  ok(a.giaTri.tenKhach === 'Đồng Hải Phát' && a.giaTri.diaChi === 'Số 43, ngõ 548, Nguyễn Văn Cừ' && a.giaTri.loaiKinh === 'Kính 8.38 trà Thanh Đồng' && a.giaTri.loaiSap === 'Sập màu ghi bạc (sơn)' && a.giaTri.luuY === 'T7 có hộp 40 × 40 sơn 3 đoạn' && !a.giaTri.ngayLap, '6 dòng có nhãn của file mẫu', a.giaTri);
  const b = J(P('Khách hàng:\t\tĐồng Hải Phát\nĐịa chỉ thi công:\t\tSố 43\nNgày lắp đặt:\t\t12/12/2026'));
  ok(b.giaTri.tenKhach === 'Đồng Hải Phát' && b.giaTri.diaChi === 'Số 43' && b.giaTri.ngayLap === '2026-12-12', 'hàng chép từ Sheets (có tab), ngày đổi sang yyyy-mm-dd', b.giaTri);
  const c = J(P('Anh Tùng\n0912.345.678\nKiêu Kỵ, Gia Lâm\nCường lực 10 ly\n\nhttps://drive.google.com/drive/folders/abc'));
  ok(c.giaTri.tenKhach === 'Anh Tùng' && c.giaTri.sdt === '0912345678' && c.giaTri.diaChi === 'Kiêu Kỵ, Gia Lâm' && c.giaTri.loaiKinh === 'Cường lực 10 ly' && /^https/.test(c.giaTri.linkDrive), 'tin Zalo không nhãn: theo thứ tự, nhận số điện thoại và link', c.giaTri);
  const d = J(P('Khách: Chị Lan\nNgày lắp đặt: cuối tháng'));
  ok(!d.giaTri.ngayLap && /cuối tháng/.test(d.giaTri.luuY) && d.canXem.length === 1, 'ngày không đọc được → chuyển vào Lưu ý và báo', d);
  const e = J(P('SĐT: +84 969 595 923\nChị Mai'));
  ok(e.giaTri.sdt === '0969595923' && e.giaTri.tenKhach === 'Chị Mai', '+84 → 0', e.giaTri);
  const k = J(DomCongTrinh.kiemTra({ tenKhach: '  ', sdt: '123', ngayLap: '31/02/2026', linkDrive: 'drive.google.com' }));
  ok(!k.ok && k.loi.tenKhach && k.loi.sdt && k.loi.ngayLap && k.loi.linkDrive, 'kiểm tra: thiếu tên, sđt sai, ngày sai, link sai', k.loi);
  const k2 = J(DomCongTrinh.kiemTra({ tenKhach: ' Đồng  HP ', sdt: '0969 595 923', ngayDat: '7/12/2026', luuY: ' dòng 1\ndòng 2 ' }));
  ok(k2.ok && k2.sach.tenKhach === 'Đồng HP' && k2.sach.sdt === '0969595923' && k2.sach.ngayDat === '2026-12-07' && k2.sach.luuY === 'dòng 1\ndòng 2', 'chuẩn hóa khoảng trắng, sđt, ngày; giữ xuống dòng ở Lưu ý', k2.sach);
});

const gieo = require('./gia-lap').gieoMau;

phan('GĐ2 · Dòng của màn Công trình: giai đoạn, quá hạn, nợ, lọc', () => {
  const D = moTruong(); gieo(D);
  D.env.email = 'nv@gmail.com';
  const kd = J(D.g('api')('khoiDong', '')).data;
  const ds = J(DomCongTrinh.dsDong({ congTrinh: kd.congTrinh, buoc: kd.buoc, thanhToan: kd.thanhToan, dsBuoc: kd.danhMuc.buoc }, '2026-12-07'));
  const d = id => ds.find(x => x.id === id);
  ok(ds.length === 5 && kd.danhMuc.buoc.length === 11 && kd.danhMuc.tho.length === 6 && kd.danhMuc.tho.some(t => t.ten === 'Tân') && !kd.danhMuc.tho.some(t => /@/.test(JSON.stringify(t))), 'khởi động: 5 công trình, 11 bước, 6 người phụ trách (GĐ8: người trong Cài đặt + thợ cũ)', J(kd.danhMuc.tho.map(t => t.ten)));
  ok(d('TK-26-031').hienTai === 6 && d('TK-26-031').giaiDoan === 3 && d('TK-26-031').conNo === 48046340 && d('TK-26-031').nguoiBuoc === 'Tuấn', 'Đồng HP: B6, cột "Giao & thi công", nợ 48.046.340', d('TK-26-031'));
  ok(d('TK-26-028').quaHan === 3 && d('TK-26-028').giaiDoan === 2 && d('TK-26-028').cham[3] === 'qua_han', 'Cô Hằng: B4 quá 3 ngày (hẹn 04/12)', d('TK-26-028'));
  ok(d('TK-26-027').suCo && d('TK-26-027').cham[6] === 'su_co', 'Chị Mai: sự cố ở B7');
  ok(d('TK-26-033').giaiDoan === 0 && d('TK-26-033').conNo === null && d('TK-26-033').quaHan === 0, 'Chị Lan: chưa chốt giá → nợ null; hẹn mai thì chưa quá hạn');
  ok(d('TK-26-020').xongHet && d('TK-26-020').giaiDoan === 5 && d('TK-26-020').conNo === 0, 'Anh Sơn: xong hết, đã tất toán');
  const L = (chip, q, tho) => J(DomCongTrinh.loc(ds, chip, q || '', tho)).map(x => x.id).sort().join();
  ok(L('tat_ca') === 'TK-26-027,TK-26-028,TK-26-031,TK-26-033', 'Tất cả: không gồm công trình đã xong hết', L('tat_ca'));
  ok(L('da_xong') === 'TK-26-020', 'Đã xong');
  ok(L('cua_toi', '', 'Tuấn') === 'TK-26-028,TK-26-031' && L('cua_toi', '', '') === '', 'Của tôi (Tuấn); chưa có tên thợ thì rỗng');
  ok(L('con_no') === 'TK-26-028,TK-26-031' && L('su_co') === 'TK-26-027,TK-26-028', 'Còn nợ; Sự cố/quá hạn');
  ok(L('tat_ca', 'hang pho noi') === 'TK-26-028' && L('tat_ca', '031') === 'TK-26-031' && L('tat_ca', 'van') === 'TK-26-027,TK-26-033', 'lọc chữ không dấu, theo mã, nhiều từ');
  ok(J(DomCongTrinh.timNhanh(ds, 'tk-26-02', 3)).map(x => x.id).join() === 'TK-26-020,TK-26-027,TK-26-028', 'Ctrl K: tìm cả công trình đã xong, khớp mã trước');
});

phan('GĐ2 · Khởi động: batchGet một lần, bộ đệm theo phiên, đổi khi có ghi', () => {
  const D = moTruong(); gieo(D);
  D.env.email = 'nv@gmail.com';
  const goi = (lenh, p) => J(D.g('api')(lenh, p ? JSON.stringify(p) : ''));
  D.env.soBatchGet = 0;
  const a = goi('khoiDong');
  ok(a.ok && D.env.soBatchGet === 1, 'lần đầu: 1 lần batchGet cho 4 bảng', D.env.soBatchGet);
  const b = goi('khoiDong');
  ok(b.data.phien === a.data.phien && D.env.soBatchGet === 1 && b.data.congTrinh.length === 5, 'lần hai: lấy từ bộ đệm, không đọc sheet');
  ok(goi('khoiDong', { phien: a.data.phien }).data.khongDoi === true, 'trình duyệt đã có phiên này → chỉ trả khongDoi');
  ok(!('taoBoi' in a.data.congTrinh[0]) && !('_hang' in a.data.congTrinh[0]) && !('taoLuc' in a.data.buoc[0]), 'bớt cột không cần cho danh sách');
  const t = goi('taoCongTrinh', { thongTin: { tenKhach: 'Anh Tùng, Kiêu Kỵ' } });
  const c = goi('khoiDong', { phien: a.data.phien });
  ok(t.ok && !c.data.khongDoi && c.data.phien !== a.data.phien && c.data.congTrinh.length === 6 && D.env.soBatchGet === 2, 'có người tạo công trình → phiên đổi → máy khác tải lại thấy công trình mới', c.data.congTrinh.length);
  // Bộ đệm lớn: 400 công trình × ghi chú dài vẫn chia mảnh được
  for (let i = 0; i < 400; i++) D.g('dbThem_')(D.ss, 'CongTrinh', { id: 'TK-25-' + String(i).padStart(3, '0'), tenKhach: 'Khách ' + i, luuY: 'x'.repeat(400), trangThai: 'dang_lam' });
  const big = goi('khoiDong'), soManh = Number(D.cache.get('v3:ds:' + big.data.phien));
  ok(big.ok && big.data.congTrinh.length === 406 && soManh >= 2, '406 công trình: bộ đệm chia ' + soManh + ' mảnh < 100KB', soManh);
  const lai = goi('khoiDong');
  ok(lai.data.congTrinh.length === 406 && D.env.soBatchGet === 3, 'đọc lại từ các mảnh');
  const K2 = moTruong({ sheetsApi: false }); gieo(K2); K2.env.email = 'nv@gmail.com';
  ok(J(K2.g('api')('khoiDong', '')).data.congTrinh.length === 5, 'không có dịch vụ Sheets: đọc bằng SpreadsheetApp, cùng kết quả');
});

phan('GĐ2 · Tạo, sửa (xung đột), xóa + khôi phục, quyền', () => {
  const D = moTruong(); gieo(D);
  const goi = (email, lenh, p) => { D.env.email = email; return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const t = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Anh Khoa', sdt: '0912 345 678', diaChi: 'Ecopark', ngayDat: '7/12/2026' }, henDo: '2026-12-09', nguoiDo: 'Phú' });
  ok(t.ok && t.data.id === 'TK-26-034' && t.data.congTrinh.sdt === '0912345678' && t.data.congTrinh.ngayDat === '2026-12-07', 'mã kế tiếp TK-26-034, chuẩn hóa sđt và ngày', t);
  ok(t.data.buoc.length === 2 && t.data.buoc[0].trangThai === 'Đã xong' && t.data.buoc[0].nguoi === 'Tuấn' && t.data.buoc[1].ngay === '2026-12-09' && t.data.buoc[1].nguoi === 'Phú' && t.data.congTrinh.buocHienTai === 2, 'hẹn đo: B1 xong (người tạo), B2 ghi ngày hẹn + người đo, bước hiện tại 2', t.data.buoc);
  ok(J(D.g('dbTim_')(D.ss, 'SoDo', 'TK-26-034')).json.tang.length === 0, 'tạo sẵn số đo rỗng');
  const ct1 = goi('xem@gmail.com', 'chiTiet', { id: 'TK-26-034' });
  ok(ct1.ok && ct1.data.congTrinh.tenKhach === 'Anh Khoa' && ct1.data.buoc.length === 2 && ct1.data.soDo.tongTam === 0, 'chi tiết: người quyền Xem đọc được');
  ok(goi('xem@gmail.com', 'chiTiet', { id: 'TK-99-999' }).data.khongThay, 'mã không có → khongThay');
  ok(/cần quyền Nhân viên/.test(goi('xem@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'X' } }).error), 'quyền Xem không tạo được');
  ok(/chưa được cấp quyền/.test(goi('la@gmail.com', 'khoiDong').error), 'người lạ không tải được danh sách');
  const sai = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: '', sdt: '12' } });
  ok(!sai.ok && sai.ma === 'DU_LIEU' && sai.chiTiet.tenKhach && sai.chiTiet.sdt, 'dữ liệu sai: trả lỗi từng ô', sai);
  // Hai người cùng mở bản version 1
  const v1 = ct1.data.congTrinh;
  const a = goi('chu@gmail.com', 'suaCongTrinh', { id: v1.id, thayDoi: { diaChi: 'Ecopark, Văn Giang' }, version: v1.version, goc: { diaChi: v1.diaChi } });
  const b = goi('nv@gmail.com', 'suaCongTrinh', { id: v1.id, thayDoi: { luuY: 'Cầu thang xoắn' }, version: v1.version, goc: { luuY: '' } });
  ok(a.ok && b.ok && b.data.gop && b.data.banGhi.diaChi === 'Ecopark, Văn Giang' && b.data.banGhi.luuY === 'Cầu thang xoắn', 'sửa khác ô: gộp');
  const c = goi('nv@gmail.com', 'suaCongTrinh', { id: v1.id, thayDoi: { diaChi: 'Ecopark' }, version: v1.version, goc: { diaChi: v1.diaChi } });
  ok(!c.ok && c.ma === 'XUNG_DOT' && c.chiTiet[0].truong === 'diaChi' && c.banGhi.diaChi === 'Ecopark, Văn Giang', 'sửa cùng ô: xung đột, trả bản mới');
  ok(/không phải ngày|Ngày không hợp lệ/.test(goi('nv@gmail.com', 'suaCongTrinh', { id: v1.id, thayDoi: { ngayLap: '40/40/2026' }, version: b.data.banGhi.version }).error), 'sửa ngày sai bị chặn');
  ok(goi('nv@gmail.com', 'suaCongTrinh', { id: v1.id, thayDoi: { version: 1, trangThai: 'xong' }, version: b.data.banGhi.version }).error === 'Không có gì để lưu.', 'không cho sửa cột ngoài danh sách thông tin qua lệnh này');
  const x = goi('nv@gmail.com', 'xoaCongTrinh', { id: v1.id, version: b.data.banGhi.version, trangThaiCu: 'dang_lam' });
  ok(x.ok && goi('nv@gmail.com', 'chiTiet', { id: v1.id }).data.daXoa && !goi('nv@gmail.com', 'khoiDong').data.congTrinh.some(z => z.id === v1.id), 'xóa: ẩn khỏi danh sách, chi tiết báo đã xóa');
  const k = goi('nv@gmail.com', 'khoiPhucCongTrinh', { id: v1.id, version: x.data.banGhi.version, trangThai: 'dang_lam' });
  ok(k.ok && goi('nv@gmail.com', 'khoiDong').data.congTrinh.some(z => z.id === v1.id), 'Hoàn tác xóa: hiện lại');
  const nk = J(D.g('dbDocBang_')(D.ss, 'NhatKy')).filter(r => r.banGhi === v1.id && r.bang === 'CongTrinh').map(r => r.hanhDong + ':' + r.boi);
  ok(nk.join() === 'them:nv@gmail.com,sua:chu@gmail.com,sua:nv@gmail.com,xoa:nv@gmail.com,sua:nv@gmail.com', 'nhật ký đủ từng thao tác và người làm', nk);
});

phan('GĐ2 · Trang web: doGet, đường dẫn, chặn người chưa có quyền', () => {
  const D = moTruong(); gieo(D);
  let tpl = null;
  D.ctx.HtmlService = { createTemplateFromFile: n => (tpl = { ten: n, evaluate() { return { setTitle() { return this; }, addMetaTag() { return this; } }; } }), createHtmlOutputFromFile: () => ({ getContent: () => '' }) };
  const boot = (email, q) => { D.env.email = email; D.g('doGet')({ parameter: q || {} }); return { ten: tpl.ten, boot: JSON.parse(tpl.boot) }; };
  const a = boot('nv@gmail.com', { ct: 'TK-26-031', tab: 'tong-quan' });
  ok(a.ten === 'Index' && a.boot.nguoiDung.vaiTro === 'nhan_vien' && a.boot.nguoiDung.tenTho === 'Tuấn' && a.boot.duongDan.ct === 'TK-26-031' && /GIA_LAP/.test(a.boot.url), '?ct= đi vào boot', a.boot);
  ok(boot('la@gmail.com').boot.nguoiDung === null, 'người lạ: nguoiDung null → trang báo chưa có quyền');
  ok(boot('nv@gmail.com', { ct: '<script>x' }).boot.duongDan.ct === 'scriptx', 'tham số bị lọc ký tự lạ');
  ok(boot('nv@gmail.com', { trang: 'kiem-tra' }).ten === 'KiemTra', '?trang=kiem-tra mở trang Kiểm tra nền tảng');
});

// ======================= GĐ3 =======================
phan('GĐ3 · Kiểm tra trường của bước, ghi chú, nhóm Hôm nay', () => {
  const TT = ['Chưa làm', 'Đang làm', 'Đang chờ', 'Đã xong', 'Sự cố', 'Đã hủy'];
  const a = DomTienDo.sachBuoc({ ngay: '9/12/2026', nguoi: ' Tuấn , hải; Tuấn ', trangThai: 'da xong', ghiChu: ' a\r\nb ' }, TT);
  ok(a.ok && a.sach.ngay === '2026-12-09' && a.sach.nguoi === 'Tuấn, hải' && a.sach.trangThai === 'Đã xong' && a.sach.ghiChu === 'a\nb', 'chuẩn hóa ngày, người (bỏ trùng), trạng thái gõ không dấu, ghi chú', a);
  const b = DomTienDo.sachBuoc({ ngay: '31/2/2026', trangThai: 'Xong rồi' }, TT);
  ok(!b.ok && b.loi.ngay && b.loi.trangThai, 'ngày sai, trạng thái lạ: báo lỗi từng ô', b);
  ok(DomTienDo.sachBuoc({ ngay: '', trangThai: '' }, TT).sach.ngay === '' && DomTienDo.sachBuoc({ ngay: '' }, TT).ok, 'xóa ngày được');
  ok(DomTienDo.themGhiChu('Kính mẻ góc', 'đã đổi tấm', '2026-12-09', 'Hải') === 'Kính mẻ góc\n09/12 Hải: đã đổi tấm', 'thêm ghi chú: giữ dòng cũ, thêm ngày + người');
  ok(DomTienDo.laNguoi('Hải, Hoàng', 'hoang') && !DomTienDo.laNguoi('Hải, Hoàng', 'Phú') && !DomTienDo.laNguoi('Hải', ''), 'laNguoi: so không dấu, nhiều người');
  const dsB = [['b01', 'B1'], ['b02', 'B2'], ['b03', 'B3', true], ['b04', 'B4']].map(([ma, ten, thuTien], i) => ({ ma, ten, thuTu: i + 1, thuTien: !!thuTien }));
  const ct = [{ id: 'A', tenKhach: 'A' }, { id: 'B', tenKhach: 'B' }, { id: 'C', tenKhach: 'C', trangThai: 'luu_tru' }];
  const bu = [
    { congTrinh: 'A', buoc: 'b01', trangThai: 'Đã xong', ngay: '2026-12-01' },
    { congTrinh: 'A', buoc: 'b02', trangThai: 'Chưa làm', ngay: '2026-12-05', nguoi: 'Tuấn' },   // quá 3 ngày
    { congTrinh: 'A', buoc: 'b03', trangThai: 'Chưa làm', ngay: '2026-12-08', nguoi: 'Phú' },    // hôm nay
    { congTrinh: 'A', buoc: 'b04', trangThai: 'Sự cố', ngay: '2026-12-01', nguoi: 'Hải' },       // sự cố (không tính quá hạn)
    { congTrinh: 'B', buoc: 'b01', trangThai: 'Đang làm', nguoi: 'Tuấn' },                       // đang làm, không ngày
    { congTrinh: 'B', buoc: 'b02', trangThai: 'Chưa làm', ngay: '2026-12-15' },                  // đúng 7 ngày tới
    { congTrinh: 'B', buoc: 'b03', trangThai: 'Chưa làm', ngay: '2026-12-16' },                  // quá 7 ngày: không hiện
    { congTrinh: 'B', buoc: 'b04', trangThai: 'Chưa làm' },                                      // không ngày: không hiện
    { congTrinh: 'C', buoc: 'b02', trangThai: 'Chưa làm', ngay: '2026-12-01' }                   // lưu trữ: bỏ
  ];
  const v = DomTienDo.viec(ct, bu, dsB, '2026-12-08'), g = DomTienDo.nhomHomNay(v, '2026-12-08');
  const ma = a => a.map(x => x.congTrinh + x.ma).join();
  ok(ma(g.suCo) === 'Ab04' && ma(g.quaHan) === 'Ab02' && g.quaHan[0].quaNgay === 3 && ma(g.homNay) === 'Ab03' && ma(g.bayNgay) === 'Bb02' && ma(g.dangLam) === 'Bb01', 'mỗi việc vào đúng một nhóm', g);
  ok(ma(DomTienDo.nhomHomNay(DomTienDo.cuaNguoi(v, 'tuan'), '2026-12-08').quaHan) === 'Ab02' && DomTienDo.cuaNguoi(v, 'Tuấn').length === 2, 'Việc của tôi lọc theo tên thợ');
});

phan('GĐ3 · E2E-07: một công trình 11 bước, giao việc, sự cố, tổng hợp', () => {
  const D = moTruong(); gieo(D);
  const goi = (email, lenh, p) => { D.env.email = email; return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const id = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Anh Bình, Gia Lâm' } }).data.id;
  const ban = {}; // version từng bước theo trình duyệt
  const ghi = (email, ma, thayDoi, goc, lyDo) => {
    const r = goi(email, 'ghiBuoc', { congTrinh: id, buoc: ma, thayDoi, version: ban[ma] ? ban[ma].version : null, goc: goc || {}, lyDo });
    if (r.ok) ban[ma] = r.data.buoc;
    return r;
  };
  // Giao việc: người + ngày cho 11 bước
  const nguoi = ['Tân', 'Phú', 'Tân', 'Tuấn', 'Tuấn', 'Tuấn', 'Hải, Hoàng', 'Hải', 'Tân', 'Tân', 'Tân'];
  const kq = nguoi.map((n, i) => ghi('nv@gmail.com', 'b' + String(i + 1).padStart(2, '0'), { nguoi: n, ngay: DomChung.isoCong('2026-12-10', i), trangThai: 'Chưa làm' }, { nguoi: '', ngay: '', trangThai: '' }, 'giao việc'));
  ok(kq.every(r => r.ok) && Object.keys(ban).length === 11, 'giao người + ngày cho đủ 11 bước', kq.filter(r => !r.ok));
  const ctNow = () => J(D.g('dbTim_')(D.ss, 'CongTrinh', id));
  ok(Number(ctNow().buocHienTai) === 1 && !ctNow().suCo, 'chưa làm gì: bước hiện tại 1');
  // Cập nhật trạng thái 1 → 6 xong
  for (let i = 1; i <= 6; i++) { const m = 'b0' + i; ghi('nv@gmail.com', m, { trangThai: 'Đã xong' }, { trangThai: ban[m].trangThai }, 'xong'); }
  ok(Number(ctNow().buocHienTai) === 7, 'xong 6 bước: bước hiện tại 7');
  // Thợ Hải báo sự cố ở B7 (người phụ trách "Hải, Hoàng")
  D.g('dbThem_')(D.ss, 'NguoiDung', { id: 'hai@gmail.com', email: 'hai@gmail.com', vaiTro: 'tho', tenTho: 'Hải' });
  D.ctx.CacheService.getScriptCache().remove('v3:nd');
  const sc = ghi('hai@gmail.com', 'b07', { trangThai: 'Sự cố', ghiChu: DomTienDo.themGhiChu('', 'kính giao thiếu 1 tấm', '2026-12-16', 'Hải') }, { trangThai: 'Chưa làm', ghiChu: '' }, 'báo sự cố');
  ok(sc.ok && sc.data.congTrinh && sc.data.congTrinh.suCo === true, 'thợ phụ trách báo sự cố: công trình có cờ sự cố', sc);
  const kd = goi('nv@gmail.com', 'khoiDong').data;
  const dong = DomCongTrinh.dsDong({ congTrinh: kd.congTrinh, buoc: kd.buoc, thanhToan: kd.thanhToan, dsBuoc: kd.danhMuc.buoc }, '2026-12-16').find(d => d.id === id);
  ok(dong.suCo && dong.hienTai === 7 && dong.cham[6] === 'su_co', 'màn Công trình: dòng có sự cố ở B7');
  const g = DomTienDo.nhomHomNay(DomTienDo.viec(kd.congTrinh, kd.buoc, kd.danhMuc.buoc, '2026-12-16'), '2026-12-16');
  ok(g.suCo.some(v => v.congTrinh === id && v.ma === 'b07' && /thiếu 1 tấm/.test(v.ghiChu)), 'màn Hôm nay: việc B7 ở nhóm Sự cố, kèm ghi chú', g.suCo);
  // Xử lý xong sự cố → Đang làm, rồi xong hết
  ghi('nv@gmail.com', 'b07', { trangThai: 'Đang làm', ghiChu: DomTienDo.themGhiChu(ban.b07.ghiChu, 'đã giao bù', '2026-12-17', 'Tuấn') }, { trangThai: 'Sự cố', ghiChu: ban.b07.ghiChu }, 'xử lý sự cố');
  ok(!ctNow().suCo && ban.b07.ghiChu.split('\n').length === 2, 'xử lý sự cố: bỏ cờ, ghi chú còn đủ 2 dòng');
  for (let i = 7; i <= 11; i++) { const m = 'b' + String(i).padStart(2, '0'); ghi('nv@gmail.com', m, { trangThai: 'Đã xong' }, { trangThai: ban[m].trangThai }, 'xong'); }
  ok(Number(ctNow().buocHienTai) === 12, 'xong 11 bước: bước hiện tại 12 (đã xong mọi bước)');
  const nk = J(D.g('dbDocBang_')(D.ss, 'NhatKy')).filter(r => r.bang === 'Buoc' && String(r.banGhi).indexOf(id) === 0);
  ok(nk.length === 11 + 11 + 1 + 1 && nk.some(r => r.boi === 'hai@gmail.com' && r.ghiChu === 'báo sự cố'), 'nhật ký: mỗi lần ghi bước một dòng, có người làm', nk.length);
});

phan('GĐ3 · Ghi bước: xung đột, gộp, hoàn tác, quyền thợ/xem', () => {
  const D = moTruong(); gieo(D);
  const goi = (email, lenh, p) => { D.env.email = email; return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const b = J(D.g('dbTim_')(D.ss, 'Buoc', 'TK-26-033:b02')); // Chưa làm, 08/12, Phú
  // Hai người cùng mở version b.version
  const a1 = goi('nv@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b02', thayDoi: { ngay: '2026-12-10' }, version: b.version, goc: { ngay: b.ngay } });
  const a2 = goi('chu@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b02', thayDoi: { ghiChu: 'Khách hẹn 2h chiều' }, version: b.version, goc: { ghiChu: '' } });
  ok(a1.ok && a2.ok && a2.data.gop && a2.data.buoc.ngay === '2026-12-10' && a2.data.buoc.ghiChu === 'Khách hẹn 2h chiều', 'khác ô: gộp', a2);
  const a3 = goi('chu@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b02', thayDoi: { ngay: '2026-12-12' }, version: b.version, goc: { ngay: b.ngay } });
  ok(!a3.ok && a3.ma === 'XUNG_DOT' && a3.chiTiet[0].truong === 'ngay' && a3.banGhi.ngay === '2026-12-10', 'cùng ô: xung đột, trả bản mới', a3);
  // Hoàn tác = ghi ngược lại với version mới
  const h1 = goi('nv@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b02', thayDoi: { trangThai: 'Đã xong' }, version: a2.data.buoc.version, goc: { trangThai: 'Chưa làm' }, lyDo: 'xong' });
  ok(h1.ok && h1.data.congTrinh && Number(h1.data.congTrinh.buocHienTai) === 3, 'Xong B2: bước hiện tại sang 3');
  const h2 = goi('nv@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b02', thayDoi: { trangThai: 'Chưa làm' }, version: h1.data.buoc.version, goc: { trangThai: 'Đã xong' }, lyDo: 'hoàn tác' });
  ok(h2.ok && h2.data.buoc.trangThai === 'Chưa làm' && Number(h2.data.congTrinh.buocHienTai) === 2, 'Hoàn tác: về Chưa làm, bước hiện tại về 2');
  // Bước chưa có dòng: thêm mới; người thứ hai cũng tưởng trống → gộp nếu khác ô, xung đột nếu cùng ô
  const n1 = goi('nv@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b03', thayDoi: { nguoi: 'Tân' }, version: null, goc: { nguoi: '' } });
  const n2 = goi('chu@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b03', thayDoi: { ngay: '2026-12-20' }, version: null, goc: { ngay: '' } });
  const n3 = goi('chu@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b03', thayDoi: { nguoi: 'Tuấn' }, version: null, goc: { nguoi: '' } });
  ok(n1.ok && n1.data.buoc.version === 1 && n2.ok && n2.data.buoc.nguoi === 'Tân' && n2.data.buoc.ngay === '2026-12-20' && !n3.ok && n3.ma === 'XUNG_DOT', 'bước mới: thêm dòng; cùng lúc khác ô gộp, cùng ô xung đột');
  ok(/không có trong danh sách/.test(goi('nv@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b03', thayDoi: { trangThai: 'Xong rồi' }, version: n2.data.buoc.version }).error), 'trạng thái lạ bị chặn');
  ok(/Không có bước/.test(goi('nv@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b99', thayDoi: { ghiChu: 'x' } }).error), 'mã bước lạ bị chặn');
  ok(/Không thấy công trình/.test(goi('nv@gmail.com', 'ghiBuoc', { congTrinh: 'TK-99-999', buoc: 'b01', thayDoi: { ghiChu: 'x' } }).error), 'công trình không có bị chặn');
  // Quyền
  ok(/cần quyền Thợ/.test(goi('xem@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b02', thayDoi: { ghiChu: 'x' } }).error), 'Xem không ghi được bước');
  ok(/cần quyền Nhân viên/.test(goi('tho@gmail.com', 'suaCongTrinh', { id: 'TK-26-033', thayDoi: { luuY: 'x' } }).error), 'Thợ không sửa được thông tin công trình');
  const b2 = J(D.g('dbTim_')(D.ss, 'Buoc', 'TK-26-033:b02'));
  const t1 = goi('tho@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b02', thayDoi: { trangThai: 'Đang làm' }, version: b2.version, goc: { trangThai: b2.trangThai } });
  ok(t1.ok, 'Thợ (Phú) cập nhật bước mình phụ trách', t1);
  ok(/không đổi được người phụ trách/.test(goi('tho@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-033', buoc: 'b02', thayDoi: { nguoi: 'Tuấn' }, version: t1.data.buoc.version }).error), 'Thợ không tự đổi người phụ trách');
  ok(/chỉ cập nhật được bước mình phụ trách/.test(goi('tho@gmail.com', 'ghiBuoc', { congTrinh: 'TK-26-031', buoc: 'b06', thayDoi: { trangThai: 'Đã xong' } }).error), 'Thợ không sửa bước của người khác');
});

// ======================= GĐ4 =======================
phan('GĐ4 · Thao tác số đo: E2E-01, 02, 03, 04, 05 trên dữ liệu V3', () => {
  const S = DomSoDo, ap = (sd, ops) => S.apDung(sd, ops).soDo;
  const tam = (id, r, c, sl, ky) => ({ id, rong: r, cao: c, sl: sl === undefined ? 1 : sl, kyHieu: ky || '' });
  // E2E-01: 3 tấm T1
  let sd = ap(S.rong(), [{ loai: 'themTang', tang: { id: 't1', ten: 'T1', kieuLap: 'lot_khung' } },
    { loai: 'themTam', tangId: 't1', tam: tam('a', '1200', '1500', '1', 'T1') }, { loai: 'themTam', tangId: 't1', tam: tam('b', 1300, 1400) }, { loai: 'themTam', tangId: 't1', tam: tam('c', '1.350', '1600') }]);
  let k = S.tinh(sd);
  ok(k.tongTam === 3 && k.dong.map(d => d.nmRong + '×' + d.nmCao).join() === '1185×1485,1285×1385,1335×1585' && k.dong[2].rong === 1350, 'E2E-01: giữ 3 tấm, nhà máy trừ 15, "1.350" đọc là 1350 mm', k.dong);
  // E2E-02: lọt khung + phủ bì
  sd = ap(S.rong(), [{ loai: 'themTang', tang: { id: 'm', ten: 'Mặt', kieuLap: 'lot_khung', tam: [tam('m1', 1200, 1500)] } }, { loai: 'themTang', tang: { id: 'pb', ten: 'Phủ bì', kieuLap: 'phu_bi', tam: [tam('p1', 1000, 1200)] } }]);
  k = S.tinh(sd);
  ok(k.dong[0].nmRong === 1185 && k.dong[0].nmCao === 1485 && k.dong[1].nmRong === 1000 && k.dong[1].nmCao === 1200, 'E2E-02: lọt khung 1185×1485, phủ bì giữ 1000×1200');
  ok(S.tinh(ap(sd, [{ loai: 'suaTang', tangId: 'pb', doi: { kieuLap: 'tuy_chinh', truRong: 5, truCao: '10' }, goc: { kieuLap: 'phu_bi' } }])).dong[1].nmRong === 995, 'tầng tùy chỉnh: trừ theo tầng');
  ok(S.tinh(ap(sd, [{ loai: 'suaTam', tamId: 'm1', doi: { truRong: 0 }, goc: { truRong: '' } }])).dong[0].nmRong === 1200, 'mức trừ riêng của tấm thắng mức tầng');
  // E2E-03: T2 có 3 tấm; thêm 5, xóa 2
  sd = ap(S.rong(), [{ loai: 'themTang', tang: { id: 't2', ten: 'T2', tam: [tam('x1', 1000, 2000), tam('x2', 1100, 2000), tam('x3', 1200, 2000)] } }]);
  const them = [1, 2, 3, 4, 5].map(i => ({ loai: 'themTam', tangId: 't2', sau: 'x2', tam: tam('n' + i, 900 + i, 1900) }));
  sd = ap(sd, them.concat([{ loai: 'xoaTam', tamId: 'x1' }, { loai: 'xoaTam', tamId: 'n3' }]));
  k = S.tinh(sd);
  ok(k.tongTam === 6 && sd.tang[0].tam.map(t => t.id).join() === 'x2,n5,n4,n2,n1,x3', 'E2E-03: còn 6 tấm, thêm đúng chỗ (sau x2), tổng đúng', sd.tang[0].tam.map(t => t.id));
  // E2E-04: 95 dòng thừa, 5 dòng giữ
  const nhieu = []; for (let i = 0; i < 100; i++) nhieu.push(i % 20 === 0 ? tam('g' + i, 1000 + i, 1500) : { id: 'e' + i });
  sd = ap(S.rong(), [{ loai: 'themTang', tang: { id: 'a', ten: 'T1', tam: nhieu.slice(0, 50) } }, { loai: 'themTang', tang: { id: 'b', ten: 'T2', tam: nhieu.slice(50) } }]);
  const dt = { loai: 'donTrong' }, hoan = S.nguoc(sd, dt), sau = ap(sd, [dt]);
  ok(S.tinh(sau).tongTam === 5 && sau.tang[0].tam.length === 3 && sau.tang[1].tam.length === 2 && S.tinh(sau).canXem.length === 0, 'E2E-04: Dọn tấm trống còn đúng 5 tấm, đúng tầng');
  ok(JSON.stringify(ap(sau, hoan)) === JSON.stringify(sd), 'Hoàn tác Dọn tấm trống: về đúng như cũ (cả vị trí)');
  // E2E-05: xóa sạch phủ bì rồi tạo lại 5 tấm
  sd = ap(S.rong(), [{ loai: 'themTang', tang: { id: 't1', ten: 'T1', tam: [tam('a', 1200, 1500)] } }, { loai: 'themTang', tang: { id: 'pb', ten: 'Phủ bì', kieuLap: 'phu_bi', tam: [tam('p1', 1000, 1200), tam('p2', 900, 1100)] } }]);
  sd = ap(sd, [{ loai: 'xoaTam', tamId: 'p1' }, { loai: 'xoaTam', tamId: 'p2' }, { loai: 'xoaTang', tangId: 'pb' }]);
  const tenPB = S.tenTangMoi(sd, 'phu_bi');
  sd = ap(sd, [{ loai: 'themTang', tang: { id: 'pb2', ten: tenPB, kieuLap: 'phu_bi', tam: [1, 2, 3, 4, 5].map(i => tam('q' + i, 800 + i * 10, 1000)) } }]);
  k = S.tinh(sd);
  ok(tenPB === 'Phủ khung' && k.tongTam === 6 && k.dong.filter(d => d.tangId === 'pb2').every(d => d.nmRong === d.rong && d.nmCao === d.cao), 'E2E-05: 5 tấm phủ bì mới không trừ');
  ok(S.tenTangMoi(sd, 'lot_khung') === 'T2', 'tên tầng mới kế tiếp: T2');
});

phan('13/12/2026 · Vị trí tầng, nhãn Phủ khung, tiêu đề tầng trên bản in', () => {
  const DomChungTu = T.g('DomChungTu'), S = DomSoDo, ap = (sd, ops) => S.apDung(sd, ops).soDo, tam = (id, r) => ({ id, kyHieu: 'T1', rong: r, cao: 1500, sl: 1 });
  const goc = ap(S.rong(), [{ loai: 'themTang', tang: { id: 'a', ten: 'T1', viTri: ' Trệt ', tam: [tam('a1', 1000), tam('a2', 1100)] } }, { loai: 'themTang', tang: { id: 'b', ten: 'Phủ khung', kieuLap: 'phu_bi', tam: [tam('b1', 900)] } }]);
  ok(goc.tang[0].viTri === 'Trệt' && goc.tang[1].viTri === undefined, 'thêm tầng giữ vị trí; không ghi thì không có trường');
  const sua = { loai: 'suaTang', tangId: 'b', doi: { viTri: 'Tum' }, goc: { viTri: '' } }, sd = ap(goc, [sua]);
  ok(sd.tang[1].viTri === 'Tum' && JSON.stringify(ap(sd, S.nguoc(goc, sua))) === JSON.stringify(goc), 'sửa vị trí + Hoàn tác');
  ok(S.apDung(sd, [{ loai: 'suaTang', tangId: 'b', doi: { viTri: 'Hầm' }, goc: { viTri: '' } }]).xungDot.length === 1, 'hai người cùng đổi vị trí: báo xung đột');
  const td = (ten, kieuLap, viTri) => S.tieuDeTang({ ten, kieuLap, viTri });
  const ra = [td('T1', 'lot_khung', 'Trệt'), td('Tầng 5 phòng khách', 'lot_khung', ''), td('Phủ bì', 'phu_bi', 'Tum'), td('Phủ khung', 'phu_bi', ''), td('Phủ bì 2', 'phu_bi', ''), td('Trệt', 'lot_khung', 'trệt'), td('T3', 'tuy_chinh', 'Tầng 3'), td('Phủ khung (phủ bì)', 'phu_bi', '')];
  ok(JSON.stringify(ra) === JSON.stringify(['Trệt · T1 · Lọt khung', 'Tầng 5 phòng khách · Lọt khung', 'Tum · Phủ khung (phủ bì)', 'Phủ khung (phủ bì)', 'Phủ bì 2', 'trệt · Lọt khung', 'Tầng 3 · T3', 'Phủ khung (phủ bì)']), 'chữ của tiêu đề tầng', ra);
  ok(S.tenTangMoi({ tang: [{ id: 'x', ten: 'Phủ bì', tam: [] }] }, 'phu_bi') === 'Phủ khung 2', 'đã có tầng tên cũ "Phủ bì": tầng mới là Phủ khung 2');
  ok(J(S.dsViTri(['Sân thượng', 'tret', ''])).join() === J(S.VI_TRI).concat(['Sân thượng']).join(), 'danh sách vị trí = có sẵn + danh mục, không trùng');
  // Bản in
  const chup = (loai, o) => J(DomChungTu.anhChup(Object.assign({ loai, congTrinh: { id: 'TK-1' }, soDo: sd, dieuChinh: { donGia: 1000, giaNhap: 500 }, homNay: '2026-12-13' }, o)));
  const nhom = a => J(DomChungTu.theoTang(a, (a.bg || a.dk || a.nt).dong)).map(t => t.dong.length + (t.nhan === undefined ? '' : '!')).join('|');
  ['bao_gia', 'dat_kinh', 'bien_ban', 'bang_ke'].forEach(l => ok(nhom(chup(l)) === '2|1', l + ': chia nhóm theo tầng, không có dòng tiêu đề tầng (góp ý 13/12)', nhom(chup(l))));
  const mot = chup('bao_gia', { soDo: { tang: [{ id: 'a', ten: 'T1', tam: [tam('a1', 1000)] }] } });
  ok(mot.tang.length === 0 && nhom(mot) === '1', 'chỉ một tầng T1, không vị trí');
  const a = chup('bao_gia'), moi = chup('bao_gia', { soDo: ap(sd, [{ loai: 'suaTang', tangId: 'a', doi: { viTri: 'Tầng 1' }, goc: { viTri: 'Trệt' } }]) }), k = J(DomChungTu.soSanh(a, moi));
  ok(!k.coKhac && k.doiTang && !DomChungTu.soSanh(a, a).doiTang, 'đổi vị trí sau khi chốt: báo riêng, không tính là đổi số hay giá');
  const cu = J(a); delete cu.tang; // bản chốt trước 13/12/2026
  ok(!DomChungTu.soSanh(cu, a).coKhac && !DomChungTu.soSanh(cu, a).doiTang && nhom(cu) === '2|1', 'bản chốt cũ: vẫn khớp, in lại không có tiêu đề tầng');
  ok(chup('bang_ke', { chotBaoGia: Object.assign({ phienBan: 1 }, cu) }).tang === undefined && chup('bang_ke', { soDo: moi.soDo, chotBaoGia: Object.assign({ phienBan: 2 }, a) }).tang[0].nhan.indexOf('Trệt') === 0, 'bảng kê theo tiêu đề tầng của báo giá đã chốt');
  // Vật tư: cột Tầng
  const DomVatTu = T.g('DomVatTu');
  ok(J(DomVatTu.docDuLieu({ congTrinh: {}, soDo: sd })).kinh.map(x => x.tang).join('|') === 'Trệt · T1|Trệt · T1|Tum · Phủ khung', 'vật tư: cột Tầng có vị trí');
  // Đồng bộ lại từ file cũ: giữ vị trí đã ghi
  const DomChuyen = T.g('DomChuyen'), tuFile = J(sd); tuFile.tang.forEach(t => { delete t.viTri; });
  ok(J(DomChuyen.giuViTri(sd, tuFile)).tang.map(t => t.viTri).join() === 'Trệt,Tum' && tuFile.tang[0].viTri === undefined, 'đồng bộ lại file cũ không làm mất vị trí tầng');
});

phan('13/12/2026 · Bản in: cột Ký hiệu gộp ô theo nhóm như file cũ', () => {
  const DomChungTu = T.g('DomChungTu');
  const gk = ds => J(DomChungTu.gopKyHieu(ds)).map(k => k.gop ? k.ky + '×' + k.gop : '·').join(' ');
  // Nhóm T1 chỉ ghi ký hiệu ở tấm đầu (như file cũ / phiếu nhập)
  ok(gk([{ kyHieu: 'T1' }, { kyHieu: '' }, { kyHieu: '' }]) === 'T1×3 · ·', 'T1 gộp 3 hàng', gk([{ kyHieu: 'T1' }, { kyHieu: '' }, { kyHieu: '' }]));
  // Tầng Phủ bì chứa Tr1, Tr2 (chuyển từ file V2): mỗi Tr một ô gộp
  ok(gk([{ kyHieu: 'Tr1', tangTen: 'Phủ bì' }, {}, {}, { kyHieu: 'Tr2' }, { kyHieu: 'Tr2' }]) === 'Tr1×3 · · Tr2×2 ·', 'Tr1, Tr2 trong cùng tầng Phủ bì');
  // Phiếu nhập không ghi ký hiệu: lấy tên tầng; mỗi tấm một ký hiệu riêng thì không gộp
  ok(gk([{ kyHieu: '', tangTen: '4' }, { kyHieu: '' }]) === '4×2 ·' && gk([{ kyHieu: 'K1' }, { kyHieu: 'K2' }]) === 'K1×1 K2×1', 'chưa có ký hiệu → tên tầng; ký hiệu riêng từng tấm giữ nguyên');
  // Qua theoTang (ảnh chụp báo giá / biên bản có tangTen)
  const sd = { tang: [{ id: 'a', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'x1', rong: 1000, cao: 1500, sl: 1 }, { id: 'x2', rong: 1000, cao: 1500, sl: 1 }] },
    { id: 'b', ten: 'Phủ bì', kieuLap: 'phu_bi', tam: [{ id: 'y1', kyHieu: 'Tr1', rong: 400, cao: 2000, sl: 1 }, { id: 'y2', rong: 400, cao: 2000, sl: 1 }] }], phuKien: [], nghiemThu: {} };
  ['bao_gia', 'bien_ban', 'dat_kinh'].forEach(loai => {
    const a = J(DomChungTu.anhChup({ loai, congTrinh: { id: 'TK-1' }, soDo: sd, dieuChinh: { donGia: 1000 }, homNay: '2026-12-14' }));
    const t = J(DomChungTu.theoTang(a, (a.bg || a.dk || a.nt).dong)).map(x => x.ky.map(k => k.gop ? k.ky + '×' + k.gop : '·').join(' ')).join(' | ');
    ok(t === 'T1×2 · | Tr1×2 ·', loai + ': T1 gộp 2 hàng, Tr1 gộp 2 hàng', t);
  });
});

phan('13/12/2026 · Gợi ý khách đã có khi tạo công trình', () => {
  const ds = [{ id: 'TK-1', tenKhach: 'Anh Bình', sdt: '0912345678', diaChi: 'Văn Lâm', capNhatLuc: '2026-12-01' }, { id: 'TK-2', tenKhach: 'Anh Bình', sdt: '', diaChi: 'Yên Mỹ', capNhatLuc: '2026-12-05' },
    { id: 'TK-3', tenKhach: 'Anh Bình', sdt: '0988000111', diaChi: 'Hà Nội', capNhatLuc: '2026-11-01' }, { id: 'TK-4', tenKhach: 'Bình đã xóa', sdt: '0900', trangThai: 'da_xoa' }, { id: 'TK-5', sdt: '0912345678' }];
  const g = (o, n) => J(DomCongTrinh.goiYKhach(ds, o, n));
  const b = g({ tenKhach: 'binh' });
  ok(b.length === 2 && b[0].ma.join() === 'TK-2,TK-1' && b[0].sdt === '0912345678' && b[0].diaChi === 'Yên Mỹ' && b[1].ma[0] === 'TK-3', 'gộp cùng khách, cùng tên khác số là hai khách, bỏ công trình đã xóa', b);
  ok(g({ sdt: '+84 988' }).length === 1 && g({ sdt: '0988.000' })[0].tenKhach === 'Anh Bình' && g({ tenKhach: 'b' }).length === 0 && g({}).length === 0 && g({ tenKhach: 'binh' }, 1).length === 1, 'tìm theo số điện thoại; chữ quá ngắn thì không gợi ý');
  ok(J(DomCongTrinh.goiYKhach([{ id: 'TK-9', sdt: '0912345678' }], { sdt: '0912' })).length === 0, 'máy chủ đã ẩn tên khách: không gợi ý');
  // 17/12/2026: ô tự hoàn thành tên khách
  const t = J(DomCongTrinh.dsTenKhach(ds.concat([{ id: 'TK-6', tenKhach: 'anh  bình', capNhatLuc: '2026-10-01' }, { id: 'TK-7', tenKhach: 'Đồng Hải Phát' }, { id: 'TK-8', tenKhach: 'Asahi' }])));
  ok(t.join('|') === 'Anh Bình|Asahi|Đồng Hải Phát', 'tên khách bỏ trùng (hoa thường, dấu cách), bỏ đã xóa và chưa có tên, theo ABC', t);
  // 17/12/2026: SĐT khách chỉ in ở bản gửi khách
  const CTU = T.g('DomChungTu'), tt = { sdt: '0912345678' }, co = l => CTU.inSdt({ loai: l, thongTin: tt });
  ok(['bao_gia', 'bang_ke', 'bien_ban', 'nt_khoi_luong', 'quyet_toan'].every(co) && !['dat_kinh', 'so_do', 'don_vat_tu', ''].some(co)
    && !CTU.inSdt({ loai: 'bao_gia', thongTin: { sdt: ' ' } }) && CTU.thongTin({ sdt: '0912' }).sdt === '0912', 'SĐT: có ở báo giá, bảng kê, biên bản, NT, quyết toán; không ở đặt kính, số đo gốc, vật tư');
});

phan('GĐ13b · Thông số công trình: tách / ghép loại kính, sập, sơn ngoài, bát / kẹp / V inox', () => {
  const D = DomCongTrinh, k = s => { const x = D.tachKinh(s); return [x.loai, x.day, x.hang, x.mau, x.khop ? 'khớp' : '', x.ca].join('|'); };
  ok(k('Kính Cường Lực 8.38 mm Hải Long Màu Trà') === 'Cường Lực|8.38 mm|Hải Long|Màu Trà|khớp|' && k('Kính An Toàn') === 'An Toàn||||khớp|' && k('') === '||||khớp|',
    'chữ của phiếu: tách đúng thứ tự, ghép lại khớp', [k('Kính Cường Lực 8.38 mm Hải Long Màu Trà'), k('Kính An Toàn')]);
  ok(k('Kính Cường Lực 10.0 mm Thành Đồng xanh lá') === 'Cường Lực|10.0 mm|Thành Đồng|xanh lá|khớp|', 'đủ loại + dày + hãng: màu là phần còn lại (chữ khác danh sách)');
  ok(k('Kính 8.38 trà Thanh Đồng') === '|8.38 mm|Thành Đồng|Màu Trà||' && k('kính an toàn 10.38mm việt nhật màu ghi') === 'An Toàn|10.38 mm|Việt Nhật|Màu ghi||',
    'chữ gõ tay cũ: nhận từng chữ, không phân biệt dấu, 8.38 = 8.38 mm, trà = Màu Trà', [k('Kính 8.38 trà Thanh Đồng')]);
  ok(k('Kính Cường Lực 10.0 mm xanh lá') === 'Cường Lực|10.0 mm||xanh lá|khớp|' && k('Kính An Toàn Việt Nhật vân gỗ') === 'An Toàn||Việt Nhật|vân gỗ|khớp|',
    'màu gõ ở "Khác…" (thiếu hãng / độ dày): vẫn tách lại được', [k('Kính Cường Lực 10.0 mm xanh lá')]);
  ok(k('Cường lực 8 ly') === '|||||Cường lực 8 ly' && k('Kính 8.38 trà (dán)') === '|||||Kính 8.38 trà (dán)', 'còn chữ không nhận ra: giữ cả chữ (ca)');
  ok(D.ghepKinh({ loai: 'An Toàn', day: '', hang: 'Hải Long', mau: ' Màu Trà ' }) === 'Kính An Toàn Hải Long Màu Trà' && D.ghepKinh({}) === '', 'ghép: phần trống bỏ qua');
  ok(J(D.tachSap('Sập 25mm, Màu sập: Màu ghi')).mau === 'Màu ghi' && J(D.tachSap('Màu sập: Màu đen')).sap === '' && J(D.tachSap('Sập màu ghi bạc (sơn)')).sap === 'Sập màu ghi bạc (sơn)'
    && D.ghepSap({ sap: 'Sập 38mm', mau: 'Màu Trắng' }) === 'Sập 38mm, Màu sập: Màu Trắng' && D.ghepSap({ mau: 'Màu đen' }) === 'Màu sập: Màu đen' && D.ghepSap({ sap: 'Sập 25mm' }) === 'Sập 25mm', 'sập + màu sập');
  const son = v => D.ghepSon(D.tachSon(v));
  ok(['', 'Không', 'CÓ', 'Đen mờ'].every(v => son(v) === v) && D.tachSon('Đen mờ').co === 'CÓ' && D.ghepSon({ co: 'Không', mau: 'Đen' }) === 'Không' && D.ghepSon({ co: 'CÓ', mau: '' }) === 'CÓ', 'sơn ngoài Có / Không + màu');
  const L = ['Bát to = 3, Bát nhỏ = 2, Kẹp định vị = 6, V inox = 2, T7 có hộp', 'Bát to = 3\nT7 có hộp 40 × 40\nghi thêm', 'T7 có hộp', 'Bát nhỏ = 2', ''];
  ok(L.every(x => D.ghepLuuY(D.tachLuuY(x)) === x), 'lưu ý: tách rồi ghép ra đúng chữ cũ (cả xuống dòng)', L.map(x => D.ghepLuuY(D.tachLuuY(x))));
  const ly = D.tachLuuY('Bát to = 3\nT7 có hộp');
  ok(ly.to === '3' && ly.khac === 'T7 có hộp' && D.ghepLuuY(Object.assign(ly, { kep: '6', to: '' })) === 'Kẹp định vị = 6\nT7 có hộp' && D.ghepLuuY({ to: '4', khac: '' }) === 'Bát to = 4',
    'đổi một số: giữ chữ ghi thêm; số trống bỏ', D.ghepLuuY(ly));  // Màu keo (17/12/2026): theo màu sập, trống = theo; ghi chỉ khi khác màu sập
  const ctK = { loaiSap: 'Sập 25mm, Màu sập: Màu ghi', mauSonNgoai: 'Không' };
  ok(D.mauKeo(ctK) === 'Màu ghi' && D.mauKeo(Object.assign({}, ctK, { mauKeo: 'Màu Trắng' })) === 'Màu Trắng' && D.mauSapThat({ loaiSap: 'Màu sập: Màu ghi', mauSonNgoai: 'Đen mờ' }) === 'Đen mờ'
    && D.mauSapThat({ loaiSap: 'Màu sập: Màu ghi', mauSonNgoai: 'CÓ' }) === 'Màu ghi' && D.mauKeo({}) === '', 'màu keo: theo màu sập thật (sơn ngoài có màu → màu sơn), ô riêng thắng');
  ok(D.luuMauKeo('màu ghi', ctK) === '' && D.luuMauKeo(' Màu Trắng ', ctK) === 'Màu Trắng' && D.luuMauKeo('', ctK) === '', 'lưu màu keo: trùng màu sập (không phân biệt hoa thường) → trống');
  const kts = (cu, td) => J(D.keoTheoSap(cu, Object.assign({}, td)));
  ok(kts(Object.assign({ mauKeo: 'Trắng' }, ctK), { loaiSap: 'Sập 38mm, Màu sập: Màu đen' }).mauKeo === '' && kts(Object.assign({ mauKeo: 'Trắng' }, ctK), { loaiSap: 'Sập 38mm, Màu sập: Màu ghi' }).mauKeo === undefined
    && kts(Object.assign({ mauKeo: 'Trắng' }, ctK), { loaiSap: 'Màu sập: Màu đen', mauKeo: 'Xám' }).mauKeo === 'Xám' && kts(ctK, { loaiSap: 'Màu sập: Màu đen' }).mauKeo === undefined
    && kts(Object.assign({ mauKeo: 'Trắng' }, ctK), { luuY: 'x' }).mauKeo === undefined, 'đổi màu sập mà không gửi màu keo → bỏ màu keo riêng; cùng màu, có gửi keo, chưa có keo riêng → để nguyên');
});

phan('GĐ4 · Gộp, xung đột, gửi lại, hoàn tác', () => {
  const S = DomSoDo, ap = (sd, ops) => S.apDung(sd, ops);
  const goc = ap(S.rong(), [{ loai: 'themTang', tang: { id: 't1', ten: 'T1', tam: [{ id: 'a', rong: 1200, cao: 1500, sl: 1 }, { id: 'b', rong: 1300, cao: 1400, sl: 1 }] } }]).soDo;
  const A = { loai: 'suaTam', tamId: 'a', doi: { rong: 1210 }, goc: { rong: 1200 } };
  const B = { loai: 'suaTam', tamId: 'a', doi: { cao: 1510 }, goc: { cao: 1500 } };
  const C = { loai: 'suaTam', tamId: 'a', doi: { rong: 1220 }, goc: { rong: 1200 } };
  const r1 = ap(ap(goc, [A]).soDo, [B, C]);
  ok(r1.soDo.tang[0].tam[0].rong === 1210 && r1.soDo.tang[0].tam[0].cao === 1510 && r1.xungDot.length === 1 && r1.xungDot[0].truong === 'rong' && r1.xungDot[0].hienTai === 1210, 'khác ô gộp, cùng ô xung đột (giữ số của người trước)', r1.xungDot);
  const T = { loai: 'themTam', tangId: 't1', sau: 'a', tam: { id: 'z', rong: 1000, cao: 1000, sl: 2 } };
  const r2 = ap(ap(goc, [T]).soDo, [T]);
  ok(r2.soDo.tang[0].tam.length === 3, 'gửi lại cùng thao tác thêm tấm: không nhân đôi');
  const r3 = ap(r2.soDo, [{ loai: 'themTam', tangId: 't1', tam: { id: 'z', rong: 555, cao: 1555 } }]);
  ok(r3.soDo.tang[0].tam.length === 4 && r3.soDo.tang[0].tam[3].id !== 'z' && r3.soDo.tang[0].tam[3].rong === 555, 'trùng mã với tấm khác: cấp mã mới, không mất tấm');
  ok(ap(goc, [{ loai: 'suaTam', tamId: 'khong', doi: { rong: 1 } }]).xungDot[0].loai === 'mat', 'sửa tấm đã bị xóa: báo mất');
  const X = { loai: 'xoaTam', tamId: 'a' }, nX = S.nguoc(goc, X);
  ok(JSON.stringify(ap(ap(goc, [X]).soDo, nX).soDo) === JSON.stringify(goc), 'Hoàn tác xóa tấm: về đúng vị trí');
  const nh = [A, T, { loai: 'xoaTang', tangId: 't1' }], nN = S.nguocNhom(goc, nh);
  ok(JSON.stringify(ap(ap(goc, nh).soDo, nN).soDo) === JSON.stringify(goc), 'Hoàn tác một nhóm thao tác (sửa, thêm, xóa tầng)');
  const vao = ap(goc, [{ loai: 'suaTam', tamId: 'b', doi: { rong: 'abc', sl: '1,5', kyHieu: ' T1\tx ' } }]).soDo.tang[0].tam[1];
  ok(vao.rong === 'abc' && vao.sl === 1.5 && vao.kyHieu === 'T1 x', 'ô gõ sai giữ nguyên chữ để "Cần xem lại" chỉ ra');
  const kx = S.tinh(ap(goc, [{ loai: 'suaTam', tamId: 'b', doi: { rong: 'abc', sl: '1,5' } }]).soDo);
  ok(kx.canXem.some(c => c.tamId === 'b' && c.lyDo.indexOf('so_sai') >= 0 && c.lyDo.indexOf('sl_sai') >= 0), 'Cần xem lại: số sai, số lượng lẻ');
  ok(ap(goc, [{ loai: 'themPK', pk: { id: 'p', ten: 'V inox cây 3m', donVi: 'cây', sl: '14' } }]).soDo.phuKien[0].sl === 14 && S.tinh(ap(goc, [{ loai: 'themPK', pk: { id: 'p', ten: 'V', sl: 14 } }]).soDo).tongTam === 2, 'phụ kiện không vào số tấm');
  ok(ap(goc, [{ loai: 'chuyenTang', tangId: 't1', sau: '^' }]).daAp === 1, 'chuyển tầng');
});

phan('GĐ4 · Lưu số đo qua máy chủ: E2E-09 (thợ trên điện thoại), quyền, nhật ký gọn', () => {
  const D = moTruong(); gieo(D);
  const goi = (email, lenh, p) => { D.env.email = email; return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const id = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Nhà anh Hùng' }, henDo: '2026-12-10', nguoiDo: 'Phú' }).data.id;
  const d0 = goi('tho@gmail.com', 'docSoDo', { id });
  ok(d0.ok && d0.data.soDo.tang.length === 0 && d0.data.truMacDinh.rong === 15, 'đọc số đo rỗng + mức trừ mặc định');
  // Thợ Phú (người đi đo): 2 tầng, thêm 3 tấm, xóa 1
  const r1 = goi('tho@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'themTang', tang: { id: 't1', ten: 'T1' } }, { loai: 'themTang', tang: { id: 't2', ten: 'T2' } },
    { loai: 'themTam', tangId: 't1', tam: { id: 'a', rong: 1284, cao: 1823, sl: 1 } }, { loai: 'themTam', tangId: 't1', tam: { id: 'b', rong: 1290, cao: 1823, sl: 2 } }, { loai: 'themTam', tangId: 't2', tam: { id: 'c', rong: 1000, cao: 1500, sl: 1 } }] });
  const r2 = goi('tho@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'xoaTam', tamId: 'c' }] });
  ok(r1.ok && r2.ok && r2.data.tongTam === 3 && r2.data.soTang === 2 && r2.data.version === r1.data.version + 1, 'E2E-09: thợ nhập 2 tầng, 3 tấm, xóa 1 → còn 3 tấm (SL 1 + 2)', r2);
  const ct = goi('nv@gmail.com', 'chiTiet', { id }).data;
  ok(ct.soDo.tongTam === 3 && Math.abs(ct.soDo.tongM2 - (1.284 * 1.823 + 2 * 1.29 * 1.823)) < 1e-9, 'trang công trình thấy tổng tấm, m²');
  // Hai người cùng lúc
  const a = goi('nv@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'suaTam', tamId: 'a', doi: { rong: 1280 }, goc: { rong: 1284 } }] });
  const b = goi('chu@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'suaTam', tamId: 'a', doi: { rong: 1288, cao: 1820 }, goc: { rong: 1284, cao: 1823 } }] });
  ok(a.ok && b.ok && b.data.xungDot.length === 1 && b.data.soDo.tang[0].tam[0].rong === 1280 && b.data.soDo.tang[0].tam[0].cao === 1820, 'hai người: khác ô gộp, cùng ô trả xung đột', b.data.xungDot);
  // Quyền
  ok(/cần quyền Thợ/.test(goi('xem@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'xoaTam', tamId: 'a' }] }).error), 'Xem không sửa được số đo');
  ok(goi('xem@gmail.com', 'docSoDo', { id }).ok, 'Xem đọc được số đo');
  ok(/chỉ nhập số đo của công trình có bước mình phụ trách/.test(goi('tho@gmail.com', 'luuSoDo', { id: 'TK-26-031', ops: [{ loai: 'donTrong' }] }).error), 'thợ không sửa số đo công trình không phụ trách');
  ok(/tối đa/.test(goi('nv@gmail.com', 'luuSoDo', { id, ops: Array.from({ length: 801 }, () => ({ loai: 'donTrong' })) }).error), 'giới hạn số thao tác một lần');
  // Công trình cũ chưa có dòng SoDo: lưu lần đầu tạo dòng
  const c = goi('nv@gmail.com', 'luuSoDo', { id: 'TK-26-031', ops: [{ loai: 'themTang', tang: { id: 't1', ten: 'T1', tam: [{ id: 'a', rong: 1284, cao: 1823, sl: 1 }] } }] });
  ok(c.ok && c.data.version === 1 && c.data.tongTam === 1, 'công trình chưa có dòng số đo: tạo mới');
  const nk = J(D.g('dbDocBang_')(D.ss, 'NhatKy')).filter(r => r.bang === 'SoDo' && r.banGhi === id && r.hanhDong === 'sua');
  ok(nk.length === 4 && nk.every(r => r.sau && r.sau.ops >= 1 && JSON.stringify(r.sau).length < 4000 && !r.truoc), 'nhật ký số đo: chỉ ghi tóm tắt thao tác', nk.map(r => JSON.stringify(r.sau).length));
});


// =================== GĐ5 · Chứng từ ===================
const { DomChungTu } = T.g('({ DomChungTu })');

phan('GĐ5 · Điều chỉnh theo đường dẫn: gộp, xung đột, xóa, kiểu', () => {
  const ap = (dc, doi, goc) => J(DomChungTu.apDieuChinh(dc, doi, goc));
  const a = ap({}, { donGia: '665.000', 'giaTang.t1': '700000', 'chietKhau.kieu': 'phan_tram', 'chietKhau.giaTri': '5', ghiChuIn: 'Giá chưa VAT' });
  ok(a.dieuChinh.donGia === 665000 && a.dieuChinh.giaTang.t1 === 700000 && a.dieuChinh.chietKhau.giaTri === 5 && a.daAp === 5, 'đọc số người gõ (665.000), 2 cấp', a);
  const b = ap(a.dieuChinh, { 'giaTang.t1': '' }, { 'giaTang.t1': 700000 });
  ok(b.dieuChinh.giaTang === undefined && b.dieuChinh.donGia === 665000, 'xóa ghi đè cuối cùng thì bỏ cả nhóm giaTang');
  const c = ap(a.dieuChinh, { donGia: 680000, ghiChuIn: 'x' }, { donGia: 600000, ghiChuIn: 'Giá chưa VAT' });
  ok(c.xungDot.length === 1 && c.xungDot[0].duong === 'donGia' && c.dieuChinh.donGia === 665000 && c.dieuChinh.ghiChuIn === 'x', 'ô người khác vừa đổi: xung đột, ô khác vẫn gộp', c);
  ok(ap(a.dieuChinh, { donGia: 665000 }, { donGia: 1 }).xungDot.length === 0, 'người khác sửa giống hệt: không xung đột');
  ok(ap({}, { donGia: '-5', 'a.b.c': 1, 'x y': 1, 'vat.phanTram': 'mười' }).daAp === 0, 'bỏ số âm, đường dẫn 3 cấp, khóa lạ, chữ ở ô số');
  ok(ap({}, { trangThai: 'da_gui' }, { trangThai: '' }).xungDot.length === 0 && ap({}, { 'chietKhau.kieu': 'tien' }, { 'chietKhau.kieu': '' }).daAp === 1, 'ô chọn đang trống (goc "") không bị coi là xung đột');
  ok(ap({}, { ngay: '29/11/2026', trangThai: 'bay', lamTron: 'dong' }).dieuChinh.ngay === '2026-11-29' && ap({}, { trangThai: 'bay' }).dieuChinh.trangThai === 'nhap', 'ngày, trạng thái đơn hợp lệ');
});

const CTY = { ten: 'Công ty TNHH Kính Thành Tín PV', diaChi: 'Đại Hạnh - Yên Mỹ - Hưng Yên', dienThoai: '0969595923' };
const CT_HP = { id: 'TK-26-031', tenKhach: 'Đồng Hải Phát', diaChi: 'Số 43, ngõ 548, Nguyễn Văn Cừ', loaiKinh: 'Kính 8.38 trà Thanh Đồng', loaiSap: 'Sập màu ghi bạc (sơn)', luuY: ' T7 có hộp 40 × 40 sơn 3 đoạn' };

phan('GĐ5 · Báo giá Đồng HP: bản in đúng từng số như file cũ', () => {
  const { sd, dc } = dongHP();
  const a = J(DomChungTu.anhChup({ loai: 'bao_gia', congTrinh: CT_HP, congTy: CTY, soDo: sd, dieuChinh: Object.assign({ ngay: '2026-11-29' }, dc), homNay: '2026-12-08' }));
  ok(a.tieuDe === 'Bảng Chốt Báo Giá Khách Hàng' && a.ngay === '2026-11-29' && a.thongTin.tenKhach === 'Đồng Hải Phát' && a.congTy.dienThoai === '0969595923', 'đầu trang, ngày, khách, công ty');
  ok(a.bg.dong.length === 57 && a.bg.tongTam === 57 && gan(a.bg.tongM2, 108.671188, 1e-9) && a.tong === 78046340, '57 dòng, 108,671188 m², tổng 78.046.340', [a.bg.dong.length, a.bg.tongM2, a.tong]);
  let lech = [];
  a.bg.dong.forEach((d, i) => { const r = BG[12 + i]; if (d.stt !== r[0] || d.rong !== r[2] || d.cao !== r[3] || !gan(d.m2Tam, r[4], 1e-9) || d.sl !== r[5] || !gan(d.m2, r[6], 1e-9) || d.donGia !== r[7] || !gan(d.thanhTien, r[8], 0.005)) lech.push(i + 13); });
  ok(!lech.length, 'từng dòng TT, Rộng, Cao, DTích, SL, ∑ m², đơn giá, thành tiền khớp hàng 13–69', lech);
  ok(a.bg.phuKien.length === 2 && a.bg.phuKien[0].thanhTien === 3780000 && a.bg.phuKien[1].sl === 1 && a.bg.phuKien[1].donGia === 2000000, 'phụ kiện hàng 70–71');
  ok(a.bg.bangChu === 'Bảy mươi tám triệu không trăm bốn mươi sáu nghìn ba trăm bốn mươi đồng' && a.ghiChuIn === 'Giá trên chưa bao gồm VAT', 'bằng chữ, lưu ý VAT (hàng 73–74)');
  ok(a.thongTin.loaiSap === 'Sập màu ghi bạc (sơn)' && J(DomChungTu.thongTin({ loaiSap: 'Màu ghi', mauSonNgoai: 'Đen mờ' })).loaiSap === 'Màu ghi  –  Sơn ngoài màu: Đen mờ', 'Loại sập ghép sơn ngoài như In Bảng Kê cũ');
  const sonIn = v => J(DomChungTu.thongTin({ loaiSap: 'Sập 25mm', mauSonNgoai: v })).loaiSap;
  ok(sonIn('Không') === 'Sập 25mm' && sonIn('không') === 'Sập 25mm' && sonIn('CÓ') === 'Sập 25mm  –  Sơn ngoài' && sonIn('') === 'Sập 25mm', 'GĐ13b: sơn ngoài "Không" không in, "CÓ" chưa có màu in "Sơn ngoài"');
  // Bảng kê từ báo giá đã chốt: số giữ nguyên dù số đo đổi sau đó
  const sd2 = J(sd); sd2.tang[0].tam[0].rong = 1300;
  const bk = J(DomChungTu.anhChup({ loai: 'bang_ke', congTrinh: CT_HP, congTy: CTY, soDo: sd2, dieuChinh: {}, chotBaoGia: Object.assign({ phienBan: 1 }, a), homNay: '2026-12-08' }));
  ok(bk.nguon === 'v1' && bk.tong === 78046340 && bk.bg.dong[0].rong === 1284 && bk.ngay === '2026-12-08', 'bảng kê lấy báo giá đã chốt v1, không theo số đo mới');
  const bk2 = J(DomChungTu.anhChup({ loai: 'bang_ke', congTrinh: CT_HP, soDo: sd2, dcBaoGia: dc, homNay: '2026-12-08' }));
  ok(bk2.nguon === 'nhap' && bk2.bg.dong[0].rong === 1300, 'chưa chốt báo giá: bảng kê theo số nháp (có ghi nguồn)');
  // Khác biệt sau khi chốt
  const moi = J(DomChungTu.anhChup({ loai: 'bao_gia', congTrinh: CT_HP, soDo: sd2, dieuChinh: dc }));
  const k = J(DomChungTu.soSanh(a, moi));
  ok(k.coKhac && k.doi.length === 1 && k.doi[0].stt === 1 && k.chenh > 0 && /1 dòng đổi số, tổng \+/.test(DomChungTu.tomTatKhac(k)), 'sửa số đo sau chốt → 1 dòng đổi, tổng tăng', DomChungTu.tomTatKhac(k));
  ok(!J(DomChungTu.soSanh(a, J(DomChungTu.anhChup({ loai: 'bao_gia', congTrinh: CT_HP, soDo: sd, dieuChinh: dc })))).coKhac, 'không đổi gì → không khác');
});

phan('GĐ5 · Đặt kính: kích thước nhà máy, giá nhập, cảnh báo trước khi đặt', () => {
  const { sd, dc } = dongHP();
  const kq = DomSoDo.tinh(sd, { truMacDinh: { rong: 15, cao: 15 } });
  const dk = J(DomChungTu.datKinh(kq, { giaNhap: 400000, giaNhapTang: { pb: 500000 } }));
  const t1 = dk.dong[0], pb = dk.dong.find(d => d.tangId === 'pb');
  ok(t1.rong === 1269 && t1.cao === 1808 && pb.rong === 1300 && pb.giaNhap === 500000 && t1.giaNhap === 400000, 'NM T1 1269×1808, phủ bì giữ nguyên, giá theo tầng');
  const tay = Math.round(kq.dong.reduce((s, d) => s + d.nmM2 * (d.tangId === 'pb' ? 500000 : 400000), 0));
  ok(dk.tienNhap === tay && dk.tongTam === 57 && gan(dk.tongM2, kq.nmTongM2, 1e-9) && dk.thieuGia === 0, 'tiền hàng nhập = m² nhà máy × giá nhập', [dk.tienNhap, tay]);
  ok(J(DomChungTu.datKinh(kq, {})).tienNhap === 0 && !DomChungTu.datKinh(kq, {}).coGia, 'chưa có giá nhập');
  // Ghi chú mài xiết cho nhà máy (góp ý khách 13/12/2026)
  const XN = DomChungTu.xietNhaMay, CG = DomChungTu.chuGhiChu;
  ok(pb.xiet && pb.xiet.chu === 'Mài xiết 4 cạnh' && pb.xiet.so === null && t1.xiet === null && CG(pb) === 'Mài xiết 4 cạnh' + (pb.ghiChu ? ', ' + pb.ghiChu : '') && CG(t1) === t1.ghiChu,
    'Phủ khung: "Mài xiết 4 cạnh"; Lọt khung không', [pb.xiet, t1.xiet]);
  ok(J(XN('khung_hem', '', 1790)).so === 1790 && CG({ xiet: XN('khung_hem', '', 1790), ghiChu: 'mài bóng' }) === 'Mài xiết 2 cạnh chiều cao 1.790, mài bóng'
    && XN('phu_bi', 'Xiet 3 canh') === null && XN('lot_khung', '') === null && XN('tuy_chinh', '') === null && CG({ xiet: XN('khung_hem', '', null) }) === 'Mài xiết 2 cạnh chiều cao',
    'Khung hèm: "Mài xiết 2 cạnh chiều cao" + chiều cao đặt; tấm tự ghi "xiết" thì theo tấm');
  const hem = DomSoDo.tinh({ tang: [{ id: 'h', ten: 'T1', kieuLap: 'khung_hem', tam: [{ id: 'a', rong: 1135, cao: 1815, sl: 1 }] }], phuKien: [] }, { truMacDinh: { rong: 15, cao: 15 } }).dong[0];
  ok(hem.nmRong === 1135 && hem.nmCao === 1790, 'Khung hèm: rộng giữ nguyên, cao trừ 25 mm', [hem.nmRong, hem.nmCao]);
  const gk = J(DomChungTu.gopKyHieu([{ kyHieu: 'Tr1', kieuLap: 'phu_bi' }, { kyHieu: '', kieuLap: 'phu_bi' }, { kyHieu: 'T1', kieuLap: 'lot_khung' }]));
  ok(gk[0].phu && gk[0].gop === 2 && !gk[2].phu, 'ô Ký hiệu nhóm Phủ khung được đánh dấu tô nền');
  const cb = J(DomChungTu.canhBaoDatKinh({ kq, soDo: sd, dk: DomChungTu.datKinh(kq, {}), chotBaoGia: null }));
  ok(cb.some(c => /Báo giá chưa chốt/.test(c.cau)) && cb.some(c => /giá nhập/.test(c.cau)) && !cb.some(c => c.muc === 'chan'), 'chưa chốt báo giá, chưa có giá nhập: cảnh báo (không chặn)', cb);
  const sd3 = J(sd); sd3.tang[0].tam.push({ id: 'z', rong: 1284, cao: '', sl: 1 }); sd3.tang[1].tam[0].truRong = 5;
  const kq3 = DomSoDo.tinh(sd3);
  const a = DomChungTu.anhChup({ loai: 'bao_gia', congTrinh: CT_HP, soDo: sd, dieuChinh: dc });
  const cb3 = J(DomChungTu.canhBaoDatKinh({ kq: kq3, soDo: sd3, dk: DomChungTu.datKinh(kq3, { giaNhap: 1 }), chotBaoGia: Object.assign({ phienBan: 2 }, a), khacBaoGia: DomChungTu.soSanh(a, DomChungTu.anhChup({ loai: 'bao_gia', congTrinh: CT_HP, soDo: sd3, dieuChinh: dc })) }));
  ok(cb3.filter(c => c.muc === 'chan').length === 2 && cb3.some(c => /cần xem lại/.test(c.cau)) && cb3.some(c => /đã đổi so với báo giá đã chốt v2/.test(c.cau)) && cb3.some(c => /mức trừ riêng/.test(c.cau)), 'YC-057: tấm thiếu chiều, số đo khác báo giá đã chốt, mức trừ riêng', cb3);
});

phan('GĐ5 · Biên bản: số thực tế, chênh lệch, thao tác suaNT/xoaNT + Hoàn tác', () => {
  const S = DomSoDo, ap = (sd, ops) => J(S.apDung(sd, ops));
  const sd = { tang: [{ id: 't', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'a', rong: 1000, cao: 2000, sl: 2 }, { id: 'b', rong: 500, cao: 1000, sl: 1 }] }], phuKien: [], nghiemThu: {} };
  const r = ap(sd, [{ loai: 'suaNT', tamId: 'a', doi: { rong: '995', sl: 1 } }]);
  const nt = J(S.nghiemThu(r.soDo, S.tinh(r.soDo)));
  ok(nt.dong[0].thucTe.rong === 995 && nt.dong[0].thucTe.cao === 2000 && nt.dong[0].chenhSL === -1 && gan(nt.dong[0].chenhM2, 0.995 * 2 - 4, 1e-9), 'nhập rộng thực tế + SL; cao lấy theo đơn', nt.dong[0]);
  ok(nt.dong[1].daNhap === false && nt.soDaNhap === 1 && nt.chenhSL === -1 && gan(nt.chenhM2, 1.99 - 4, 1e-9), 'tấm chưa nhập = theo đơn; tổng chênh');
  const xd = ap(r.soDo, [{ loai: 'suaNT', tamId: 'a', doi: { rong: 990 }, goc: { rong: '' } }]);
  ok(xd.xungDot.length === 1 && xd.soDo.nghiemThu.a.rong === 995, 'hai người cùng ô thực tế → xung đột, giữ số trước');
  const ng = J(S.nguocNhom(r.soDo, [{ loai: 'xoaNT', tamId: 'a' }]));
  const sau = ap(ap(r.soDo, [{ loai: 'xoaNT', tamId: 'a' }]).soDo, ng).soDo;
  ok(!ap(r.soDo, [{ loai: 'xoaNT', tamId: 'a' }]).soDo.nghiemThu.a && sau.nghiemThu.a.rong === 995 && sau.nghiemThu.a.sl === 1, '"Theo đơn" (xoaNT) rồi Hoàn tác lấy lại số thực tế', sau.nghiemThu);
  ok(ap(sd, [{ loai: 'suaNT', tamId: 'mat', doi: { rong: 1 } }]).xungDot[0].loai === 'mat', 'tấm đã bị xóa → báo');
  const ba = J(DomChungTu.anhChup({ loai: 'bien_ban', congTrinh: CT_HP, soDo: r.soDo }));
  ok(ba.nt.dong.length === 2 && ba.nt.chenhSL === -1 && ba.tong === null && ba.tieuDe === 'Biên Bản Nghiệm Thu – Bàn Giao', 'ảnh chụp biên bản');
});

phan('GĐ5 · Máy chủ: nháp, chốt báo giá (giá trị công trình), khác biệt, in lại không đổi, đặt kính → giá vốn, quyền', () => {
  const D = moTruong(); gieo(D);
  const goi = (email, lenh, p) => { D.env.email = email; return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const { sd, dc } = dongHP();
  const id = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Đồng Hải Phát', diaChi: 'Số 43, ngõ 548, Nguyễn Văn Cừ', loaiKinh: 'Kính 8.38 trà Thanh Đồng' } }).data.id;
  const ops = sd.tang.map(t => ({ loai: 'themTang', tang: t })).concat(sd.phuKien.map(p => ({ loai: 'themPK', pk: p })));
  ok(goi('nv@gmail.com', 'luuSoDo', { id, ops }).data.tongTam === 57, 'nhập số đo Đồng HP');
  const d0 = goi('xem@gmail.com', 'docChungTu', { congTrinh: id });
  ok(d0.ok && !Object.keys(d0.data.nhap).length && !d0.data.ban.length && d0.data.truMacDinh.rong === 15, 'chưa có chứng từ', d0);
  ok(/cần quyền Nhân viên/.test(goi('xem@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'bao_gia', doi: { donGia: 1 } }).error), 'Xem không sửa được báo giá');
  ok(/cần quyền Nhân viên/.test(goi('tho@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'bao_gia' }).error), 'Thợ không chốt được');
  ok(/Không có loại/.test(goi('nv@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'abc', doi: { donGia: 1 } }).error), 'loại lạ bị chặn');
  // Chưa đủ giá → không chốt
  const l1 = goi('nv@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'bao_gia', doi: { donGia: 665000 } });
  ok(l1.ok && l1.data.version === 1 && l1.data.dieuChinh.donGia === 665000, 'lưu nháp lần đầu tạo dòng', l1);
  ok(/2 dòng chưa có đơn giá/.test(goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'bao_gia' }).error), 'phụ kiện chưa có giá → không chốt');
  const doiPK = {}; sd.phuKien.forEach(p => { doiPK['giaPhuKien.' + p.id] = dc.giaPhuKien[p.id]; });
  // Hai người: nv sửa giá phụ kiện, chu sửa ghi chú in và đơn giá (gốc cũ) → gộp + 1 xung đột
  goi('nv@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'bao_gia', doi: doiPK });
  const l3 = goi('chu@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'bao_gia', doi: { donGia: 700000, ghiChuIn: 'Giá chưa VAT, bảo hành 12 tháng' }, goc: { donGia: '', ghiChuIn: '' } });
  ok(l3.ok && l3.data.xungDot.length === 1 && l3.data.dieuChinh.donGia === 665000 && l3.data.dieuChinh.ghiChuIn && l3.data.dieuChinh.giaPhuKien.pk1 === 270000, 'hai người sửa nháp: khác ô gộp, cùng ô báo xung đột', l3.data);
  // Số người dùng thấy khác số máy chủ → DA_DOI
  const sai = goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'bao_gia', tong: 1 });
  ok(!sai.ok && sai.ma === 'DA_DOI', 'tổng khác số đang thấy → không chốt (DA_DOI)', sai);
  const sdv = goi('nv@gmail.com', 'docSoDo', { id }).data.version;
  ok(goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'bao_gia', soDoVersion: sdv - 1 }).ma === 'DA_DOI', 'số đo đã đổi version → DA_DOI');
  ok(/Chốt báo giá trước/.test(goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'bang_ke' }).error), 'bảng kê cần báo giá đã chốt');
  const c1 = goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'bao_gia', tong: 78046340, soDoVersion: sdv });
  ok(c1.ok && c1.data.ban.id === id + ':bao_gia:v1' && c1.data.anhChup.tong === 78046340 && c1.data.congTrinh.giaTri === 78046340, 'chốt v1 = 78.046.340, giá trị công trình cập nhật', c1.error || c1.data.ban);
  ok(c1.data.anhChup.ngay === T.g('DomChung').isoTuNgay(new Date()) && c1.data.anhChup.congTy.ten === '', 'ngày chứng từ mặc định hôm nay; công ty theo Cài đặt');
  ok(J(D.g('DomCongNo').tinh(goi('nv@gmail.com', 'chiTiet', { id }).data.congTrinh, [], [])).conNo === 78046340, 'còn nợ tính theo giá trị đã chốt');
  // Sửa số đo sau chốt → bản chốt in lại không đổi; bản mới khác; chốt v2
  goi('nv@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'suaTam', tamId: 'a1', doi: { rong: 1300 }, goc: { rong: 1284 } }] });
  const lai = goi('xem@gmail.com', 'docBanChot', { id: id + ':bao_gia:v1' });
  ok(lai.ok && lai.data.anhChup.bg.dong[0].rong === 1284 && lai.data.anhChup.tong === 78046340, 'bản chốt v1 in lại giữ 1284, 78.046.340');
  const d1 = goi('nv@gmail.com', 'docChungTu', { congTrinh: id }).data;
  const xemMoi = J(T.g('DomChungTu').anhChup({ loai: 'bao_gia', congTrinh: d1.congTrinh, congTy: d1.congTy, soDo: goi('nv@gmail.com', 'docSoDo', { id }).data.soDo, truMacDinh: d1.truMacDinh, dieuChinh: d1.nhap.bao_gia.dieuChinh }));
  const kh = J(T.g('DomChungTu').soSanh(d1.moiNhat.bao_gia.anhChup, xemMoi));
  ok(kh.coKhac && kh.doi.length === 1 && kh.chenh === Math.round((1.3 - 1.284) * 1.823 * 665000 + 0.0000001), 'khác biệt sau chốt: 1 dòng, chênh đúng', kh.chenh);
  const c2 = goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'bao_gia', tong: xemMoi.tong });
  ok(c2.ok && c2.data.ban.phienBan === 2 && c2.data.congTrinh.giaTri === xemMoi.tong, 'chốt v2, giá trị công trình theo v2');
  const bk = goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'bang_ke' });
  ok(bk.ok && bk.data.anhChup.nguon === 'v2' && bk.data.anhChup.tong === xemMoi.tong, 'bảng kê v1 lấy từ báo giá v2');
  // Đặt kính → ChiPhi kính nhập tự động
  goi('nv@gmail.com', 'luuChungTu', { congTrinh: id, loai: 'dat_kinh', doi: { giaNhap: 400000, nhaCungCap: 'Kính Hải Long', trangThai: 'da_gui' } });
  const dk = goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'dat_kinh' });
  const cp = J(D.g('dbTim_')(D.ss, 'ChiPhi', id + ':kinh_nhap'));
  ok(dk.ok && cp && cp.loai === 'kinh_nhap' && cp.soTien === dk.data.anhChup.tong && cp.tuDong === true && cp.nhaCungCap === 'Kính Hải Long' && dk.data.anhChup.trangThai === 'da_gui', 'chốt đặt kính → chi phí kính nhập tự động', cp);
  D.g('dbGhi_')(D.ss, 'ChiPhi', id + ':kinh_nhap', { soTien: 1, tuDong: false }, {}, 'sửa tay');
  goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'dat_kinh' });
  ok(J(D.g('dbTim_')(D.ss, 'ChiPhi', id + ':kinh_nhap')).soTien === 1, 'chi phí đã sửa tay: chốt lại không ghi đè');
  // Biên bản qua luuSoDo (thợ được giao)
  goi('nv@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'suaNT', tamId: 'a2', doi: { sl: 0 } }] });
  const bb = goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'bien_ban' });
  ok(bb.ok && bb.data.anhChup.nt.chenhSL === -1 && bb.data.ban.tong === null, 'chốt biên bản: chênh −1 tấm', bb.data && bb.data.anhChup.nt.chenhSL);
  const d2 = goi('nv@gmail.com', 'docChungTu', { congTrinh: id }).data;
  ok(d2.ban.length === 6 && d2.ban[0].loai === 'bao_gia' && d2.ban[0].phienBan === 2 && Object.keys(d2.moiNhat).length === 4, 'danh sách bản chốt theo loại, mới trước', d2.ban.map(b => b.id));
  const nk = J(D.g('dbDocBang_')(D.ss, 'NhatKy')).filter(r => r.bang === 'ChungTu');
  ok(nk.some(r => r.ghiChu === 'chốt báo giá v2') && nk.filter(r => r.hanhDong === 'sua').every(r => !r.truoc && JSON.stringify(r.sau).length < 2000), 'nhật ký: chốt + nháp gọn');
  ok(goi('nv@gmail.com', 'docChungTu', { congTrinh: 'TK-99-999' }).data.khongThay, 'công trình không có');
});

phan('Câu 1 & 9 (chốt 11/12/2026): Bảng kê / Biên bản có phần chữ + công nợ lúc in; quy tắc trừ nhóm Tr', () => {
  const CTU = T.g('DomChungTu'), { sd, dc } = dongHP();
  const ct = { id: 'TK-26-031', tenKhach: 'Đồng Hải Phát' };
  const bk = J(CTU.anhChup({ loai: 'bang_ke', congTrinh: ct, soDo: sd, dcBaoGia: dc, dieuChinh: { noiDung: 'Bên A thanh toán phần còn lại trong 7 ngày.\nBảo hành 12 tháng.' }, homNay: '2026-12-11' }));
  ok(bk.noiDung === 'Bên A thanh toán phần còn lại trong 7 ngày.\nBảo hành 12 tháng.' && bk.anCongNo === false && bk.tong === 78046340, 'bảng kê: phần chữ tự do lưu trong ảnh chụp (in lại y nguyên)', [bk.noiDung, bk.tong]);
  const tt = [{ congTrinh: 'TK-26-031', ngay: '2026-12-01', soTien: 30000000, hinhThuc: 'chuyen_khoan' }, { congTrinh: 'TK-26-031', ngay: '2026-11-20', soTien: 20000000, hinhThuc: 'tien_mat' },
    { congTrinh: 'TK-26-031', ngay: '2026-12-05', soTien: 5000000, trangThai: 'da_xoa' }, { congTrinh: 'TK-26-099', ngay: '2026-12-01', soTien: 1 }];
  const cn = J(CTU.congNoIn(bk, { id: 'TK-26-031', giaTri: 78046340 }, tt, '2026-12-11'));
  ok(cn.giaTri === 78046340 && cn.daThu === 50000000 && cn.conNo === 28046340 && cn.phieu.length === 2 && cn.phieu[0].ngay === '2026-11-20' && cn.phieu[1].hinhThuc === 'chuyen_khoan' && cn.tinhDen === '2026-12-11',
    'công nợ: giá trị, các lần thu theo ngày (bỏ phiếu đã xóa, công trình khác), còn nợ', cn);
  ok(/^Hai mươi tám triệu không trăm bốn mươi sáu nghìn ba trăm bốn mươi đồng$/.test(cn.bangChuConNo), 'bằng chữ số còn nợ', cn.bangChuConNo);
  ok(J(CTU.congNoIn(bk, { id: 'TK-26-031', giaTri: null }, [], '2026-12-11')).giaTri === 78046340, 'công trình chưa có giá trị: bảng kê lấy tổng bảng kê');
  const bb = J(CTU.anhChup({ loai: 'bien_ban', congTrinh: ct, soDo: sd, dieuChinh: { anCongNo: '1', noiDung: 'Đã bàn giao đủ.' }, homNay: '2026-12-11' }));
  ok(bb.noiDung === 'Đã bàn giao đủ.' && bb.anCongNo === true && CTU.congNoIn(bb, { id: 'TK-26-031', giaTri: 1 }, tt, '2026-12-11') === null, 'biên bản: tắt "In kèm công nợ" → không in khối công nợ');
  const bb2 = J(CTU.congNoIn(Object.assign({}, bb, { anCongNo: false }), { id: 'TK-26-031', giaTri: 50000000 }, tt, '2026-12-11'));
  ok(bb2.tatToan && bb2.conNo === 0 && bb2.bangChuConNo === '', 'đã thu đủ → tất toán, không có bằng chữ');
  ok(CTU.congNoIn(J(CTU.anhChup({ loai: 'bao_gia', congTrinh: ct, soDo: sd, dieuChinh: dc, homNay: '2026-12-11' })), ct, tt, '2026-12-11') === null, 'báo giá không có khối công nợ');
  const ap = J(CTU.apDieuChinh({}, { noiDung: 'x'.repeat(4000), anCongNo: true }));
  ok(ap.dieuChinh.noiDung.length === 3000 && ap.dieuChinh.anCongNo === '1' && J(CTU.apDieuChinh(ap.dieuChinh, { anCongNo: '' })).dieuChinh.anCongNo === undefined, 'phần chữ tối đa 3000 ký tự; bật/tắt công nợ lưu theo đường dẫn');
  // Câu 9: chỉ nhóm Tr (Phủ bì) hoặc tùy chỉnh mới không trừ.
  ok(JSON.stringify(J(CTU.kiemTraNhomTr(sd))) === '{"trTru":[],"khongTr":[]}', 'Đồng HP (8 tấm "M" trong nhóm Phủ bì = ô gộp Tr): không báo');
  const sai = { tang: [{ id: 'a', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'x1', kyHieu: 'T1', rong: 1000, cao: 2000, sl: 1 }, { id: 'x2', kyHieu: 'Tr1', rong: 600, cao: 400, sl: 1 }, { id: 'x3', rong: 600, cao: 400, sl: 1 }, { id: 'x4', kyHieu: 'Tr2', rong: 500, cao: 400, sl: 1, truRong: 0, truCao: 0 }] },
    { id: 'b', ten: 'Phủ bì', kieuLap: 'phu_bi', tam: [{ id: 'y1', kyHieu: 'Tr3', rong: 600, cao: 400, sl: 1 }, { id: 'y2', kyHieu: 'T8', rong: 900, cao: 2000, sl: 1 }, { id: 'y3', kyHieu: 'M', rong: 466, cao: 2300, sl: 1 }] },
    { id: 'c', ten: 'Riêng', kieuLap: 'tuy_chinh', truRong: 5, truCao: 5, tam: [{ id: 'z1', kyHieu: 'Tr9', rong: 600, cao: 400, sl: 1 }] }] };
  const k9 = J(CTU.kiemTraNhomTr(sai));
  ok(JSON.stringify(k9) === '{"trTru":["Tr1 (tấm 2)","Tr1 (tấm 3)"],"khongTr":["T8 (tấm 6)"]}', 'Tr ở tầng lọt khung bị trừ (cả tấm để trống ký hiệu theo tấm trên); T8 ở tầng Phủ bì; mức trừ riêng / tầng tùy chỉnh / "M" không báo', k9);
  const cb = J(CTU.canhBaoDatKinh({ kq: DomSoDo.tinh(sai), soDo: sai, chotBaoGia: null, dk: null }));
  ok(cb.some(c => c.muc === 'canh_bao' && /Tr1 \(tấm 2\)/.test(c.cau)) && cb.some(c => c.muc === 'canh_bao' && /T8 \(tấm 6\)/.test(c.cau)), 'cảnh báo ở tab Đặt kính', cb.map(c => c.cau));
});

phan('15/12/2026 · Tấm cần hình vẽ: số đo giữ cho báo giá, đơn đặt kính bỏ số, hình theo tầng', () => {
  const CTU = T.g('DomChungTu');
  ok(['1', true, 'Có', 'x', 'TRUE', '✓'].every(v => DomSoDo.giaTriO('hinhVe', v) === '1') && ['', null, false, 'không', '0'].every(v => DomSoDo.giaTriO('hinhVe', v) === ''), 'ô đánh dấu đọc được Có / x / TRUE / ✓');
  const sd = { tang: [{ id: 'g1', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'p1', kyHieu: 'T1', rong: 1000, cao: 2000, sl: 1 }, { id: 'p2', rong: 800, cao: 1500, sl: 2, hinhVe: '1' }] },
    { id: 'g2', ten: 'Khung hèm', kieuLap: 'khung_hem', tam: [{ id: 'p3', rong: 1135, cao: 1815, sl: 1, hinhVe: '1' }] }], phuKien: [], nghiemThu: {} };
  const kq = DomSoDo.tinh(sd), bg = DomBaoGia.tinh(kq, { donGia: 500000 });
  ok(kq.soHinhVe === 2 && kq.dong[1].hinhVe && !kq.dong[0].hinhVe && kq.tongTam === 4, 'tính: 2 tấm cần hình vẽ, tổng 4 tấm', [kq.soHinhVe, kq.tongTam]);
  ok(bg.tong === Math.round((2 + 2.4 + 1.135 * 1.815) * 500000) && bg.dong[1].rong === 800, 'báo giá vẫn dùng số đo của tấm cần hình vẽ', bg.tong);
  const dk = J(CTU.datKinh(kq, { giaNhap: 400000 }));
  ok(dk.dong[1].theoHinh && dk.dong[1].rong === null && dk.dong[1].m2 === null && dk.dong[1].tienNhap === null && dk.dong[0].rong === 985 && !dk.dong[0].theoHinh, 'đơn đặt kính bỏ số của tấm theo hình vẽ', dk.dong[1]);
  ok(dk.tongTam === 4 && gan(dk.tongM2, 0.985 * 1.985) && dk.soTheoHinh === 2 && dk.tienNhap === Math.round(0.985 * 1.985 * 400000), 'vẫn đếm tấm, m² và tiền nhập chưa gồm tấm theo hình vẽ', dk);
  ok(CTU.chuGhiChu(dk.dong[1]) === 'Theo hình vẽ' && CTU.chuGhiChu(dk.dong[2]) === 'Theo hình vẽ' && dk.dong[2].xiet === null, 'ghi chú: "Theo hình vẽ", khung hèm theo hình vẽ không ghi mài xiết (16/12/2026)', [CTU.chuGhiChu(dk.dong[1]), CTU.chuGhiChu(dk.dong[2])]);
  const tg = J(CTU.tangHinhVe(dk.dong));
  ok(tg.length === 2 && tg[0].tangId === 'g1' && tg[0].tam.join() === '2' && tg[1].tangTen === 'Khung hèm', 'mỗi tầng có tấm đánh dấu là một ô hình vẽ', tg);
  const cb = coHinh => J(CTU.canhBaoDatKinh({ kq, soDo: sd, dk, chotBaoGia: null, coHinh }));
  ok(cb(t => t === 'g1').some(c => c.muc === 'chan' && /Khung hèm \(tấm 3\)/.test(c.cau) && !/T1/.test(c.cau)), 'thiếu hình vẽ của tầng → "Nên sửa"');
  ok(!cb(() => true).some(c => /hình vẽ cho/.test(c.cau)) && cb(() => true).some(c => c.muc === 'thong_tin' && /2 tấm theo hình vẽ/.test(c.cau)), 'đủ hình: chỉ còn dòng thông tin');
  ok(!cb(null).some(c => /Chưa đính kèm/.test(c.cau)), 'chưa tải danh sách ảnh: không báo thiếu');
  // Bản số đo gốc
  const nhap = J(CTU.anhChup({ loai: 'so_do', congTrinh: { id: 'TK-1', tenKhach: 'A' }, soDo: sd, thoDo: 'Phú', homNay: '2026-12-15' }));
  ok(nhap.tieuDe === 'Bảng Số Liệu Gốc' && nhap.thoDo === 'Phú' && nhap.tong === null && nhap.sd.dong.length === 3 && nhap.sd.soHinhVe === 2 && nhap.sd.dong[1].rong === 800 && nhap.sd.dong[1].hinhVe, 'bản số đo gốc: số đo nguyên, có cột hình vẽ, tên thợ đo', nhap.sd);
  ok(!J(CTU.soSanh(nhap, nhap)).coKhac, 'so với chính nó: không khác');
  const sd2 = J(DomSoDo.apDung(sd, [{ loai: 'suaTam', tamId: 'p1', doi: { hinhVe: 'Có' }, goc: { hinhVe: '' } }]).soDo);
  ok(sd2.tang[0].tam[0].hinhVe === '1' && J(DomSoDo.nguoc(sd, { loai: 'suaTam', tamId: 'p1', doi: { hinhVe: '1' } }))[0].doi.hinhVe === '', 'bật / tắt hình vẽ là thao tác suaTam, Hoàn tác được');
  const k2 = J(CTU.soSanh(nhap, CTU.anhChup({ loai: 'so_do', congTrinh: { id: 'TK-1' }, soDo: sd2, thoDo: 'Phú' })));
  ok(k2.coKhac && k2.doi.length === 1, 'đổi đánh dấu hình vẽ → số đo gốc khác bản đã xác nhận', k2);
  ok(CTU.thoXem('so_do') && J(CTU.anhChoTho(nhap)).sd.dong.length === 3, 'thợ xem được bản số đo gốc');
  const tt = J(CTU.canhBaoDatKinh({ kq, soDo: sd, dk, kiemSoDo: true, chotSoDo: null }));
  ok(tt.some(c => c.muc === 'canh_bao' && /chưa được xác nhận/.test(c.cau)), 'đặt kính khi số đo chưa xác nhận → Lưu ý');
  ok(J(CTU.canhBaoDatKinh({ kq, soDo: sd, dk, kiemSoDo: true, chotSoDo: Object.assign({ phienBan: 1 }, nhap), khacSoDo: k2 })).some(c => /đã đổi sau lần xác nhận v1/.test(c.cau)), 'số đo đổi sau khi xác nhận → nhờ xác nhận lại');
  // 16/12/2026: số liệu gốc ghi lọt khung hay phủ bì, mài xiết 2 hay 4 cạnh
  const sdK = { tang: [{ id: 'k1', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'q1', rong: 1303, cao: 1720, sl: 1 }] },
    { id: 'k2', ten: 'Tr1', kieuLap: 'phu_bi', tam: [{ id: 'q2', rong: 410, cao: 2350, sl: 1 }, { id: 'q3', rong: 410, cao: 2350, sl: 1, ghiChuNM: 'mài bóng' }] },
    { id: 'k3', ten: 'Khung hèm', kieuLap: 'khung_hem', tam: [{ id: 'q4', rong: 1135, cao: 1815, sl: 1 }] },
    { id: 'k4', ten: 'Riêng', kieuLap: 'tuy_chinh', truRong: 10, truCao: 20, tam: [{ id: 'q5', rong: 600, cao: 400, sl: 1 }] }], phuKien: [], nghiemThu: {} };
  const gk = J(CTU.anhChup({ loai: 'so_do', congTrinh: { id: 'TK-1' }, soDo: sdK, thoDo: 'Phú' })).sd.dong;
  ok(gk.map(d => CTU.chuKieuLap(d)).join('|') === 'Lọt khung|Phủ khung (phủ bì)|Phủ khung (phủ bì)|Khung hèm|Tùy chỉnh trừ 10/20', 'bản số đo gốc có kiểu lắp từng tầng', gk.map(d => CTU.chuKieuLap(d)));
  const xk = gk.map(d => CTU.xietNhaMay(d.kieuLap, d.ghiChu, null));
  ok(xk[0] === null && xk[1].chu === 'Mài xiết 4 cạnh' && xk[2].chu === 'Mài xiết 4 cạnh' && gk[2].ghiChu === 'mài bóng' && xk[3].chu === 'Mài xiết 2 cạnh chiều cao' && xk[3].so === null && xk[4] === null,
    'ghi chú nhà máy: phủ bì mài 4 cạnh, khung hèm mài 2 cạnh (không ghi chiều cao), lọt khung không mài; ghi chú riêng giữ nguyên', xk);
  ok(CTU.chuKieuLap({ kieuLap: 'tuy_chinh' }) === 'Tùy chỉnh' && CTU.chuKieuLap({}) === '', 'bản xác nhận cũ thiếu mức trừ / kiểu lắp: không lỗi');
  const sdK2 = J(DomSoDo.apDung(sdK, [{ loai: 'suaTang', tangId: 'k1', doi: { kieuLap: 'phu_bi' }, goc: { kieuLap: 'lot_khung' } }]).soDo);
  ok(J(CTU.soSanh(J(CTU.anhChup({ loai: 'so_do', congTrinh: { id: 'TK-1' }, soDo: sdK })), J(CTU.anhChup({ loai: 'so_do', congTrinh: { id: 'TK-1' }, soDo: sdK2 })))).coKhac, 'đổi lọt khung → phủ bì: cần xác nhận lại');
  // Thợ đo = người phụ trách bước đi đo
  const ds = [{ ma: 'b01', ten: 'Nhận đơn từ KH, hẹn ngày đi đo', thuTu: 1 }, { ma: 'b02', ten: 'Đi đo và lấy số liệu', thuTu: 2 }];
  const bd = J(DomTienDo.buocDo(ds, null, [{ buoc: 'b02', nguoi: 'Phú, Hải' }]));
  ok(bd.ma === 'b02' && bd.nguoi === 'Phú, Hải', 'thợ đo lấy ở bước "Đi đo và lấy số liệu" (không nhầm bước hẹn ngày đi đo)', bd);
  ok(J(DomTienDo.buocDo([{ ma: 'b02', ten: 'Bước hai', thuTu: 1 }], null, [])).nguoi === '' && DomTienDo.buocDo([{ ma: 'x', ten: 'Khác', thuTu: 1 }], null, []) === null, 'quy trình đổi tên: theo mã b02; không có thì null');
});

phan('15/12/2026 · Máy chủ: xác nhận bản số đo gốc, ghi người xác nhận, quyền', () => {
  const D = moTruong(); gieo(D);
  const goi = (email, lenh, p) => { D.env.email = email; return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const id = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Nhà anh Hùng' }, henDo: '2026-12-10', nguoiDo: 'Phú' }).data.id;
  const id2 = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Nhà chị Mai' } }).data.id;
  ok(/Chưa có số đo/.test(goi('nv@gmail.com', 'xacNhanSoDo', { congTrinh: id }).error), 'chưa có số đo → không xác nhận');
  const r = goi('tho@gmail.com', 'luuSoDo', { id, ops: [{ loai: 'themTang', tang: { id: 't1', ten: 'T1' } }, { loai: 'themTam', tangId: 't1', tam: { id: 'a', rong: 1284, cao: 1823, sl: 1, hinhVe: 'Có' } }] });
  ok(r.ok && r.data.soDo.tang[0].tam[0].hinhVe === '1', 'thợ lưu tấm cần hình vẽ', r);
  goi('nv@gmail.com', 'luuSoDo', { id: id2, ops: [{ loai: 'themTang', tang: { id: 't1', ten: 'T1', tam: [{ id: 'b', rong: 1000, cao: 1000, sl: 1 }] } }] });
  ok(/cần quyền Thợ/.test(goi('xem@gmail.com', 'xacNhanSoDo', { congTrinh: id }).error), 'Xem không xác nhận được');
  ok(/công trình có bước mình phụ trách/.test(goi('tho@gmail.com', 'xacNhanSoDo', { congTrinh: id2 }).error), 'thợ không xác nhận công trình không được giao');
  ok(goi('tho@gmail.com', 'xacNhanSoDo', { congTrinh: id, soDoVersion: 0 }).ma === 'DA_DOI', 'số đo vừa đổi (version khác) → không xác nhận');
  // Xác nhận cả vật tư: vật tư có đơn giá 734.567 (thợ không được thấy trong bản xác nhận).
  D.g('dbThem_')(D.ss, 'VatTu', { id, xacNhan: {}, donVatTu: { dau: { ghiChu: 'giao sáng' }, dong: { KEO: { gia: 734567 } }, them: [] } });
  ok(goi('tho@gmail.com', 'xacNhanSoDo', { congTrinh: id, soDoVersion: r.data.version, vatTuVersion: 0 }).ma === 'DA_DOI', 'vật tư vừa đổi (version khác) → không xác nhận');
  const x = goi('tho@gmail.com', 'xacNhanSoDo', { congTrinh: id, soDoVersion: r.data.version, vatTuVersion: 1 });
  const vtx = x.data && x.data.anhChup.vt;
  ok(vtx && vtx.tong.tam === 1 && vtx.don.some(d => d.key === 'KEO' && d.dat === 1) && vtx.dau.ghiChu === 'giao sáng' && vtx.vatTuVersion === 1, 'bản xác nhận có cả vật tư (đơn, đầu đơn, version)', vtx);
  ok(JSON.stringify(x.data).indexOf('734567') < 0 && vtx.tongTien === undefined && vtx.don.every(d => d.gia === undefined && d.tien === undefined), 'vật tư trong bản xác nhận không có giá');
  ok(JSON.stringify(goi('tho@gmail.com', 'docChungTu', { congTrinh: id }).data).indexOf('734567') < 0, 'thợ đọc chứng từ không thấy giá vật tư');
  ok(x.ok && x.data.ban.phienBan === 1 && x.data.ban.loai === 'so_do' && x.data.ban.chotBoi === 'tho@gmail.com' && x.data.ban.chotTen === 'Phú', 'thợ xác nhận v1, ghi tên thợ', x.data && x.data.ban);
  ok(x.data.anhChup.thoDo === 'Phú' && x.data.anhChup.xacNhan.email === 'tho@gmail.com' && x.data.anhChup.sd.dong[0].hinhVe && x.data.anhChup.sd.dong[0].rong === 1284, 'bản xác nhận có tên thợ đo, số đo, đánh dấu hình vẽ', x.data.anhChup);
  const nk = D.g('dbDocBang_')(D.ss, 'NhatKy').filter(n => n.banGhi === id + ':so_do:v1');
  ok(nk.length === 1 && /xác nhận số đo gốc v1 · Phú/.test(nk[0].ghiChu) && nk[0].boi === 'tho@gmail.com', 'nhật ký ghi ai xác nhận', J(nk));
  ok(JSON.stringify(x.data.anhChup.hinh) === '{}', 'GĐ13e: chưa có hình vẽ → bản xác nhận ghi hình rỗng', x.data.anhChup.hinh);
  // GĐ13e: tải hình vẽ cho tầng T1 rồi xác nhận lại → bản ghi mã hình của tầng.
  D.g('dbThem_')(D.ss, 'TaiLieu', { id: 'TL-hv1', congTrinh: id, fileId: 'f-hv1', ten: 'hinh.jpg', mime: 'image/jpeg', nhom: 'khao_sat', tangId: 't1', trangThai: '' });
  const y = goi('nv@gmail.com', 'xacNhanSoDo', { congTrinh: id });
  ok(y.ok && y.data.anhChup.hinh && y.data.anhChup.hinh.t1 === 'TL-hv1', 'GĐ13e: xác nhận ghi mã hình vẽ từng tầng', y.data && y.data.anhChup.hinh);
  ok(y.ok && y.data.ban.phienBan === 2 && y.data.ban.chotBoi === 'nv@gmail.com', 'nhân viên cũng xác nhận được (v2)', y.error);
  const d = goi('tho@gmail.com', 'docChungTu', { congTrinh: id }).data;
  ok(d.moiNhat.so_do.phienBan === 2 && d.ban.filter(b => b.loai === 'so_do').length === 2, 'thợ thấy lịch sử xác nhận', d.ban);
  // So vật tư đang tính với bản xác nhận: đổi đơn giá không tính là đổi; đổi số lượng (thêm tấm) thì có.
  const VTD = D.g('DomVatTu'), sdNay = goi('nv@gmail.com', 'docSoDo', { id }).data;
  const tinhVT = (soDo, don) => VTD.tatCa({ congTrinh: { id, tenKhach: 'Nhà anh Hùng' }, soDo, truMacDinh: { rong: 15, cao: 15 }, vt: VTD.chuanVT({ xacNhan: {}, don }), vatTuMD: [] });
  ok(VTD.soSanh(vtx, tinhVT(sdNay.soDo, { dau: { ghiChu: 'giao sáng' }, dong: { KEO: { gia: 999 } }, them: [] }), { khongGia: true }).length === 0, 'vật tư chỉ đổi đơn giá → vẫn khớp bản xác nhận');
  const sdThem = JSON.parse(JSON.stringify(sdNay.soDo)); sdThem.tang[0].tam.push({ id: 'z', rong: 1500, cao: 2400, sl: 3 });
  ok(VTD.soSanh(vtx, tinhVT(sdThem, null), { khongGia: true }).some(c => /Keo|Số tấm/.test(c)), 'thêm tấm → vật tư khác bản xác nhận');
  ok(VTD.soSanh(vtx, tinhVT(sdNay.soDo, { dau: { ghiChu: 'giao sáng' }, dong: { KEO: { gia: 734567, dat: 9 } }, them: [] }), { khongGia: true }).some(c => /Keo silicone: SL đặt 1 → 9/.test(c)), 'sửa tay SL đặt keo → vật tư khác bản xác nhận');
  // Công trình rất lớn (300 tấm, 300 kích thước): ảnh chụp quá 2 ô → rút gọn phần vật tư, vẫn xác nhận được.
  const lon = []; for (let i = 0; i < 300; i++) lon.push({ id: 'k' + i, kyHieu: 'T' + (1 + (i % 12)), rong: 600 + (i * 37) % 900, cao: 1200 + (i * 53) % 1300, sl: 1 });
  goi('nv@gmail.com', 'suaThongSo', { id: id2, thayDoi: { mauSonNgoai: 'Không' } }); // có chọn Sơn ngoài mới tính sập (GĐ13d)
  goi('nv@gmail.com', 'luuSoDo', { id: id2, ops: [{ loai: 'themTang', tang: { id: 'g', ten: 'T2', tam: lon } }] });
  const xl = goi('nv@gmail.com', 'xacNhanSoDo', { congTrinh: id2 });
  ok(xl.ok && xl.data.anhChup.vt.rutGon && xl.data.anhChup.vt.don.length > 0 && xl.data.anhChup.sd.dong.length === 301, '300 kích thước khác nhau: vẫn xác nhận, vật tư rút gọn', xl.error || [xl.data.anhChup.vt.rutGon, xl.data.anhChup.vt.don.length, xl.data.anhChup.sd.dong.length]);
  const dk = goi('nv@gmail.com', 'chotChungTu', { congTrinh: id, loai: 'dat_kinh' });
  ok(dk.ok && dk.data.anhChup.dk.dong[0].theoHinh && dk.data.anhChup.dk.dong[0].rong === null && dk.data.anhChup.dk.tongTam === 1, 'đơn đặt kính đã chốt: tấm theo hình vẽ không có số', dk.error || dk.data.anhChup.dk.dong[0]);
});

phan('16/12/2026 · Tấm cần hình vẽ: không ghi mài xiết ở đơn đặt nhà máy và bản số đo gốc', () => {
  const CTU = T.g('DomChungTu'), XN = CTU.xietNhaMay;
  ok(XN('phu_bi', '', null, true) === null && XN('khung_hem', '', 1790, true) === null && XN('phu_bi', '', null, false).chu === 'Mài xiết 4 cạnh', 'xietNhaMay: hình vẽ → không ghi');
  const sd = { tang: [{ id: 'k1', ten: 'Tr1', kieuLap: 'phu_bi', tam: [{ id: 'a', rong: 410, cao: 2350, sl: 1 }, { id: 'b', rong: 410, cao: 2350, sl: 1, hinhVe: '1', ghiChuNM: 'mài bóng' }] },
    { id: 'k2', ten: 'KH', kieuLap: 'khung_hem', tam: [{ id: 'c', rong: 1135, cao: 1815, sl: 1, hinhVe: '1' }, { id: 'd', rong: 1135, cao: 1815, sl: 1 }] }], phuKien: [], nghiemThu: {} };
  const dk = J(CTU.datKinh(DomSoDo.tinh(sd, { truMacDinh: { rong: 15, cao: 15 } }), {})).dong;
  ok(dk[0].xiet.chu === 'Mài xiết 4 cạnh' && dk[1].theoHinh && dk[1].xiet === null && CTU.chuGhiChu(dk[1]) === 'Theo hình vẽ, mài bóng'
    && dk[2].theoHinh && dk[2].xiet === null && CTU.chuGhiChu(dk[2]) === 'Theo hình vẽ' && dk[3].xiet.chu === 'Mài xiết 2 cạnh chiều cao' && dk[3].xiet.so !== null,
    'đơn đặt kính: tấm hình vẽ chỉ ghi "Theo hình vẽ" + ghi chú riêng', dk.map(d => CTU.chuGhiChu(d)));
  const gk = J(CTU.anhChup({ loai: 'so_do', congTrinh: { id: 'TK-1' }, soDo: sd, thoDo: 'Phú' })).sd.dong;
  const xk = gk.map(d => XN(d.kieuLap, d.ghiChu, null, d.hinhVe));
  ok(xk[0].chu === 'Mài xiết 4 cạnh' && xk[1] === null && gk[1].ghiChu === 'mài bóng' && xk[2] === null && xk[3].chu === 'Mài xiết 2 cạnh chiều cao', 'bản số đo gốc: tấm hình vẽ không ghi mài xiết', xk);
  const cu = { loai: 'dat_kinh', dk: { dong: [{ tamId: 'a', theoHinh: true, xiet: { chu: 'Mài xiết 4 cạnh', so: null }, ghiChu: 'x' }, { tamId: 'b', theoHinh: true, xiet: { chu: 'Mài xiết 2 cạnh', so: 1790 } },
    { tamId: 'c', xiet: { chu: 'Mài xiết 4 cạnh', so: null } }] } };
  const nc = J(CTU.nangCapAnh(cu)).dk.dong;
  ok(nc[0].xiet === null && nc[0].ghiChu === 'x' && nc[1].xiet === null && nc[2].xiet.chu === 'Mài xiết 4 cạnh' && cu.dk.dong[0].xiet.chu === 'Mài xiết 4 cạnh',
    'đơn đã chốt: dòng theo hình vẽ bỏ mài xiết khi đọc, không sửa đối tượng gốc', nc);
});

phan('16/12/2026 · Đơn đặt kính đã chốt trước khi đổi chữ: đọc ra "Mài xiết 2 cạnh chiều cao", bảng không bị ghi lại', () => {
  const CTU = T.g('DomChungTu');
  const cu = { loai: 'dat_kinh', dk: { dong: [{ tamId: 'a', xiet: { chu: 'Mài xiết 2 cạnh', so: 1790 }, ghiChu: '' }, { tamId: 'b', xiet: { chu: 'Mài xiết 4 cạnh', so: null } }, { tamId: 'c', xiet: null }], tongTam: 3 } };
  const moi = J(CTU.nangCapAnh(cu));
  ok(moi.dk.dong[0].xiet.chu === 'Mài xiết 2 cạnh chiều cao' && moi.dk.dong[0].xiet.so === 1790 && moi.dk.dong[1].xiet.chu === 'Mài xiết 4 cạnh' && moi.dk.dong[2].xiet === null,
    'khung hèm cũ → chữ mới, giữ chiều cao đặt; phủ khung / không mài giữ nguyên', moi.dk.dong);
  ok(cu.dk.dong[0].xiet.chu === 'Mài xiết 2 cạnh' && CTU.nangCapAnh({ loai: 'bao_gia', bg: {} }).bg && CTU.chuGhiChu(moi.dk.dong[0]) === 'Mài xiết 2 cạnh chiều cao 1.790',
    'không sửa đối tượng gốc; loại khác giữ nguyên');
  const D = moTruong(); gieo(D);
  const goi = (email, lenh, p) => { D.env.email = email; return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const id = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Khách thử', diaChi: 'Hải Phòng' } }).data.id;
  D.g('dbThem_')(D.ss, 'ChungTu', { id: id + ':dat_kinh:v1', congTrinh: id, loai: 'dat_kinh', phienBan: 1, dieuChinh: {}, anhChup: Object.assign({ thongTin: { id }, tieuDe: 'Đơn đặt kính' }, cu), tong: null, chotLuc: '2026-12-14T03:00:00.000Z', chotBoi: 'nv@gmail.com' });
  const b1 = goi('nv@gmail.com', 'docBanChot', { id: id + ':dat_kinh:v1' }), d1 = goi('nv@gmail.com', 'docChungTu', { congTrinh: id });
  ok(b1.ok && b1.data.anhChup.dk.dong[0].xiet.chu === 'Mài xiết 2 cạnh chiều cao' && d1.ok && d1.data.moiNhat.dat_kinh.anhChup.dk.dong[0].xiet.chu === 'Mài xiết 2 cạnh chiều cao',
    'mở bản chốt / tải chứng từ: chữ mới', [b1.loi, d1.loi]);
  const luu = D.g('dbTim_')(D.ss, 'ChungTu', id + ':dat_kinh:v1');
  ok(luu.anhChup.dk.dong[0].xiet.chu === 'Mài xiết 2 cạnh', 'dòng trong bảng ChungTu giữ nguyên (đổi khi đọc)');
});

phan('17/12/2026 · GĐ13c: kiểu lắp từng tấm (mặc định theo tầng)', () => {
  const SD = DomSoDo, CTU = T.g('DomChungTu'), MD = { truMacDinh: { rong: 15, cao: 15 } };
  const sd = { tang: [
    { id: 'a', ten: 'T1', kieuLap: 'lot_khung', truRong: 12, truCao: 12, tam: [
      { id: 'a1', kyHieu: 'T1', rong: 1000, cao: 2000, sl: 1 },
      { id: 'a2', rong: 1000, cao: 2000, sl: 1, kieuLap: 'phu_bi' },
      { id: 'a3', rong: 1000, cao: 2000, sl: 1, kieuLap: 'khung_hem' },
      { id: 'a4', rong: 1000, cao: 2000, sl: 1, kieuLap: 'tuy_chinh', truRong: 5, truCao: 7 },
      { id: 'a5', rong: 1000, cao: 2000, sl: 1, kieuLap: 'tuy_chinh' }] },
    { id: 'b', ten: 'Tr', kieuLap: 'tuy_chinh', truRong: 10, truCao: 20, tam: [
      { id: 'b1', kyHieu: 'Tr', rong: 500, cao: 600, sl: 1 },
      { id: 'b2', rong: 500, cao: 600, sl: 1, kieuLap: 'lot_khung' },
      { id: 'b3', rong: 500, cao: 600, sl: 1, kieuLap: 'bay_ba' }] }], phuKien: [], nghiemThu: {} };
  const kq = SD.tinh(sd, MD), nm = kq.dong.map(d => d.kieuLap + ':' + d.nmRong + 'x' + d.nmCao);
  ok(nm.join() === 'lot_khung:988x1988,phu_bi:1000x2000,khung_hem:1000x1975,tuy_chinh:995x1993,tuy_chinh:988x1988,tuy_chinh:490x580,lot_khung:485x585,tuy_chinh:490x580',
    'mức trừ theo kiểu tấm: phủ khung giữ nguyên, khung hèm cao −25, tùy chỉnh theo tấm rồi theo tầng lọt khung, lọt khung trong tầng tùy chỉnh trừ mặc định, kiểu lạ theo tầng', nm);
  ok(kq.dong.map(d => d.kieuRieng ? 1 : 0).join('') === '01111010' && kq.dong[1].kieuTang === 'lot_khung' && kq.tang.every(t => t.honHop), 'dòng ghi kiểu tầng, tấm khác kiểu, tầng hỗn hợp', kq.dong.map(d => d.kieuRieng));
  const tgMoi = SD.apDung({ tang: [], phuKien: [], nghiemThu: {} }, [{ loai: 'themTang', tang: { id: 'x', ten: 'X', kieuLap: 'bay_ba', tam: [{ id: 'x1', rong: 1, cao: 1, kieuLap: 'bay_ba' }, { id: 'x2', rong: 1, cao: 1, kieuLap: 'khung_hem' }] } }]).soDo.tang[0];
  ok(SD.giaTriO('kieuLap', 'bay_ba') === '' && tgMoi.kieuLap === 'lot_khung' && tgMoi.tam[0].kieuLap === undefined && tgMoi.tam[1].kieuLap === 'khung_hem', 'tấm: kiểu lạ = theo tầng; tầng kiểu lạ = Lọt khung', tgMoi);
  const op = [{ loai: 'suaTam', tamId: 'a2', doi: { kieuLap: '' }, goc: { kieuLap: 'phu_bi' } }], sau = SD.apDung(sd, op).soDo;
  ok(sau.tang[0].tam[1].kieuLap === undefined && SD.tinh(sau, MD).dong[1].nmRong === 988, 'chọn lại kiểu tầng = bỏ kiểu riêng (theo tầng)', sau.tang[0].tam[1]);
  ok(JSON.stringify(SD.apDung(sau, SD.nguocNhom(sd, op)).soDo) === JSON.stringify(SD.chuan(sd)), 'hoàn tác đổi kiểu tấm');
  // Đặt kính: mài xiết theo kiểu từng tấm; cảnh báo kể tấm khác kiểu; nhóm Tr: tấm chọn kiểu riêng không báo
  const dk = CTU.datKinh(kq, {});
  ok(dk.dong.map(d => d.xiet ? d.xiet.chu : '-').join('|') === '-|Mài xiết 4 cạnh|Mài xiết 2 cạnh chiều cao|-|-|-|-|-', 'mài xiết theo kiểu từng tấm', dk.dong.map(d => d.xiet));
  const cb = CTU.canhBaoDatKinh({ kq, soDo: sd, dk, chotBaoGia: { phienBan: 1 } }).map(c => c.cau);
  ok(cb.some(c => /^5 tấm có kiểu lắp riêng khác tầng: T1 Phủ khung/.test(c)), 'cảnh báo đặt kính kể tấm khác kiểu tầng', cb);
  const tr = CTU.kiemTraNhomTr({ tang: [{ id: 'l', kieuLap: 'lot_khung', tam: [{ id: 'm', kyHieu: 'Tr1', rong: 1, cao: 1 }, { id: 'n', kyHieu: 'Tr2', rong: 1, cao: 1, kieuLap: 'lot_khung' }] }] });
  ok(tr.trTru.join() === 'Tr1 (tấm 1)', 'nhóm Tr: tấm đã chọn kiểu riêng thì không báo', tr);
  // Bản số đo gốc: ô Kiểu lắp gộp theo đoạn tấm liền nhau cùng kiểu
  const g = CTU.gopKieuLap(CTU.soDoGoc(kq).dong.slice(0, 5)).map(x => x ? x.chu + '×' + x.gop : '-');
  ok(g.join('|') === 'Lọt khung×1|Phủ khung (phủ bì)×1|Khung hèm×1|Tùy chỉnh trừ 5/7×1|Tùy chỉnh trừ 12/12×1', 'gộp ô kiểu lắp theo đoạn', g);
  ok(CTU.gopKieuLap([{ kieuLap: 'lot_khung' }, { kieuLap: 'lot_khung' }, { kieuLap: 'phu_bi' }]).map(x => x ? x.gop : 0).join() === '2,0,1', 'hai tấm liền cùng kiểu gộp một ô');
  // So bản số đo gốc đã xác nhận: đổi kiểu một tấm là thay đổi
  const k2 = CTU.soSanh({ sd: CTU.soDoGoc(kq) }, { sd: CTU.soDoGoc(SD.tinh(sau, MD)) });
  ok(k2.coKhac && k2.doi.length === 1 && k2.doi[0].moi.tamId === 'a2', 'đổi kiểu lắp một tấm sau khi xác nhận → cần xác nhận lại', k2);
  const sd3 = JSON.parse(JSON.stringify(sd)); sd3.tang[0].tam[3].truRong = 6;
  ok(CTU.soSanh({ sd: CTU.soDoGoc(kq) }, { sd: CTU.soDoGoc(SD.tinh(sd3, MD)) }).coKhac, 'đổi mức trừ tùy chỉnh (in ở cột Kiểu lắp) → cần xác nhận lại');
});

phan('17/12/2026 · GĐ13e: hình vẽ của bản số đo gốc (ghi lúc xác nhận, so khác)', () => {
  const CTU = T.g('DomChungTu');
  const sd = { dong: [{ stt: 1, tangId: 'a', tangTen: 'T1', kyHieu: 'K1', hinhVe: true }, { stt: 2, tangId: 'a', tangTen: 'T1', hinhVe: false },
    { stt: 3, tangId: 'b', tangTen: 'T2', hinhVe: true }, { stt: 4, tangId: 'c', tangTen: 'T3', hinhVe: false }] };
  ok(CTU.tangHinhVe(sd.dong, 'hinhVe').map(t => t.tangId + ':' + t.tam.join('+')).join() === 'a:1,b:3' && CTU.tangHinhVe(sd.dong).length === 0, 'tầng cần hình theo cờ hinhVe (đặt kính vẫn theo theoHinh)');
  const theo = { a: { id: 'H1' }, c: { id: 'H9' } };
  ok(JSON.stringify(CTU.hinhSoDo(sd, theo)) === '{"a":"H1"}', 'chỉ ghi tầng có tấm cần hình vẽ và đã có hình');
  ok(CTU.khacHinh(undefined, sd, theo).length === 0, 'bản xác nhận cũ (chưa ghi hình) → không báo');
  ok(CTU.khacHinh({ a: 'H1' }, sd, theo).length === 0, 'cùng hình → khớp');
  const k1 = CTU.khacHinh({ a: 'H1' }, sd, { a: { id: 'H2' }, b: { id: 'H3' } });
  ok(k1.join('|') === 'Hình vẽ K1: đã thay|Hình vẽ T2: mới thêm', 'thay hình, thêm hình tầng khác', k1);
  ok(CTU.khacHinh({ a: 'H1', b: 'H3' }, sd, { a: { id: 'H1' } }).join() === 'Hình vẽ T2: đã gỡ', 'gỡ hình');
  const sd2 = { dong: sd.dong.map(d => Object.assign({}, d, { hinhVe: d.tangId === 'a' && d.hinhVe })) };
  ok(CTU.khacHinh({ a: 'H1', b: 'H3' }, sd2, { a: { id: 'H1' }, b: { id: 'H3' } }).join() === 'Hình vẽ tầng đã bỏ: không còn tấm cần hình', 'tầng bỏ hết tấm cần hình sau xác nhận → báo');
  // Hình theo tầng: hình mới nhất thắng, bỏ tệp đã xóa / không phải ảnh
  const TL = T.g('DomTaiLieu');
  const ht = TL.hinhTheoTang([{ id: 'x1', tangId: 'a', mime: 'image/jpeg', taoLuc: '2026-12-17T01:00:00Z' }, { id: 'x2', tangId: 'a', mime: 'image/png', taoLuc: '2026-12-17T02:00:00Z' },
    { id: 'x3', tangId: 'b', mime: 'image/jpeg', trangThai: 'da_xoa' }, { id: 'x4', tangId: 'b', mime: 'application/pdf' }]);
  ok(ht.a.id === 'x2' && !ht.b, 'hình của tầng: bản mới nhất, bỏ tệp đã xóa / không phải ảnh');
});

console.log('\n' + (soLoi ? '✗ ' + soLoi + ' lỗi, ' : '✓ 0 lỗi, ') + soDat + ' phép kiểm đạt.');
process.exit(soLoi ? 1 : 0);
