#!/usr/bin/env node
// Kiểm thử GĐ9 · Chuyển dữ liệu cũ (KE-HOACH.md mục 5: "E2E-08 đạt: nhập 50 file thử; tổng giá trị/đã thu/còn nợ khớp
// Tổng Hợp Tháng; Đồng HP qua V3 in ra khớp file cũ").
//  1. Đồng HP thật (kiem-thu/du-lieu/dong-hp-v2.json, đọc từ xlsx của file khách): số đo, báo giá từng dòng, nhà máy từng dòng, vật tư.
//  2. File V2.4 tự dựng: hàng 8 tách ô, phụ kiện ở Gốc, 11 bước + tiền liên quan, kiểu lắp theo Nhà máy, biên bản, tài chính, lỗi.
//  3. Máy chủ: quyền, danh sách (link file + thư mục), đọc, nhập (ghi đủ bảng), chốt báo giá v1, không nhập trùng, file đổi sau duyệt.
//  4. E2E-08: 50 file → tổng giá trị / đã thu / còn nợ khớp tổng các file cũ (Z6/AA6/AB6 = Tổng Hợp Tháng).
// Chạy: node kiem-thu/run-chuyen.js — phải ra 0 lỗi trước khi build/push.
'use strict';
const path = require('path');
const { moTruong, gieoMau, giaLapFileCu } = require('./gia-lap');

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet).slice(0, 700) : '')); } }
function phan(ten, fn) { nhom = ten; const truoc = soLoi; fn(); console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const T = moTruong();
const { DomChuyen: CH, DomSoDo, DomBaoGia, DomVatTu } = T.g('({ DomChuyen, DomSoDo, DomBaoGia, DomVatTu })');
const BUOC = T.g('V3_BUOC_MAC_DINH').map((b, i) => ({ ma: b[0], ten: b[1], thuTu: i + 1, thuTien: b[2] }));
const HP = require('./du-lieu/dong-hp-v2.json');
const OPT = { dsBuoc: BUOC, homNay: '2026-12-08' };

// ======================= 1. Đồng HP =======================
phan('Đồng HP · số đo, kiểu lắp, ký hiệu, phụ kiện', () => {
  const kq = J(CH.doc(HP, OPT));
  ok(kq.ok && !kq.loi, 'đọc được', kq.loi);
  ok(kq.tomTat.tongTam === 57 && kq.tomTat.tongM2 === 108.671188 && kq.tomTat.soPhuKien === 2, '**57 tấm, 108,671188 m², 2 phụ kiện**', kq.tomTat);
  ok(kq.tang.length === 8 && kq.tang.slice(0, 7).every((t, i) => t.ten === 'T' + (i + 1) && t.kieuLap === 'lot_khung' && t.soTam === 6), 'T1–T7 lọt khung, mỗi tầng 6 tấm', kq.tang);
  ok(kq.tang[7].ten === 'Phủ bì' && kq.tang[7].kieuLap === 'phu_bi' && kq.tang[7].soTam === 15, 'một tầng Phủ bì 15 tấm (7 nhóm Phủ Bì gộp lại)', kq.tang[7]);
  const pb = kq.soDo.tang[7].tam.map(t => t.kyHieu);
  ok(pb.slice(0, 8).join(',') === 'Tr1,Tr2,Tr3,Tr4,Tr5,Tr6,Tr7,M' && pb.slice(8).every(x => !x), 'ký hiệu lấy từ Báo giá: Tr1–Tr7, M (câu hỏi 9: 466×2300 theo vùng hàng → Phủ bì)', pb);
  ok(kq.soDo.phuKien.map(p => p.ten + '×' + p.sl).join('|') === 'Vinox cây 3m×14|Sơn sập×1', 'phụ kiện chỉ có ở Báo giá (Gốc ghi 1×1) → 2 phụ kiện, bỏ hàng 1×1', kq.soDo.phuKien);
  ok(kq.canhBao.length === 2 && kq.canhBao.every(c => /Báo giá ghi phụ kiện/.test(c)), 'cảnh báo đúng 2 hàng 70–71', kq.canhBao);
  ok(kq.soDo.tang[7].tam.every(t => t.ghiChuNM === 'Mài siết 4 cạnh') && kq.soDo.tang[0].tam.every(t => !t.ghiChuNM), 'ghi chú Nhà máy "Mài siết 4 cạnh" ở 15 tấm Phủ bì');
  ok(kq.tomTat.soNghiemThu === 0 && kq.tomTat.canXem === 0, 'biên bản chưa sửa thực tế → không có số nghiệm thu; không tấm nào cần xem lại');
  ok(kq.congTrinh.tenKhach === 'Đồng Hải Phát' && kq.congTrinh.loaiKinh === 'Kính 8.38 trà Thanh Đồng' && kq.congTrinh.loaiSap === 'Sập màu ghi bạc (sơn)' && kq.congTrinh.ngayDat === '2026-11-29' && /hộp 40 × 40/.test(kq.congTrinh.luuY), 'thông tin khách, ngày đặt từ H4', kq.congTrinh);
});

phan('Đồng HP · báo giá, nhà máy, biên bản khớp file cũ từng dòng', () => {
  const kq = CH.doc(HP, OPT), t = DomSoDo.tinh(kq.soDo), bg = DomBaoGia.tinh(t, kq.dieuChinh);
  ok(J(kq.dieuChinh).donGia === 665000 && !kq.dieuChinh.giaTang && !kq.dieuChinh.giaTam && kq.dieuChinh.giaPhuKien.p1 === 270000 && kq.dieuChinh.giaPhuKien.p2 === 2000000, 'đơn giá chung 665.000, Vinox 270.000, Sơn sập 2.000.000', kq.dieuChinh);
  ok(bg.tong === 78046340 && bg.duGia, '**78.046.340 đ** (file cũ 78.046.340,02)', bg.tong);
  ok(kq.doiChieu.every(d => d.khop === true) && kq.khop, 'đối chiếu 5 số với file cũ đều khớp', kq.doiChieu);
  ok(kq.goiYChot === true, 'gợi ý chốt báo giá v1 (đủ giá, file cũ có tổng giá trị)');
  // Từng hàng có kính: Báo giá I (thành tiền), Nhà Máy C/D (kích thước nhà máy), Biên Bản H/I/K (thực tế = đặt)
  let i = 0, sai = [];
  for (let r = 13; r <= 69; r++) {
    const d = t.dong[i++], b = bg.dong[i - 1];
    if (d.rong !== HP.goc[r - 1][2] || d.cao !== HP.goc[r - 1][3]) sai.push(['so do', r]);
    if (Math.abs(b.thanhTien - HP.bg[r - 1][8]) > 0.005) sai.push(['bao gia', r, b.thanhTien, HP.bg[r - 1][8]]);
    if (d.nmRong !== HP.nm[r - 1][2] || d.nmCao !== HP.nm[r - 1][3]) sai.push(['nha may', r, d.nmRong, d.nmCao, HP.nm[r - 1][2], HP.nm[r - 1][3]]);
  }
  ok(!sai.length && i === 57, '57 hàng: số đo, thành tiền báo giá (I), kích thước nhà máy (C, D) khớp từng hàng', sai.slice(0, 5));
  ok(Math.abs(t.nmTongM2 - HP.nm[71][6]) < 1e-6, 'tổng m² nhà máy 106,778488 khớp TỔNG Nhà Máy', [t.nmTongM2, HP.nm[71][6]]);
  ok(Math.abs(bg.tienPhuKien - (HP.bg[69][8] + HP.bg[70][8])) < 0.005, 'tiền phụ kiện khớp hàng 70–71 Báo giá');
});

phan('Đồng HP · vật tư trên số đo đã chuyển (44 cây, 22 keo, V inox 14)', () => {
  const kq = CH.doc(HP, OPT);
  const ct = Object.assign({ id: 'TK-26-031' }, kq.congTrinh);
  const r = DomVatTu.tatCa({ congTrinh: ct, soDo: kq.soDo, vt: {} });
  ok(r.plan.bars.length === 44 && r.kq.keo === 22 && r.kq.vInox === 14, '**44 cây sập, 22 chai keo, V inox 14** như bộ test GĐ7', [r.plan.bars.length, r.kq.keo, r.kq.vInox]);
});

// ======================= 2. File V2.4 tự dựng (taoFile dùng lại ở xem-thu.js) =======================
const TEN_BUOC = BUOC.map(b => b.ten);
/**
 * Dựng raw của một file khách V2.4. o = { ten, dc, kinh, sap, son, lap, luuY, ngay (H4), link,
 *   dong: [[B, rộng, cao, SL, đơn giá, nhà máy [r, c] | null, ghi chú NM, thực tế {r,c,sl}]], buoc: {n: [ngày, tiền, người, trạng thái, ghi chú]},
 *   tc: {nhap, congTrinh, ngoai}, giaTri (Z6, mặc định = tính từ dòng), daThu (AA6), tenBuoc (thay tên) }
 */
function taoFile(o) {
  const goc = [], bg = [], nm = [], bb = [], tc = [];
  const dat = (m, r, c, v) => { while (m.length < r) m.push([]); const row = m[r - 1]; while (row.length < c) row.push(''); row[c - 1] = v; };
  dat(goc, 3, 12, 'Công Trình'); dat(goc, 3, 13, 'Thông số liên quan');
  const tenB = o.tenBuoc || TEN_BUOC;
  tenB.forEach((t, j) => { dat(goc, 3, 14 + j, 'Bước ' + (j + 1)); dat(goc, 4, 14 + j, t); });
  const cHet = 14 + tenB.length;
  dat(goc, 3, cHet, '[HẾT_QUY_TRÌNH]'); dat(goc, 3, cHet + 1, 'Tổng giá trị đơn hàng'); dat(goc, 3, cHet + 2, 'Tổng đã thanh toán '); dat(goc, 3, cHet + 3, 'Tổng còn nợ');
  dat(goc, 4, 3, 'Bảng Số Liệu Gốc'); dat(goc, 4, 8, o.ngay || 'Ngày:…./11/2026');
  ['Khách hàng:', 'Địa chỉ thi công:', 'Chủng loại kính: ', 'Loại Sập : ', 'Ngày lắp đặt: ', 'Lưu ý:'].forEach((x, i) => dat(goc, 5 + i, 1, x));
  dat(goc, 5, 3, o.ten); dat(goc, 6, 3, o.dc || ''); dat(goc, 7, 3, o.kinh || '');
  if (o.sap24 === false) dat(goc, 8, 3, o.sap || '');
  else { dat(goc, 8, 3, 'Sập 25mm:'); dat(goc, 8, 4, o.sap || ''); dat(goc, 8, 5, ' Sơn ngoài màu:'); dat(goc, 8, 7, o.son || ''); }
  dat(goc, 9, 3, o.lap || ''); dat(goc, 10, 3, o.luuY || '');
  dat(goc, 11, 12, 'Link thư mục ảnh/video Drive:'); dat(goc, 11, 14, o.link || '(Dán link thư mục Drive 5TB của khách)');
  let r = 13, m2 = 0, tien = 0, sl = 0;
  (o.dong || []).forEach(d => {
    const [B, R, Cc, S, gia, n, gc, tt] = d;
    dat(goc, r, 1, r - 12); dat(goc, r, 2, B || ''); dat(goc, r, 3, R); dat(goc, r, 4, Cc); dat(goc, r, 6, S);
    dat(bg, r, 1, r - 12); dat(bg, r, 2, B || ''); dat(bg, r, 3, R); dat(bg, r, 4, Cc); dat(bg, r, 6, S);
    if (gia !== undefined && gia !== null) dat(bg, r, 8, gia);
    const coKinh = typeof R === 'number' && typeof Cc === 'number' && R > 0 && Cc > 0;
    if (coKinh) { const a = R * Cc / 1e6 * S; m2 += a; sl += S; tien += a * (gia || 0); dat(bg, r, 7, a); dat(bg, r, 9, a * (gia || 0)); }
    else if (typeof R === 'string' && gia) { tien += S * gia; dat(bg, r, 9, S * gia); }
    const tr = n === undefined ? [15, 15] : n;
    if (coKinh && tr) { dat(nm, r, 3, R - tr[0]); dat(nm, r, 4, Cc - tr[1]); dat(nm, r, 6, S); if (gc) dat(nm, r, 8, gc); }
    if (coKinh) { dat(bb, r, 3, R); dat(bb, r, 4, Cc); dat(bb, r, 6, S); dat(bb, r, 8, tt && tt.r || R); dat(bb, r, 9, tt && tt.c || Cc); dat(bb, r, 11, tt && tt.sl !== undefined ? tt.sl : S); }
    r++;
  });
  for (let k = 0; k < (o.hangTrong || 0); k++) { dat(goc, r, 1, r - 12); dat(goc, r, 3, 0); dat(goc, r, 4, 0); dat(goc, r, 6, 1); r++; }
  dat(goc, r, 1, 'TỔNG '); dat(goc, r, 7, m2);
  dat(bg, r, 1, 'TỔNG ='); dat(bg, r, 6, sl); dat(bg, r, 7, m2); dat(bg, r, 9, tien); dat(bg, 9, 9, tien);
  dat(nm, r, 1, 'TỔNG '); dat(bb, r, 1, 'TỔNG =');
  let daThu = 0;
  Object.keys(o.buoc || {}).forEach(n => { const v = o.buoc[n]; v.forEach((x, i) => { if (x !== '' && x !== undefined) dat(goc, 5 + i, 13 + Number(n), x); }); if (typeof v[1] === 'number') daThu += v[1]; });
  const giaTri = o.giaTri !== undefined ? o.giaTri : (o.dong || []).some(d => d[4]) ? tien : '';
  dat(goc, 6, cHet + 1, giaTri); dat(goc, 6, cHet + 2, o.daThu !== undefined ? o.daThu : daThu);
  dat(goc, 6, cHet + 3, typeof giaTri === 'number' ? giaTri - daThu : 'Chưa xác định');
  [['Tổng tiền nhập', o.tc && o.tc.nhap], ['chi phí công trinh', o.tc && o.tc.congTrinh], ['Lợi nhuận gộp', 999], ['Chi phí ngoài', o.tc && o.tc.ngoai]]
    .forEach(([nhan, v], i) => { dat(tc, 14 + i, 1, nhan); if (v) dat(tc, 14 + i, 3, v); });
  return { ten: o.tenFile || o.ten, goc, bg, nm, bb, tc };
}

const F24 = taoFile({
  ten: 'TEST02 Chị Hoa', dc: 'Bần Yên Nhân – Mỹ Hào – Hưng Yên 0912 345 678', kinh: 'Cường lực 10 ly', sap: 'Màu Trắng', son: 'Trắng sứ', lap: '2026-12-20', luuY: 'Có phụ kiện',
  ngay: 'Ngày:15/11/2026', link: 'https://drive.google.com/drive/folders/abc',
  dong: [['T1', 1100, 2100, 3, 650000, [15, 15], 'Mài cạnh'], ['', 'Tay nắm inox', 0, 4, 120000], ['', 1000, 2000, 1, 650000, [15, 15], '', { r: 1005, sl: 1 }],
    ['T2', 900, 2000, 2, 700000, [0, 0]], ['', 800, 2000, 1, 700000, [0, 0]],
    ['T3', 1200, 1500, 1, 650000, [10, 10]], ['', 1200, 1500, 1, 650000, [10, 10]], ['', 1200, 1500, 1, 680000, [20, 10]],
    ['Mặt ( Lọt Khung ) 1', 800, 600, 2, 650000], ['Phủ Bì ( Không trừ ) 1', 1250, 2250, 1, 650000, [0, 0]], ['Phủ Bì ( Không trừ ) 2', 1250, 2250, 1, 650000, [0, 0]]],
  hangTrong: 4,
  buoc: { 1: ['2026-11-15', '', 'Tân', 'Đã xong', ''], 2: ['2026-11-17', '', 'Tuấn', 'Đã xong', 'đo 2 lần'], 3: ['2026-11-20', 5000000, 'Tân', 'Đã xong', ''],
    4: ['', 'đã ứng', '', 'Đang làm', ''], 7: ['2026-12-05', '', 'Hải, Hoàng', 'Sự cố', 'vỡ 1 tấm'], 9: ['hôm sau', '', '', 'Lung tung', ''] },
  tc: { nhap: 6500000, congTrinh: 1200000, ngoai: 300000 }
});
phan('V2.4 · thông tin khách, hàng 8 tách ô, số điện thoại', () => {
  const kq = J(CH.doc(F24, OPT)), ct = kq.congTrinh;
  ok(kq.ok, 'đọc được', kq.loi);
  ok(ct.loaiSap === 'Sập 25mm: Màu Trắng' && ct.mauSonNgoai === 'Trắng sứ', 'C8 "Sập 25mm:" → D8; "Sơn ngoài màu:" → G8', [ct.loaiSap, ct.mauSonNgoai]);
  ok(ct.ngayLap === '2026-12-20' && ct.ngayDat === '2026-11-15' && ct.linkDrive === 'https://drive.google.com/drive/folders/abc' && ct.sdt === '0912345678', 'ngày lắp, ngày đặt (H4), link N11, sđt trong địa chỉ', ct);
  const cu = J(CH.doc(taoFile({ ten: 'Bản V2.3', sap24: false, sap: 'Màu ghi', lap: '12/1/2027', ngay: 'Ngày:…./11/2026', dong: [['T1', 1000, 1000, 1]] }), OPT));
  ok(cu.congTrinh.loaiSap === 'Màu ghi' && cu.congTrinh.mauSonNgoai === '' && cu.congTrinh.ngayLap === '2027-01-12' && cu.congTrinh.ngayDat === '', 'bản cũ: C8 là giá trị; "12/1/2027" đọc được; H4 chưa điền ngày → trống', cu.congTrinh);
  const dt = J(CH.doc(taoFile({ ten: 'Anh Bình - 0912.345.678', dc: 'Văn Lâm', dong: [] }), OPT)).congTrinh;
  ok(dt.tenKhach === 'Anh Bình' && dt.sdt === '0912345678', 'số điện thoại gõ kèm tên → ô Điện thoại, bỏ khỏi tên', dt);
  const lech = taoFile({ ten: 'Lệch giá', dong: [['T1', 1000, 1000, 1, 500000]], giaTri: 600000, buoc: { 3: ['2026-11-01', '', '', 'Đã xong', ''] } });
  const kl = J(CH.doc(lech, OPT));
  ok(!kl.khop && kl.doiChieu[2].khop === false && !kl.goiYChot, 'tổng giá trị lệch file cũ → Lệch, không gợi ý chốt báo giá', kl.doiChieu[2]);
  const sai = J(CH.doc(taoFile({ ten: 'X', lap: 'cuối tháng', dong: [] }), OPT));
  ok(sai.congTrinh.ngayLap === '' && /Ngày lắp đặt: cuối tháng/.test(sai.congTrinh.luuY) && sai.canhBao.some(c => /Ngày lắp đặt/.test(c)), 'ngày lắp không đọc được → ghi vào Lưu ý + cảnh báo', sai.congTrinh);
});

phan('V2.4 · số đo: phụ kiện ở Gốc, hàng 0, nhóm Mặt / Phủ bì, kiểu lắp theo Nhà máy', () => {
  const kq = J(CH.doc(F24, OPT)), sd = kq.soDo;
  ok(sd.phuKien.length === 1 && sd.phuKien[0].ten === 'Tay nắm inox' && sd.phuKien[0].sl === 4 && kq.dieuChinh.giaPhuKien.p1 === 120000, 'chữ ở cột Rộng → phụ kiện, giá ở Báo giá', sd.phuKien);
  ok(sd.tang.map(t => t.ten).join('|') === 'T1|T2|T3|Mặt|Phủ bì' && kq.tomTat.tongTam === 14, '5 tầng (4 hàng 0 bị bỏ), 14 tấm', [sd.tang.map(t => t.ten), kq.tomTat.tongTam]);
  const tg = n => sd.tang.find(t => t.ten === n);
  ok(tg('T1').kieuLap === 'lot_khung' && tg('T1').truRong === undefined, 'T1 trừ 15/15 → Lọt khung (theo mặc định)');
  ok(tg('T2').kieuLap === 'phu_bi', 'T2 Nhà máy không trừ → Phủ bì dù tên thường');
  ok(tg('T3').kieuLap === 'tuy_chinh' && tg('T3').truRong === 10 && tg('T3').truCao === 10 && tg('T3').tam[2].truRong === 20 && tg('T3').tam[2].truCao === 10 && tg('T3').tam[0].truRong === undefined, 'T3 trừ 10/10 → Tùy chỉnh; tấm trừ 20/10 giữ riêng', tg('T3'));
  ok(tg('Mặt').kieuLap === 'lot_khung' && tg('Mặt').tam[0].kyHieu === 'M1', 'Mặt (Lọt khung) 1 → tầng Mặt, ký hiệu M1');
  ok(tg('Phủ bì').tam.map(t => t.kyHieu).join(',') === 'Tr1,Tr2', 'Phủ Bì 1, 2 → một tầng, ký hiệu Tr1, Tr2');
  ok(tg('T1').tam[0].ghiChuNM === 'Mài cạnh', 'ghi chú nhà máy');
  ok(J(sd.nghiemThu)[tg('T1').tam[1].id].rong === 1005 && Object.keys(sd.nghiemThu).length === 1, 'Biên bản thực tế rộng 1005 → nghiemThu (chỉ trường khác)', sd.nghiemThu);
  ok(kq.canhBao.some(c => /T3.*Tùy chỉnh/.test(c)) && kq.canhBao.some(c => /T3: 1 tấm có mức trừ riêng/.test(c)), 'cảnh báo kiểu lắp tùy chỉnh và tấm trừ riêng', kq.canhBao);
  const dc = kq.dieuChinh;
  ok(dc.donGia === 650000 && dc.giaTang[tg('T2').id] === 700000 && dc.giaTam[tg('T3').tam[2].id] === 680000 && Object.keys(dc.giaTam).length === 1, 'đơn giá chung 650.000; T2 ghi đè 700.000; một tấm 680.000', dc);
  const z6 = F24.goc[5][25], t = DomBaoGia.tinh(DomSoDo.tinh(sd), dc);
  ok(Math.abs(t.tong - z6) <= 1 && kq.doiChieu[2].khop, 'tổng báo giá V3 khớp Z6 (±1 đ làm tròn)', [t.tong, z6]);
});

phan('V2.4 · 11 bước, tiền liên quan → phiếu thu, chi phí', () => {
  const kq = J(CH.doc(F24, OPT)), b = m => kq.buoc.find(x => x.buoc === m);
  ok(kq.buoc.length === 6 && b('b01').trangThai === 'Đã xong' && b('b01').nguoi === 'Tân' && b('b02').ghiChu === 'đo 2 lần', '6 bước có dữ liệu, giữ người + ghi chú', kq.buoc);
  ok(b('b07').trangThai === 'Sự cố' && b('b07').nguoi === 'Hải, Hoàng' && kq.congTrinh.suCo && kq.congTrinh.buocHienTai === 4, 'sự cố B7; bước hiện tại B4', kq.congTrinh);
  ok(kq.phieuThu.length === 1 && kq.phieuThu[0].soTien === 5000000 && kq.phieuThu[0].buoc === 'b03' && kq.phieuThu[0].ngay === '2026-11-20', 'tiền liên quan B3 → phiếu thu gắn B3, ngày của bước', kq.phieuThu);
  ok(/Tiền liên quan: đã ứng/.test(b('b04').ghiChu) && kq.canhBao.some(c => /Bước 4: tiền liên quan "đã ứng"/.test(c)), 'tiền là chữ → ghi chú + cảnh báo');
  ok(b('b09').trangThai === '' && /Ngày: hôm sau/.test(b('b09').ghiChu) && /Trạng thái cũ: Lung tung/.test(b('b09').ghiChu), 'ngày / trạng thái lạ → ghi chú');
  ok(kq.chiPhi.length === 3 && kq.chiPhi[0].loai === 'kinh_nhap' && kq.chiPhi[0].soTien === 6500000 && kq.chiPhi.filter(c => c.loai === 'khac').length === 2, 'Tài chính: tiền nhập + 2 chi phí khác; bỏ Lợi nhuận', kq.chiPhi);
  ok(kq.doiChieu[3].khop && kq.doiChieu[4].khop && kq.khop, 'đã thanh toán, còn nợ khớp AA6/AB6', kq.doiChieu);
  // Tên bước đổi chỗ / thêm bước lạ
  const lech = J(CH.doc(taoFile({ ten: 'Lệch bước', tenBuoc: [TEN_BUOC[1], TEN_BUOC[0], 'Bước tự thêm'], buoc: { 1: ['2026-11-01', '', '', 'Đã xong', ''], 3: ['', '', '', 'Đang làm', ''] }, dong: [] }), OPT));
  ok(lech.buoc.length === 2 && lech.buoc[0].buoc === 'b02' && lech.buoc[1].buoc === 'b03', 'tên bước đổi chỗ → ghép theo tên (cột 1 là "Đi đo" = b02); bước lạ ở cột 3 ghép theo vị trí (b03)', lech.buoc);
  ok(lech.canhBao.some(c => /Bước 3 "Bước tự thêm"/.test(c)), 'bước không khớp tên ghép theo vị trí, có cảnh báo', lech.canhBao);
  const xong = J(CH.doc(taoFile({ ten: 'Xong hết', dong: [['T1', 1000, 1000, 1, 500000]], buoc: Object.fromEntries(TEN_BUOC.map((t, i) => [i + 1, ['2026-10-0' + ((i % 9) + 1), i === 10 ? 500000 : '', '', 'Đã xong', '']])) }), OPT));
  ok(xong.congTrinh.trangThai === 'xong' && xong.congTrinh.buocHienTai === 12 && xong.doiChieu[4].moi === 0, 'đủ 11 bước Đã xong → công trình Xong, còn nợ 0', xong.congTrinh);
});

phan('Lỗi và trường hợp lạ', () => {
  ok(!CH.doc({ ten: 'Trống', goc: [] }, OPT).ok, 'không có Gốc → lỗi');
  const la = CH.doc({ ten: 'Lạ', goc: [['a'], [], [], [], ['Tên'], []] }, OPT);
  ok(!la.ok && /không phải file khách V2/.test(la.loi), 'A5 không phải "Khách hàng:" → lỗi rõ', la.loi);
  const f = taoFile({ ten: 'Không tổng', dong: [] }); f.goc = f.goc.map(r => r.map(x => (/TỔNG/.test(String(x)) ? '' : x)));
  ok(/dòng TỔNG/.test(CH.doc(f, OPT).loi), 'không có dòng TỔNG → lỗi');
  const ten = taoFile({ ten: '', dong: [] });
  ok(/C5/.test(CH.doc(ten, OPT).loi), 'tên khách trống → lỗi');
  const khongNM = taoFile({ ten: 'Không nhà máy', dong: [['Phủ Bì ( Không trừ ) 1', 1000, 1000, 1], ['T9', 900, 900, 1]] }); khongNM.nm = []; khongNM.bg = [];
  const k2 = J(CH.doc(khongNM, OPT));
  ok(k2.ok && k2.soDo.tang[0].kieuLap === 'phu_bi' && k2.soDo.tang[1].kieuLap === 'lot_khung' && k2.dieuChinh === null && k2.canhBao.some(c => /Nhà Máy/.test(c)) && k2.canhBao.some(c => /đơn giá/.test(c)), 'thiếu Nhà máy + Báo giá: kiểu lắp theo tên nhóm, không có đơn giá', k2);
  ok(k2.doiChieu[2].khop === null && k2.khop && !k2.goiYChot, 'chưa có giá trị ở file cũ → không so, không gợi ý chốt');
  const thieu = J(CH.doc(taoFile({ ten: 'Thiếu chiều', dong: [['T1', 1000, 0, 1, 500000], ['', 1000, 1000, 1, 500000]] }), OPT));
  ok(thieu.tomTat.tongTam === 2 && thieu.tomTat.canXem === 1, 'tấm thiếu cao vẫn chuyển, vào "Cần xem lại"', thieu.tomTat);
  ok(CH.dau(F24) === CH.dau(J(F24)) && CH.dau(F24) !== CH.dau(Object.assign({}, F24, { tc: [] })), 'dấu dữ liệu: giống nhau khi dữ liệu giống, đổi khi file đổi');
});

// ======================= 3. Máy chủ =======================
function moi(files) {
  const D = moTruong(); gieoMau(D);
  const tep = giaLapFileCu(D, files);
  const goi = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(D.g('api')(lenh, p ? JSON.stringify(p) : '')); };
  const bang = t => D.g('dbDocBang_')(D.ss, t, { caDaXoa: true }).map(x => J(D.g('dbSach_')(x)));
  return { D, goi, bang, tep };
}
const ID_HP = 'HP' + 'h'.repeat(28), ID_24 = 'V4' + 'v'.repeat(28), ID_LA = 'XX' + 'x'.repeat(28);

