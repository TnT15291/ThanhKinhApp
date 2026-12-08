/**
 * THÀNH KÍNH V3 — Thu chi (GĐ6). Bảng ThanhToan (phiếu thu) và ChiPhi (giá vốn), DU-LIEU.md.
 * - Phiếu thu thay cho "Tiền liên quan" của 11 bước: mỗi lần thu là một phiếu (ngày, số tiền, gắn bước nếu muốn).
 * - Mã phiếu do trình duyệt tạo sẵn (PT-…, CP-…): mất mạng rồi gửi lại cũng không sinh hai phiếu.
 * - Sửa có version + giá trị gốc (Db.gs): người khác sửa ô khác thì gộp, cùng ô thì báo xung đột. Xóa = xóa mềm, có Hoàn tác.
 * - Dòng ChiPhi tuDong = TRUE do chốt Đặt kính (GĐ5) hoặc Vật tư (GĐ7) sinh ra: ở đây chỉ đọc.
 * - Thợ không xem được tiền (YC-091).
 */
const V3_MA_PHIEU = { ThanhToan: /^PT-[\w\-]{6,40}$/, ChiPhi: /^CP-[\w\-]{6,40}$/ };
const V3_TEN_PHIEU = { ThanhToan: 'phiếu thu', ChiPhi: 'khoản chi' };

function v3CamTho_(nd) {
  if (nd && nd.vaiTro === 'tho') throw Error('Thợ không xem được thu chi. Nhờ nhân viên nếu cần.');
}
function v3BangPhieu_(bang) {
  if (bang !== 'ThanhToan' && bang !== 'ChiPhi') throw Error('Không có bảng ' + bang + '.');
  return bang;
}

/** p = { congTrinh } (bỏ trống = mọi công trình). Trả { thanhToan, chiPhi } đầy đủ cột, đã bỏ dòng đã xóa. */
function v3DocThuChi_(p, nd) {
  v3CamTho_(nd);
  const id = String((p && p.congTrinh) || '');
  const d = dbDocNhieu_(v3Ss_(), ['ThanhToan', 'ChiPhi']);
  const cua = r => !id || r.congTrinh === id;
  return { thanhToan: d.ThanhToan.filter(cua).map(dbSach_), chiPhi: d.ChiPhi.filter(cua).map(dbSach_), luc: dbBay_() };
}

/**
 * Ghi một phiếu thu hoặc khoản chi. p = { bang: 'ThanhToan'|'ChiPhi', id, congTrinh, du: {…}, version, goc }.
 *   Chưa có id này → thêm mới. Có rồi mà không gửi version → đây là lần gửi lại sau khi mất mạng: trả bản đã lưu.
 *   Có version → sửa (gộp/xung đột theo goc). Trả { banGhi, moi, daCo, gop, khongDoi }.
 */
function v3GhiPhieu_(p) {
  const ss = v3Ss_(), bang = v3BangPhieu_(p.bang), id = String(p.id || ''), ctId = String(p.congTrinh || '');
  // Dạng mã PT-/CP- chỉ bắt buộc với phiếu mới. Phiếu có sẵn (chuyển từ file cũ: TH-/CH-…) vẫn sửa được.
  if (!/^[\w\-:]{4,60}$/.test(id)) throw Error('Mã ' + V3_TEN_PHIEU[bang] + ' không hợp lệ.');
  return dbGiaoDich_(() => {
    const ct = dbTim_(ss, 'CongTrinh', ctId);
    if (!ct || ct.trangThai === 'da_xoa') throw Error('Không thấy công trình ' + ctId + ' (có thể đã bị xóa).');
    let kt;
    if (bang === 'ThanhToan') kt = DomCongNo.sachPhieu(p.du || {}, (v3DanhMucTuDong_(dbDocBang_(ss, 'DanhMuc')).buoc || []).map(b => b.ma));
    else kt = DomCongNo.sachChi(p.du || {});
    if (!kt.ok) { const e = Error(Object.keys(kt.loi).map(k => kt.loi[k]).join(' ')); e.ma = 'DU_LIEU'; e.chiTiet = kt.loi; throw e; }
    const cu = dbTim_(ss, bang, id);
    if (!cu) {
      if (p.version) throw Error('Không thấy ' + V3_TEN_PHIEU[bang] + ' ' + id + ' (có thể đã bị xóa).');
      if (!V3_MA_PHIEU[bang].test(id)) throw Error('Mã ' + V3_TEN_PHIEU[bang] + ' không hợp lệ.');
      const them = Object.assign({ id, congTrinh: ctId, trangThai: '' }, kt.sach);
      if (bang === 'ChiPhi') them.tuDong = false;
      return { banGhi: dbSach_(dbThemK_(ss, bang, them, 'ghi ' + V3_TEN_PHIEU[bang])), moi: true };
    }
    if (cu.congTrinh !== ctId) throw Error(V3_TEN_PHIEU[bang] + ' ' + id + ' thuộc công trình khác.');
    if (bang === 'ChiPhi' && cu.tuDong) throw Error('Khoản chi này tự động từ Đặt kính/Vật tư. Sửa ở tab đó.');
    if (!p.version) return { banGhi: dbSach_(cu), daCo: true };
    if (cu.trangThai === 'da_xoa') throw Error(V3_TEN_PHIEU[bang] + ' này vừa bị xóa. Tải lại để xem.');
    // Chỉ ghi các ô người này thực sự đổi (so với lúc mở); ô giữ nguyên không được coi là "sửa", để người khác sửa ô đó vẫn gộp được.
    const goc = p.goc || {}, doi = {};
    Object.keys(kt.sach).forEach(k => { if (!Object.prototype.hasOwnProperty.call(goc, k) || !dbGiong_(kt.sach[k], goc[k], k)) doi[k] = kt.sach[k]; });
    if (!Object.keys(doi).length) return { banGhi: dbSach_(cu), khongDoi: true };
    const r = dbGhiK_(ss, bang, id, doi, { version: p.version, goc }, 'sửa ' + V3_TEN_PHIEU[bang]);
    return { banGhi: dbSach_(r.banGhi), gop: !!r.gop, khongDoi: !!r.khongDoi };
  });
}

/** Xóa mềm (p.khoiPhuc = true: khôi phục). p = { bang, id, version }. Trả { banGhi }. */
function v3XoaPhieu_(p) {
  const ss = v3Ss_(), bang = v3BangPhieu_(p.bang), id = String(p.id || '');
  return dbGiaoDich_(() => {
    const cu = dbTim_(ss, bang, id);
    if (!cu) throw Error('Không thấy ' + V3_TEN_PHIEU[bang] + ' ' + id + '.');
    if (bang === 'ChiPhi' && cu.tuDong) throw Error('Khoản chi này tự động từ Đặt kính/Vật tư. Sửa ở tab đó.');
    const ct = dbTim_(ss, 'CongTrinh', cu.congTrinh);
    if (!ct || ct.trangThai === 'da_xoa') throw Error('Công trình ' + cu.congTrinh + ' đã bị xóa.');
    const r = p.khoiPhuc
      ? dbGhiK_(ss, bang, id, { trangThai: '' }, { version: p.version, goc: { trangThai: 'da_xoa' } }, 'khôi phục ' + V3_TEN_PHIEU[bang])
      : dbXoaK_(ss, bang, id, { version: p.version, goc: { trangThai: cu.trangThai === 'da_xoa' ? 'da_xoa' : '' } }, 'xóa ' + V3_TEN_PHIEU[bang]);
    return { banGhi: dbSach_(r.banGhi) };
  });
}
