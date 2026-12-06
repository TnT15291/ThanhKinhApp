/**
- THÀNH KÍNH | WEB APP | XuatFileServer.gs (giao diện: XuatFile.html; Apps Script không cho .gs và .html trùng tên)
- Xuất một sheet của file khách ra PDF (A4 đứng, vừa chiều ngang: đủ mọi cột, dài thì sang trang) và Excel (chỉ sheet đó, chỉ giá trị), rồi gửi Telegram.
- Chỉ quản trị. Cấu hình nhóm Telegram (tên, ID nhóm, bot token) lưu ở Document Property.
- Bot token không bao giờ gửi về trình duyệt và không ghi vào "Nhật ký Web App" (chỉ ghi dạng che: 123456:…abcd).
- Xuất file không lấy khóa tài liệu (không ghi Bảng Tổng Hợp) để không chặn đồng bộ trong lúc chờ Telegram.
 */
const TG = Object.freeze({ key: 'TH_WEB_TELEGRAM', maxGroups: 10, api: 'https://api.telegram.org/bot' });
// Giới hạn ảnh các trang: Telegram nhận ảnh ≤ 10 MB; số trang giới hạn để một lần gửi không quá nặng / quá lâu.
const XF = Object.freeze({ maxPages: 30, maxImg: 9500000, maxPdf: 15000000 });

