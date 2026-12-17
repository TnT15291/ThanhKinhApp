/**
 * THÀNH KÍNH V3 — chứng từ (GĐ5): báo giá, đặt kính nhà máy, bảng kê, biên bản. Bảng ChungTu (DU-LIEU.md).
 *   Bản nháp: 1 dòng "<ct>:<loại>:nhap" (phienBan 0) giữ phần điều chỉnh; lưu theo đường dẫn, gộp được khi hai người cùng sửa.
 *   Chốt: máy chủ tính lại từ số đo + bản nháp MỚI NHẤT (trong khóa), lưu ảnh chụp "<ct>:<loại>:v<N>". In lại bản chốt = in ảnh chụp.
 *   Chốt báo giá → CongTrinh.giaTri. Chốt đặt kính → ChiPhi "kính nhập" tự động (tuDong) theo tiền hàng nhập.
 *   Bản số đo gốc (so_do, 15/12/2026): "Xác nhận" = chốt, lưu tên người xác nhận trong ảnh chụp (xacNhan). Thợ được giao xác nhận được
 *   (lệnh xacNhanSoDo), tên thợ đo (người phụ trách bước đi đo) in ở đầu bản.
 *   Nghiệm thu khối lượng, Giá trị quyết toán (16/12/2026, domain/quyetToan.js): quyết toán tính giá theo phần điều chỉnh lưu cùng
 *   báo giá đã chốt mới nhất (docChungTu gửi kèm moiNhat.bao_gia.dieuChinh), phát sinh và phần đầu lấy từ nháp NT khối lượng.
 */
const V3_LOAI_CHUNG_TU = ['bao_gia', 'dat_kinh', 'bang_ke', 'bien_ban', 'so_do', 'nt_khoi_luong', 'quyet_toan'];

function v3LoaiCT_(loai) {
  const l = String(loai || '');
  if (V3_LOAI_CHUNG_TU.indexOf(l) < 0) throw Error('Không có loại chứng từ "' + l + '".');
  return l;
}
// Thông tin công ty trên bản in: CauHinh "congTy" = { ten, diaChi, dienThoai, maSoThue, email, website, soTaiKhoan, nganHang, chuTaiKhoan,
// nguoiDaiDien, chucVu, logo } (GĐ8, DomCaiDat.TRUONG_CTY). Ô trống trả ''.
function v3CongTy_(ss) {
  const v = v3CauHinhDoc_(ss).congTy, out = {};
  let o = null;
  try { o = typeof v === 'string' && v ? JSON.parse(v) : v; } catch (e) { o = null; }
  DomCaiDat.TRUONG_CTY.forEach(t => { out[t[0]] = o && typeof o === 'object' && o[t[0]] ? String(o[t[0]]) : ''; });
  return out;
}
const v3MetaBan_ = r => ({ id: r.id, loai: r.loai, phienBan: r.phienBan, tong: r.tong, chotLuc: r.chotLuc, chotBoi: r.chotBoi, daGui: !!r.daGui, pdfId: r.pdfId || '',
  chotTen: r.anhChup && r.anhChup.xacNhan ? String(r.anhChup.xacNhan.ten || '') : '' });
// Thợ đo của công trình (DomTienDo.buocDo): tên người phụ trách bước đi đo, '' = chưa giao.
function v3ThoDo_(ss, ct) {
  const dsBuoc = v3DanhMucTuDong_(dbDocBang_(ss, 'DanhMuc')).buoc || [];
  const b = DomTienDo.buocDo(dsBuoc, ct, dbDocBang_(ss, 'Buoc').filter(r => r.congTrinh === ct.id));
  return b ? b.nguoi : '';
}
function v3CTCuaCongTrinh_(ss, id) {
  return dbDocBang_(ss, 'ChungTu').filter(r => r.congTrinh === id);
}
// Bản chốt mới nhất của mỗi loại (dòng đầy đủ, có anhChup).
function v3BanMoiNhat_(rows) {
  const out = {};
  rows.forEach(r => { if (Number(r.phienBan) > 0 && (!out[r.loai] || Number(r.phienBan) > Number(out[r.loai].phienBan))) out[r.loai] = r; });
  return out;
}

