/**
 * Tạo DOI-CHIEU-FILE-LECH.docx: 13 file khách V2 chưa chuyển được sang V3 (đợt nhập 11/12/2026), lý do lệch, việc cần khách chốt.
 * Số liệu đọc trực tiếp từ các file khách cũ ngày 11/12/2026 (sheet "Bảng Số Liệu Gốc" và "Bảng Chốt Báo Giá Khách Hàng").
 * Chạy:  NODE_PATH=<thư mục có node_modules/docx> node tao-file-lech.js [đường dẫn ra]
 * Mặc định ghi DOI-CHIEU-FILE-LECH.docx cạnh file này. Gói npm `docx` không có trong repo (cài tạm ở thư mục khác).
 */
const fs = require('fs'), path = require('path');
const RA = process.argv[2] || path.join(__dirname, 'DOI-CHIEU-FILE-LECH.docx');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType, BorderStyle,
  PositionalTab, PositionalTabAlignment, PositionalTabRelativeTo, PositionalTabLeader, LevelFormat, HeadingLevel, Footer, PageNumber
} = require('docx');

const TEAL = '0F766E', DARK = '0E2A2B', MUTED = '555555', FILL = 'E6F2F1', FILL2 = 'F4F7F7', DO = 'B42318';
const W = 11906 - 2 * 1134;

// ---------- Khối dựng (giống tao-cau-hoi.js) ----------
const r = (text, o = {}) => new TextRun(Object.assign({ text }, o));
const P = (kids, o = {}) => new Paragraph(Object.assign({ children: (Array.isArray(kids) ? kids : [kids]).filter(Boolean).map(k => typeof k === 'string' ? r(k) : k), spacing: { after: 100 } }, o));
const H1 = t => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [r(t)] });
const H2 = t => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [r(t)] });
const bullet = kids => P(kids, { numbering: { reference: 'cham', level: 0 }, spacing: { after: 60 } });
const lua = (chu, deXuat) => P([r('☐  ', { size: 24 }), r(chu), deXuat ? r('  (Đề xuất)', { bold: true, color: TEAL }) : null],
  { indent: { left: 360, hanging: 360 }, spacing: { after: 80 } });
const nhan = t => P(r(t, { bold: true }), { spacing: { before: 120, after: 60 }, keepNext: true });
const dongGhi = (n = 2) => Array.from({ length: n }, () => new Paragraph({
  children: [new TextRun({ children: [new PositionalTab({ alignment: PositionalTabAlignment.RIGHT, relativeTo: PositionalTabRelativeTo.MARGIN, leader: PositionalTabLeader.DOT })], color: '999999' })],
  spacing: { before: 160, after: 0 }
}));
const yKien = (n = 2) => [nhan('Ý kiến / ghi chú:'), ...dongGhi(n)];
const oNen = (tieuDe, ...cau) => cau.map((c, i) => new Paragraph({
  children: [i === 0 ? r(tieuDe + ' ', { bold: true, color: TEAL }) : null, ...(Array.isArray(c) ? c : [r(c)])].filter(Boolean),
  shading: { type: ShadingType.CLEAR, color: 'auto', fill: FILL },
  border: { left: { style: BorderStyle.SINGLE, size: 18, color: TEAL, space: 8 } },
  indent: { left: 160, right: 120 },
  spacing: { before: i === 0 ? 120 : 0, after: i === cau.length - 1 ? 140 : 0 }
}));
const vien = { style: BorderStyle.SINGLE, size: 4, color: 'BFCFCD' };
const VIEN = { top: vien, bottom: vien, left: vien, right: vien };
function bang(cot, dau, dong, o = {}) {
  const o2 = (t, w, x = {}) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders: VIEN,
    shading: x.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: x.fill } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: (Array.isArray(t) ? t : [t]).map(s => new Paragraph({
      alignment: x.phai ? AlignmentType.RIGHT : x.giua ? AlignmentType.CENTER : AlignmentType.LEFT, spacing: { after: 0 },
      children: [r(String(s), { bold: !!x.dam, size: 20, color: x.mau })]
    }))
  });
  return new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: cot,
    rows: [
      new TableRow({ tableHeader: true, children: dau.map((t, i) => o2(t, cot[i], { fill: FILL, dam: true, giua: (o.giua || []).includes(i), phai: (o.phai || []).includes(i) })) }),
      ...dong.map((d, k) => new TableRow({ cantSplit: true, children: d.map((t, i) => o2(t, cot[i], {
        giua: (o.giua || []).includes(i), phai: (o.phai || []).includes(i), dam: (o.dam || []).includes(i) || (o.dongDam || []).includes(k),
        mau: (o.mauCot || {})[i], fill: (o.dongNen || []).includes(k) ? FILL2 : undefined
      })) }))
    ]
  });
}
const cach = () => P('', { spacing: { after: 60 } });
// Bảng đối chiếu tiền của một file: file cũ / phần mềm / chênh.
const doiChieu = (cu, moi, chenh) => bang([3638, 2200, 2200, 1600], ['', 'File cũ', 'Phần mềm tính', 'Chênh'],
  [['Tổng giá trị đơn hàng', cu, moi, chenh]], { phai: [1, 2, 3], dam: [0], mauCot: { 3: DO } });

