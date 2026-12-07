/**
 * THÀNH KÍNH V3 — 4 phép thử nhanh của GĐ0 (KE-HOACH.md mục 5).
 *  a. Danh tính: Web App chạy dưới quyền người truy cập có đọc được email không (thử với 2 tài khoản Gmail).
 *  b. Bảo vệ "chỉ cảnh báo" có chặn script ghi không (thử bằng tài khoản KHÔNG phải chủ file).
 *  c. Đọc nhanh: batchGet 3 bảng × 2.000 dòng so với SpreadsheetApp; bộ đệm CacheService chia mảnh.
 *  d. Bản in: chép Mẫu in → ghi số → xuất PDF. So 2 cách: chép cả file / chép 1 sheet trong Mẫu in.
 * Kết quả mỗi lần chạy được ghi vào sheet _THU_KET_QUA để so giữa các tài khoản.
 */
const THU_BANG = ['_THU_CongTrinh', '_THU_Buoc', '_THU_ThanhToan'];
const THU_SO_DONG = 2000;

function v3Ms_(t0) { return Date.now() - t0; }
function v3TrungVi_(a) { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }

function v3GhiKetQua_(phepThu, ketQua) {
  try {
    const ss = v3Ss_();
    let sh = ss.getSheetByName('_THU_KET_QUA');
    if (!sh) { sh = ss.insertSheet('_THU_KET_QUA'); sh.appendRow(['lúc', 'email', 'phép thử', 'kết quả (JSON)']); sh.setFrozenRows(1); }
    sh.appendRow([new Date(), v3Email_() || '(trống)', phepThu, JSON.stringify(ketQua).slice(0, 45000)]);
  } catch (e) { ketQua.ghiKetQuaLoi = v3Loi_(e); }
  return ketQua;
}

// ---------- a. Danh tính ----------
function thuDanhTinh_() {
  let active = '', effective = '';
  try { active = Session.getActiveUser().getEmail(); } catch (e) { active = 'LỖI: ' + v3Loi_(e); }
  try { effective = Session.getEffectiveUser().getEmail(); } catch (e) { effective = 'LỖI: ' + v3Loi_(e); }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let chu = '';
  try { chu = ss ? ss.getOwner().getEmail() : ''; } catch (e) { chu = '(không đọc được)'; }
  return v3GhiKetQua_('a. Danh tính', {
    activeUser: active || '(trống)', effectiveUser: effective || '(trống)', chuFile: chu,
    dat: !!active, laChuFile: !!active && active === chu
  });
}

// ---------- b. Bảo vệ chỉ cảnh báo ----------
function thuBaoVe_() {
  const ss = v3Ss_();
  let taoMoi = false;
  if (!ss.getSheetByName('_THU_BAO_VE')) { v3DamBaoSheetThuBaoVe_(ss); taoMoi = true; } // không bắt buộc chạy Cài đặt trước
  const sh = ss.getSheetByName('_THU_BAO_VE');
  const p = sh.getProtections(SpreadsheetApp.ProtectionType.SHEET)[0];
  const kq = { taoSheetThu: taoMoi, coBaoVe: !!p, chiCanhBao: p ? p.isWarningOnly() : null, nguoiDungCoQuyenSuaBaoVe: p ? p.canEdit() : null };
  const t0 = Date.now();
  try {
    sh.getRange(sh.getLastRow() + 1, 1, 1, 3).setValues([['ghi thử', new Date(), v3Email_() || '(trống)']]);
    SpreadsheetApp.flush();
    kq.ghiDuoc = true;
  } catch (e) { kq.ghiDuoc = false; kq.loi = v3Loi_(e); }
  kq.ms = v3Ms_(t0);
  kq.laChuFile = (function () { try { return ss.getOwner().getEmail() === v3Email_(); } catch (e) { return null; } })();
  return v3GhiKetQua_('b. Bảo vệ chỉ cảnh báo', kq);
}

