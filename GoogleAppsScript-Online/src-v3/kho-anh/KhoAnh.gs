/**
 * THÀNH KÍNH V3 — KHO ẢNH (20/12/2026). Dự án Apps Script RIÊNG, do tài khoản CHỦ file Dữ liệu tạo. Cách cài: GD14.md.
 * App V3 chạy dưới quyền người dùng nên tệp tải lên thuộc về người tải. App gọi script này (chạy bằng tài khoản chủ)
 * để tạo thư mục và mở phiên tải lên, nhờ vậy ảnh, tệp thuộc về chủ và tính vào dung lượng Drive của chủ.
 *
 * Link Web App này ai cũng gọi được, nên mọi lệnh phải kèm khóa, và script chỉ làm 4 việc dưới đây:
 *   - không đọc, không liệt kê nội dung Drive;
 *   - chỉ bỏ vào thùng rác được tệp do chính nó tạo (dấu appProperties, dự án khác không ghi được dấu này).
 */
const KHO_DRIVE = 'https://www.googleapis.com/drive/v3/files/';
const KHO_TAI_LEN = 'https://www.googleapis.com/upload/drive/v3/files';

/** Chạy tay một lần trong trình soạn thảo: cấp quyền và lấy khóa (xem ở Nhật ký thực thi). Chạy lại thì hiện khóa cũ. */
function caiDat() {
  const kho = PropertiesService.getScriptProperties();
  let khoa = kho.getProperty('KHOA');
  if (!khoa) { khoa = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); kho.setProperty('KHOA', khoa); }
  DriveApp.getRootFolder().getName(); // để Google hỏi quyền Drive ngay lúc này
  console.log('Tài khoản: ' + Session.getEffectiveUser().getEmail() + '\nKhóa (dán vào app, đừng gửi cho ai khác):\n' + khoa);
}

/** Lộ khóa thì chạy hàm này, rồi dán khóa mới vào app. Khóa cũ hết tác dụng ngay. */
function doiKhoa() { PropertiesService.getScriptProperties().deleteProperty('KHOA'); caiDat(); }

function doPost(e) {
  let kq;
  try {
    const p = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const khoa = PropertiesService.getScriptProperties().getProperty('KHOA');
    if (!khoa || String(p.khoa || '') !== khoa) throw Error('Sai khóa kho ảnh.');
    if (!Object.prototype.hasOwnProperty.call(KHO_VIEC, p.viec)) throw Error('Kho ảnh không có việc "' + p.viec + '".');
    kq = { ok: true, data: KHO_VIEC[p.viec](p) };
  } catch (err) { kq = { ok: false, error: String((err && err.message) || err) }; }
  return ContentService.createTextOutput(JSON.stringify(kq)).setMimeType(ContentService.MimeType.JSON);
}

const KHO_VIEC = {
  chao: () => ({ email: Session.getEffectiveUser().getEmail() }),
  // { cha, ten } → thư mục mới thuộc về chủ.
  taoThuMuc: p => ({ id: DriveApp.getFolderById(String(p.cha)).createFolder(String(p.ten)).getId() }),
  // { thuMuc, ten, mime, kichThuoc, moTa } → địa chỉ phiên tải lên. Ai gửi nội dung vào địa chỉ này thì tệp vẫn thuộc về chủ.
  moPhien: p => {
    const meta = { name: String(p.ten), parents: [String(p.thuMuc)], mimeType: String(p.mime), appProperties: { khoAnh: '1' } };
    if (p.moTa) meta.description = String(p.moTa);
    const r = UrlFetchApp.fetch(KHO_TAI_LEN + '?uploadType=resumable&supportsAllDrives=true&fields=id', {
      method: 'post', contentType: 'application/json; charset=UTF-8', payload: JSON.stringify(meta), muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': meta.mimeType, 'X-Upload-Content-Length': String(p.kichThuoc) }
    });
    if (r.getResponseCode() !== 200) throw Error('Google Drive báo lỗi ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 300));
    const hd = r.getAllHeaders(), url = hd.Location || hd.location;
    if (!url) throw Error('Google Drive không trả địa chỉ tải lên.');
    return { url };
  },
  // { id, bo: true = bỏ vào thùng rác, false = lấy ra }
  thungRac: p => {
    const id = String(p.id || '');
    const r = UrlFetchApp.fetch(KHO_DRIVE + encodeURIComponent(id) + '?fields=appProperties', { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
    const dau = r.getResponseCode() === 200 ? JSON.parse(r.getContentText()).appProperties : null;
    if (!dau || dau.khoAnh !== '1') throw Error('Tệp này không do kho ảnh tạo.');
    DriveApp.getFileById(id).setTrashed(!!p.bo);
    return { id };
  }
};
