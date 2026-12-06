/**
 * THÀNH KÍNH | WEB APP V2 | WebSoDo.gs – Số đo kính trên "Bảng Số Liệu Gốc" của file khách (Cách A, 06-12-2026).
 * Xem/sửa Rộng, Cao, SL (cột C, D, F từ hàng 13 tới trước dòng TỔNG), thêm/xóa hàng, xóa hàng thừa.
 * Thêm/xóa hàng gọi ĐÚNG lõi của menu Sheet và tab điện thoại: thư viện TKLoi (src-v2/loi/), nên kết quả trên
 * 5 sheet giống hệt làm trên Sheet. Ô sửa từ web chỉ ở Bảng Số Liệu Gốc; các sheet khác lấy theo bằng công thức.
 *
 * Khóa: mọi lệnh ghi chạy trong TKLoi.khoaFile(file khách) – chờ nhau với menu/điện thoại trên CÙNG file, không giữ
 * khóa Bảng Tổng Hợp trong lúc thêm/xóa hàng. Xong mới lấy khóa Bảng Tổng Hợp chốc lát để cập nhật khách đó.
 * Xung đột: "chữ ký" bố cục (dòng TỔNG + các nhóm) và giá trị lúc mở của từng ô; lệch → báo XUNG ĐỘT, không ghi.
 */
const WEB_SODO = Object.freeze({
  cols: Object.freeze({ C: 3, D: 4, F: 6 }),
  label: Object.freeze({ C: 'Rộng', D: 'Cao', F: 'SL' }),
  width: 8,          // đọc A..H
  maxChanges: 900,   // 3 cột × 300 hàng
  maxText: 200
});

function webSoDoFile_(rawId, write) {
  const id = write ? webCheckWritable_(rawId) : webId_(rawId);
  if (!write) {
    if (!layRegIds_().includes(id)) throw Error('Khách chưa được đăng ký trên Bảng Tổng Hợp.');
    if (DriveApp.getFileById(id).isTrashed() === true) throw Error('File khách đang ở thùng rác.');
  }
  return { id, f: SpreadsheetApp.openById(id) };
}
// Chữ ký bố cục: đổi khi thêm/xóa hàng hoặc đổi tên/nhóm ở cột B. Sửa số trong ô không đổi chữ ký.
function webSoDoSig_(tong, groups) {
  return 'v1|' + tong + '|' + groups.map(g => g.start + '-' + g.end + ':' + g.loai + ':' + g.name).join(';');
}
function webSoDoLayout_(f) {
  const ban = TKLoi.moBan(f, true), goc = ban.goc, tong = TKLoi.timDongTong(goc), groups = TKLoi.nhomGoc(goc, tong);
  let structErr = '';
  try { TKLoi.kiemTraBang(ban); } catch (e) { structErr = msg_(e); }
  if (!structErr && ban.sheets.length !== 5) structErr = 'File thiếu sheet In Bảng Kê hoặc Biên Bản (cần đủ 5 sheet để thêm/xóa hàng).';
  return { ban, goc, tong, groups, structErr, sig: webSoDoSig_(tong, groups) };
}
function webSoDoCheckSig_(lay, sig) {
  if (String(sig || '') !== lay.sig) throw Error('XUNG ĐỘT: bảng số đo vừa được thêm/xóa hàng (trên Sheet hoặc máy khác). Đã tải lại; kiểm tra rồi làm lại.');
}
const webSoDoCell_ = (v, d, fm, tz) => ({ old: webCanon_(v, tz), input: webInput_(v, -1, tz), show: d, formula: !!fm });

// Đọc: {id, name, first, tong, rows:[{r, stt, g (chỉ số nhóm), c, d, f, e, m2, kind}], groups, total, sig, structErr, canEdit, thua}
function webSoDo_(ss, p) {
  const { id, f } = webSoDoFile_(p.id, false), lay = webSoDoLayout_(f), sh = lay.goc, tz = f.getSpreadsheetTimeZone();
  const first = TKLoi.cauHinh().dongDau, n = lay.tong - first;
  const rg = sh.getRange(first, 1, n + 1, WEB_SODO.width);
  const v = rg.getValues(), d = rg.getDisplayValues(), fm = rg.getFormulas();
  const rows = [];
  for (let i = 0; i < n; i++) {
    const r = first + i, g = lay.groups.findIndex(x => x.start <= r && r <= x.end);
    const c = webSoDoCell_(v[i][2], d[i][2], fm[i][2], tz), dd = webSoDoCell_(v[i][3], d[i][3], fm[i][3], tz), sl = webSoDoCell_(v[i][5], d[i][5], fm[i][5], tz);
    const so = x => typeof x === 'number' && x > 0;
    const kind = so(v[i][2]) && so(v[i][3]) ? 'kinh' : (typeof v[i][2] === 'string' && v[i][2].trim() && !isFinite(Number(v[i][2].replace(',', '.')))) ? 'phukien' : (v[i][2] === '' && v[i][3] === '') ? 'trong' : 'thieu';
    rows.push({ r, stt: d[i][0], g, c, d: dd, f: sl, e: d[i][4], m2: d[i][6], kind });
  }
  const t = n; // dòng TỔNG
  let canEdit = false;
  try { canEdit = n > 0 ? sh.getRange(first, 3, n, 4).canEdit() : sh.getRange(first, 1).canEdit(); } catch (e) {}
  return {
    id, name: th23Name_(sh, f.getName()), first, tong: lay.tong, rows,
    groups: lay.groups.map(g => ({ name: g.name, start: g.start, end: g.end, loai: g.loai })),
    total: { sl: d[t][5], m2: d[t][6] },
    sig: lay.sig, structErr: lay.structErr, canEdit, issue: issues_()[id] || '',
    thua: lay.structErr ? [] : TKLoi.timHangThua(sh, lay.tong),
    maxThem: TKLoi.cauHinh().maxThem, lib: TKLoi.phienBan()
  };
}

