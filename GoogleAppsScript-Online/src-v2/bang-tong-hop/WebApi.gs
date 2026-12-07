/**
 * THÀNH KÍNH | WEB APP V1 | WebApi.gs
 * Web App chạy trong cùng dự án Apps Script của Bảng Tổng Hợp (cùng Code.gs + QuanLyKhachHangMoRong.gs).
 * Triển khai: Execute as = "User accessing the web app", Who has access = "Anyone with Google account".
 *  - Quyền thật sự là quyền Drive: nhân viên cần quyền SỬA Bảng Tổng Hợp + thư mục khách để chạy lệnh/sửa dữ liệu.
 *  - Vai trò viewer/staff/admin dưới đây là lớp phân quyền thao tác trên giao diện web.
 * Lệnh ghi Bảng Tổng Hợp đi qua run_() của Code.gs: dùng chung khóa tài liệu với menu, sheet điện thoại và trigger 5 phút.
 * [WEB V2] Lệnh chỉ ghi MỘT file khách (sửa bước, thông tin, số đo, vật tư) giữ khóa của file đó, rồi giữ khóa Bảng TH
 * chốc lát để cập nhật khách (webSyncOneLocked_ trong WebData.gs).
 * Không có hàm nào ở đây thay đổi logic V2.3; chỉ gọi lại các hàm Core_ đã có.
 */
const WEB = Object.freeze({
  users: 'TH_WEB_USERS',          // Document Property: {"email": "viewer|staff|admin"}
  userWorker: 'TH_WEB_USER_WORKER', // Document Property: {"email": "tên thợ"} – cho "Việc của tôi" ở tab Công việc
  roles: Object.freeze(['viewer', 'staff', 'admin']),
  roleLabel: Object.freeze({ viewer: 'Xem', staff: 'Nhân viên', admin: 'Quản trị' }),
  audit: 'Nhật ký Web App',
  title: 'Thành Kính – Quản lý công trình'
});

