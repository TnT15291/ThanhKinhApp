/**
 * THÀNH KÍNH | WEB APP V1 | WebData.gs
 * Đọc dữ liệu cho giao diện và sửa dữ liệu bước tại FILE KHÁCH (nguồn gốc), sau đó đồng bộ riêng khách đó
 * lên Bảng Tổng Hợp bằng chính th23ReadCustomer_/th23RegisterOrWrite_ của V2.3.
 * Không bao giờ ghi trực tiếp dữ liệu bước lên Tổng Hợp Tháng (bảng đó là bản sao đồng bộ).
 */
const WEB_PARAMS = Object.freeze(['Ngày', 'Tiền liên quan', 'Người phụ trách', 'Trạng thái công việc', 'Ghi chú riêng']);
// Vùng thông tin khách trên "Bảng Số Liệu Gốc": nhãn ở cột A (gộp A:B), giá trị ở cột C (gộp C:I), hàng 5–10.
// Các sheet Báo giá, Đặt hàng nhà máy, In bảng kê, Biên bản, Tài chính đều lấy lại từ C5:C10 bằng công thức.
// Tên khách = C5 (+ " - " + C6), theo th23Name_.
// [V4.0] Hàng tách nhiều ô: nếu ô C của hàng là NHÃN (chữ kết thúc bằng ":", không công thức) thì hàng đó gồm
// các cặp "nhãn: giá trị" trong C..I. VD File Mẫu 12/2026 hàng 8: C8 "Sập 25mm:" → D8; E8:F8 "Sơn ngoài màu:" → G8:I8.
// Mỗi ô giá trị là một trường riêng, khóa "8D", "8G"; hàng thường giữ khóa "5".."10" như cũ. File khách cũ (C8 là giá trị) không đổi.
const WEB_INFO = Object.freeze({
  first: 5, last: 10, labelCol: 1, valueCol: 3, lastCol: 9, nameRow: 5, multiRow: 10,
  link: 'N11', linkLabel: 'L11', linkHint: '(Dán link thư mục Drive 5TB của khách)', maxLen: 1000
});

// Gợi ý cho ô thông tin dạng combo (chọn hoặc gõ mới): Document Property, mỗi nhãn giữ các giá trị gần nhất.
const WEB_HINTS = Object.freeze({ key: 'TH_WEB_INFO_HINTS', max: 20, maxLen: 100, maxBytes: 8000, cacheSec: 600 });

function webIsDate_(v) { return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime()); }
function webNum_(v) { return typeof v === 'number' && Number.isFinite(v) ? v : null; }
function webId_(v) { const id = String(v || ''); if (!/^[\w-]{10,}$/.test(id)) throw Error('File ID không hợp lệ.'); return id; }
function webUrl_(id) { return 'https://docs.google.com/spreadsheets/d/' + id + '/edit'; }

// 1. Tổng quan: đọc Tổng Hợp Tháng một lần; nhận diện khối bằng indexBlocks_ (Note ID + Link gốc), chỉ đọc.
function webDashboard_(ss) {
  const sh = sheet_(ss, CFG.shTongHop), l = layoutTongHop_(sh);
  const idx = indexBlocks_(sh, l, layRowMap_(), false);
  const top = sh.getRange(1, 1, 1, l.width).getValues()[0];
  const blocks = Object.entries(idx.map).sort((a, b) => a[1] - b[1]);
  let customers = [];
  if (blocks.length) {
    const first = blocks[0][1], end = blocks[blocks.length - 1][1] + 4;
    const rg = sh.getRange(first, 1, end - first + 1, l.width), v = rg.getValues(), d = rg.getDisplayValues();
    const tz = ss.getSpreadsheetTimeZone();
    customers = blocks.map(([id, row]) => webBlock_(id, row - first, v, d, l, tz));
  }
  return {
    steps: l.desc, n: l.n, signature: layoutSignature_(l),
    totals: { total: webNum_(top[l.colGiaTri - 1]), paid: webNum_(top[l.colDaTT - 1]), debt: webNum_(top[l.colConNo - 1]) },
    customers, blockErrors: idx.errors, workers: webWorkersCached_(), status: webStatus_(ss), at: new Date().toISOString()
  };
}
// 1b. [WEB V2] Bộ đệm Tổng quan (CacheService của dự án). Dữ liệu Tổng quan giống nhau với mọi người xem (quyền đã
// kiểm ở api() trước khi đọc), nên dùng chung một bản. Mở web lần sau không phải mở và đọc lại Bảng Tổng Hợp.
//  - Bỏ bộ đệm = đổi "thế hệ" (gen): run_() (mọi lệnh giữ khóa Bảng TH: menu, điện thoại, web), webSyncOne_ khi khách
//    đổi, đồng bộ theo lịch khi có khách đổi. Bản đang đọc dở lúc gen đổi được cất dưới gen cũ nên không ai đọc lại.
//  - Sửa tay thẳng trên Bảng TH (không qua lệnh) hoặc trạng thái đồng bộ: cũ tối đa ttl giây.
//  - Một giá trị Cache tối đa 100KB → cắt chuỗi JSON thành nhiều phần (≤ 30.000 ký tự ≈ 90KB kể cả chữ có dấu).
const WEB_DASH = Object.freeze({ gen: 'webDashGen', key: 'webDash1:', ttl: 300, genTtl: 21600, part: 30000, maxParts: 60 });
function webDashInvalidate_() {
  try { CacheService.getScriptCache().put(WEB_DASH.gen, Utilities.getUuid(), WEB_DASH.genTtl); } catch (e) { console.warn('Không bỏ được bộ đệm Tổng quan: ' + msg_(e)); }
}
function webDashboardCached_(ss) {
  let cache = null, k = '';
  try {
    cache = CacheService.getScriptCache();
    let gen = cache.get(WEB_DASH.gen);
    if (!gen) { gen = Utilities.getUuid(); cache.put(WEB_DASH.gen, gen, WEB_DASH.genTtl); }
    k = WEB_DASH.key + gen;
    const n = Number(cache.get(k + ':n'));
    if (Number.isInteger(n) && n > 0 && n <= WEB_DASH.maxParts) {
      const keys = Array.from({ length: n }, (_, i) => k + ':' + i), got = cache.getAll(keys);
      if (keys.every(x => typeof got[x] === 'string')) return Object.assign(JSON.parse(keys.map(x => got[x]).join('')), { cached: true });
    }
  } catch (e) { cache = null; console.warn('Bộ đệm Tổng quan lỗi, đọc thẳng Bảng TH: ' + msg_(e)); }
  const data = webDashboard_(ss);
  if (cache) {
    try {
      const s = JSON.stringify(data), n = Math.ceil(s.length / WEB_DASH.part), parts = {};
      if (n <= WEB_DASH.maxParts) {
        for (let i = 0; i < n; i++) parts[k + ':' + i] = s.slice(i * WEB_DASH.part, (i + 1) * WEB_DASH.part);
        cache.putAll(parts, WEB_DASH.ttl);
        cache.put(k + ':n', String(n), WEB_DASH.ttl); // ghi sau cùng: chỉ đọc khi đã đủ các phần
      }
    } catch (e) { console.warn('Không lưu được bộ đệm Tổng quan: ' + msg_(e)); }
  }
  return data;
}
// Mỗi bước gửi dạng mảng [ngày, tiền, người, trạng thái, ghi chú] (chuỗi hiển thị; tiền là số nếu có) để gói dữ liệu nhỏ.
// dates[j]: ngày của bước dạng yyyy-MM-dd (chỉ khi ô là ngày thật) để lọc theo khoảng ngày.
// current: bước đầu tiên chưa "Đã xong" (bỏ qua "Đã hủy"); n + 1 = đã xong mọi bước.
function webBlock_(id, o, v, d, l, tz) {
  const c0 = CFG.colBuoc1 - 1, steps = [], dates = [];
  let current = 0, incident = false;
  for (let j = 0; j < l.n; j++) {
    const c = c0 + j, money = v[o + 1][c], st = norm_(d[o + 3][c]);
    steps.push([d[o][c], typeof money === 'number' ? money : d[o + 1][c], d[o + 2][c], d[o + 3][c], d[o + 4][c]]);
    dates.push(webIsDate_(v[o][c]) ? Utilities.formatDate(v[o][c], tz, 'yyyy-MM-dd') : '');
    if (st === 'su co') incident = true;
    if (!current && st !== 'da xong' && st !== 'da huy') current = j + 1;
  }
  if (!current) current = l.n + 1;
  const m = o + 1, total = v[m][l.colGiaTri - 1], paid = v[m][l.colDaTT - 1], debt = v[m][l.colConNo - 1];
  const notes = [0, 1, 2, 3, 4].map(i => d[o + i][l.colGhiChu - 1]).filter(Boolean);
  return {
    id, stt: d[o][0], name: chuanHoaChuoi1Dong_(v[o][CFG.colKhach - 1]), steps, dates, current, incident,
    total: webNum_(total), paid: webNum_(paid), debt: webNum_(debt),
    debtText: typeof debt === 'number' ? '' : d[m][l.colConNo - 1],
    paidOff: th23IsPaid_(total, debt), note: [...new Set(notes)].join(' · '), url: webUrl_(id)
  };
}