// 1. Cấu hình Telegram
function tgCfg_() {
  const c = readJson_(TG.key, null) || {};
  const groups = Array.isArray(c.groups) ? c.groups.filter(g => g && g.id && g.token && g.chatId) : [];
  const formats = Object.assign({ pdf: true, xlsx: true, img: false }, c.formats || {});
  // Nhóm mặc định theo sheet: {tên sheet: id nhóm}; sheet không có ở đây dùng nhóm mặc định chung (def).
  const sheetDefs = {}, raw = c.sheetDefs && typeof c.sheetDefs === 'object' ? c.sheetDefs : {};
  Object.keys(raw).forEach(k => { if (groups.some(g => g.id === raw[k])) sheetDefs[k] = raw[k]; });
  return { groups, def: groups.some(g => g.id === c.def) ? c.def : (groups[0] ? groups[0].id : ''), formats, sheetDefs };
}
// Tên các sheet có thể xuất của File Mẫu (khách tạo từ File Mẫu nên cùng tên sheet), cho Cài đặt → nhóm mặc định theo sheet.
function xfSheetVisible_(sh) { return !sh.isSheetHidden() && !/^__/.test(sh.getName()) && sh.getName() !== CFG.shDienThoai; }
function tgConfigRead_() {
  const out = tgPublic_(tgCfg_());
  let names = [], warn = '';
  const id = props_().getProperty(CFG.keyTemplateId);
  if (!id) warn = 'Chưa thiết lập File Mẫu nên chưa có danh sách sheet.';
  else {
    try { names = SpreadsheetApp.openById(id).getSheets().filter(xfSheetVisible_).map(sh => sh.getName()); }
    catch (e) { warn = 'Không đọc được File Mẫu: ' + msg_(e); }
  }
  Object.keys(out.sheetDefs).forEach(n => { if (!names.includes(n)) names.push(n); }); // sheet đã đặt nhưng không còn trên File Mẫu: vẫn hiện để bỏ được
  out.sheets = names; out.sheetsWarn = warn;
  return out;
}
function tgMask_(t) { t = String(t || ''); return t ? t.split(':')[0] + ':…' + t.slice(-4) : ''; }
function tgPublic_(c) {
  return { groups: c.groups.map(g => ({ id: g.id, name: g.name, chatId: g.chatId, token: tgMask_(g.token) })), def: c.def, formats: c.formats, sheetDefs: c.sheetDefs };
}
function tgCheckToken_(v) {
  const t = String(v || '').trim();
  if (!/^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(t)) throw Error('Bot token không đúng dạng (ví dụ 123456789:AAH…). Lấy token từ @BotFather.');
  return t;
}
function tgCheckChat_(v) {
  const t = String(v || '').trim();
  if (!/^-?\d{5,20}$/.test(t) && !/^@[A-Za-z0-9_]{5,32}$/.test(t)) throw Error('ID nhóm không đúng dạng (ví dụ -1001234567890).');
  return t;
}
function tgGroup_(c, id) {
  const g = c.groups.find(x => x.id === String(id || ''));
  if (!g) throw Error('Nhóm Telegram không còn trong cấu hình; tải lại trang.');
  return g;
}
// Một lệnh: thêm/sửa nhóm, xóa nhóm, đặt nhóm mặc định, nhóm mặc định theo sheet, đặt định dạng gửi mặc định.
function tgSaveCore_(p, audit) {
  const op = String(p.op || '');
  audit.detail = 'Telegram: ' + op + ' ' + chuanHoaChuoi1Dong_(p.name || p.sheet || p.id || '').slice(0, 80); // không ghi token
  const c = tgCfg_();
  let msg;
  if (op === 'group') {
    const name = chuanHoaChuoi1Dong_(p.name).slice(0, 60);
    if (!name) throw Error('Nhập tên nhóm.');
    const chatId = tgCheckChat_(p.chatId);
    let g = p.id ? tgGroup_(c, p.id) : null;
    const token = String(p.token || '').trim() ? tgCheckToken_(p.token) : (g ? g.token : '');
    if (!token) throw Error('Nhập bot token.');
    if (c.groups.some(x => x !== g && norm_(x.name) === norm_(name))) throw Error('Đã có nhóm tên "' + name + '".');
    if (!g) {
      if (c.groups.length >= TG.maxGroups) throw Error('Tối đa ' + TG.maxGroups + ' nhóm.');
      g = { id: Utilities.getUuid().slice(0, 8) };
      c.groups.push(g);
    }
    Object.assign(g, { name, chatId, token });
    if (!c.def) c.def = g.id;
    audit.detail = 'Telegram: lưu nhóm ' + name + ' (' + chatId + '), token ' + tgMask_(token);
    msg = 'Đã lưu nhóm ' + name + '.';
  } else if (op === 'remove') {
    const g = tgGroup_(c, p.id);
    c.groups = c.groups.filter(x => x !== g);
    if (c.def === g.id) c.def = c.groups[0] ? c.groups[0].id : '';
    Object.keys(c.sheetDefs).forEach(k => { if (c.sheetDefs[k] === g.id) delete c.sheetDefs[k]; });
    audit.detail = 'Telegram: xóa nhóm ' + g.name;
    msg = 'Đã xóa nhóm ' + g.name + '.';
  } else if (op === 'default') {
    const g = tgGroup_(c, p.id);
    c.def = g.id;
    audit.detail = 'Telegram: nhóm mặc định ' + g.name;
    msg = 'Nhóm mặc định: ' + g.name + '.';
  } else if (op === 'sheetDef') {
    const sheet = String(p.sheet || '').trim().slice(0, 100);
    if (!sheet) throw Error('Thiếu tên sheet.');
    if (p.id) {
      const g = tgGroup_(c, p.id);
      c.sheetDefs[sheet] = g.id;
      audit.detail = 'Telegram: sheet ' + sheet + ' → ' + g.name;
      msg = 'Sheet "' + sheet + '" mặc định gửi tới ' + g.name + '.';
    } else {
      delete c.sheetDefs[sheet];
      audit.detail = 'Telegram: sheet ' + sheet + ' → nhóm mặc định chung';
      msg = 'Sheet "' + sheet + '" dùng nhóm mặc định chung.';
    }
  } else if (op === 'formats') {
    const f = p.formats || {};
    c.formats = { pdf: !!f.pdf, xlsx: !!f.xlsx, img: !!f.img };
    if (!c.formats.pdf && !c.formats.xlsx && !c.formats.img) throw Error('Chọn ít nhất một định dạng mặc định.');
    audit.detail = 'Telegram: định dạng mặc định ' + JSON.stringify(c.formats);
    msg = 'Đã lưu định dạng gửi mặc định.';
  } else throw Error('Thao tác không hợp lệ.');
  th23Json_(TG.key, c);
  audit.data = tgPublic_(c);
  return msg;
}

