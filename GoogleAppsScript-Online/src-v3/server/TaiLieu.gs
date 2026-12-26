/**
 * THÀNH KÍNH V3 — GĐ12 · Ảnh, video, tệp của công trình (GD12.md; YC-090, 066, 092).
 *   - Tệp lưu trong Drive: thư mục của công trình (tạo khi tải tệp đầu tiên, mã ghi vào CongTrinh.thuMucHoSo), nằm trong thư mục tổng
 *     đặt ở Cài đặt (GĐ13f, tên "<tên khách> – <mã>"), chưa đặt thì trong Hồ sơ V3. Thư mục đã tạo giữ nguyên chỗ cũ.
 *   - Bảng TaiLieu: một dòng một tệp (nhóm, bước, ghi chú, ai tải). Xóa = xóa mềm + bỏ tệp vào thùng rác Drive (Hoàn tác được).
 *   - Tải lên: tệp ≤ 4 MB gửi một lần (ảnh nén trên máy; PNG và hình vẽ của tầng gửi nguyên tệp gốc); lớn hơn (video) tải từng phần 4 MB qua Drive resumable upload,
 *     mỗi phần là một lần gọi ngắn. Mã tệp (AN-…) do trình duyệt tạo: gửi lại sau khi mất mạng không tạo tệp trùng.
 *   - Tệp thuộc về tài khoản chủ file Dữ liệu khi đã nối kho ảnh (KhoAnh.gs, GD14); chưa nối thì thuộc về người tải.
 *   - Web App chạy dưới quyền người dùng: người tải cần quyền Sửa thư mục Hồ sơ (Thợ có từ GĐ12; người cũ bấm "Chia sẻ lại").
 */
const V3_DRIVE_TAI_LEN = 'https://www.googleapis.com/upload/drive/v3/files';
const V3_TL_GIU_PHIEN = 21600; // giây: phiên tải từng phần giữ tối đa 6 giờ (giới hạn của CacheService)

function v3BangTaiLieu_(ss) { if (!ss.getSheetByName('TaiLieu')) v3DamBaoBang_(ss, 'TaiLieu'); }
const v3MaBuoc_ = ss => (v3DanhMucTuDong_(dbDocBang_(ss, 'DanhMuc')).buoc || []).map(b => b.ma);
const v3TlGui_ = r => ({ id: r.id, congTrinh: r.congTrinh, fileId: r.fileId, ten: r.ten, mime: r.mime, kichThuoc: r.kichThuoc, nhom: r.nhom || 'khac', buoc: r.buoc || '',
  ghiChu: r.ghiChu || '', tamId: r.tamId || '', tangId: r.tangId || '', trangThai: r.trangThai || '', version: r.version, taoLuc: r.taoLuc, taoBoi: r.taoBoi, capNhatLuc: r.capNhatLuc, capNhatBoi: r.capNhatBoi });

// Công trình còn đó và người này được xem (thợ: chỉ công trình được giao).
function v3CtChoTaiLieu_(ss, nd, ctId) {
  const ct = dbTim_(ss, 'CongTrinh', ctId);
  if (!ct || ct.trangThai === 'da_xoa') throw Error('Không thấy công trình ' + ctId + ' (có thể đã bị xóa).');
  v3ChanThoNgoai_(ss, nd, ctId);
  return ct;
}
function v3LoiQuyenHoSo_(e) {
  const m = v3Loi_(e);
  if (/permission|access|denied|quyền|forbidden|403/i.test(m)) {
    return Error('Tài khoản của bạn chưa có quyền ghi vào thư mục lưu hồ sơ trên Drive. Nhờ quản trị vào Cài đặt → Người dùng, bấm "Chia sẻ lại" cho bạn rồi thử lại.');
  }
  return e instanceof Error ? e : Error(m);
}
function v3LoiDrive_(ma, noiDung) {
  let cau = '';
  try { const o = JSON.parse(noiDung); cau = (o.error && (o.error.message || o.error)) || ''; } catch (e) { cau = String(noiDung || '').slice(0, 200); }
  if (ma === 401 || ma === 403) return v3LoiQuyenHoSo_(Error('403 ' + cau));
  if (ma === 404 || ma === 410) { const e = Error('Phiên tải lên đã hết hạn. Bấm Thử lại để tải lại tệp từ đầu.'); e.ma = 'HET_PHIEN'; return e; }
  return Error('Google Drive báo lỗi ' + ma + (cau ? ': ' + cau : '') + '. Thử lại sau ít phút.');
}