// ---------- Nội dung ----------
const noi = [];
noi.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [r('Đối chiếu 13 file khách chưa chuyển sang Thành Kính V3')] }));
noi.push(P(r('Đợt chuyển dữ liệu ngày 11/12/2026 · số liệu đọc từ file khách cũ cùng ngày', { italics: true, color: MUTED }), { spacing: { after: 200 } }));

noi.push(P('Ngày 11/12/2026 phần mềm đã đọc 45 file khách trong thư mục “Bot Khách hàng”. 32 file khớp hoàn toàn với file cũ và đã chuyển sang V3 (mã TK-26-001 đến TK-26-032). 13 file còn lại chưa chuyển vì số phần mềm tính ra khác số ghi trong file cũ.'));
noi.push(P('Với mỗi file, phần mềm so 5 con số với file cũ:'));
noi.push(bullet([r('Số tấm và tổng m²: ', { bold: true }), r('so với dòng TỔNG của sheet Báo giá.')]));
noi.push(bullet([r('Tổng giá trị, đã thanh toán, còn nợ: ', { bold: true }), r('so với ba ô Tổng tiền ở sheet Gốc (cột Z, AA, AB).')]));
noi.push(P('Chỉ cần lệch 1 đồng (hoặc 0,001 m²) là file bị giữ lại để người xem duyệt. Ở cả 13 file, phần đã thanh toán đều khớp (chưa file nào ghi tiền thu). Chỗ lệch nằm ở sheet Báo giá, trừ 1 file bị trùng.', { spacing: { after: 100 } }));
noi.push(P([r('Cách trả lời: ', { bold: true }), r('đánh dấu vào ô ☐ của phương án anh/chị chọn, ghi thêm ý kiến nếu cần. Phương án có chữ “(Đề xuất)” là cách bên làm phần mềm khuyên dùng. File khách cũ không bị phần mềm sửa; mọi chỗ sửa trên file cũ (nếu chọn) do nhân viên làm.')]));
noi.push(P([r('Duyệt nhanh: ', { bold: true }), r('Phần A–E giải thích lý do lệch của từng file. Phần F gom toàn bộ chỉnh sửa đề xuất vào một bảng, anh/chị chỉ cần đánh dấu cột Duyệt.')]));
noi.push(P([r('Cách đọc vị trí: ', { bold: true }), r('“hàng 58” là số hàng ở mép trái Google Sheets; “TT 46” là số thứ tự ở cột A của bảng.')], { spacing: { after: 160 } }));

