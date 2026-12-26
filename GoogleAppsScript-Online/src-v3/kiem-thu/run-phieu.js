#!/usr/bin/env node
// Kiểm thử GĐ11 · Phiếu nhập từ Sheets (domain/phieuNhap.js + server/PhieuNhap.gs + các lệnh ghi sẵn có).
// Chạy: node kiem-thu/run-phieu.js   (phần dựng/đọc .xlsx cần thư viện exceljs: npm i exceljs, hoặc đặt EXCELJS=đường dẫn tới thư mục exceljs)
'use strict';
const { moTruong, gieoMau, gieoDongHP } = require('./gia-lap');

let ExcelJS = null;
try { ExcelJS = require(process.env.EXCELJS || 'exceljs'); } catch (e) { ExcelJS = null; }

let soLoi = 0, soDat = 0, nhom = '';
const J = x => JSON.parse(JSON.stringify(x));
function ok(dk, ten, chiTiet) { if (dk) soDat++; else { soLoi++; console.log('  ✗ [' + nhom + '] ' + ten + (chiTiet !== undefined ? ' → ' + JSON.stringify(chiTiet).slice(0, 600) : '')); } }
async function phan(ten, fn) { nhom = ten; const truoc = soLoi; try { await fn(); } catch (e) { soLoi++; console.log('  ✗ [' + ten + '] lỗi: ' + (e.stack || e)); } console.log((soLoi === truoc ? '✓ ' : '✗ ') + ten); }

const D = moTruong();
gieoMau(D); gieoDongHP(D, 'TK-26-031');
const g = D.g, ss = D.ss, P = g('DomPhieu');
const api = (email, lenh, p) => { D.env.email = email; D.cache.delete('v3:nd'); return J(g('api')(lenh, p ? JSON.stringify(p) : '')); };
const goiCua = email => async (lenh, p) => { const r = api(email, lenh, p); if (!r.ok) throw Object.assign(Error(r.error), { ma: r.ma }); return r.data; };
const NV = 'nv@gmail.com', QT = 'chu@gmail.com', THO = 'tho@gmail.com';
const doc = (t) => J(g('dbDocBang_')(ss, t));
let rnd = 1; const ngauNhien = () => { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; };

function opts(vai, tenTho) {
  const kd = api(QT, 'khoiDong', {}).data;
  return { vaiTro: vai, tenTho: tenTho || '', dsBuoc: kd.danhMuc.buoc, dsTrangThai: ['Chưa làm', 'Đang làm', 'Đang chờ', 'Đã xong', 'Sự cố', 'Đã hủy'],
    danhMuc: kd.danhMuc, dsCongTrinh: kd.congTrinh, ngauNhien };
}
// Bảng ô kiểu Google Sheets (mảng hàng) dựng tay
function bang(rows) { return rows.map(r => r.slice()); }
function phieuSoDo(info, dong, cot) {
  cot = cot || ['TT', 'Tầng / nhóm', 'Rộng', 'Cao', 'm²/tấm', 'SL', '∑ m²', 'Đơn giá (vnđ)', 'Ký hiệu tấm', 'Kiểu lắp (dòng đầu tầng)', 'Ghi chú nhà máy', 'Rộng TT', 'Cao TT', 'SL TT'];
  const m = [['BẢNG SỐ LIỆU GỐC'], ['Phiếu nhập V3'], ['']];
  m.push(['Mã công trình:', '', info.ma || '', '', 'Ngày đặt:', '', info.ngayDat || '']);
  m.push(['Khách hàng:', '', info.tenKhach || '', '', 'Điện thoại:', '', info.sdt || '']);
  m.push(['Địa chỉ thi công:', '', info.diaChi || '']);
  m.push(['Chủng loại kính:', '', info.loaiKinh || '']);
  m.push(['Loại Sập:', '', info.loaiSap || '']);
  m.push(['Ngày lắp đặt:', '', info.ngayLap || '']);
  m.push(['Lưu ý:', '', info.luuY || '']);
  m.push(['', '', 'Kích thước (mm)']);
  m.push(cot);
  dong.forEach(d => m.push(d));
  m.push(['TỔNG']);
  return m;
}