phan('Máy chủ · quyền, danh sách file, đọc để duyệt', () => {
  const M = moi({ [ID_HP]: HP, [ID_24]: F24 });
  ok(/cần quyền Quản trị/.test(M.goi('nv@gmail.com', 'chuyenDanhSach', { links: ID_HP }).error), 'Nhân viên không dùng được');
  const ds = M.goi('chu@gmail.com', 'chuyenDanhSach', { links: 'https://docs.google.com/spreadsheets/d/' + ID_HP + '/edit#gid=0\n' + ID_24 + '\n' + ID_LA + '\nchữ lung tung' });
  ok(ds.ok && ds.data.file.length === 3 && ds.data.file[0].ten === HP.ten && ds.data.file[2].loi, 'link đầy đủ + mã trần; file không mở được báo lỗi riêng', ds);
  const tm = M.goi('chu@gmail.com', 'chuyenDanhSach', { links: 'https://drive.google.com/drive/folders/V4' + 'f'.repeat(28) });
  ok(tm.ok && tm.data.file.length === 1 && tm.data.file[0].id === ID_24, 'link thư mục → các file trong thư mục', tm);
  const d = M.goi('chu@gmail.com', 'chuyenDoc', { id: ID_HP });
  ok(d.ok && d.data.ok && d.data.tomTat.tongTam === 57 && d.data.khop && !d.data.daChuyen && d.data.id === ID_HP, 'đọc Đồng HP trên máy chủ: 57 tấm, khớp', d.error || d.data.loi);
  const l = M.goi('chu@gmail.com', 'chuyenDoc', { id: ID_LA });
  ok(l.ok && !l.data.ok && /Không đọc được file/.test(l.data.loi), 'file không mở được → kết quả lỗi (không ném)', l);
  ok(M.bang('CongTrinh').length === 5, 'đọc không ghi gì');
});

