#!/usr/bin/env node
// Kiểm thử GĐ7 · Vật tư & cắt sập (KE-HOACH.md mục 5: "Đồng HP ra đúng như bộ test hiện có: 44 cây, 22 chai keo, V inox 14").
//  1. Số liệu MS-1.1 trên số đo V3 của Đồng HP.
//  2. So với bộ tính V2 thật (src-v2/loi/VatTu.gs) chạy trên Bảng Chốt Báo Giá cũ: cùng phân loại, cùng mục xác nhận, cùng sơ đồ cắt từng cây, cùng đơn.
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
const { DomVatTu: V, DomSoDo } = T.g('({ DomVatTu, DomSoDo })');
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
const CT_HP = { id: 'TK-26-031', tenKhach: 'Đồng Hải Phát', diaChi: 'Số 43, ngõ 548, Nguyễn Văn Cừ', loaiKinh: 'Kính 8.38 trà Thanh Đồng', loaiSap: 'Sập màu ghi bạc (sơn)', luuY: ' T7 có hộp 40 × 40 sơn 3 đoạn' };
// Cùng công trình nhưng sập màu có sẵn (số liệu bàn giao MS-1.1: 44 cây).
const CT_MAU = Object.assign({}, CT_HP, { loaiSap: 'Sập màu ghi bạc' });
// Lựa chọn giống run-vattu.js của V2.
const XN = { 'LOAI:M': 'Bỏ qua (không tính vật tư)', KEP: 0, KIEU_SAP: 'Màu có sẵn', MAU_SAP: 'Ghi bạc' };
for (let k = 1; k <= 7; k++) XN['VAI:Tr' + k + '#1'] = k % 2 ? 'Sườn' : 'Trán';
XN['PS:hop 40×40 (son)'] = 'Đặt theo báo giá';

phan('Đồng HP trên số đo V3: số liệu bàn giao MS-1.1', () => {
  const r = V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: {} });
  const q = r.q, kq = r.kq;
  ok(q.kinh.length === 57 && q.congM2 === 108.671188, '57 tấm kính, 108,671188 m²', [q.kinh.length, q.congM2]);
  ok(q.vInox === 14 && q.vSpec === 'Vinox cây 3m', 'V inox 14 cây (phụ kiện "Vinox cây 3m")', [q.vInox, q.vSpec]);
  ok(q.boQua.length === 1 && /Sơn sập/.test(q.boQua[0].text), 'Sơn sập là giá bán, không tính vật tư');
  ok(q.phatSinh.length === 1 && q.phatSinh[0].sl === 3 && /Hộp 40/.test(q.phatSinh[0].ten), 'Hộp 40×40 3 đoạn từ Lưu ý');
  ok(kq.dem.lot === 42 && kq.dem.tr === 7 && kq.dem.chua === 8, '42 lọt khung / 7 mặt trước / 8 chưa phân loại (M)', kq.dem);
  ok(kq.pieces.length === 168 && r.plan.total === 253620 && r.plan.lb === 43, '168 đoạn, 253.620 mm, tối thiểu 43 cây', [kq.pieces.length, r.plan.total, r.plan.lb]);
  ok(r.plan.bars.length === 44 && r.tom.cay === 44, '**44 cây sập**', r.plan.bars.length);
  ok(r.plan.bars.every(b => b.pieces.reduce((s, p) => s + p.len, 0) <= 5950), 'mọi cây ≤ 5.950 mm');
  ok(kq.keo === 22 && r.tom.keo === 22, '**22 chai keo** = CEIL(108,671188 / 5)', kq.keo);
  ok(kq.vInox === 14 && r.don.dong.find(d => d.key === 'V_INOX').dat === 14, '**V inox 14** trên đơn', kq.vInox);
  ok(!kq.chan.some(c => /MS-04/.test(c.noiDung)) && !r.chinhThuc && kq.kieuSap === 'Màu có sẵn', 'sập màu có sẵn: không chặn MS-04; còn mục chờ → dự thảo');
  ok(r.don.dong.find(d => d.key === 'SAP').dat === 44 && r.don.dong.find(d => d.key === 'KEO').dat === 22, 'đơn: sập 44 cây, keo 22 chai');
  const r2 = V.tatCa({ congTrinh: CT_HP, soDo: dongHP(), vt: { xacNhan: XN } });
  ok(r2.chinhThuc && r2.kq.chan.length === 0, 'đủ lựa chọn → chính thức', r2.kq.chan);
  ok(r2.tom.cay === 44 && r2.tom.keo === 21 && r2.tom.batTo === 20 && r2.tom.viTri === 20 && r2.tom.kep === 0, 'nhóm M bỏ qua → keo 21; bát: 4 tấm Sườn × 2 + 3 tấm Trán (cao 1475 > 500) × 4 = 20', [r2.tom.keo, r2.tom.batTo, r2.tom.viTri]);
  ok(JSON.stringify(V.tomTat(r2, { lanChot: 1 })).length < 45000, 'bản tóm tắt vừa 1 ô', JSON.stringify(V.tomTat(r2)).length);
});

