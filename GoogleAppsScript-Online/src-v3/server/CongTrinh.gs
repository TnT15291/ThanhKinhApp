/**
 * THÀNH KÍNH V3 — công trình (GĐ2): dữ liệu khởi động cho màn Công trình, chi tiết, tạo, sửa thông tin, xóa/khôi phục.
 */
const V3_BANG_DS = ['CongTrinh', 'Buoc', 'ThanhToan', 'DanhMuc'];
// Cột gửi xuống trình duyệt cho màn danh sách (bớt cột để nhẹ).
const V3_COT_DS = {
  CongTrinh: ['id', 'tenKhach', 'sdt', 'diaChi', 'loaiKinh', 'loaiSap', 'mauSonNgoai', 'ngayDat', 'ngayLap', 'luuY', 'linkDrive', 'trangThai', 'giaTri', 'suCo', 'buocHienTai', 'version', 'capNhatLuc', 'capNhatBoi'],
  Buoc: ['id', 'congTrinh', 'buoc', 'ngay', 'nguoi', 'trangThai', 'ghiChu', 'version'],
  ThanhToan: ['id', 'congTrinh', 'ngay', 'soTien', 'buoc', 'hinhThuc', 'trangThai']
};
function v3Gon_(o, cot) { const x = {}; cot.forEach(c => { if (o[c] !== undefined && o[c] !== '' && o[c] !== null) x[c] = o[c]; }); return x; }

// Danh mục gom theo loại: { buoc: [{ma, ten, thuTu, thuTien, an}], tho: [...], trang_thai: [...], loai_kinh: [...] … }
function v3DanhMucTuDong_(rows) {
  const out = {};
  rows.forEach(r => {
    if (!r.loai) return;
    (out[r.loai] = out[r.loai] || []).push({ ma: r.ma, ten: r.ten, thuTu: r.thuTu, thuTien: !!r.thuTien, giaMacDinh: r.giaMacDinh, an: !!r.an });
  });
  Object.keys(out).forEach(k => out[k].sort((a, b) => (Number(a.thuTu) || 0) - (Number(b.thuTu) || 0)));
  return out;
}

/**
 * Dữ liệu cho màn Công trình: CongTrinh + Buoc + ThanhToan + DanhMuc, đọc gộp và giữ trong bộ đệm theo phiên.
 * p.phien = phiên trình duyệt đang có: trùng thì chỉ trả { khongDoi: true } (không gửi lại cả khối).
 */
function v3KhoiDong_(p) {
  const phien = dbPhien_(); // đọc phiên TRƯỚC dữ liệu: có lần ghi chen giữa thì phiên đã đổi, bản đệm này không bị dùng lại
  if (p && p.phien && String(p.phien) === phien) return { phien, khongDoi: true };
  const khoa = 'v3:ds:' + phien;
  let ds = dbDemLay_(khoa);
  if (!ds) {
    const d = dbDocNhieu_(v3Ss_(), V3_BANG_DS);
    const conCT = new Set(d.CongTrinh.map(c => c.id));
    ds = {
      congTrinh: d.CongTrinh.map(o => v3Gon_(o, V3_COT_DS.CongTrinh)),
      buoc: d.Buoc.filter(b => conCT.has(b.congTrinh)).map(o => v3Gon_(o, V3_COT_DS.Buoc)),
      thanhToan: d.ThanhToan.filter(t => conCT.has(t.congTrinh)).map(o => v3Gon_(o, V3_COT_DS.ThanhToan)),
      danhMuc: v3DanhMucTuDong_(d.DanhMuc)
    };
    dbDemDat_(khoa, ds, 600);
  }
  return Object.assign({ phien, luc: new Date().toISOString() }, ds);
}

// Một công trình, đọc thẳng từ sheet (không qua bộ đệm) để sửa trên bản mới nhất.
function v3ChiTiet_(p) {
  const ss = v3Ss_(), id = String(p.id || '');
  const ct = dbTim_(ss, 'CongTrinh', id);
  if (!ct || ct.trangThai === 'da_xoa') return { khongThay: true, id, daXoa: !!ct };
  const d = dbDocNhieu_(ss, ['Buoc', 'ThanhToan', 'SoDo']);
  const sd = d.SoDo.find(x => x.id === id);
  return {
    congTrinh: dbSach_(ct),
    buoc: d.Buoc.filter(b => b.congTrinh === id).map(dbSach_),
    thanhToan: d.ThanhToan.filter(t => t.congTrinh === id).map(dbSach_),
    soDo: sd ? { tongTam: sd.tongTam, tongM2: sd.tongM2, soTang: sd.soTang, version: sd.version } : null
  };
}