phan('Máy chủ · nhập Đồng HP + chốt báo giá v1', () => {
  const M = moi({ [ID_HP]: HP, [ID_24]: F24 });
  const d = M.goi('chu@gmail.com', 'chuyenDoc', { id: ID_HP }).data;
  const n = M.goi('chu@gmail.com', 'chuyenNhap', { id: ID_HP, dau: d.dau, chotBaoGia: true });
  ok(n.ok && n.data.id === 'TK-26-034' && n.data.chot && !n.data.loiChot, 'nhập → TK-26-034 (tiếp bộ đếm), chốt báo giá v1', n);
  const ct = M.bang('CongTrinh').find(c => c.id === n.data.id);
  ok(ct.nguon === 'v2' && ct.fileCuId === ID_HP && ct.tenKhach === 'Đồng Hải Phát' && ct.giaTri === 78046340 && ct.trangThai === 'dang_lam', 'CongTrinh: nguồn v2, fileCuId, giá trị theo bản chốt 78.046.340', ct);
  const sd = M.bang('SoDo').find(s => s.id === n.data.id);
  ok(sd.tongTam === 57 && sd.tongM2 === 108.671188 && sd.soTang === 8 && sd.json.phuKien.length === 2, 'SoDo: 57 tấm, 108,671188 m², 8 tầng, 2 phụ kiện', [sd.tongTam, sd.tongM2, sd.soTang]);
  const ctu = M.bang('ChungTu').filter(c => c.congTrinh === n.data.id);
  ok(ctu.length === 2 && ctu.some(c => c.id === n.data.id + ':bao_gia:nhap') && ctu.some(c => c.id === n.data.id + ':bao_gia:v1' && c.tong === 78046340 && c.anhChup.ngay === '2026-11-29'), 'ChungTu: nháp + bản chốt v1 (78.046.340, ngày 29/11/2026 như file cũ)', ctu.map(c => [c.id, c.tong]));
  const ban = M.goi('chu@gmail.com', 'docBanChot', { id: n.data.id + ':bao_gia:v1' }).data.anhChup;
  ok(ban.bg.dong.length === 57 && ban.bg.phuKien.length === 2 && ban.bg.tong === 78046340 && /Bảy mươi tám triệu không trăm bốn mươi sáu nghìn ba trăm bốn mươi đồng/.test(ban.bg.bangChu), 'in lại bản chốt: 57 dòng + 2 phụ kiện, bằng chữ đúng', [ban.bg.dong.length, ban.bg.bangChu]);
  const kd = M.goi('nv@gmail.com', 'khoiDong', {}).data;
  ok(kd.congTrinh.some(c => c.id === n.data.id && c.giaTri === 78046340), 'Nhân viên thấy công trình mới trong danh sách');
  const lai = M.goi('chu@gmail.com', 'chuyenNhap', { id: ID_HP, dau: d.dau });
  ok(!lai.ok && /đã chuyển sang TK-26-034/.test(lai.error), 'nhập lần hai bị chặn', lai.error);
  ok(M.goi('chu@gmail.com', 'chuyenDoc', { id: ID_HP }).data.daChuyen === 'TK-26-034' && M.goi('chu@gmail.com', 'chuyenDanhSach', { links: ID_HP }).data.file[0].daChuyen === 'TK-26-034', 'danh sách / đọc báo file đã chuyển sang mã nào');
  const x = M.goi('chu@gmail.com', 'xoaCongTrinh', { id: n.data.id, version: ct.version });
  ok(x.ok && M.goi('chu@gmail.com', 'chuyenNhap', { id: ID_HP, dau: d.dau }).ok, 'xóa công trình đã chuyển → chuyển lại được');
});