// 1. Trang web
function doGet(e) {
  try {
    let email = '', role = null, error = '';
    try { email = webEmail_(); role = webRole_(email); } catch (err) { error = msg_(err); }
    const wantDiag = !!(e && e.parameter && e.parameter.diag === '1');
    const t = HtmlService.createTemplateFromFile('Index');
    let worker = '';
    try { if (role) worker = webUserWorkers_()[email] || ''; } catch (err) { /* lỗi bộ nhớ thợ không chặn mở trang */ }
    t.boot = webSafeJson_({ email, role, roleLabel: role ? WEB.roleLabel[role] : '', worker, error, diag: (wantDiag || !role) ? webDiag_() : null });
    return t.evaluate()
      .setTitle(WEB.title)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
  } catch (err) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">Lỗi khởi động Web App: ' + webEscape_(msg_(err)) + '</p>').setTitle(WEB.title);
  }
}
function include_(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }
function webSafeJson_(x) { const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029); return JSON.stringify(x).replace(/</g, '\\u003c').split(LS).join('\\u2028').split(PS).join('\\u2029'); }
function webEscape_(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// 2. Người dùng & vai trò
function webEmail_() {
  const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  if (!email) throw Error('Không đọc được email người dùng. Web App phải triển khai với "Execute as: User accessing the web app".');
  return email;
}
function webUsers_() {
  const m = readJson_(WEB.users, {});
  if (!m || typeof m !== 'object' || Array.isArray(m)) throw Error('Danh sách người dùng Web App bị lỗi; không tự xóa.');
  const out = {};
  for (const [k, v] of Object.entries(m)) if (WEB.roles.includes(v)) out[String(k).toLowerCase()] = v;
  return out;
}
// Tên thợ gắn với từng email (tách khỏi TH_WEB_USERS để không đổi định dạng danh sách quyền).
function webUserWorkers_() {
  const m = readJson_(WEB.userWorker, {});
  if (!m || typeof m !== 'object' || Array.isArray(m)) throw Error('Danh sách gắn email – thợ bị lỗi; không tự xóa.');
  const out = {};
  for (const [k, v] of Object.entries(m)) { const n = String(v || '').replace(/\s+/g, ' ').trim(); if (n) out[String(k).toLowerCase()] = n.slice(0, 40); }
  return out;
}
function webSaveUserWorkerCore_(p, u) {
  const email = webCheckEmail_(p.email), users = webUsers_();
  if (!users[email]) throw Error('Không có người dùng ' + email + '.');
  const worker = String(p.worker || '').replace(/\s+/g, ' ').trim();
  if (worker.length > 40 || /[,;\/+&]/.test(worker)) throw Error('Tên thợ không hợp lệ (tối đa 40 ký tự, không dùng , ; / + &).');
  const m = webUserWorkers_();
  if (worker) m[email] = worker; else delete m[email];
  th23Json_(WEB.userWorker, m);
  return worker ? email + ' → thợ ' + worker + ' ("Việc của tôi" ở tab Công việc).' : 'Đã bỏ gắn thợ cho ' + email + '.';
}
function webRole_(email) { const r = webUsers_()[email]; return WEB.roles.includes(r) ? r : null; }
function webRank_(role) { return WEB.roles.indexOf(role); }
function webCheckEmail_(v) {
  const email = String(v || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('Email không hợp lệ: ' + v);
  return email;
}
function webSaveUsers_(users) {
  if (!Object.values(users).includes('admin')) throw Error('Phải còn ít nhất một quản trị.');
  th23Json_(WEB.users, users);
}

// Chạy từ menu Bảng Tổng Hợp: ghi ID bảng chính cho Web App và nhận người chạy làm quản trị đầu tiên.
function caiDatWebApp() {
  const ss = active_();
  return run_(ss, () => {
    const email = webEmail_(), users = webUsers_();
    const hasAdmin = Object.values(users).includes('admin');
    if (hasAdmin && users[email] !== 'admin') throw Error('Web App đã có quản trị. Nhờ quản trị thêm ' + email + ' trong mục Cài đặt của web.');
    users[email] = 'admin';
    webSaveUsers_(users);
    th23SetProp_(TH23.master, ss.getId());
    let url = '';
    try { url = ScriptApp.getService().getUrl() || ''; } catch (e) {}
    return 'Đã cài Web App: ' + email + ' là quản trị.' + (url ? ' Địa chỉ: ' + url : ' Chưa triển khai (Deploy → New deployment → Web app).');
  });
}

// 3. Bối cảnh chạy
function webSs_() {
  let ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
  if (ss) return ss;
  const id = props_().getProperty(TH23.master);
  if (!id) throw Error('Web App chưa biết Bảng Tổng Hợp. Mở Bảng Tổng Hợp → menu TỔNG HỢP CẦU THANG → Cài đặt Web App.');
  return SpreadsheetApp.openById(id);
}
function webDiag_() {
  const r = {};
  const t = (k, fn) => { try { r[k] = fn(); } catch (e) { r[k] = 'Lỗi: ' + msg_(e); } };
  t('activeSpreadsheet', () => !!SpreadsheetApp.getActiveSpreadsheet());
  t('documentProperties', () => !!PropertiesService.getDocumentProperties());
  t('masterConfigured', () => !!PropertiesService.getDocumentProperties().getProperty(TH23.master));
  t('usersConfigured', () => Object.keys(webUsers_()).length);
  t('documentLock', () => {
    const l = LockService.getDocumentLock();
    if (!l) return false;
    const ok = l.tryLock(1000); if (ok) l.releaseLock();
    return ok ? true : 'Có khóa nhưng đang bận';
  });
  t('activeUser', () => Session.getActiveUser().getEmail() || '(trống)');
  t('effectiveUser', () => Session.getEffectiveUser().getEmail() || '(trống)');
  t('scriptTimeZone', () => Session.getScriptTimeZone());
  t('webAppUrl', () => ScriptApp.getService().getUrl() || '(chưa triển khai)');
  return r;
}
function webStatus_(ss) {
  const p = props_();
  let pending = false, phone = '';
  try { pending = !!th23Pending_(); } catch (e) { pending = 'Lỗi: ' + msg_(e); }
  try {
    const sh = ss.getSheetByName(CFG.shDienThoai);
    if (sh && sh.getRange('D6').getNote() === '[TH_V23_PHONE]') phone = sh.getRange(TH23.phone.status).getDisplayValue();
  } catch (e) {}
  return {
    auto: p.getProperty(TH23.auto) === '1',
    phone: !!p.getProperty(CFG.keyTrigger),
    lastSuccess: p.getProperty(TH23.last) || '',
    hidePaid: p.getProperty(TH23.paid) === '1',
    syncUnfinished: !!p.getProperty(TH23.cycleSig),
    scanUnfinished: !!p.getProperty(TH23.scanCursor),
    pending,
    phoneStatus: String(phone).slice(0, 2000)
  };
}

// 4. Danh sách lệnh. read: chỉ đọc, không lấy khóa. write: chạy trong run_() và trả về chuỗi kết quả.
//    run: việc dài không ghi Bảng Tổng Hợp (xuất file, gọi Telegram): không lấy khóa nhưng vẫn ghi nhật ký như write.
const WEB_ACTIONS = Object.freeze({
  me:            { role: 'viewer', read: (ss, p, u) => ({ email: u.email, role: u.role, roleLabel: WEB.roleLabel[u.role], worker: webUserWorkers_()[u.email] || '' }) },
  dashboard:     { role: 'viewer', read: ss => webDashboardCached_(ss) }, // [WEB V2] bộ đệm dùng chung, WebData.gs mục 1b
  customer:      { role: 'viewer', read: (ss, p) => webCustomer_(ss, p) },
  status:        { role: 'viewer', read: ss => webStatus_(ss) },
  diag:          { role: 'admin',  read: () => webDiag_() },
  users:         { role: 'admin',  read: () => { const wk = webUserWorkers_(); return Object.entries(webUsers_()).map(([email, role]) => ({ email, role, worker: wk[email] || '' })).sort((a, b) => a.email.localeCompare(b.email)); } },
  trashPreview:  { role: 'admin',  read: ss => webTrashPreview_(ss) },
  newCustomerForm: { role: 'staff', read: ss => webNewCustomerForm_(ss) },
  importPreview: { role: 'staff', read: (ss, p) => webImportPreview_(ss, p) },
  soDo:          { role: 'viewer', read: (ss, p) => webSoDo_(ss, p) }, // WebSoDo.gs – số đo kính (thư viện TKLoi)
  vatTu:         { role: 'viewer', read: (ss, p) => webVatTu_(ss, p) }, // WebVatTu.gs – kết quả vật tư lần tính gần nhất
  workers:       { role: 'admin',  read: ss => webWorkersRead_(ss) },
  tgConfig:      { role: 'admin',  read: () => tgConfigRead_() },
  exportSheets:  { role: 'admin',  read: (ss, p) => xfSheets_(ss, p) },
  exportPdf:     { role: 'admin',  read: (ss, p) => xfPdfData_(p) },
  tgChats:       { role: 'admin',  run: (ss, p, u, c) => tgChatsCore_(p, c) },
  tgTest:        { role: 'admin',  run: (ss, p, u, c) => tgTestCore_(p, u, c) },
  exportSend:    { role: 'admin',  run: (ss, p, u, c) => xfSendCore_(ss, p, u, c), maxPayload: 30000000 }, // kèm PDF + ảnh các trang (base64), tối đa ~30 MB
  // Số đo kính: chạy dưới khóa của FILE KHÁCH (TKLoi.khoaFile), không giữ khóa Bảng Tổng Hợp trong lúc thêm/xóa hàng.
  soDoEdit:        { role: 'staff', run: (ss, p, u, c) => webSoDoEditCore_(ss, p, c), maxPayload: 200000 },
  soDoAdd:         { role: 'staff', run: (ss, p, u, c) => webSoDoAddCore_(ss, p, c) },
  soDoDelete:      { role: 'staff', run: (ss, p, u, c) => webSoDoDeleteCore_(ss, p, c), maxPayload: 200000 },
  soDoDeleteEmpty: { role: 'staff', run: (ss, p, u, c) => webSoDoDeleteEmptyCore_(ss, p, c) },
  vatTuTinh:       { role: 'staff', run: (ss, p, u, c) => webVatTuTinhCore_(ss, p, c), maxPayload: 100000 }, // WebVatTu.gs – bộ tính TKLoi
  // [WEB V2] Sửa bước / thông tin khách: ghi file khách dưới khóa CỦA FILE ĐÓ (webFileLock_), rồi giữ khóa Bảng TH
  // chốc lát để cập nhật khách (webSyncOneLocked_). Không còn chờ cả lượt đồng bộ 5 phút.
  editSteps:       { role: 'staff', run: (ss, p, u, c) => webEditStepsCore_(ss, p, c) },
  editInfo:        { role: 'staff', run: (ss, p, u, c) => webEditInfoCore_(ss, p, c) },

  sync:          { role: 'staff', write: ss => dongBo_(ss), resume: () => !!props_().getProperty(TH23.cycleSig) },
  scan:          { role: 'staff', write: ss => quetKhach_(ss), resume: () => !!props_().getProperty(TH23.scanCursor) },
  createCustomer:{ role: 'staff', write: (ss, p, u, c) => webCreateCustomerCore_(ss, p, c) },
  importCustomer:{ role: 'staff', write: (ss, p, u, c) => webImportCustomerCore_(ss, p, c) },

  upgradeScan:   { role: 'admin', write: ss => th23ScanCore_(ss, true), resume: () => !!props_().getProperty(TH23.scanCursor) },
  dropdown:      { role: 'admin', write: ss => th23SyncDropdownCore_(ss) },
  autoOn:        { role: 'admin', write: ss => th23AutoCore_(ss, true) },
  autoOff:       { role: 'admin', write: ss => th23AutoCore_(ss, false) },
  autoTakeover:  { role: 'admin', write: ss => nhanDongBoTuDongCore_(ss) },
  phoneInstall:  { role: 'admin', write: ss => caiDatDieuKhienDienThoaiCore_(ss) },
  phoneRemove:   { role: 'admin', write: ss => goDieuKhienDienThoaiCore_(ss) },
  hidePaid:      { role: 'admin', write: ss => th23SetPaidCore_(ss, true) },
  showPaid:      { role: 'admin', write: ss => th23SetPaidCore_(ss, false) },
  collapse:      { role: 'admin', write: ss => th23GroupCore_(ss, true) },
  expand:        { role: 'admin', write: ss => th23GroupCore_(ss, false) },
  repairFinance: { role: 'admin', write: ss => th23RepairAllFinanceCore_(ss) },
  checkStructure:{ role: 'admin', write: ss => kiemTraCauTrucCore_(ss) },
  setSource:     { role: 'admin', write: (ss, p) => thietLapNguonDriveCore_(ss, String(p.folder || ''), String(p.template || '')) },
  addStep:       { role: 'admin', write: (ss, p) => webStepChange_(ss, p, true) },
  removeStep:    { role: 'admin', write: (ss, p) => webStepChange_(ss, p, false) },
  trashConfirm:  { role: 'admin', write: (ss, p) => webTrashConfirm_(ss, p) },
  saveUser:      { role: 'admin', write: (ss, p, u) => webSaveUserCore_(p, u) },
  removeUser:    { role: 'admin', write: (ss, p, u) => webRemoveUserCore_(p, u) },
  saveUserWorker: { role: 'admin', write: (ss, p, u) => webSaveUserWorkerCore_(p, u) },
  saveWorkers:   { role: 'admin', write: (ss, p, u, c) => webWorkersSaveCore_(ss, p, c) },
  tgSave:        { role: 'admin', write: (ss, p, u, c) => tgSaveCore_(p, c) }
});

/** Điểm vào duy nhất cho google.script.run. Luôn trả chuỗi JSON để tránh lỗi tuần tự hóa Date. */
function api(action, payloadJson) {
  const out = { ok: false, action: String(action || '') };
  let user = null, ss = null, def = null, p = {};
  const audit = { detail: '' };
  try {
    def = Object.prototype.hasOwnProperty.call(WEB_ACTIONS, out.action) ? WEB_ACTIONS[out.action] : null;
    if (!def) throw Error('Lệnh không hợp lệ.');
    p = webPayload_(payloadJson, def.maxPayload);
    const email = webEmail_(), role = webRole_(email);
    if (!role) throw Error('Tài khoản ' + email + ' chưa được cấp quyền dùng Web App.');
    if (webRank_(role) < webRank_(def.role)) throw Error('Lệnh này cần quyền ' + WEB.roleLabel[def.role] + '.');
    user = { email, role };
    ss = webSs_();
    if (def.read) {
      out.data = def.read(ss, p, user);
      out.ok = true;
    } else if (def.run) {
      out.message = String(def.run(ss, p, user, audit) || 'Đã hoàn thành.');
      out.ok = true;
      if (audit.data !== undefined) out.data = audit.data;
    } else {
      const msg = run_(ss, () => def.write(ss, p, user, audit));
      if (msg === undefined) { out.busy = true; throw Error('Hệ thống đang bận (có lệnh khác hoặc đồng bộ tự động đang chạy). Thử lại sau ít phút.'); }
      out.ok = true;
      out.message = String(msg || 'Đã hoàn thành.');
      if (audit.data !== undefined) out.data = audit.data;
      out.continuation = def.resume ? def.resume() : false;
      out.status = webStatus_(ss);
    }
  } catch (e) {
    out.ok = false;
    out.message = msg_(e);
    if (/^XUNG ĐỘT/.test(out.message)) out.conflict = true;
    if (/^TRÙNG TÊN/.test(out.message)) out.duplicate = true;
    if (/^CHỌN NHÓM/.test(out.message)) out.choose = true; // WebSoDo: lõi hỏi chọn nhóm kính trước khi thêm hàng
    console.error('[WEB] ' + out.action + ': ' + out.message);
  }
  if (def && (def.write || def.run) && user && ss) webAudit_(ss, user.email, out.action, audit.detail || webBrief_(p), (out.ok ? '' : 'LỖI: ') + (out.message || ''));
  return JSON.stringify(out);
}
function webPayload_(json, max) {
  if (json === undefined || json === null || json === '') return {};
  if (typeof json !== 'string') throw Error('Dữ liệu gửi lên không hợp lệ.');
  if (json.length > (max || 50000)) throw Error(max ? 'Dữ liệu gửi lên quá lớn (quá nhiều trang hoặc ảnh quá nặng).' : 'Dữ liệu gửi lên không hợp lệ.');
  const p = JSON.parse(json);
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw Error('Dữ liệu gửi lên không hợp lệ.');
  return p;
}
// Không bao giờ ghi bí mật (bot token Telegram) vào nhật ký, kể cả khi lệnh lỗi trước khi tự đặt audit.detail.
// File gửi kèm (PDF/ảnh dạng base64) cũng bỏ khỏi nhật ký cho gọn.
function webBrief_(p) { const s = JSON.stringify(p || {}, (k, v) => k === 'token' && v ? '***' : (k === 'pdf' || k === 'images') && v ? '[file]' : v); return s === '{}' ? '' : s.slice(0, 2000); }

// Nhật ký thao tác: sheet riêng, chỉ thêm hàng; lỗi ghi nhật ký không làm hỏng lệnh.
function webAudit_(ss, email, action, detail, result) {
  try {
    let sh = ss.getSheetByName(WEB.audit);
    if (!sh) {
      sh = ss.insertSheet(WEB.audit);
      sh.getRange('A1:E1').setValues([['Thời điểm', 'Người dùng', 'Lệnh', 'Chi tiết', 'Kết quả']]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    sh.appendRow([new Date(), email, action, literal_(String(detail || '').slice(0, 5000)), literal_(String(result || '').slice(0, 5000))]);
  } catch (e) { console.warn('Không ghi được nhật ký web: ' + msg_(e)); }
}

// 5. Lệnh có xác nhận
function webStepChange_(ss, p, add) {
  const pos = Number(p.pos);
  if (!p.signature) throw Error('Thiếu chữ ký cấu trúc; tải lại trang.');
  if (!add) {
    const confirm = chuanHoaChuoi1Dong_(p.confirm).toUpperCase();
    if (confirm !== 'XOA ' + pos && confirm !== 'XÓA ' + pos) throw Error('Chưa nhập đúng xác nhận "XOA ' + pos + '".');
  }
  return thayDoiBuoc_(ss, add, pos, add ? chuanHoaChuoi1Dong_(p.desc) : '', String(p.signature));
}
function webTrashPreview_(ss) {
  const pending = th23Pending_();
  if (pending) return { pending: true, id: pending.id, stage: pending.stage || '' };
  const plan = th23TrashList_(ss);
  return { pending: false, list: plan.list, errors: plan.errors, token: th23TrashToken_(plan.list) };
}
function webTrashConfirm_(ss, p) {
  if (th23Pending_()) return th23RemoveCore_(ss, []);
  const current = th23TrashList_(ss);
  if (!current.list.length) return 'Không có file đã xác minh nằm trong thùng rác.';
  if (String(p.token || '') !== th23TrashToken_(current.list)) throw Error('Danh sách thùng rác đã thay đổi. Bấm Kiểm tra lại để xác nhận danh sách mới.');
  return th23RemoveCore_(ss, current.list.map(x => x.id)) + (current.errors.length ? ' | Giữ đăng ký: ' + current.errors.join('; ') : '');
}
function webSaveUserCore_(p, u) {
  const email = webCheckEmail_(p.email), role = String(p.role || '');
  if (!WEB.roles.includes(role)) throw Error('Vai trò không hợp lệ.');
  const users = webUsers_(), old = users[email];
  users[email] = role;
  webSaveUsers_(users);
  return (old ? 'Đã đổi quyền ' : 'Đã thêm ') + email + ': ' + WEB.roleLabel[role] + '. Nhớ chia sẻ quyền Drive tương ứng (Sửa cho Nhân viên/Quản trị).';
}
function webRemoveUserCore_(p, u) {
  const email = webCheckEmail_(p.email), users = webUsers_();
  if (!users[email]) return 'Không có người dùng ' + email + '.';
  delete users[email];
  webSaveUsers_(users);
  const wk = webUserWorkers_(); if (wk[email]) { delete wk[email]; th23Json_(WEB.userWorker, wk); }
  return 'Đã gỡ quyền Web App của ' + email + '. Quyền Drive không thay đổi.';
}

// 6. Bàn giao trigger. Trigger cài đặt luôn chạy dưới tài khoản người tạo, và mỗi tài khoản chỉ thấy/xóa được trigger của mình.
//    V2.3 ghi UID trigger vào Document Property; handler chỉ chạy khi triggerUid khớp UID đó.
//    Vì vậy đổi UID là đủ để trigger cũ của tài khoản khác ngừng có tác dụng (nó vẫn được gọi nhưng thoát ngay).
function webPhoneTriggers_(ss) {
  return ScriptApp.getProjectTriggers().filter(t =>
    [CFG.phoneHandler, 'onEdit'].includes(t.getHandlerFunction()) &&
    t.getEventType() === ScriptApp.EventType.ON_EDIT &&
    t.getTriggerSourceId() === ss.getId());
}
function webMe_() { try { return Session.getEffectiveUser().getEmail() || 'tài khoản này'; } catch (e) { return 'tài khoản này'; } }

// Gỡ điều khiển điện thoại: xóa trigger onEdit của tài khoản đang chạy và xóa UID đã đăng ký.
// Trigger của tài khoản khác (nếu còn) không xóa được nhưng ngừng có tác dụng vì không còn UID khớp.
function goDieuKhienDienThoai() { const ss = active_(); return run_(ss, () => goDieuKhienDienThoaiCore_(ss)); }
function goDieuKhienDienThoaiCore_(ss) {
  const p = props_(), oldUid = String(p.getProperty(CFG.keyTrigger) || '');
  const mine = webPhoneTriggers_(ss);
  const ownedOld = !!oldUid && mine.some(t => String(t.getUniqueId()) === oldUid);
  mine.forEach(t => ScriptApp.deleteTrigger(t));
  if (oldUid) p.deleteProperty(CFG.keyTrigger);
  if (!oldUid && !mine.length) return 'Chưa có điều khiển điện thoại nào được cài; không cần gỡ.';
  return 'Đã gỡ điều khiển điện thoại' + (mine.length ? ' (xóa ' + mine.length + ' trigger của ' + webMe_() + ')' : '') + '.' +
    (oldUid && !ownedOld ? ' Trigger cũ thuộc tài khoản khác đã ngừng có tác dụng; chủ cũ có thể xóa nó trong Apps Script → Trình kích hoạt.' : '') +
    ' Sheet "Thao tác điện thoại" sẽ không nhận lệnh cho tới khi chạy "Cài đặt điều khiển điện thoại".';
}

// Nhận đồng bộ tự động 5 phút về tài khoản đang chạy, kể cả khi trigger cũ thuộc tài khoản khác (người cài đã nghỉ, đã bàn giao).
// Tạo trigger mới trước, chỉ đổi UID khi tạo thành công: lỗi giữa chừng không làm mất trigger đang chạy.
function nhanDongBoTuDong() { const ss = active_(); return run_(ss, () => nhanDongBoTuDongCore_(ss)); }
function nhanDongBoTuDongCore_(ss) {
  th23NoPending_();
  const sh = sheet_(ss, CFG.shDienThoai);
  if (sh.getRange('D6').getNote() !== '[TH_V23_PHONE]') throw Error('Cần thiết lập vùng điều khiển V2.3 trước (Cài đặt điều khiển điện thoại).');
  const p = props_(), oldUid = String(p.getProperty(TH23.clock) || '');
  const mine = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === TH23.clockHandler && t.getEventType() === ScriptApp.EventType.CLOCK);
  let keeper = mine.find(t => t.getUniqueId() === oldUid) || mine[0], created = false;
  const ownedOld = !!oldUid && !!keeper && keeper.getUniqueId() === oldUid;
  if (!keeper) { keeper = ScriptApp.newTrigger(TH23.clockHandler).timeBased().everyMinutes(5).create(); created = true; }
  try { p.setProperties({ [TH23.master]: ss.getId(), [TH23.clock]: keeper.getUniqueId(), [TH23.auto]: '1' }, false); }
  catch (e) { if (created) ScriptApp.deleteTrigger(keeper); throw e; }
  mine.filter(t => t.getUniqueId() !== keeper.getUniqueId()).forEach(t => ScriptApp.deleteTrigger(t));
  sh.getRange(TH23.phone.auto).setValue(true);
  th23Report_(ss, 'Đã bật lịch đồng bộ 5 phút dưới tài khoản ' + webMe_() + '.');
  return 'Đồng bộ tự động 5 phút đang chạy dưới tài khoản ' + webMe_() + '.' +
    (ownedOld ? ' Trigger vốn đã thuộc tài khoản này.' : '') +
    (oldUid && !ownedOld ? ' Trigger cũ thuộc tài khoản khác đã ngừng có tác dụng; chủ cũ có thể xóa nó trong Apps Script → Trình kích hoạt.' : '');
}