// ---------- c. Đọc nhanh ----------
function taoDuLieuThuCore_(ss) {
  return v3Khoa_(() => {
    const ra = [];
    const gen = {
      _THU_CongTrinh: i => ['TK-26-' + String(i).padStart(4, '0'), 'Khách thử số ' + i, '09' + String(10000000 + i), 'Số ' + i + ', đường thử, Hưng Yên',
        'Kính 8.38 trà Thanh Đồng', 'Sập màu ghi', '', '2026-11-' + String(1 + i % 28).padStart(2, '0'), '', 'Lưu ý thử ' + i,
        '', '', 'dang_lam', 40000000 + i * 1000, '', 1 + i % 11, '', '', 1, '2026-12-07T10:00:00Z', 'thu@x', '2026-12-07T10:00:00Z', 'thu@x'],
      _THU_Buoc: i => ['TK-26-' + String(1 + i % 200).padStart(4, '0') + ':b' + String(1 + i % 11).padStart(2, '0'), 'TK-26-' + String(1 + i % 200).padStart(4, '0'),
        'b' + String(1 + i % 11).padStart(2, '0'), '2026-12-' + String(1 + i % 28).padStart(2, '0'), V3_THO[i % 5], V3_TRANG_THAI[i % 6], 'Ghi chú bước ' + i, 1, '', '', '', ''],
      _THU_ThanhToan: i => ['pt' + i, 'TK-26-' + String(1 + i % 200).padStart(4, '0'), '2026-12-' + String(1 + i % 28).padStart(2, '0'), 5000000 + i,
        'b' + String(1 + i % 11).padStart(2, '0'), i % 2 ? 'chuyển khoản' : 'tiền mặt', V3_THO[i % 5], 'Phiếu thu thử ' + i, '', 1, '', '', '', '']
    };
    THU_BANG.forEach(ten => {
      let sh = ss.getSheetByName(ten);
      if (!sh) sh = ss.insertSheet(ten); else sh.clear();
      const rows = Array.from({ length: THU_SO_DONG }, (_, k) => gen[ten](k + 1));
      sh.getRange(1, 1, 1, rows[0].length).setValues([rows[0].map((_, j) => 'cot' + (j + 1))]);
      sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
      ra.push(ten + ': ' + rows.length + ' dòng × ' + rows[0].length + ' cột');
    });
    return 'Đã tạo dữ liệu thử:\n' + ra.join('\n');
  }, 60000);
}

function thuDocNhanh_() {
  const ss = v3Ss_();
  THU_BANG.forEach(t => { if (!ss.getSheetByName(t)) throw Error('Chưa có ' + t + '. Chạy menu THÀNH KÍNH V3 → 2. Tạo dữ liệu thử.'); });
  const vong = [], batch = [], app = [], cachePut = [], cacheGet = [];
  let kichThuoc = 0, soManh = 0, soDong = 0;
  for (let k = 0; k < 3; k++) {
    let t0 = Date.now();
    const r = Sheets.Spreadsheets.Values.batchGet(ss.getId(), { ranges: THU_BANG.map(t => "'" + t + "'"), valueRenderOption: 'UNFORMATTED_VALUE' });
    batch.push(v3Ms_(t0));
    const data = r.valueRanges.map(v => v.values || []);
    soDong = data.reduce((a, v) => a + v.length, 0);

    t0 = Date.now();
    THU_BANG.forEach(t => ss.getSheetByName(t).getDataRange().getValues());
    app.push(v3Ms_(t0));

    const s = JSON.stringify(data);
    kichThuoc = s.length;
    const manh = {}, MAX = 90000;
    for (let i = 0; i * MAX < s.length; i++) manh['thu_c_' + i] = s.slice(i * MAX, (i + 1) * MAX);
    soManh = Object.keys(manh).length;
    const cache = CacheService.getScriptCache();
    t0 = Date.now(); cache.putAll(Object.assign({ thu_c_n: String(soManh) }, manh), 300); cachePut.push(v3Ms_(t0));
    t0 = Date.now();
    const n = Number(cache.get('thu_c_n')), got = cache.getAll(Array.from({ length: n }, (_, i) => 'thu_c_' + i));
    const lai = JSON.parse(Array.from({ length: n }, (_, i) => got['thu_c_' + i]).join(''));
    cacheGet.push(v3Ms_(t0));
    vong.push({ batchGetMs: batch[k], spreadsheetAppMs: app[k], cachePutMs: cachePut[k], cacheGetMs: cacheGet[k], docLaiDung: lai.length === data.length });
  }
  return v3GhiKetQua_('c. Đọc nhanh', {
    soDong, kichThuocJson: kichThuoc, soManhCache: soManh,
    trungVi: { batchGetMs: v3TrungVi_(batch), spreadsheetAppMs: v3TrungVi_(app), cachePutMs: v3TrungVi_(cachePut), cacheGetMs: v3TrungVi_(cacheGet) },
    vong
  });
}