// 2. Chi tiết khách: đọc trực tiếp file nguồn để sửa (giá trị "old" dùng kiểm tra xung đột khi lưu).
function webCustomer_(ss, p) {
  const id = webId_(p.id);
  if (!layRegIds_().includes(id)) throw Error('Khách chưa được đăng ký trên Bảng Tổng Hợp.');
  const main = layoutTongHop_(sheet_(ss, CFG.shTongHop)), issue = issues_()[id] || '';
  const file = DriveApp.getFileById(id);
  if (file.isTrashed() === true) throw Error('File khách đang ở thùng rác.');
  const f = SpreadsheetApp.openById(id), sh = sheet_(f, CFG.shGocKhach), l = layoutKhach_(sh);
  checkCompatible_(main, l, f.getName());
  const tz = f.getSpreadsheetTimeZone();
  const rg = sh.getRange(5, CFG.gocColBuoc1, 5, l.n), v = rg.getValues(), d = rg.getDisplayValues(), fm = rg.getFormulas(), dv = rg.getDataValidations();
  const steps = l.desc.map((desc, j) => ({
    desc,
    cells: [0, 1, 2, 3, 4].map(i => ({
      old: webCanon_(v[i][j], tz), show: d[i][j], input: webInput_(v[i][j], i, tz),
      formula: !!fm[i][j], choices: (i === 2 || i === 3) ? webChoices_(dv[i][j]) : null
    }))
  }));
  const info = webInfoRead_(sh, tz), link = webLinkRead_(sh, tz);
  const canEditInfo = !issue && sh.getRange(WEB_INFO.first, WEB_INFO.valueCol, WEB_INFO.last - WEB_INFO.first + 1, 1).canEdit();
  if (canEditInfo) { const tc = webCachedTemplateChoices_(), hints = webHints_(); info.forEach(i => { i.choices = webComboChoices_(i, tc, hints); }); }
  const meta = sh.getRange('L10:N11').getDisplayValues();
  let finance = null;
  try {
    const fc = th23FinanceCols_(sh, l), row = sh.getRange(6, fc.total, 1, 3).getValues()[0], rowD = sh.getRange(6, fc.total, 1, 3).getDisplayValues()[0];
    finance = { total: webNum_(row[0]), paid: webNum_(row[1]), debt: webNum_(row[2]), debtText: typeof row[2] === 'number' ? '' : rowD[2] };
  } catch (e) {}
  return {
    id, name: th23Name_(sh, f.getName()), fileName: f.getName(), url: f.getUrl(), updated: file.getLastUpdated().toISOString(),
    issue, canEdit: !issue && rg.canEdit(), steps, info, link, finance,
    canEditInfo,
    incident: norm_(meta[0][0]).includes('canh bao su co') ? meta[0][2] : '',
    driveLink: norm_(meta[1][0]).includes('link') && /^https?:\/\//i.test(meta[1][2]) ? meta[1][2] : '',
    signature: layoutSignature_(main)
  };
}
// Dạng chuẩn để so sánh "giá trị lúc mở" với "giá trị lúc lưu".
function webCanon_(v, tz) {
  if (webIsDate_(v)) return 'd:' + Utilities.formatDate(v, tz, "yyyy-MM-dd'T'HH:mm:ss");
  if (v === '' || v === null || v === undefined) return '';
  if (typeof v === 'number') return 'n:' + v;
  if (typeof v === 'boolean') return 'b:' + v;
  return 's:' + String(v);
}
function webInput_(v, i, tz) {
  if (webIsDate_(v)) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  if (v === null || v === undefined) return '';
  return typeof v === 'number' ? v : String(v);
}
function webChoices_(rule) {
  if (!rule) return null;
  const types = SpreadsheetApp.DataValidationCriteria, type = rule.getCriteriaType(), args = rule.getCriteriaValues();
  let list;
  if (type === types.VALUE_IN_LIST) list = args[0].map(String);
  else if (type === types.VALUE_IN_RANGE) list = args[0].getDisplayValues().flat().map(String);
  else return { unsupported: true };
  return { list: [...new Set(list.filter(x => x !== ''))], strict: !rule.getAllowInvalid() };
}