// Tóm tắt
noi.push(H1('Tóm tắt'));
const TOM = [
  ['1', 'Tùy – A Sahi, KĐT Anh Huy – Tân Yên', 'Phụ kiện Vinox gõ sai cột', '−2.430.000', 'A'],
  ['2', 'Anh Công – HP, Nam Hồng – Bắc Ninh', 'Phụ kiện Vinox gõ sai cột', '−2.430.000', 'A'],
  ['3', 'Tùy Asahi, Anh Độ – Tân Mỹ', 'Phụ kiện Vinox gõ sai cột', '−2.970.000', 'A'],
  ['4', 'Đồng Hải Phát, Văn Hương – Đồ Sơn', 'Sơn sập gõ sai cột', 'không tính được', 'A'],
  ['5', 'FuCaSi, Chị Bình – Ứng Hòa', '“Hỗ trợ lắp đặt” gõ sai cột', 'không tính được', 'A'],
  ['6', 'Anh Hùng AV, 42 ngõ 17 Thịnh Quang', '“Hỗ trợ vận chuyển” chỉ có thành tiền', 'không tính được', 'A'],
  ['7', 'Mr Hùng – Cầu Bây', 'Sơn sập gõ sai cột + 1 tấm lệch hàng', 'không tính được', 'A'],
  ['8', 'Trường Thành, 12 ngõ 20 Bùi Xương Trạch', 'SL Vinox ghi 1, tiền tính 10 cây', '−2.430.000', 'B'],
  ['9', 'Tùy Asahi – Chị Huyền, TT Kép', 'SL Vinox ghi 3, tiền tính 1 cây', '+540.000', 'B'],
  ['10', 'A Tình – Thang máy Hải Phát, Căn 39', 'Báo giá tính mỗi tấm to hơn 15 mm', '−867.745', 'C'],
  ['11', 'Trường Thanh – A Hưng, Ba Sông DLBM 131', 'Chỉ lệch số tấm, tiền khớp', '0', 'D'],
  ['12', 'Tùy Asahi, Anh Hải – Bắc Việt', 'Chỉ lệch số tấm, tiền khớp', '0', 'D'],
  ['13', 'A Hưng – Trường Thanh, San Hô 3 (bản cũ)', 'Trùng khách đã chuyển', '—', 'E']
];
noi.push(bang([500, 3400, 3238, 1600, 900], ['TT', 'Khách (tên file)', 'Lý do lệch', 'Phần mềm so với file cũ (đ)', 'Phần'],
  TOM, { giua: [0, 4], phai: [3], dam: [1] }));
noi.push(P(r('Dấu “−”: phần mềm tính ra thấp hơn file cũ. “Không tính được”: phần mềm thấy một dòng thiếu kích thước hoặc đơn giá nên chưa ra được tổng.', { italics: true, color: MUTED, size: 18 }), { spacing: { before: 80 } }));

