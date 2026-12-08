/**
 * Tạo CAU-HOI-CHOT.docx: các câu hỏi và quyết định tạm gửi khách chốt (bản 08/12/2026).
 * Sửa nội dung ở phần "Nội dung" bên dưới rồi chạy:  node tao-cau-hoi.js [đường dẫn ra]
 * Mặc định ghi đè CAU-HOI-CHOT.docx cạnh file này.
 * Cần gói npm `docx` (không có trong repo): cài tạm ở thư mục khác, rồi chạy với NODE_PATH=<thư mục đó>/node_modules.
 */
const fs = require('fs'), path = require('path');
const RA = process.argv[2] || path.join(__dirname, 'CAU-HOI-CHOT.docx');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, BorderStyle, PositionalTab, PositionalTabAlignment, PositionalTabRelativeTo, PositionalTabLeader, LevelFormat, HeadingLevel, ExternalHyperlink, Footer, PageNumber
} = require('docx');

const TEAL = '0F766E', DARK = '0E2A2B', MUTED = '555555', FILL = 'E6F2F1', FILL2 = 'F4F7F7';
const W = 11906 - 2 * 1134; // độ rộng vùng chữ (DXA)

// ---------- Khối dựng ----------
const r = (text, o = {}) => new TextRun(Object.assign({ text }, o));
const P = (kids, o = {}) => new Paragraph(Object.assign({ children: (Array.isArray(kids) ? kids : [kids]).map(k => typeof k === 'string' ? r(k) : k), spacing: { after: 100 } }, o));
const H1 = t => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [r(t)] });
const H2 = t => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [r(t)] });
const bullet = (kids, lv = 0) => P(kids, { numbering: { reference: 'cham', level: lv }, spacing: { after: 60 } });
const lua = (chu, deXuat, thut = 0) => P([r('☐  ', { size: 24 }), r(chu), deXuat ? r('  (Đề xuất)', { bold: true, color: TEAL }) : null].filter(Boolean),
  { indent: { left: 360 + thut, hanging: 360 }, spacing: { after: 80 } });
const nhan = t => P(r(t, { bold: true }), { spacing: { before: 120, after: 60 }, keepNext: true });
const dongGhi = (n = 3) => Array.from({ length: n }, () => new Paragraph({
  children: [new TextRun({ children: [new PositionalTab({ alignment: PositionalTabAlignment.RIGHT, relativeTo: PositionalTabRelativeTo.MARGIN, leader: PositionalTabLeader.DOT })], color: '999999' })],
  spacing: { before: 160, after: 0 }
}));
const yKien = (n = 3) => [nhan('Ý kiến / ghi chú của anh/chị:'), ...dongGhi(n)];
// Ô "Phần mềm đang tạm làm": nền nhạt, viền trái xanh.
const dangLam = (...cau) => cau.map((c, i) => new Paragraph({
  children: [i === 0 ? r('Phần mềm đang tạm làm: ', { bold: true, color: TEAL }) : null, ...(Array.isArray(c) ? c : [r(c)])].filter(Boolean),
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
      alignment: x.giua ? AlignmentType.CENTER : AlignmentType.LEFT, spacing: { after: 0 },
      children: [r(String(s), { bold: !!x.dam, size: 20, color: x.mau })]
    }))
  });
  return new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: cot,
    rows: [
      new TableRow({ tableHeader: true, children: dau.map((t, i) => o2(t, cot[i], { fill: FILL, dam: true, giua: (o.giua || []).includes(i) })) }),
      ...dong.map((d, k) => new TableRow({ cantSplit: true, children: d.map((t, i) => o2(t, cot[i], {
        giua: (o.giua || []).includes(i), dam: (o.dam || []).includes(i) || (o.dongDam || []).includes(k),
        mau: (o.mauCot || {})[i], fill: (o.dongNen || []).includes(k) ? FILL2 : undefined
      })) }))
    ]
  });
}
const cach = () => P('', { spacing: { after: 60 } });

// ---------- Nội dung ----------
const noi = [];
noi.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [r('Thành Kính V3 – Các điểm cần anh/chị chốt')] }));
noi.push(P(r('Bản cập nhật ngày 08/12/2026 – thay cho bản gửi trước', { italics: true, color: MUTED }), { spacing: { after: 200 } }));