const V3_TRUONG_SUA_CT = ['tenKhach', 'sdt', 'diaChi', 'loaiKinh', 'loaiSap', 'mauSonNgoai', 'ngayDat', 'ngayLap', 'luuY', 'linkDrive'];
function v3SachThongTin_(o) {
  const vao = {};
  V3_TRUONG_SUA_CT.forEach(k => { if (o && o[k] !== undefined) vao[k] = o[k]; });
  const kt = DomCongTrinh.kiemTra(vao);
  if (!kt.ok) { const e = Error(Object.keys(kt.loi).map(k => DomCongTrinh.TEN_TRUONG[k] + ': ' + kt.loi[k]).join(' ')); e.ma = 'DU_LIEU'; e.chiTiet = kt.loi; throw e; }
  return kt.sach;
}

/**
 * Tạo công trình. p = { thongTin: {tenKhach, sdt, …}, henDo: 'yyyy-mm-dd' (không bắt buộc), nguoiDo: tên thợ }.
 * Có hẹn đo: bước 1 "Nhận đơn, hẹn ngày đi đo" ghi Đã xong hôm nay, bước 2 "Đi đo" ghi ngày hẹn + người đi đo.
 */
function v3TaoCongTrinh_(p, nd) {
  const ss = v3Ss_(), tt = v3SachThongTin_(p.thongTin || {});
  if (!tt.tenKhach) throw Error('Cần tên khách hàng.');
  const henDo = p.henDo ? DomChung.isoNgay(p.henDo) : '';
  if (p.henDo && !henDo) throw Error('Ngày hẹn đo không hợp lệ.');
  const homNay = DomChung.isoTuNgay(new Date());
  return dbGiaoDich_(() => {
    const id = dbMaCongTrinhK_(ss);
    const buoc = [];
    if (henDo) {
      buoc.push({ id: id + ':b01', congTrinh: id, buoc: 'b01', ngay: homNay, nguoi: (nd && nd.tenTho) || '', trangThai: 'Đã xong' });
      buoc.push({ id: id + ':b02', congTrinh: id, buoc: 'b02', ngay: henDo, nguoi: String(p.nguoiDo || '').trim(), trangThai: 'Chưa làm' });
    }
    const td = DomTienDo.tomTat(v3DanhMucTuDong_(dbDocBang_(ss, 'DanhMuc')).buoc || [], buoc);
    const ct = dbThemK_(ss, 'CongTrinh', Object.assign({}, tt, { id, trangThai: 'dang_lam', buocHienTai: td.hienTai, suCo: false }), 'tạo công trình');
    dbThemK_(ss, 'SoDo', { id, json: DomSoDo.rong(), tongTam: 0, tongM2: 0, soTang: 0 }, 'tạo công trình');
    const daLuu = buoc.map(b => dbSach_(dbThemK_(ss, 'Buoc', b, 'tạo công trình')));
    return { id, congTrinh: dbSach_(ct), buoc: daLuu };
  });
}

// Sửa thông tin. p = { id, thayDoi: {…}, version, goc: {…} } → { banGhi, gop }.
function v3SuaCongTrinh_(p) {
  const td = v3SachThongTin_(p.thayDoi || {});
  if (!Object.keys(td).length) throw Error('Không có gì để lưu.');
  const goc = {};
  Object.keys(td).forEach(k => { if (p.goc && p.goc[k] !== undefined) goc[k] = p.goc[k]; });
  const r = dbGhi_(v3Ss_(), 'CongTrinh', String(p.id), td, { version: p.version, goc }, 'sửa thông tin');
  return { banGhi: dbSach_(r.banGhi), gop: !!r.gop, khongDoi: !!r.khongDoi };
}

// Xóa mềm / khôi phục (hoàn tác "Tạo công trình" cũng dùng xóa).
function v3XoaCongTrinh_(p) {
  const r = dbXoa_(v3Ss_(), 'CongTrinh', String(p.id), { version: p.version, goc: { trangThai: p.trangThaiCu || 'dang_lam' } }, p.lyDo || 'xóa');
  return { banGhi: dbSach_(r.banGhi) };
}
function v3KhoiPhucCongTrinh_(p) {
  const r = dbGhi_(v3Ss_(), 'CongTrinh', String(p.id), { trangThai: p.trangThai || 'dang_lam' }, { version: p.version, goc: { trangThai: 'da_xoa' } }, 'khôi phục');
  return { banGhi: dbSach_(r.banGhi) };
}
