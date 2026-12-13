/**
 * THÀNH KÍNH V3 — GĐ9: chuyển dữ liệu file khách cũ (V2.3/V2.4) sang V3. Chỉ Quản trị (Cài đặt → Dữ liệu cũ).
 * Chỉ ĐỌC file cũ, không bao giờ sửa. Cách đọc từng ô: domain/chuyenDuLieu.js (DomChuyen).
 *
 * Ba lệnh ngắn (GĐ0: một lệnh dài dễ bị Google cắt), trình duyệt gọi lần lượt từng file:
 *   chuyenDanhSach { links }       → danh sách file (dán link file, thư mục, hoặc Bảng Tổng Hợp V2), file nào đã chuyển
 *   chuyenDoc      { id }          → kết quả đọc để duyệt: thông tin, số đo, bước, phiếu thu, đối chiếu với số cũ, cảnh báo;
 *                                    file đã chuyển thì kèm khac = những gì đồng bộ lại sẽ đổi trên V3
 *   chuyenNhap     { id, dau, chotBaoGia, capNhat } → đọc lại, so dấu (file đổi sau lúc duyệt thì dừng), ghi vào V3;
 *                                    capNhat: đồng bộ lại công trình đã chuyển (v3ChuyenCapNhat_), không tạo công trình mới
 * Công trình chuyển sang có nguon 'v2' và fileCuId = id file cũ; mỗi file ứng với một công trình (xóa công trình thì chuyển lại được).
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

/**
 * p = { links: mỗi dòng một link file khách, link thư mục, hoặc link Bảng Tổng Hợp V2 }.
 * Bảng Tổng Hợp (file tên có "Tổng Hợp" và có sheet "Tổng Hợp Tháng") → mọi khách trong sheet, kèm số V2 (giá trị / đã thu / còn nợ).
 * Trả { file: [{ id, ten, loi, daChuyen, v2 }], conLai, canhBao }.
 */
function v3ChuyenDanhSach_(p) {
  const ss = v3Ss_(), dong = String(p.links || '').split(/[\n\s,]+/).filter(Boolean), ids = [], ten = {}, v2 = {}, canhBao = [];
  let conLai = 0;
  const them = (id, t) => { if (ids.indexOf(id) >= 0) return; if (ids.length < V3_CHUYEN.toiDa) { ids.push(id); if (t) ten[id] = t; } else conLai++; };
  dong.forEach(s => {
    const id = DomCaiDat.idFile(s);
    if (!id) return;
    if (DomCaiDat.laThuMuc(s)) {
      const it = DriveApp.getFolderById(id).getFilesByType(MimeType.GOOGLE_SHEETS);
      while (it.hasNext()) { const f = it.next(); them(f.getId(), f.getName()); }
      return;
    }
    // Chỉ mở file có tên "Tổng Hợp" để tìm sheet Tổng Hợp Tháng (mở từng file khách ở đây thì lệnh quá lâu).
    let tenF = '';
    try { tenF = DriveApp.getFileById(id).getName(); } catch (e) { tenF = ''; }
    if (/tong hop/.test(DomChung.fold(tenF))) {
      try {
        const sh = SpreadsheetApp.openById(id).getSheetByName(DomChuyen.SHEET.tongHop);
        if (sh) {
          const nr = Math.min(sh.getLastRow(), 6000), nc = Math.min(sh.getLastColumn(), V3_CHUYEN.cot);
          const th = DomChuyen.docTongHop(nr && nc ? sh.getRange(1, 1, nr, nc).getValues().map(r => r.map(v3ChuyenO_)) : []);
          th.loi.forEach(x => canhBao.push(tenF + ': ' + x));
          th.ds.forEach(x => { them(x.id, x.ten); v2[x.id] = { giaTri: x.giaTri, daThu: x.daThu, conNo: x.conNo }; });
          return;
        }
      } catch (e) { canhBao.push('Không mở được "' + tenF + '": ' + v3Loi_(e)); return; }
    }
    them(id, tenF);
  });
  const duy = ids.filter(x => x !== ss.getId());
  if (!duy.length) throw Error('Không đọc được link nào. Dán link Bảng Tổng Hợp V2, link thư mục chứa các file khách, hoặc link từng file (mỗi dòng một link).' + (canhBao.length ? ' ' + canhBao.join(' ') : ''));
  const da = v3ChuyenDaCo_(ss);
  return {
    file: duy.map(id => {
      let t = ten[id] || '', loi = '';
      if (!t) { try { t = DriveApp.getFileById(id).getName(); } catch (e) { loi = 'Không mở được file (link sai, hoặc tài khoản này chưa được chia sẻ file).'; } }
      return { id, ten: t, loi, daChuyen: da[id] || '', v2: v2[id] || null };
    }),
    conLai, canhBao
  };
}