(async () => {
  await phan('Domain: đọc ô', async () => {
    ok(J(P.docKieu('Phủ bì')).kieuLap === 'phu_bi' && P.docKieu('lọt khung').kieuLap === 'lot_khung' && P.docKieu('') === null, 'kiểu lắp chữ');
    ok(P.docKieu('Phủ khung').kieuLap === 'phu_bi' && P.docKieu('Phủ khung (phủ bì)').kieuLap === 'phu_bi', 'nhãn mới Phủ khung');
    const k = P.docKieu('Tùy chỉnh 10/20');
    ok(k.kieuLap === 'tuy_chinh' && k.truRong === 10 && k.truCao === 20, 'tùy chỉnh 10/20', k);
    ok(!!P.docKieu('xyz').loi, 'kiểu lắp lạ → lỗi');
    ok(P.docBuoc('B3').so === 3 && P.docBuoc(7).so === 7 && P.docBuoc('b03').ma === 'b03' && P.docBuoc('Bước 10').so === 10, 'mã bước', [P.docBuoc('B3'), P.docBuoc('Bước 10')]);
    ok(P.docLoaiTC('Thu') === 'thu' && P.docLoaiTC('Kính nhập') === 'kinh_nhap' && P.docLoaiTC('Vật tư') === 'vat_tu' && P.docLoaiTC('Nhân công') === 'nhan_cong' && P.docLoaiTC('Chi phí khác') === 'khac' && P.docLoaiTC('') === 'thu', 'loại thu chi');
    ok(!P.doc({ sheets: { 'Bảng Số Liệu Gốc': [] } }).ok, 'file không phải phiếu → lỗi');
    ok(P.doc({ sheets: { 'Tiến độ': [['TIẾN ĐỘ'], [''], [''], ['Mã công trình:', '', 0], ['Bước', 'Công việc', 'Ngày', 'Người phụ trách', 'Trạng thái', 'Ghi chú']] } }).ma === '', 'ô mã là công thức ra 0 → coi như trống');
    const p = P.doc({ sheets: { 'Số đo': phieuSoDo({ ma: 'tk-26-031', tenKhach: 'A' }, [[1, 'T1', 1000, 2000, '', 2, '', 665000, 'K1', 'Phủ bì'], ['', '', 'V inox cây 3m', 'cây', '', 14, '', 250000], ['', '', 500, 600, '', '', '', '', '', '', '', 498]]) } });
    ok(p.ok && p.ma === 'TK-26-031', 'mã viết hoa', p.loi);
    const t = p.soDo.tang[0];
    ok(t.ten === 'T1' && t.kieu.kieuLap === 'phu_bi' && t.tam.length === 2 && t.tam[0].sl === 2 && t.tam[0].donGia === 665000 && t.tam[0].kyHieu === 'K1', 'tầng/tấm', t);
    ok(t.tam[1].sl === 1 && t.tam[1].tt.rong === 498 && p.soDo.coNT, 'SL trống → 1; số thực tế', t.tam[1]);
    ok(p.soDo.phuKien.length === 1 && p.soDo.phuKien[0].ten === 'V inox cây 3m' && p.soDo.phuKien[0].donVi === 'cây' && p.soDo.phuKien[0].sl === 14, 'phụ kiện ở cột Rộng', p.soDo.phuKien);
  });

  // Phiếu người dùng tự sửa (13/12/2026): loại kính, sập, sơn ngoài chia nhiều ô có danh sách chọn; ô gợi ý "Màu sập:", "Bát to =".
  await phan('Domain: thông tin chia nhiều ô trên một hàng', async () => {
    const m = [['BẢNG SỐ LIỆU GỐC'], [''], [''],
      ['Mã công trình:', '', '', '', '', '', '', 'Ngày đặt:'],
      ['Khách hàng:', '', 'Asahi', 'Thăng test 2', '', '', '', 'Điện thoại:', '', '0912 000 111'],
      ['Địa chỉ thi công:', '', 'Văn Hương – Đồ Sơn – Hải Phòng', '', '', '', '', 'Link Drive:'],
      ['Chủng loại kính:', '', 'Kính ', 'An Toàn', '8.38 mm', 'Hải Long', 'FTD'],
      ['Loại Sập:', 'Sập 25mm', 'Màu sập: ', 'Màu ghi', '', '', '', 'Sơn ngoài màu:', 'CÓ', 'Khung màu vàng, sơn màu 1292'],
      ['Ngày lắp đặt:', '', 46380],
      ['Lưu ý:', 'Bát to = ', '', 'Bát nhỏ = '],
      ['', '', 'Kích thước (mm)'],
      ['TT', 'Tầng / nhóm', 'Rộng', 'Cao', 'm²/tấm', 'SL', '∑ m²'], [1, 'T1', 1303, 1720, '', 1]];
    const t = P.doc({ sheets: { 'Số đo': m } }).thongTin;
    ok(t.tenKhach === 'Asahi Thăng test 2' && t.sdt === '0912 000 111' && t.diaChi === 'Văn Hương – Đồ Sơn – Hải Phòng', 'khách 2 ô ghép, sđt giữ nguyên', t);
    ok(t.loaiKinh === 'Kính An Toàn 8.38 mm Hải Long FTD', 'loại kính 5 ô', t.loaiKinh);
    ok(t.loaiSap === 'Sập 25mm, Màu sập: Màu ghi', 'loại sập + màu sập, dừng ở nhãn Sơn ngoài màu', t.loaiSap);
    ok(t.mauSonNgoai === 'Khung màu vàng, sơn màu 1292', 'sơn ngoài "CÓ | màu" → màu', t.mauSonNgoai);
    ok(t.luuY === '' && t.ngayLap === '2026-12-24', 'ô gợi ý chưa điền → trống (giữ nguyên trên app); ngày một ô', t);
    m[7][3] = ''; m[9][2] = 2; m[9][4] = 3;
    const t2 = P.doc({ sheets: { 'Số đo': m } }).thongTin;
    ok(t2.loaiSap === 'Sập 25mm' && t2.luuY === 'Bát to = 2, Bát nhỏ = 3', 'gợi ý có điền thì ghép; gợi ý trống thì bỏ', t2);
    // Hàng Lưu ý như phiếu Drive 17/12/2026: thêm "Kẹp Định vị=", "Vinox =" và ô ghi thêm.
    m[9] = ['Lưu ý:', 'Bát to = ', 2, 'Bát nhỏ = ', 3, 'Kẹp Định vị=', 6, 'Vinox =', 4, 'Giao trước 8h'];
    const tLy = P.doc({ sheets: { 'Số đo': m } }).thongTin;
    ok(tLy.luuY === 'Bát to = 2, Bát nhỏ = 3, Kẹp định vị = 6, V inox = 4, Giao trước 8h', 'Lưu ý có Kẹp định vị, V inox (nhãn "Kẹp Định vị=", "Vinox =" của phiếu Drive ghi thành chữ chuẩn)', tLy.luuY);
    const td = P.doc({ sheets: { 'Tiến độ': [['TIẾN ĐỘ'], [''], [''], ['Mã công trình:', '', '', '', '(lấy theo sheet Số đo)'], ['Bước', 'Công việc', 'Ngày', 'Người phụ trách', 'Trạng thái', 'Ghi chú']] } });
    ok(td.ok && td.ma === '', 'chú thích trong ngoặc không phải mã', td.ma);
    m[6] = ['Chủng loại kính:', '', 'Kính ', '', '', '', '']; m[7][8] = 'Không'; m[7][9] = '';
    const t3 = P.doc({ sheets: { 'Số đo': m } }).thongTin;
    ok(t3.loaiKinh === '' && t3.mauSonNgoai === 'Không', 'chỉ có chữ cố định "Kính" = chưa điền; sơn ngoài Không', t3);
  });

  await phan('Khung hèm: rộng giữ nguyên, cao trừ 25, vật tư loại hèm', async () => {
    ok(P.docKieu('Khung hèm').kieuLap === 'khung_hem' && P.tenKieu({ kieuLap: 'khung_hem' }) === 'Khung hèm', 'đọc / ghi kiểu lắp');
    const kq = g('DomSoDo').tinh({ tang: [{ id: 't1', ten: 'T1', kieuLap: 'khung_hem', tam: [{ id: 'a', rong: 1000, cao: 2000, sl: 1 }] }], phuKien: [] }, { truMacDinh: { rong: 15, cao: 15 } });
    ok(kq.dong[0].nmRong === 1000 && kq.dong[0].nmCao === 1975, 'kích thước nhà máy: rộng giữ nguyên, cao trừ 25', kq.dong[0]);
    ok(g('DomSoDo').tieuDeTang({ ten: 'T1', kieuLap: 'khung_hem' }) === 'T1 · Khung hèm', 'tiêu đề tầng', g('DomSoDo').tieuDeTang({ ten: 'T1', kieuLap: 'khung_hem' }));
    ok(g('DomSoDo').giaTriO('kieuLap', 'khung_hem') === 'khung_hem', 'lưu được kiểu lắp');
    const lech = g('DomChungTu').kiemTraNhomTr({ tang: [{ id: 't', ten: 'Tr1', kieuLap: 'khung_hem', tam: [{ id: 'a', kyHieu: 'Tr1', rong: 1, cao: 1 }] }] });
    ok(!lech.trTru.length && !lech.khongTr.length, 'không cảnh báo nhóm Tr', lech);
  });

  await phan('13/12/2026 · Kiểu lắp từng hàng, hàng trống ngăn nhóm (phiếu "Thăng test" của khách)', async () => {
    // Khách chọn kiểu lắp ở mọi hàng, chỉ ghi tên tầng ở hàng đầu, để trống một hàng giữa các cụm; Phủ bì / Khung hèm ở cuối.
    const LK = 'Lọt khung', h = (tt, tang, r, c, kieu, ghi) => [tt, tang, r, c, '', '', '', '', '', kieu, ghi || ''], trong = ['', '', '', '', '', '', '', '', '', LK];
    const p = P.doc({ sheets: { 'Số đo': phieuSoDo({ tenKhach: 'Hải Phát' }, [
      h(2, '1', 1458, 1473, LK, 'Mài xiết'), h(3, '', 1458, 1455, LK), trong,
      h(9, '2', 1458, 1468, LK), h(10, '', 1458, 1498, LK), trong,
      h(33, '', 1458, 1127, LK), h(34, '', 1458, 1310, LK), trong,
      h(42, '', 355, 2400, 'Phủ bì'), h(43, '', 355, 2400, 'Phủ bì'), h(47, '', 355, 2400, 'Khung hèm'),
      h(48, 'T9', 1000, 1000, LK), h(49, '', 1000, 1000, 'Tùy chỉnh 10/20')]) } });
    const gon = p.soDo.tang.map(t => t.ten + '/' + (t.kieu ? P.tenKieu(t.kieu) : '-') + ':' + t.tam.length).join(' | ');
    // GĐ13c: kiểu lắp khác giữa nhóm vẫn chung nhóm (Khung hèm chung nhóm Phủ khung, Tùy chỉnh chung T9), kiểu nhóm = hàng đầu.
    ok(gon === '1/Lọt khung:2 | 2/Lọt khung:2 | 3/Lọt khung:2 | Phủ khung/Phủ khung (phủ bì):3 | T9/Lọt khung:2', 'nhóm theo tên và hàng trống, cụm sau hàng trống là nhóm "3"', gon);
    ok(p.canhBao.some(x => /Hàng 19: sau hàng trống.*"3"/.test(x)) && p.canhBao.some(x => /Hàng 22: sau hàng trống.*"Phủ khung"/.test(x)) && !p.canhBao.some(x => /kiểu lắp đổi/.test(x)), 'cảnh báo nói rõ hàng nào tách nhóm', p.canhBao);
    const kh = P.keHoach(p, { congTrinh: null, soDo: null, buoc: [], thanhToan: [], chiPhi: [], dieuChinh: null }, opts('nhan_vien'));
    const sau = g('DomSoDo').apDung({ tang: [], phuKien: [], nghiemThu: {} }, kh.soDo.ops).soDo, kq = g('DomSoDo').tinh(sau, { truMacDinh: { rong: 15, cao: 15 } });
    ok(sau.tang.map(t => t.kieuLap).join() === 'lot_khung,lot_khung,lot_khung,phu_bi,lot_khung', 'tầng tạo ra đúng kiểu lắp', sau.tang.map(t => t.kieuLap));
    ok(sau.tang[3].tam.map(t => t.kieuLap || '-').join() === '-,-,khung_hem' && sau.tang[4].tam[1].kieuLap === 'tuy_chinh' && sau.tang[4].tam[1].truRong === 10 && kq.dong[8].kieuLap === 'khung_hem' && kq.dong[8].nmCao === 2375,
      'tấm khác kiểu tầng mang kiểu riêng (Khung hèm trừ cao 25, Tùy chỉnh 10/20)', sau.tang.map(t => t.tam));
    ok(kq.dong[0].nmRong === 1443 && kq.dong[6].nmRong === 355 && kq.dong[8].nmRong === 355 && kq.dong[10].nmRong === 990 && kq.dong[10].nmCao === 980, 'nhà máy: lọt khung trừ 15, phủ bì / khung hèm giữ nguyên, tùy chỉnh trừ 10/20', kq.dong.map(d => d.nmRong));
    // Nhập lại đúng phiếu đó: không đổi gì.
    const sd2 = JSON.parse(JSON.stringify(sau));
    const kh2 = P.keHoach(P.doc({ sheets: { 'Số đo': phieuSoDo({ ma: 'TK-26-031' }, [h(1, 'T9', 1000, 1000, LK), h(2, '', 1000, 1000, 'Tùy chỉnh 10/20')]) } }),
      { congTrinh: { id: 'TK-26-031' }, soDo: { tang: sd2.tang.slice(4), phuKien: [], nghiemThu: {} }, buoc: [], thanhToan: [], chiPhi: [], dieuChinh: null }, opts('nhan_vien'));
    ok(!kh2.soDo, 'nhập lại không đổi gì', kh2.soDo && kh2.soDo.ops);
    // Phiếu cũ: kiểu lắp chỉ ở dòng đầu tầng, các dòng sau để trống → cả tầng theo dòng đầu (như trước).
    const p3 = P.doc({ sheets: { 'Số đo': phieuSoDo({}, [h(1, 'Tr', 500, 2000, 'Phủ bì'), h(2, '', 500, 2000, ''), h(3, 'T1', 1000, 1000, '')]) } });
    ok(p3.soDo.tang.map(t => t.ten + ':' + (t.kieu ? t.kieu.kieuLap : '-') + ':' + t.tam.length).join() === 'Tr:phu_bi:2,T1:-:1', 'phiếu ghi kiểu lắp ở dòng đầu tầng', p3.soDo.tang);
  });

  await phan('Phiếu theo mẫu Drive: tạo rồi đọc lại', async () => {
    if (!ExcelJS) { console.log('    (bỏ qua: chưa có exceljs)'); return; }
    const docLai = async ct => { const wb = P.taoSo(ExcelJS, 'quan_tri', { congTrinh: ct, dsBuoc: [] }); const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(await wb.xlsx.writeBuffer()); return { p: P.doc(P.docSo(wb2)), ws: wb2.getWorksheet('Số đo') }; };
    const trong = await docLai(null);
    ok(trong.ws.getCell('C7').value === 'Kính ' && trong.ws.getCell('C8').value === 'Màu sập: ' && trong.ws.getCell('B10').value === 'Bát to = ' && trong.ws.getCell('D10').value === 'Bát nhỏ = ', 'bố cục hàng 7, 8, 10 như mẫu Drive');
    ok(trong.ws.getCell('D7').dataValidation && /An Toàn/.test(trong.ws.getCell('D7').dataValidation.formulae[0]) && /Khung hèm/.test(trong.ws.getCell('J13').dataValidation.formulae[0]), 'có ô chọn loại kính, kiểu lắp Khung hèm');
    ok(/T1,T2.*Tr1.*Trệt.*Phụ kiện/.test((trong.ws.getCell('B13').dataValidation || { formulae: [''] }).formulae[0]) && !trong.ws.getCell('B13').dataValidation.showErrorMessage && trong.ws.getCell('J12').value === 'Kiểu lắp', 'cột Tầng / nhóm có ô chọn (gõ tên khác vẫn được); tiêu đề Kiểu lắp', trong.ws.getCell('B13').dataValidation);
    ok(P.TRUONG_TT.every(k => !trong.p.thongTin[k]), 'phiếu trống đọc lại: không có thông tin nào', trong.p.thongTin);
    // Ô chọn Khách hàng: mẫu cố định + tên khách trên app, ở sheet ẩn (danh sách dài quá 255 ký tự).
    ok(P.dsKhachPhieu(['Đồng Hải Phát', 'asahi', ' Anh  Tuấn ', '', null]).join('|') === 'Hải Phát|Asahi|Minh Anh|Vĩnh Lương|Trường Thành|Thang HN|Fucasi|E Home|Anh Tuấn|Đồng Hải Phát', 'danh sách khách: mẫu trước, tên trên app theo ABC, bỏ trùng và ô trống');
    {
      const nhieu = Array.from({ length: 60 }, (_, i) => 'Khách số ' + (i + 1));
      const wb = P.taoSo(ExcelJS, 'nhan_vien', { dsBuoc: [], dsKhach: nhieu }), wb2 = new ExcelJS.Workbook();
      await wb2.xlsx.load(await wb.xlsx.writeBuffer());
      const dv = wb2.getWorksheet('Số đo').getCell('C5').dataValidation || {}, wk = wb2.getWorksheet('Danh sách khách');
      ok(dv.type === 'list' && dv.formulae[0] === "'Danh sách khách'!$A$1:$A$68" && !dv.showErrorMessage, 'ô Khách hàng có ô chọn lấy từ sheet ẩn, gõ tên mới vẫn được', dv);
      ok(wk && wk.state === 'hidden' && wk.getCell('A1').value === 'Hải Phát' && wk.getCell('A68').value === 'Khách số 60', 'sheet ẩn có đủ 68 tên (sắp theo ABC)', wk && wk.getCell('A68').value);
      ok(wb2.worksheets[wb2.worksheets.length - 1].name === 'Danh sách khách' && P.doc(P.docSo(wb2)).ok !== undefined && !P.tenSheet('Danh sách khách'), 'sheet ẩn nằm cuối, đọc phiếu bỏ qua sheet này');
      const tho = P.taoSo(ExcelJS, 'tho', { dsBuoc: [], dsKhach: nhieu });
      ok(!tho.getWorksheet('Danh sách khách') && !tho.getWorksheet('Số đo').getCell('C5').dataValidation, 'phiếu của thợ không có danh sách khách');
    }
    const ct = { id: 'TK-26-099', tenKhach: 'Đồng Hải Phát', diaChi: 'Văn Hương – Đồ Sơn', loaiKinh: 'Kính An Toàn 8.38 mm Hải Long FTD', loaiSap: 'Sập 25mm, Màu sập: Màu ghi', mauSonNgoai: 'Khung màu vàng, sơn màu 1292', luuY: 'Bát to = 12, Bát nhỏ = 4, Giao trước 8h' };
    const lai = await docLai(ct);
    ok(lai.ws.getCell('D7').value === 'An Toàn' && lai.ws.getCell('G7').value === 'FTD' && lai.ws.getCell('D8').value === 'Màu ghi' && lai.ws.getCell('I8').value === 'CÓ' && lai.ws.getCell('C10').value === '12', 'chia đúng ô');
    ok(['B10', 'D10', 'F10', 'H10'].map(a => trong.ws.getCell(a).value).join('|') === 'Bát to = |Bát nhỏ = |Kẹp định vị = |V inox = ', 'hàng Lưu ý: Bát to, Bát nhỏ, Kẹp định vị, V inox như phiếu Drive', ['B10', 'D10', 'F10', 'H10'].map(a => trong.ws.getCell(a).value));
    for (const luuY of ['Bát to = 12, Bát nhỏ = 4, Kẹp định vị = 6, V inox = 2, Giao trước 8h', 'Kẹp định vị = 6, V inox = 2', 'Bát to = 12, V inox = 3']) {
      const l2 = await docLai(Object.assign({}, ct, { luuY }));
      ok(l2.p.thongTin.luuY === luuY, 'Lưu ý chia ra ô rồi đọc lại đúng chữ cũ: ' + luuY, [l2.p.thongTin.luuY, ...['C10', 'E10', 'G10', 'I10', 'J10'].map(a => l2.ws.getCell(a).value)]);
    }
    const l3 = await docLai(Object.assign({}, ct, { luuY: 'Bát to = 12, Bát nhỏ = 4, Kẹp định vị = 6, V inox = 2, Giao trước 8h' }));
    ok(['C10', 'E10', 'G10', 'I10', 'J10'].map(a => l3.ws.getCell(a).value).join('|') === '12|4|6|2|Giao trước 8h', 'mỗi số vào đúng ô của nó');
    ok(['tenKhach', 'diaChi', 'loaiKinh', 'loaiSap', 'mauSonNgoai', 'luuY'].every(k => String(lai.p.thongTin[k]) === ct[k]), 'điền sẵn đọc lại ra đúng chữ cũ', lai.p.thongTin);
    const khac = await docLai({ id: 'TK-26-098', loaiKinh: 'Cường lực 10 ly', loaiSap: 'Sập màu ghi bạc (sơn)', mauSonNgoai: 'Không', luuY: 'Nhà 3 tầng\nT3 có ô nhỏ' });
    ok(khac.p.thongTin.loaiKinh === 'Cường lực 10 ly' && khac.p.thongTin.loaiSap === 'Sập màu ghi bạc (sơn)' && khac.p.thongTin.mauSonNgoai === 'Không' && khac.p.thongTin.luuY === 'Nhà 3 tầng\nT3 có ô nhỏ', 'chữ không chia được: giữ nguyên', khac.p.thongTin);
  });

  // ---------- Vòng tròn: tải phiếu điền sẵn → đọc lại → không có thay đổi ----------
  let nvBuf = null;
  await phan('Phiếu điền sẵn (Nhân viên) đọc lại không đổi gì', async () => {
    if (!ExcelJS) { console.log('    (bỏ qua: chưa có exceljs)'); return; }
    // Thêm dữ liệu cho TK-26-031: báo giá nháp có giá riêng tầng + tấm + phụ kiện, nghiệm thu, phiếu thu, chi phí
    const sd = doc('SoDo').find(s => s.id === 'TK-26-031').json;
    g('dbGhi_')(ss, 'SoDo', 'TK-26-031', { json: Object.assign({}, sd, { nghiemThu: { a1: { rong: 1280 } } }) }, {}, 'thử');
    api(NV, 'luuChungTu', { congTrinh: 'TK-26-031', loai: 'bao_gia', doi: { donGia: 665000, 'giaTang.tg2': 700000, 'giaTam.a5': 720000, 'giaPhuKien.pk1': 250000 }, goc: {} });
    api(NV, 'ghiPhieu', { bang: 'ChiPhi', id: 'CP-thu-0001', congTrinh: 'TK-26-031', du: { loai: 'vat_tu', ngay: '2026-12-02', soTien: 1500000, nhaCungCap: 'Inox Hà Nội' } });
    const ht = await P.layHienTai(goiCua(NV), 'TK-26-031', 'nhan_vien');
    const o = opts('nhan_vien');
    const wb = P.taoSo(ExcelJS, 'nhan_vien', Object.assign({}, ht, { dsBuoc: o.dsBuoc, dsTrangThai: o.dsTrangThai, dsNguoi: ['Tuấn', 'Phú'] }));
    ok(wb.worksheets.map(w => w.name).join('|') === 'Hướng dẫn|Số đo|Tiến độ|Thu chi|Danh sách khách', 'các sheet của Nhân viên (Danh sách khách là sheet ẩn)', wb.worksheets.map(w => w.name));
    nvBuf = await wb.xlsx.writeBuffer();
    const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(nvBuf);
    const p = P.doc(P.docSo(wb2, 'x.xlsx'));
    ok(p.ok && p.ma === 'TK-26-031', 'đọc lại được, đúng mã', p.loi);
    ok(p.soDo.tang.reduce((a, t) => a + t.tam.length, 0) === 57 && p.soDo.phuKien.length === 2, '57 tấm + 2 phụ kiện', p.soDo.tang.length);
    ok(p.thuChi.length === 2, '1 phiếu thu + 1 khoản chi', p.thuChi);
    const kh = P.keHoach(p, ht, o);
    ok(kh.soViec === 0 && !kh.soDo && !kh.baoGia && !kh.thongTin && !kh.buoc.length && !kh.phieu.length, 'không có thay đổi', { soViec: kh.soViec, soDo: kh.soDo && kh.soDo.ops.slice(0, 5), bg: kh.baoGia, tt: kh.thongTin, b: kh.buoc, ph: kh.phieu, bq: kh.boQua });
    ok(!kh.boQua.length, 'không bỏ qua gì', kh.boQua);
    // GĐ13c: tấm mang kiểu riêng (cả tấm đầu tầng, Tùy chỉnh mức trừ riêng) → phiếu ghi kiểu mọi hàng, đọc lại không đổi gì.
    const ht2 = JSON.parse(JSON.stringify(ht)), t0 = ht2.soDo.tang[0];
    t0.tam[0].kieuLap = 'phu_bi'; Object.assign(t0.tam[2], { kieuLap: 'tuy_chinh', truRong: 5, truCao: 30 });
    const wbK = P.taoSo(ExcelJS, 'nhan_vien', Object.assign({}, ht2, { dsBuoc: o.dsBuoc, dsTrangThai: o.dsTrangThai, dsNguoi: ['Tuấn', 'Phú'] }));
    const wbK2 = new ExcelJS.Workbook(); await wbK2.xlsx.load(await wbK.xlsx.writeBuffer());
    const wsK = wbK2.getWorksheet('Số đo'), cK = wsK.getRow(12).values.findIndex(v => v === 'Kiểu lắp');
    ok([13, 14, 15, 16].map(r => wsK.getCell(r, cK).value).join('|') === 'Phủ khung (phủ bì)|Lọt khung|Tùy chỉnh 5/30|Lọt khung', 'phiếu ghi kiểu lắp từng hàng', [13, 14, 15, 16].map(r => wsK.getCell(r, cK).value));
    const pK = P.doc(P.docSo(wbK2, 'x.xlsx')), khK = P.keHoach(pK, ht2, o);
    ok(!khK.soDo, 'đọc lại không đổi gì (giữ kiểu tầng)', khK.soDo && khK.soDo.ops.slice(0, 5));
    const ht3 = JSON.parse(JSON.stringify(ht2)); delete ht3.soDo.tang[0].tam[0].kieuLap; ht3.soDo.tang[0].tam[1].kieuLap = 'khung_hem';
    const khK3 = P.keHoach(pK, ht3, o), opsK = khK3.soDo ? khK3.soDo.ops : [];
    ok(opsK.length === 2 && opsK.every(x => x.loai === 'suaTam') && opsK[0].doi.kieuLap === 'phu_bi' && opsK[1].doi.kieuLap === '', 'phiếu đổi kiểu lắp một tấm → sửa đúng tấm đó', opsK);
  });

  await phan('Sửa trên phiếu rồi nhập (Nhân viên)', async () => {
    if (!ExcelJS) { console.log('    (bỏ qua: chưa có exceljs)'); return; }
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(nvBuf);
    const ws = wb.getWorksheet('Số đo'), td = wb.getWorksheet('Tiến độ'), tc = wb.getWorksheet('Thu chi');
    ws.getCell('J5').value = '0912 345 678';            // điện thoại (nhãn ở H5)
    ws.getCell('C9').value = new Date(Date.UTC(2026, 11, 20)); // ngày lắp
    ws.getCell('C13').value = 1300;                       // tấm 1 rộng
    ws.getCell('L13').value = 1295;                       // nghiệm thu tấm 1 (cột L = Rộng TT ở mẫu Nhân viên? tìm theo tiêu đề bên dưới)
    const hang12 = ws.getRow(12).values, cot = t => hang12.findIndex(v => v === t);
    ws.getCell(13, cot('Rộng TT')).value = 1295;
    ws.getCell(14, cot('Đơn giá (vnđ)')).value = 690000;  // giá riêng tấm 2
    // Xóa tấm cuối tầng T1 (hàng 16: tấm 4 của T1) → dịch các hàng: thay bằng xóa nội dung hàng tấm cuối của phủ bì
    // Thêm 1 tấm mới vào sau phụ kiện? Không: thêm vào tầng mới "T9" ở hàng trống đầu tiên sau phụ kiện
    let rTrong = 13; while (ws.getCell(rTrong, 3).value !== '' && ws.getCell(rTrong, 3).value !== null && ws.getCell(rTrong, 3).value !== undefined) rTrong++;
    ws.getCell(rTrong, 2).value = 'T9'; ws.getCell(rTrong, 3).value = 900; ws.getCell(rTrong, 4).value = 1800; ws.getCell(rTrong, 6).value = 2;
    ws.getCell(rTrong, cot('Kiểu lắp')).value = 'Tùy chỉnh 10/12';
    // Tiến độ: bước 6 → Đã xong, ngày 08/12/2026; bước 7 người Hải
    td.getCell('E11').value = 'Đã xong'; td.getCell('C11').value = '08/12/2026'; td.getCell('D12').value = 'Hải';
    // Thu chi: thêm 1 phiếu thu chuyển khoản gắn B6, sửa số tiền khoản chi
    let rTC = 6; while (tc.getCell(rTC, 1).value) rTC++;
    tc.getCell(rTC, 1).value = new Date(Date.UTC(2026, 11, 8)); tc.getCell(rTC, 2).value = 'Thu'; tc.getCell(rTC, 3).value = '20tr'; tc.getCell(rTC, 4).value = 'Chuyển khoản'; tc.getCell(rTC, 5).value = 'B6';
    for (let r = 6; r < rTC; r++) if (tc.getCell(r, 2).value === 'Vật tư') tc.getCell(r, 3).value = 1600000;
    const buf = await wb.xlsx.writeBuffer();
    const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(buf);
    const p = P.doc(P.docSo(wb2));
    const ht = await P.layHienTai(goiCua(NV), 'TK-26-031', 'nhan_vien'), o = opts('nhan_vien');
    const kh = P.keHoach(p, ht, o);
    ok(kh.thongTin && kh.thongTin.thayDoi.sdt === '0912345678' && kh.thongTin.thayDoi.ngayLap === '2026-12-20' && Object.keys(kh.thongTin.thayDoi).length === 2, 'thông tin: sđt + ngày lắp', kh.thongTin);
    ok(kh.soDo && kh.soDo.dem.sua === 1 && kh.soDo.dem.them === 1 && kh.soDo.dem.tangMoi === 1 && kh.soDo.dem.xoa === 0 && kh.soDo.dem.nt === 1, 'số đo: sửa 1, thêm tầng T9 1 tấm, nghiệm thu 1', kh.soDo && kh.soDo.dem);
    ok(kh.baoGia && kh.baoGia.doi['giaTam.a2'] === 690000 && Object.keys(kh.baoGia.doi).length === 1, 'giá: tấm a2 690k (tấm mới để trống giá → theo đơn giá chung)', kh.baoGia);
    ok(kh.buoc.length === 2 && kh.buoc[0].ma === 'b06' && kh.buoc[0].thayDoi.trangThai === 'Đã xong' && kh.buoc[0].thayDoi.ngay === '2026-12-08' && kh.buoc[1].thayDoi.nguoi === 'Hải', 'tiến độ b06, b07', kh.buoc);
    ok(kh.phieu.length === 2 && kh.phieu.some(x => x.moi && x.bang === 'ThanhToan' && x.du.soTien === 20000000 && x.du.buoc === 'b06' && x.du.hinhThuc === 'chuyen_khoan') && kh.phieu.some(x => x.sua && x.id === 'CP-thu-0001' && x.du.soTien === 1600000), 'thu chi: thêm 1, sửa 1', kh.phieu);
    const kq = await P.thucHien(kh, goiCua(NV), { ctId: 'TK-26-031' });
    ok(!kq.loi.length && !kq.xungDot.length, 'ghi không lỗi', kq);
    const ct = doc('CongTrinh').find(c => c.id === 'TK-26-031');
    ok(ct.sdt === '0912345678' && ct.ngayLap === '2026-12-20', 'đã lưu thông tin', ct);
    const sd = doc('SoDo').find(s => s.id === 'TK-26-031').json;
    const t9 = sd.tang.find(t => t.ten === 'T9');
    ok(sd.tang[0].tam[0].rong === 1300 && t9 && t9.kieuLap === 'tuy_chinh' && t9.truRong === 10 && t9.truCao === 12 && t9.tam[0].sl === 2, 'đã lưu số đo + tầng mới', t9);
    ok(sd.nghiemThu.a1 && sd.nghiemThu.a1.rong === 1295 && sd.tang.indexOf(t9) === sd.tang.length - 1, 'nghiệm thu; T9 ở cuối', sd.nghiemThu);
    const nhap = doc('ChungTu').find(r => r.id === 'TK-26-031:bao_gia:nhap').dieuChinh;
    ok(nhap.giaTam.a2 === 690000 && nhap.giaTam.a5 === 720000 && nhap.giaTam[t9.tam[0].id] === undefined && nhap.giaTang.tg2 === 700000, 'giá riêng giữ + thêm', nhap);
    const b6 = doc('Buoc').find(b => b.id === 'TK-26-031:b06');
    ok(b6.trangThai === 'Đã xong' && b6.ngay === '2026-12-08', 'bước 6 đã lưu', b6);
    ok(doc('ThanhToan').some(t => t.congTrinh === 'TK-26-031' && Number(t.soTien) === 20000000 && t.buoc === 'b06'), 'phiếu thu mới');
    ok(Number(doc('ChiPhi').find(c => c.id === 'CP-thu-0001').soTien) === 1600000, 'khoản chi đã sửa');
    // Nhập lại đúng phiếu đó: không còn gì để ghi (kể cả phiếu thu mới, vì đã có cùng ngày + số tiền)
    const ht2 = await P.layHienTai(goiCua(NV), 'TK-26-031', 'nhan_vien');
    const kh2 = P.keHoach(P.doc(P.docSo(wb2)), ht2, o);
    ok(kh2.soViec === 0, 'nhập lại lần 2: không đổi gì', { sd: kh2.soDo && kh2.soDo.ops, bg: kh2.baoGia, b: kh2.buoc, ph: kh2.phieu, tt: kh2.thongTin });
  });

  await phan('Phiếu thiếu tấm → xóa tấm + cảnh báo; ô "-" xóa trên app', async () => {
    const ht = await P.layHienTai(goiCua(NV), 'TK-26-031', 'nhan_vien');
    const sd = ht.soDo, t1 = sd.tang[0];
    const dong = t1.tam.slice(0, 2).map((x, i) => [i + 1, i ? '' : t1.ten, x.rong, x.cao, '', x.sl]);
    const p = P.doc({ sheets: { 'Số đo': phieuSoDo({ ma: 'TK-26-031', luuY: '-' }, dong) } });
    const kh = P.keHoach(p, ht, opts('nhan_vien'));
    const tong = sd.tang.reduce((a, t) => a + t.tam.length, 0);
    ok(kh.soDo.dem.xoa === tong - 2 && kh.xoaTam === tong - 2, 'xóa các tấm không có trong phiếu', kh.soDo.dem);
    ok(kh.canhBao.some(c => /sẽ bị XÓA/.test(c)), 'có cảnh báo xóa');
    ok(kh.thongTin && kh.thongTin.thayDoi.luuY === '', '"-" = xóa lưu ý', kh.thongTin);
    const kh2 = P.keHoach(P.doc({ sheets: { 'Số đo': phieuSoDo({ ma: 'TK-26-031' }, []) } }), ht, opts('nhan_vien'));
    ok(!kh2.soDo, 'bảng số đo trống → không đụng số đo');
  });

  await phan('Thợ: chỉ số đo + bước mình phụ trách', async () => {
    // TK-26-033: b02 "Đi đo" giao cho Phú (tho@gmail.com)
    const td = [['TIẾN ĐỘ'], [''], [''], ['Mã công trình:', '', 'TK-26-033'], ['Bước', 'Công việc', 'Ngày', 'Người phụ trách', 'Trạng thái', 'Ghi chú'],
      ['B1', 'Nhận đơn', '', '', 'Đang chờ'], ['B2', 'Đi đo và lấy số liệu', '2026-12-08', 'Tuấn', 'Đã xong', 'Đo xong, khách hẹn chiều mai báo giá']];
    const sdo = phieuSoDo({ ma: 'TK-26-033', tenKhach: 'Tên khác' }, [[1, 'T1', 1200, 1900, '', 1, '', 700000], [2, '', 1210, 1900, '', 1], [3, 'Phủ bì', 466, 2300, '', 2]]);
    const p = P.doc({ ten: 'tho', sheets: { 'Số đo': sdo, 'Tiến độ': td, 'Thu chi': [['Ngày', 'Loại', 'Số tiền'], ['2026-12-08', 'Thu', 5000000]] } });
    ok(p.ok && p.ma === 'TK-26-033', 'đọc', p.loi);
    const goi = goiCua(THO), ht = await P.layHienTai(goi, 'TK-26-033', 'tho');
    const kh = P.keHoach(p, ht, opts('tho', 'Phú'));
    ok(!kh.thongTin && kh.boQua.some(x => /Thông tin khách/.test(x)), 'không sửa thông tin khách', kh.boQua);
    ok(!kh.baoGia && kh.boQua.some(x => /Đơn giá/.test(x)), 'bỏ đơn giá');
    ok(!kh.phieu.length && kh.boQua.some(x => /Thu chi/.test(x)), 'bỏ thu chi');
    ok(kh.buoc.length === 1 && kh.buoc[0].ma === 'b02' && kh.buoc[0].thayDoi.nguoi === undefined && kh.boQua.some(x => /không phải bước bạn/.test(x)) && kh.boQua.some(x => /không đổi được người/.test(x)), 'chỉ bước 2, không đổi người', { b: kh.buoc, bq: kh.boQua });
    const t = kh.soDo && kh.soDo.ops.find(x => x.loai === 'themTang' && x.tang.ten === 'Phủ bì');
    ok(kh.soDo && kh.soDo.dem.them === 3 && t && t.tang.kieuLap === 'phu_bi', 'số đo 3 tấm; tầng Phủ bì tự là phủ bì', kh.soDo && kh.soDo.dem);
    const kq = await P.thucHien(kh, goi, { ctId: 'TK-26-033' });
    ok(!kq.loi.length, 'thợ ghi được', kq.loi);
    const b2 = doc('Buoc').find(b => b.id === 'TK-26-033:b02');
    ok(b2.trangThai === 'Đã xong' && b2.nguoi === 'Phú' && /Đo xong/.test(b2.ghiChu), 'bước 2 đã lưu, người giữ Phú', b2);
    ok(doc('SoDo').find(s => s.id === 'TK-26-033').json.tang.length === 2, 'số đo đã lưu');
    let loi = '';
    try { await P.layHienTai(goi, 'TK-26-031', 'tho'); } catch (e) { loi = e.message; }
    ok(/chưa giao việc/.test(loi), 'thợ không nhập được công trình không giao', loi);
    let loi2 = '';
    try { P.keHoach(P.doc({ sheets: { 'Số đo': phieuSoDo({}, [[1, 'T1', 1000, 1000, '', 1]]) } }), await P.layHienTai(goi, '', 'tho'), opts('tho', 'Phú')); } catch (e) { loi2 = e.message; }
    ok(/Thợ chỉ nhập vào công trình đã có/.test(loi2), 'thợ không tạo công trình', loi2);
  });

  await phan('Nhân viên: phiếu không mã → tạo công trình mới', async () => {
    const sdo = phieuSoDo({ tenKhach: 'Anh Dũng, Văn Lâm', sdt: '0988 111 222', diaChi: 'Văn Lâm', ngayDat: '05/12/2026' }, [[1, 'T1', 1000, 2000, '', 1, '', 650000], [2, '', 1000, 2100, '', 1, '', 650000]]);
    const tc = [['THU CHI'], [''], [''], ['Mã công trình:'], ['Ngày', 'Loại', 'Số tiền', 'Hình thức', 'Bước', 'Người thu / Nhà cung cấp', 'Ghi chú', 'Mã phiếu'],
      ['05/12/2026', 'Thu', '5.000.000', 'Tiền mặt', 'B3', 'Tuấn', 'Cọc'], ['06/12/2026', 'Kính nhập', 3000000, '', '', 'Kính Việt Nhật'], ['07/12/2026', 'Lạ', 1]];
    const p = P.doc({ sheets: { 'Số đo': sdo, 'Thu chi': tc } });
    const goi = goiCua(NV), ht = await P.layHienTai(goi, '', 'nhan_vien');
    const kh = P.keHoach(p, ht, opts('nhan_vien'));
    ok(kh.tao && kh.thongTin.thayDoi.tenKhach === 'Anh Dũng, Văn Lâm' && kh.thongTin.thayDoi.ngayDat === '2026-12-05', 'tạo mới', kh.thongTin);
    ok(kh.baoGia && kh.baoGia.doi.donGia === 650000, 'đơn giá chung 650k', kh.baoGia);
    ok(kh.phieu.length === 2 && kh.boQua.some(x => /loại "Lạ"/.test(x)), 'thu chi: 2 phiếu, 1 dòng bỏ qua', kh.boQua);
    const kq = await P.thucHien(kh, goi, {});
    ok(kq.tao && /^TK-26-\d{3}$/.test(kq.id) && !kq.loi.length, 'đã tạo ' + kq.id, kq);
    const ct = doc('CongTrinh').find(c => c.id === kq.id);
    ok(ct && ct.sdt === '0988111222', 'thông tin đúng', ct);
    ok(doc('SoDo').find(s => s.id === kq.id).tongTam === 2, 'số đo đã có');
    ok(doc('ThanhToan').some(t => t.congTrinh === kq.id && Number(t.soTien) === 5000000 && t.buoc === 'b03') && doc('ChiPhi').some(c => c.congTrinh === kq.id && c.loai === 'kinh_nhap'), 'phiếu thu + chi phí');
    const kh2 = P.keHoach(p, ht, opts('nhan_vien'));
    ok(kh2.canhBao.some(c => /Đã có công trình cùng tên khách/.test(c)), 'nhập lại phiếu không mã → cảnh báo trùng tên', kh2.canhBao);
  });

  await phan('Quản trị: danh mục', async () => {
    const dm = [['DANH MỤC'], [''], [''], ['Loại', 'Tên', 'Giá mặc định (vnđ)', 'Đơn vị'],
      ['Loại kính', 'Kính 10 ly cường lực', '750.000'], ['Phụ kiện', 'Kẹp kính inox', 45000, 'cái'], ['Nhà cung cấp', 'Kính Hải Long'], ['Linh tinh', 'x']];
    const p = P.doc({ sheets: { 'Danh mục': dm } });
    const khNV = P.keHoach(p, await P.layHienTai(goiCua(NV), '', 'nhan_vien'), opts('nhan_vien'));
    ok(!khNV.danhMuc.length && khNV.boQua.some(x => /Danh mục/.test(x)), 'nhân viên không nhập danh mục');
    const kh = P.keHoach(p, await P.layHienTai(goiCua(QT), '', 'quan_tri'), opts('quan_tri'));
    ok(!kh.tao && kh.danhMuc.length === 3 && kh.canhBao.some(x => /Linh tinh/.test(x)), '3 loại, 1 dòng lạ', kh);
    const kq = await P.thucHien(kh, goiCua(QT), {});
    ok(!kq.loi.length, 'ghi được', kq.loi);
    const kd = api(QT, 'khoiDong', {}).data.danhMuc;
    ok(kd.phu_kien.some(x => x.ten === 'Kẹp kính inox' && Number(x.giaMacDinh) === 45000 && x.donVi === 'cái') && kd.loai_kinh.some(x => x.ten === 'Kính 10 ly cường lực'), 'đã thêm', kd.phu_kien);
    const kh2 = P.keHoach(p, await P.layHienTai(goiCua(QT), '', 'quan_tri'), opts('quan_tri'));
    ok(!kh2.danhMuc.length, 'nhập lại: không thêm trùng');
  });

  await phan('Đọc link Google Sheets (máy chủ)', async () => {
    const raw = { 'Số đo': phieuSoDo({ ma: 'TK-26-028' }, [[1, 'T1', 800, 1500, '', 1]]), 'Bảng khác': [['x']] };
    const sheet = (ten, m) => ({ getName: () => ten, getLastRow: () => m.length, getLastColumn: () => m.reduce((a, r) => Math.max(a, r.length), 0),
      getRange: (r, c, nr, nc) => ({ getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = (m[r - 1 + i] || [])[c - 1 + j]; return v === undefined ? '' : v; })) }) });
    D.ctx.SpreadsheetApp.openById = id => { if (id !== 'PHIEU1234567890123456789012') throw Error('no'); return { getName: () => 'Phiếu', getSheets: () => Object.keys(raw).map(k => sheet(k, raw[k])) }; };
    const r = api(THO, 'phieuDocLink', { link: 'https://docs.google.com/spreadsheets/d/PHIEU1234567890123456789012/edit' });
    ok(r.ok && Object.keys(r.data.sheets).join() === 'Số đo' && P.doc(r.data).ma === 'TK-26-028', 'chỉ lấy sheet của phiếu', r);
    ok(!api(THO, 'phieuDocLink', { link: 'https://docs.google.com/spreadsheets/d/KHONGCO23456789012345678901/edit' }).ok, 'link không mở được → lỗi');
    ok(!api('xem@gmail.com', 'phieuDocLink', { link: 'x' }).ok, 'vai trò Xem không dùng được');
  });

  await phan('Phiếu điền sẵn (Thợ) đọc lại không đổi gì', async () => {
    if (!ExcelJS) { console.log('    (bỏ qua: chưa có exceljs)'); return; }
    const goi = goiCua(THO), ht = await P.layHienTai(goi, 'TK-26-033', 'tho'), o = opts('tho', 'Phú');
    const wb = P.taoSo(ExcelJS, 'tho', Object.assign({}, ht, { dsBuoc: o.dsBuoc, dsTrangThai: o.dsTrangThai }));
    ok(wb.worksheets.map(w => w.name).join('|') === 'Hướng dẫn|Số đo|Tiến độ', 'Thợ: không có Thu chi');
    const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(await wb.xlsx.writeBuffer());
    const kh = P.keHoach(P.doc(P.docSo(wb2)), ht, o);
    ok(kh.soViec === 0 && !kh.boQua.length, 'không đổi gì, không bỏ qua gì', { n: kh.soViec, bq: kh.boQua, sd: kh.soDo && kh.soDo.ops, b: kh.buoc });
  });

  await phan('15/12/2026 · Cột "Cần hình vẽ", ô "Thợ đo:"', async () => {
    const COT = ['TT', 'Tầng / nhóm', 'Rộng', 'Cao', 'm²/tấm', 'SL', '∑ m²', 'Đơn giá (vnđ)', 'Ký hiệu tấm', 'Kiểu lắp', 'Ghi chú nhà máy', 'Cần hình vẽ', 'Rộng TT', 'Cao TT', 'SL TT'];
    const m = phieuSoDo({ ma: 'TK-X' }, [[1, 'T1', 1000, 2000, '', 1, '', '', '', 'Lọt khung', '', ''], [2, '', 800, 1500, '', 1, '', '', '', '', 'xéo', 'Có'], [3, '', 700, 1500, '', 1, '', '', '', '', '', true]], COT);
    m[8] = ['Ngày lắp đặt:', '', '', '', '', '', '', 'Thợ đo:', '', 'Hải'];
    const p = P.doc({ sheets: { 'Số đo': m } });
    ok(p.ok && p.soDo.coHinhVe && p.soDo.tang[0].tam.map(t => t.hinhVe).join() === ',1,1' && p.thoDo === 'Hải', 'đọc cột Cần hình vẽ (Có, ô tích) và ô Thợ đo', [p.loi, p.soDo && p.soDo.tang[0].tam.map(t => t.hinhVe), p.thoDo]);
    const ht = { congTrinh: { id: 'TK-X', tenKhach: 'A', version: 1 }, soDo: { tang: [{ id: 'g1', ten: 'T1', kieuLap: 'lot_khung', tam: [{ id: 'p1', rong: 1000, cao: 2000, sl: 1, hinhVe: '1' }, { id: 'p2', rong: 800, cao: 1500, sl: 1, ghiChuNM: 'xéo' }, { id: 'p3', rong: 700, cao: 1500, sl: 1 }] }] },
      buoc: [{ buoc: 'b02', nguoi: 'Tuấn', version: 3 }] };
    const kh = P.keHoach(p, ht, opts('nhan_vien'));
    const sua = kh.soDo ? kh.soDo.ops.filter(o => o.loai === 'suaTam') : [];
    ok(sua.length === 3 && sua.find(o => o.tamId === 'p1').doi.hinhVe === '' && sua.find(o => o.tamId === 'p2').doi.hinhVe === '1', 'đổi đánh dấu hình vẽ theo phiếu', sua);
    const b2 = kh.buoc.find(b => b.ma === 'b02');
    ok(b2 && b2.thayDoi.nguoi === 'Hải' && b2.goc.nguoi === 'Tuấn' && b2.version === 3, 'ô Thợ đo → người phụ trách bước Đi đo', kh.buoc);
    // Phiếu cũ không có cột: giữ đánh dấu trên app. Thợ: không đổi được người phụ trách.
    const cu = P.doc({ sheets: { 'Số đo': phieuSoDo({ ma: 'TK-X' }, [[1, 'T1', 1000, 2000, '', 1, '', '', '', 'Lọt khung'], [2, '', 800, 1500, '', 1, '', '', '', '', 'xéo'], [3, '', 700, 1500, '', 1]]) } });
    const kc = P.keHoach(cu, ht, opts('nhan_vien'));
    ok(!cu.soDo.coHinhVe && !kc.soDo && !kc.buoc.length, 'phiếu cũ không có cột Cần hình vẽ: không đổi gì', kc.soDo && kc.soDo.ops);
    const kt = P.keHoach(p, ht, opts('tho', 'Tuấn'));
    ok(!kt.buoc.length && kt.boQua.some(x => /Thợ đo "Hải"/.test(x)), 'thợ: ô Thợ đo bị bỏ qua, có báo', kt.boQua);
    if (!ExcelJS) { console.log('    (bỏ qua phần .xlsx: chưa có exceljs)'); return; }
    const o = opts('nhan_vien');
    const wb = P.taoSo(ExcelJS, 'nhan_vien', Object.assign({}, ht, { dsBuoc: o.dsBuoc, dsTrangThai: o.dsTrangThai, dsNguoi: ['Tuấn', 'Hải'] }));
    const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(await wb.xlsx.writeBuffer());
    const ws = wb2.getWorksheet('Số đo');
    ok(ws.getCell('H9').value === 'Thợ đo:' && ws.getCell('J9').value === 'Tuấn' && ws.getCell('L12').value === 'Cần hình vẽ' && ws.getCell('L13').value === 'Có' && !ws.getCell('L14').value, 'phiếu điền sẵn: Thợ đo ở H9, cột Cần hình vẽ', [ws.getCell('H9').value, ws.getCell('J9').value, ws.getCell('L12').value, ws.getCell('L13').value]);
    const lai = P.keHoach(P.doc(P.docSo(wb2)), ht, o);
    ok(lai.soViec === 0, 'điền sẵn đọc lại: không đổi gì', { sd: lai.soDo && lai.soDo.ops, b: lai.buoc });
  });

  await phan('Mẫu trống từng vai trò', async () => {
    if (!ExcelJS) { console.log('    (bỏ qua: chưa có exceljs)'); return; }
    for (const v of ['tho', 'nhan_vien', 'quan_tri']) {
      const wb = P.taoSo(ExcelJS, v, {});
      const buf = await wb.xlsx.writeBuffer();
      const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(buf);
      const p = P.doc(P.docSo(wb2));
      ok(p.ok && !p.soDo.coSoDo && !p.tienDo.length && !p.thuChi.length && !p.danhMuc.length && !p.ma, v + ': mẫu trống đọc ra trống', p);
      ok((v === 'tho') === !wb.getWorksheet('Số đo').getRow(12).values.includes('Đơn giá (vnđ)'), v + ': cột đơn giá theo vai trò');
      const coTho = ws2 => ws2.getSheetValues().some(r => (r || []).some(x => typeof x === 'string' && /Thợ đo/.test(x)));
      ok(!coTho(wb.getWorksheet('Số đo')) && !coTho(wb.getWorksheet('Hướng dẫn')), v + ': mẫu trống không có ô / hướng dẫn "Thợ đo"');
    }
  });

  await phan('23/12/2026 · GĐ15: tấm 4 cạnh (Rộng dưới, Cao phải, Chéo)', async () => {
    const COT = ['TT', 'Tầng / nhóm', 'Rộng', 'Cao', 'm²/tấm', 'SL', '∑ m²', 'Đơn giá (vnđ)', 'Ký hiệu tấm', 'Kiểu lắp', 'Ghi chú nhà máy', 'Cần hình vẽ', 'Rộng dưới', 'Cao phải', 'Chéo'];
    const m = phieuSoDo({ ma: 'TK-X' }, [[1, 'T1', 1284, 1823, '', 1, '', '', '', 'Lọt khung', '', '', 1310, '', 2240], [2, '', 1000, 2000, '', 1],
      [3, '', '1200 / 1230', '1500/1520', '', 2], [4, '', 900, 1500, '', 1, '', '', '', '', '', '', 'abc']], COT);
    const p = P.doc({ sheets: { 'Số đo': m } }), t = p.soDo.tang[0].tam;
    ok(p.ok && p.soDo.coCanh4, 'nhận cột 4 cạnh', p.loi);
    ok(t[0].rong === 1284 && t[0].rong2 === 1310 && t[0].cheo === 2240 && t[0].cao2 === undefined, 'cột Rộng dưới, Chéo', t[0]);
    ok(t[1].rong2 === undefined && t[1].cheo === undefined, 'ô trống: tấm vuông', t[1]);
    ok(t[2].rong === 1200 && t[2].rong2 === 1230 && t[2].cao === 1500 && t[2].cao2 === 1520 && t[2].sl === 2, 'ô Rộng / Cao ghi "1200 / 1230" → hai cạnh', t[2]);
    ok(t[3].rong2 === 'abc', 'chữ sai giữ nguyên để app báo "Cần xem lại"', t[3]);
    const ht = { congTrinh: { id: 'TK-X', tenKhach: 'A', version: 1 }, soDo: { tang: [{ id: 'g1', ten: 'T1', kieuLap: 'lot_khung', tam: [
      { id: 'p1', rong: 1284, cao: 1823, sl: 1 }, { id: 'p2', rong: 1000, rong2: 1050, cao: 2000, sl: 1 }, { id: 'p3', rong: 1200, cao: 1500, sl: 2 }, { id: 'p4', rong: 900, cao: 1500, sl: 1 }] }] } };
    const kh = P.keHoach(p, ht, opts('nhan_vien')), sua = kh.soDo ? kh.soDo.ops.filter(o => o.loai === 'suaTam') : [], op = id => (sua.find(o => o.tamId === id) || {}).doi || {};
    ok(op('p1').rong2 === 1310 && op('p1').cheo === 2240 && op('p2').rong2 === '' && op('p3').rong2 === 1230 && op('p3').cao2 === 1520, 'ghi 4 cạnh; ô trống trong phiếu có cột = bỏ cạnh thứ hai trên app', sua);
    // Phiếu cũ không có cột 4 cạnh: giữ số 4 cạnh trên app
    const cu = P.doc({ sheets: { 'Số đo': phieuSoDo({ ma: 'TK-X' }, [[1, 'T1', 1284, 1823, '', 1], [2, '', 1000, 2000, '', 1], [3, '', 1200, 1500, '', 2], [4, '', 900, 1500, '', 1]]) } });
    const kc = P.keHoach(cu, ht, opts('nhan_vien'));
    ok(!cu.soDo.coCanh4 && !kc.soDo, 'phiếu cũ không có cột 4 cạnh: không đổi gì', kc.soDo && kc.soDo.ops);
    if (!ExcelJS) { console.log('    (bỏ qua phần .xlsx: chưa có exceljs)'); return; }
    // Phiếu điền sẵn có tấm 4 cạnh: 3 cột mới sau "Cần hình vẽ", m²/tấm theo số báo giá, đọc lại không đổi gì.
    const ht2 = { congTrinh: { id: 'TK-X', tenKhach: 'A', version: 1 }, soDo: { tang: [{ id: 'g1', ten: 'T1', kieuLap: 'lot_khung', tam: [
      { id: 'p1', rong: 1284, rong2: 1310, cao: 1823, cao2: 1830, cheo: 2240, sl: 1 }, { id: 'p2', rong: 1284, rong2: 1290, cao: 1823, sl: 1 }, { id: 'p3', rong: 1000, cao: 2000, sl: 1 }] }] } };
    const o = opts('nhan_vien');
    const wb = P.taoSo(ExcelJS, 'nhan_vien', Object.assign({}, ht2, { dsBuoc: o.dsBuoc, dsTrangThai: o.dsTrangThai }));
    const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(await wb.xlsx.writeBuffer());
    const ws = wb2.getWorksheet('Số đo'), h12 = ws.getRow(12).values, cot = ten => h12.findIndex(v => v === ten);
    ok(cot('Cần hình vẽ') === 12 && cot('Rộng dưới') === 13 && cot('Cao phải') === 14 && cot('Chéo') === 15 && cot('Rộng TT') === 16 && ws.getCell('C12').value === 'Rộng' && ws.getCell('F12').value === 'SL',
      'cột mới sau "Cần hình vẽ", Rộng / Cao / SL giữ chỗ', h12);
    ok(ws.getCell(13, 13).value === 1310 && ws.getCell(13, 14).value === 1830 && ws.getCell(13, 15).value === 2240 && !ws.getCell(15, 13).value, 'điền sẵn số 4 cạnh', [ws.getCell(13, 13).value, ws.getCell(13, 15).value]);
    const f = ws.getCell('E13').value;
    ok(/MAX\(C13,M13\)/.test(f.formula) && /ROUND\(\(D13\+N13\)\/2,0\)/.test(f.formula) && Math.abs(f.result - 1310 * 1827 / 1e6) < 1e-9 && Math.abs(ws.getCell('E14').value.result - 1287 * 1823 / 1e6) < 1e-9,
      'm²/tấm: lệch > 20 lấy cạnh lớn, ≤ 20 lấy trung bình', f);
    const lai = P.keHoach(P.doc(P.docSo(wb2)), ht2, o);
    ok(lai.soViec === 0, 'điền sẵn đọc lại: không đổi gì', lai.soDo && lai.soDo.ops);
  });

  console.log('\n' + (soLoi ? '✗ ' + soLoi + ' lỗi, ' : '✓ ') + soDat + ' phép kiểm đạt' + (ExcelJS ? '' : ' (chưa kiểm phần .xlsx: thiếu exceljs)'));
  process.exit(soLoi ? 1 : 0);
})();