// ---------- d. Bản in ----------
function v3MauIn_() {
  const ch = v3CauHinhDoc_(v3Ss_());
  if (!ch.mauInId || !ch.thuMucHoSoId) throw Error('Chưa có Mẫu in / thư mục Hồ sơ. Chạy menu THÀNH KÍNH V3 → 1. Cài đặt trước.');
  return { mauInId: String(ch.mauInId), hoSo: DriveApp.getFolderById(String(ch.thuMucHoSoId)) };
}
function v3XuatPdf_(fileId, sh) {
  const r2 = Math.max(1, sh.getLastRow()), c2 = Math.max(1, sh.getLastColumn());
  const q = ['format=pdf', 'gid=' + sh.getSheetId(), 'size=A4', 'portrait=true', 'scale=2', 'fitw=true', 'gridlines=false', 'printtitle=false',
    'sheetnames=false', 'pagenum=UNDEFINED', 'fzr=false', 'horizontal_alignment=CENTER', 'top_margin=0.4', 'bottom_margin=0.4',
    'left_margin=0.4', 'right_margin=0.4', 'r1=0', 'c1=0', 'r2=' + r2, 'c2=' + c2].join('&');
  const res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + fileId + '/export?' + q,
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw Error('Google không xuất được PDF (HTTP ' + res.getResponseCode() + ').');
  return res.getBlob();
}
function v3ThuMucThu_(hoSo) { return v3ThuMucCon_(hoSo, '_Thử GĐ0'); }