phan('Máy chủ · nhập V2.4: bước, phiếu thu, chi phí, nghiệm thu; file đổi sau duyệt', () => {
  const M = moi({ [ID_24]: F24 });
  const d = M.goi('chu@gmail.com', 'chuyenDoc', { id: ID_24 }).data;
  M.tep.set(ID_24, Object.assign({}, F24, { tc: [] }));
  const doi = M.goi('chu@gmail.com', 'chuyenNhap', { id: ID_24, dau: d.dau });
  ok(!doi.ok && doi.ma === 'DA_DOI' && M.bang('CongTrinh').length === 5, 'file đổi sau lúc duyệt → DA_DOI, không ghi gì', doi);
  M.tep.set(ID_24, F24);
  const n = M.goi('chu@gmail.com', 'chuyenNhap', { id: ID_24, dau: d.dau, chotBaoGia: false });
  ok(n.ok && !n.data.chot, 'nhập không chốt', n);
  const id = n.data.id, ct = M.bang('CongTrinh').find(c => c.id === id);
  ok(ct.giaTri === Math.round(F24.goc[5][25]) && ct.suCo === true && ct.buocHienTai === 4 && ct.sdt === '0912345678' && ct.loaiSap === 'Sập 25mm: Màu Trắng', 'không chốt: giá trị = Z6 file cũ; sự cố, bước hiện tại B4', ct);
  const bu = M.bang('Buoc').filter(b => b.congTrinh === id);
  ok(bu.length === 6 && bu.every(b => b.id === id + ':' + b.buoc) && bu.find(b => b.buoc === 'b07').nguoi === 'Hải, Hoàng', 'Buoc: 6 dòng, mã <ct>:bNN', bu.map(b => b.id));
  const tt = M.bang('ThanhToan').filter(t => t.congTrinh === id);
  ok(tt.length === 1 && tt[0].soTien === 5000000 && tt[0].buoc === 'b03', 'ThanhToan: 1 phiếu 5.000.000 gắn B3', tt);
  const cp = M.bang('ChiPhi').filter(c => c.congTrinh === id);
  ok(cp.length === 3 && cp.some(c => c.id === id + ':kinh_nhap' && !c.tuDong && c.soTien === 6500000), 'ChiPhi: kính nhập mã <ct>:kinh_nhap (không tự động, chốt đặt kính không ghi đè)', cp);
  const sd = M.bang('SoDo').find(s => s.id === id);
  ok(Object.keys(sd.json.nghiemThu).length === 1 && sd.json.tang.find(t => t.ten === 'T3').kieuLap === 'tuy_chinh', 'SoDo giữ nghiệm thu, kiểu lắp');
  const nk = M.bang('NhatKy') ;
  ok(nk.filter(r => r.banGhi === id || String(r.banGhi).startsWith(id + ':') || r.bang === 'ThanhToan' || r.bang === 'ChiPhi').length >= 12 && nk.some(r => /chuyển từ file cũ/.test(r.ghiChu)), 'nhật ký mỗi bản ghi một dòng, ghi rõ chuyển từ file cũ');
  const tc = M.goi('chu@gmail.com', 'docThuChi', { congTrinh: id });
  ok(tc.ok, 'tab Thu chi đọc được công trình đã chuyển', tc.error);
});