noi.push(P('Phần mềm Thành Kính V3 đã làm xong các màn hình chính: Hôm nay, Công trình, Tiến độ, Số đo, Báo giá, Đặt kính, Nghiệm thu, Thu chi, Vật tư, Lịch thi công, Cài đặt, Hồ sơ & lịch sử, cùng sao lưu tự động và chế độ tối.'));
noi.push(P('Ở những chỗ chưa có câu trả lời của anh/chị, phần mềm đang tạm làm theo phương án đề xuất. Tài liệu này gom lại các chỗ đó để anh/chị chốt. Tài liệu gồm hai loại:'));
noi.push(bullet([r('Phần A – F: ', { bold: true }), r('câu hỏi cần anh/chị chọn phương án hoặc gửi thông tin. Mỗi câu có ô “Phần mềm đang tạm làm” cho biết phần mềm hiện chạy thế nào.')]));
noi.push(bullet([r('Phần G: ', { bold: true }), r('các quy tắc nhỏ phần mềm đang dùng. Anh/chị chỉ cần đánh dấu Đồng ý, hoặc ghi chỗ muốn đổi.')]));
noi.push(P([r('Cách trả lời: ', { bold: true }), r('đánh dấu vào ô ☐ của phương án anh/chị chọn và ghi thêm ý kiến nếu có. Phương án có chữ “(Đề xuất)” là cách bên làm phần mềm khuyên dùng. Câu nào chưa trả lời thì phần mềm giữ cách đang tạm làm; sau này vẫn đổi được mà không phải làm lại.')], { spacing: { before: 100, after: 100 } }));
noi.push(P(r('Các câu 1 – 4 và câu 14 (ghi “Gấp”) cần chốt sớm nhất vì ảnh hưởng tới phần đang làm.', { bold: true, color: TEAL })));

// Tóm tắt
noi.push(H1('Tóm tắt'));
const TOM = [
  ['1', 'Bản in chứng từ: giữ y hệt hay làm gọn', 'Giữ y hệt bố cục sheet cũ', 'Gấp'],
  ['2', 'Duyệt giao diện', 'Làm theo bản thiết kế', 'Gấp'],
  ['3', 'Nghiệm thu theo kết quả; việc để đợt sau', 'Theo đề xuất', 'Gấp'],
  ['4', 'Bước mới thêm vào quy trình áp cho công trình nào', 'Chỉ công trình tạo từ ngày thêm bước', 'Gấp'],
  ['5', 'Cách làm tròn tiền', 'Chỉ làm tròn tổng', ''],
  ['6', 'Cách nhập đơn giá', 'Một giá chung, sửa riêng khi cần', ''],
  ['7', 'Mã công trình', 'TK-26-031', ''],
  ['8', 'Cách tính tiền kính nhập (giá vốn)', 'm² đặt nhà máy × giá nhập', ''],
  ['9', 'Chuyển khách cũ sang hệ mới', 'Khách chưa tới Bước 4', ''],
  ['10', 'Tấm không có ký hiệu tầng (“nhóm M”)', 'Tính như Phủ bì', ''],
  ['11', 'Sập sơn ngoài: quy trình cắt phôi sơn', 'Chỉ tính để tham khảo, chưa giao thợ', 'Cần mô tả'],
  ['12', 'Tấm mặt trước: trán và sườn', 'Chưa tự tính được, cần người xác nhận', ''],
  ['13', 'Quản lý tồn kho vật tư', 'Chưa quản lý tồn kho', ''],
  ['14', 'Thợ có dùng phần mềm bằng Gmail không', 'Chỉ cấp Gmail cho thợ tin cậy', 'Gấp'],
  ['15', 'Thông tin cần anh/chị gửi', '—', 'Cần gửi'],
  ['G', 'Các quy tắc nhỏ đang dùng (17 dòng)', 'Xem bảng phần G', '']
];
noi.push(bang([700, 3900, 3638, 1400], ['Câu', 'Nội dung', 'Phần mềm đang tạm làm', 'Mức độ'], TOM,
  { giua: [0, 3], dam: [0], mauCot: { 3: TEAL } }));

// ---------- Phần A ----------
noi.push(H1('Phần A. Cần chốt sớm'));