// THU_BAO_GIA (sinh từ src-v2/loi/kiem-thu/du-lieu/bao-gia-dong-hp.json khi build) = 74 hàng × 9 cột của Báo giá Đồng HP.
// d chạy thành 4 lần gọi ngắn (07/12: một lần gọi dài bị Google cắt với lỗi INTERNAL / DEADLINE_EXCEEDED).
// Trình duyệt gọi lần lượt: inBuoc1 (chuẩn bị) → inBuoc2 (ghi số) → inBuoc3 (xuất PDF) → inBuoc4 (dọn), rồi inGhi (ghi kết quả).
const THU_IN_SHEET = 'Bảng Chốt Báo Giá Khách Hàng';
function v3InLoi_(buoc, cach, e) {
  v3GhiKetQua_('d. Bản in – LỖI', { cach, buoc, loi: v3Loi_(e) });
  throw Error('Bước ' + buoc + ': ' + v3Loi_(e));
}
function v3InMo_(p) {
  const ss = SpreadsheetApp.openById(String(p.ssId));
  const sh = ss.getSheets().find(x => x.getSheetId() === Number(p.sheetId));
  if (!sh) throw Error('Không thấy sheet tạm (đã bị xóa?).');
  return { ss, sh };
}
function thuInBuoc1_(p) {
  const cach = p.cach === 'file' ? 'file' : 'sheet', t0 = Date.now();
  try {
    const { mauInId, hoSo } = v3MauIn_();
    if (cach === 'file') {
      const tam = DriveApp.getFileById(mauInId).makeCopy('_tam in ' + Date.now(), v3ThuMucThu_(hoSo));
      const ss = SpreadsheetApp.openById(tam.getId()), sh = ss.getSheetByName(THU_IN_SHEET);
      if (!sh) throw Error('Mẫu in không có sheet ' + THU_IN_SHEET);
      return { cach, ssId: tam.getId(), sheetId: sh.getSheetId(), ms: v3Ms_(t0) };
    }
    const ss = SpreadsheetApp.openById(mauInId), goc = ss.getSheetByName(THU_IN_SHEET);
    if (!goc) throw Error('Mẫu in không có sheet ' + THU_IN_SHEET);
    const sh = goc.copyTo(ss).setName('_in ' + Date.now());
    return { cach, ssId: mauInId, sheetId: sh.getSheetId(), ms: v3Ms_(t0) };
  } catch (e) { v3InLoi_('1 chuẩn bị', cach, e); }
}
function thuInBuoc2_(p) {
  const t0 = Date.now();
  try {
    const { sh } = v3InMo_(p), rows = THU_BAO_GIA.rows;
    sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    SpreadsheetApp.flush();
    return { ms: v3Ms_(t0) };
  } catch (e) { v3InLoi_('2 ghi số', p.cach, e); }
}
function thuInBuoc3_(p) {
  const t0 = Date.now();
  try {
    const { ss, sh } = v3InMo_(p), { hoSo } = v3MauIn_();
    const pdf = v3XuatPdf_(ss.getId(), sh), t1 = Date.now();
    const f = v3ThuMucThu_(hoSo).createFile(pdf.setName('Thử in GĐ0 – ' + (p.cach === 'file' ? 'chép file' : 'chép sheet') + ' – ' +
      Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HHmmss') + '.pdf'));
    return { ms: v3Ms_(t0), xuatMs: t1 - t0, luuMs: v3Ms_(t1), pdfKb: Math.round(pdf.getBytes().length / 1024), pdfUrl: f.getUrl() };
  } catch (e) { v3InLoi_('3 xuất PDF', p.cach, e); }
}
// Dọn: chỉ xóa đúng thứ bước 1 tạo ra (sheet tên "_in …" trong Mẫu in, hoặc file "_tam in …").
function thuInBuoc4_(p) {
  const t0 = Date.now();
  try {
    if (p.cach === 'file') {
      const f = DriveApp.getFileById(String(p.ssId));
      if (!/^_tam in \d+$/.test(f.getName())) throw Error('Không phải file tạm, không xóa.');
      f.setTrashed(true);
    } else {
      const { ss, sh } = v3InMo_(p);
      if (!/^_in \d+$/.test(sh.getName())) throw Error('Không phải sheet tạm, không xóa.');
      ss.deleteSheet(sh);
    }
    return { ms: v3Ms_(t0) };
  } catch (e) { v3InLoi_('4 dọn dẹp', p.cach, e); }
}
function thuInGhi_(p) {
  const b = p.buoc || {}, tong = ['chuanBi', 'ghiSo', 'xuatPdf', 'donDep'].reduce((a, k) => a + (Number(b[k]) || 0), 0);
  return v3GhiKetQua_('d. Bản in (' + (p.cach === 'file' ? 'chép file' : 'chép sheet') + ')',
    { cach: p.cach, tongMs: tong, tongCaMangMs: Number(p.tongCaMangMs) || null, buoc: b, pdfKb: p.pdfKb, pdfUrl: p.pdfUrl });
}

// Lịch sử kết quả để trang kiểm tra hiện bảng so sánh giữa các tài khoản.
function thuLichSu_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('_THU_KET_QUA');
  if (!sh || sh.getLastRow() < 2) return [];
  const n = Math.min(40, sh.getLastRow() - 1);
  return sh.getRange(sh.getLastRow() - n + 1, 1, n, 4).getValues().reverse()
    .map(r => ({ luc: Utilities.formatDate(new Date(r[0]), 'Asia/Ho_Chi_Minh', 'dd/MM HH:mm:ss'), email: r[1], phepThu: r[2], ketQua: String(r[3]) }));
}