/**
 * p = { congTrinh }. Trả nháp từng loại, danh sách bản chốt, ảnh chụp bản chốt mới nhất từng loại, công ty, mức trừ.
 * Thợ: chỉ công trình được giao, chỉ Đặt kính và Biên bản, không có giá (DomChungTu.anhChoTho).
 */
function v3DocChungTu_(p, nd) {
  const ss = v3Ss_(), id = String(p.congTrinh || '');
  const ct = dbTim_(ss, 'CongTrinh', id);
  if (!ct || ct.trangThai === 'da_xoa') return { khongThay: true, id };
  const tho = !!nd && nd.vaiTro === 'tho';
  if (tho) v3ChanThoNgoai_(ss, nd, id);
  const rows = v3CTCuaCongTrinh_(ss, id).filter(r => !tho || DomChungTu.thoXem(r.loai)), nhap = {}, moi = v3BanMoiNhat_(rows), anh = {};
  const meta = r => (tho ? Object.assign(v3MetaBan_(r), { tong: null }) : v3MetaBan_(r));
  rows.forEach(r => { if (!Number(r.phienBan)) nhap[r.loai] = { dieuChinh: tho ? DomChungTu.nhapChoTho(r.dieuChinh) : r.dieuChinh || {}, version: r.version, capNhatLuc: r.capNhatLuc, capNhatBoi: r.capNhatBoi }; });
  // nangCapAnh: bản chốt cũ ghi chữ mài xiết mới (16/12/2026), đổi khi đọc, không ghi lại bảng.
  Object.keys(moi).forEach(l => { const a = DomChungTu.nangCapAnh(moi[l].anhChup); anh[l] = Object.assign(meta(moi[l]), { anhChup: tho ? DomChungTu.anhChoTho(a) : a }); });
  // Giá trị quyết toán tính giá theo đúng phần điều chỉnh của báo giá đã chốt (thợ không có báo giá).
  if (anh.bao_gia && !tho) anh.bao_gia.dieuChinh = moi.bao_gia.dieuChinh || {};
  return {
    id, congTrinh: v3CtGui_(ct, nd), congTy: v3CongTy_(ss), truMacDinh: v3TruMacDinh_(ss), nhap, moiNhat: anh,
    ban: rows.filter(r => Number(r.phienBan) > 0).map(meta).sort((a, b) => (a.loai === b.loai ? b.phienBan - a.phienBan : V3_LOAI_CHUNG_TU.indexOf(a.loai) - V3_LOAI_CHUNG_TU.indexOf(b.loai)))
  };
}

/**
 * Lưu bản nháp. p = { congTrinh, loai, doi: {đường dẫn: giá trị}, goc: {đường dẫn: giá trị lúc mở} }.
 * Trả { dieuChinh, version, xungDot } — xungDot: ô người khác vừa đổi (giữ số của họ).
 */
function v3LuuChungTu_(p) {
  const ss = v3Ss_(), id = String(p.congTrinh || ''), loai = v3LoaiCT_(p.loai);
  const doi = p.doi && typeof p.doi === 'object' ? p.doi : {};
  if (!Object.keys(doi).length) throw Error('Không có gì để lưu.');
  if (Object.keys(doi).length > 300) throw Error('Một lần lưu tối đa 300 ô.');
  return dbGiaoDich_(() => {
    const ct = dbTim_(ss, 'CongTrinh', id);
    if (!ct || ct.trangThai === 'da_xoa') throw Error('Không thấy công trình ' + id + ' (có thể đã bị xóa).');
    const ma = DomChungTu.idNhap(id, loai), r = dbTim_(ss, 'ChungTu', ma);
    const kq = DomChungTu.apDieuChinh(r ? r.dieuChinh : {}, doi, p.goc || {});
    const ghiChu = 'nháp ' + DomChungTu.LOAI[loai].toLowerCase();
    let moi;
    if (!kq.daAp) moi = r || { version: 0, dieuChinh: kq.dieuChinh };
    else if (!r) moi = dbThemK_(ss, 'ChungTu', { id: ma, congTrinh: id, loai, phienBan: 0, dieuChinh: kq.dieuChinh }, ghiChu);
    else moi = dbGhiK_(ss, 'ChungTu', ma, { dieuChinh: kq.dieuChinh }, { nhatKy: { sau: { doi } } }, ghiChu).banGhi;
    return { dieuChinh: kq.dieuChinh, version: moi.version, capNhatLuc: moi.capNhatLuc || '', xungDot: kq.xungDot };
  });
}