// Giá trị nhập: số (chấp nhận 1.215 = 1215, 2,5 = 2.5) hoặc rỗng; riêng cột Rộng được nhập TÊN phụ kiện (File Mẫu V2.4).
function webSoDoValue_(col, raw, where) {
  const s = String(raw === undefined || raw === null ? '' : raw).trim();
  if (s === '') return '';
  const t = s.replace(/\s/g, '');
  let num = null;
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) num = Number(t.replace(/\./g, ''));
  else if (/^\d+([.,]\d+)?$/.test(t)) num = Number(t.replace(',', '.'));
  if (num !== null && isFinite(num)) return num;
  if (col !== 'C') throw Error(where + ': cần nhập số (không âm), hoặc để trống.');
  if (s.length > WEB_SODO.maxText) throw Error(where + ': tên phụ kiện dài quá ' + WEB_SODO.maxText + ' ký tự.');
  return literal_(s); // chữ bắt đầu bằng "=" ghi thành chữ, không thành công thức
}
// Cập nhật khách trên Bảng Tổng Hợp sau khi file khách đã lưu (giữ khóa Bảng TH chốc lát). Lỗi chỉ báo, không hoàn tác.
function webSoDoSync_(ss, id, f) {
  const lock = LockService.getDocumentLock();
  if (!lock || !lock.tryLock(8000)) return ' | Bảng Tổng Hợp đang bận; lần đồng bộ sau sẽ cập nhật.';
  try { return webSyncOne_(ss, id, f); } finally { lock.releaseLock(); }
}
function webSoDoRun_(ss, p, audit, work) {
  const { id, f } = webSoDoFile_(p.id, true);
  const msg = TKLoi.khoaFile(f, () => {
    const lay = webSoDoLayout_(f);
    webSoDoCheckSig_(lay, p.sig);
    return work(f, lay);
  }, 20000);
  SpreadsheetApp.flush();
  audit.detail = f.getName() + ' | ' + (audit.detail || '');
  return msg + webSoDoSync_(ss, id, f);
}

// payload: {id, sig, changes:[{r, col: 'C'|'D'|'F', old, value}]}
function webSoDoEditCore_(ss, p, audit) {
  const changes = Array.isArray(p.changes) ? p.changes : [];
  if (!changes.length) return 'Không có thay đổi để lưu.';
  if (changes.length > WEB_SODO.maxChanges) throw Error('Quá nhiều ô trong một lần lưu; lưu từng phần.');
  return webSoDoRun_(ss, p, audit, (f, lay) => {
    const sh = lay.goc, first = TKLoi.cauHinh().dongDau, tz = f.getSpreadsheetTimeZone(), seen = new Set(), plan = [], conflicts = [];
    for (const c of changes) {
      const col = String(c.col), r = Number(c.r);
      if (!WEB_SODO.cols[col] || !Number.isInteger(r) || r < first || r >= lay.tong) throw Error('Vị trí ô sửa không hợp lệ.');
      const k = r + col; if (seen.has(k)) throw Error('Trùng ô sửa.'); seen.add(k);
      const where = 'Hàng ' + r + ' / ' + WEB_SODO.label[col], cell = sh.getRange(r, WEB_SODO.cols[col]);
      if (webCanon_(cell.getValue(), tz) !== String(c.old === undefined ? '' : c.old)) { conflicts.push(where); continue; }
      webCheckCell_(cell, where);
      plan.push({ cell, where, value: webSoDoValue_(col, c.value, where), before: cell.getDisplayValue() });
    }
    if (conflicts.length) throw Error('XUNG ĐỘT: số đo vừa được người khác sửa (' + conflicts.slice(0, 8).join(', ') + (conflicts.length > 8 ? '…' : '') + '). Đã tải lại; kiểm tra rồi lưu lại.');
    plan.forEach(x => webWriteCell_(x.cell, x.value));
    SpreadsheetApp.flush();
    audit.detail = plan.map(x => x.where + ': "' + x.before + '" → "' + x.cell.getDisplayValue() + '"').join('; ').slice(0, 4000);
    return 'Đã lưu ' + plan.length + ' ô số đo vào "Bảng Số Liệu Gốc".';
  });
}

