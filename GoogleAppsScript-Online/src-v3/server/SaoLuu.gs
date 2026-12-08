/**
 * THÀNH KÍNH V3 — sao lưu (GĐ8, KE-HOACH 3.6, E2E-10).
 * Mỗi ngày 23:00 (trigger của tài khoản quản trị bật nó): chép file Dữ liệu vào thư mục "Sao lưu V3",
 * giữ 30 bản ngày + 12 bản tháng (DomCaiDat.chonXoaSaoLuu), bản cũ hơn chuyển vào Thùng rác.
 * Bản sao chỉ người bật sao lưu sở hữu, không chia sẻ cho nhân viên.
 * Khôi phục cả file: mở bản sao lưu, đối chiếu, chép lại bảng cần lấy (làm tay, có hướng dẫn ở Cài đặt → Sao lưu).
 * Khôi phục một công trình về phiên bản cũ: tab Hồ sơ & lịch sử (đọc NhatKy), không cần bản sao lưu.
 * Bản chép mang theo script gắn với file. onOpen/v3Menu_ nhận ra bản sao lưu qua tên (v3LaBanSaoLuu_)
 * và không cho chạy lệnh V3 trên đó. Nếu không chặn, lỡ chạy "Cài đặt" trên bản sao lưu thì nó sẽ bị đổi tên thành file Dữ liệu và chuyển vào thư mục V3.
 */
const V3_SAO_LUU_TEN = 'Thành Kính V3 – sao lưu ';
const V3_SAO_LUU_HAM = 'saoLuuV3';

// Hàm trigger gọi (không có dấu _ cuối để Apps Script cho chọn làm trigger).
function saoLuuV3() { return v3SaoLuuCore_(v3Ss_(), 'tự động'); }

function v3LaBanSaoLuu_(tenFile) { return String(tenFile || '').indexOf(V3_SAO_LUU_TEN) === 0; }
function lenhBanSaoLuuChiXem() {
  const ui = SpreadsheetApp.getUi();
  ui.alert('Bản sao lưu', 'Đây là bản sao lưu của file Dữ liệu V3, chỉ để xem hoặc chép lại dữ liệu cần lấy.\n' +
    'App không đọc file này. Không chạy lệnh V3 ở đây.', ui.ButtonSet.OK);
}

function v3ThuMucSaoLuu_(ss) {
  const id = v3CauHinhDoc_(ss).thuMucSaoLuuId;
  if (!id) throw Error('Chưa có thư mục Sao lưu V3. Chạy menu THÀNH KÍNH V3 → 1. Cài đặt.');
  return DriveApp.getFolderById(String(id));
}
// Giờ Việt Nam "yyyy-mm-dd HH:mm" (không dùng Utilities.formatDate để chạy được trong bộ kiểm thử).
function v3LucVN_(d) {
  const t = new Date(d.getTime() + 7 * 3600e3), p = n => String(n).padStart(2, '0');
  return t.getUTCFullYear() + '-' + p(t.getUTCMonth() + 1) + '-' + p(t.getUTCDate()) + ' ' + p(t.getUTCHours()) + ':' + p(t.getUTCMinutes());
}
// Các bản sao lưu trong thư mục: [{ id, ten, ngay, luc, url, file }], mới trước.
function v3DsBanSaoLuu_(thuMuc) {
  const out = [], it = thuMuc.getFiles();
  while (it.hasNext()) {
    const f = it.next(), ten = f.getName(), m = /sao lưu (\d{4}-\d{2}-\d{2})/.exec(ten);
    if (!m || (f.isTrashed && f.isTrashed())) continue;
    out.push({ id: f.getId(), ten, ngay: m[1], luc: f.getDateCreated().toISOString(), url: f.getUrl ? f.getUrl() : '', file: f });
  }
  return out.sort((a, b) => b.luc.localeCompare(a.luc));
}

