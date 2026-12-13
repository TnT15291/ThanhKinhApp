/**
 * THÀNH KÍNH V3 — vật tư và cắt sập (GĐ7). Bảng VatTu (DU-LIEU.md): một dòng mỗi công trình, id = mã công trình.
 *   xacNhan  : lựa chọn ở mục "Cần xác nhận" (thay cột E của sheet Kiểm Tra Vật Tư).
 *   donVatTu : phần đơn sửa tay — đầu đơn, tồn / SL đặt / giá / NCC của dòng tự tính, dòng tự thêm (thay sheet Đơn Đặt Vật Tư).
 *   ketQua   : bản tóm tắt lần chốt gần nhất (DomVatTu.tomTat, có lanChot) để in lại và so khác biệt; tinhLuc: lúc chốt.
 * Lưu bằng thao tác (DomVatTu.apDung) trên bản mới nhất trong khóa: hai người sửa khác ô thì gộp, cùng ô thì báo.
 * Chốt: tính lại từ số đo + lựa chọn MỚI NHẤT, ghi ChiPhi "vat_tu" tự động (tuDong) theo tổng tiền đơn (GĐ6).
 * Thợ xem được (sơ đồ cắt để làm) nhưng không thấy giá (YC-091).
 */
const V3_VT_TOI_DA_OP = 300;

function v3VtTuDong_(r) {
  return {
    vt: DomVatTu.chuanVT({ xacNhan: r && r.xacNhan, don: r && r.donVatTu }),
    version: r ? r.version : 0, ketQua: r && r.ketQua && !r.ketQua._loiJson ? r.ketQua : null, tinhLuc: r ? r.tinhLuc || '' : '',
    capNhatLuc: r ? r.capNhatLuc || '' : '', capNhatBoi: r ? r.capNhatBoi || '' : ''
  };
}
// Bỏ giá khỏi dữ liệu gửi cho Thợ.
function v3VtAnGia_(o) {
  const bo = d => { delete d.gia; delete d.tien; };
  Object.keys(o.vt.don.dong).forEach(k => bo(o.vt.don.dong[k]));
  o.vt.don.them.forEach(bo);
  if (o.ketQua) { (o.ketQua.don || []).forEach(bo); delete o.ketQua.tongTien; }
  o.anGia = true;
  return o;
}

/** p = { congTrinh }. Trả { id, congTrinh, congTy, truMacDinh, vt, version, ketQua, tinhLuc }. */
function v3DocVatTu_(p, nd) {
  const ss = v3Ss_(), id = String(p.congTrinh || '');
  const ct = dbTim_(ss, 'CongTrinh', id);
  if (!ct || ct.trangThai === 'da_xoa') return { khongThay: true, id };
  const out = Object.assign({ id, congTrinh: v3CtGui_(ct, nd), congTy: v3CongTy_(ss), truMacDinh: v3TruMacDinh_(ss) }, v3VtTuDong_(dbTim_(ss, 'VatTu', id)));
  return nd && nd.vaiTro === 'tho' ? v3VtAnGia_(out) : out;
}

/** p = { congTrinh, ops: [...] }. Trả { vt, version, xungDot, loi, capNhatLuc }. */
function v3LuuVatTu_(p) {
  const ss = v3Ss_(), id = String(p.congTrinh || '');
  const ops = Array.isArray(p.ops) ? p.ops : [];
  if (!ops.length) throw Error('Không có gì để lưu.');
  if (ops.length > V3_VT_TOI_DA_OP) throw Error('Một lần lưu tối đa ' + V3_VT_TOI_DA_OP + ' thay đổi.');
  return dbGiaoDich_(() => {
    const ct = dbTim_(ss, 'CongTrinh', id);
    if (!ct || ct.trangThai === 'da_xoa') throw Error('Không thấy công trình ' + id + ' (có thể đã bị xóa).');
    const r = dbTim_(ss, 'VatTu', id);
    const kq = DomVatTu.apDung(r ? { xacNhan: r.xacNhan, don: r.donVatTu } : null, ops);
    if (!kq.daAp) {
      if (kq.loi.length && !kq.xungDot.length) throw Error(kq.loi.join(' '));
      return { vt: kq.vt, version: r ? r.version : 0, xungDot: kq.xungDot, loi: kq.loi, capNhatLuc: r ? r.capNhatLuc : '', khongDoi: true };
    }
    const du = { xacNhan: kq.vt.xacNhan, donVatTu: kq.vt.don };
    let moi;
    if (!r) moi = dbThemK_(ss, 'VatTu', Object.assign({ id }, du), 'vật tư');
    else moi = dbGhiK_(ss, 'VatTu', id, du, { nhatKy: { sau: { ops: ops.slice(0, 20), soOps: ops.length } } }, 'vật tư').banGhi;
    return { vt: kq.vt, version: moi.version, xungDot: kq.xungDot, loi: kq.loi, capNhatLuc: moi.capNhatLuc };
  });
}