// 2. Gọi Telegram Bot API. Payload có Blob thì UrlFetchApp tự gửi dạng multipart/form-data.
function tgCall_(token, method, payload) {
  let res;
  // Lỗi mạng của UrlFetchApp có kèm đường link (chứa token) → báo lỗi gọn, không lộ token ra trình duyệt / nhật ký.
  try { res = UrlFetchApp.fetch(TG.api + token + '/' + method, { method: 'post', payload: payload || {}, muteHttpExceptions: true }); }
  catch (e) { throw Error('Không kết nối được Telegram (' + msg_(e).split(token).join(tgMask_(token)).slice(0, 200) + '). Thử lại sau.'); }
  let j = null;
  try { j = JSON.parse(res.getContentText()); } catch (e) {}
  if (!j || !j.ok) {
    const d = (j && j.description) || ('HTTP ' + res.getResponseCode());
    const hint = /chat not found/i.test(d) ? ' (sai ID nhóm, hoặc bot chưa được thêm vào nhóm)'
      : /unauthorized/i.test(d) ? ' (sai bot token)'
      : /kicked|not a member/i.test(d) ? ' (bot đã bị xóa khỏi nhóm)' : '';
    throw Error('Telegram: ' + d + hint);
  }
  return j.result;
}
// Tìm các nhóm bot đã thấy (getUpdates, khoảng 24 giờ gần nhất) để chọn ID nhóm khỏi phải tra tay.
function tgChatsCore_(p, audit) {
  audit.detail = 'Telegram: tìm nhóm của bot'; // đặt trước khi kiểm tra token: lỗi sớm cũng không ghi nguyên payload (có token) vào nhật ký
  const token = String(p.token || '').trim() ? tgCheckToken_(p.token) : tgGroup_(tgCfg_(), p.id).token;
  audit.detail = 'Telegram: tìm nhóm của bot ' + tgMask_(token);
  const me = tgCall_(token, 'getMe');
  const ups = tgCall_(token, 'getUpdates', { limit: 100, allowed_updates: JSON.stringify(['message', 'my_chat_member', 'channel_post']) });
  const seen = {};
  ups.forEach(u => {
    const ch = (u.message || u.my_chat_member || u.channel_post || {}).chat;
    if (ch && ch.type !== 'private') seen[ch.id] = { chatId: String(ch.id), title: ch.title || ch.username || String(ch.id), type: ch.type };
  });
  audit.data = { bot: me.username || me.first_name || '', chats: Object.values(seen) };
  return audit.data.chats.length ? 'Bot @' + audit.data.bot + ' thấy ' + audit.data.chats.length + ' nhóm.'
    : 'Bot @' + audit.data.bot + ' chưa thấy nhóm nào. Thêm bot vào nhóm, gửi một tin bất kỳ trong nhóm rồi bấm Tìm lại.';
}
function tgTestCore_(p, u, audit) {
  const g = tgGroup_(tgCfg_(), p.id);
  audit.detail = 'Telegram: gửi thử tới ' + g.name;
  tgCall_(g.token, 'sendMessage', { chat_id: g.chatId, text: 'Kiểm tra kết nối từ Web App Thành Kính.\nNgười gửi: ' + u.email });
  return 'Đã gửi tin thử tới nhóm ' + g.name + '.';
}
// Gửi tài liệu (PDF/Excel) trước, kèm chú thích đầy đủ; rồi ảnh các trang thành album (Telegram: tối đa 10 ảnh/album).
// Tài liệu và ảnh không gộp chung một album được (giới hạn của Telegram).
function tgSendAll_(g, docs, photos, caption) {
  let cap = caption;
  if (docs.length) { tgSendFiles_(g, docs, cap); cap = ''; }
  for (let i = 0; i < photos.length; i += 10) {
    const part = photos.slice(i, i + 10), last = i + part.length;
    const label = photos.length === 1 ? 'Ảnh trang 1' : 'Ảnh trang ' + (i + 1) + (part.length > 1 ? '–' + last : '') + ' / ' + photos.length;
    tgSendPhotos_(g, part, cap ? cap + '\n' + label : label);
    cap = '';
  }
}
function tgSendPhotos_(g, files, caption) {
  if (files.length === 1) return tgCall_(g.token, 'sendPhoto', { chat_id: g.chatId, photo: files[0], caption });
  const media = files.map((b, i) => Object.assign({ type: 'photo', media: 'attach://p' + i }, i === 0 ? { caption } : {}));
  const payload = { chat_id: g.chatId, media: JSON.stringify(media) };
  files.forEach((b, i) => { payload['p' + i] = b; });
  return tgCall_(g.token, 'sendMediaGroup', payload);
}
// Gửi các file: 1 file → sendDocument; nhiều file → sendMediaGroup (chú thích ở file cuối).
function tgSendFiles_(g, files, caption) {
  if (files.length === 1) return tgCall_(g.token, 'sendDocument', { chat_id: g.chatId, document: files[0], caption });
  const media = files.map((b, i) => Object.assign({ type: 'document', media: 'attach://f' + i }, i === files.length - 1 ? { caption } : {}));
  const payload = { chat_id: g.chatId, media: JSON.stringify(media) };
  files.forEach((b, i) => { payload['f' + i] = b; });
  return tgCall_(g.token, 'sendMediaGroup', payload);
}

