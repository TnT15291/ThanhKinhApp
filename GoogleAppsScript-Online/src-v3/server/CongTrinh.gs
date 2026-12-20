/**
 * THÀNH KÍNH V3 — công trình (GĐ2): dữ liệu khởi động cho màn Công trình, chi tiết, tạo, sửa thông tin, xóa/khôi phục.
 */
const V3_BANG_DS = ['CongTrinh', 'Buoc', 'ThanhToan', 'DanhMuc', 'NguoiDung'];
// Cột gửi xuống trình duyệt cho màn danh sách (bớt cột để nhẹ). taoLuc: để biết bước mới thêm (apDungTu) có áp cho công trình không.
const V3_COT_DS = {
  CongTrinh: ['id', 'tenKhach', 'sdt', 'diaChi', 'loaiKinh', 'loaiSap', 'mauSonNgoai', 'ngayDat', 'ngayLap', 'luuY', 'linkDrive', 'trangThai', 'giaTri', 'suCo', 'buocHienTai', 'version', 'taoLuc', 'capNhatLuc', 'capNhatBoi', 'mauKeo'],
  Buoc: ['id', 'congTrinh', 'buoc', 'ngay', 'nguoi', 'trangThai', 'ghiChu', 'version'],
  ThanhToan: ['id', 'congTrinh', 'ngay', 'soTien', 'buoc', 'hinhThuc', 'trangThai']
};
function v3Gon_(o, cot) { const x = {}; cot.forEach(c => { if (o[c] !== undefined && o[c] !== '' && o[c] !== null) x[c] = o[c]; }); return x; }

// Danh mục gom theo loại: { buoc: [{ma, ten, thuTu, thuTien, an}], tho: [...], trang_thai: [...], loai_kinh: [...] … }
function v3DanhMucTuDong_(rows) {
  const out = {};
  rows.forEach(r => {
    if (!r.loai) return;
    const o = { ma: r.ma, ten: r.ten, thuTu: r.thuTu, thuTien: !!r.thuTien, giaMacDinh: r.giaMacDinh, an: !!r.an };
    // Cột thêm ở GĐ8 (chỉ gửi khi có): lich = nhóm trên Lịch thi công; apDungTu = bước mới chỉ áp cho công trình tạo từ ngày này; donVi của phụ kiện.
    ['lich', 'apDungTu', 'donVi', 'sdt', 'nhaCungCap', 'ghiChu'].forEach(k => { if (r[k]) o[k] = r[k]; });
    (out[r.loai] = out[r.loai] || []).push(o);
  });
  Object.keys(out).forEach(k => out[k].sort((a, b) => (Number(a.thuTu) || 0) - (Number(b.thuTu) || 0)));
  return out;
}

/**
 * Danh sách người cho ô chọn "Người phụ trách" (danhMuc.tho, GĐ8 — KE-HOACH 7.1): mọi người trong Cài đặt → Người
 * (bảng NguoiDung, có tên, chưa ẩn, trừ vai trò Xem), rồi thêm tên thợ cũ ở DanhMuc loai "tho" chưa ẩn (trùng tên thì bỏ).
 * Mỗi mục: { ma, ten, vaiTro, thuTu }. Không gửi email xuống trình duyệt.
 */
function v3DsNguoiChon_(nguoiDung, dmTho) {
  const out = [], daCo = new Set();
  nguoiDung.filter(r => !r.an && String(r.tenTho || '').trim() && r.vaiTro !== 'xem')
    .sort((a, b) => (Number(a.thuTu) || 999) - (Number(b.thuTu) || 999) || String(a.tenTho).localeCompare(String(b.tenTho), 'vi'))
    .forEach(r => { const ten = String(r.tenTho).trim(), f = DomChung.fold(ten); if (daCo.has(f)) return; daCo.add(f); out.push({ ma: 'nd:' + f, ten, vaiTro: r.vaiTro || '', thuTu: out.length + 1 }); }); // mã theo tên: id của NguoiDung là Gmail, không gửi xuống
  (dmTho || []).filter(t => !t.an && t.ten).forEach(t => { const f = DomChung.fold(t.ten); if (daCo.has(f)) return; daCo.add(f); out.push({ ma: t.ma, ten: t.ten, vaiTro: 'tho', thuTu: out.length + 1 }); });
  return out;
}