// ---------- Phần A ----------
noi.push(H1('Phần A. Phụ kiện gõ vào cột Ký hiệu (7 file)'));
noi.push(P('Ở sheet Báo giá, các dòng phụ kiện (Vinox, sơn sập, hỗ trợ lắp đặt, vận chuyển) được gõ tên vào cột Ký hiệu (cột B). Số cây thường để ở cột ∑ diện tích (cột G) thay vì cột SL (cột F). File cũ vẫn tính đúng tiền, vì thành tiền = cột G × đơn giá.'));
noi.push(P('Phần mềm lại hiểu cột B là tên tầng (T1, Tr1, M1…) và chỉ nhận một dòng là phụ kiện khi tên nằm ở cột Rộng (cột C), số lượng ở cột SL. Vì vậy phần mềm bỏ sót các khoản này. Có dòng còn bị hiểu thành một tấm kính 1 mm thiếu chiều cao, nên phần mềm không ra được tổng.'));
noi.push(bang([3000, 1500, 3538, 1600], ['Khách', 'Vị trí (sheet Báo giá)', 'Nội dung dòng', 'Tiền bị bỏ sót (đ)'], [
  ['Tùy – A Sahi, KĐT Anh Huy', 'hàng 48 (TT 36)', '“Vionox” ở cột B, SL 0, cột G = 9 cây × 270.000', '2.430.000'],
  ['Anh Công – HP, Nam Hồng', 'hàng 49 (TT 37)', '“Vinox đen xước (cây 3m)” ở cột B, SL 0, cột G = 9 cây × 270.000', '2.430.000'],
  ['Tùy Asahi, Anh Độ – Tân Mỹ', 'hàng 58 (TT 46)', '“Vinox ( cây 3M)” ở cột B, SL 11 × 270.000', '2.970.000'],
  ['Đồng Hải Phát, Đồ Sơn', 'hàng 49 (TT 37)', '“Sơn sập” ở cột B, cột Rộng ghi 1, 1 × 2.000.000', '2.000.000'],
  ['FuCaSi, Chị Bình', 'hàng 52 (TT 40)', '“Hỗ trợ lắp đặt” ở cột B, 1 × 1.000.000', '1.000.000'],
  ['Anh Hùng AV, Thịnh Quang 42', 'hàng 55 (TT 43)', '“Hỗ trợ vận chuyển” ở cột B, không có SL và đơn giá, chỉ gõ thành tiền', '2.000.000'],
  ['Mr Hùng – Cầu Bây', 'hàng 33 (TT 21)', '“Sơn sập” ở cột B, SL 0, cột G = 1 × 1.500.000', '1.500.000']
], { phai: [3], dam: [0] }));
noi.push(cach());
noi.push(nhan('Hai chỗ riêng cần lưu ý thêm:'));
noi.push(bullet([r('Mr Hùng – Cầu Bây: ', { bold: true }), r('tấm 1923 × 1000 ở sheet Gốc nằm hàng 22 (TT 10), nhưng sheet Báo giá để trống hàng 22 và đưa tấm này xuống hàng 32 (TT 20). Phần mềm đọc theo cùng hàng nên không thấy đơn giá của tấm này. Tổng tiền không đổi, chỉ lệch vị trí.')]));
noi.push(bullet([r('Anh Hùng AV, Thịnh Quang 42: ', { bold: true }), r('ô E35 ở sheet Gốc (diện tích tấm TT 23) bị lỗi #REF!, nên dòng TỔNG m² ở sheet Gốc cũng báo #REF!. Sheet Báo giá vẫn đúng (72,131 m²). Nên sửa ô này trên file cũ bằng cách chép công thức từ ô E34.')]));
noi.push(nhan('Anh/chị chọn cách xử lý:'));
noi.push(lua('Bên phần mềm sửa cách đọc file cũ: nhận dòng phụ kiện gõ ở cột Ký hiệu, lấy số lượng theo cột ∑ hoặc theo thành tiền. Không phải sửa file khách nào; các file V2 khác có cùng thói quen gõ cũng tự khớp. Riêng tấm lệch hàng ở Cầu Bây vẫn cần nhân viên đưa về đúng hàng 22.', true));
noi.push(lua('Nhân viên tự sửa từng file cũ: chuyển tên phụ kiện sang cột Rộng (cột C), điền số lượng vào cột SL (cột F), rồi cho phần mềm đọc lại.'));
noi.push(...yKien(2));

// ---------- Phần B ----------
noi.push(H1('Phần B. Số lượng phụ kiện mâu thuẫn ngay trong file cũ (2 file)'));
noi.push(P('Ở hai file này, cột SL và thành tiền của dòng Vinox không khớp nhau. Phần mềm tính theo cột SL. Cần anh/chị cho biết số cây thực tế để chốt đúng số tiền với khách.'));
noi.push(H2('8. Trường Thành – Số 12, ngõ 20 Bùi Xương Trạch, Thanh Xuân'));
noi.push(P('Sheet Báo giá hàng 46 (TT 34) “Vinox (cây 3m)”: cột SL ghi 1, nhưng cột ∑ ghi 10 và thành tiền là 2.700.000, tức là 10 cây × 270.000.'));
noi.push(doiChieu('51.921.838', '49.491.838', '−2.430.000'));
noi.push(nhan('Số Vinox thực tế:'));
noi.push(lua('10 cây (2.700.000) – sửa cột SL hàng 46 thành 10. Tổng giữ 51.921.838.', true));
noi.push(lua('1 cây (270.000) – sửa thành tiền. Tổng còn 49.491.838.'));
noi.push(H2('9. Tùy Asahi – Chị Huyền, TT Kép – Bắc Giang'));
noi.push(P('Sheet Báo giá hàng 42 (TT 30) “Vinox (cây 3m)”: cột SL ghi 3, nhưng cột ∑ ghi 1 và thành tiền là 270.000, tức là chỉ tính 1 cây.'));
noi.push(doiChieu('35.009.496', '35.549.496', '+540.000'));
noi.push(nhan('Số Vinox thực tế:'));
noi.push(lua('3 cây (810.000) – file cũ đang tính thiếu 540.000 của khách. Tổng đúng là 35.549.496.'));
noi.push(lua('1 cây (270.000) – sửa cột SL hàng 42 thành 1. Tổng giữ 35.009.496 như đã báo khách.', true));
noi.push(...yKien(2));