// Thợ không thấy tệp báo giá / bảng kê / biên bản do app lưu vào Drive (có tiền), trừ tệp chính mình tải.
const v3TlDuocXem_ = (r, nd) => !(nd && nd.vaiTro === 'tho' && DomTaiLieu.coGia(r) && !DomTaiLieu.duocSua(r, v3Email_(), 'tho'));

/** p = { congTrinh }. Trả { ds: [tệp, mới nhất trước], thuMuc }. */
function v3DocTaiLieu_(p, nd) {
  const ss = v3Ss_(), id = String((p && p.congTrinh) || '');
  const ct = v3CtChoTaiLieu_(ss, nd, id);
  const ds = ss.getSheetByName('TaiLieu')
    ? dbDocBang_(ss, 'TaiLieu').filter(r => r.congTrinh === id && v3TlDuocXem_(r, nd)).map(v3TlGui_).sort((a, b) => String(b.taoLuc).localeCompare(String(a.taoLuc)))
    : [];
  // Thư mục Drive chứa cả tệp báo giá: không đưa link cho thợ.
  const thuMuc = nd && nd.vaiTro === 'tho' ? '' : DomTaiLieu.idThuMuc(ct.thuMucHoSo);
  return { ds, thuMuc, tenKhach: ct.tenKhach || '', luc: dbBay_() };
}

function v3MoThuMuc_(id) { if (!id) return null; try { const f = DriveApp.getFolderById(id); return f.isTrashed() ? null : f; } catch (e) { return null; } }
// Thư mục Drive của công trình. Có rồi thì mở; chưa có (hoặc đã bị xóa) thì tạo trong khóa và ghi mã vào CongTrinh.thuMucHoSo.
// Ghi thẳng ô này, không tăng version: đây là chỗ để tệp, không phải dữ liệu người dùng sửa (không gây xung đột khi đang sửa thông tin).
function v3ThuMucCt_(ss, ctId) {
  const mo = v3MoThuMuc_;
  const coSan = mo(DomTaiLieu.idThuMuc((dbTim_(ss, 'CongTrinh', ctId) || {}).thuMucHoSo));
  if (coSan) return coSan;
  return v3Khoa_(() => {
    const ct = dbTim_(ss, 'CongTrinh', ctId);
    const vua = mo(DomTaiLieu.idThuMuc(ct.thuMucHoSo)); // người khác vừa tạo trong lúc chờ khóa
    if (vua) return vua;
    return v3TaoThuMucCtK_(ss, ct, 'tạo thư mục hồ sơ', (ten, cha) => {
      const f = v3QuaKho_(kho => DriveApp.getFolderById(v3KhoGoi_(kho, 'taoThuMuc', { cha: cha.getId(), ten }).id));
      if (f) return f;
      try { return cha.createFolder(ten); } catch (e) { throw v3LoiQuyenHoSo_(e); }
    });
  }, 20000);
}
// Tạo thư mục của công trình trong thư mục tổng / Hồ sơ V3 và ghi mã vào ô thuMucHoSo. tao(tên, thư mục cha) → thư mục mới. Đã giữ khóa.
function v3TaoThuMucCtK_(ss, ct, ghiChu, tao) {
  const ch = v3CauHinhDoc_(ss), tong = String(ch.thuMucTongId || '');
  if (!tong && !ch.thuMucHoSoId) throw Error('Chưa có thư mục Hồ sơ V3. Quản trị chạy menu THÀNH KÍNH V3 → 1. Cài đặt.');
  // Thư mục tổng (GĐ13f) đã đặt mà không mở được: báo lỗi, không lặng lẽ tạo ở Hồ sơ V3 (thư mục công trình sẽ nằm rải rác).
  let cha;
  try { cha = DriveApp.getFolderById(tong || String(ch.thuMucHoSoId)); if (tong && cha.isTrashed()) throw Error('rac'); }
  catch (e) { throw tong ? Error('Không mở được thư mục tổng đặt ở Cài đặt (đã xóa, hoặc bạn chưa có quyền). Nhờ quản trị kiểm tra Cài đặt → Drive & sao lưu.') : v3LoiQuyenHoSo_(e); }
  const f = tao(DomTaiLieu.tenThuMuc(ct), cha);
  const b = dbBang_(ss, 'CongTrinh');
  b.sh.getRange(ct._hang, b.viTri.thuMucHoSo + 1).setValue(f.getId());
  dbNhatKyK_(ss, 'CongTrinh', ct.id, 'sua', { thuMucHoSo: ct.thuMucHoSo || null }, { thuMucHoSo: f.getId() }, ghiChu);
  dbDaGhi_('CongTrinh');
  return f;
}