noi.push(H2('Câu 1. Bản in chứng từ'));
noi.push(P('Hiện nay mỗi khách có 5 sheet in: Bảng Số Liệu Gốc, Bảng Chốt Báo Giá Khách Hàng, Bảng Đặt Hàng Nhà Máy, In Bảng Kê và Biên Bản. Trong hệ mới, số đo chỉ nhập một lần; các bản in được tạo ra từ số đo đó khi bấm In.'));
noi.push(...dangLam('Các bản in Báo giá, Đặt hàng nhà máy, Bảng kê và Biên bản làm theo bố cục sheet cũ, in ra giấy A4 hoặc lưu PDF. Đã so từng số với công trình Đồng Hải Phát: khớp.'));
noi.push(nhan('Anh/chị muốn bản in trông như thế nào? Chọn một phương án:'));
noi.push(lua('A. Giữ y hệt bố cục sheet hiện nay. Dễ đối chiếu với file cũ khi nghiệm thu.', true));
noi.push(lua('B. Làm gọn lại: trang 1 báo giá gộp theo tầng (mỗi tầng một dòng tổng), trang 2 là chi tiết từng tấm.'));
noi.push(lua('C. Có cả hai, chọn kiểu khi bấm In (làm A trước, B làm thêm sau).'));
noi.push(nhan('Anh/chị xem giúp thêm hai điểm đặt tạm:'));
noi.push(P('a) Tên hai bản in: “Bảng Kê Khối Lượng” và “Biên Bản Nghiệm Thu – Bàn Giao”.', { indent: { left: 360 } }));
noi.push(lua('Đồng ý          ☐  Đổi thành: ..................................................................', false, 360));
noi.push(P('b) Ô chữ ký ở Biên bản: “Đại diện bên A (khách hàng)” và “Đại diện bên B (thi công)”, dưới mỗi ô ghi “(Ký, ghi rõ họ tên)”. Bảng kê dùng “Đại diện bên A” và “Đại diện bên B”.', { indent: { left: 360 } }));
noi.push(lua('Đồng ý          ☐  Đổi thành: ..................................................................', false, 360));
noi.push(P('c) Để so bản in chắc chắn hơn, anh/chị chọn giúp 2 công trình khác (ngoài Đồng Hải Phát) để đối chiếu:', { indent: { left: 360 } }));
noi.push(P('Công trình 1: ................................................    Công trình 2: ................................................', { indent: { left: 360 }, spacing: { before: 160, after: 100 } }));
noi.push(...yKien(2));

noi.push(H2('Câu 2. Duyệt giao diện'));
noi.push(P('Bản thiết kế các màn hình chính xem tại đường link sau (cần đăng nhập Claude):'));
noi.push(P(new ExternalHyperlink({ link: 'https://claude.ai/artifact/FAi22DfAWZhf8Evv39TDhE', children: [r('https://claude.ai/artifact/FAi22DfAWZhf8Evv39TDhE', { style: 'Hyperlink' })] }), { indent: { left: 360 } }));
noi.push(...dangLam('Đã làm theo bản thiết kế này. Các màn Hôm nay, Công trình, Tiến độ, Số đo, Báo giá, Đặt kính, Nghiệm thu, Thu chi, Vật tư đã chạy thử được, cả trên máy tính và điện thoại. Anh/chị có thể mở phần mềm để xem trực tiếp.'));
noi.push(nhan('Chọn một phương án:'));
noi.push(lua('A. Duyệt, làm tiếp theo giao diện này.', true));
noi.push(lua('B. Duyệt, nhưng cần sửa một số chỗ (ghi bên dưới: màn nào, sửa gì).'));
noi.push(lua('C. Chưa duyệt, cần gặp trao đổi lại.'));
noi.push(...yKien(3));

noi.push(H2('Câu 3. Nghiệm thu theo kết quả và các việc để đợt sau'));
noi.push(P('File cũ có các chức năng thêm/xóa hàng trên 5 sheet và quét, đồng bộ giữa các file khách. Hệ mới không cần các chức năng này vì số đo chỉ nhập một lần và mọi bản in đều lấy từ đó. Do vậy một số yêu cầu trong danh sách 107 yêu cầu sẽ được kiểm theo kết quả thay vì theo cách làm cũ.'));
noi.push(P([r('Ví dụ: ', { italics: true }), r('yêu cầu “giữ công thức đúng vùng khi chèn hàng” sẽ được kiểm bằng “thêm một tấm vào giữa tầng, cả các bản in đều ra đúng số”.', { italics: true })]));
noi.push(nhan('a) Nghiệm thu theo kết quả cho các nhóm yêu cầu này:'));
noi.push(lua('Đồng ý nghiệm thu theo kết quả.', true));
noi.push(lua('Không đồng ý, cần giữ nguyên các yêu cầu sau (ghi số yêu cầu): ......................................................'));
noi.push(nhan('b) Các việc đề nghị để sang đợt sau (không tính là bỏ sót trong đợt này):'));
noi.push(bullet('Nhập số đo từ ảnh chụp hoặc dùng AI đọc số đo (YC-021, YC-022).'));
noi.push(bullet('Chữ ký điện tử trên chứng từ (YC-093).'));
noi.push(bullet('Kết nối với phần mềm khác qua API (YC-106).'));
noi.push(lua('Đồng ý để sang đợt sau.', true));
noi.push(lua('Cần làm ngay trong đợt này (ghi rõ việc nào): ............................................................................'));
noi.push(...yKien(2));