// Bản V3 đang có của công trình đã chuyển: để so khác biệt và đồng bộ lại. Phiếu thu / chi phí chỉ lấy dòng tạo từ file cũ.
function v3ChuyenHienCo_(ss, ctId) {
  const d = dbDocNhieu_(ss, ['CongTrinh', 'SoDo', 'Buoc', 'ThanhToan', 'ChiPhi', 'ChungTu']);
  const nhap = d.ChungTu.find(x => x.id === DomChungTu.idNhap(ctId, 'bao_gia')) || null;
  const chot = d.ChungTu.filter(x => x.congTrinh === ctId && x.loai === 'bao_gia' && Number(x.phienBan) > 0)
    .reduce((m, x) => (!m || Number(x.phienBan) > Number(m.phienBan) ? x : m), null);
  const sd = d.SoDo.find(x => x.id === ctId) || null;
  return {
    congTrinh: d.CongTrinh.find(c => c.id === ctId) || {}, soDo: sd ? sd.json : null, sdRow: sd,
    buoc: d.Buoc.filter(b => b.congTrinh === ctId),
    phieu: d.ThanhToan.filter(t => t.congTrinh === ctId && DomChuyen.laTuFileCu(t.ghiChu)),
    chiPhi: d.ChiPhi.filter(c => c.congTrinh === ctId && DomChuyen.laTuFileCu(c.ghiChu)),
    coKinhNhap: d.ChiPhi.some(c => c.id === ctId + ':kinh_nhap'),
    dieuChinh: nhap ? nhap.dieuChinh : null, nhap, tongChot: chot ? Number(chot.tong) : null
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
  // Đã chuyển: so với bản V3 đang có để người duyệt thấy đồng bộ lại sẽ đổi những gì.
  if (kq.ok && kq.daChuyen) { const hc = v3ChuyenHienCo_(ss, kq.daChuyen); kq.khac = DomChuyen.khacBiet(hc, kq, DomChuyen.giaTriNhap(kq, hc.tongChot)); }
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
  if (p.capNhat) return v3ChuyenCapNhat_(ss, id, kq, !!p.chotBaoGia, homNay);
  const ma = dbGiaoDich_(() => {
    const da = v3ChuyenDaCo_(ss)[id];
    if (da) throw Error('File này đã chuyển sang ' + da + '. Mở Duyệt để cập nhật ' + da + ' theo file cũ (hoặc xóa công trình ' + da + ' rồi chuyển lại).');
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

/**
 * Đồng bộ lại công trình đã chuyển theo file cũ (khách còn làm trên V2 sau lần chuyển trước). Trong khóa:
 *   CongTrinh: các trường khác file cũ; SoDo; Buoc (bước file cũ không còn dữ liệu thì xóa trống);
 *   ThanhToan / ChiPhi: chỉ dòng tạo từ file cũ (ghi chú "(file cũ)") — thêm / sửa / xóa mềm; dòng ghi trên V3 giữ nguyên;
 *   nháp báo giá. Mỗi lần sửa đi qua dbGhiK_, nên bản trước được chụp vào Hồ sơ & lịch sử (khôi phục được).
 * chotBaoGia: chốt thêm một bản khi tổng V3 khác bản chốt mới nhất (chưa có bản chốt thì chốt v1).
 */
function v3ChuyenCapNhat_(ss, id, kq, chotBaoGia, homNay) {
  const ghiChu = 'đồng bộ lại từ file cũ ' + id;
  const r = dbGiaoDich_(() => {
    const ctId = v3ChuyenDaCo_(ss)[id];
    if (!ctId) throw Error('File này chưa chuyển sang V3 (hoặc công trình đã bị xóa): dùng "Nhập vào V3".');
    const hc = v3ChuyenHienCo_(ss, ctId), td = DomChuyen.capNhatCT(hc.congTrinh, kq, DomChuyen.giaTriNhap(kq, hc.tongChot));
    let soDoi = 0;
    const ghi = (bang, ma, thayDoi, dk) => { if (!dbGhiK_(ss, bang, ma, thayDoi, dk || {}, ghiChu).khongDoi) soDoi++; };
    if (Object.keys(td).length) ghi('CongTrinh', ctId, td);
    const soDo = DomChuyen.giuViTri(hc.soDo, kq.soDo), t = DomSoDo.tinh(soDo, { truMacDinh: v3TruMacDinh_(ss) });
    if (!hc.sdRow) { dbThemK_(ss, 'SoDo', { id: ctId, json: soDo, tongTam: t.tongTam, tongM2: t.tongM2, soTang: t.soTang }, ghiChu); soDoi++; }
    else if (JSON.stringify(hc.soDo) !== JSON.stringify(soDo))
      ghi('SoDo', ctId, { json: soDo, tongTam: t.tongTam, tongM2: t.tongM2, soTang: t.soTang }, { nhatKy: { sau: { dongBo: 'số đo theo file cũ', tongTam: t.tongTam, tongM2: t.tongM2 } } });
    // Bước: ghi theo file cũ; bước có dữ liệu trên V3 mà file cũ để trống thì xóa trống.
    const bMoi = new Map(kq.buoc.map(b => [b.buoc, b]));
    hc.buoc.forEach(b => {
      const m = bMoi.get(b.buoc);
      if (m) { ghi('Buoc', b.id, { ngay: m.ngay, nguoi: m.nguoi, trangThai: m.trangThai, ghiChu: m.ghiChu }); bMoi.delete(b.buoc); }
      else if (b.ngay || b.nguoi || b.trangThai || b.ghiChu) ghi('Buoc', b.id, { ngay: '', nguoi: '', trangThai: '', ghiChu: '' });
    });
    if (bMoi.size) { dbThemNhieuK_(ss, 'Buoc', [...bMoi.values()].map(b => Object.assign({ id: ctId + ':' + b.buoc, congTrinh: ctId }, b)), ghiChu); soDoi += bMoi.size; }
    // Phiếu thu từ file cũ: mỗi bước một phiếu.
    const pMoi = new Map(kq.phieuThu.map(x => [x.buoc, x]));
    hc.phieu.forEach(x => {
      const m = pMoi.get(x.buoc);
      if (m) { ghi('ThanhToan', x.id, { ngay: m.ngay, soTien: m.soTien, ghiChu: m.ghiChu }); pMoi.delete(x.buoc); }
      else { dbXoaK_(ss, 'ThanhToan', x.id, {}, ghiChu + ' (file cũ không còn khoản này)'); soDoi++; }
    });
    if (pMoi.size) { dbThemNhieuK_(ss, 'ThanhToan', [...pMoi.values()].map(x => Object.assign({ congTrinh: ctId, trangThai: '' }, x)), ghiChu); soDoi += pMoi.size; }
    // Chi phí từ sheet Tài chính: ghép theo ghi chú. Kính nhập: mã <ct>:kinh_nhap đã có (chốt đặt kính trên V3) thì không thêm dòng thứ hai.
    const cMoi = new Map(kq.chiPhi.map(c => [c.ghiChu, c]));
    hc.chiPhi.forEach(c => {
      const m = cMoi.get(c.ghiChu);
      if (m) { ghi('ChiPhi', c.id, { soTien: m.soTien }); cMoi.delete(c.ghiChu); }
      else { dbXoaK_(ss, 'ChiPhi', c.id, {}, ghiChu + ' (file cũ không còn khoản này)'); soDoi++; }
    });
    const themCP = [...cMoi.values()].filter(c => c.loai !== 'kinh_nhap' || !hc.coKinhNhap).map(c => {
      const o = { congTrinh: ctId, loai: c.loai, ngay: kq.congTrinh.ngayDat || homNay, soTien: c.soTien, ghiChu: c.ghiChu, tuDong: false, trangThai: '' };
      if (c.loai === 'kinh_nhap') o.id = ctId + ':kinh_nhap';
      return o;
    });
    if (themCP.length) { dbThemNhieuK_(ss, 'ChiPhi', themCP, ghiChu); soDoi += themCP.length; }
    // Nháp báo giá
    if (kq.dieuChinh && !hc.nhap) { dbThemK_(ss, 'ChungTu', { id: DomChungTu.idNhap(ctId, 'bao_gia'), congTrinh: ctId, loai: 'bao_gia', phienBan: 0, dieuChinh: kq.dieuChinh }, ghiChu); soDoi++; }
    else if (kq.dieuChinh && JSON.stringify(hc.dieuChinh || null) !== JSON.stringify(kq.dieuChinh)) ghi('ChungTu', hc.nhap.id, { dieuChinh: kq.dieuChinh });
    return { ctId, soDoi, tongChot: hc.tongChot };
  });
  const out = { id: r.ctId, tenKhach: kq.congTrinh.tenKhach, capNhat: true, soDoi: r.soDoi, chot: false, loiChot: '' };
  if (chotBaoGia && kq.dieuChinh && kq.tomTat.giaTri !== null && r.tongChot !== kq.tomTat.giaTri) {
    try { v3ChotChungTu_({ congTrinh: r.ctId, loai: 'bao_gia' }); out.chot = true; } catch (e) { out.loiChot = v3Loi_(e); }
  }
  return out;
}