/**
 * Chốt một chứng từ. p = { congTrinh, loai, tong (số người dùng đang thấy), soDoVersion, nhapVersion, boQuaCanhBao }.
 * Tính lại trên bản mới nhất trong khóa. Số khác với số người dùng đang thấy (ai đó vừa sửa) → lỗi ma 'DA_DOI', không chốt.
 */
function v3ChotChungTu_(p, nd) {
  const ss = v3Ss_(), id = String(p.congTrinh || ''), loai = v3LoaiCT_(p.loai);
  return dbGiaoDich_(() => {
    const ct = dbTim_(ss, 'CongTrinh', id);
    if (!ct || ct.trangThai === 'da_xoa') throw Error('Không thấy công trình ' + id + ' (có thể đã bị xóa).');
    const sdRow = dbTim_(ss, 'SoDo', id), rows = v3CTCuaCongTrinh_(ss, id), moi = v3BanMoiNhat_(rows);
    const nhap = rows.find(r => r.id === DomChungTu.idNhap(id, loai)) || null;
    const nhapBG = rows.find(r => r.id === DomChungTu.idNhap(id, 'bao_gia')) || null;
    const nhapKL = rows.find(r => r.id === DomChungTu.idNhap(id, 'nt_khoi_luong')) || null;
    const daDoi = (ten, a, b) => { const e = Error(ten + ' vừa được người khác sửa. Xem lại số mới rồi chốt lại.'); e.ma = 'DA_DOI'; e.chiTiet = { a, b }; return e; };
    if (p.soDoVersion !== undefined && p.soDoVersion !== null && Number(p.soDoVersion) !== Number(sdRow ? sdRow.version : 0)) throw daDoi('Số đo', p.soDoVersion, sdRow ? sdRow.version : 0);
    if (p.nhapVersion !== undefined && p.nhapVersion !== null && Number(p.nhapVersion) !== Number(nhap ? nhap.version : 0)) throw daDoi('Bản nháp ' + DomChungTu.LOAI[loai].toLowerCase(), p.nhapVersion, nhap ? nhap.version : 0);
    const chotBG = moi.bao_gia ? Object.assign({ phienBan: moi.bao_gia.phienBan }, moi.bao_gia.anhChup) : null;
    if (loai === 'bang_ke' && !chotBG) throw Error('Chốt báo giá trước: bảng kê lấy số từ báo giá đã chốt.');
    const dc = Object.assign({}, nhap ? nhap.dieuChinh || {} : {});
    const homNay = DomChung.isoTuNgay(new Date());
    if (!DomChung.isoNgay(dc.ngay)) dc.ngay = homNay;
    const anh = DomChungTu.anhChup({ loai, congTrinh: ct, congTy: v3CongTy_(ss), soDo: sdRow ? sdRow.json : null, truMacDinh: v3TruMacDinh_(ss),
      dieuChinh: dc, dcBaoGia: nhapBG ? nhapBG.dieuChinh : {}, chotBaoGia: chotBG, homNay, thoDo: loai === 'so_do' ? v3ThoDo_(ss, ct) : '',
      dcKL: nhapKL ? nhapKL.dieuChinh || {} : {}, dcGiaChot: moi.bao_gia ? moi.bao_gia.dieuChinh || {} : null, chotKL: moi.nt_khoi_luong ? moi.nt_khoi_luong.anhChup : null });
    if (loai === 'so_do') {
      if (!anh.sd.dong.length && !anh.sd.phuKien.length) throw Error('Chưa có số đo để xác nhận.');
      anh.xacNhan = { ten: (nd && nd.tenTho) || v3Email_(), email: v3Email_(), vaiTro: (nd && nd.vaiTro) || '' };
      // GĐ13e: ghi hình vẽ từng tầng lúc xác nhận (mã tệp); thay / gỡ hình sau đó → "cần xác nhận lại".
      anh.hinh = DomChungTu.hinhSoDo(anh.sd, DomTaiLieu.hinhTheoTang(dbDocBang_(ss, 'TaiLieu').filter(r => r.congTrinh === id)));
      // Xác nhận cả vật tư (15/12/2026): tính lại từ số đo + lựa chọn vật tư MỚI NHẤT như khi chốt đơn vật tư, lưu bản không giá (thợ đọc được).
      const vtRow = dbTim_(ss, 'VatTu', id);
      if (p.vatTuVersion !== undefined && p.vatTuVersion !== null && Number(p.vatTuVersion) !== Number(vtRow ? vtRow.version : 0)) throw daDoi('Vật tư', p.vatTuVersion, vtRow ? vtRow.version : 0);
      const vt = DomVatTu.tatCa({ congTrinh: ct, soDo: sdRow ? sdRow.json : null, truMacDinh: v3TruMacDinh_(ss),
        vt: DomVatTu.chuanVT(vtRow ? { xacNhan: vtRow.xacNhan, don: vtRow.donVatTu } : null), vatTuMD: v3DmCua_(ss, 'vat_tu') });
      if (vt.q.kinh.length) anh.vt = DomVatTu.banXacNhan(vt, { soDoVersion: sdRow ? sdRow.version : 0, vatTuVersion: vtRow ? vtRow.version : 0, ngay: vt.don.dau.ngay || homNay });
      // Công trình rất lớn (hàng trăm kích thước khác nhau): ảnh chụp vượt 2 ô thì rút gọn phần vật tư thay vì không xác nhận được.
      const dai = () => JSON.stringify(anh).length > 2 * V3_O_TOI_DA - 2000;
      if (anh.vt && dai()) { anh.vt.loaiDoan = []; anh.vt.rutGon = true; }
      if (anh.vt && dai()) anh.vt.cat = anh.vt.cat.slice(0, 20);
    }
    if (loai === 'bao_gia' && !anh.bg.dong.length && !anh.bg.phuKien.length) throw Error('Chưa có số đo để báo giá.');
    if (loai === 'bao_gia' && !anh.duGia) throw Error('Còn ' + anh.thieuGia + ' dòng chưa có đơn giá. Nhập giá rồi chốt.');
    if (loai === 'dat_kinh' && !anh.dk.dong.length) throw Error('Chưa có số đo để đặt kính.');
    if ((loai === 'nt_khoi_luong' && !anh.kl.dong.length) || (loai === 'quyet_toan' && !anh.qt.dong.length)) throw Error('Chưa có số đo để nghiệm thu.');
    if (loai === 'quyet_toan' && !anh.qt.duGia) throw Error('Còn ' + anh.qt.thieuGia + ' dòng chưa có đơn giá (giá lấy từ báo giá; phát sinh nhập giá ở Giá trị quyết toán). Nhập giá rồi chốt.');
    if (p.tong !== undefined && p.tong !== null && (anh.tong === null ? null : Number(anh.tong)) !== Number(p.tong)) throw daDoi('Số liệu', p.tong, anh.tong);
    const n = rows.filter(r => r.loai === loai).reduce((m, r) => Math.max(m, Number(r.phienBan) || 0), 0) + 1;
    anh.phienBan = n;
    const banGhi = { id: DomChungTu.idBan(id, loai, n), congTrinh: id, loai, phienBan: n, dieuChinh: dc, anhChup: anh, tong: anh.tong, chotLuc: dbBay_(), chotBoi: v3Email_() };
    const luu = dbThemK_(ss, 'ChungTu', banGhi, (loai === 'so_do' ? 'xác nhận ' + DomChungTu.LOAI[loai].toLowerCase() + ' v' + n + ' · ' + anh.xacNhan.ten : 'chốt ' + DomChungTu.LOAI[loai].toLowerCase() + ' v' + n));
    let ctMoi = null;
    if (loai === 'bao_gia' && Number(ct.giaTri) !== Number(anh.tong)) ctMoi = dbSach_(dbGhiK_(ss, 'CongTrinh', id, { giaTri: anh.tong }, {}, 'chốt báo giá v' + n).banGhi);
    if (loai === 'dat_kinh') v3ChiPhiKinhNhapK_(ss, id, anh, n);
    return { ban: v3MetaBan_(luu), anhChup: anh, congTrinh: ctMoi, dieuChinh: loai === 'bao_gia' ? dc : undefined };
  });
}
/**
 * Xác nhận bản số đo gốc (15/12/2026). p = { congTrinh, soDoVersion, nhapVersion, vatTuVersion }. Thợ: chỉ công trình có bước mình phụ trách
 * (như luuSoDo); Nhân viên, Quản trị: mọi công trình. Ghi tên người xác nhận vào bản (chịu trách nhiệm số liệu) và nhật ký.
 * Bản xác nhận có cả vật tư (anhChup.vt, DomVatTu.banXacNhan, không giá); vật tư vừa bị người khác sửa → lỗi 'DA_DOI'.
 */