noi.push(H2('Câu 4. Bước mới thêm vào quy trình áp cho công trình nào'));
noi.push(P('Trong Cài đặt, quản trị có thể thêm, đổi tên, sắp xếp hoặc ẩn các bước của quy trình (Bước 1 đo, Bước 4 đặt kính nhà máy…). Khi thêm một bước mới, cần quyết định bước đó áp cho những công trình nào.'));
noi.push(...dangLam('Bước mới chỉ áp cho công trình tạo từ ngày thêm bước. Công trình đang làm giữ quy trình cũ, trừ khi đã có người ghi vào bước mới đó.'));
noi.push(nhan('Chọn một phương án:'));
noi.push(lua('A. Chỉ áp cho công trình tạo từ ngày thêm bước. Công trình đang làm không bị thêm việc, không bị báo trễ ở một bước đã đi qua.', true));
noi.push(lua('B. Áp cho cả công trình đang làm: bước mới hiện ở trạng thái “Chưa làm”. Công trình đã đi qua vị trí bước đó sẽ phải đánh dấu xong bằng tay.'));
noi.push(...yKien(2));

// ---------- Phần B ----------
noi.push(H1('Phần B. Tính tiền'));

noi.push(H2('Câu 5. Làm tròn tiền'));
noi.push(P('Khi tính thành tiền (m² × đơn giá), số tiền thường có số lẻ. Ví dụ công trình Đồng Hải Phát: tổng chưa làm tròn là 78.046.340,02 đ.'));
noi.push(...dangLam('Chỉ làm tròn số tổng cuối cùng (ra đúng 78.046.340 đ như file cũ). Trong màn Báo giá có nút chuyển sang làm tròn từng dòng cho riêng một báo giá nếu cần.'));
noi.push(nhan('Chọn một phương án:'));
noi.push(lua('A. Chỉ làm tròn số tổng cuối cùng → 78.046.340 đ, giống file hiện nay.', true));
noi.push(lua('B. Làm tròn từng dòng (hoặc từng tầng) rồi cộng lại → có thể lệch vài đồng, ví dụ 78.046.342 đ.'));
noi.push(...yKien(2));

noi.push(H2('Câu 6. Cách nhập đơn giá'));
noi.push(P('Một công trình có nhiều tầng (T1, T2…, Phủ bì). Hiện nay đơn giá được gõ ở từng dòng trên bảng báo giá.'));
noi.push(...dangLam('Nhập một đơn giá chung cho cả công trình; tầng nào hoặc tấm nào khác giá thì sửa riêng tầng/tấm đó. Nếu muốn mỗi tầng một giá thì sửa giá của từng tầng, không cần đổi phần mềm.'));
noi.push(nhan('Chọn một phương án:'));
noi.push(lua('A. Một đơn giá chung; tầng hoặc tấm nào khác giá thì sửa riêng.', true));
noi.push(lua('B. Mỗi tầng bắt buộc nhập đơn giá riêng.'));
noi.push(...yKien(2));

noi.push(H2('Câu 7. Mã công trình'));
noi.push(P('Mỗi công trình có một mã ngắn để tìm nhanh và ghi trên chứng từ.'));
noi.push(...dangLam('Dạng TK-26-031: TK = Thành Kính, 26 = năm 2026, 031 = công trình thứ 31 trong năm.'));
noi.push(nhan('Chọn một phương án:'));
noi.push(lua('A. Đồng ý dạng TK-26-031.', true));
noi.push(lua('B. Dùng dạng khác (ghi mẫu bên dưới).'));
noi.push(...yKien(2));

noi.push(H2('Câu 8. Tiền kính nhập (giá vốn kính)'));
noi.push(P('Khi chốt đơn Đặt kính nhà máy, phần mềm tự ghi một khoản chi “kính nhập” vào Thu chi của công trình để tính lãi gộp. Cần biết cách tính khoản này cho khớp với sheet Tài chính anh/chị đang dùng.'));
noi.push(...dangLam('Tiền kính nhập = số m² đặt nhà máy (sau khi đã trừ kích thước) × giá nhập mỗi m². Giá nhập nhập một lần cho cả đơn, tầng nào khác giá thì sửa riêng.'));
noi.push(nhan('Chọn một phương án:'));
noi.push(lua('A. Tính theo m² đặt nhà máy (sau khi trừ) × giá nhập.', true));
noi.push(lua('B. Tính theo m² báo giá khách (trước khi trừ) × giá nhập.'));
noi.push(lua('C. Không tự tính; gõ tay số tiền theo hóa đơn nhà máy.'));
noi.push(...yKien(2));