// Ghi dòng TaiLieu (một lần cho mỗi mã: gửi lại thì trả dòng đã có).
function v3GhiTaiLieu_(ss, id, ctId, fileId, ten, s) {
  return dbGiaoDich_(() => {
    v3BangTaiLieu_(ss);
    const cu = dbTim_(ss, 'TaiLieu', id);
    if (cu) return v3TlGui_(cu);
    const du = { id, congTrinh: ctId, fileId, ten, mime: s.mime, kichThuoc: s.kichThuoc, nhom: s.nhom, buoc: s.buoc, ghiChu: s.ghiChu, trangThai: '' };
    if (s.tamId) { du.tamId = s.tamId; v3DamBaoCot_(ss, 'TaiLieu', du); }
    if (s.tangId) {
      du.tangId = s.tangId; v3DamBaoCot_(ss, 'TaiLieu', du);
      // Mỗi tầng một hình vẽ: hình cũ của tầng gỡ khỏi tầng (tệp vẫn ở tab Ảnh & tệp).
      dbDocBang_(ss, 'TaiLieu').filter(r => r.congTrinh === ctId && r.tangId === s.tangId && r.id !== id && r.trangThai !== 'da_xoa')
        .forEach(r => dbGhiK_(ss, 'TaiLieu', r.id, { tangId: '' }, {}, 'thay hình vẽ của tầng'));
    }
    return v3TlGui_(dbThemK_(ss, 'TaiLieu', du, 'tải lên · ' + DomTaiLieu.TEN_NHOM[s.nhom].toLowerCase() + (s.tamId ? ' · ảnh tấm' : '') + (s.tangId ? ' · hình vẽ tầng' : '')));
  });
}
function v3TimTaiLieu_(ss, id) { return ss.getSheetByName('TaiLieu') ? dbTim_(ss, 'TaiLieu', id) : null; }

/**
 * Bắt đầu tải một tệp. p = { id: 'AN-…' (trình duyệt tạo), congTrinh, ten, mime, kichThuoc, nhom, buoc, ghiChu, b64? }.
 *   Có b64 (tệp ≤ 4 MB): tạo tệp ngay → { xong: true, taiLieu }.
 *   Không có: mở phiên tải từng phần → { xong: false, phien, phan }.
 *   Mã đã có (gửi lại sau khi mất mạng) → { xong: true, taiLieu, daCo: true }.
 */
