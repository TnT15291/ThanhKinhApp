#!/usr/bin/env node
// Kiểm thử GĐ7 · Vật tư & cắt sập (KE-HOACH.md mục 5: "Đồng HP ra đúng như bộ test hiện có: 44 cây, 22 chai keo, V inox 14").
//  1. Số liệu MS-1.1 trên số đo V3 của Đồng HP.
//  2. So với bộ tính V2 thật (src-v2/loi/VatTu.gs) chạy trên Bảng Chốt Báo Giá cũ: cùng số lọt khung, cùng sơ đồ cắt từng cây, cùng sập + keo.
//     GĐ13d (17/12/2026): loại kính theo kiểu lắp từng tấm, sập / bát / kẹp / V inox theo thông số công trình (không còn mục chọn loại, vai trò).
//  3. Thao tác lưu lựa chọn / đơn: gộp, xung đột, giữ số sửa tay, Hoàn tác.
//  4. Máy chủ: quyền, lưu, chốt (DA_DOI), chi phí vật tư tự động, Thợ không thấy giá, nhật ký.
// Chạy: node kiem-thu/run-vattu.js — phải ra 0 lỗi trước khi build/push (cùng run.js, run-thuchi.js).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { moTruong, gieoMau } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet).slice(0, 600) : '')); } }
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const T = moTruong();
const { DomVatTu: V } = T.g('({ DomVatTu })');
const DATA = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../src-v2/loi/kiem-thu/du-lieu/bao-gia-dong-hp.json'), 'utf8'));
const BG = DATA.rows;

// Số đo V3 của Đồng HP (giống run.js): tầng T1–T7 lọt khung, tầng Phủ bì (Tr1–Tr7, M + 7 tấm không ký hiệu), 2 phụ kiện.
function dongHP() {
  const sd = { tang: [], phuKien: [], nghiemThu: {} };
  let tg = null, n = 0;
  for (let r = 13; r <= 71; r++) {
    const row = BG[r - 1];
    if (r >= 70) { sd.phuKien.push({ id: 'pk' + (r - 69), ten: String(row[2]).trim(), donVi: '', sl: row[5] }); continue; }
    if (r === 13 || (r < 55 && row[1])) { tg = { id: 'tg' + (sd.tang.length + 1), ten: row[1], kieuLap: 'lot_khung', tam: [] }; sd.tang.push(tg); }
    if (r === 55) { tg = { id: 'pb', ten: 'Phủ bì', kieuLap: 'phu_bi', tam: [] }; sd.tang.push(tg); }
    tg.tam.push({ id: 'a' + (++n), kyHieu: row[1], rong: row[2], cao: row[3], sl: row[5] });
  }
  return sd;
}
// Thông số công trình (GĐ13b/13d): Sơn ngoài, Màu sập, Bát / Kẹp định vị / V inox ở Lưu ý.
const CT_HP = { id: 'TK-26-031', tenKhach: 'Đồng Hải Phát', diaChi: 'Số 43, ngõ 548, Nguyễn Văn Cừ', loaiKinh: 'Kính 8.38 trà Thanh Đồng', loaiSap: 'Sập 25mm, Màu sập: Ghi bạc',
  mauSonNgoai: 'Đen mờ', luuY: 'Bát to = 20, Bát nhỏ = 4, Kẹp định vị = 6, T7 có hộp 40 × 40 sơn 3 đoạn' };
// Cùng công trình nhưng sập màu có sẵn (số liệu bàn giao MS-1.1: 44 cây).
const CT_MAU = Object.assign({}, CT_HP, { mauSonNgoai: 'Không' });
const XN = { 'PS:hop 40×40 (son)': 'Đặt theo báo giá' };

phan('Đồng HP trên số đo V3: số liệu bàn giao MS-1.1', () => {
  const r = V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: {} });
  const q = r.q, kq = r.kq;
  ok(q.kinh.length === 57 && q.congM2 === 108.671188, '57 tấm kính, 108,671188 m²', [q.kinh.length, q.congM2]);
  ok(q.vInox === 14 && q.vSpec === 'Vinox cây 3m', 'V inox 14 cây (phụ kiện "Vinox cây 3m")', [q.vInox, q.vSpec]);
  ok(q.boQua.length === 1 && /Sơn sập/.test(q.boQua[0].text), 'Sơn sập là giá bán, không tính vật tư');
  ok(q.phatSinh.length === 1 && q.phatSinh[0].sl === 3 && /Hộp 40/.test(q.phatSinh[0].ten), 'Hộp 40×40 3 đoạn từ Lưu ý');
  ok(kq.dem.lot === 42 && kq.dem.phu === 15 && kq.dem.chua === 0, 'theo kiểu lắp: 42 lọt khung, 15 phủ khung (tầng Phủ bì, cả nhóm M), không còn tấm chờ phân loại', kq.dem);
  ok(kq.pieces.length === 168 && r.plan.total === 253620 && r.plan.lb === 43, '168 đoạn, 253.620 mm, tối thiểu 43 cây', [kq.pieces.length, r.plan.total, r.plan.lb]);
  ok(r.plan.bars.length === 44 && r.tom.cay === 44, '**44 cây sập**', r.plan.bars.length);
  ok(r.plan.bars.every(b => b.pieces.reduce((s, p) => s + p.len, 0) <= 5950), 'mọi cây ≤ 5.950 mm');
  ok(kq.keo === 22 && r.tom.keo === 22, '**22 chai keo** = CEIL(108,671188 / 5)', kq.keo);
  ok(kq.vInox === 14 && r.don.dong.find(d => d.key === 'V_INOX').dat === 14, '**V inox 14** trên đơn (thông số chưa ghi → theo phụ kiện)', kq.vInox);
  ok(kq.kieuSap === 'Màu có sẵn' && kq.mauSap === 'Ghi bạc' && kq.mauKeo === 'Ghi bạc' && !r.chinhThuc && kq.chan.length === 1 && kq.chan[0].key === 'PS:hop 40×40 (son)',
    'Sơn ngoài "Không" → màu có sẵn, màu sập + keo theo ô Màu sập; chỉ còn chờ vật tư phát sinh', kq.chan);
  ok(r.don.dong.find(d => d.key === 'SAP').dat === 44 && r.don.dong.find(d => d.key === 'KEO').dat === 22 && r.don.dong.find(d => d.key === 'SAP').mau === 'Ghi bạc', 'đơn: sập 44 cây màu Ghi bạc, keo 22 chai');
  const r2 = V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: { xacNhan: XN } });
  ok(r2.chinhThuc && r2.kq.chan.length === 0, 'đủ lựa chọn → chính thức', r2.kq.chan);
  const d2 = k => r2.don.dong.find(d => d.key === k);
  ok(r2.tom.batTo === 20 && r2.tom.batNho === 4 && r2.tom.kep === 6 && d2('BAT_TO').dat === 20 && d2('BAT_NHO').dat === 4 && d2('DINH_VI').dat === 6 && d2('DINH_VI').ten === 'Kẹp định vị' && !d2('KEP'),
    'bát to 20, bát nhỏ 4, kẹp định vị 6 chép đúng từ thông số; bỏ dòng "Kẹp thay bát"', r2.don.dong.map(d => d.key + '=' + d.dat));
  ok(r2.kq.items.map(i => i.key).filter(Boolean).join() === 'PS:hop 40×40 (son)', 'mục xác nhận chỉ còn vật tư phát sinh (không còn màu keo, loại kính, vai trò, kiểu sập, màu sập, V inox, kẹp, bát nhỏ)', r2.kq.items.map(i => i.key || i.tieuDe));
  ok(JSON.stringify(V.tomTat(r2, { lanChot: 1 })).length < 45000, 'bản tóm tắt vừa 1 ô', JSON.stringify(V.tomTat(r2)).length);
});

