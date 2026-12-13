/**
 * THÀNH KÍNH V3 — gửi chứng từ vào nhóm Telegram (cách V2: tài liệu trước, ảnh các trang thành album sau).
 *   File do TRÌNH DUYỆT tạo (client/XuatFile.html: PDF + ảnh trang từ bản in HTML, Excel bằng ExcelJS), máy chủ chỉ kiểm tra rồi chuyển tiếp.
 *   Không dùng Mẫu in / Google Sheets, nên không phụ thuộc phép thử d (GD0.md).
 *   Mỗi lần gọi gửi MỘT phần (nhóm tài liệu, hoặc ≤ 10 ảnh) cho ngắn, tránh lỗi hết giờ của Google.
 *   Cấu hình nhóm và token: CaiDatApp.gs (Script Properties "V3_TELEGRAM"). Token không bao giờ xuống trình duyệt / nhật ký.
 */
const V3_TG_API = 'https://api.telegram.org/bot';
// Telegram: ảnh ≤ 10 MB, tài liệu ≤ 50 MB (bot). Giới hạn thấp hơn cho vừa một lần google.script.run.
const V3_TG_GIOI_HAN = Object.freeze({ tep: 10, anh: 9500000, taiLieu: 20000000, tong: 30000000, chuThich: 1000 });
const V3_TG_KIEU = Object.freeze({
  pdf: { mime: 'application/pdf', duoi: '.pdf', dau: [0x25, 0x50, 0x44, 0x46, 0x2D] }, // %PDF-
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', duoi: '.xlsx', dau: [0x50, 0x4B, 0x03, 0x04] }, // PK..
  jpg: { mime: 'image/jpeg', duoi: '.jpg', dau: [0xFF, 0xD8, 0xFF] }
});

/** Nhóm để chọn khi gửi (chỉ tên, không chat id / token). */
function v3DsNhomTG_() {
  const c = v3TgDoc_();
  return { nhom: c.nhom.map(n => ({ id: n.id, ten: n.ten })), macDinh: c.macDinh, theoLoai: c.theoLoai };
}