/**
 * Chốt đơn vật tư. p = { congTrinh, soDoVersion, version } (version của số đo và của dòng VatTu người dùng đang thấy).
 * Ai đó vừa sửa (version khác) → lỗi ma 'DA_DOI', không chốt. Trả { ketQua, version, tinhLuc, chiPhi }.
 */
function v3ChotVatTu_(p) {
  const ss = v3Ss_(), id = String(p.congTrinh || '');
  return dbGiaoDich_(() => {
    const ct = dbTim_(ss, 'CongTrinh', id);
    if (!ct || ct.trangThai === 'da_xoa') throw Error('Không thấy công trình ' + id + ' (có thể đã bị xóa).');
    const sdRow = dbTim_(ss, 'SoDo', id), r = dbTim_(ss, 'VatTu', id);
    const daDoi = ten => { const e = Error(ten + ' vừa được người khác sửa. Xem lại rồi chốt lại.'); e.ma = 'DA_DOI'; return e; };
    if (p.soDoVersion !== undefined && p.soDoVersion !== null && Number(p.soDoVersion) !== Number(sdRow ? sdRow.version : 0)) throw daDoi('Số đo');
    if (p.version !== undefined && p.version !== null && Number(p.version) !== Number(r ? r.version : 0)) throw daDoi('Vật tư');
    const vt = DomVatTu.chuanVT(r ? { xacNhan: r.xacNhan, don: r.donVatTu } : null);
    const kq = DomVatTu.tatCa({ congTrinh: ct, soDo: sdRow ? sdRow.json : null, truMacDinh: v3TruMacDinh_(ss), vt, vatTuMD: v3DmCua_(ss, 'vat_tu') });
    if (!kq.q.kinh.length) throw Error('Chưa có số đo kính để tính vật tư.');
    const cu = r && r.ketQua && !r.ketQua._loiJson ? r.ketQua : null;
    const lan = ((cu && Number(cu.lanChot)) || 0) + 1, luc = dbBay_();
    const ketQua = DomVatTu.tomTat(kq, { lanChot: lan, luc, boi: v3Email_(), soDoVersion: sdRow ? sdRow.version : 0, ngay: kq.don.dau.ngay || DomChung.isoTuNgay(new Date()) });
    const du = { ketQua, tinhLuc: luc };
    const ghiChu = 'chốt đơn vật tư lần ' + lan + (kq.chinhThuc ? '' : ' (dự thảo)');
    const moi = r ? dbGhiK_(ss, 'VatTu', id, du, { nhatKy: { sau: { lanChot: lan, tong: ketQua.tong, tongTien: ketQua.tongTien, chinhThuc: kq.chinhThuc } } }, ghiChu).banGhi
      : dbThemK_(ss, 'VatTu', Object.assign({ id, xacNhan: vt.xacNhan, donVatTu: vt.don }, du), ghiChu);
    const cp = v3ChiPhiVatTuK_(ss, id, ketQua, lan);
    return { ketQua, version: moi.version, tinhLuc: luc, chiPhi: cp ? dbSach_(cp) : null };
  });
}
// Giá vốn vật tư theo lần chốt mới nhất: 1 dòng ChiPhi tự động mỗi công trình. Dòng đã sửa tay ở Thu chi (tuDong = sai) không bị ghi đè.
function v3ChiPhiVatTuK_(ss, id, ketQua, lan) {
  const ma = id + ':vat_tu', cu = dbTim_(ss, 'ChiPhi', ma);
  const ncc = String((ketQua.dau && ketQua.dau.ncc) || '').split(/[,;\n]/).map(s => s.trim()).filter(Boolean);
  const td = { congTrinh: id, loai: 'vat_tu', ngay: ketQua.ngay, soTien: ketQua.tongTien === null || ketQua.tongTien === undefined ? null : ketQua.tongTien,
    nhaCungCap: ncc.join(', ').slice(0, 120), ghiChu: 'Theo đơn vật tư lần ' + lan + (ketQua.chinhThuc ? '' : ' (dự thảo)'), tuDong: true, trangThai: '' };
  if (!cu) return dbThemK_(ss, 'ChiPhi', Object.assign({ id: ma }, td), 'đơn vật tư lần ' + lan);
  if (!cu.tuDong) return cu;
  return dbGhiK_(ss, 'ChiPhi', ma, td, {}, 'đơn vật tư lần ' + lan).banGhi;
}