/**
 * Dữ liệu cho màn Công trình: CongTrinh + Buoc + ThanhToan + DanhMuc + NguoiDung, đọc gộp và giữ trong bộ đệm theo phiên.
 * p.phien = phiên trình duyệt đang có: trùng thì chỉ trả { khongDoi: true } (không gửi lại cả khối).
 * Thợ (GĐ8): chỉ nhận công trình có bước mình phụ trách, không nhận phiếu thu (v3LocChoTho_).
 * Thợ: phiên có đuôi ":tho:<tên>", nên đổi vai trò / tên (kể cả sửa thẳng trong file) thì không dùng lại bản đang giữ trên máy.
 * Vai trò bị ẩn tên khách: phiên có đuôi ":an", nên bật/tắt trong Cài đặt thì trình duyệt thay luôn bản đang giữ trên máy.
 */
function v3KhoiDong_(p, nd) {
  const phien = dbPhien_(); // đọc phiên TRƯỚC dữ liệu: có lần ghi chen giữa thì phiên đã đổi, bản đệm này không bị dùng lại
  const anTen = !!(nd && nd.anTen), laTho = !!nd && nd.vaiTro === 'tho';
  const phienGui = phien + (laTho ? ':tho:' + DomChung.fold(nd.tenTho) : '') + (anTen ? ':an' : '');
  if (p && p.phien && String(p.phien) === phienGui) return { phien: phienGui, khongDoi: true };
  const khoa = 'v3:ds:' + phien;
  let ds = dbDemLay_(khoa);
  if (!ds) {
    const d = dbDocNhieu_(v3Ss_(), V3_BANG_DS);
    const conCT = new Set(d.CongTrinh.map(c => c.id));
    const dm = v3DanhMucTuDong_(d.DanhMuc);
    dm.tho = v3DsNguoiChon_(d.NguoiDung || [], dm.tho);
    ds = {
      congTrinh: d.CongTrinh.map(o => v3Gon_(o, V3_COT_DS.CongTrinh)),
      buoc: d.Buoc.filter(b => conCT.has(b.congTrinh)).map(o => v3Gon_(o, V3_COT_DS.Buoc)),
      thanhToan: d.ThanhToan.filter(t => conCT.has(t.congTrinh)).map(o => v3Gon_(o, V3_COT_DS.ThanhToan)),
      danhMuc: dm,
      thongBao: v3DocThongBao_(v3CauHinhDoc_(v3Ss_())) // GĐ10: thông báo chung trên màn Hôm nay
    };
    dbDemDat_(khoa, ds, 600);
  }
  if (laTho) ds = v3LocChoTho_(ds, nd.tenTho);
  return Object.assign({ phien: phienGui, luc: new Date().toISOString(), anTenKhach: anTen }, ds);
}