phan('So với bộ tính V2 thật (loi/VatTu.gs) trên Bảng Chốt Báo Giá cũ', () => {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../../src-v2/loi/VatTu.gs'), 'utf8'), ctx, { filename: 'VatTu.gs' });
  const L = vm.runInContext('({ vtPhanTichBaoGia_, vtTinh_, vtToiUuCat_, vtDongDon_ })', ctx);
  const merges = DATA.merges.filter(m => m[1] === 2 && m[3] === 2 && m[0] >= 13).map(m => ({ r: m[0], n: m[2] - m[0] + 1 }));
  const raw = { head: BG.slice(0, 12).map(r => r.map(v => String(v))), vals: BG.slice(12).map(r => r.slice(0, 9)), merges };
  // V2 chặn sơn ngoài (MS-04) và không đoán vai trò tấm mặt trước; V3 (câu 10, 11 chốt 11/12/2026) thì có. So phần giữ nguyên:
  // "chưa chọn" chỉ chọn sập màu có sẵn; mục vai trò (VAI:) so riêng ở phần "Câu 10–12".
  for (const xn of [{ KIEU_SAP: 'Màu có sẵn' }, XN]) {
    const ten = Object.keys(xn).length > 1 ? 'có lựa chọn' : 'chưa chọn';
    const q2 = L.vtPhanTichBaoGia_(raw), k2 = J(L.vtTinh_(q2, xn)), p2 = J(L.vtToiUuCat_(k2.pieces, 5950, 4000));
    const r = V.tatCa({ congTrinh: CT_HP, soDo: dongHP(), vt: { xacNhan: xn } }), k3 = J(r.kq), p3 = J(r.plan);
    ok(JSON.stringify(k2.dem) === JSON.stringify(k3.dem) && k2.keo === k3.keo && k2.vInox === k3.vInox && k2.batTo === k3.batTo && k2.kep === k3.kep, ten + ': cùng phân loại, keo, V inox, bát', [k2.dem, k3.dem, k2.keo, k3.keo]);
    const muc = k => k.items.filter(i => i.key && !/^VAI:/.test(i.key)).map(i => [i.key, String(i.deXuat), String(i.dung), i.tt].join('|'));
    ok(JSON.stringify(muc(k2)) === JSON.stringify(muc(k3)), ten + ': cùng mục xác nhận (khóa, đề xuất, đang dùng, trạng thái)', [muc(k2).filter(x => muc(k3).indexOf(x) < 0), muc(k3).filter(x => muc(k2).indexOf(x) < 0)]);
    const chan = k => k.chan.filter(c => !/^Vai trò tấm/.test(c.noiDung)).length;
    ok(chan(k2) === chan(k3), ten + ': cùng số mục chặn (trừ vai trò tấm mặt trước)', [chan(k2), chan(k3)]);
    const cay = p => p.groups.map(g => [g.ten, g.tu, g.den, g.n, g.mau.map(x => x.kind + x.len).join(' ')].join('|'));
    ok(JSON.stringify(cay(p2)) === JSON.stringify(cay(p3)), ten + ': cùng nhóm cắt (sơ đồ, cây số, số cây)', [cay(p2).slice(0, 3), cay(p3).slice(0, 3)]);
    // Từng cây: đoạn nào của tấm nào. V2 "hàng" 13… = V3 tấm 1… (hàng − 12).
    const tung = (p, lech) => p.bars.map(b => b.pieces.map(x => x.kind + x.len + '@' + (x.row - lech) + '#' + x.idx).join(' ')).join('\n');
    ok(tung(p2, 12) === tung(p3, 0), ten + ': cùng chi tiết từng cây (đoạn → tấm)');
    const don = (k, p, f) => J(f(k, p)).map(d => d.key + '=' + d.need);
    ok(JSON.stringify(don(k2, p2, L.vtDongDon_)) === JSON.stringify(don(k3, p3, V.dongDon)), ten + ': cùng các dòng đơn tự tính', [don(k2, p2, L.vtDongDon_), don(k3, p3, V.dongDon)]);
  }
});