// ---------- Phần C ----------
noi.push(H1('Phần C. Chuyển khách cũ sang hệ mới'));

noi.push(H2('Câu 9. Chuyển những khách nào, từ ngày nào'));
noi.push(P('Khi hệ mới chạy chính thức, công trình mới sẽ tạo trên hệ mới. Với khách đang làm dở trên file cũ, phần mềm có thể đọc file cũ để chuyển sang (không sửa file cũ).'));
noi.push(...dangLam('Chưa chuyển khách nào. Phần chuyển dữ liệu sẽ làm theo phương án anh/chị chọn ở câu này.'));
noi.push(nhan('Chọn một phương án:'));
noi.push(lua('A. Chuyển khách chưa tới Bước 4 (Đặt kính nhà máy); khách đã qua Bước 4 làm nốt trên file cũ cho tới khi xong.', true));
noi.push(lua('B. Chuyển tất cả khách đang làm dở.'));
noi.push(lua('C. Không chuyển; chỉ công trình mới làm trên hệ mới.'));
noi.push(P('Ngày bắt đầu dùng hệ mới cho công trình mới: ......../......../20........', { spacing: { before: 200, after: 100 } }));
noi.push(...yKien(2));

noi.push(H2('Câu 10. Tấm kính không có ký hiệu tầng (“nhóm M”)'));
noi.push(P('Trong file Đồng Hải Phát có 8 tấm 466 × 2300 (dòng 50 – 57) không ghi ký hiệu tầng và nằm ngay sau nhóm Phủ bì. Khi chuyển dữ liệu và tính vật tư, phần mềm cần biết các tấm loại này thuộc nhóm nào. Hiện nay Bảng Đặt Hàng Nhà Máy không trừ 15 mm cho các dòng này, tức là đang tính như Phủ bì.'));
noi.push(...dangLam('Xếp các tấm này vào nhóm Phủ bì (không trừ kích thước khi đặt nhà máy).'));
noi.push(nhan('Chọn một phương án:'));
noi.push(lua('A. Tính như Phủ bì (không trừ kích thước khi đặt nhà máy).', true));
noi.push(lua('B. Tính như Lọt khung (trừ 15 mm mỗi chiều).'));
noi.push(lua('C. Là loại khác (ghi rõ bên dưới: tên gọi, cách lắp, có dùng sập/keo/bát không).'));
noi.push(...yKien(2));

// ---------- Phần D ----------
noi.push(H1('Phần D. Vật tư và cắt sập'));
noi.push(P('Phần mềm đã tính được số cây sập, keo, bát, V inox theo các quy tắc anh/chị đã chốt. Với công trình Đồng Hải Phát ra 44 cây sập, 22 keo, 14 V inox, khớp với file cũ. Còn ba điểm dưới đây chưa có quy tắc.'));

noi.push(H2('Câu 11. Sập sơn ngoài'));
noi.push(P('Với màu sập có sẵn (ghi, trắng, cà phê, đen), phần mềm xếp cắt từ cây nguyên 6 m.'));
noi.push(...dangLam('Với sập sơn ngoài, phần mềm chỉ đưa số cây và bảng cắt để tham khảo, có dòng nhắc trên bản in, chưa giao phiếu cắt cho thợ. Đơn vật tư có một dòng “Gia công / sơn sập” chưa có số lượng.'));
noi.push(nhan('Anh/chị cho biết:'));
noi.push(P('a) Sập sơn ngoài được cắt trước rồi mới mang đi sơn, hay sơn cả cây rồi mới cắt?', { indent: { left: 360 } }));
noi.push(P('b) Khi gửi đi sơn có cần cộng thêm độ dư cho mỗi đoạn hoặc mỗi cây không? Nếu có thì bao nhiêu mm?', { indent: { left: 360 } }));
noi.push(P('c) Đơn gửi sơn cần ghi những gì (màu, số cây/số đoạn, nơi sơn…)? Tính tiền sơn theo cây, theo mét hay theo đơn?', { indent: { left: 360 } }));
noi.push(...yKien(4));