phan('So với bộ tính V2 thật (loi/VatTu.gs) trên Bảng Chốt Báo Giá cũ', () => {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../../src-v2/loi/VatTu.gs'), 'utf8'), ctx, { filename: 'VatTu.gs' });
  const L = vm.runInContext('({ vtPhanTichBaoGia_, vtTinh_, vtToiUuCat_, vtDongDon_ })', ctx);
  const merges = DATA.merges.filter(m => m[1] === 2 && m[3] === 2 && m[0] >= 13).map(m => ({ r: m[0], n: m[2] - m[0] + 1 }));
  const raw = { head: BG.slice(0, 12).map(r => r.map(v => String(v))), vals: BG.slice(12).map(r => r.slice(0, 9)), merges };
  // V2 chọn loại theo nhóm; V3 (GĐ13d) theo kiểu lắp từng tấm. So phần tính giữ nguyên với lựa chọn V2 tương đương:
  // sập màu có sẵn, nhóm M (tầng Phủ bì) là phủ khung. Số cây, sơ đồ cắt, keo không được đổi.
  const xn = { KIEU_SAP: 'Màu có sẵn', 'LOAI:M': 'Phủ khung', MAU_SAP: 'Ghi bạc', KEP: 0 };
  const q2 = L.vtPhanTichBaoGia_(raw), k2 = J(L.vtTinh_(q2, xn)), p2 = J(L.vtToiUuCat_(k2.pieces, 5950, 4000));
  const r = V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: {} }), k3 = J(r.kq), p3 = J(r.plan);
  ok(k2.dem.lot === k3.dem.lot && k2.dem.tr + k2.dem.phu === k3.dem.phu && k2.keo === k3.keo && k2.vInox === k3.vInox, 'cùng số lọt khung / phủ khung, keo, V inox', [k2.dem, k3.dem, k2.keo, k3.keo]);
  const cay = p => p.groups.map(g => [g.ten, g.tu, g.den, g.n, g.mau.map(x => x.kind + x.len).join(' ')].join('|'));
  ok(JSON.stringify(cay(p2)) === JSON.stringify(cay(p3)), 'cùng nhóm cắt (sơ đồ, cây số, số cây)', [cay(p2).slice(0, 3), cay(p3).slice(0, 3)]);
  // Từng cây: đoạn nào của tấm nào. V2 "hàng" 13… = V3 tấm 1… (hàng − 12).
  const tung = (p, lech) => p.bars.map(b => b.pieces.map(x => x.kind + x.len + '@' + (x.row - lech) + '#' + x.idx).join(' ')).join('\n');
  ok(tung(p2, 12) === tung(p3, 0), 'cùng chi tiết từng cây (đoạn → tấm)');
  const don = (k, p, f) => J(f(k, p)).filter(d => /^(SAP|KEO)$/.test(d.key)).map(d => d.key + '=' + d.need + '|' + d.dvt);
  ok(JSON.stringify(don(k2, p2, L.vtDongDon_)) === JSON.stringify(don(k3, p3, V.dongDon)), 'cùng dòng sập, keo', [don(k2, p2, L.vtDongDon_), don(k3, p3, V.dongDon)]);
});