/** Sao lưu ngay. cach = 'tự động' | 'bấm tay'. Trả { ten, id, url, giu, daXoa }. */
function v3SaoLuuCore_(ss, cach) {
  const thuMuc = v3ThuMucSaoLuu_(ss), now = new Date();
  const ten = V3_SAO_LUU_TEN + v3LucVN_(now).replace(':', 'h');
  // Giữ khóa lúc chép: không lần ghi nào của app chen vào giữa, bản chép luôn trọn vẹn (vd. có CongTrinh mà thiếu Buoc).
  const ban = v3Khoa_(() => { SpreadsheetApp.flush(); return DriveApp.getFileById(ss.getId()).makeCopy(ten, thuMuc); }, 120000);
  const ds = v3DsBanSaoLuu_(thuMuc);
  const kq = DomCaiDat.chonXoaSaoLuu(ds, DomChung.isoTuNgay(now));
  kq.xoa.forEach(id => { const x = ds.find(y => y.id === id); if (x && x.id !== ban.getId()) x.file.setTrashed(true); });
  let boi = v3Email_();
  if (!boi) { try { boi = Session.getEffectiveUser().getEmail(); } catch (e) { boi = ''; } }
  const cuoi = { luc: now.toISOString(), ten, id: ban.getId(), cach, boi, giu: kq.giu.length, daXoa: kq.xoa.length };
  v3Khoa_(() => v3CauHinhGhi_(ss, 'saoLuuCuoi', cuoi, 'Lần sao lưu gần nhất'), 30000);
  return Object.assign({}, cuoi, { url: ban.getUrl ? ban.getUrl() : '' });
}

function v3SaoLuuNgay_() { const kq = v3SaoLuuCore_(v3Ss_(), 'bấm tay'); return { kq, saoLuu: v3ThongTinSaoLuu_(v3Ss_()) }; }

/**
 * Bật/tắt sao lưu tự động 23:00 bằng tài khoản đang dùng. p = { bat }.
 * Trigger thuộc về người tạo: quản trị khác không thấy trigger này, nên ghi CauHinh "saoLuuTuDong" để mọi quản trị biết ai đang bật.
 */
function v3DatSaoLuuTuDong_(p) {
  const ss = v3Ss_(), cua = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === V3_SAO_LUU_HAM);
  if (p.bat) {
    v3ThuMucSaoLuu_(ss); // báo lỗi sớm nếu chưa có thư mục
    if (!cua.length) ScriptApp.newTrigger(V3_SAO_LUU_HAM).timeBased().everyDays(1).atHour(23).inTimezone('Asia/Ho_Chi_Minh').create();
  } else cua.forEach(t => ScriptApp.deleteTrigger(t));
  v3Khoa_(() => {
    v3CauHinhGhi_(ss, 'saoLuuTuDong', { bat: !!p.bat, boi: v3Email_(), luc: new Date().toISOString() }, 'Sao lưu tự động 23:00 (trigger của tài khoản này)');
    dbNhatKyK_(ss, 'CauHinh', 'saoLuuTuDong', 'sua', null, { bat: !!p.bat }, p.bat ? 'bật sao lưu tự động' : 'tắt sao lưu tự động');
  }, 30000);
  return { saoLuu: v3ThongTinSaoLuu_(ss) };
}

// Thông tin cho Cài đặt → Sao lưu. Không ném lỗi (thiếu thư mục / Drive lỗi thì ghi vào loi).
function v3ThongTinSaoLuu_(ss) {
  const ch = v3CauHinhDoc_(ss), doc = v => { try { return typeof v === 'string' && v ? JSON.parse(v) : (v || null); } catch (e) { return null; } };
  const out = { tuDong: doc(ch.saoLuuTuDong), cuoi: doc(ch.saoLuuCuoi), cuaToi: false, ds: [], thuMucUrl: '', loi: '' };
  try { out.cuaToi = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === V3_SAO_LUU_HAM); } catch (e) { /* không đọc được trigger */ }
  try {
    const tm = v3ThuMucSaoLuu_(ss);
    out.thuMucUrl = tm.getUrl ? tm.getUrl() : '';
    out.ds = v3DsBanSaoLuu_(tm).slice(0, 12).map(x => ({ ten: x.ten, ngay: x.ngay, luc: x.luc, url: x.url }));
  } catch (e) { out.loi = v3Loi_(e); }
  return out;
}