noi.push(H2('Câu 12. Tấm mặt trước: trán và sườn'));
noi.push(P('Ở các nhóm mặt trước (Tr1 – Tr7), số bát phụ thuộc vai trò từng tấm: trán (Cao ≤ 500 mm → 2 bát; Cao > 500 mm → 4 bát), sườn 2 bát. File hiện nay không ghi tấm nào là trán, tấm nào là sườn, nên phần mềm chưa tự biết được.'));
noi.push(...dangLam('Báo “Cần xác nhận” ở tab Vật tư; người lập đơn tự sửa số bát trước khi chốt.'));
noi.push(nhan('Chọn một phương án:'));
noi.push(lua('A. Khi nhập số đo, người nhập đánh dấu mỗi tấm mặt trước là Trán / Sườn trái / Sườn phải.', true));
noi.push(lua('B. Phần mềm tự đoán theo quy ước (ghi rõ quy ước bên dưới, ví dụ “dòng đầu của nhóm là trán”).'));
noi.push(...yKien(2));

noi.push(H2('Câu 13. Tồn kho vật tư'));
noi.push(P('Danh sách nhà cung cấp và giá mặc định từng loại vật tư đã nhập được trong Cài đặt. Còn lại câu hỏi có cần quản lý tồn kho hay không.'));
noi.push(...dangLam('Chưa quản lý tồn kho. Sập thừa sau khi cắt chỉ được liệt kê trên phiếu cắt, không trừ vào kho.'));
noi.push(nhan('Chọn một phương án:'));
noi.push(lua('A. Chưa cần quản lý tồn kho.', true));
noi.push(lua('B. Quản lý tồn kho: sập thừa được nhập kho và dùng lại cho công trình sau (làm thêm ở đợt sau).'));
noi.push(...yKien(2));

// ---------- Phần E ----------
noi.push(H1('Phần E. Quyền của thợ'));
noi.push(H2('Câu 14. Thợ có dùng phần mềm bằng Gmail không'));
noi.push(P('Trong phần mềm, thợ chỉ thấy công trình và việc được giao cho mình, không thấy số tiền nào. Tuy vậy, cũng như nhân viên (xem phần H), thợ muốn đăng nhập phần mềm thì Gmail của thợ phải có quyền sửa file dữ liệu. Nếu thợ tự mở thẳng file dữ liệu trên Google Drive thì sẽ thấy toàn bộ dữ liệu, kể cả giá và công nợ của mọi công trình.'));
noi.push(P('Thợ không có Gmail trong phần mềm vẫn có tên trong danh sách để giao việc; người giao việc báo lịch cho thợ như hiện nay.'));
noi.push(...dangLam('Thợ nào được nhập Gmail trong Cài đặt thì được cấp quyền và dùng phần mềm. Thợ để trống Gmail thì không dùng phần mềm.'));
noi.push(nhan('Chọn một phương án:'));
noi.push(lua('A. Chỉ cấp Gmail cho thợ tin cậy (ví dụ tổ trưởng); các thợ khác không dùng phần mềm.', true));
noi.push(lua('B. Cấp Gmail cho mọi thợ, chấp nhận việc thợ có thể mở file dữ liệu.'));
noi.push(lua('C. Không thợ nào dùng phần mềm.'));
noi.push(...yKien(2));

// ---------- Phần F ----------
noi.push(H1('Phần F. Thông tin cần anh/chị gửi'));
noi.push(H2('Câu 15. Thông tin để cài đặt phần mềm'));
noi.push(P('Các thông tin dưới đây dùng để điền sẵn vào Cài đặt. Ô nào để trống thì bản in bỏ dòng đó.'));
noi.push(nhan('a) Thông tin công ty in trên báo giá, bảng kê, biên bản:'));
const CTY = [
  ['Tên công ty', ''], ['Địa chỉ', ''], ['Điện thoại', ''], ['Mã số thuế', ''], ['Email', ''], ['Website (nếu có)', ''],
  ['Số tài khoản (in trên báo giá để khách chuyển khoản)', ''], ['Ngân hàng', ''], ['Chủ tài khoản', ''],
  ['Người đại diện ký biên bản', ''], ['Chức vụ người đại diện', ''], ['Logo (gửi kèm file ảnh, nếu có)', '']
];
noi.push(bang([3800, W - 3800], ['Mục', 'Anh/chị điền'], CTY));
noi.push(nhan('b) Danh sách người dùng phần mềm:'));
noi.push(P('Mỗi người một dòng. Gmail dùng để đăng nhập (thợ không dùng phần mềm thì để trống Gmail). Vai trò: Quản trị (mọi việc, cả Cài đặt), Nhân viên (công trình, số đo, báo giá, thu chi), Thợ (chỉ việc của mình, không thấy tiền), Xem (chỉ xem).', { spacing: { after: 100 } }));
noi.push(bang([600, 3000, 3638, 2400], ['TT', 'Tên (ghi vào ô Người phụ trách)', 'Gmail', 'Vai trò'],
  Array.from({ length: 6 }, (_, i) => [String(i + 1), '', '', '']), { giua: [0] }));