phan('Đọc số đo V3: loại theo kiểu lắp từng tấm, thông số công trình, phụ kiện, tấm thiếu chiều', () => {
  const sd = { tang: [
    { id: 'a', ten: 'Cầu thang', kieuLap: 'lot_khung', tam: [{ id: 'x1', rong: 1000, cao: 2000, sl: 1 }, { id: 'x2', kyHieu: 'K1', rong: 900, cao: 2000, sl: 2, kieuLap: 'phu_bi' },
      { id: 'x3', rong: 900, cao: 1900, sl: 1, kieuLap: 'khung_hem' }, { id: 'x4', rong: 800, cao: 1000, sl: 1, kieuLap: 'tuy_chinh', truRong: 5, truCao: 5 }] },
    { id: 'b', ten: 'Phủ bì', kieuLap: 'phu_bi', tam: [{ id: 'y1', kyHieu: 'Tr1', rong: 600, cao: 450, sl: 1 }, { id: 'y2', kyHieu: 'T5', rong: 1200, cao: 2000, sl: 1, kieuLap: 'lot_khung' }, { id: 'y3', rong: 800, cao: '', sl: 1 }] }],
    phuKien: [{ id: 'p1', ten: 'Tay nắm inox', sl: 4 }, { id: 'p2', ten: 'Công vận chuyển', sl: 1 }, { id: 'p3', ten: 'V inox 3m', sl: '' }], nghiemThu: {} };
  const ctMau = { loaiSap: 'Sập 38mm, Màu sập: Màu ghi', mauSonNgoai: 'không', luuY: 'Bát to = 12, Bát nhỏ = vài cái, V inox = 4\nLắp trước Tết' };
  const r = V.tatCa({ congTrinh: ctMau, soDo: sd, vt: {} });
  const loai = r.q.kinh.map(k => k.tamId + ':' + k.loai).join();
  ok(loai === 'x1:Lọt khung,x2:Phủ khung,x3:Hèm âm,x4:Lọt khung,y1:Phủ khung,y2:Lọt khung', 'loại theo kiểu lắp từng tấm (Tùy chỉnh = lọt khung; Tr trong tầng phủ khung; tấm lọt khung trong tầng Phủ bì)', loai);
  ok(r.kq.dem.lot === 3 && r.kq.dem.phu === 3 && r.kq.dem.hem === 1 && r.kq.pieces.length === 12 && r.kq.pieces.every(p => ['x1', 'x4', 'y2'].indexOf(r.q.kinh.find(k => k.so === p.row).tamId) >= 0),
    'chỉ tấm lọt khung / tùy chỉnh ra đoạn sập (kích thước đo, không trừ)', r.kq.dem);
  ok(r.q.dongLa.length === 1 && r.kq.items.some(i => i.key === 'DONG:y3' && i.tt === 'CHỜ XÁC NHẬN'), 'tấm thiếu cao → mục "Tấm chưa đủ số đo" theo mã tấm');
  ok(r.q.dichVu.length === 1 && r.q.phatSinh.some(p => p.ten === 'Tay nắm inox' && p.sl === 4) && r.q.phatSinh.some(p => p.ten === 'V inox' && p.sl === ''), 'phụ kiện: dịch vụ bỏ qua, tay nắm là phát sinh, V inox thiếu SL', J(r.q.phatSinh));
  const d = k => r.don.dong.find(x => x.key === k);
  ok(r.kq.kieuSap === 'Màu có sẵn' && r.kq.mauSap === 'Màu ghi' && d('SAP').mau === 'Màu ghi' && /^Sập 38mm • Cây 6\.000/.test(d('SAP').quyCach) && r.kq.mauKeo === 'Màu ghi',
    'Sơn ngoài "không" (cách viết cũ) → màu có sẵn; loại + màu sập theo ô; màu keo theo màu sập', [r.kq.kieuSap, r.kq.mauSap, d('SAP').quyCach]);
  ok(d('BAT_TO').dat === 12 && d('BAT_TO').quyCach === 'Theo thông số công trình' && d('BAT_NHO').dat === null && /"vài cái" \(không phải số\)/.test(d('BAT_NHO').quyCach) && d('DINH_VI').dat === null && /Chưa ghi/.test(d('DINH_VI').quyCach),
    'bát to 12; bát nhỏ chữ → để trống, ghi chữ ở quy cách; kẹp định vị trống → để trống', [d('BAT_TO'), d('BAT_NHO'), d('DINH_VI')]);
  ok(d('V_INOX').dat === 4 && r.tom.vInox === 4, 'V inox theo thông số (4) thắng phụ kiện');
  // Sơn ngoài trống: không tính sập, chặn, chỉ chỗ điền; các vật tư khác vẫn ra
  const trong = V.tatCa({ congTrinh: { loaiSap: 'Màu sập: Màu ghi' }, soDo: sd, vt: {} }), dt = k => trong.don.dong.find(x => x.key === k);
  ok(!trong.kq.tinhSap && trong.kq.pieces.length === 0 && trong.tom.cay === null && dt('SAP').dat === null && /chưa chọn Sơn ngoài/.test(dt('SAP').quyCach) && dt('KEO').dat === trong.kq.keo && trong.kq.keo > 0,
    'Sơn ngoài trống → chưa tính sập (dòng sập để trống), keo vẫn tính', [trong.tom.cay, dt('SAP')]);
  ok(trong.kq.chan.some(c => c.ts && /Chưa chọn Sơn ngoài/.test(c.noiDung) && !c.key && /Thông số công trình/.test(c.cach)), 'chặn "Chưa chọn Sơn ngoài", chỉ tới mục Thông số công trình (không chọn ở phần vật tư)', trong.kq.chan);
  const khongMau = V.tatCa({ congTrinh: { mauSonNgoai: 'Không' }, soDo: sd, vt: {} });
  ok(khongMau.kq.tinhSap && khongMau.kq.chan.some(c => c.ts && /Chưa chọn Màu sập/.test(c.noiDung)), 'màu có sẵn mà chưa chọn Màu sập → chặn (vẫn tính số cây)', khongMau.kq.chan);
  const coSon = V.tatCa({ congTrinh: { loaiSap: 'Màu sập: Màu đen', mauSonNgoai: 'CÓ' }, soDo: sd, vt: {} });
  ok(coSon.kq.sonNgoai && coSon.kq.mauSap === 'Màu đen' && !coSon.kq.chan.some(c => c.ts), 'Sơn ngoài "CÓ" chưa ghi màu → sơn theo màu sập', coSon.kq.chan);
  const phuHet = V.tatCa({ congTrinh: {}, soDo: { tang: [{ id: 'p', ten: 'Phủ bì', kieuLap: 'phu_bi', tam: [{ id: 'q', rong: 500, cao: 2000, sl: 2 }] }] }, vt: {} });
  ok(!phuHet.kq.coLot && phuHet.tom.cay === 0 && !phuHet.kq.chan.length && phuHet.don.dong.find(x => x.key === 'SAP').dat === 0, 'toàn phủ khung: không cần sập, không đòi Sơn ngoài', phuHet.kq.chan);
  const rong = V.tatCa({ congTrinh: {}, soDo: null, vt: {} });
  ok(!rong.chinhThuc && rong.tom.tam === 0 && rong.plan.bars.length === 0 && /Chưa có tấm/.test(rong.kq.chan[0].noiDung), 'chưa có số đo: không lỗi, báo chặn');
  const dai = V.tatCa({ congTrinh: { mauSonNgoai: 'Không', loaiSap: 'Màu sập: Màu ghi' }, soDo: { tang: [{ id: 't', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'z', rong: 6100, cao: 2000, sl: 1 }] }] }, vt: {} });
  ok(dai.kq.quaKho.length === 2 && dai.kq.chan.some(c => /dài hơn 5950/.test(c.noiDung)), 'đoạn dài hơn 5.950 mm → chặn, không đưa vào xếp cắt');
});

