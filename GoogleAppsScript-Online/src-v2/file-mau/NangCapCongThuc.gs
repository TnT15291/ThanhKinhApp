/**
 * NÂNG CẤP CÔNG THỨC FILE MẪU – V2.4 (06-12-2026)
 * Menu QUẢN LÝ ĐẶT KÍNH → "Nâng cấp công thức File Mẫu (V2.4)". Chỉ chạy trên File Mẫu TRỐNG
 * (Bảng Số Liệu Gốc chưa có số đo), vì lệnh viết lại toàn bộ công thức hàng dữ liệu của 5 sheet.
 *
 * Quy ước loại dòng (không cần cột riêng, nên không đụng vùng 11 bước N5:X9 mà Bảng Tổng Hợp đọc):
 *  - Dòng KÍNH: Rộng và Cao đều là số > 0.
 *  - Dòng PHỤ KIỆN: gõ TÊN phụ kiện vào cột Rộng (C), số lượng vào SL (F); đơn giá gõ ở Báo Giá.
 *    Không có m², không sang Bảng Nhà Máy; Thành tiền = SL × Đơn giá.
 *  - Dòng TRỐNG / thiếu một chiều: không tính diện tích, không cộng số lượng, không ra số âm.
 *
 * Sửa so với File Mẫu V2.3:
 *  1. Nhà Máy: thiếu một chiều → để trống (trước: −15 → diện tích âm); trừ theo K5/K6 (mặc định 15).
 *  2. Tổng SL chỉ đếm dòng kính có đủ 2 chiều (trước: cộng cả 126 hàng mẫu SL=1 và dòng phụ kiện).
 *  3. Dòng phụ kiện không còn #VALUE! ở Báo Giá, Bảng Kê, Biên Bản.
 *  4. SL ở Nhà Máy, Báo Giá lấy từ Bảng Gốc; Bảng Kê, Biên Bản lấy từ Báo Giá (nhập một lần).
 *  5. Bảng Kê: Loại sập / Ngày lắp đặt / Lưu ý lấy từ Bảng Gốc (trước: chữ "Sập 25mm:" và số 0).
 *  6. Biên Bản: thêm dòng Loại sập, Ngày lắp đặt; diện tích thực tế tấm đầu tính lại đúng;
 *     thêm 2 cột Chênh lệch (SL, m²) = thực tế − theo đơn; SL thực tế mặc định = SL theo đơn.
 * Ký hiệu (cột B) KHÔNG nối: mỗi sheet đặt tên nhóm riêng (Nhà Máy dùng M1, Tr1…) và script thêm/xóa
 * hàng tự dựng lại cột B.
 * Dòng TỔNG dùng SUMIF; capNhatDongTong_ (Mã.gs) đã sửa để cập nhật cả dạng này khi thêm/xóa hàng.
 */
const NCCT = Object.freeze({
  phienBan: 'V2.4-06-12',
  khoaPhienBan: 'QLDK_CONG_THUC',
  goc: "'Bảng Số Liệu Gốc'!",
  baoGia: "'Bảng Chốt Báo Giá Khách Hàng'!",
  nhaMay: 'Bảng Đặt Hàng Nhà Máy',
  bg: 'Bảng Chốt Báo Giá Khách Hàng',
  ke: 'In Bảng Kê',
  bb: 'Biên Bản'
});