function v3TaiLenBatDau_(p, nd) {
  const ss = v3Ss_(), id = String(p.id || ''), ctId = String(p.congTrinh || '');
  if (!DomTaiLieu.laMa(id)) throw Error('Mã tệp không hợp lệ.');
  const kt = DomTaiLieu.kiemTra(p, v3MaBuoc_(ss));
  if (!kt.ok) { const e = Error(Object.keys(kt.loi).map(k => kt.loi[k]).join(' ')); e.ma = 'DU_LIEU'; e.chiTiet = kt.loi; throw e; }
  v3CtChoTaiLieu_(ss, nd, ctId);
  const daCo = v3TimTaiLieu_(ss, id);
  if (daCo) {
    if (daCo.congTrinh !== ctId) throw Error('Mã tệp ' + id + ' đã dùng cho công trình khác.');
    return { xong: true, daCo: true, taiLieu: v3TlGui_(daCo) };
  }
  const s = kt.sach, thuMuc = v3ThuMucCt_(ss, ctId), ten = DomTaiLieu.tenTep(ctId, s.nhom, s.ten, new Date());
  if (p.b64 !== undefined && p.b64 !== null) {
    const bytes = Utilities.base64Decode(String(p.b64));
    if (bytes.length !== s.kichThuoc) throw Error('Tệp gửi lên bị thiếu (' + bytes.length + '/' + s.kichThuoc + ' byte). Thử lại.');
    if (bytes.length > DomTaiLieu.MOT_LAN) throw Error('Tệp lớn hơn ' + DomTaiLieu.docCo(DomTaiLieu.MOT_LAN) + ' phải tải từng phần.');
    const quaKho = v3QuaKho_(kho => v3KhoGuiTep_(kho, thuMuc.getId(), ten, s, bytes));
    if (quaKho) return { xong: true, taiLieu: v3GhiTaiLieu_(ss, id, ctId, quaKho, ten, s) };
    let file;
    try { file = thuMuc.createFile(Utilities.newBlob(bytes, s.mime, ten)); } catch (e) { throw v3LoiQuyenHoSo_(e); }
    if (s.ghiChu) { try { file.setDescription(s.ghiChu); } catch (e) { /* mô tả không bắt buộc */ } }
    return { xong: true, taiLieu: v3GhiTaiLieu_(ss, id, ctId, file.getId(), ten, s) };
  }
  const phien = 'TL' + Utilities.getUuid().replace(/-/g, '');
  const moPhien = (url, kho) => {
    CacheService.getScriptCache().put('v3:tl:' + phien, JSON.stringify({ url, kho, id, ctId, email: v3Email_(), ten, s }), V3_TL_GIU_PHIEN);
    return { xong: false, phien, phan: DomTaiLieu.PHAN };
  };
  const urlKho = v3QuaKho_(kho => v3KhoMoPhien_(kho, thuMuc.getId(), ten, s));
  if (urlKho) return moPhien(urlKho, true);
  const meta = { name: ten, parents: [thuMuc.getId()], mimeType: s.mime };
  if (s.ghiChu) meta.description = s.ghiChu;
  const r = UrlFetchApp.fetch(V3_DRIVE_TAI_LEN + '?uploadType=resumable&supportsAllDrives=true&fields=id', {
    method: 'post', contentType: 'application/json; charset=UTF-8', payload: JSON.stringify(meta), muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': s.mime, 'X-Upload-Content-Length': String(s.kichThuoc) }
  });
  const ma = r.getResponseCode();
  if (ma !== 200) throw v3LoiDrive_(ma, r.getContentText());
  const hd = r.getAllHeaders ? r.getAllHeaders() : r.getHeaders(), url = hd.Location || hd.location;
  if (!url) throw Error('Google Drive không trả địa chỉ tải lên. Thử lại.');
  return moPhien(url, false);
}

/**
 * Gửi một phần. p = { phien, batDau, b64 } hoặc { phien, hoi: true } (chỉ hỏi đã nhận tới đâu).
 * Trả { xong: false, daNhan } hoặc { xong: true, taiLieu }.
 * Phần cuối đã xong mà gửi lại (mất mạng lúc nhận trả lời) → trả lại kết quả cũ, không tạo tệp trùng.
 */
function v3TaiLenPhan_(p) {
  const c = CacheService.getScriptCache(), khoa = 'v3:tl:' + String(p.phien || '').replace(/[^\w]/g, '');
  const raw = c.get(khoa);
  if (!raw) { const e = Error('Phiên tải lên đã hết hạn. Bấm Thử lại để tải lại tệp từ đầu.'); e.ma = 'HET_PHIEN'; throw e; }
  const ph = JSON.parse(raw);
  if (ph.email !== v3Email_()) throw Error('Phiên tải lên này thuộc tài khoản khác.');
  if (ph.xong) return { xong: true, taiLieu: ph.taiLieu };
  const tong = ph.s.kichThuoc;
  // Phiên mở qua kho ảnh là của chủ: không kèm token của người tải.
  const hdPhien = cr => Object.assign({ 'Content-Range': cr }, ph.kho ? {} : { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() });
  let r;
  if (p.hoi) {
    // Hỏi Drive đã nhận tới đâu (sau khi mất mạng giữa một phần): PUT rỗng với "bytes */tổng".
    r = UrlFetchApp.fetch(ph.url, { method: 'put', payload: '', muteHttpExceptions: true, followRedirects: false,
      headers: hdPhien('bytes */' + tong) });
  } else {
    const bytes = Utilities.base64Decode(String(p.b64 || '')), a = Number(p.batDau);
    if (!(a >= 0) || Math.floor(a) !== a || !bytes.length || a + bytes.length > tong) throw Error('Phần tệp gửi lên không hợp lệ.');
    r = UrlFetchApp.fetch(ph.url, {
      method: 'put', payload: bytes, contentType: ph.s.mime, muteHttpExceptions: true, followRedirects: false,
      headers: hdPhien('bytes ' + a + '-' + (a + bytes.length - 1) + '/' + tong)
    });
  }
  const ma = r.getResponseCode();
  if (ma === 308) {
    const hd = r.getAllHeaders ? r.getAllHeaders() : r.getHeaders();
    return { xong: false, daNhan: DomTaiLieu.daNhan(hd.Range || hd.range) };
  }
  if (ma !== 200 && ma !== 201) { if (ma === 404 || ma === 410) c.remove(khoa); throw v3LoiDrive_(ma, r.getContentText()); }
  let fileId = '';
  try { fileId = JSON.parse(r.getContentText()).id; } catch (e) { fileId = ''; }
  if (!fileId) throw Error('Google Drive không trả mã tệp. Kiểm tra thư mục công trình trước khi tải lại.');
  const taiLieu = v3GhiTaiLieu_(v3Ss_(), ph.id, ph.ctId, fileId, ph.ten, ph.s);
  c.put(khoa, JSON.stringify({ email: ph.email, xong: true, taiLieu }), 3600);
  return { xong: true, taiLieu };
}

