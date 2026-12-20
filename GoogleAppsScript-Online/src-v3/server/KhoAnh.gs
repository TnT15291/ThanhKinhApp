/**
 * THÀNH KÍNH V3 — Kho ảnh: ảnh, tệp tải lên thuộc về tài khoản chủ file Dữ liệu (20/12/2026, GD14.md).
 * Web App V3 chạy dưới quyền người dùng nên tệp vốn thuộc về người tải. Khi đã nối kho ảnh (script riêng của chủ, mã ở kho-anh/KhoAnh.gs),
 * app nhờ kho tạo thư mục và mở phiên tải lên; nội dung vẫn do app gửi thẳng vào phiên đó.
 * Chưa nối, hoặc kho lỗi: lưu như cũ (tệp thuộc về người tải) để không mất ảnh của thợ, và ghi lỗi gần nhất cho Cài đặt.
 * Link và khóa ở Script Properties, không ở sheet CauHinh (nhân viên có quyền Sửa file Dữ liệu, xem V3_TG_KHOA).
 */
const V3_KHO_KHOA = 'V3_KHO_ANH', V3_KHO_LOI = 'V3_KHO_ANH_LOI';

function v3KhoDocTT_(ten) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(ten) || 'null'); } catch (e) { return null; } }
function v3KhoGhiTT_(ten, v) { PropertiesService.getScriptProperties().setProperty(ten, JSON.stringify(v)); }
// { url, khoa, email } hoặc null khi chưa nối.
function v3Kho_() { const k = v3KhoDocTT_(V3_KHO_KHOA); return k && k.url && k.khoa ? k : null; }

function v3KhoGoi_(kho, viec, du) {
  const r = UrlFetchApp.fetch(kho.url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify(Object.assign({}, du, { viec, khoa: kho.khoa })) });
  let kq = null;
  try { kq = JSON.parse(r.getContentText()); } catch (e) { kq = null; }
  if (!kq) throw Error('Kho ảnh không trả lời đúng (mã ' + r.getResponseCode() + '). Kiểm tra bản triển khai: Thực thi bằng "Tôi", Ai có quyền truy cập "Bất kỳ ai".');
  if (!kq.ok) throw Error(kq.error || 'Kho ảnh báo lỗi.');
  return kq.data;
}
/** Chạy fn(kho); chưa nối hoặc lỗi thì trả null để nơi gọi làm theo cách cũ. */
function v3QuaKho_(fn) {
  const kho = v3Kho_();
  if (!kho) return null;
  try { return fn(kho); } catch (e) {
    try { v3KhoGhiTT_(V3_KHO_LOI, { luc: new Date().toISOString(), cau: v3Loi_(e).slice(0, 300) }); } catch (x) { /* không ghi được lỗi thì vẫn lưu tệp */ }
    return null;
  }
}
function v3KhoMoPhien_(kho, thuMucId, ten, s) {
  return v3KhoGoi_(kho, 'moPhien', { thuMuc: thuMucId, ten, mime: s.mime, kichThuoc: s.kichThuoc, moTa: s.ghiChu || '' }).url;
}
/** Gửi trọn một tệp nhỏ (≤ 4 MB) qua kho. Trả mã tệp. Không kèm token: phiên là của chủ, token của người tải không hợp với phiên. */
function v3KhoGuiTep_(kho, thuMucId, ten, s, bytes) {
  const r = UrlFetchApp.fetch(v3KhoMoPhien_(kho, thuMucId, ten, s), { method: 'put', payload: bytes, contentType: s.mime, muteHttpExceptions: true, followRedirects: false,
    headers: { 'Content-Range': 'bytes 0-' + (bytes.length - 1) + '/' + bytes.length } });
  const ma = r.getResponseCode();
  if (ma !== 200 && ma !== 201) throw Error('Google Drive báo lỗi ' + ma + ' khi gửi tệp qua kho ảnh.');
  const id = JSON.parse(r.getContentText()).id;
  if (!id) throw Error('Google Drive không trả mã tệp.');
  return id;
}

/** Cho Cài đặt: không gửi khóa xuống trình duyệt. loi = lần gần nhất kho lỗi (tệp lúc đó thuộc về người tải). */
function v3ThongTinKho_() {
  const k = v3Kho_();
  return k ? { noi: true, email: k.email || '', url: k.url, loi: v3KhoDocTT_(V3_KHO_LOI) } : { noi: false };
}
/**
 * p = { link, khoa } (link trống = bỏ nối). Trước khi lưu, thử thật: đúng tài khoản chủ file Dữ liệu, gửi một tệp nhỏ vào thư mục lưu hồ sơ,
 * xem tệp có thuộc về chủ không, rồi bỏ tệp thử vào thùng rác. Trả { khoAnh }.
 */
function v3LuuKhoAnh_(p) {
  const ss = v3Ss_(), link = String((p && p.link) || '').trim(), truoc = v3Kho_();
  const ghi = (kho, cau) => dbGiaoDich_(() => {
    v3KhoGhiTT_(V3_KHO_KHOA, kho); v3KhoGhiTT_(V3_KHO_LOI, null);
    dbNhatKyK_(ss, 'CauHinh', 'khoAnh', 'sua', truoc ? truoc.email : null, kho ? kho.email : null, cau);
  });
  if (!link) { if (truoc) ghi(null, 'bỏ nối kho ảnh'); return { khoAnh: v3ThongTinKho_() }; }
  const m = /^https:\/\/script\.google\.com\/macros\/(?:u\/\d+\/)?s\/([\w-]{10,})\/exec\/?$/.exec(link);
  if (!m) throw Error('Link kho ảnh phải có dạng https://script.google.com/macros/s/…/exec (lấy ở Triển khai → Quản lý các bản triển khai).');
  const khoa = String(p.khoa || '').trim();
  if (!khoa) throw Error('Thiếu khóa: chạy hàm caiDat trong script Kho ảnh, chép khóa ở Nhật ký thực thi.');
  const kho = { url: 'https://script.google.com/macros/s/' + m[1] + '/exec', khoa };
  kho.email = String(v3KhoGoi_(kho, 'chao', {}).email || '').toLowerCase();
  const chuCua = f => { const c = f.getOwner(); return c ? String(c.getEmail()).toLowerCase() : ''; };
  const chu = chuCua(DriveApp.getFileById(ss.getId()));
  if (!kho.email || kho.email !== chu) throw Error('Script kho ảnh đang chạy bằng ' + (kho.email || 'tài khoản không rõ') + ', còn chủ file Dữ liệu là ' + (chu || 'không rõ') + '. Đăng nhập đúng tài khoản chủ rồi tạo lại script.');
  const ch = v3CauHinhDoc_(ss), noi = String(ch.thuMucTongId || ch.thuMucHoSoId || '');
  if (!noi) throw Error('Chưa có thư mục Hồ sơ V3. Quản trị chạy menu THÀNH KÍNH V3 → 1. Cài đặt.');
  const bytes = [79, 75], id = v3KhoGuiTep_(kho, noi, 'Thành Kính – thử kho ảnh (xóa được).txt', { mime: 'text/plain', kichThuoc: bytes.length }, bytes);
  const thuoc = chuCua(DriveApp.getFileById(id));
  v3KhoGoi_(kho, 'thungRac', { id, bo: true });
  if (thuoc !== chu) throw Error('Tệp thử thuộc về ' + (thuoc || 'không rõ') + ', không phải ' + chu + '. Chưa nối kho ảnh.');
  ghi(kho, 'nối kho ảnh');
  return { khoAnh: v3ThongTinKho_() };
}