function nangCapCongThucFileMau() {
  khoa_(() => {
    const ban = moBan_(true), ui = SpreadsheetApp.getUi(), ss = ban.ss;
    const info = kiemTraBang_(ban);
    const tong = info.tong, d0 = KINH.dongDau, n = tong - d0;
    const ke = ss.getSheetByName(NCCT.ke), bb = ss.getSheetByName(NCCT.bb);
    if (!ke || !bb) throw new Error('Thiếu sheet "' + NCCT.ke + '" hoặc "' + NCCT.bb + '".');
    if (n <= 0) throw new Error('Bảng đang trống (không có hàng dữ liệu). Thêm hàng trước rồi chạy lại.');
    const dims = ban.goc.getRange(d0, KINH.cotRong, n, 2).getValues();
    if (dims.some(r => r.some(v => v !== '' && v !== null && Number(v) !== 0)))
      throw new Error('Bảng Số Liệu Gốc đã có số đo hoặc tên phụ kiện. Lệnh này chỉ chạy trên File Mẫu TRỐNG, ' +
        'để không ghi đè dữ liệu và chỉnh sửa riêng của file khách.');
    const msg = 'Viết lại công thức hàng ' + d0 + '–' + (tong - 1) + ' và dòng TỔNG của 5 sheet theo bản ' +
      NCCT.phienBan + ', đặt mức trừ K5/K6 ở Bảng Nhà Máy, sửa đầu trang Bảng Kê và Biên Bản, ' +
      'thêm 2 cột Chênh lệch ở Biên Bản.\n\nChỉ làm trên File Mẫu (bản sao để thử trước). Tiếp tục?';
    if (ui.alert('NÂNG CẤP CÔNG THỨC FILE MẪU', msg, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;

    const nm = ss.getSheetByName(NCCT.nhaMay), bg = ss.getSheetByName(NCCT.bg);
    nccMucTru_(nm);
    const L = nccLocal_(ss); // Mọi công thức bên dưới viết bằng dấu phẩy; L đổi sang dấu của file.
    const rows = Array.from({ length: n }, (_, i) => d0 + i);
    const loai = rows.map(r => loaiTai_(info.groups, r, tong));
    const G = NCCT.goc, P = NCCT.baoGia;
    const dt = (c, d, r) => '=IF(AND(ISNUMBER(' + c + r + '),ISNUMBER(' + d + r + '),' + c + r + '>0,' + d + r + '>0),' +
      c + r + '*' + d + r + '/1000000,"")';
    const tp = (e, f, r) => '=IF(' + e + r + '="","",' + e + r + '*N(' + f + r + '))';
    const tien = r => '=IF(E' + r + '<>"",G' + r + '*N(H' + r + '),IF(ISTEXT(C' + r + '),N(F' + r + ')*N(H' + r + '),0))';
    const ghi = (sh, col, fn) => sh.getRange(d0, col, n, fn.length)
      .setFormulas(rows.map((r, i) => fn.map(f => L(f(r, loai[i])))));

    // Sheet 1 – Bảng Số Liệu Gốc: chỉ E, G là công thức; C, D, F là ô nhập.
    ghi(ban.goc, 5, [r => dt('C', 'D', r)]);
    ghi(ban.goc, 7, [r => tp('E', 'F', r)]);
    // Sheet 2 – Nhà Máy: C..G.
    ghi(nm, 3, [
      (r, l) => '=IF(N(' + G + 'C' + r + ')>0,' + G + 'C' + r + (l === 'phubi' ? '' : '-$K$5') + ',"")',
      (r, l) => '=IF(N(' + G + 'D' + r + ')>0,' + G + 'D' + r + (l === 'phubi' ? '' : '-$K$6') + ',"")',
      r => dt('C', 'D', r),
      r => '=IF(E' + r + '="","",' + G + 'F' + r + ')',
      r => tp('E', 'F', r)
    ]);
    // Sheet 3 – Báo Giá: C..G, I (H = đơn giá, ô nhập).
    ghi(bg, 3, [r => '=' + G + 'C' + r, r => '=' + G + 'D' + r, r => dt('C', 'D', r), r => '=' + G + 'F' + r, r => tp('E', 'F', r)]);
    ghi(bg, 9, [tien]);
    // Sheet 4 – Bảng Kê: C..I lấy từ Báo Giá.
    ghi(ke, 3, [r => '=' + P + 'C' + r, r => '=' + P + 'D' + r, r => dt('C', 'D', r), r => '=' + P + 'F' + r,
      r => tp('E', 'F', r), r => '=' + P + 'H' + r, tien]);
    // Thành tiền Bảng Kê: số tròn như Báo Giá (File Mẫu cũ để #,##0.0 → hiện "2.430.000,0").
    ke.getRange(d0, 9, tong - d0 + 1, 1).setNumberFormat('#,##0');
    // Sheet 5 – Biên Bản: C..G theo đơn (từ Báo Giá), H..L thực tế (mặc định = theo đơn), M..N chênh lệch.
    nccCotChenhLech_(bb, tong);
    ghi(bb, 3, [r => '=' + P + 'C' + r, r => '=' + P + 'D' + r, r => dt('C', 'D', r), r => '=' + P + 'F' + r,
      r => tp('E', 'F', r), r => '=C' + r, r => '=D' + r, r => dt('H', 'I', r), r => '=F' + r, r => tp('J', 'K', r),
      r => '=IF(AND(E' + r + '="",NOT(ISTEXT(C' + r + '))),"",N(K' + r + ')-N(F' + r + '))',
      r => '=IF(E' + r + '="","",N(L' + r + ')-N(G' + r + '))']);

    // Dòng TỔNG: SL chỉ đếm dòng kính có diện tích; m², tiền cộng đủ.
    const t1 = d0, t2 = tong - 1;
    const sumif = (g, f) => L('=SUMIF(' + g + t1 + ':' + g + t2 + ',">0",' + f + t1 + ':' + f + t2 + ')');
    const sum = c => '=SUM(' + c + t1 + ':' + c + t2 + ')';
    ban.goc.getRange(tong, 6, 1, 2).setFormulas([[sumif('G', 'F'), sum('G')]]);
    nm.getRange(tong, 6, 1, 2).setFormulas([[sum('F'), sum('G')]]);
    for (const sh of [bg, ke]) {
      sh.getRange(tong, 6, 1, 2).setFormulas([[sumif('G', 'F'), sum('G')]]);
      sh.getRange(tong, 9).setFormula(sum('I'));
    }
    bb.getRange(tong, 6, 1, 2).setFormulas([[sumif('G', 'F'), sum('G')]]);
    bb.getRange(tong, 11, 1, 4).setFormulas([[sumif('L', 'K'), sum('L'), sum('M'), sum('N')]]);

    nccDauTrang_(ke, bb, L);
    SpreadsheetApp.flush();
    luuMauTuBang_(ban, info); // Cập nhật mẫu công thức dự phòng theo công thức mới.
    for (const sh of ban.sheets) nhoDongTong_(sh, tong); // Nhớ mẫu dòng TỔNG (SUMIF) để thêm/xóa hàng cập nhật đúng.
    props_().setProperty(NCCT.khoaPhienBan, NCCT.phienBan + ' ' + new Date().toISOString());
    ui.alert('Đã nâng cấp công thức (' + NCCT.phienBan + ') cho ' + n + ' hàng trên 5 sheet.\n\n' +
      'Dòng phụ kiện: gõ TÊN phụ kiện vào cột Rộng của Bảng Số Liệu Gốc, số lượng vào SL, đơn giá ở Báo Giá.\n' +
      'Mức trừ: sửa K5 (rộng) / K6 (cao) ở Bảng Đặt Hàng Nhà Máy.');
  });
}

/**
 * Đổi dấu phân cách đối số theo locale của file. setFormula/setFormulas ở các file này ghi NGUYÊN chuỗi:
 * file vi_VN cần ";" (ví dụ =IF(A1="";"";A1)); ghi dấu "," sẽ báo #ERROR! (Formula parse error).
 * Cùng cách với th23Separator_ ở Bảng Tổng Hợp. Không đổi dấu phẩy nằm trong "..." hoặc '...'.
 * Công thức ở đây không có số thập phân nên không cần đổi dấu "." thành ",".
 */
function nccLocal_(ss) {
  const loc = String(ss.getSpreadsheetLocale() || 'en_US').replace(/_/g, '-');
  let sep;
  try { sep = new Intl.NumberFormat(loc).formatToParts(1.1).find(x => x.type === 'decimal').value === ',' ? ';' : ','; }
  catch (e) { sep = /^(vi|de|fr|it|es|pt|ru|pl|nl|id|tr|da|fi|sv|no|cs|sk|hu|ro|bg|uk|el)(-|$)/i.test(loc) ? ';' : ','; }
  if (sep === ',') return f => f;
  return f => {
    let out = '', q = '';
    for (let i = 0; i < f.length; i++) {
      const ch = f[i];
      if (q) { out += ch; if (ch === q) { if (f[i + 1] === q) out += f[++i]; else q = ''; } continue; }
      if (ch === '"' || ch === "'") { q = ch; out += ch; continue; }
      out += ch === ',' ? ';' : ch;
    }
    return out;
  };
}

/** K5/K6 ở Bảng Nhà Máy (cùng ô với lệnh "Thiết lập mức trừ K5/K6"). Không ghi đè số đã có. */
function nccMucTru_(nm) {
  const j5 = nm.getRange('J5').getValue(), j6 = nm.getRange('J6').getValue();
  if ((j5 && j5 !== 'Trừ rộng (mm)') || (j6 && j6 !== 'Trừ cao (mm)'))
    throw new Error('Ô J5/J6 của Bảng Nhà Máy đang có dữ liệu khác; không ghi đè.');
  nm.getRange('J5:J6').setValues([['Trừ rộng (mm)'], ['Trừ cao (mm)']]);
  for (const a of ['K5', 'K6']) if (nm.getRange(a).getValue() === '') nm.getRange(a).setValue(15);
  nm.getRange('K5:K6').setBackground('#FFF2CC').setFontWeight('bold');
}

/** Bảng Kê: hàng 8–10 lấy từ Bảng Gốc. Biên Bản: tách hàng 8, 9 (đang gộp A:L) để thêm Loại sập, Ngày lắp đặt. */
function nccDauTrang_(ke, bb, L) {
  const G = NCCT.goc;
  // Loại sập: File Mẫu mới tách C8 (nhãn "Sập 25mm:"), D8 (loại), E8 (nhãn), G8 (màu sơn ngoài);
  // file cũ ghi cả câu ở C8. Công thức này đọc được cả hai kiểu.
  const sap = L('=IF(AND(' + G + 'D8="",' + G + 'G8=""),IF(ISNUMBER(SEARCH(":",' + G + 'C8)),"",' + G + 'C8),' +
    'TRIM(' + G + 'C8&" "&' + G + 'D8&IF(' + G + 'G8<>"","  –  "&TRIM(' + G + 'E8)&" "&' + G + 'G8,"")))');
  ke.getRange('C8').setFormula(sap);
  ke.getRange('C9').setFormula('=' + G + 'C9');
  ke.getRange('C10').setFormula('=' + G + 'C10');

  bb.getRange('A8:L9').breakApart();
  bb.getRange('A7:L7').copyTo(bb.getRange('A8:L8'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  bb.getRange('A7:L7').copyTo(bb.getRange('A9:L9'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  bb.getRange('A8:B9').setValues([['Loại Sập : ', ''], ['Ngày lắp đặt: ', '']]);
  bb.getRange('C8').setFormula(sap);
  bb.getRange('C9').setFormula('=' + G + 'C9');
}

/** Biên Bản: tiêu đề và định dạng 2 cột M (Chênh lệch SL), N (Chênh lệch m²), theo cột K, L. */
function nccCotChenhLech_(bb, tong) {
  const fmt = SpreadsheetApp.CopyPasteType.PASTE_FORMAT, d0 = KINH.dongDau;
  if (bb.getMaxColumns() < 14) bb.insertColumnsAfter(bb.getMaxColumns(), 14 - bb.getMaxColumns());
  const cu = bb.getRange('M10:N12').getMergedRanges();
  cu.forEach(m => m.breakApart());
  bb.getRange('K11:K12').copyTo(bb.getRange('M11:M12'), fmt, false);
  bb.getRange('K11:K12').copyTo(bb.getRange('N11:N12'), fmt, false);
  const h = bb.getRange('M10:N10');
  const k11 = bb.getRange('K11');
  h.merge().setValue('Chênh lệch (thực tế − theo đơn)')
    .setBackground(k11.getBackground()).setFontWeight(k11.getFontWeight()).setFontSize(k11.getFontSize())
    .setFontFamily(k11.getFontFamily()).setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true)
    .setBorder(true, true, true, true, true, true);
  bb.getRange('M11').setValue('SL');
  bb.getRange('N11').setValue('m²');
  if (tong > d0) {
    bb.getRange(d0, 12, tong - d0, 1).copyTo(bb.getRange(d0, 13, tong - d0, 2), fmt, false);
  }
  bb.getRange(tong, 12).copyTo(bb.getRange(tong, 13, 1, 2), fmt, false);
  bb.getRange(d0, 13, Math.max(tong - d0 + 1, 1), 2).setNumberFormat('#,##0.###;[Red]-#,##0.###;""');
  const w = bb.getColumnWidth(12);
  bb.setColumnWidth(13, w);
  bb.setColumnWidth(14, w);
}