// Tạo khung đầu & cuối tin nhắn tự động theo loại Sheet / Nhóm nhận
function xfFormatCaption_(sheetName, groupName, bodyLines) {
  const s = norm_(sheetName + ' ' + groupName);
  let header = '', footer = '';
  if (s.includes('dat hang')) {
    header = '🟪🟪🟪🟪🟪🟪🟪🟪🟪🟪🟪\n🟪 🟣 ĐẶ𝗧 𝗛À𝗡𝗚 🟣';
    footer = '🟪...🟣 𝗧𝗛𝗘 𝗘𝗡𝗗 🟣...\n🟪🟪🟪🟪🟪🟪🟪🟪';
  } else if (s.includes('bao gia')) {
    header = '🟦🟦🟦🟦🟦🟦🟦🟦🟦🟦🟦\n🟦 🔵 𝗕Á𝗢 𝗚𝗜Á 🔵';
    footer = '🟦…🔵𝗧𝗛𝗘 𝗘𝗡𝗗🔵…\n🟦🟦🟦🟦🟦🟦🟦🟦';
  }
  const parts = [];
  if (header) parts.push(header);
  parts.push(bodyLines.join('\n'));
  if (footer) parts.push(footer);
  return parts.join('\n\n');
}

// 3. Xuất file
function xfCustomerFile_(p) {
  const id = webId_(p.id);
  if (!layRegIds_().includes(id)) throw Error('Không phải file khách đã đăng ký.');
  return SpreadsheetApp.openById(id);
}
// Danh mục sheet để chọn: bỏ sheet ẩn, sheet kỹ thuật (__…) và "Thao tác điện thoại".
function xfSheets_(ss, p) {
  const f = xfCustomerFile_(p);
  const sheets = f.getSheets()
    .filter(xfSheetVisible_)
    .map(sh => ({ gid: sh.getSheetId(), name: sh.getName() }));
  return { name: f.getName(), sheets, tg: tgPublic_(tgCfg_()) };
}
function xfExport_(fileId, query) {
  const res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + fileId + '/export?' + query,
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw Error('Google không xuất được file (HTTP ' + res.getResponseCode() + '). Thử lại sau ít phút.');
  return res.getBlob();
}
// PDF: A4 đứng, vừa chiều ngang (scale=2 + fitw): đủ mọi cột trên một trang ngang, sheet dài thì tự sang trang. Chỉ vùng có dữ liệu.
function xfPdf_(f, sh) {
  const r2 = Math.max(1, sh.getLastRow()), c2 = Math.max(1, sh.getLastColumn());
  return xfExport_(f.getId(), ['format=pdf', 'gid=' + sh.getSheetId(), 'size=A4', 'portrait=true', 'scale=2', 'fitw=true',
    'gridlines=false', 'printtitle=false', 'sheetnames=false', 'pagenum=UNDEFINED', 'fzr=false', 'horizontal_alignment=CENTER',
    'top_margin=0.4', 'bottom_margin=0.4', 'left_margin=0.4', 'right_margin=0.4',
    'r1=0', 'c1=0', 'r2=' + r2, 'c2=' + c2].join('&'));
}
// PDF cho trình duyệt dựng ảnh các trang (Apps Script không tự đổi PDF thành ảnh được).
function xfPdfData_(p) {
  const f = xfCustomerFile_(p), sh = xfSheet_(f, p.gid);
  const b = xfPdf_(f, sh).getBytes();
  if (b.length > XF.maxPdf) throw Error('File PDF quá lớn để tạo ảnh.');
  return { pdf: Utilities.base64Encode(b) };
}
function xfSheet_(f, gid) {
  const sh = f.getSheets().find(x => x.getSheetId() === Number(gid));
  if (!sh) throw Error('Không tìm thấy sheet đã chọn; tải lại danh sách sheet.');
  return sh;
}
const xfByte_ = (b, i) => b[i] & 255; // Apps Script trả byte có dấu (-128..127)
// PDF trình duyệt gửi lại (chính file vừa xuất ở exportPdf) → tránh xuất lần hai. Kiểm tra đúng là PDF.
function xfPdfFromClient_(s, name) {
  const b = Utilities.base64Decode(String(s));
  if (b.length < 5 || b.length > XF.maxPdf || String.fromCharCode(...b.slice(0, 5).map((x, i) => xfByte_(b, i))) !== '%PDF-') throw Error('File PDF gửi lên không hợp lệ.');
  return Utilities.newBlob(b, 'application/pdf', name);
}
// Ảnh các trang (JPEG, base64) do trình duyệt dựng từ PDF.
function xfImages_(list, base) {
  if (!Array.isArray(list) || !list.length) throw Error('Chưa có ảnh các trang (trình duyệt chưa tạo được ảnh).');
  if (list.length > XF.maxPages) throw Error('PDF có ' + list.length + ' trang; chỉ gửi ảnh tối đa ' + XF.maxPages + ' trang.');
  return list.map((s, i) => {
    const b = Utilities.base64Decode(String(s));
    if (b.length < 3 || xfByte_(b, 0) !== 0xFF || xfByte_(b, 1) !== 0xD8) throw Error('Ảnh trang ' + (i + 1) + ' không hợp lệ.');
    if (b.length > XF.maxImg) throw Error('Ảnh trang ' + (i + 1) + ' quá nặng (tối đa 10 MB).');
    return Utilities.newBlob(b, 'image/jpeg', base + ' - trang ' + (i + 1) + '.jpg');
  });
}