noi.push(nhan('c) Danh sách nhà cung cấp:'));
noi.push(bang([600, 3000, 2200, 3838], ['TT', 'Tên nhà cung cấp', 'Điện thoại', 'Cung cấp gì (kính, sập, keo, bát…)'],
  Array.from({ length: 5 }, (_, i) => [String(i + 1), '', '', '']), { giua: [0] }));
noi.push(P('Có thể gửi riêng bằng ảnh chụp hoặc tin nhắn nếu bảng không đủ chỗ.', { spacing: { before: 100 } }));

// ---------- Phần F ----------
noi.push(H1('Phần G. Các quy tắc nhỏ phần mềm đang dùng'));
noi.push(P('Mỗi dòng là một cách phần mềm đang làm. Anh/chị đánh dấu ☐ ở cột Đồng ý. Dòng nào muốn đổi thì ghi số dòng và cách muốn đổi ở cuối bảng.'));
const F = [
  ['Ghi tiền khách trả', 'Mỗi lần nhận tiền lập một phiếu thu (ngày, số tiền, người thu, hình thức, ghi chú), gắn được vào một bước. Tổng đã thu, còn nợ tự cộng; vẫn xem được tiền theo từng bước như cũ. Thay cho ô “Tiền liên quan” mỗi bước một ô.'],
  ['Hình thức thu', 'Tiền mặt hoặc Chuyển khoản; để trống được.'],
  ['Công trình chưa chốt báo giá', 'Còn nợ và lãi gộp hiện “Chưa xác định” (khác với 0 đ), không cộng vào tổng công nợ; số đã thu vẫn được cộng.'],
  ['Lãi gộp', 'Bằng giá trị báo giá đã chốt trừ tổng chi phí của công trình. Không tính theo số tiền đã thu.'],
  ['Nợ quá hạn', 'Công trình còn nợ và có bước thu tiền chưa xong đã quá ngày hẹn. Số ngày quá hạn tính theo bước quá lâu nhất.'],
  ['Chi phí tự ghi', 'Chốt đơn Đặt kính → tự ghi chi phí kính nhập. Chốt đơn vật tư → tự ghi chi phí vật tư theo lần chốt mới nhất (chỉ cộng các dòng có giá). Nếu đã sửa tay số tiền ở Thu chi thì lần chốt sau không ghi đè.'],
  ['Đơn vật tư còn điểm chưa rõ', 'Vẫn cho chốt nhưng ghi là “dự thảo”; bản in có dòng nhắc, chi phí ghi “(dự thảo)”.'],
  ['Nhóm cắt sập', 'Cắt theo ký hiệu tấm như file cũ. Tấm không ghi ký hiệu thì theo tấm ngay trên trong cùng tầng.'],
  ['Mức trừ khi đặt nhà máy', 'Tầng Lọt khung trừ 15 mm mỗi chiều; Phủ bì không trừ. Quản trị đổi được trong Cài đặt; chỉ áp cho công trình chưa chốt đặt kính.'],
  ['Thợ trong phần mềm', 'Thợ chỉ thấy công trình có bước giao cho mình, không thấy số tiền nào (báo giá, công nợ, giá vật tư), không vào Thu chi, Cài đặt, Hồ sơ & lịch sử. Vai trò Xem không sửa được gì.'],
  ['Việc của tôi', 'Nhân viên mở phần mềm thấy việc mình phụ trách, chuyển sang Cả đội được. Quản trị mặc định xem Cả đội.'],
  ['Lịch thi công', 'Đo: Bước 1 – 2. Giao kính: Bước 6. Lắp: Bước 7. Hẹn thu tiền: Bước 9 – 11 và các bước được đánh dấu thu tiền. Quản trị đổi được trong Cài đặt.'],
  ['Sao lưu', 'Tự sao lưu file dữ liệu lúc 23:00 mỗi ngày. Giữ 30 bản gần nhất theo ngày và 12 bản theo tháng; bản cũ hơn chuyển vào Thùng rác.'],
  ['Lịch sử sửa công trình', 'Phần mềm tự lưu một bản cũ khi công trình để yên quá 30 phút rồi mới bị sửa; khôi phục được về bản cũ.'],
  ['Khôi phục bản cũ', 'Khôi phục từng phần (thông tin, số đo, vật tư, chứng từ chưa chốt), không quay cả công trình một lúc. Nhân viên trở lên mới khôi phục được, có hỏi xác nhận và Hoàn tác được. Phiếu thu, chi phí, tiến độ không quay về theo bản cũ mà sửa/xóa có Hoàn tác riêng.'],
  ['Báo cáo thu chi theo tháng', 'Hiện dạng bảng số, tải được file CSV (mở bằng Excel). Chưa có biểu đồ; anh/chị ghi ở cuối bảng nếu cần biểu đồ.'],
  ['Giao diện sáng / tối', 'Mặc định theo cài đặt của máy (điện thoại để chế độ tối thì phần mềm tối theo). Mỗi người tự đổi được. Bản in luôn nền trắng chữ đen.']
];
noi.push(bang([600, 2300, 5538, 1200], ['TT', 'Việc', 'Phần mềm đang làm', 'Đồng ý'],
  F.map((d, i) => [String(i + 1), d[0], d[1], '☐']), { giua: [0, 3], dam: [1] }));