// 3. Sửa dữ liệu bước. payload: {id, signature, changes:[{step(1..n), param(0..4), old, value}]}
function webEditStepsCore_(ss, p, audit) {
  const id = webCheckWritable_(p.id);
  const main = layoutTongHop_(sheet_(ss, CFG.shTongHop));
  if (String(p.signature || '') !== layoutSignature_(main)) throw Error('XUNG ĐỘT: cấu trúc bước vừa thay đổi. Tải lại dữ liệu rồi sửa lại.');
  const changes = Array.isArray(p.changes) ? p.changes : [];
  if (!changes.length) return 'Không có thay đổi để lưu.';
  if (changes.length > 5 * main.n) throw Error('Quá nhiều thay đổi trong một lần lưu.');
  const seen = new Set();
  for (const c of changes) {
    if (!Number.isInteger(c.step) || c.step < 1 || c.step > main.n || !Number.isInteger(c.param) || c.param < 0 || c.param > 4) throw Error('Vị trí ô sửa không hợp lệ.');
    const k = c.step + ':' + c.param;
    if (seen.has(k)) throw Error('Trùng ô sửa.');
    seen.add(k);
  }
  const f = SpreadsheetApp.openById(id);
  const msg = webFileLock_(f, () => {
    // Đọc lại TRONG khóa file: thêm/bớt bước cũng giữ khóa từng file (khoaFileKhach_), nên không chen được
    // giữa lúc kiểm tra cấu trúc và lúc ghi.
    if (issues_()[id]) throw Error('File khách đang có dấu lỗi cấu trúc; quản trị cần kiểm tra trước.');
    const sh = sheet_(f, CFG.shGocKhach), l = layoutKhach_(sh);
    checkCompatible_(main, l, f.getName());
    const tz = f.getSpreadsheetTimeZone(), rg = sh.getRange(5, CFG.gocColBuoc1, 5, l.n);
    th23CheckRange_(rg, 'Dữ liệu bước');
    const cur = rg.getValues(), fm = rg.getFormulas(), dv = rg.getDataValidations(), shown = rg.getDisplayValues();
    const conflicts = [], plan = [];
    for (const c of changes) {
      const i = c.param, j = c.step - 1, label = 'Bước ' + c.step + ' / ' + WEB_PARAMS[i];
      if (webCanon_(cur[i][j], tz) !== String(c.old === undefined ? '' : c.old)) { conflicts.push(label); continue; }
      if (fm[i][j]) throw Error(label + ': ô có công thức, không sửa từ web.');
      const cell = rg.getCell(i + 1, j + 1);
      if (cell.isPartOfMerge()) throw Error(label + ': ô thuộc vùng gộp, không sửa từ web.');
      plan.push({ cell, label, value: webParseValue_(i, c.value, dv[i][j], tz, label), before: shown[i][j] });
    }
    if (conflicts.length) throw Error('XUNG ĐỘT: dữ liệu vừa được người khác sửa (' + conflicts.join(', ') + '). Đã tải lại; kiểm tra rồi lưu lại.');
    for (const x of plan) {
      if (x.value === '') x.cell.clearContent(); else x.cell.setValue(x.value);
    }
    SpreadsheetApp.flush();
    const after = rg.getDisplayValues();
    audit.detail = f.getName() + ' | ' + plan.map(x => x.label + ': "' + x.before + '" → "' + after[x.cell.getRow() - 5][x.cell.getColumn() - CFG.gocColBuoc1] + '"').join('; ');
    return 'Đã lưu ' + plan.length + ' ô vào file "' + f.getName() + '".';
  });
  return msg + webSyncOneLocked_(ss, id, f);
}

// [WEB V2] Khóa khi ghi FILE KHÁCH từ web: khóa của riêng file đó (TKLoi.khoaFile – chờ nhau với menu, điện thoại,
// Số đo, Vật tư trên cùng file), không giữ khóa Bảng Tổng Hợp. Nhân viên sửa các khách khác nhau không phải chờ nhau,
// cũng không phải chờ lượt đồng bộ. Dự án chưa gắn TKLoi (bản thật src/): dùng khóa Bảng TH như trước.
function webFileLock_(f, fn) {
  if (typeof TKLoi !== 'undefined') return TKLoi.khoaFile(f, fn, 20000);
  const lock = LockService.getDocumentLock();
  if (!lock || !lock.tryLock(10000)) throw Error('Hệ thống đang bận (có lệnh khác hoặc đồng bộ tự động đang chạy). Thử lại sau ít phút.');
  try { return fn(); } finally { lock.releaseLock(); }
}
// Sau khi file khách đã lưu: giữ khóa Bảng Tổng Hợp chốc lát để cập nhật riêng khách đó (extra: việc nhỏ cần khóa,
// vd lưu gợi ý nhập liệu). Bảng TH bận quá WEB_SYNC_WAIT_MS thì chỉ báo; lần đồng bộ sau cập nhật, không hoàn tác.
const WEB_SYNC_WAIT_MS = 15000;
function webSyncOneLocked_(ss, id, f, extra) {
  const lock = LockService.getDocumentLock();
  if (!lock || !lock.tryLock(WEB_SYNC_WAIT_MS)) return ' | Bảng Tổng Hợp đang bận (đang đồng bộ); dữ liệu đã lưu ở file khách, lần đồng bộ sau sẽ cập nhật Bảng Tổng Hợp.';
  try {
    if (extra) extra();
    return webSyncOne_(ss, id, f);
  } finally { lock.releaseLock(); }
}

// Kiểm tra chung trước khi ghi vào file khách đã đăng ký. Trả về File ID đã xác thực.
function webCheckWritable_(rawId) {
  th23NoPending_();
  const id = webId_(rawId);
  if (!layRegIds_().includes(id)) throw Error('Khách chưa được đăng ký trên Bảng Tổng Hợp.');
  if (issues_()[id]) throw Error('File khách đang có dấu lỗi cấu trúc; quản trị cần kiểm tra trước.');
  if (DriveApp.getFileById(id).isTrashed() === true) throw Error('File khách đang ở thùng rác.');
  return id;
}
// Đồng bộ riêng một khách lên Bảng Tổng Hợp. File nguồn đã lưu xong: lỗi ở bước này chỉ báo, không hoàn tác.
// Phải gọi khi đang giữ khóa Bảng Tổng Hợp (webSyncOneLocked_ hoặc run_).
function webSyncOne_(ss, id, f) {
  let sync = '';
  try {
    th23NoPending_(); // [WEB V2] ghi file khách nay ngoài khóa Bảng TH → kiểm tra lại trong khóa
    const ctx = th23MasterContext_(ss, true);
    th23TrackConfig_(ctx, th23CheckConfigWrite_(ss, ctx.ids));
    const kh = th23ReadCustomer_(id, ctx.l, f, true);
    const status = th23RegisterOrWrite_(ss, ctx, kh, false);
    th23CommitRegistry_(ss, ctx, ctx.ids);
    if (status !== 'unchanged') webDashInvalidate_();
    if (status !== 'unchanged' && props_().getProperty(TH23.paid) === '1') {
      SpreadsheetApp.flush();
      try { th23RefreshPaidCore_(ss, ctx); } catch (e) { sync = ' | Bộ lọc tất toán: ' + msg_(e); }
    }
    return ' Đã cập nhật Bảng Tổng Hợp.' + sync;
  } catch (e) {
    webDashInvalidate_(); // có thể đã ghi dở một phần
    return ' | Chưa cập nhật Bảng Tổng Hợp (' + msg_(e) + '); lần đồng bộ sau sẽ cập nhật.';
  }
}
// Ô ghi được từ web: có quyền sửa, không có công thức, không nằm giữa vùng gộp (ô đầu vùng gộp thì được).
function webCheckCell_(cell, label) {
  if (!cell.canEdit()) throw Error(label + ': không có quyền sửa ô ' + cell.getA1Notation() + '.');
  if (cell.getFormula()) throw Error(label + ': ô có công thức, không sửa từ web.');
  if (cell.isPartOfMerge() && cell.getMergedRanges()[0].getA1Notation().split(':')[0] !== cell.getA1Notation()) throw Error(label + ': ô nằm giữa vùng gộp, không sửa từ web.');
}