// Kiểm tra quyền sửa / xóa một tệp. Trả dòng hiện tại.
function v3TaiLieuDuocSua_(ss, nd, id) {
  const r = v3TimTaiLieu_(ss, id);
  if (!r) throw Error('Không thấy tệp ' + id + ' (có thể đã bị xóa).');
  v3CtChoTaiLieu_(ss, nd, r.congTrinh);
  if (!DomTaiLieu.duocSua(r, v3Email_(), nd && nd.vaiTro)) throw Error('Thợ chỉ sửa / xóa được tệp mình tải lên.');
  return r;
}

/** p = { id, nhom?, buoc?, ghiChu?, version, goc }. Trả { taiLieu, gop, khongDoi }. */
function v3SuaTaiLieu_(p, nd) {
  const ss = v3Ss_(), id = String(p.id || '');
  v3TaiLieuDuocSua_(ss, nd, id);
  const kt = DomTaiLieu.sachSua(p.du || {}, v3MaBuoc_(ss));
  if (!kt.ok) { const e = Error(Object.keys(kt.loi).map(k => kt.loi[k]).join(' ')); e.ma = 'DU_LIEU'; e.chiTiet = kt.loi; throw e; }
  if ('tamId' in kt.sach || 'tangId' in kt.sach) v3DamBaoCot_(ss, 'TaiLieu', kt.sach);
  const r = dbGhi_(ss, 'TaiLieu', id, kt.sach, { version: p.version, goc: p.goc || {} }, 'sửa thông tin tệp');
  return { taiLieu: v3TlGui_(r.banGhi), gop: !!r.gop, khongDoi: !!r.khongDoi };
}

/** p = { id, version, khoiPhuc }. Xóa mềm + bỏ tệp vào thùng rác Drive (khôi phục: lấy ra). Trả { taiLieu, thungRac }. */
function v3XoaTaiLieu_(p, nd) {
  const ss = v3Ss_(), id = String(p.id || ''), cu = v3TaiLieuDuocSua_(ss, nd, id), khoiPhuc = !!p.khoiPhuc;
  if (khoiPhuc !== (cu.trangThai === 'da_xoa')) return { taiLieu: v3TlGui_(cu), khongDoi: true };
  const r = dbGhi_(ss, 'TaiLieu', id, { trangThai: khoiPhuc ? '' : 'da_xoa' }, { version: p.version, goc: { trangThai: cu.trangThai || '' } }, khoiPhuc ? 'khôi phục tệp' : 'xóa tệp');
  let thungRac = true;
  try { DriveApp.getFileById(String(cu.fileId)).setTrashed(!khoiPhuc); } catch (e) {
    // Không phải chủ tệp: nhờ kho ảnh (tệp do kho tạo). Không được thì chỉ ẩn trong app.
    thungRac = !!v3QuaKho_(kho => v3KhoGoi_(kho, 'thungRac', { id: String(cu.fileId), bo: !khoiPhuc }));
  }
  return { taiLieu: v3TlGui_(r.banGhi), thungRac };
}