phan('Đọc số đo V3: nhóm ký hiệu, phụ kiện, tấm thiếu chiều, đề xuất theo kiểu lắp', () => {
  const sd = { tang: [
    { id: 'a', ten: 'Cầu thang', kieuLap: 'lot_khung', tam: [{ id: 'x1', rong: 1000, cao: 2000, sl: 1 }, { id: 'x2', kyHieu: 'K1', rong: 900, cao: 2000, sl: 2 }, { id: 'x3', rong: 900, cao: 1900, sl: 1 }] },
    { id: 'b', ten: 'Phủ bì', kieuLap: 'phu_bi', tam: [{ id: 'y1', kyHieu: 'Tr1', rong: 600, cao: 450, sl: 1 }, { id: 'y2', kyHieu: 'Phủ bì 1', rong: 1200, cao: 2000, sl: 1 }, { id: 'y3', rong: 800, cao: '', sl: 1 }] }],
    phuKien: [{ id: 'p1', ten: 'Tay nắm inox', sl: 4 }, { id: 'p2', ten: 'Công vận chuyển', sl: 1 }, { id: 'p3', ten: 'V inox 3m', sl: '' }], nghiemThu: {} };
  const r = V.tatCa({ congTrinh: { loaiSap: 'Màu ghi' }, soDo: sd, vt: {} });
  const nhom = J(r.kq.nhom).map(g => g.ten + ':' + g.loai + ':' + g.sl);
  ok(JSON.stringify(nhom) === JSON.stringify(['Cầu thang:Lọt khung:1', 'K1:Lọt khung:3', 'Tr1:Mặt trước (Tr):1', 'Phủ bì 1:Phủ khung:1']), 'tấm không ký hiệu theo tên tầng rồi theo tấm trước; tầng lọt khung → đề xuất lọt khung', nhom);
  ok(r.q.dongLa.length === 1 && r.kq.items.some(i => i.key === 'DONG:y3' && i.tt === 'CHỜ XÁC NHẬN'), 'tấm thiếu cao → mục "Tấm chưa đủ số đo" theo mã tấm');
  ok(r.q.dichVu.length === 1 && r.q.phatSinh.some(p => p.ten === 'Tay nắm inox' && p.sl === 4) && r.q.phatSinh.some(p => p.ten === 'V inox' && p.sl === ''), 'phụ kiện: dịch vụ bỏ qua, tay nắm là phát sinh, V inox thiếu SL', J(r.q.phatSinh));
  ok(r.kq.kieuSap === 'Màu có sẵn' && r.kq.mauSap === 'Ghi', '"Màu ghi" → màu có sẵn, màu Ghi');
  const hem = V.tatCa({ congTrinh: { loaiSap: 'Khung hèm' }, soDo: sd, vt: {} });
  ok(hem.kq.nhom[0].loai === 'Hèm âm' && hem.kq.nhom[1].loai === 'Hèm âm', 'Loại sập "Khung hèm" → nhóm T/lọt khung đề xuất hèm âm');
  const phu3 = V.tatCa({ congTrinh: { loaiSap: 'Khung hèm', luuY: 'Toàn bộ phủ khung 3 mặt' }, soDo: sd, vt: {} });
  ok(phu3.kq.nhom[0].loai === 'Phủ khung', 'phủ khung 3 mặt thắng hèm (MS-01)');
  const rong = V.tatCa({ congTrinh: {}, soDo: null, vt: {} });
  ok(!rong.chinhThuc && rong.tom.tam === 0 && rong.plan.bars.length === 0 && /Chưa có tấm/.test(rong.kq.chan[0].noiDung), 'chưa có số đo: không lỗi, báo chặn');
  const dai = V.tatCa({ congTrinh: {}, soDo: { tang: [{ id: 't', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'z', rong: 6100, cao: 2000, sl: 1 }] }] }, vt: {} });
  ok(dai.kq.quaKho.length === 2 && dai.kq.chan.some(c => /dài hơn 5950/.test(c.noiDung)), 'đoạn dài hơn 5.950 mm → chặn, không đưa vào xếp cắt');
});