// Thợ chỉ thấy công trình có ít nhất một bước mình phụ trách (YC-091). Không có tiền.
function v3LocChoTho_(ds, ten) {
  const cua = new Set(ds.buoc.filter(b => DomTienDo.laNguoi(b.nguoi, ten)).map(b => b.congTrinh));
  return Object.assign({}, ds, {
    congTrinh: ds.congTrinh.filter(c => cua.has(c.id)).map(c => { const x = Object.assign({}, c); delete x.giaTri; return x; }),
    // Giá mặc định trong danh mục (loại kính, phụ kiện: giá bán; vật tư: giá vốn): không gửi cho thợ.
    danhMuc: Object.keys(ds.danhMuc).reduce((o, k) => { o[k] = ds.danhMuc[k].map(x => { const y = Object.assign({}, x); delete y.giaMacDinh; return y; }); return o; }, {}),
    buoc: ds.buoc.filter(b => cua.has(b.congTrinh)),
    thanhToan: []
  });
}
// Dòng CongTrinh gửi xuống trình duyệt. Thợ: không có giá trị công trình (= báo giá đã chốt). Lệnh nào thợ gọi được mà trả công trình thì dùng hàm này.
function v3CtGui_(ct, nd) {
  const x = dbSach_(ct);
  if (x && nd && nd.vaiTro === 'tho') delete x.giaTri;
  return x;
}
// Thợ mở một công trình không được giao (link gửi nhầm, gõ tay ?ct=) → chặn. Dùng ở docSoDo, docChungTu, docBanChot, tài liệu.
function v3ChanThoNgoai_(ss, nd, ctId) {
  if (!nd || nd.vaiTro !== 'tho') return;
  const coViec = dbDocBang_(ss, 'Buoc').some(b => b.congTrinh === ctId && DomTienDo.laNguoi(b.nguoi, nd.tenTho));
  if (!coViec) throw Error('Công trình ' + ctId + ' chưa giao việc cho ' + (nd.tenTho || 'bạn') + '. Thợ chỉ xem được công trình mình phụ trách.');
}

// Một công trình, đọc thẳng từ sheet (không qua bộ đệm) để sửa trên bản mới nhất.
function v3ChiTiet_(p, nd) {
  const ss = v3Ss_(), id = String(p.id || '');
  const ct = dbTim_(ss, 'CongTrinh', id);
  if (!ct || ct.trangThai === 'da_xoa') return { khongThay: true, id, daXoa: !!ct };
  const d = dbDocNhieu_(ss, ['Buoc', 'ThanhToan', 'SoDo']);
  const laTho = !!nd && nd.vaiTro === 'tho';
  if (laTho && !d.Buoc.some(b => b.congTrinh === id && DomTienDo.laNguoi(b.nguoi, nd.tenTho))) return { khongThay: true, id, khongGiao: true };
  const sd = d.SoDo.find(x => x.id === id);
  return {
    congTrinh: v3CtGui_(ct, nd),
    buoc: d.Buoc.filter(b => b.congTrinh === id).map(dbSach_),
    thanhToan: laTho ? [] : d.ThanhToan.filter(t => t.congTrinh === id).map(dbSach_),
    soDo: sd ? { tongTam: sd.tongTam, tongM2: sd.tongM2, soTang: sd.soTang, version: sd.version } : null
  };
}

/**
 * Tên thật để ghi lên bản in / tệp xuất / tin Telegram (màn hình của vai trò bị ẩn không có tên, tệp gửi đi thì phải có).
 * p = { congTrinh: [mã…], ban: mã bản chốt (không bắt buộc: lấy tên đúng như lúc chốt) }. Trả { ten: { mã: tên } }. Thợ: chỉ công trình được giao.
 */
function v3TenKhachIn_(p, nd) {
  const ss = v3Ss_(), can = new Set([].concat(p.congTrinh || []).map(String)), ten = {};
  let cua = null;
  if (nd && nd.vaiTro === 'tho') cua = new Set(dbDocBang_(ss, 'Buoc').filter(b => DomTienDo.laNguoi(b.nguoi, nd.tenTho)).map(b => b.congTrinh));
  dbDocBang_(ss, 'CongTrinh').forEach(c => { if (can.has(c.id) && c.trangThai !== 'da_xoa' && (!cua || cua.has(c.id))) ten[c.id] = c.tenKhach || ''; });
  const b = p.ban ? dbTim_(ss, 'ChungTu', String(p.ban)) : null;
  const tt = b && Number(b.phienBan) && b.anhChup && b.anhChup.thongTin;
  if (tt && ten[b.congTrinh] !== undefined) ten[b.congTrinh] = tt.tenKhach || ten[b.congTrinh];
  return { ten };
}