// 4. Thông tin khách (A5:I10) và link thư mục ảnh/video (N11).
// Đọc một lần A5:I10 → danh sách trường {key, row, col, label, ...}. Xem chú thích WEB_INFO về hàng tách nhiều ô.
function webInfoGrid_(sh) {
  const rows = WEB_INFO.last - WEB_INFO.first + 1, rg = sh.getRange(WEB_INFO.first, 1, rows, WEB_INFO.lastCol);
  const ends = {};
  rg.getMergedRanges().forEach(m => { ends[m.getRow() + ',' + m.getColumn()] = m.getLastColumn(); });
  return { rows, v: rg.getValues(), d: rg.getDisplayValues(), fm: rg.getFormulas(), ends };
}
function webInfoIsSubLabel_(g, k, c) { return !g.fm[k][c - 1] && /:\s*$/.test(String(g.d[k][c - 1])) && !!webInfoLabel_(g.d[k][c - 1]); }
function webInfoFields_(g) {
  const out = [];
  for (let k = 0; k < g.rows; k++) {
    const row = WEB_INFO.first + k, label = webInfoLabel_(g.d[k][WEB_INFO.labelCol - 1]);
    if (!label) continue;
    if (row === WEB_INFO.nameRow || !webInfoIsSubLabel_(g, k, WEB_INFO.valueCol)) { out.push({ key: String(row), row, col: WEB_INFO.valueCol, label }); continue; }
    for (let c = WEB_INFO.valueCol; c <= WEB_INFO.lastCol;) {
      if (!webInfoIsSubLabel_(g, k, c)) { c++; continue; }
      const vc = (g.ends[row + ',' + c] || c) + 1;
      if (vc > WEB_INFO.lastCol || webInfoIsSubLabel_(g, k, vc)) { c = vc; continue; }
      out.push({ key: row + colToA1_(vc), row, col: vc, label: label + ' – ' + webInfoLabel_(g.d[k][c - 1]) });
      c = (g.ends[row + ',' + vc] || vc) + 1;
    }
  }
  return out;
}
function webInfoRead_(sh, tz) {
  const g = webInfoGrid_(sh);
  return webInfoFields_(g).map(f => {
    const k = f.row - WEB_INFO.first, c = f.col - 1, multi = f.row === WEB_INFO.multiRow && f.col === WEB_INFO.valueCol;
    return Object.assign(f, {
      multi, required: f.row === WEB_INFO.nameRow, formula: !!g.fm[k][c],
      value: multi ? String(g.d[k][c]).trim() : chuanHoaChuoi1Dong_(g.d[k][c]), input: g.d[k][c], old: webCanon_(g.v[k][c], tz)
    });
  });
}
function webInfoLabel_(v) { return chuanHoaChuoi1Dong_(v).replace(/\s*:$/, ''); }
function webLinkRead_(sh, tz) {
  if (!norm_(sh.getRange(WEB_INFO.linkLabel).getDisplayValue()).includes('link')) return null;
  const c = sh.getRange(WEB_INFO.link), v = c.getValue(), s = String(v || '').trim();
  return { old: webCanon_(v, tz), input: /^https?:\/\//i.test(s) ? s : '', formula: !!c.getFormula() };
}
function webInfoValue_(row, raw, label) {
  const s = raw === null || raw === undefined ? '' : String(raw);
  const t = row === WEB_INFO.multiRow ? s.replace(/\r\n/g, '\n').trim() : chuanHoaChuoi1Dong_(s);
  if (t.length > WEB_INFO.maxLen) throw Error(label + ': nội dung quá dài.');
  if (row === WEB_INFO.nameRow && !t) throw Error('Tên khách hàng không được để trống.');
  if (t === '') return '';
  // Ô "Ngày…" để Sheets tự nhận dạng ngày như khi gõ tay; ô chữ ghi nguyên văn (giữ số 0 đầu, không tự đổi thành số/ngày).
  return norm_(label).startsWith('ngay') ? literal_(t) : "'" + t;
}
function webLinkValue_(raw) {
  const t = chuanHoaChuoi1Dong_(raw);
  if (!t) return WEB_INFO.linkHint;
  if (!/^https?:\/\/\S+$/i.test(t) || t.length > 2000) throw Error('Link thư mục ảnh/video phải là một đường link bắt đầu bằng https://');
  return t;
}
// Ô dạng combo: không phải Tên khách, không phải ô nhiều dòng (Lưu ý), không phải ô ngày.
function webInfoCombo_(row, label) { return row !== WEB_INFO.nameRow && row !== WEB_INFO.multiRow && !norm_(label).startsWith('ngay'); }
// Danh sách chọn (Data validation) đặt trên ô giá trị của File Mẫu (C5:I10) → {key: {list, strict}}.
function webTemplateInfoChoices_(tplSh) {
  const dv = tplSh.getRange(WEB_INFO.first, 1, WEB_INFO.last - WEB_INFO.first + 1, WEB_INFO.lastCol).getDataValidations(), out = {};
  webInfoFields_(webInfoGrid_(tplSh)).forEach(f => {
    const ch = webChoices_(dv[f.row - WEB_INFO.first][f.col - 1]);
    if (ch && !ch.unsupported && ch.list.length) out[f.key] = ch;
  });
  return out;
}
const WEB_CHOICE_CACHE = 'webInfoChoices2:'; // [V4.0] khóa theo ô ("8D"), khác bản cũ theo hàng → đổi tiền tố để bỏ bộ đệm cũ.
function webCacheChoices_(tplId, choices) { try { CacheService.getScriptCache().put(WEB_CHOICE_CACHE + tplId, JSON.stringify(choices), WEB_HINTS.cacheSec); } catch (e) {} }
// Màn hình chi tiết khách: tránh mở File Mẫu mỗi lần bằng bộ nhớ đệm 10 phút. Lỗi → không có danh sách, form vẫn dùng được.
function webCachedTemplateChoices_() {
  const id = props_().getProperty(CFG.keyTemplateId);
  if (!id) return {};
  try { const hit = CacheService.getScriptCache().get(WEB_CHOICE_CACHE + id); if (hit) return JSON.parse(hit); } catch (e) {}
  try { const out = webTemplateInfoChoices_(sheet_(SpreadsheetApp.openById(id), CFG.shGocKhach)); webCacheChoices_(id, out); return out; }
  catch (e) { console.warn('Không đọc được danh sách chọn File Mẫu: ' + msg_(e)); return {}; }
}
function webHints_() {
  try { const m = readJson_(WEB_HINTS.key, {}); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; } catch (e) { return {}; }
}
// Danh sách gửi cho giao diện. strict: chỉ được chọn trong danh sách File Mẫu; không strict: danh sách + giá trị đã nhập.
function webComboChoices_(field, tplChoices, hints) {
  if (!webInfoCombo_(field.row, field.label)) return null;
  const t = tplChoices[field.key];
  if (t && t.strict) return { list: t.list, strict: true };
  const seen = new Set(), list = [];
  for (const x of [...(t ? t.list : []), ...(hints[norm_(field.label)] || [])]) {
    const k = norm_(x);
    if (k && !seen.has(k)) { seen.add(k); list.push(String(x)); }
  }
  return { list, strict: false };
}
function webCheckChoice_(key, label, value, tplChoices) {
  const t = tplChoices[key], v = String(value || '').replace(/^'/, '');
  if (t && t.strict && v !== '' && !t.list.includes(v)) throw Error(label + ': "' + v + '" không có trong danh sách chọn của File Mẫu.');
}
// Ghi nhớ giá trị vừa nhập để lần sau gợi ý. Chỉ là gợi ý: lỗi không làm hỏng lệnh. Chạy khi đang giữ khóa Bảng TH
// (run_ hoặc webSyncOneLocked_); Bảng TH bận thì bỏ qua lần ghi nhớ này.
function webRememberHints_(pairs) {
  try {
    const m = webHints_();
    let changed = false;
    for (const p of pairs) {
      if (!webInfoCombo_(p.row, p.label)) continue;
      const v = chuanHoaChuoi1Dong_(String(p.value || '').replace(/^'/, ''));
      if (!v || v.length > WEB_HINTS.maxLen) continue;
      const k = norm_(p.label), old = Array.isArray(m[k]) ? m[k] : [];
      const next = [v, ...old.filter(x => norm_(x) !== norm_(v))].slice(0, WEB_HINTS.max);
      if (JSON.stringify(next) !== JSON.stringify(old)) { m[k] = next; changed = true; }
    }
    if (!changed) return;
    let s = JSON.stringify(m);
    while (Utilities.newBlob(s).getBytes().length > WEB_HINTS.maxBytes) {
      const k = Object.keys(m).sort((a, b) => m[b].length - m[a].length)[0];
      if (!k || !m[k].length) break;
      m[k].pop(); s = JSON.stringify(m);
    }
    th23SetProp_(WEB_HINTS.key, s);
  } catch (e) { console.warn('Không lưu được gợi ý nhập liệu: ' + msg_(e)); }
}
function webWriteCell_(cell, value) { if (value === '') cell.clearContent(); else cell.setValue(value); }

// payload: {id, changes:[{key: "5".."10" | "link", label, old, value}]}
function webEditInfoCore_(ss, p, audit) {
  const id = webCheckWritable_(p.id);
  const changes = Array.isArray(p.changes) ? p.changes : [];
  if (!changes.length) return 'Không có thay đổi để lưu.';
  if (changes.length > WEB_INFO.last - WEB_INFO.first + 2) throw Error('Quá nhiều thay đổi trong một lần lưu.');
  const f = SpreadsheetApp.openById(id);
  let plan = [];
  // [WEB V2] Ghi dưới khóa của file khách (webFileLock_), rồi mới giữ khóa Bảng TH chốc lát để cập nhật + lưu gợi ý.
  const msg = webFileLock_(f, () => {
    plan = webEditInfoWrite_(f, changes, audit);
    return 'Đã lưu ' + plan.length + ' thông tin vào file "' + f.getName() + '".';
  });
  return msg + webSyncOneLocked_(ss, id, f, () => webRememberHints_(plan.filter(x => x.row).map(x => ({ row: x.row, label: x.label, value: x.value }))));
}
function webEditInfoWrite_(f, changes, audit) {
  const sh = sheet_(f, CFG.shGocKhach), tz = f.getSpreadsheetTimeZone();
  const conflicts = [], plan = [], seen = new Set();
  let tplChoices = null, fields = null;
  for (const c of changes) {
    const key = String(c.key);
    if (seen.has(key)) throw Error('Trùng ô sửa.');
    seen.add(key);
    let cell, label, value, row = 0;
    if (key === 'link') {
      if (!webLinkRead_(sh, tz)) throw Error('Ô ' + WEB_INFO.linkLabel + ' không còn là nhãn Link thư mục; không ghi ' + WEB_INFO.link + '.');
      cell = sh.getRange(WEB_INFO.link); label = 'Link thư mục ảnh/video'; value = webLinkValue_(c.value);
    } else {
      if (!/^\d{1,2}[A-I]?$/.test(key)) throw Error('Vị trí ô sửa không hợp lệ.');
      row = parseInt(key, 10);
      if (row < WEB_INFO.first || row > WEB_INFO.last) throw Error('Vị trí ô sửa không hợp lệ.');
      // Bố cục đọc lại từ file lúc lưu: ô không còn (vd C8 vừa đổi thành nhãn) hoặc nhãn đổi → xung đột, không ghi.
      const f = (fields || (fields = webInfoFields_(webInfoGrid_(sh)))).find(x => x.key === key);
      if (!f) { conflicts.push(c.label || ('ô ' + key)); continue; }
      label = f.label;
      if (c.label !== undefined && norm_(c.label) !== norm_(label)) { conflicts.push(label); continue; }
      cell = sh.getRange(f.row, f.col); value = webInfoValue_(row, c.value, label);
      webCheckChoice_(key, label, value, tplChoices || (tplChoices = webCachedTemplateChoices_()));
    }
    if (webCanon_(cell.getValue(), tz) !== String(c.old === undefined ? '' : c.old)) { conflicts.push(label); continue; }
    webCheckCell_(cell, label);
    plan.push({ cell, label, value, before: cell.getDisplayValue(), row });
  }
  if (conflicts.length) throw Error('XUNG ĐỘT: thông tin vừa được người khác sửa (' + conflicts.join(', ') + '). Đã tải lại; kiểm tra rồi lưu lại.');
  plan.forEach(x => webWriteCell_(x.cell, x.value));
  SpreadsheetApp.flush();
  audit.detail = f.getName() + ' | ' + plan.map(x => x.label + ': "' + x.before + '" → "' + x.cell.getDisplayValue() + '"').join('; ');
  return plan;
}

// 5. Thêm khách mới: sao chép File Mẫu vào Thư mục chung, điền thông tin, rồi đăng ký riêng khách đó
// bằng đúng đường đi của lệnh quét (th23PrepareCustomer_ → th23ReadCustomer_ → th23RegisterOrWrite_).
function webNewCustomerForm_(ss) {
  const main = layoutTongHop_(sheet_(ss, CFG.shTongHop)), tpl = th23Template_(ss, main);
  const folderId = props_().getProperty(CFG.keyFolderId);
  if (!folderId) throw Error('Chưa thiết lập Thư mục chung (Cài đặt → Thư mục chung & File Mẫu).');
  const tz = tpl.f.getSpreadsheetTimeZone(), tplChoices = webTemplateInfoChoices_(tpl.sh), hints = webHints_();
  webCacheChoices_(tpl.f.getId(), tplChoices);
  return {
    fields: webInfoRead_(tpl.sh, tz).filter(x => !x.formula).map(x => ({ key: x.key, row: x.row, label: x.label, multi: x.multi, required: x.required, choices: webComboChoices_(x, tplChoices, hints) })),
    hasLink: !!webLinkRead_(tpl.sh, tz),
    folder: DriveApp.getFolderById(folderId).getName(),
    template: tpl.f.getName(),
    templateUrl: webUrl_(tpl.f.getId())
  };
}
// payload: {info: {"5": "...", "8D": "...", ...}, link, fileName, allowDuplicate} — khóa theo trường của File Mẫu (webInfoFields_).
function webCreateCustomerCore_(ss, p, audit) {
  th23NoPending_();
  const folderId = props_().getProperty(CFG.keyFolderId);
  if (!folderId) throw Error('Chưa thiết lập Thư mục chung (Cài đặt → Thư mục chung & File Mẫu).');
  const folder = DriveApp.getFolderById(folderId);
  const ctx = th23MasterContext_(ss, true), tpl = th23Template_(ss, ctx.l);
  th23CheckTemplateDropdown_(tpl.sh, ctx.l.n);
  th23TrackConfig_(ctx, th23CheckConfigWrite_(ss, ctx.ids));

  // Đọc và kiểm tra dữ liệu nhập theo đúng nhãn trên File Mẫu.
  const raw = p.info && typeof p.info === 'object' && !Array.isArray(p.info) ? p.info : {};
  const fields = webInfoRead_(tpl.sh, tpl.f.getSpreadsheetTimeZone()).filter(x => !x.formula);
  if (!fields.some(x => x.row === WEB_INFO.nameRow)) throw Error('File Mẫu không có ô Tên khách hàng tại C' + WEB_INFO.nameRow + '.');
  const tplChoices = webTemplateInfoChoices_(tpl.sh);
  const values = fields.map(x => {
    const value = webInfoValue_(x.row, raw[x.key], x.label);
    webCheckChoice_(x.key, x.label, value, tplChoices);
    return { key: x.key, row: x.row, col: x.col, label: x.label, value };
  });
  const pick = row => String((values.find(x => x.key === String(row)) || {}).value || '').replace(/^'/, '');
  const link = chuanHoaChuoi1Dong_(p.link) ? webLinkValue_(p.link) : '';
  const fileName = chuanHoaChuoi1Dong_(p.fileName) || [pick(WEB_INFO.nameRow), pick(WEB_INFO.nameRow + 1)].map(String).filter(Boolean).join(' - ');
  if (fileName.length > 200) throw Error('Tên file quá dài.');
  if (!p.allowDuplicate) {
    for (const it = folder.getFilesByName(fileName); it.hasNext();) {
      if (it.next().isTrashed() !== true) throw Error('TRÙNG TÊN: Thư mục chung đã có file "' + fileName + '".');
    }
  }

  // Kiểm tra sức chứa đăng ký (9KB) và vùng ghi trên Bảng Tổng Hợp TRƯỚC khi tạo file, tránh để lại file mồ côi.
  const probe = 'x'.repeat(50), estIds = ctx.ids.concat(probe), estMap = th23RegistryMap_(ctx, estIds);
  const row = ctx.idx.free.length ? ctx.idx.free[0] : Math.max(CFG.rowStartKH, ctx.idx.end + 1);
  estMap[probe] = row;
  th23AssertRegistry_(estIds, estMap);
  th23CheckConfigWrite_(ss, estIds, ctx.ids);
  th23CheckBlockWrite_(ctx, row, true);

  const copy = DriveApp.getFileById(tpl.f.getId()).makeCopy(fileName, folder), id = copy.getId();
  let warnings = [];
  try {
    const f = SpreadsheetApp.openById(id), sh = sheet_(f, CFG.shGocKhach);
    for (const x of values) {
      if (x.value === '') continue;
      const cell = sh.getRange(x.row, x.col);
      webCheckCell_(cell, x.label);
      cell.setValue(x.value);
    }
    if (link) { const c = sh.getRange(WEB_INFO.link); webCheckCell_(c, 'Link thư mục ảnh/video'); c.setValue(link); }
    SpreadsheetApp.flush();
    const prep = th23PrepareCustomer_(f, tpl, ctx.l, false);
    warnings = prep.warnings.slice();
    const kh = th23ReadCustomer_(id, ctx.l, f, true);
    th23RegisterOrWrite_(ss, ctx, kh, true);
  } catch (e) {
    // Chưa ghi được gì lên Bảng Tổng Hợp → bỏ file vừa tạo vào thùng rác (khôi phục được trong 30 ngày).
    let registered = !!ctx.idx.map[id];
    try { registered = registered || layRegIds_().includes(id); } catch (x) { registered = true; }
    if (!registered) {
      let trashed = false;
      try { copy.setTrashed(true); trashed = true; } catch (x) {}
      throw Error('Chưa tạo được khách: ' + msg_(e) + (trashed ? ' (đã chuyển file vừa tạo vào thùng rác)' : ' | Không xóa được file vừa tạo "' + fileName + '"; hãy xóa tay.'));
    }
    throw Error('Đã tạo file "' + fileName + '" nhưng đăng ký chưa xong: ' + msg_(e) + '. Chạy "Quét khách hàng mới" để hoàn tất.');
  }
  th23CommitRegistry_(ss, ctx, ctx.ids);
  if (ctx.layoutChanged) {
    th23FormatMain_(ctx.sh, ctx.l, ctx.idx); th23ExtendStatusRules_(ctx.sh, ctx.l, ctx.idx.end);
    SpreadsheetApp.flush();
    try { th23RefreshPaidCore_(ss, ctx); } catch (e) { warnings.push('Bộ lọc: ' + msg_(e)); }
  }
  audit.detail = fileName + ' (' + id + ') | ' + values.filter(x => x.value !== '').map(x => x.label + ': "' + String(x.value).replace(/^'/, '') + '"').join('; ') + (link ? '; Link: ' + link : '');
  audit.data = { id, url: webUrl_(id) };
  webRememberHints_(values);
  return 'Đã tạo khách "' + fileName + '" và thêm vào Bảng Tổng Hợp.' + (warnings.length ? ' | Cảnh báo: ' + warnings.join('; ') : '');
}

// 5b. Thêm khách bằng link file có sẵn: người dùng tự tạo bản sao File Mẫu, nhập trên Sheets, rồi dán link.
// Không nâng cấp cấu trúc file (khác lệnh Nâng cấp & quét): file phải đúng chuẩn File Mẫu, sai thì chỉ báo lỗi.
// Đăng ký đúng đường đi của lệnh quét (th23PrepareCustomer_ → th23ReadCustomer_ → th23RegisterOrWrite_),
// sau đó chuyển file vào Thư mục chung để mọi người cùng mở được. Không bao giờ xóa file của người dùng.
const WEB_IMPORT_AUTO_ID = /^\(?tự động nhận diện khi quét\)?$/i; // giá trị N12 trên File Mẫu (như th23FillId_)
function webLinkId_(raw) {
  const s = chuanHoaChuoi1Dong_(raw);
  if (!s) throw Error('Chưa dán link file khách.');
  if (s.length > 2000) throw Error('Link quá dài.');
  const m = s.match(/\/d\/([\w-]{20,})/) || s.match(/[?&]id=([\w-]{20,})/) || s.match(/^([\w-]{20,})$/);
  if (!m) throw Error('Link không đúng dạng link Google Trang tính (https://docs.google.com/spreadsheets/d/…).');
  return m[1];
}
// Kiểm tra file theo link (chỉ đọc). Trả {id, file, f, sh, registered, fileName, name, inFolder, rename}.
function webLinkInspect_(ss, main, tpl, folderId, raw) {
  const id = webLinkId_(raw);
  if (id === ss.getId()) throw Error('Đây là link Bảng Tổng Hợp, không phải file khách.');
  if (id === tpl.f.getId()) throw Error('Đây là chính File Mẫu. Trên Google Sheets chọn Tệp → Tạo bản sao, nhập thông tin khách vào bản sao rồi dán link bản sao.');
  let file;
  try { file = DriveApp.getFileById(id); } catch (e) { throw Error('Không mở được file: link sai, hoặc tài khoản của bạn chưa được chia sẻ file này.'); }
  if (file.isTrashed() === true) throw Error('File đang ở thùng rác.');
  const mime = file.getMimeType();
  if (mime !== MimeType.GOOGLE_SHEETS) {
    if (mime === MimeType.MICROSOFT_EXCEL || mime === MimeType.MICROSOFT_EXCEL_LEGACY) throw Error('File đang là Excel. Mở file trên Google Drive → Tệp → Lưu dưới dạng Google Trang tính, rồi dán link bản Google Trang tính.');
    throw Error('Link không phải file Google Trang tính.');
  }
  const registered = layRegIds_().includes(id);
  if (!registered && issues_()[id]) throw Error('File đang có dấu lỗi cấu trúc; quản trị cần kiểm tra trước.');
  const f = SpreadsheetApp.openById(id), sh = f.getSheetByName(CFG.shGocKhach);
  if (!sh) throw Error('File không có sheet "' + CFG.shGocKhach + '" – không phải file sao chép từ File Mẫu.');
  const out = { id, file, f, sh, registered, fileName: f.getName(), name: th23Name_(sh, f.getName()) };
  if (registered) return out;
  try { th23CheckStandard_(f, sh, main); } catch (e) { throw Error('File chưa đúng cấu trúc File Mẫu hiện tại: ' + msg_(e) + ' Hãy sao chép lại từ File Mẫu mới nhất.'); }
  const idCell = sh.getRange('N12'), oldId = idCell.getValue();
  if (!th23Blank_(oldId) && oldId !== id && !WEB_IMPORT_AUTO_ID.test(String(oldId).trim())) {
    throw Error('Ô N12 (File ID) đang chứa ID của file khác – có thể file được sao chép từ một file khách cũ. Hãy sao chép từ File Mẫu, hoặc xóa nội dung ô N12 rồi thử lại.');
  }
  if (!idCell.canEdit()) throw Error('Tài khoản của bạn chỉ xem được file này; cần quyền chỉnh sửa.');
  if (!chuanHoaChuoi1Dong_(sh.getRange(WEB_INFO.nameRow, WEB_INFO.valueCol).getDisplayValue())) {
    throw Error('File chưa có Tên khách hàng (ô C' + WEB_INFO.nameRow + ' sheet "' + CFG.shGocKhach + '"). Nhập tên rồi thử lại.');
  }
  out.inFolder = false;
  for (const it = file.getParents(); it.hasNext();) if (it.next().getId() === folderId) { out.inFolder = true; break; }
  // Tên còn là tên bản sao File Mẫu ("Bản sao của …", "Copy of …") → đổi thành "Tên khách - Địa chỉ" như khi tạo mới.
  const fn = norm_(out.fileName), tn = norm_(tpl.f.getName());
  out.rename = (tn && fn.includes(tn)) || /^(ban sao|copy of)\b/.test(fn) ? out.name.slice(0, 200) : '';
  return out;
}
function webImportSource_(ss) {
  const folderId = props_().getProperty(CFG.keyFolderId);
  if (!folderId) throw Error('Chưa thiết lập Thư mục chung (Cài đặt → Thư mục chung & File Mẫu).');
  return folderId;
}
// payload: {url} → xem trước, chưa ghi gì.
function webImportPreview_(ss, p) {
  const folderId = webImportSource_(ss);
  const main = layoutTongHop_(sheet_(ss, CFG.shTongHop)), tpl = th23Template_(ss, main);
  const x = webLinkInspect_(ss, main, tpl, folderId, p.url);
  const info = x.registered ? [] : webInfoRead_(x.sh, x.f.getSpreadsheetTimeZone()).filter(r => r.value).map(r => ({ label: r.label, value: r.value }));
  return { id: x.id, url: webUrl_(x.id), fileName: x.fileName, name: x.name, registered: x.registered, info,
    inFolder: !!x.inFolder, rename: x.rename || '', folder: DriveApp.getFolderById(folderId).getName() };
}
// payload: {url}
function webImportCustomerCore_(ss, p, audit) {
  th23NoPending_();
  const folderId = webImportSource_(ss), folder = DriveApp.getFolderById(folderId);
  const ctx = th23MasterContext_(ss, true), tpl = th23Template_(ss, ctx.l);
  th23CheckTemplateDropdown_(tpl.sh, ctx.l.n);
  th23TrackConfig_(ctx, th23CheckConfigWrite_(ss, ctx.ids));
  const x = webLinkInspect_(ss, ctx.l, tpl, folderId, p.url), id = x.id;
  if (x.registered) throw Error('File này đã là khách trên Bảng Tổng Hợp.');
  if (ctx.idx.blocked.has(id)) throw Error('Khối File ID của file này trên Bảng Tổng Hợp chưa xác minh được; quản trị cần kiểm tra.');

  // Kiểm tra sức chứa đăng ký (9KB) và vùng ghi trên Bảng Tổng Hợp TRƯỚC khi sửa file khách.
  const estIds = ctx.ids.concat(id), estMap = th23RegistryMap_(ctx, estIds);
  const row = ctx.idx.map[id] || (ctx.idx.free.length ? ctx.idx.free[0] : Math.max(CFG.rowStartKH, ctx.idx.end + 1));
  estMap[id] = row;
  th23AssertRegistry_(estIds, estMap);
  th23CheckConfigWrite_(ss, estIds, ctx.ids);
  th23CheckBlockWrite_(ctx, row, !ctx.idx.map[id]);

  const warnings = [], done = [];
  let renamed = false;
  // Đổi tên trước khi đọc để Bảng Tổng Hợp/Cấu hình lưu tên mới. Lỗi đổi tên không chặn việc thêm khách.
  if (x.rename && x.rename !== x.fileName) {
    try { x.file.setName(x.rename); renamed = true; done.push('đổi tên file "' + x.fileName + '" → "' + x.rename + '"'); }
    catch (e) { warnings.push('Không đổi được tên file: ' + msg_(e)); }
  }
  const prep = th23PrepareCustomer_(x.f, tpl, ctx.l, false);
  warnings.push(...prep.warnings);
  const kh = th23ReadCustomer_(id, ctx.l, x.f, true);
  if (renamed) kh.fileName = x.rename; // đối tượng Spreadsheet đã mở có thể còn giữ tên cũ
  if (kh.tongGiaTriDonHang === '') warnings.push('chưa xác định tổng tiền');
  if (kh.textMoney) warnings.push('có tiền lưu dạng chữ; kiểm tra SUM ở file nguồn');
  th23RegisterOrWrite_(ss, ctx, kh, true);
  th23CommitRegistry_(ss, ctx, ctx.ids);
  if (ctx.layoutChanged) {
    th23FormatMain_(ctx.sh, ctx.l, ctx.idx); th23ExtendStatusRules_(ctx.sh, ctx.l, ctx.idx.end);
    SpreadsheetApp.flush();
    try { th23RefreshPaidCore_(ss, ctx); } catch (e) { warnings.push('Bộ lọc: ' + msg_(e)); }
  }
  // Đã đăng ký xong mới chuyển thư mục: thêm khách lỗi thì file vẫn nằm nguyên chỗ cũ.
  if (!x.inFolder) {
    try { x.file.moveTo(folder); done.push('chuyển file vào Thư mục chung "' + folder.getName() + '"'); }
    catch (e) { warnings.push('Không chuyển được file vào Thư mục chung (' + msg_(e) + '); hãy tự chuyển trên Drive để mọi người cùng mở được.'); }
  }
  audit.detail = kh.fileName + ' (' + id + ') | ' + kh.tenKhach + (done.length ? ' | ' + done.join('; ') : '');
  audit.data = { id, url: webUrl_(id) };
  return 'Đã thêm khách "' + kh.tenKhach + '" vào Bảng Tổng Hợp' + (done.length ? ', ' + done.join(', ') : '') + '.' +
    (warnings.length ? ' | Cảnh báo: ' + warnings.join('; ') : '');
}
function webParseValue_(i, raw, rule, tz, label) {
  const s = raw === null || raw === undefined ? '' : String(raw);
  const t = i === 4 ? s.replace(/\r\n/g, '\n').trim() : chuanHoaChuoi1Dong_(s);
  if (t === '') return '';
  if (t.length > 5000) throw Error(label + ': nội dung quá dài.');
  if (i === 0) {
    const m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return literal_(t); // giữ khả năng ghi chú dạng chữ ở hàng Ngày như trên Sheet
    const y = Number(m[1]);
    if (y < 2000 || y > 2100) throw Error(label + ': năm không hợp lệ.');
    const date = Utilities.parseDate(t, tz, 'yyyy-MM-dd');
    if (Utilities.formatDate(date, tz, 'yyyy-MM-dd') !== t) throw Error(label + ': ngày không hợp lệ.');
    return date;
  }
  if (i === 1) {
    try { return parseSoTien_(t); } catch (e) { throw Error(label + ': ' + msg_(e)); }
  }
  if (i === 2 || i === 3) {
    const ch = webChoices_(rule);
    if (ch && ch.unsupported) throw Error(label + ': ô có kiểu xác thực không hỗ trợ sửa từ web.');
    if (ch && ch.strict && !ch.list.includes(t)) throw Error(label + ': "' + t + '" không có trong danh sách chọn.');
  }
  return literal_(t);
}

// 7. Danh sách Người phụ trách = ô chọn hàng 7 (Người phụ trách) của các bước trên "Bảng Số Liệu Gốc" ở File Mẫu.
//    Lưu: ghi ô chọn mới vào File Mẫu, rồi chép sang mọi file khách bằng th23SyncDropdownCore_ có sẵn
//    (giá trị đã chọn nay nằm ngoài danh sách vẫn giữ nguyên). Bản sao để ở Document Property cho màn hình Công việc đọc nhanh.
const WEB_WORKERS = Object.freeze({ key: 'TH_WEB_WORKERS', max: 40, maxLen: 40 });
function webWorkersTpl_(ss) {
  const main = layoutTongHop_(sheet_(ss, CFG.shTongHop)), t = th23Template_(ss, main);
  const rg = t.sh.getRange(7, CFG.gocColBuoc1, 1, main.n), rules = rg.getDataValidations()[0];
  const lists = rules.map(r => { const c = webChoices_(r); return c && c.list ? c.list : null; });
  if (lists.some(x => !x)) throw Error('File Mẫu: hàng Người phụ trách có bước không phải ô chọn danh sách. Sửa trực tiếp trên File Mẫu trước.');
  return { t, rg, rules, list: lists[0], same: lists.every(x => x.join('\n') === lists[0].join('\n')) };
}
function webWorkersCached_() {
  try { const x = readJson_(WEB_WORKERS.key, null); return Array.isArray(x) ? x.map(String) : null; } catch (e) { return null; }
}
function webWorkersRead_(ss) {
  const w = webWorkersTpl_(ss);
  try { th23Json_(WEB_WORKERS.key, w.list); } catch (e) { console.warn('Không lưu được bản sao danh sách thợ: ' + msg_(e)); }
  return { list: w.list, same: w.same, template: w.t.f.getName(), files: layRegIds_().length };
}
function webWorkerName_(raw) {
  const name = chuanHoaChuoi1Dong_(raw);
  if (name.length > WEB_WORKERS.maxLen) throw Error('Tên quá dài (tối đa ' + WEB_WORKERS.maxLen + ' ký tự): ' + name);
  if (/[,;\/+&]/.test(name) || /^[=+\-@']/.test(name)) throw Error('Tên không được chứa , ; / + & và không bắt đầu bằng = + - @ \': ' + name);
  return name;
}
function webWorkersSaveCore_(ss, p, audit) {
  th23NoPending_();
  if (!Array.isArray(p.list) || !Array.isArray(p.old)) throw Error('Dữ liệu danh sách không hợp lệ; tải lại trang.');
  const seen = new Set(), list = [];
  p.list.map(webWorkerName_).filter(Boolean).forEach(name => {
    const k = norm_(name);
    if (seen.has(k)) throw Error('Trùng tên: ' + name);
    seen.add(k); list.push(name);
  });
  if (!list.length) throw Error('Danh sách phải có ít nhất một người.');
  if (list.length > WEB_WORKERS.max) throw Error('Tối đa ' + WEB_WORKERS.max + ' người.');
  const w = webWorkersTpl_(ss);
  if (w.list.join('\n') !== p.old.map(String).join('\n')) throw Error('XUNG ĐỘT: Danh sách trên File Mẫu vừa bị đổi ở nơi khác. Đã tải lại danh sách mới, hãy sửa lại.');
  audit.detail = 'Cũ: ' + w.list.join(', ') + ' | Mới: ' + list.join(', ');
  if (w.list.join('\n') === list.join('\n') && w.same) return 'Danh sách không thay đổi.';
  th23CheckRange_(w.rg, 'File Mẫu');
  // copy() giữ nguyên "cho phép giá trị khác", ghi chú trợ giúp; chỉ thay danh sách lựa chọn.
  w.rg.setDataValidations([w.rules.map(r => r.copy().requireValueInList(list, r.getCriteriaValues()[1] !== false).build())]);
  SpreadsheetApp.flush();
  th23Json_(WEB_WORKERS.key, list);
  return 'Đã lưu ' + list.length + ' người trên File Mẫu. ' + th23SyncDropdownCore_(ss);
}