phan('Thao tác lưu: lựa chọn, đơn sửa tay, dòng tự thêm, xung đột, Hoàn tác', () => {
  const ap = (vt, ops) => J(V.apDung(vt, ops));
  const a = ap(null, [{ loai: 'xn', khoa: 'MAU_KEO', giaTri: 'Trắng' }, { loai: 'xn', khoa: 'KEP', giaTri: ' 5 ' }, { loai: 'xn', khoa: 'XYZ', giaTri: '1' }]);
  ok(a.daAp === 2 && a.vt.xacNhan.MAU_KEO === 'Trắng' && a.vt.xacNhan.KEP === 5 && a.loi.length === 1, 'xác nhận: lưu được (cả khóa cũ KEP), khóa lạ bị bỏ', a);
  ok(V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: a.vt }).kq.mauKeo === 'Ghi bạc', 'lựa chọn màu keo cũ ở Cần xác nhận (MAU_KEO) không dùng nữa: keo theo thông số');
  const keoRieng = V.tatCa({ congTrinh: Object.assign({}, CT_MAU, { mauKeo: 'Màu Trắng' }), soDo: dongHP(), vt: {} });
  ok(keoRieng.kq.mauKeo === 'Màu Trắng' && keoRieng.don.dong.find(d => d.key === 'KEO').mau === 'Màu Trắng' && keoRieng.kq.mauSap === 'Ghi bạc', 'ô Màu keo khác màu sập → đơn ghi keo theo ô, sập vẫn màu sập');
  const b = ap(a.vt, [{ loai: 'xn', khoa: 'MAU_KEO', giaTri: 'Đen', goc: '' }, { loai: 'xn', khoa: 'KEP', giaTri: '', goc: 5 }]);
  ok(b.xungDot.length === 1 && b.xungDot[0].khoa === 'MAU_KEO' && b.vt.xacNhan.MAU_KEO === 'Trắng' && b.vt.xacNhan.KEP === undefined, 'người khác vừa chọn: xung đột, giữ lựa chọn trước; bỏ chọn (trống) gộp được');
  const c = ap(null, [{ loai: 'dong', khoa: 'SAP', truong: 'dat', giaTri: '50' }, { loai: 'dong', khoa: 'SAP', truong: 'gia', giaTri: '85.000' }, { loai: 'dong', khoa: 'KEO', truong: 'ton', giaTri: 2 },
    { loai: 'dau', truong: 'ngay', giaTri: '9/12/2026' }, { loai: 'dau', truong: 'ncc', giaTri: 'Nhôm Việt, Keo Apollo' },
    { loai: 'themDong', dong: { id: 'n1', ten: 'Vít nở', dvt: 'hộp', dat: 2, gia: '120k' } }, { loai: 'dong', khoa: 'LA', truong: 'dat', giaTri: 1 }]);
  ok(c.daAp === 6 && c.vt.don.dong.SAP.dat === 50 && c.vt.don.dong.SAP.gia === 85000 && c.vt.don.dau.ngay === '2026-12-09' && c.vt.don.them[0].gia === 120000 && c.loi.length === 1, 'đơn: SL đặt, giá "85.000"/"120k", ngày, dòng tự thêm; khóa dòng lạ bị bỏ', c);
  const r = V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: c.vt });
  const sap = r.don.dong.find(d => d.key === 'SAP'), keo = r.don.dong.find(d => d.key === 'KEO'), vit = r.don.dong.find(d => d.tay);
  ok(sap.dat === 50 && sap.suaTay && sap.tuTinh === 44 && sap.tien === 4250000, 'giữ SL đặt sửa tay 50 (tự tính 44) + thành tiền 4.250.000', sap);
  ok(keo.dat === 20 && keo.tuTinh === 20 && keo.ton === 2, 'tồn 2 chai → SL đặt tự tính 22 − 2 = 20', keo);
  ok(vit.ten === 'Vít nở' && vit.tien === 240000 && r.don.tong === 4490000 && r.don.thieuGia > 0, 'dòng tự thêm có tiền; tổng đơn chỉ cộng dòng có giá; đếm dòng thiếu giá', [r.don.tong, r.don.thieuGia]);
  const bo = ap(c.vt, [{ loai: 'dong', khoa: 'SAP', truong: 'dat', giaTri: '', goc: 50 }]);
  ok(V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: bo.vt }).don.dong.find(d => d.key === 'SAP').dat === 44, 'xóa ô SL đặt → về số tự tính');
  // Hoàn tác xóa dòng tự thêm
  const xoa = { loai: 'xoaThem', id: 'n1' }, ng = J(V.nguoc(c.vt, xoa));
  const sau = ap(ap(c.vt, [xoa]).vt, ng).vt;
  ok(!ap(c.vt, [xoa]).vt.don.them.length && sau.don.them.length === 1 && sau.don.them[0].gia === 120000, 'xóa dòng tự thêm rồi Hoàn tác lấy lại đủ');
  ok(ap(c.vt, [{ loai: 'themDong', dong: { id: 'n1', ten: 'khác' } }]).daAp === 0, 'gửi lại thêm dòng (mất mạng): không nhân đôi');
  ok(ap(c.vt, [{ loai: 'suaThem', id: 'mat', truong: 'ten', giaTri: 'x' }]).xungDot[0].moTa === 'Dòng này vừa bị người khác xóa.', 'sửa dòng đã bị xóa → báo');
  const ngXn = J(V.nguoc(a.vt, { loai: 'xn', khoa: 'MAU_KEO', giaTri: 'Đen' }));
  ok(ap(ap(a.vt, [{ loai: 'xn', khoa: 'MAU_KEO', giaTri: 'Đen' }]).vt, ngXn).vt.xacNhan.MAU_KEO === 'Trắng', 'Hoàn tác một lựa chọn');
  // So khác biệt với lần chốt
  const r0 = V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: { xacNhan: XN } }), chot = J(V.tomTat(r0, { lanChot: 1 }));
  ok(V.soSanh(chot, r0).length === 0, 'chưa đổi gì → không khác');
  const sd2 = dongHP(); sd2.tang[0].tam.push({ id: 'moi', kyHieu: '', rong: 1284, cao: 1900, sl: 2 });
  const kh = V.soSanh(chot, V.tatCa({ congTrinh: CT_MAU, soDo: sd2, vt: { xacNhan: XN } }));
  ok(kh.some(x => /^Số tấm: 57 → 59/.test(x)) && kh.some(x => /^Cây sập: 44 → 46/.test(x)), 'thêm 2 tấm sau chốt → báo số tấm, cây sập đổi', kh);
  const kh2 = V.soSanh(chot, V.tatCa({ congTrinh: Object.assign({}, CT_MAU, { luuY: 'Bát to = 24, Bát nhỏ = 4, Kẹp định vị = 6' }), soDo: dongHP(), vt: { xacNhan: XN } }));
  ok(kh2.some(x => /^Bát to: 20 → 24/.test(x)), 'đổi Bát to ở thông số sau chốt → báo khác', kh2);
  const sd3 = dongHP(); sd3.tang[0].tam[0].kieuLap = 'phu_bi';
  ok(V.soSanh(chot, V.tatCa({ congTrinh: CT_MAU, soDo: sd3, vt: { xacNhan: XN } })).some(x => /^Cây sập: 44 →/.test(x)), 'đổi một tấm sang Phủ khung sau chốt → số cây sập đổi');
});

