/**
 * THÀNH KÍNH V3 — KHO ẢNH (20/12/2026). Dự án Apps Script RIÊNG, do tài khoản CHỦ file Dữ liệu tạo. Cách cài: GD14.md.
 * App V3 chạy dưới quyền người dùng nên tệp tải lên thuộc về người tải. App gọi script này (chạy bằng tài khoản chủ)
 * để tạo thư mục và mở phiên tải lên, nhờ vậy ảnh, tệp thuộc về chủ và tính vào dung lượng Drive của chủ.
 *
 * Link Web App này ai cũng gọi được, nên mọi lệnh phải kèm khóa, và script chỉ làm 5 việc dưới đây:
 *   - không trả nội dung hay danh sách tệp trong Drive của chủ;
 *   - chỉ chép tệp của NGƯỜI KHÁC (đã chia sẻ cho chủ), không chép tệp riêng của chủ;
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

function khoDrive_(cach, duoi, than) {
  const o = { method: cach, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } };
  if (than) { o.contentType = 'application/json; charset=UTF-8'; o.payload = JSON.stringify(than); }
  const r = UrlFetchApp.fetch(KHO_DRIVE.replace(/\/$/, duoi[0] === '?' ? '' : '/') + duoi, o);
  if (r.getResponseCode() !== 200) throw Error('Google Drive báo lỗi ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText());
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
  // { id, thuMuc } → { id, cach }: tệp nằm trong thư mục công trình và thuộc về chủ.
  //   Tệp của người khác: chép một bản của chủ ('chep'); đã chép lần trước thì trả bản đó, không chép trùng. Bản gốc giữ nguyên.
  //   Tệp đã của chủ: để yên ('co_san'), hoặc chuyển sang thư mục mới nếu đang nằm trong thư mục của người khác ('chuyen').
  nhanVe: p => {
    const id = String(p.id || ''), thuMuc = String(p.thuMuc || '');
    const t = khoDrive_('get', encodeURIComponent(id) + '?fields=ownedByMe,parents,name,description&supportsAllDrives=true');
    const cha = (t.parents || [])[0] || '';
    if (t.ownedByMe) {
      if (cha === thuMuc) return { id, cach: 'co_san' };
      // Tệp nằm trong thư mục của chính chủ (hoặc không rõ ở đâu) thì không đụng tới: có thể là tệp riêng.
      if (!cha || khoDrive_('get', encodeURIComponent(cha) + '?fields=ownedByMe&supportsAllDrives=true').ownedByMe) return { id, cach: 'co_san' };
      DriveApp.getFileById(id).moveTo(DriveApp.getFolderById(thuMuc));
      return { id, cach: 'chuyen' };
    }
    const q = "appProperties has { key='goc' and value='" + id.replace(/[^\w-]/g, '') + "' } and '" + thuMuc.replace(/[^\w-]/g, '') + "' in parents and trashed=false";
    const co = (khoDrive_('get', '?fields=files(id)&q=' + encodeURIComponent(q)).files || [])[0];
    if (co) return { id: co.id, cach: 'chep' };
    const meta = { name: t.name, parents: [thuMuc], appProperties: { khoAnh: '1', goc: id } };
    if (t.description) meta.description = t.description;
    return { id: khoDrive_('post', encodeURIComponent(id) + '/copy?fields=id&supportsAllDrives=true', meta).id, cach: 'chep' };
  },
  // { id, bo: true = bỏ vào thùng rác, false = lấy ra }
  thungRac: p => {
    const id = String(p.id || '');
    let dau = null;
    try { dau = khoDrive_('get', encodeURIComponent(id) + '?fields=appProperties').appProperties; } catch (e) { dau = null; }
    if (!dau || dau.khoAnh !== '1') throw Error('Tệp này không do kho ảnh tạo.');
    DriveApp.getFileById(id).setTrashed(!!p.bo);
    return { id };
  }
};