function v3XacNhanSoDo_(p, nd) {
  const ss = v3Ss_(), id = String(p.congTrinh || '');
  if (nd && nd.vaiTro === 'tho' && !dbDocBang_(ss, 'Buoc').some(b => b.congTrinh === id && DomTienDo.laNguoi(b.nguoi, nd.tenTho)))
    throw Error('Thợ chỉ xác nhận số đo của công trình có bước mình phụ trách.');
  const kq = v3ChotChungTu_({ congTrinh: id, loai: 'so_do', soDoVersion: p.soDoVersion, nhapVersion: p.nhapVersion, vatTuVersion: p.vatTuVersion }, nd);
  return { ban: kq.ban, anhChup: kq.anhChup };
}
// Giá vốn kính theo đơn đặt kính đã chốt mới nhất (1 dòng ChiPhi tự động mỗi công trình; sửa tay ở Thu chi – GĐ6).
function v3ChiPhiKinhNhapK_(ss, id, anh, n) {
  const ma = id + ':kinh_nhap', cu = dbTim_(ss, 'ChiPhi', ma);
  const td = { congTrinh: id, loai: 'kinh_nhap', ngay: anh.ngay, soTien: anh.dk.coGia ? anh.tong : null, nhaCungCap: anh.nhaCungCap || '', ghiChu: 'Theo đơn đặt kính v' + n, tuDong: true, trangThai: '' };
  if (!cu) return dbThemK_(ss, 'ChiPhi', Object.assign({ id: ma }, td), 'đặt kính v' + n);
  if (!cu.tuDong) return cu; // người dùng đã sửa tay ở Thu chi: không ghi đè
  return dbGhiK_(ss, 'ChiPhi', ma, td, {}, 'đặt kính v' + n).banGhi;
}

/** Một bản đã chốt (để in lại y nguyên). p = { id }. Thợ: như v3DocChungTu_. */
function v3DocBanChot_(p, nd) {
  const ss = v3Ss_(), r = dbTim_(ss, 'ChungTu', String(p.id || ''));
  if (!r || !Number(r.phienBan)) throw Error('Không thấy bản chốt ' + p.id + '.');
  const ct = dbTim_(ss, 'CongTrinh', r.congTrinh);
  if (!ct || ct.trangThai === 'da_xoa') throw Error('Công trình của bản chốt này đã bị xóa.');
  if (nd && nd.vaiTro === 'tho') {
    v3ChanThoNgoai_(ss, nd, r.congTrinh);
    if (!DomChungTu.thoXem(r.loai)) throw Error('Thợ không xem được ' + (DomChungTu.LOAI[r.loai] || 'chứng từ này').toLowerCase() + ' (có giá). Nhờ nhân viên nếu cần.');
    return Object.assign(v3MetaBan_(r), { tong: null, anhChup: DomChungTu.anhChoTho(DomChungTu.nangCapAnh(r.anhChup)) });
  }
  return Object.assign(v3MetaBan_(r), { anhChup: DomChungTu.nangCapAnh(r.anhChup) });
}