// ---------- Phần C ----------
noi.push(H1('Phần C. Báo giá tính theo kích thước khác số đo (1 file)'));
noi.push(H2('10. A Tình – Thang máy Hải Phát, Căn 39 Vịnh Xanh 2, OCP3, Văn Giang'));
noi.push(P('Cả 27 tấm trong sheet Báo giá đều to hơn sheet Gốc đúng 15 mm mỗi chiều. Ví dụ tấm đầu: sheet Gốc ghi 1293 × 1813, sheet Báo giá ghi 1308 × 1828. Báo giá tính 57,676 m², số đo chỉ có 56,495 m². Phần mềm lấy kích thước ở sheet Gốc (cũng là số dùng để đặt kính nhà máy), nên tính ra thấp hơn.'));
noi.push(doiChieu('42.391.719', '41.523.974', '−867.745'));
noi.push(nhan('Báo giá cho khách này nên tính theo:'));
noi.push(lua('Kích thước Báo giá (+15 mm): đây là cách cố ý tính giá cho công trình này. Phần mềm sẽ nhập theo số đo, rồi ghi riêng giá trị đơn hàng 42.391.719 theo file cũ.', true));
noi.push(lua('Kích thước số đo: Báo giá cũ gõ thừa 15 mm. Giá trị đúng là 41.523.974; cần báo lại khách.'));
noi.push(lua('Số đo ở sheet Gốc đã bị trừ 15 mm sau khi báo giá (kính lọt khung). Nhân viên kiểm tra lại số đo thực tế trước khi chuyển.'));
noi.push(...yKien(2));

// ---------- Phần D ----------
noi.push(H1('Phần D. Tiền khớp, chỉ lệch cách đếm số tấm (2 file)'));
noi.push(P('Hai file này có tổng tiền khớp từng đồng. Chỉ có số tấm ở dòng TỔNG của Báo giá đếm khác phần mềm. Phần mềm chỉ đếm tấm kính có đủ kích thước. Có thể chuyển ngay.'));
noi.push(H2('11. Trường Thanh – A Hưng, Bà Song DLBM 131, Vin 3'));
noi.push(P('Dòng TỔNG của Báo giá cộng cả 10 cây V inox như 10 tấm, 10 m² (51 tấm, 94,647 m²). Phần mềm đếm 41 tấm kính, 84,647 m². Tổng giá trị đều là 62.799.562.'));
noi.push(H2('12. Tùy Asahi – Anh Hải, Bắc Việt, Xương Giang'));
noi.push(P('Dòng TỔNG của Báo giá đếm thêm 2 dòng trống 0 × 0 có SL 1 (hàng 21, 22), nên ra 40 tấm; thực tế 38 tấm. Tổng giá trị đều là 48.589.721.'));
noi.push(P([r('Cần xem thêm: ', { bold: true }), r('sheet Gốc và sheet Báo giá chia tầng lệch nhau 1 dòng. Sheet Gốc: T2 là TT 11–20, T3 là TT 21–30, T4 là TT 31–40. Sheet Báo giá: T2 là TT 11–19, T3 là TT 20–31, T4 là TT 32–40. Phần mềm xếp tầng theo sheet Gốc.')]));
noi.push(nhan('Anh/chị chọn:'));
noi.push(lua('Đồng ý chuyển cả hai file như hiện tại.', true));
noi.push(lua('Riêng Anh Hải: cách chia tầng của sheet Báo giá mới đúng. Nhân viên sửa cột Ký hiệu ở sheet Gốc trước (hàng 32 ghi T3, hàng 33 để trống, hàng 43 để trống, hàng 44 ghi T4), rồi mới chuyển.'));
noi.push(...yKien(1));