// ======================= 4. E2E-08: 50 file =======================
phan('E2E-08 · 50 file thử: tổng giá trị / đã thu / còn nợ khớp Tổng Hợp Tháng', () => {
  const files = {}, cu = { giaTri: 0, daThu: 0, conNo: 0 };
  for (let i = 1; i <= 50; i++) {
    const gia = 500000 + (i % 7) * 50000, buoc = {};
    const den = 1 + (i % 11);
    for (let b = 1; b <= den; b++) buoc[b] = ['2026-10-' + String(1 + (b % 28)).padStart(2, '0'), b === 3 ? 1000000 * (i % 4) || '' : b === 6 && i % 3 === 0 ? 2500000 : '', i % 2 ? 'Tuấn' : 'Phú', b === den && i % 5 === 0 ? 'Sự cố' : b < den ? 'Đã xong' : 'Đang làm', ''];
    const dong = i % 10 === 0 ? [] : [['T1', 1000 + i * 7, 1800 + i, 1 + (i % 3), gia], ['', 'Bản lề ' + i, 0, 2, 150000], ['Phủ Bì ( Không trừ ) 1', 600 + i, 1500, 1, gia, [0, 0]]];
    const f = taoFile({ ten: 'E2E ' + String(i).padStart(2, '0'), dong, buoc, tc: i % 4 === 0 ? { nhap: 3000000 + i } : null });
    files['E2' + String(i).padStart(2, '0') + 'e'.repeat(26)] = f;
    const z = f.goc[5];
    if (typeof z[25] === 'number') { cu.giaTri += z[25]; cu.conNo += z[27]; }
    cu.daThu += z[26];
  }
  const M = moi(files);
  const ds = M.goi('chu@gmail.com', 'chuyenDanhSach', { links: 'https://drive.google.com/drive/folders/E2' + 'f'.repeat(28) }).data.file;
  ok(ds.length === 50, 'thư mục: 50 file', ds.length);
  let loi = [], khop = 0;
  ds.forEach(f => {
    const d = M.goi('chu@gmail.com', 'chuyenDoc', { id: f.id }).data;
    if (d.khop) khop++;
    const n = M.goi('chu@gmail.com', 'chuyenNhap', { id: f.id, dau: d.dau, chotBaoGia: d.goiYChot });
    if (!n.ok || n.data.loiChot) loi.push([f.ten, n.error || n.data.loiChot]);
  });
  ok(!loi.length && khop === 50, '50 file đọc khớp, nhập được, chốt không lỗi', loi.slice(0, 3));
  const ct = M.bang('CongTrinh').filter(c => c.nguon === 'v2'), tt = M.bang('ThanhToan');
  const moiTong = { giaTri: 0, daThu: 0, conNo: 0 };
  ct.forEach(c => {
    const thu = tt.filter(t => t.congTrinh === c.id).reduce((a, t) => a + t.soTien, 0);
    moiTong.daThu += thu;
    if (c.giaTri !== null) { moiTong.giaTri += c.giaTri; moiTong.conNo += c.giaTri - thu; }
  });
  ok(ct.length === 50, '50 công trình nguồn v2', ct.length);
  ok(Math.abs(moiTong.giaTri - cu.giaTri) <= 50 && Math.abs(moiTong.conNo - cu.conNo) <= 50 && moiTong.daThu === cu.daThu,
    'tổng giá trị / còn nợ khớp (±1 đ mỗi file do làm tròn), đã thu khớp đúng', [moiTong, cu]);
  ok(M.bang('ChungTu').filter(c => /:bao_gia:v1$/.test(c.id)).length === 45, '45 file có số đo được chốt báo giá v1 (5 file chưa đo thì không)');
  const sc = ct.filter(c => c.suCo).length;
  ok(sc === 10, '10 công trình có sự cố như file cũ', sc);
});

console.log('\n' + (soLoi ? soLoi + ' LỖI, ' : '') + soDat + ' phép kiểm đạt.');
process.exit(soLoi ? 1 : 0);