phan('Câu 10, 12 (chốt 11/12/2026): phôi sơn ngoài, giá + NCC mặc định', () => {
  // Câu 10: phôi sơn: mỗi đoạn một phôi ≥ đoạn + 10 mm (tròn 10), ≤ 3.000 mm, tối đa 5 loại, ít hao nhất.
  const P = (ls, kind) => ls.map((len, i) => ({ kind: kind || 'N', len, row: i + 1, nhom: 'T1', idx: 0 }));
  const c1 = V.chiaPhoi(P([1000, 1005, 1500, 2000, 2500, 2600, 2990, 2991]));
  ok(c1.quaDai.length === 1 && c1.quaDai[0].len === 2991, 'đoạn 2991 (+10 → 3010 > 3000) không làm phôi được');
  ok(c1.loai.length === 5 && c1.phoi.length === 7 && c1.phoi.every(p => p.len >= p.that + 10 && p.len <= 3000 && p.len % 10 === 0), 'tối đa 5 loại, phôi ≥ đoạn + 10, ≤ 3000, tròn 10 mm', J(c1.loai.map(l => l.len + '×' + l.n)));
  ok(JSON.stringify(c1.loai.map(l => l.len)) === '[1020,1510,2010,2610,3000]' && c1.hao === 7 * 10 + 15 + 100, 'gộp ít hao nhất: 1010+1020 → 1020, 2510+2610 → 2610', [c1.loai.map(l => l.len), c1.hao]);
  ok(V.chiaPhoi(P([1284, 1284, 1823])).loai.map(l => l.len).join() === '1300,1840', 'ít loại hơn 5 thì mỗi chiều dài một loại (1284 → 1300, 1823 → 1840)');
  const rp = V.tatCa({ congTrinh: CT_HP, soDo: dongHP(), vt: { xacNhan: XN } }), ph = rp.kq.phoi;
  ok(rp.kq.sonNgoai && rp.kq.mauSap === 'Đen mờ' && rp.chinhThuc && !rp.kq.chan.length, 'Đồng HP Sơn ngoài "Đen mờ": sơn theo phôi, màu sơn theo ô; đủ → chính thức', rp.kq.chan);
  ok(ph.phoi.length === 168 && ph.loai.length <= 5 && ph.loai.every(l => l.len <= 3000) && rp.kq.pieces.every(p => ph.phoi.some(x => x.row === p.row && x.idx === p.idx && x.len >= p.len + 10)), '168 đoạn → 168 phôi, ≤ 5 loại, mỗi phôi đủ dư', ph.loai.map(l => l.len + '×' + l.n));
  ok(rp.plan.bars.every(b => b.pieces.every(x => x.kind === 'P') && b.pieces.reduce((s, x) => s + x.len, 0) <= 5950) && rp.plan.total === ph.phoi.reduce((s, x) => s + x.len, 0), 'xếp phôi (không phải đoạn thật) vào cây 5.950 mm');
  const son = rp.don.dong.find(d => d.key === 'SON'), sap = rp.don.dong.find(d => d.key === 'SAP');
  ok(sap.dat === rp.plan.bars.length && sap.mau === 'Chưa sơn' && son.dat === rp.plan.bars.length && son.mau === 'Đen mờ' && /168 phôi, \d loại/.test(son.quyCach), 'đơn: sập (chưa sơn) + dòng Sơn sập cùng số cây, quy cách ghi phôi', [sap, son]);
  const tt = V.tomTat(rp, { lanChot: 1 });
  ok(tt.catPhoi.length === ph.loai.length && tt.catPhoi.reduce((s, x) => s + x.n, 0) === 168 && tt.catPhoi.every(x => x.cat.reduce((s, c) => s + c.n, 0) === x.n) && tt.tong.phoi === 168, 'bản chốt có bảng cắt phôi tại công trình (phôi → đoạn)', tt.catPhoi.slice(0, 2));
  ok(V.nhanDoan({ kind: 'P', len: 1300 }) === 'P 1300', 'nhãn phôi "P 1300"');
  // Cột Tầng cạnh cột Nhóm (như file cũ): mỗi cây ghi tầng của các đoạn trên nó.
  const tangTam = new Map(); dongHP().tang.forEach(t => t.tam.forEach(x => tangTam.set(x.id, t.ten)));
  const rm0 = V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: { xacNhan: XN } });
  const dungTang = b => V.tangCay(b) === [...new Set(b.pieces.map(x => tangTam.get(rm0.q.kinh.find(k => k.so === x.row).tamId)))].join(', ');
  ok(rm0.plan.bars.every(b => V.tangCay(b) && /^T\d(, T\d)*$/.test(V.tangCay(b)) && dungTang(b)), 'chi tiết từng cây: cột Tầng (T1–T7) đúng tầng của từng đoạn', rm0.plan.bars.slice(0, 3).map(V.tangCay));
  ok(rp.plan.bars.every(b => /^T\d(, T\d)*$/.test(V.tangCay(b))), 'sơn ngoài: phôi trên mỗi cây cũng ghi tầng', rp.plan.bars.slice(0, 3).map(V.tangCay));
  const dai = V.tatCa({ congTrinh: { mauSonNgoai: 'Đen' }, soDo: { tang: [{ id: 't', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'z', rong: 1000, cao: 3200, sl: 1 }] }] }, vt: {} });
  ok(dai.kq.sonNgoai && dai.kq.phoi.quaDai.length === 2 && dai.kq.chan.some(c => /dài hơn 3000 mm/.test(c.noiDung)) && dai.kq.phoi.phoi.length === 2, 'sơn ngoài: đoạn cao 3200 → chặn (xưởng sơn ≤ 3 m), 2 đoạn ngang vẫn có phôi');

  // Câu 12: giá + nhà cung cấp mặc định từ danh mục Vật tư; ô sửa tay thắng.
  const md = [{ ma: 'SAP', ten: 'Sập nhôm', giaMacDinh: 90000, nhaCungCap: 'Nhôm Việt' }, { ma: 'KEO', ten: 'Keo', giaMacDinh: 65000 },
    { ma: 'm001', ten: 'Hộp 40×40 (sơn)', giaMacDinh: 50000, nhaCungCap: 'Sắt Hùng' }, { ma: 'V_INOX', ten: 'V inox', giaMacDinh: 270000, an: true }];
  const rm = V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: { xacNhan: XN, don: { dong: { KEO: { gia: 60000, ncc: 'Apollo' } }, them: [{ id: 'n1', ten: 'hộp 40×40 (Sơn)', dat: 1 }] } }, vatTuMD: md });
  const d = k => rm.don.dong.find(x => x.key === k);
  ok(d('SAP').gia === 90000 && d('SAP').giaMD && d('SAP').ncc === 'Nhôm Việt' && d('SAP').nccMD && d('SAP').tien === 44 * 90000, 'dòng tự tính: giá + NCC theo danh mục (đánh dấu mặc định)', d('SAP'));
  ok(d('KEO').gia === 60000 && !d('KEO').giaMD && d('KEO').ncc === 'Apollo' && !d('KEO').nccMD, 'ô giá / NCC sửa tay thắng mặc định');
  ok(d('EXTRA:hop 40×40 (son)').gia === 50000 && d('EXTRA:hop 40×40 (son)').ncc === 'Sắt Hùng' && rm.don.dong.find(x => x.tay).gia === 50000, 'dòng phát sinh / tự thêm khớp theo tên (không phân biệt hoa thường, dấu)');
  ok(d('V_INOX').gia === null && !d('V_INOX').giaMD, 'mục danh mục đã ẩn → không dùng');
  ok(V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: { xacNhan: XN } }).don.dong.every(x => x.gia === null && x.ncc === ''), 'không có danh mục → như cũ (trống)');
});

