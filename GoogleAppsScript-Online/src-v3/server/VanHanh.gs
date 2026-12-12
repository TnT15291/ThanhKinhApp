/**
 * THÀNH KÍNH V3 — GĐ10 · chạy song song & chuyển hẳn (GD10.md):
 *   - Nhân bản công trình (YC-008 "Tạo mới từ đơn cũ").
 *   - Góp ý / báo lỗi trong thời gian chạy thử (bảng GopY; tự tạo bảng khi chưa có).
 *   - Thông báo chung trên màn Hôm nay (CauHinh "thongBao").
 *   - Kiểm tra dữ liệu cho quản trị (đọc tất cả bảng, DomVanHanh.kiemTra).
 */

// ---------- Nhân bản ----------
/**
 * p = { id: công trình gốc, thongTin: {tenKhach, sdt, diaChi, … sửa trước khi tạo}, chepSoDo, chepBaoGia }.
 * Công trình mới: mã mới, trạng thái đang làm, chưa có bước nào, chưa có tiền; nguon 'nhan_ban', fileCuId = mã gốc.
 */
function v3NhanBanCongTrinh_(p, nd) {
  const ss = v3Ss_(), goc = String(p.id || '');
  const ct = dbTim_(ss, 'CongTrinh', goc);
  if (!ct || ct.trangThai === 'da_xoa') throw Error('Không thấy công trình ' + goc + ' (có thể đã bị xóa).');
  const sd = dbTim_(ss, 'SoDo', goc);
  let dc = null;
  if (p.chepBaoGia) {
    const rows = v3CTCuaCongTrinh_(ss, goc).filter(r => r.loai === 'bao_gia');
    const nhap = rows.find(r => !Number(r.phienBan)), chot = v3BanMoiNhat_(rows).bao_gia;
    dc = nhap && nhap.dieuChinh ? nhap.dieuChinh : chot ? chot.dieuChinh : null;
  }
  // Người không thấy tên khách để trống ô tên = giữ tên của đơn gốc.
  const ttVao = Object.assign({}, p.thongTin || {});
  if (nd && nd.anTen && !String(ttVao.tenKhach || '').trim()) delete ttVao.tenKhach;
  const nb = DomVanHanh.nhanBan(ct, { soDo: sd ? sd.json : null, dcBaoGia: dc, chepSoDo: !!p.chepSoDo, chepBaoGia: !!p.chepBaoGia, thongTin: ttVao });
  const tt = v3SachThongTin_(nb.thongTin);
  if (!tt.tenKhach) throw Error('Cần tên khách hàng.');
  const t = DomSoDo.tinh(nb.soDo, { truMacDinh: v3TruMacDinh_(ss) });
  const ghiChu = 'nhân bản từ ' + goc;
  return dbGiaoDich_(() => {
    const id = dbMaCongTrinhK_(ss);
    const td = DomTienDo.tomTat(v3DanhMucTuDong_(dbDocBang_(ss, 'DanhMuc')).buoc || [], []);
    const moi = dbThemK_(ss, 'CongTrinh', Object.assign({}, tt, { id, trangThai: 'dang_lam', buocHienTai: td.hienTai, suCo: false, nguon: 'nhan_ban', fileCuId: goc }), ghiChu);
    dbThemK_(ss, 'SoDo', { id, json: nb.soDo, tongTam: t.tongTam, tongM2: t.tongM2, soTang: t.soTang }, ghiChu);
    if (nb.dieuChinh) dbThemK_(ss, 'ChungTu', { id: DomChungTu.idNhap(id, 'bao_gia'), congTrinh: id, loai: 'bao_gia', phienBan: 0, dieuChinh: nb.dieuChinh }, ghiChu);
    return { id, congTrinh: dbSach_(moi), tongTam: t.tongTam, chepSoDo: nb.coSoDo, chepBaoGia: !!nb.dieuChinh };
  });
}

// ---------- Góp ý / báo lỗi ----------
function v3BangGopY_(ss) {
  if (!ss.getSheetByName('GopY')) v3DamBaoBang_(ss, 'GopY');
}
// p = { loai: 'loi'|'gop_y'|'hoi', noiDung, man }. Ai có quyền sửa file Dữ liệu (thợ trở lên) đều gửi được.
function v3GuiGopY_(p, nd) {
  const kt = DomVanHanh.kiemTraGopY(p);
  if (!kt.ok) { const e = Error(kt.loi.noiDung); e.ma = 'DU_LIEU'; throw e; }
  const ss = v3Ss_();
  return dbGiaoDich_(() => {
    v3BangGopY_(ss);
    const r = dbThemK_(ss, 'GopY', Object.assign({}, kt.sach, { nguoi: (nd && nd.tenTho) || '', trangThai: 'moi', traLoi: '' }), 'góp ý');
    return { gopY: v3GopYGui_(r) };
  });
}
const v3GopYGui_ = r => ({ id: r.id, loai: r.loai, noiDung: r.noiDung, man: r.man, nguoi: r.nguoi || '', trangThai: r.trangThai || 'moi', traLoi: r.traLoi || '',
  taoLuc: r.taoLuc, taoBoi: r.taoBoi, capNhatLuc: r.capNhatLuc, capNhatBoi: r.capNhatBoi, version: r.version });
