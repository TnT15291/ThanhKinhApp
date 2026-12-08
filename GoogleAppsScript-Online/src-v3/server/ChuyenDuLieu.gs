/**
 * THÀNH KÍNH V3 — GĐ9: chuyển dữ liệu file khách cũ (V2.3/V2.4) sang V3. Chỉ Quản trị (Cài đặt → Dữ liệu cũ).
 * Chỉ ĐỌC file cũ, không bao giờ sửa. Cách đọc từng ô: domain/chuyenDuLieu.js (DomChuyen).
 *
 * Ba lệnh ngắn (GĐ0: một lệnh dài dễ bị Google cắt), trình duyệt gọi lần lượt từng file:
 *   chuyenDanhSach { links }       → danh sách file (dán link file hoặc thư mục), file nào đã chuyển
 *   chuyenDoc      { id }          → kết quả đọc để duyệt: thông tin, số đo, bước, phiếu thu, đối chiếu với số cũ, cảnh báo
 *   chuyenNhap     { id, dau, chotBaoGia } → đọc lại, so dấu (file đổi sau lúc duyệt thì dừng), ghi vào V3
 * Công trình chuyển sang có nguon 'v2' và fileCuId = id file cũ; một file chỉ chuyển một lần (xóa công trình thì chuyển lại được).
 */
const V3_CHUYEN = { toiDa: 200, hang: 1500, cot: 60 };

// Ô ngày của Sheets → 'yyyy-mm-dd' (giờ Việt Nam); ô khác giữ nguyên.
function v3ChuyenO_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : DomChung.isoTuNgay(v);
  return v === null || v === undefined ? '' : v;
}
// Đọc các sheet cần dùng của một file khách → raw cho DomChuyen.doc.
function v3ChuyenMo_(id) {
  if (!/^[\w-]{20,}$/.test(String(id || ''))) throw Error('Mã file không hợp lệ.');
  const f = SpreadsheetApp.openById(id), ds = f.getSheets();
  const tim = ten => f.getSheetByName(ten) || ds.find(s => DomChung.fold(s.getName()) === DomChung.fold(ten)) || null;
  const doc = (ten, toiDaCot) => {
    const sh = tim(ten);
    if (!sh) return [];
    const nr = Math.min(sh.getLastRow(), V3_CHUYEN.hang), nc = Math.min(sh.getLastColumn(), toiDaCot);
    if (nr < 1 || nc < 1) return [];
    return sh.getRange(1, 1, nr, nc).getValues().map(r => r.map(v3ChuyenO_));
  };
  const S = DomChuyen.SHEET;
  if (!tim(S.goc)) throw Error('Không có sheet "' + S.goc + '": không phải file khách V2.');
  return { ten: f.getName(), goc: doc(S.goc, V3_CHUYEN.cot), bg: doc(S.bg, 9), nm: doc(S.nm, 8), bb: doc(S.bb, 12), tc: doc(S.tc, 3) };
}
// fileCuId → mã công trình (bỏ công trình đã xóa: xóa rồi thì chuyển lại được).
function v3ChuyenDaCo_(ss) {
  const out = {};
  dbDocBang_(ss, 'CongTrinh').forEach(c => { if (c.fileCuId) out[String(c.fileCuId)] = c.id; });
  return out;
}
function v3ChuyenOpts_(ss) {
  return { dsBuoc: v3DanhMucTuDong_(dbDocBang_(ss, 'DanhMuc')).buoc || [], truMacDinh: v3TruMacDinh_(ss), homNay: DomChung.isoTuNgay(new Date()) };
}

/** p = { links: mỗi dòng một link file khách hoặc link thư mục }. Trả { file: [{ id, ten, loi, daChuyen }], conLai }. */
function v3ChuyenDanhSach_(p) {
  const ss = v3Ss_(), dong = String(p.links || '').split(/[\n\s,]+/).filter(Boolean), ids = [], ten = {};
  let conLai = 0;
  dong.forEach(s => {
    const id = DomCaiDat.idFile(s);
    if (!id) return;
    if (DomCaiDat.laThuMuc(s)) {
      const it = DriveApp.getFolderById(id).getFilesByType(MimeType.GOOGLE_SHEETS);
      while (it.hasNext()) { const f = it.next(); if (ids.length < V3_CHUYEN.toiDa) { ids.push(f.getId()); ten[f.getId()] = f.getName(); } else conLai++; }
    } else if (ids.length < V3_CHUYEN.toiDa) ids.push(id); else conLai++;
  });
  const duy = ids.filter((x, i) => ids.indexOf(x) === i && x !== ss.getId());
  if (!duy.length) throw Error('Không đọc được link nào. Dán link file Google Sheets của khách cũ (mỗi dòng một link) hoặc link thư mục chứa các file đó.');
  const da = v3ChuyenDaCo_(ss);
  return {
    file: duy.map(id => {
      let t = ten[id] || '', loi = '';
      if (!t) { try { t = DriveApp.getFileById(id).getName(); } catch (e) { loi = 'Không mở được file (link sai, hoặc tài khoản này chưa được chia sẻ file).'; } }
      return { id, ten: t, loi, daChuyen: da[id] || '' };
    }),
    conLai
  };
}