function webSoDoNeedStruct_(lay) {
  if (lay.structErr) throw Error('Chưa thêm/xóa hàng được: ' + lay.structErr);
}
// payload: {id, sig, r (thêm TRƯỚC hàng r; r = dòng TỔNG là thêm cuối bảng), n, nhom?: '1' | '2'}
function webSoDoAddCore_(ss, p, audit) {
  const r = Number(p.r), n = Number(p.n), max = TKLoi.cauHinh().maxThem;
  if (!Number.isInteger(n) || n < 1 || n > max) throw Error('Số hàng phải là số nguyên từ 1 đến ' + max + '.');
  return webSoDoRun_(ss, p, audit, (f, lay) => {
    webSoDoNeedStruct_(lay);
    if (!Number.isInteger(r) || r < TKLoi.cauHinh().dongDau || r > lay.tong) throw Error('Vị trí thêm không hợp lệ.');
    const info = TKLoi.kiemTraBang(lay.ban);
    // Lõi hỏi chọn nhóm (bảng rỗng / thêm cuối bảng khi có mẫu Phủ Bì) TRƯỚC khi đổi gì: web trả câu hỏi về giao diện.
    const chonNhom = (tieuDe, noiDung) => {
      if (p.nhom === '1' || p.nhom === '2') return p.nhom;
      throw Error('CHỌN NHÓM: ' + noiDung);
    };
    const kq = TKLoi.themHangCore(lay.ban, info, r, n, chonNhom, () => true);
    audit.detail = 'Thêm ' + n + ' hàng trước hàng ' + r + (p.nhom ? ' (nhóm ' + (p.nhom === '2' ? 'Phủ Bì' : 'kính thường') + ')' : '');
    return kq || 'Không thêm hàng.';
  });
}
// payload: {id, sig, rows:[{r, old:{C, D, F}}]}
function webSoDoDeleteCore_(ss, p, audit) {
  const list = Array.isArray(p.rows) ? p.rows : [];
  if (!list.length) return 'Chưa chọn hàng để xóa.';
  return webSoDoRun_(ss, p, audit, (f, lay) => {
    webSoDoNeedStruct_(lay);
    const first = TKLoi.cauHinh().dongDau, tz = f.getSpreadsheetTimeZone(), seen = new Set();
    const rows = list.map(x => Number(x && x.r));
    if (rows.some(r => !Number.isInteger(r) || r < first || r >= lay.tong || seen.has(r) || !seen.add(r))) throw Error('Hàng cần xóa không hợp lệ.');
    // Hàng đã bị sửa từ lúc mở → không xóa (có thể là dữ liệu mới của người khác).
    const v = lay.goc.getRange(first, 1, lay.tong - first, WEB_SODO.cols.F).getValues(), changed = [];
    list.forEach(x => {
      const row = v[Number(x.r) - first], old = x.old || {};
      if (['C', 'D', 'F'].some(col => webCanon_(row[WEB_SODO.cols[col] - 1], tz) !== String(old[col] === undefined ? '' : old[col]))) changed.push(x.r);
    });
    if (changed.length) throw Error('XUNG ĐỘT: hàng ' + changed.join(', ') + ' vừa được sửa. Đã tải lại; kiểm tra rồi xóa lại.');
    const info = TKLoi.kiemTraBang(lay.ban);
    audit.detail = 'Xóa hàng ' + rows.slice().sort((a, b) => a - b).join(', ');
    return TKLoi.xoaHangCore(lay.ban, info, rows);
  });
}
// payload: {id, sig, rows:[số hàng thừa lúc xem]} – phải đúng danh sách hiện tại.
function webSoDoDeleteEmptyCore_(ss, p, audit) {
  const want = (Array.isArray(p.rows) ? p.rows : []).map(Number);
  return webSoDoRun_(ss, p, audit, (f, lay) => {
    webSoDoNeedStruct_(lay);
    const rows = TKLoi.timHangThua(lay.goc, lay.tong);
    if (!rows.length) return 'Không phát hiện hàng thừa.';
    if (rows.join(',') !== want.join(',')) throw Error('XUNG ĐỘT: danh sách hàng thừa đã thay đổi. Đã tải lại; kiểm tra rồi xóa lại.');
    const info = TKLoi.kiemTraBang(lay.ban);
    audit.detail = 'Xóa hàng thừa ' + rows.join(', ');
    return TKLoi.xoaHangCore(lay.ban, info, rows);
  });
}