phan('Máy chủ: quyền, lưu, chốt, chi phí vật tư tự động, Thợ không thấy giá', () => {
  const D = moTruong(); gieoMau(D);
  const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const id = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Đồng Hải Phát', loaiSap: CT_MAU.loaiSap, mauSonNgoai: 'Không', luuY: CT_MAU.luuY } }).data.id;
  const sd = dongHP();
  goi('nv@gmail.com', 'luuSoDo', { id, ops: sd.tang.map(t => ({ loai: 'themTang', tang: t })).concat(sd.phuKien.map(p => ({ loai: 'themPK', pk: p }))) });
  // Bước "Đặt vật tư" giao cho thợ Phú để thử vai trò Thợ.
  goi('nv@gmail.com', 'ghiBuoc', { congTrinh: id, buoc: 'b05', thayDoi: { nguoi: 'Phú', trangThai: 'Đang làm' } });
  const d0 = goi('xem@gmail.com', 'docVatTu', { congTrinh: id });
  ok(d0.ok && d0.data.version === 0 && d0.data.ketQua === null && !Object.keys(d0.data.vt.xacNhan).length && d0.data.truMacDinh.rong === 15, 'chưa có dòng VatTu: đọc ra rỗng', d0);
  ok(/cần quyền Nhân viên/.test(goi('xem@gmail.com', 'luuVatTu', { congTrinh: id, ops: [{ loai: 'xn', khoa: 'MAU_KEO', giaTri: 'Đen' }] }).error), 'Xem không lưu được');
  ok(/cần quyền Nhân viên/.test(goi('tho@gmail.com', 'chotVatTu', { congTrinh: id }).error), 'Thợ không chốt được');
  const ops = Object.keys(XN).map(k => ({ loai: 'xn', khoa: k, giaTri: XN[k] }));
  const l1 = goi('nv@gmail.com', 'luuVatTu', { congTrinh: id, ops: ops.concat([{ loai: 'dong', khoa: 'SAP', truong: 'gia', giaTri: 85000 }, { loai: 'dong', khoa: 'KEO', truong: 'gia', giaTri: 65000 }, { loai: 'dau', truong: 'ncc', giaTri: 'Nhôm Việt' }]) });
  ok(l1.ok && l1.data.version === 1 && l1.data.vt.xacNhan['PS:hop 40×40 (son)'] && l1.data.vt.don.dong.SAP.gia === 85000, 'lưu lần đầu tạo dòng VatTu', l1.error || l1.data.version);
  // Hai người: chu đổi vật tư phát sinh với gốc cũ (đang tưởng là trống) → xung đột; ô khác gộp
  const l2 = goi('chu@gmail.com', 'luuVatTu', { congTrinh: id, ops: [{ loai: 'xn', khoa: 'PS:hop 40×40 (son)', giaTri: 'Không đặt', goc: '' }, { loai: 'dau', truong: 'phuTrach', giaTri: 'Tân', goc: '' }] });
  ok(l2.ok && l2.data.xungDot.length === 1 && l2.data.vt.xacNhan['PS:hop 40×40 (son)'] === 'Đặt theo báo giá' && l2.data.vt.don.dau.phuTrach === 'Tân' && l2.data.version === 2, 'hai người: khác ô gộp, cùng ô báo xung đột', l2.data);
  ok(goi('nv@gmail.com', 'luuVatTu', { congTrinh: id, ops: [{ loai: 'xn', khoa: 'PS:hop 40×40 (son)', giaTri: 'Đặt theo báo giá' }] }).data.khongDoi, 'không đổi gì → không ghi');
  ok(/không hợp lệ/.test(goi('nv@gmail.com', 'luuVatTu', { congTrinh: id, ops: [{ loai: 'xn', khoa: 'BAY', giaTri: 1 }] }).error), 'chỉ có thao tác sai → báo lỗi');
  const sdv = goi('nv@gmail.com', 'docSoDo', { id }).data.version;
  ok(goi('nv@gmail.com', 'chotVatTu', { congTrinh: id, soDoVersion: sdv, version: 1 }).ma === 'DA_DOI', 'version vật tư cũ → DA_DOI');
  ok(goi('nv@gmail.com', 'chotVatTu', { congTrinh: id, soDoVersion: sdv - 1, version: 2 }).ma === 'DA_DOI', 'số đo đã đổi → DA_DOI');
  const c1 = goi('nv@gmail.com', 'chotVatTu', { congTrinh: id, soDoVersion: sdv, version: 2 });
  ok(c1.ok && c1.data.ketQua.lanChot === 1 && c1.data.ketQua.chinhThuc && c1.data.ketQua.tong.cay === 44 && c1.data.ketQua.tong.keo === 22 && c1.data.ketQua.tong.batTo === 20, 'chốt lần 1: chính thức, 44 cây, 22 keo, bát to 20', c1.error || c1.data.ketQua.tong);
  const tien = 44 * 85000 + 22 * 65000;
  const cp = J(D.g('dbTim_')(D.ss, 'ChiPhi', id + ':vat_tu'));
  ok(c1.data.ketQua.tongTien === tien && cp && cp.loai === 'vat_tu' && cp.soTien === tien && cp.tuDong === true && cp.nhaCungCap === 'Nhôm Việt', 'chi phí vật tư tự động = tổng tiền đơn', cp);
  const tc = goi('nv@gmail.com', 'docThuChi', { congTrinh: id }).data;
  ok(tc.chiPhi.some(x => x.id === id + ':vat_tu' && x.soTien === tien), 'Thu chi thấy dòng chi phí vật tư');
  ok(/tự động từ Đặt kính\/Vật tư/.test(goi('nv@gmail.com', 'xoaPhieu', { bang: 'ChiPhi', id: id + ':vat_tu' }).error), 'chi phí tự động không xóa tay được');
  // Thợ: đọc được (sơ đồ cắt) nhưng không có giá
  const th = goi('tho@gmail.com', 'docVatTu', { congTrinh: id });
  ok(th.ok && th.data.anGia && th.data.vt.don.dong.SAP.gia === undefined && th.data.ketQua.tongTien === undefined && th.data.ketQua.don.every(d => d.gia === undefined && d.tien === undefined) && th.data.ketQua.cat.length > 0, 'Thợ thấy sơ đồ cắt, không thấy giá', th.data && th.data.ketQua.don[0]);
  // Đơn đổi sau chốt; chi phí đã sửa tay không bị ghi đè
  goi('nv@gmail.com', 'luuVatTu', { congTrinh: id, ops: [{ loai: 'dong', khoa: 'SAP', truong: 'dat', giaTri: 50 }] });
  D.g('dbGhi_')(D.ss, 'ChiPhi', id + ':vat_tu', { soTien: 1, tuDong: false }, {}, 'sửa tay');
  const c2 = goi('nv@gmail.com', 'chotVatTu', { congTrinh: id });
  ok(c2.ok && c2.data.ketQua.lanChot === 2 && c2.data.ketQua.don.find(d => d.key === 'SAP').dat === 50 && J(D.g('dbTim_')(D.ss, 'ChiPhi', id + ':vat_tu')).soTien === 1, 'chốt lần 2 giữ SL sửa tay; chi phí đã sửa tay không bị ghi đè');
  const d2 = goi('xem@gmail.com', 'docVatTu', { congTrinh: id }).data;
  ok(d2.ketQua.lanChot === 2 && d2.tinhLuc && d2.congTy && 'ten' in d2.congTy && d2.congTrinh.id === id, 'đọc lại: lần chốt mới nhất, công ty in');
  const nk = J(D.g('dbDocBang_')(D.ss, 'NhatKy')).filter(r => r.bang === 'VatTu');
  ok(nk.length === 5 && nk.some(r => r.ghiChu === 'chốt đơn vật tư lần 2') && nk.every(r => JSON.stringify(r.sau || '').length < 8000), 'nhật ký: lưu + chốt, nội dung gọn', nk.map(r => r.ghiChu));
  // Công trình mới chưa có số đo: chốt báo lỗi; dự thảo vẫn chốt được
  const id2 = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Chưa đo' } }).data.id;
  ok(/Chưa có số đo kính/.test(goi('nv@gmail.com', 'chotVatTu', { congTrinh: id2 }).error), 'chưa có số đo → không chốt');
  const id3 = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Dự thảo', loaiSap: 'Sập sơn tĩnh điện' } }).data.id;
  goi('nv@gmail.com', 'luuSoDo', { id: id3, ops: [{ loai: 'themTang', tang: { id: 't1', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'q', rong: 1200, cao: 2000, sl: 2 }] } }] });
  const c3 = goi('nv@gmail.com', 'chotVatTu', { congTrinh: id3 });
  ok(c3.ok && !c3.data.ketQua.chinhThuc && c3.data.ketQua.chanDs.some(c => /Chưa chọn Sơn ngoài/.test(c.noiDung)) && c3.data.chiPhi.soTien === null && /dự thảo/.test(c3.data.chiPhi.ghiChu),
    'chưa chọn Sơn ngoài → chốt dự thảo, chi phí "chưa xác định"', c3.data && c3.data.chiPhi);
  ok(goi('nv@gmail.com', 'docVatTu', { congTrinh: 'TK-99-999' }).data.khongThay, 'công trình không có');
  // Câu 10 + 12: chọn màu sơn → chính thức theo phôi; giá + NCC mặc định từ danh mục Vật tư vào đơn chốt và chi phí.
  goi('chu@gmail.com', 'luuDanhMuc', { loai: 'vat_tu', ma: 'SAP', du: { ten: 'Sập nhôm', giaMacDinh: 90000, nhaCungCap: 'Nhôm Việt' } });
  goi('chu@gmail.com', 'luuDanhMuc', { loai: 'vat_tu', ma: 'SON', du: { ten: 'Sơn sập', giaMacDinh: 120000, nhaCungCap: 'Sơn Hà Đông' } });
  goi('chu@gmail.com', 'luuDanhMuc', { loai: 'vat_tu', ma: 'KEO', du: { ten: 'Keo', giaMacDinh: 65000 } });
  const v3 = goi('nv@gmail.com', 'docVatTu', { congTrinh: id3 }).data;
  // Chọn Sơn ngoài ở form thông số đầu Số đo (lệnh suaThongSo) → vật tư tính lại theo phôi.
  ok(goi('nv@gmail.com', 'suaThongSo', { id: id3, thayDoi: { mauSonNgoai: 'Đen' } }).ok, 'chọn Sơn ngoài "Đen" ở thông số');
  const c4 = goi('nv@gmail.com', 'chotVatTu', { congTrinh: id3 }), k4 = c4.data && c4.data.ketQua;
  const dd = k => k4.don.find(x => x.key === k);
  ok(c4.ok && k4.chinhThuc && k4.sonNgoai && k4.mauSap === 'Đen' && k4.tong.phoi === 8 && k4.catPhoi.length === 2 && k4.catPhoi.map(x => x.len + '×' + x.n).join() === '1210×4,2010×4' && dd('SAP').gia === 90000 && dd('SAP').ncc === 'Nhôm Việt' && dd('SON').gia === 120000 && dd('KEO').gia === 65000,
    'chốt: sơn ngoài theo phôi (2 loại: 1210, 2010) + giá / NCC mặc định', c4.error || [k4.tong, k4.catPhoi, k4.don.slice(0, 3)]);
  ok(k4.tongTien === dd('SAP').dat * 90000 + dd('SON').dat * 120000 + dd('KEO').dat * 65000 && c4.data.chiPhi.soTien === k4.tongTien, 'tổng tiền đơn + chi phí vật tư theo giá mặc định', [k4.tongTien, c4.data.chiPhi]);
  ok(v3 && goi('tho@gmail.com', 'docVatTu', { congTrinh: id3 }).data.ketQua.don.every(x => x.gia === undefined), 'Thợ vẫn không thấy giá');
});

console.log('\n' + (soLoi ? '✗ ' + soLoi + ' lỗi, ' : '✓ 0 lỗi, ') + soDat + ' phép kiểm đạt.');
process.exit(soLoi ? 1 : 0);