// ---------- Phần E ----------
noi.push(H1('Phần E. File trùng (1 file)'));
noi.push(H2('13. A Hưng – Trường Thanh, San Hô 3 – Vin 2 (file tạo sáng 01/12/2026)'));
noi.push(P('Đây là bản nháp đầu của khách “Anh – Trường Thanh San Hô 3 – Vin 2”. Bản làm lại ngay hôm đó đã chuyển sang V3. Hai file có cùng 41 tấm, cùng 85,668 m², chưa có đơn giá. Bản nháp còn nhiều dòng trống 0 × 0, nên dòng TỔNG đếm thành 126 tấm.'));
noi.push(lua('Không chuyển file này (chỉ giữ bản đã chuyển).', true));
noi.push(lua('Hai file là hai công trình khác nhau, cần chuyển cả hai.'));
noi.push(...yKien(1));

// ---------- Phần F: đề xuất chỉnh sửa ----------
noi.push(H1('Phần F. Đề xuất chỉnh sửa – anh/chị duyệt'));
noi.push(P('Bảng dưới gom lại các chỉnh sửa bên làm phần mềm đề xuất cho từng file, kèm ai làm và tổng giá trị sau khi sửa. Anh/chị đánh dấu ☐ ở cột Duyệt cho dòng đồng ý; dòng muốn đổi thì ghi ở phần ý kiến bên dưới.'));
noi.push(P([r('PM', { bold: true }), r(' = bên làm phần mềm sửa cách đọc file cũ (làm một lần, dùng cho mọi file). '), r('NV', { bold: true }), r(' = nhân viên sửa ô trên file khách cũ.')], { spacing: { after: 120 } }));
const DX = [
  ['1', 'Tùy – A Sahi, Anh Huy', 'PM nhận dòng “Vionox” 9 cây ở cột Ký hiệu.', 'PM', '47.113.459'],
  ['2', 'Anh Công – HP, Nam Hồng', 'PM nhận dòng “Vinox đen xước” 9 cây ở cột Ký hiệu.', 'PM', '56.149.601'],
  ['3', 'Tùy Asahi, Anh Độ', 'PM nhận dòng “Vinox” 11 cây ở cột Ký hiệu.', 'PM', '60.895.192'],
  ['4', 'Đồng Hải Phát, Đồ Sơn', 'PM nhận dòng “Sơn sập” 2.000.000 ở cột Ký hiệu, bỏ số 1 mm ở hàng đó.', 'PM', '41.964.823'],
  ['5', 'FuCaSi, Chị Bình', 'PM nhận dòng “Hỗ trợ lắp đặt” 1.000.000 ở cột Ký hiệu.', 'PM', '43.324.884'],
  ['6', 'Anh Hùng AV, Thịnh Quang 42', 'PM nhận “Hỗ trợ vận chuyển” là 1 khoản 2.000.000 (lấy theo thành tiền). NV sửa ô E35 sheet Gốc (#REF!): chép công thức từ E34.', 'PM + NV', '49.606.434'],
  ['7', 'Mr Hùng – Cầu Bây', 'PM nhận dòng “Sơn sập” 1.500.000. NV ở sheet Báo giá: chuyển tấm 1923 × 1000 (SL 1, đơn giá 660.000) từ hàng 32 về hàng 22 cho khớp sheet Gốc.', 'PM + NV', '20.902.268'],
  ['8', 'Trường Thành, Bùi Xương Trạch', 'NV sửa cột SL hàng 46 (Vinox) từ 1 thành 10 cây, đúng với thành tiền 2.700.000.', 'NV', '51.921.838'],
  ['9', 'Tùy Asahi – Chị Huyền', 'Giữ đúng số đã báo khách: NV sửa cột SL hàng 42 (Vinox) từ 3 thành 1 cây. Nếu thực tế lắp 3 cây thì để nguyên SL 3 và báo khách thêm 540.000.', 'NV', '35.009.496'],
  ['10', 'A Tình – Thang máy Hải Phát', 'Chuyển theo số đo ở sheet Gốc (để đặt kính đúng). Giá trị đơn hàng giữ 42.391.719 như đã báo khách. Chưa chốt báo giá trên phần mềm cho đến khi NV xác nhận kích thước +15 mm là cố ý.', 'PM + NV', '42.391.719'],
  ['11', 'Trường Thanh – A Hưng, Ba Sông', 'Chuyển ngay, không sửa gì.', '—', '62.799.562'],
  ['12', 'Tùy Asahi, Anh Hải – Bắc Việt', 'Chuyển ngay. NV xem lại chia tầng (TT 20 và TT 31), sửa trên phần mềm sau nếu cần.', 'NV', '48.589.721'],
  ['13', 'A Hưng – Trường Thanh, San Hô 3 (bản cũ)', 'Không chuyển (trùng khách đã chuyển).', '—', '—']
];
noi.push(bang([450, 2200, 3988, 900, 1300, 800], ['TT', 'Khách', 'Chỉnh sửa đề xuất', 'Ai làm', 'Tổng sau sửa (đ)', 'Duyệt'],
  DX.map(d => [...d, '☐']), { giua: [0, 3, 5], phai: [4], dam: [1] }));