// Excel: chép sheet sang một file tạm (giữ định dạng, ô gộp, độ rộng cột), thay công thức bằng giá trị, xuất xlsx, xóa file tạm.
function xfXlsx_(f, sh) {
  const tmp = SpreadsheetApp.create('__TH_XUAT_TAM_' + Date.now());
  try {
    const copy = sh.copyTo(tmp), r = sh.getLastRow(), c = sh.getLastColumn();
    copy.getRange(1, 1, copy.getMaxRows(), copy.getMaxColumns()).clearDataValidations();
    if (r && c) copy.getRange(1, 1, r, c).setValues(sh.getRange(1, 1, r, c).getValues());
    tmp.getSheets().filter(x => x.getSheetId() !== copy.getSheetId()).forEach(x => tmp.deleteSheet(x));
    copy.setName(sh.getName());
    SpreadsheetApp.flush();
    return xfExport_(tmp.getId(), 'format=xlsx');
  } finally {
    try { DriveApp.getFileById(tmp.getId()).setTrashed(true); } catch (e) { console.warn('Không xóa được file tạm: ' + msg_(e)); }
  }
}
function xfFileName_(s) { return String(s).replace(/[\\/:*?"<>|\r\n]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'file'; }

// payload: {id, gid, formats: {pdf, xlsx, img}, groups: [id nhóm], pdf?: base64 (bản exportPdf), images?: [base64 JPEG từng trang]}
function xfSendCore_(ss, p, u, audit) {
  audit.detail = 'Xuất & gửi (gid ' + Number(p.gid) + ')'; // đặt trước: lỗi sớm cũng không ghi cả file base64 vào nhật ký
  const f = xfCustomerFile_(p), sh = xfSheet_(f, p.gid);
  const c = tgCfg_(), fm = p.formats || {}, want = { pdf: !!fm.pdf, xlsx: !!fm.xlsx, img: !!fm.img };
  const groups = [...new Set(Array.isArray(p.groups) ? p.groups.map(String) : [])].map(id => tgGroup_(c, id));
  audit.detail = f.getName() + ' | ' + sh.getName() + ' | ' + Object.keys(want).filter(k => want[k]).join('+') + ' → ' + groups.map(g => g.name).join(', ');
  if (!want.pdf && !want.xlsx && !want.img) throw Error('Chọn ít nhất một định dạng (PDF, Excel hoặc Ảnh các trang).');
  if (!groups.length) throw Error('Chọn ít nhất một nhóm Telegram (thêm nhóm ở Cài đặt → Telegram).');
  const base = xfFileName_(f.getName() + ' - ' + sh.getName()), files = [];
  const photos = want.img ? xfImages_(p.images, base) : [];
  if (want.pdf) files.push(p.pdf ? xfPdfFromClient_(p.pdf, base + '.pdf') : xfPdf_(f, sh).setName(base + '.pdf'));
  if (want.xlsx) files.push(xfXlsx_(f, sh).setName(base + '.xlsx'));
  if (photos.length) audit.detail += ' | ' + photos.length + ' ảnh';
  const bodyLines = ['Khách: ' + f.getName(), 'Sheet: ' + sh.getName(), 'Người gửi: ' + u.email];
  const ok = [], bad = [];
  groups.forEach(g => {
    try {
      const caption = xfFormatCaption_(sh.getName(), g.name, bodyLines);
      tgSendAll_(g, files, photos, caption);
      ok.push(g.name);
    } catch (e) { bad.push(g.name + ': ' + msg_(e)); }
  });
  const kinds = [want.pdf ? 'PDF' : '', want.xlsx ? 'Excel' : '', photos.length ? photos.length + ' ảnh trang' : ''].filter(Boolean).join(' + ');
  if (!ok.length) throw Error('Không gửi được. ' + bad.join('; '));
  return 'Đã gửi ' + kinds + ' "' + sh.getName() + '" tới ' + ok.join(', ') + '.' + (bad.length ? ' Lỗi: ' + bad.join('; ') : '');
}