// Quản trị: tất cả. Người khác: góp ý của chính mình (xem trả lời).
function v3DsGopY_(p, nd) {
  const ss = v3Ss_();
  if (!ss.getSheetByName('GopY')) return { ds: [] };
  const toi = v3Email_(), qt = nd && nd.vaiTro === 'quan_tri';
  const ds = dbDocBang_(ss, 'GopY').filter(r => qt || String(r.taoBoi).toLowerCase() === toi).map(v3GopYGui_)
    .sort((a, b) => String(b.taoLuc).localeCompare(String(a.taoLuc)));
  return { ds: ds.slice(0, 300) };
}
// p = { id, trangThai, traLoi, version }.
function v3SuaGopY_(p) {
  const kt = DomVanHanh.kiemTraXuLyGopY(p);
  if (!kt.ok) throw Error(kt.loi.trangThai);
  const r = dbGhi_(v3Ss_(), 'GopY', String(p.id || ''), kt.sach, { version: p.version, goc: p.goc || {} }, 'xử lý góp ý');
  return { gopY: v3GopYGui_(r.banGhi) };
}

// ---------- Thông báo chung ----------
function v3DocThongBao_(ch) {
  const v = ch.thongBao;
  try { const o = typeof v === 'string' && v ? JSON.parse(v) : v; return o && o.noiDung ? o : null; } catch (e) { return null; }
}
// p = { noiDung, den }. Trống = tắt thông báo.
function v3LuuThongBao_(p) {
  const kt = DomVanHanh.sachThongBao(p);
  if (!kt.ok) throw Error(kt.loi.den);
  const ss = v3Ss_(), tb = kt.sach ? Object.assign({}, kt.sach, { boi: v3Email_(), luc: new Date().toISOString() }) : '';
  v3Khoa_(() => {
    v3CauHinhGhi_(ss, 'thongBao', tb, 'Thông báo chung trên màn Hôm nay (GĐ10)');
    dbNhatKyK_(ss, 'CauHinh', 'thongBao', 'sua', null, tb || null, tb ? 'đặt thông báo chung' : 'tắt thông báo chung');
    dbDaGhi_('CauHinh');
  }, 30000);
  return { thongBao: tb || null };
}

// ---------- Kiểm tra dữ liệu ----------
const V3_BANG_KIEM_TRA = ['CongTrinh', 'SoDo', 'Buoc', 'ThanhToan', 'ChiPhi', 'ChungTu', 'VatTu', 'DanhMuc', 'NguoiDung', 'CauHinh', 'GopY', 'TaiLieu'];
function v3KiemTraDuLieu_() {
  const ss = v3Ss_(), bang = {}, cotCan = {};
  const co = V3_BANG_KIEM_TRA.filter(t => !!ss.getSheetByName(t));
  V3_BANG_KIEM_TRA.forEach(t => { cotCan[t] = v3Cot_(t); });
  // Đọc từng bảng bằng SpreadsheetApp để biết cả tên cột (dbDocNhieu_ không trả cột). Dữ liệu lớn nhất ~ vài nghìn dòng.
  co.forEach(t => {
    const b = dbBang_(ss, t);
    bang[t] = { cot: b.cot.filter(Boolean), dong: t === 'CauHinh' ? [] : dbDocBang_(ss, t, { caDaXoa: true }).map(dbSach_) };
  });
  const nk = ss.getSheetByName('NhatKy');
  if (nk) bang.NhatKy = { cot: v3Cot_('NhatKy'), dong: { length: Math.max(nk.getLastRow() - 1, 0) } }; // chỉ đếm, không đọc
  const sl = v3ThongTinSaoLuu_(ss);
  const kq = DomVanHanh.kiemTra({ bang, cotCan, saoLuu: { ds: sl.ds, tuDong: sl.tuDong, loi: sl.loi }, homNay: DomChung.isoTuNgay(new Date()) });
  kq.luc = new Date().toISOString();
  kq.phienBan = V3.phienBan;
  return kq;
}