/**
 * Ảnh nhỏ do máy chủ đọc, khi trình duyệt không mở được link ảnh nhỏ của Drive (trình duyệt chặn cookie bên thứ ba).
 * p = { congTrinh, ids: [mã tệp] (tối đa 8) }. Trả { anh: { id: 'data:image/…;base64,…' | null } }.
 */
function v3AnhNho_(p, nd) {
  const ss = v3Ss_(), ctId = String(p.congTrinh || '');
  v3CtChoTaiLieu_(ss, nd, ctId);
  const can = new Set((p.ids || []).slice(0, 8).map(String)), anh = {};
  if (!can.size || !ss.getSheetByName('TaiLieu')) return { anh };
  const c = CacheService.getScriptCache();
  dbDocBang_(ss, 'TaiLieu').filter(r => r.congTrinh === ctId && can.has(String(r.id)) && v3TlDuocXem_(r, nd)).forEach(r => {
    const khoa = 'v3:an:' + r.fileId, co = c.get(khoa);
    if (co) { anh[r.id] = co; return; }
    let url = null;
    try {
      const b = DriveApp.getFileById(String(r.fileId)).getThumbnail();
      if (b) url = 'data:' + (b.getContentType() || 'image/png') + ';base64,' + Utilities.base64Encode(b.getBytes());
    } catch (e) { url = null; }
    anh[r.id] = url;
    if (url && url.length < 95000) { try { c.put(khoa, url, 21600); } catch (e) { /* bộ đệm đầy */ } }
  });
  return { anh };
}

/**
 * Hình vẽ để in kèm đơn đặt kính (13/12/2026): luôn là tệp gốc trên Drive, để trình duyệt đưa vào PDF / ảnh gửi Telegram.
 * Không dùng ảnh thu nhỏ của Drive (khoảng 220 px, nhà máy không đọc được số, 19/12/2026): không đọc được tệp gốc thì trả lý do.
 * p = { congTrinh, id: mã tệp, batDau }. Trả một trong ba:
 *   { id, dataUrl }                                   tệp ≤ 4 MB
 *   { id, dataUrl: null, mime, kichThuoc, batDau, b64 }  tệp lớn hơn: một phần 4 MB kể từ batDau (mỗi phần một lần gọi ngắn)
 *   { id, dataUrl: null, loi }                        không có / không được xem / loại ảnh không in được
 */
function v3AnhTamIn_(p, nd) {
  const ss = v3Ss_(), ctId = String(p.congTrinh || ''), id = String(p.id || '');
  v3CtChoTaiLieu_(ss, nd, ctId);
  const r = v3TimTaiLieu_(ss, id);
  if (!r || r.congTrinh !== ctId || r.trangThai === 'da_xoa' || !v3TlDuocXem_(r, nd)) return { id, dataUrl: null, loi: 'không thấy tệp hình' };
  // Drive lỗi (có khi chỉ tạm thời) thì để lỗi ra ngoài: app tự thử lại, lần in sau hỏi lại.
  const f = DriveApp.getFileById(String(r.fileId)), mime = String(f.getMimeType() || r.mime || ''), co = f.getSize();
  if (!DomTaiLieu.inDuoc(mime)) return { id, dataUrl: null, loi: 'ảnh dạng ' + (mime.split('/')[1] || 'lạ').toUpperCase() + ' không in được, hãy thay bằng JPG hoặc PNG' };
  if (co <= DomTaiLieu.MOT_LAN) return { id, dataUrl: 'data:' + mime + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes()) };
  const a = Number(p.batDau) || 0, b = Math.min(a + DomTaiLieu.PHAN, co);
  if (a < 0 || Math.floor(a) !== a || a >= co) throw Error('Phần tệp cần đọc không hợp lệ.');
  const kq = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(String(r.fileId)) + '?alt=media&supportsAllDrives=true', {
    muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + a + '-' + (b - 1) } });
  const ma = kq.getResponseCode();
  if (ma !== 206) throw Error('Google Drive báo lỗi ' + ma + ' khi đọc hình vẽ. Thử lại sau ít phút.');
  const bytes = kq.getBlob().getBytes();
  if (bytes.length !== b - a) throw Error('Google Drive trả thiếu dữ liệu hình vẽ (' + bytes.length + '/' + (b - a) + ' byte). Thử lại.');
  return { id, dataUrl: null, mime, kichThuoc: co, batDau: a, b64: Utilities.base64Encode(bytes) };
}