noi.push(cach());
noi.push(...oNen('Sau khi anh/chị duyệt:',
  'Bên làm phần mềm sửa cách đọc file cũ và chạy kiểm thử, rồi đưa bản mới lên app.',
  'Nhân viên sửa các ô ghi “NV” trên file khách cũ.',
  'Quản trị vào Cài đặt → Dữ liệu cũ, đọc lại 12 file (trừ file trùng). File nào khớp thì nhập; báo giá được chốt bản 1 theo đúng tổng ở cột “Tổng sau sửa”.'));
noi.push(...yKien(3));

// ---------- Ghi chú chung ----------
noi.push(H1('Ghi chú cho nhân viên khi làm file mới'));
noi.push(P('Dù anh/chị chọn cách nào ở Phần A, các file sau nên ghi theo đúng mẫu để số liệu sạch:'));
noi.push(bullet([r('Phụ kiện: ', { bold: true }), r('gõ tên ở cột Rộng (cột C), số lượng ở cột SL (cột F), đơn giá ở cột H.')]));
noi.push(bullet([r('Không thêm hoặc dời dòng ', { bold: true }), r('chỉ ở sheet Báo giá. Thêm tấm thì thêm ở sheet Gốc để các sheet đi cùng hàng.')]));
noi.push(bullet([r('Không gõ đè thành tiền: ', { bold: true }), r('sửa số lượng hoặc đơn giá để thành tiền tự tính.')]));

// ---------- Xác nhận ----------
noi.push(H1('Xác nhận'));
noi.push(P('Người duyệt: .................................................................    Chức vụ: ......................................', { spacing: { before: 200, after: 300 } }));
noi.push(P('Ngày: ......../......../20........                    Ký tên: ....................................................'));

// ---------- Tài liệu ----------
const hd = (size, before, after, color = DARK) => ({ run: { font: 'Arial', size, bold: true, color }, paragraph: { spacing: { before, after }, keepNext: true, keepLines: true } });
const doc = new Document({
  creator: 'Thành Kính V3', title: 'Đối chiếu 13 file khách chưa chuyển sang Thành Kính V3',
  styles: {
    default: { document: { run: { font: 'Arial', size: 22, color: '1F2933' }, paragraph: { spacing: { line: 276 } } } },
    paragraphStyles: [
      { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', run: { font: 'Arial', size: 34, bold: true, color: DARK }, paragraph: { spacing: { before: 0, after: 60 }, keepNext: true } },
      Object.assign({ id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true }, hd(28, 360, 140, TEAL), { paragraph: { spacing: { before: 360, after: 140 }, keepNext: true, keepLines: true, outlineLevel: 0, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: TEAL, space: 4 } } } }),
      Object.assign({ id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true }, hd(24, 280, 100), { paragraph: { spacing: { before: 280, after: 100 }, keepNext: true, keepLines: true, outlineLevel: 1 } })
    ]
  },
  numbering: { config: [{ reference: 'cham', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [r('Thành Kính V3 – Đối chiếu file lệch · Trang ', { size: 16, color: MUTED }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: MUTED })] })] }) },
    children: noi
  }]
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(RA, b); console.log('Đã ghi', RA, b.length, 'byte'); });