const V3_TRUONG_SUA_CT = ['tenKhach', 'sdt', 'diaChi', 'loaiKinh', 'loaiSap', 'mauSonNgoai', 'ngayDat', 'ngayLap', 'luuY', 'linkDrive'];
function v3SachThongTin_(o, coKeo) {
  const vao = {};
  V3_TRUONG_SUA_CT.concat(coKeo ? ['mauKeo'] : []).forEach(k => { if (o && o[k] !== undefined) vao[k] = o[k]; });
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
function v3SuaCongTrinh_(p, nd) {
  const td = v3SachThongTin_(p.thayDoi || {});
  if (nd && nd.anTen && td.tenKhach !== undefined) {
    // Không thấy tên thì không sửa được tên (tránh ghi đè mù). Phiếu Sheets cũ còn ghi đúng tên đang có thì bỏ qua ô đó.
    const cu = dbTim_(v3Ss_(), 'CongTrinh', String(p.id)), doi = cu && td.tenKhach !== cu.tenKhach;
    if (doi) throw Error('Tên khách đang ẩn với vai trò ' + V3_TEN_VAI_TRO[nd.vaiTro] + ' nên không sửa được. Nhờ quản trị sửa.');
    delete td.tenKhach;
    if (cu && !Object.keys(td).length) return { banGhi: dbSach_(cu), gop: false, khongDoi: true };
  }
  if (!Object.keys(td).length) throw Error('Không có gì để lưu.');
  const goc = {};
  Object.keys(td).forEach(k => { if (p.goc && p.goc[k] !== undefined) goc[k] = p.goc[k]; });
  v3KeoTheoSap_(v3Ss_(), String(p.id), td);
  const r = dbGhi_(v3Ss_(), 'CongTrinh', String(p.id), td, { version: p.version, goc }, 'sửa thông tin');
  return { banGhi: dbSach_(r.banGhi), gop: !!r.gop, khongDoi: !!r.khongDoi };
}

/**
 * Màu keo theo màu sập (17/12/2026): đổi màu sập (hoặc màu sơn ngoài) mà không gửi kèm màu keo → bỏ màu keo riêng, keo lấy màu sập mới.
 * Áp cho Sửa thông tin, phiếu nhập và form thông số. Thêm mauKeo vào td nếu cần; td có mauKeo thì bảo đảm sheet có cột.
 */
function v3KeoTheoSap_(ss, id, td) {
  if (td.mauKeo === undefined && ('loaiSap' in td || 'mauSonNgoai' in td)) DomCongTrinh.keoTheoSap(dbTim_(ss, 'CongTrinh', id), td);
  if (td.mauKeo !== undefined) v3DamBaoCot_(ss, 'CongTrinh', td);
}

/**
 * Form thông số đầu tab Số đo (GĐ13b, 17/12/2026): loại kính, sập, sơn ngoài, bát / kẹp / V inox (trong Lưu ý), màu keo.
 * Thợ được sửa (công trình mình phụ trách), nên chỉ nhận các ô này. p = { id, thayDoi, version, goc } như suaCongTrinh.
 */
const V3_TRUONG_THONG_SO = ['loaiKinh', 'loaiSap', 'mauSonNgoai', 'luuY', 'mauKeo'];
function v3SuaThongSo_(p, nd) {
  const ss = v3Ss_(), id = String(p.id || ''), vao = {};
  V3_TRUONG_THONG_SO.forEach(k => { if (p.thayDoi && p.thayDoi[k] !== undefined) vao[k] = p.thayDoi[k]; });
  if (!Object.keys(vao).length) throw Error('Không có gì để lưu.');
  v3ChanThoNgoai_(ss, nd, id);
  const td = v3SachThongTin_(vao, true), goc = {};
  Object.keys(td).forEach(k => { if (p.goc && p.goc[k] !== undefined) goc[k] = p.goc[k]; });
  v3KeoTheoSap_(ss, id, td);
  const r = dbGhi_(ss, 'CongTrinh', id, td, { version: p.version, goc }, 'sửa thông số');
  return { banGhi: v3CtGui_(r.banGhi, nd), gop: !!r.gop, khongDoi: !!r.khongDoi };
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