phan('Thao tác lưu: lựa chọn, đơn sửa tay, dòng tự thêm, xung đột, Hoàn tác', () => {
  const ap = (vt, ops) => J(V.apDung(vt, ops));
  const a = ap(null, [{ loai: 'xn', khoa: 'LOAI:M', giaTri: 'Bỏ qua (không tính vật tư)' }, { loai: 'xn', khoa: 'KEP', giaTri: ' 5 ' }, { loai: 'xn', khoa: 'XYZ', giaTri: '1' }]);
  ok(a.daAp === 2 && a.vt.xacNhan['LOAI:M'] && a.vt.xacNhan.KEP === 5 && a.loi.length === 1, 'xác nhận: số kẹp đọc thành số, khóa lạ bị bỏ', a);
  ok(ap(a.vt, [{ loai: 'xn', khoa: 'KEP', giaTri: 'abc' }]).vt.xacNhan.KEP === 'abc', 'số kẹp gõ chữ: giữ để báo "SAI"');
  ok(V.tinh(V.docDuLieu({ congTrinh: CT_HP, soDo: dongHP() }), { KEP: 'abc' }).items.find(i => i.key === 'KEP').tt === 'SAI: nhập số nguyên ≥ 0', 'tinh() báo SAI cho số kẹp chữ');
  const b = ap(a.vt, [{ loai: 'xn', khoa: 'LOAI:M', giaTri: 'Lọt khung', goc: '' }, { loai: 'xn', khoa: 'KEP', giaTri: '', goc: 5 }]);
  ok(b.xungDot.length === 1 && b.xungDot[0].khoa === 'LOAI:M' && b.vt.xacNhan['LOAI:M'] === 'Bỏ qua (không tính vật tư)' && b.vt.xacNhan.KEP === undefined, 'người khác vừa chọn: xung đột, giữ lựa chọn trước; bỏ chọn (trống) gộp được');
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
  const ngXn = J(V.nguoc(a.vt, { loai: 'xn', khoa: 'KEP', giaTri: 7 }));
  ok(ap(ap(a.vt, [{ loai: 'xn', khoa: 'KEP', giaTri: 7 }]).vt, ngXn).vt.xacNhan.KEP === 5, 'Hoàn tác một lựa chọn');
  // So khác biệt với lần chốt
  const r0 = V.tatCa({ congTrinh: CT_HP, soDo: dongHP(), vt: { xacNhan: XN } }), chot = J(V.tomTat(r0, { lanChot: 1 }));
  ok(V.soSanh(chot, r0).length === 0, 'chưa đổi gì → không khác');
  const sd2 = dongHP(); sd2.tang[0].tam.push({ id: 'moi', kyHieu: '', rong: 1284, cao: 1900, sl: 2 });
  const kh = V.soSanh(chot, V.tatCa({ congTrinh: CT_HP, soDo: sd2, vt: { xacNhan: XN } }));
  ok(kh.some(x => /^Số tấm: 57 → 59/.test(x)) && kh.some(x => /^Cây sập: 44 → 46/.test(x)), 'thêm 2 tấm sau chốt → báo số tấm, cây sập đổi', kh);
});