/** p = { id }. Đọc một file để duyệt. Không ghi gì. */
function v3ChuyenDoc_(p) {
  const ss = v3Ss_(), id = String(p.id || '');
  let raw;
  try { raw = v3ChuyenMo_(id); } catch (e) { return { id, ok: false, loi: 'Không đọc được file: ' + v3Loi_(e), canhBao: [] }; }
  const kq = DomChuyen.doc(raw, v3ChuyenOpts_(ss));
  kq.id = id;
  kq.daChuyen = v3ChuyenDaCo_(ss)[id] || '';
  return kq;
}

/**
 * p = { id, dau (của lần đọc lúc duyệt), chotBaoGia }. Đọc lại file, so dấu, rồi ghi trong khóa:
 * CongTrinh, SoDo, Buoc, ThanhToan (tiền liên quan), ChiPhi (Tài chính), bản nháp báo giá. Sau đó chốt báo giá v1 nếu được chọn.
 * giaTri lấy theo file cũ (Z6) để công nợ khớp Tổng Hợp; chốt báo giá thì giaTri theo bản chốt (lệch tối đa 1 đ do làm tròn).
 */
function v3ChuyenNhap_(p) {
  const ss = v3Ss_(), id = String(p.id || '');
  const kq = DomChuyen.doc(v3ChuyenMo_(id), v3ChuyenOpts_(ss));
  if (!kq.ok) throw Error(kq.loi);
  if (p.dau && String(p.dau) !== kq.dau) { const e = Error('File "' + kq.ten + '" vừa thay đổi sau lúc duyệt. Đọc lại rồi duyệt lại.'); e.ma = 'DA_DOI'; throw e; }
  const homNay = DomChung.isoTuNgay(new Date()), ghiChu = 'chuyển từ file cũ ' + id;
  const giaTriCu = kq.doiChieu[2].cu;
  const ma = dbGiaoDich_(() => {
    const da = v3ChuyenDaCo_(ss)[id];
    if (da) throw Error('File này đã chuyển sang ' + da + '. Muốn chuyển lại thì xóa công trình ' + da + ' trước.');
    const ctId = dbMaCongTrinhK_(ss);
    const t = DomSoDo.tinh(kq.soDo, { truMacDinh: v3TruMacDinh_(ss) });
    dbThemK_(ss, 'CongTrinh', Object.assign({}, kq.congTrinh, { id: ctId, nguon: 'v2', fileCuId: id, giaTri: giaTriCu ? DomChung.lamTron(giaTriCu) : null }), ghiChu);
    dbThemK_(ss, 'SoDo', { id: ctId, json: kq.soDo, tongTam: t.tongTam, tongM2: t.tongM2, soTang: t.soTang }, ghiChu);
    dbThemNhieuK_(ss, 'Buoc', kq.buoc.map(b => Object.assign({ id: ctId + ':' + b.buoc, congTrinh: ctId }, b)), ghiChu);
    dbThemNhieuK_(ss, 'ThanhToan', kq.phieuThu.map(x => Object.assign({ congTrinh: ctId, trangThai: '' }, x)), ghiChu);
    // Tiền nhập kính dùng mã "<ct>:kinh_nhap" không tự động: chốt đặt kính sau này không ghi đè, không cộng trùng.
    let coKN = false;
    dbThemNhieuK_(ss, 'ChiPhi', kq.chiPhi.map(c => {
      const o = { congTrinh: ctId, loai: c.loai, ngay: kq.congTrinh.ngayDat || homNay, soTien: c.soTien, ghiChu: c.ghiChu, tuDong: false, trangThai: '' };
      if (c.loai === 'kinh_nhap' && !coKN) { coKN = true; o.id = ctId + ':kinh_nhap'; }
      return o;
    }), ghiChu);
    if (kq.dieuChinh) dbThemK_(ss, 'ChungTu', { id: DomChungTu.idNhap(ctId, 'bao_gia'), congTrinh: ctId, loai: 'bao_gia', phienBan: 0, dieuChinh: kq.dieuChinh }, ghiChu);
    return ctId;
  });
  const out = { id: ma, tenKhach: kq.congTrinh.tenKhach, chot: false, loiChot: '' };
  if (p.chotBaoGia && kq.dieuChinh) {
    try { v3ChotChungTu_({ congTrinh: ma, loai: 'bao_gia' }); out.chot = true; } catch (e) { out.loiChot = v3Loi_(e); }
  }
  return out;
}