noi.push(nhan('Dòng muốn đổi (ghi số dòng và cách muốn đổi):'));
noi.push(...dongGhi(4));

// ---------- Phần G ----------
noi.push(H1('Phần H. Các điểm đã thống nhất ngày 08/12/2026'));
noi.push(P(r('Ghi lại để đối chiếu, không cần trả lời. Nếu có điểm nào khác với ý anh/chị, xin ghi chú bên dưới.', { italics: true, color: MUTED })));
noi.push(bullet([r('Quyền của nhân viên: ', { bold: true }), r('mỗi nhân viên đăng nhập bằng Gmail của mình và được cấp quyền Sửa file dữ liệu (vai trò Xem chỉ có quyền Xem). Kèm các biện pháp bảo vệ: ẩn và khóa cảnh báo các bảng dữ liệu, ghi nhật ký ai sửa gì, sao lưu tự động mỗi ngày, lệnh “Kiểm tra dữ liệu”. Khi quản trị thêm hoặc ẩn người trong Cài đặt, phần mềm tự cấp hoặc gỡ quyền.')]));
noi.push(bullet([r('Người dùng và đội thợ: ', { bold: true }), r('chung một danh sách Người trong Cài đặt (tên, Gmail, vai trò, ẩn). Thợ không dùng phần mềm vẫn có tên để giao việc.')]));
noi.push(bullet([r('Danh mục: ', { bold: true }), r('loại kính, đơn giá mặc định, phụ kiện, nhà cung cấp thêm/sửa/bớt được trong Cài đặt; có nút lấy đơn giá từ file khách cũ để điền lần đầu.')]));
noi.push(bullet([r('Quy trình bước: ', { bold: true }), r('thêm, đổi tên, sắp xếp, ẩn bước, đánh dấu bước thu tiền. Bước chỉ ẩn chứ không xóa nên dữ liệu cũ không bị lệch.')]));
noi.push(bullet([r('Telegram: ', { bold: true }), r('giữ cách gửi nhiều nhóm như bản cũ. Quản trị nhập lại nhóm và mã bot một lần trong Cài đặt (bản mới không đọc được cài đặt của bản cũ).')]));
noi.push(...dongGhi(2));

// ---------- Xác nhận ----------
noi.push(H1('Xác nhận'));
noi.push(P('Người chốt: .................................................................    Chức vụ: ......................................', { spacing: { before: 200, after: 300 } }));
noi.push(P('Ngày: ......../......../20........                    Ký tên: ....................................................'));

// ---------- Tài liệu ----------
const hd = (size, before, after, color = DARK) => ({ run: { font: 'Arial', size, bold: true, color }, paragraph: { spacing: { before, after }, keepNext: true, keepLines: true } });
const doc = new Document({
  creator: 'Thành Kính V3', title: 'Thành Kính V3 – Các điểm cần anh/chị chốt',
  styles: {
    default: { document: { run: { font: 'Arial', size: 22, color: '1F2933' }, paragraph: { spacing: { line: 276 } } } },
    paragraphStyles: [
      { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', run: { font: 'Arial', size: 36, bold: true, color: DARK }, paragraph: { spacing: { before: 0, after: 60 }, keepNext: true } },
      Object.assign({ id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true }, hd(28, 360, 140, TEAL), { paragraph: { spacing: { before: 360, after: 140 }, keepNext: true, keepLines: true, outlineLevel: 0, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: TEAL, space: 4 } } } }),
      Object.assign({ id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true }, hd(24, 280, 100), { paragraph: { spacing: { before: 280, after: 100 }, keepNext: true, keepLines: true, outlineLevel: 1 } })
    ]
  },
  numbering: { config: [{ reference: 'cham', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [r('Thành Kính V3 – Các điểm cần chốt · Trang ', { size: 16, color: MUTED }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: MUTED })] })] }) },
    children: noi
  }]
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(RA, b); console.log('Đã ghi', RA, b.length, 'byte'); });