phan('Câu 10–12 (chốt 11/12/2026): vai trò trán/sườn, phôi sơn ngoài, giá + NCC mặc định', () => {
  // Câu 11: mặt sau = rộng không lặp ≥ 4 lần trong tầng lọt khung (Đồng HP: cạnh 1284 × 4, mặt sau 1234).
  const r0 = V.tatCa({ congTrinh: CT_MAU, soDo: dongHP(), vt: {} });
  ok(JSON.stringify(V.rongMatSau(r0.kq.nhom.filter(g => g.loai === 'Lọt khung').map(g => g.rows))) === '[1234]', 'Đồng HP: mặt sau rộng 1234');
  const vai = (R, C, sau) => V.doanVai(R, C, sau).vai;
  ok(vai(466, 2300, [1234]) === 'Sườn' && vai(250, 2001, []) === 'Sườn' && vai(800, 2500, [1234]) === 'Sườn', 'sườn: rộng 250–800, cao > 2000');
  ok(vai(1300, 1475, [1234]) === 'Trán' && vai(1234, 400, [1234]) === 'Trán' && vai(1100, 900, [1234]) === 'Trán', 'trán: rộng ≈ mặt sau (≤ 10 %), cao ≤ 2000');
  ok(vai(600, 1475, [1234]) === '' && vai(1300, 2100, [1234]) === '' && vai(900, 2000, [1234]) === '', 'không khớp quy ước → chờ người chọn');
  ok(vai(900, 800, []) === 'Trán' && vai(900, 1300, []) === '' && vai(600, 800, [1234]) === '', 'theo chiều cao: trán = cao 300–1200 và rộng > 800 (tấm hẹp để người chọn)');
  const muc = r0.kq.items.filter(i => /^VAI:/.test(i.key || ''));
  ok(muc.length === 7 && muc[0].deXuat === 'Trán' && muc[0].tt === 'OK' && /tự đoán: Trán \(rộng ≈ mặt sau 1234\)/.test(muc[0].chiTiet) && muc.slice(1).every(i => i.deXuat === '' && i.tt === 'CHỜ XÁC NHẬN'),
    'Đồng HP: Tr1 1300×1475 tự đoán Trán; Tr2–Tr7 (rộng 280–740, cao 1475) chờ chọn', muc.map(i => i.key + ':' + i.deXuat + ':' + i.tt));
  const suon = { tang: [{ id: 'a', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'a1', rong: 1200, cao: 1800, sl: 4 }, { id: 'a2', rong: 1100, cao: 1800, sl: 2 }] },
    { id: 'b', ten: 'Phủ bì', kieuLap: 'phu_bi', tam: [{ id: 'b1', kyHieu: 'Tr1', rong: 1120, cao: 600, sl: 1 }, { id: 'b2', rong: 500, cao: 2300, sl: 2 }] }] };
  const xnS = { KEP: 0, V_OPT: 'Mài góc (không V)' };
  const rs = V.tatCa({ congTrinh: { loaiSap: 'Màu ghi' }, soDo: suon, vt: { xacNhan: xnS } });
  ok(rs.kq.items.filter(i => /^VAI:/.test(i.key || '')).map(i => i.dung).join(',') === 'Trán,Sườn', 'mặt sau 1100 → tấm 1120×600 là Trán; 500×2300 là Sườn');
  ok(rs.tom.batTo === 8 && rs.chinhThuc, 'trán cao 600 → 4 bát, 2 tấm sườn × 2 = 4 → 8 bát; không cần chọn tay → chính thức', [rs.tom.batTo, rs.kq.chan]);
  ok(V.tatCa({ congTrinh: { loaiSap: 'Màu ghi' }, soDo: suon, vt: { xacNhan: Object.assign({ 'VAI:Tr1#2': 'Trán' }, xnS) } }).tom.batTo === 12, 'người chọn khác đề xuất → theo người chọn');

  // Câu 10: phôi sơn: mỗi đoạn một phôi ≥ đoạn + 10 mm (tròn 10), ≤ 3.000 mm, tối đa 5 loại, ít hao nhất.
  const P = (ls, kind) => ls.map((len, i) => ({ kind: kind || 'N', len, row: i + 1, nhom: 'T1', idx: 0 }));
  const c1 = V.chiaPhoi(P([1000, 1005, 1500, 2000, 2500, 2600, 2990, 2991]));
  ok(c1.quaDai.length === 1 && c1.quaDai[0].len === 2991, 'đoạn 2991 (+10 → 3010 > 3000) không làm phôi được');
  ok(c1.loai.length === 5 && c1.phoi.length === 7 && c1.phoi.every(p => p.len >= p.that + 10 && p.len <= 3000 && p.len % 10 === 0), 'tối đa 5 loại, phôi ≥ đoạn + 10, ≤ 3000, tròn 10 mm', J(c1.loai.map(l => l.len + '×' + l.n)));
  ok(JSON.stringify(c1.loai.map(l => l.len)) === '[1020,1510,2010,2610,3000]' && c1.hao === 7 * 10 + 15 + 100, 'gộp ít hao nhất: 1010+1020 → 1020, 2510+2610 → 2610', [c1.loai.map(l => l.len), c1.hao]);
  ok(V.chiaPhoi(P([1284, 1284, 1823])).loai.map(l => l.len).join() === '1300,1840', 'ít loại hơn 5 thì mỗi chiều dài một loại (1284 → 1300, 1823 → 1840)');
  const xn = Object.assign({}, XN, { KIEU_SAP: 'Sơn ngoài', MAU_SAP: 'Đen mờ' });
  const rp = V.tatCa({ congTrinh: CT_HP, soDo: dongHP(), vt: { xacNhan: xn } }), ph = rp.kq.phoi;
  ok(rp.kq.sonNgoai && rp.chinhThuc && !rp.kq.chan.length, 'Đồng HP sơn ngoài: không còn chặn MS-04, đủ lựa chọn → chính thức', rp.kq.chan);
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
  const dai = V.tatCa({ congTrinh: { loaiSap: 'Sơn ngoài màu đen' }, soDo: { tang: [{ id: 't', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'z', rong: 1000, cao: 3200, sl: 1 }] }] }, vt: { xacNhan: { MAU_SAP: 'Đen' } } });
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
  const id = goi('nv@gmail.com', 'taoCongTrinh', { thongTin: { tenKhach: 'Đồng Hải Phát', loaiSap: 'Sập màu ghi bạc (sơn)', luuY: 'T7 có hộp 40 × 40 sơn 3 đoạn' } }).data.id;
  const sd = dongHP();
  goi('nv@gmail.com', 'luuSoDo', { id, ops: sd.tang.map(t => ({ loai: 'themTang', tang: t })).concat(sd.phuKien.map(p => ({ loai: 'themPK', pk: p }))) });
  // Bước "Đặt vật tư" giao cho thợ Phú để thử vai trò Thợ.
  goi('nv@gmail.com', 'ghiBuoc', { congTrinh: id, buoc: 'b05', thayDoi: { nguoi: 'Phú', trangThai: 'Đang làm' } });
  const d0 = goi('xem@gmail.com', 'docVatTu', { congTrinh: id });
  ok(d0.ok && d0.data.version === 0 && d0.data.ketQua === null && !Object.keys(d0.data.vt.xacNhan).length && d0.data.truMacDinh.rong === 15, 'chưa có dòng VatTu: đọc ra rỗng', d0);
  ok(/cần quyền Nhân viên/.test(goi('xem@gmail.com', 'luuVatTu', { congTrinh: id, ops: [{ loai: 'xn', khoa: 'KEP', giaTri: 0 }] }).error), 'Xem không lưu được');
  ok(/cần quyền Nhân viên/.test(goi('tho@gmail.com', 'chotVatTu', { congTrinh: id }).error), 'Thợ không chốt được');
  const ops = Object.keys(XN).map(k => ({ loai: 'xn', khoa: k, giaTri: XN[k] }));
  const l1 = goi('nv@gmail.com', 'luuVatTu', { congTrinh: id, ops: ops.concat([{ loai: 'dong', khoa: 'SAP', truong: 'gia', giaTri: 85000 }, { loai: 'dong', khoa: 'KEO', truong: 'gia', giaTri: 65000 }, { loai: 'dau', truong: 'ncc', giaTri: 'Nhôm Việt' }]) });
  ok(l1.ok && l1.data.version === 1 && l1.data.vt.xacNhan['LOAI:M'] && l1.data.vt.don.dong.SAP.gia === 85000, 'lưu lần đầu tạo dòng VatTu', l1.error || l1.data.version);
  // Hai người: chu bỏ chọn KEP với gốc cũ (đang tưởng là trống) → xung đột; ô khác gộp
  const l2 = goi('chu@gmail.com', 'luuVatTu', { congTrinh: id, ops: [{ loai: 'xn', khoa: 'KEP', giaTri: 3, goc: '' }, { loai: 'dau', truong: 'phuTrach', giaTri: 'Tân', goc: '' }] });
  ok(l2.ok && l2.data.xungDot.length === 1 && l2.data.vt.xacNhan.KEP === 0 && l2.data.vt.don.dau.phuTrach === 'Tân' && l2.data.version === 2, 'hai người: khác ô gộp, cùng ô báo xung đột', l2.data);
  ok(goi('nv@gmail.com', 'luuVatTu', { congTrinh: id, ops: [{ loai: 'xn', khoa: 'KEP', giaTri: 0 }] }).data.khongDoi, 'không đổi gì → không ghi');
  ok(/không hợp lệ/.test(goi('nv@gmail.com', 'luuVatTu', { congTrinh: id, ops: [{ loai: 'xn', khoa: 'BAY', giaTri: 1 }] }).error), 'chỉ có thao tác sai → báo lỗi');
  const sdv = goi('nv@gmail.com', 'docSoDo', { id }).data.version;
  ok(goi('nv@gmail.com', 'chotVatTu', { congTrinh: id, soDoVersion: sdv, version: 1 }).ma === 'DA_DOI', 'version vật tư cũ → DA_DOI');
  ok(goi('nv@gmail.com', 'chotVatTu', { congTrinh: id, soDoVersion: sdv - 1, version: 2 }).ma === 'DA_DOI', 'số đo đã đổi → DA_DOI');
  const c1 = goi('nv@gmail.com', 'chotVatTu', { congTrinh: id, soDoVersion: sdv, version: 2 });
  ok(c1.ok && c1.data.ketQua.lanChot === 1 && c1.data.ketQua.chinhThuc && c1.data.ketQua.tong.cay === 44 && c1.data.ketQua.tong.keo === 21, 'chốt lần 1: chính thức, 44 cây, 21 keo', c1.error || c1.data.ketQua.tong);
  const tien = 44 * 85000 + 21 * 65000;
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
  ok(c3.ok && !c3.data.ketQua.chinhThuc && c3.data.chiPhi.soTien === null && /dự thảo/.test(c3.data.chiPhi.ghiChu), 'sơn ngoài chưa chọn màu → chốt dự thảo, chi phí "chưa xác định"', c3.data && c3.data.chiPhi);
  ok(goi('nv@gmail.com', 'docVatTu', { congTrinh: 'TK-99-999' }).data.khongThay, 'công trình không có');
  // Câu 10 + 12: chọn màu sơn → chính thức theo phôi; giá + NCC mặc định từ danh mục Vật tư vào đơn chốt và chi phí.
  goi('chu@gmail.com', 'luuDanhMuc', { loai: 'vat_tu', ma: 'SAP', du: { ten: 'Sập nhôm', giaMacDinh: 90000, nhaCungCap: 'Nhôm Việt' } });
  goi('chu@gmail.com', 'luuDanhMuc', { loai: 'vat_tu', ma: 'SON', du: { ten: 'Sơn sập', giaMacDinh: 120000, nhaCungCap: 'Sơn Hà Đông' } });
  goi('chu@gmail.com', 'luuDanhMuc', { loai: 'vat_tu', ma: 'KEO', du: { ten: 'Keo', giaMacDinh: 65000 } });
  const v3 = goi('nv@gmail.com', 'docVatTu', { congTrinh: id3 }).data;
  goi('nv@gmail.com', 'luuVatTu', { congTrinh: id3, ops: [{ loai: 'xn', khoa: 'MAU_SAP', giaTri: 'Đen' }] });
  const c4 = goi('nv@gmail.com', 'chotVatTu', { congTrinh: id3 }), k4 = c4.data && c4.data.ketQua;
  const dd = k => k4.don.find(x => x.key === k);
  ok(c4.ok && k4.chinhThuc && k4.sonNgoai && k4.tong.phoi === 8 && k4.catPhoi.length === 2 && k4.catPhoi.map(x => x.len + '×' + x.n).join() === '1210×4,2010×4' && dd('SAP').gia === 90000 && dd('SAP').ncc === 'Nhôm Việt' && dd('SON').gia === 120000 && dd('KEO').gia === 65000,
    'chốt: sơn ngoài theo phôi (2 loại: 1210, 2010) + giá / NCC mặc định', c4.error || [k4.tong, k4.catPhoi, k4.don.slice(0, 3)]);
  ok(k4.tongTien === dd('SAP').dat * 90000 + dd('SON').dat * 120000 + dd('KEO').dat * 65000 && c4.data.chiPhi.soTien === k4.tongTien, 'tổng tiền đơn + chi phí vật tư theo giá mặc định', [k4.tongTien, c4.data.chiPhi]);
  ok(v3 && goi('tho@gmail.com', 'docVatTu', { congTrinh: id3 }).data.ketQua.don.every(x => x.gia === undefined), 'Thợ vẫn không thấy giá');
});

console.log('\n' + (soLoi ? '✗ ' + soLoi + ' lỗi, ' : '✓ 0 lỗi, ') + soDat + ' phép kiểm đạt.');
process.exit(soLoi ? 1 : 0);