// Tên file an toàn cho Telegram / Windows.
function v3TenTep_(s, duoi) {
  const t = String(s || '').replace(/[\\/:*?"<>|\r\n\t]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'tep';
  return t.toLowerCase().endsWith(duoi) ? t : t + duoi;
}
// Một tệp từ trình duyệt: { ten, kieu: pdf|xlsx|jpg, b64 }. Kiểm tra đúng loại theo mấy byte đầu, không tin phần đuôi.
function v3TepTG_(t, i) {
  const k = V3_TG_KIEU[t && t.kieu];
  if (!k) throw Error('Tệp ' + (i + 1) + ': loại không gửi được.');
  let b;
  try { b = Utilities.base64Decode(String(t.b64 || '')); } catch (e) { throw Error('Tệp ' + (i + 1) + ' hỏng (không đọc được).'); }
  if (b.length < k.dau.length || k.dau.some((x, j) => (b[j] & 255) !== x)) throw Error('Tệp ' + (i + 1) + ' không đúng dạng ' + t.kieu.toUpperCase() + '.');
  const max = t.kieu === 'jpg' ? V3_TG_GIOI_HAN.anh : V3_TG_GIOI_HAN.taiLieu;
  if (b.length > max) throw Error('Tệp ' + (i + 1) + ' quá nặng (tối đa ' + Math.round(max / 1e6) + ' MB).');
  return { kieu: t.kieu, co: b.length, blob: Utilities.newBlob(b, k.mime, v3TenTep_(t.ten, k.duoi)) };
}

function v3GoiTG_(g, phuongThuc, payload) {
  let r;
  // Lỗi mạng của UrlFetchApp kèm đường link (có token) → che token trước khi báo.
  try { r = UrlFetchApp.fetch(V3_TG_API + g.token + '/' + phuongThuc, { method: 'post', payload, muteHttpExceptions: true }); }
  catch (e) { throw Error('Không kết nối được Telegram (' + String((e && e.message) || e).split(g.token).join(DomCaiDat.cheToken(g.token)).slice(0, 200) + '). Thử lại sau.'); }
  let j = null;
  try { j = JSON.parse(r.getContentText()); } catch (e) { j = null; }
  if (!j || !j.ok) {
    const d = (j && j.description) || ('mã ' + r.getResponseCode());
    const goiY = /chat not found/i.test(d) ? ' (sai chat ID, hoặc bot chưa được thêm vào nhóm)' : /unauthorized/i.test(d) ? ' (sai bot token)'
      : /kicked|not a member/i.test(d) ? ' (bot đã bị xóa khỏi nhóm)' : /too large/i.test(d) ? ' (tệp quá nặng)' : '';
    throw Error('Telegram báo lỗi: ' + d + goiY + '.');
  }
  return j.result;
}

/**
 * Gửi một phần. p = { nhom, kieu: 'tai_lieu' | 'anh', tep: [{ ten, kieu, b64 }], chuThich, congTrinh, loai, banId (bản chốt, trống = bản nháp) }.
 * Tài liệu: 1 tệp → sendDocument; nhiều → album tài liệu (chú thích ở tệp cuối). Ảnh: 1 → sendPhoto; nhiều → album (chú thích ở ảnh đầu).
 * Gửi xong bản chốt → ChungTu.daGui = true. Mỗi lần gửi ghi nhật ký (không có token).
 */
function v3GuiTG_(p) {
  const ss = v3Ss_(), id = String(p.congTrinh || ''), loai = v3LoaiCT_(p.loai);
  const ct = dbTim_(ss, 'CongTrinh', id);
  if (!ct || ct.trangThai === 'da_xoa') throw Error('Không thấy công trình ' + id + ' (có thể đã bị xóa).');
  const banId = p.banId ? String(p.banId) : '';
  if (banId) {
    const b = dbTim_(ss, 'ChungTu', banId);
    if (!b || !Number(b.phienBan) || b.congTrinh !== id || b.loai !== loai) throw Error('Không thấy bản chốt ' + banId + '.');
  }
  const g = v3TgDoc_().nhom.find(n => n.id === String(p.nhom || ''));
  if (!g) throw Error('Chưa chọn nhóm Telegram, hoặc nhóm đã bị xóa ở Cài đặt.');
  const kieu = p.kieu === 'anh' ? 'anh' : 'tai_lieu';
  const ds = Array.isArray(p.tep) ? p.tep : [];
  if (!ds.length) throw Error('Không có tệp để gửi.');
  if (ds.length > V3_TG_GIOI_HAN.tep) throw Error('Một lần gửi tối đa ' + V3_TG_GIOI_HAN.tep + ' tệp.');
  const tep = ds.map(v3TepTG_);
  if (tep.some(t => (kieu === 'anh') !== (t.kieu === 'jpg'))) throw Error('Ảnh và tài liệu phải gửi riêng.');
  if (tep.reduce((s, t) => s + t.co, 0) > V3_TG_GIOI_HAN.tong) throw Error('Các tệp quá nặng cho một lần gửi.');
  const cap = String(p.chuThich || '').slice(0, V3_TG_GIOI_HAN.chuThich);

  if (tep.length === 1) {
    v3GoiTG_(g, kieu === 'anh' ? 'sendPhoto' : 'sendDocument', Object.assign({ chat_id: g.chatId, caption: cap }, kieu === 'anh' ? { photo: tep[0].blob } : { document: tep[0].blob }));
  } else {
    const loaiMedia = kieu === 'anh' ? 'photo' : 'document', viTriCap = kieu === 'anh' ? 0 : tep.length - 1;
    const media = tep.map((t, i) => Object.assign({ type: loaiMedia, media: 'attach://f' + i }, i === viTriCap && cap ? { caption: cap } : {}));
    const payload = { chat_id: g.chatId, media: JSON.stringify(media) };
    tep.forEach((t, i) => { payload['f' + i] = t.blob; });
    v3GoiTG_(g, 'sendMediaGroup', payload);
  }

  const ten = tep.map(t => t.blob.getName());
  let daGui = false;
  if (banId) {
    daGui = dbGiaoDich_(() => {
      const b = dbTim_(ss, 'ChungTu', banId);
      if (b && !b.daGui) dbGhiK_(ss, 'ChungTu', banId, { daGui: true }, {}, 'gửi Telegram ' + g.ten);
      return true;
    });
  }
  try { dbNhatKyK_(ss, 'ChungTu', banId || DomChungTu.idNhap(id, loai), 'gui_tg', null, { nhom: g.ten, tep: ten }, 'gửi Telegram ' + g.ten + (banId ? '' : ' (bản nháp)')); }
  catch (e) { /* nhật ký lỗi không chặn */ }
  return { ok: true, nhom: g.ten, soTep: tep.length, daGui };
}

/**
 * Logo công ty (link https ở Cài đặt → Công ty) dạng data URL, để trình duyệt vẽ vào PDF / Excel
 * (ảnh từ trang khác không cho trình duyệt đọc điểm ảnh). Trả { dataUrl: '' } khi không có / không tải được.
 */
function v3LogoCongTy_() {
  const url = v3CongTy_(v3Ss_()).logo;
  if (!url) return { dataUrl: '' };
  const khoa = 'v3:logo:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, url)).slice(0, 22);
  const cache = CacheService.getScriptCache(), co = cache.get(khoa);
  if (co !== null) return { dataUrl: co };
  let dataUrl = '';
  try {
    // Link Google Drive (…/file/d/<id>/view) không phải ảnh trực tiếp: đọc tệp qua DriveApp.
    const idDrive = /(drive|docs)\.google\.com/.test(url) ? DomCaiDat.idFile(url) : '';
    let b = null;
    if (idDrive) b = DriveApp.getFileById(idDrive).getBlob();
    else { const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true }); if (r.getResponseCode() === 200) b = r.getBlob(); }
    const mime = b ? String(b.getContentType() || '').split(';')[0] : '';
    if (b && /^image\/(png|jpeg|gif|webp)$/.test(mime) && b.getBytes().length <= 700000) dataUrl = 'data:' + mime + ';base64,' + Utilities.base64Encode(b.getBytes());
  } catch (e) { dataUrl = ''; }
  try { if (dataUrl.length < 95000) cache.put(khoa, dataUrl, 6 * 3600); } catch (e) { /* bộ đệm đầy: bỏ qua */ }
  return { dataUrl };
}
