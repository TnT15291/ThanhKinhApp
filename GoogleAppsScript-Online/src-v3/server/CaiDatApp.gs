/**
 * THÀNH KÍNH V3 — Cài đặt trên web (GĐ8, KE-HOACH 4.2 và 7.1). Mọi lệnh ở đây cần quyền Quản trị (V3_API).
 *  - Người dùng: Gmail, tên, vai trò, ẩn. Lưu xong tự chia sẻ file Dữ liệu / Mẫu in / thư mục Hồ sơ / Sao lưu đúng quyền vai trò.
 *  - Danh mục (loại kính + giá mặc định, phụ kiện + giá, loại sập, màu sơn, nhà cung cấp, trạng thái thêm), nhập từ file khách cũ.
 *  - Quy trình bước: thêm, đổi tên, thu tiền, nhóm lịch, ẩn, sắp xếp. Mã bước không đổi; bước mới chỉ áp cho công trình tạo từ hôm nay.
 *  - Thông tin công ty trên bản in, mức trừ mặc định, nhóm Telegram (token lưu ở Script Properties, không ở sheet).
 */

// ---------- Đọc ----------
function v3DmDayDu_(rows) {
  const out = {};
  rows.forEach(r => {
    if (!r.loai) return;
    (out[r.loai] = out[r.loai] || []).push({ ma: r.ma, ten: r.ten, thuTu: r.thuTu, giaMacDinh: r.giaMacDinh, thuTien: !!r.thuTien, an: !!r.an,
      lich: r.lich || '', apDungTu: r.apDungTu || '', donVi: r.donVi || '', sdt: r.sdt || '', nhaCungCap: r.nhaCungCap || '', ghiChu: r.ghiChu || '', version: r.version });
  });
  Object.keys(out).forEach(k => out[k].sort((a, b) => (Number(a.thuTu) || 0) - (Number(b.thuTu) || 0)));
  return out;
}
function v3DsNguoiDay_(ss) {
  return dbDocBang_(ss, 'NguoiDung').map(r => ({ id: r.id, email: r.email || '', tenTho: r.tenTho || '', vaiTro: r.vaiTro || '', an: !!r.an,
    sdt: r.sdt || '', thuTu: r.thuTu, chiaSe: r.chiaSe || '', version: r.version, capNhatLuc: r.capNhatLuc || '', capNhatBoi: r.capNhatBoi || '' }));
}

function v3DocCaiDat_() {
  const ss = v3Ss_();
  return {
    toi: v3Email_(),
    nguoi: v3DsNguoiDay_(ss),
    danhMuc: v3DmDayDu_(dbDocBang_(ss, 'DanhMuc')),
    congTy: v3CongTy_(ss),
    truMacDinh: v3TruMacDinh_(ss),
    anTen: DomAnTen.chuan(v3CauHinhDoc_(ss).anTenKhach),
    telegram: v3TgXem_(v3TgDoc_()),
    saoLuu: v3ThongTinSaoLuu_(ss),
    thuMucTong: v3ThongTinThuMucTong_(ss),
    khoAnh: v3ThongTinKho_(),
    lich: { macDinh: DomLich.MAC_DINH }
  };
}

// ---------- Người dùng + chia sẻ quyền ----------
/**
 * p = { id (trống = thêm mới), du: { email, tenTho, vaiTro, an, sdt }, version, goc }.
 * Trả { nguoi, chiaSe: { ok, cau, dong: [...] } }. Lỗi chia sẻ (vd tài khoản không phải Google) không chặn việc lưu.
 */
function v3LuuNguoi_(p) {
  const ss = v3Ss_(), id = p.id ? String(p.id) : null;
  const ds0 = v3DsNguoiDay_(ss);
  const cu0 = id ? ds0.find(x => x.id === id) : null;
  if (id && !cu0) throw Error('Không thấy người này (có thể vừa bị xóa khỏi bảng). Tải lại Cài đặt.');
  const kt = DomCaiDat.kiemTraNguoi(Object.assign({}, cu0 || {}, p.du || {}), ds0, id);
  if (!kt.ok) { const e = Error(Object.keys(kt.loi).map(k => kt.loi[k]).join(' ')); e.ma = 'DU_LIEU'; e.chiTiet = kt.loi; throw e; }
  const loiQT = DomCaiDat.kiemTraQuanTri(ds0, id, kt.sach, v3Email_());
  if (loiQT) throw Error(loiQT);

  // Chia sẻ trước khi ghi (Drive chậm, không giữ khóa lúc đó). Gmail đổi → gỡ quyền Gmail cũ.
  const cs = [];
  if (cu0 && cu0.email && cu0.email !== kt.sach.email) cs.push(v3ChiaSe_(ss, cu0.email, null, true));
  if (kt.sach.email) cs.push(v3ChiaSe_(ss, kt.sach.email, kt.sach.vaiTro, kt.sach.an));
  const chiaSe = v3GopChiaSe_(cs);

  const moi = dbGiaoDich_(() => {
    if (!id) {
      const ghi = Object.assign({}, kt.sach, { chiaSe: chiaSe.ghi });
      ghi.id = kt.sach.email || ('ND-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10));
      if (dbHangCuaId_(dbBang_(ss, 'NguoiDung'), ghi.id)) throw Error('Gmail ' + ghi.id + ' đã có trong bảng (có thể đang ẩn). Tìm và bỏ ẩn người đó.');
      ghi.thuTu = ds0.length + 1;
      return dbThemK_(ss, 'NguoiDung', ghi, 'thêm người');
    }
    const goc = {};
    Object.keys(kt.sach).forEach(k => { if (p.goc && p.goc[k] !== undefined) goc[k] = p.goc[k]; });
    return dbGhiK_(ss, 'NguoiDung', id, kt.sach, { version: p.version, goc }, kt.sach.an && !cu0.an ? 'ngừng dùng' : 'sửa người').banGhi;
  });
  if (id) v3GhiChiaSe_(ss, moi.id, chiaSe.ghi); // trạng thái chia sẻ ghi riêng, không vào phần so xung đột
  return { nguoi: v3DsNguoiDay_(ss).find(x => x.id === moi.id), chiaSe };
}

// Chia sẻ lại quyền cho một người (nút "Chia sẻ lại" khi lần trước lỗi).
function v3ChiaSeLai_(p) {
  const ss = v3Ss_(), x = v3DsNguoiDay_(ss).find(n => n.id === String(p.id || ''));
  if (!x) throw Error('Không thấy người này.');
  if (!x.email) throw Error('Người này chưa có Gmail nên không cần chia sẻ.');
  const chiaSe = v3GopChiaSe_([v3ChiaSe_(ss, x.email, x.vaiTro, x.an)]);
  v3GhiChiaSe_(ss, x.id, chiaSe.ghi);
  return { chiaSe, nguoi: Object.assign({}, x, { chiaSe: chiaSe.ghi }) };
}
// Ghi riêng ô chiaSe (trạng thái, không phải dữ liệu nghiệp vụ: không tăng version, không ghi nhật ký).
function v3GhiChiaSe_(ss, id, s) {
  dbGiaoDich_(() => { const b = dbBang_(ss, 'NguoiDung'), hang = dbHangCuaId_(b, id); if (hang && b.viTri.chiaSe !== undefined) b.sh.getRange(hang, b.viTri.chiaSe + 1).setValue(s); dbDaGhi_('NguoiDung'); });
}

const V3_MUC_CHIA_SE = [['duLieu', 'File Dữ liệu'], ['mauIn', 'Mẫu in'], ['hoSo', 'Thư mục Hồ sơ'], ['saoLuu', 'Thư mục Sao lưu'], ['tong', 'Thư mục tổng']];
/**
 * Đặt quyền của email trên 4 mục Drive theo vai trò (DomCaiDat.quyenFile). an = true: gỡ hết.
 * Trả { email, dong: [{ muc, ten, muon, truoc, viec: [...], loi }] }. Không ném lỗi.
 */
function v3ChiaSe_(ss, email, vaiTro, an) {
  const out = { email, dong: [] };
  if (typeof DriveApp === 'undefined') { out.dong.push({ muc: '', ten: 'Drive', loi: 'Không dùng được Google Drive ở đây.' }); return out; }
  const ch = v3CauHinhDoc_(ss), muon = DomCaiDat.quyenFile(vaiTro, an);
  muon.tong = muon.hoSo; // GĐ13f: thư mục tổng (Cài đặt) chứa thư mục công trình, quyền như Hồ sơ V3
  const lay = {
    duLieu: () => DriveApp.getFileById(ss.getId()),
    mauIn: () => (ch.mauInId ? DriveApp.getFileById(String(ch.mauInId)) : null),
    hoSo: () => (ch.thuMucHoSoId ? DriveApp.getFolderById(String(ch.thuMucHoSoId)) : null),
    saoLuu: () => (ch.thuMucSaoLuuId ? DriveApp.getFolderById(String(ch.thuMucSaoLuuId)) : null),
    tong: () => (ch.thuMucTongId ? DriveApp.getFolderById(String(ch.thuMucTongId)) : null)
  };
  V3_MUC_CHIA_SE.forEach(([muc, ten]) => {
    if (muc === 'tong' && !ch.thuMucTongId) return; // chưa đặt thư mục tổng: không có mục này
    const d = { muc, ten, muon: muon[muc], truoc: null, viec: [], loi: '' };
    try {
      const item = lay[muc]();
      if (!item) { if (muon[muc]) d.loi = 'Chưa có (chạy menu 1. Cài đặt).'; out.dong.push(d); return; }
      d.truoc = v3QuyenHienTai_(item, email);
      d.viec = DomCaiDat.viecChiaSe(d.truoc, muon[muc]);
      d.viec.forEach(v => {
        if (v === 'bo_sua') item.removeEditor(email);
        else if (v === 'bo_xem') item.removeViewer(email);
        else if (v === 'them_sua') item.addEditor(email);
        else if (v === 'them_xem') item.addViewer(email);
      });
    } catch (e) { d.loi = v3Loi_(e); }
    out.dong.push(d);
  });
  return out;
}
function v3QuyenHienTai_(item, email) {
  const e = String(email).toLowerCase(), co = list => (list || []).some(u => String(u.getEmail()).toLowerCase() === e);
  const chu = item.getOwner && item.getOwner();
  if (chu && String(chu.getEmail()).toLowerCase() === e) return 'chu';
  if (co(item.getEditors())) return 'sua';
  if (co(item.getViewers())) return 'xem';
  return null;
}
// Gộp kết quả chia sẻ thành câu cho người dùng + chuỗi ngắn ghi vào cột chiaSe.
function v3GopChiaSe_(ds) {
  const TEN = { sua: 'Sửa', xem: 'Xem', chu: 'Chủ', null: 'không' };
  const loi = [], phan = [];
  ds.forEach(r => r.dong.forEach(d => {
    if (d.loi) loi.push(d.ten + ': ' + d.loi);
    else if (d.muc) phan.push(d.ten + ' ' + (d.truoc === 'chu' ? 'chủ' : TEN[d.muon] || 'không') + (d.viec.length ? ' (vừa đổi)' : ''));
  }));
  const luc = DomChung.isoTuNgay(new Date());
  const ghi = (loi.length ? 'LỖI ' : 'OK ') + luc + ': ' + (loi.length ? loi.join('; ') : phan.join(' · '));
  const cau = loi.length ? 'Chưa chia sẻ được: ' + loi.join('; ')
    : phan.length ? 'Đã chia sẻ: ' + phan.join(' · ')
    : !ds.length ? 'Không có Gmail nên không chia sẻ file.'
    : 'Chưa có file nào để chia sẻ (chạy menu THÀNH KÍNH V3 → 1. Cài đặt).';
  return { ok: !loi.length, cau, ghi: ghi.slice(0, 1000) };
}

// ---------- Ẩn tên khách theo vai trò ----------
/** p = { vaiTro: 'tho'|'nhan_vien'|'xem', an }. Trả { anTen: {tho, nhan_vien, xem} }. Người đang mở app nhận ở lần tải dữ liệu kế tiếp. */
function v3LuuAnTen_(p) {
  const vai = DomAnTen.VAI.find(v => v[0] === String(p.vaiTro || ''));
  if (!vai) throw Error('Chỉ ẩn tên khách được với vai trò Thợ, Nhân viên, Xem.');
  const ss = v3Ss_();
  return dbGiaoDich_(() => {
    const truoc = DomAnTen.chuan(v3CauHinhDoc_(ss).anTenKhach), moi = Object.assign({}, truoc, { [vai[0]]: p.an === true });
    if (truoc[vai[0]] !== moi[vai[0]]) {
      v3CauHinhGhi_(ss, 'anTenKhach', moi, 'Ẩn tên khách hàng theo vai trò');
      dbNhatKyK_(ss, 'CauHinh', 'anTenKhach', 'sua', truoc, moi, (moi[vai[0]] ? 'ẩn' : 'hiện') + ' tên khách với ' + vai[1]);
      dbDaGhi_('CauHinh');
    }
    try { CacheService.getScriptCache().remove('v3:anten'); } catch (e) { /* tự hết hạn sau 5 phút */ }
    return { anTen: moi };
  });
}

// ---------- Danh mục ----------
function v3DmCua_(ss, loai) { return (v3DmDayDu_(dbDocBang_(ss, 'DanhMuc'))[loai]) || []; }
function v3KiemLoai_(loai) {
  if (loai !== 'buoc' && !DomCaiDat.LOAI[loai]) throw Error('Không có loại danh mục "' + loai + '".');
  return loai;
}
function v3LoiDuLieu_(kt) { const e = Error(Object.keys(kt.loi).map(k => kt.loi[k]).join(' ')); e.ma = 'DU_LIEU'; e.chiTiet = kt.loi; return e; }

// Bảng chưa có cột mới (DanhMuc: sdt, nhaCungCap, ghiChu – câu 12; ChiPhi: nguoiChi, buoc): tự thêm vào cuối (như menu Cài đặt), không cần chạy lại menu.
function v3DamBaoCot_(ss, ten, sach) {
  const b = dbBang_(ss, ten);
  const thieu = v3Cot_(ten).filter(c => b.viTri[c] === undefined);
  if (!thieu.length || !Object.keys(sach || {}).some(k => thieu.indexOf(k) >= 0)) return;
  const cuoi = b.cot.length; // chỉ thêm tên cột vào cuối hàng 1, không đổi chỗ cột cũ (như v3DamBaoBang_)
  // Cột A:Z đã định dạng chữ từ menu Cài đặt (giữ số 0 đầu của SĐT); DanhMuc có 23 cột, ChiPhi 16 cột nên cột mới vẫn trong A:Z.
  b.sh.getRange(1, cuoi + 1, 1, thieu.length).setValues([thieu]).setFontWeight('bold').setBackground('#E3F2EF');
}

/**
 * p = { loai, ma (trống = thêm), du: { ten, giaMacDinh, donVi, an, sdt, ghiChu, nhaCungCap }, version, goc }. Trả { muc }.
 * Vật tư cố định (SAP, KEO…: DomCaiDat.VAT_TU_CO_DINH) chưa có dòng thì lần lưu đầu tạo dòng với đúng mã đó.
 */
function v3LuuDanhMuc_(p) {
  const ss = v3Ss_(), loai = v3KiemLoai_(String(p.loai || ''));
  if (loai === 'buoc') return v3LuuBuoc_(p);
  return dbGiaoDich_(() => {
    const ds = v3DmCua_(ss, loai), ma = p.ma ? String(p.ma) : null;
    const taoCoDinh = !!ma && loai === 'vat_tu' && DomCaiDat.laVatTuCoDinh(ma) && !ds.some(x => x.ma === ma);
    if (ma && !taoCoDinh && !ds.some(x => x.ma === ma)) throw Error('Không thấy mục này. Tải lại Cài đặt.');
    const kt = DomCaiDat.kiemTraMuc(loai, Object.assign({}, ma ? ds.find(x => x.ma === ma) : {}, p.du || {}), ds, ma);
    if (!kt.ok) throw v3LoiDuLieu_(kt);
    v3DamBaoCot_(ss, 'DanhMuc', kt.sach);
    if (taoCoDinh) {
      dbThemK_(ss, 'DanhMuc', Object.assign({ id: loai + ':' + ma, loai, ma, thuTu: DomCaiDat.VAT_TU_CO_DINH.findIndex(v => v[0] === ma) + 1 }, kt.sach), 'thêm ' + loai);
      return { muc: v3DmCua_(ss, loai).find(x => x.ma === ma) };
    }
    if (!ma) {
      const m = DomCaiDat.maMoi(loai, ds);
      dbThemK_(ss, 'DanhMuc', Object.assign({ id: loai + ':' + m, loai, ma: m, thuTu: ds.length + 1 }, kt.sach), 'thêm ' + loai);
      return { muc: v3DmCua_(ss, loai).find(x => x.ma === m) };
    }
    const goc = {};
    Object.keys(kt.sach).forEach(k => { if (p.goc && p.goc[k] !== undefined) goc[k] = p.goc[k]; });
    dbGhiK_(ss, 'DanhMuc', loai + ':' + ma, kt.sach, { version: p.version, goc }, 'sửa ' + loai);
    return { muc: v3DmCua_(ss, loai).find(x => x.ma === ma) };
  });
}

/**
 * Thêm nhiều mục một lần (dán nhiều dòng, hoặc chọn từ gợi ý nhập file cũ). p = { loai, muc: [{ ten, giaMacDinh, donVi }], capNhatGia }.
 * Mục trùng tên: capNhatGia = true thì cập nhật giá (khi khác), không thì bỏ qua. Trả { them, capNhat, boQua: [{ten, ly}] }.
 */
function v3ThemNhieuDanhMuc_(p) {
  const ss = v3Ss_(), loai = v3KiemLoai_(String(p.loai || ''));
  if (loai === 'buoc') throw Error('Bước quy trình thêm từng bước một.');
  const vao = Array.isArray(p.muc) ? p.muc.slice(0, 200) : [];
  if (!vao.length) throw Error('Không có mục nào để thêm.');
  return dbGiaoDich_(() => {
    const ds = v3DmCua_(ss, loai), kq = { them: 0, capNhat: 0, boQua: [] };
    vao.forEach(o => {
      const cu = ds.find(x => DomChung.fold(x.ten) === DomChung.fold(o && o.ten));
      if (cu) {
        const g = DomCaiDat.docGia(o.giaMacDinh);
        if (p.capNhatGia && DomCaiDat.LOAI[loai].gia && g !== null && g !== cu.giaMacDinh) {
          dbGhiK_(ss, 'DanhMuc', loai + ':' + cu.ma, { giaMacDinh: g }, {}, 'cập nhật giá');
          cu.giaMacDinh = g; kq.capNhat++;
        } else kq.boQua.push({ ten: cu.ten, ly: 'đã có' });
        return;
      }
      const kt = DomCaiDat.kiemTraMuc(loai, o, ds, null);
      if (!kt.ok) { kq.boQua.push({ ten: String((o && o.ten) || '(trống)'), ly: Object.keys(kt.loi).map(k => kt.loi[k]).join(' ') }); return; }
      v3DamBaoCot_(ss, 'DanhMuc', kt.sach);
      const m = DomCaiDat.maMoi(loai, ds);
      dbThemK_(ss, 'DanhMuc', Object.assign({ id: loai + ':' + m, loai, ma: m, thuTu: ds.length + 1 }, kt.sach), 'thêm ' + loai);
      ds.push(Object.assign({ ma: m, thuTu: ds.length + 1 }, kt.sach));
      kq.them++;
    });
    return kq;
  });
}

/** Sắp xếp danh mục hoặc quy trình. p = { loai, thuTu: [mã theo thứ tự mới] }. Đổi thứ tự bước thì tính lại bước hiện tại mọi công trình. */
function v3SapXepDanhMuc_(p) {
  const ss = v3Ss_(), loai = v3KiemLoai_(String(p.loai || ''));
  return dbGiaoDich_(() => {
    const doi = DomCaiDat.datThuTu(v3DmCua_(ss, loai), Array.isArray(p.thuTu) ? p.thuTu.map(String) : []);
    doi.forEach(d => dbGhiK_(ss, 'DanhMuc', loai + ':' + d.ma, { thuTu: d.thuTu }, {}, 'sắp xếp'));
    const tinhLai = loai === 'buoc' && doi.length ? v3TinhLaiTienDoK_(ss) : 0;
    return { soDoi: doi.length, tinhLai };
  });
}

// ---------- Quy trình bước ----------
/**
 * p = { ma (trống = thêm bước cuối), du: { ten, thuTien, lich, an }, version, goc }.
 * Bước mới: mã kế tiếp (b12…), apDungTu = hôm nay. Ẩn / hiện bước: tính lại bước hiện tại của mọi công trình.
 */
function v3LuuBuoc_(p) {
  const ss = v3Ss_();
  return dbGiaoDich_(() => {
    const ds = v3DmCua_(ss, 'buoc'), ma = p.ma ? String(p.ma) : null, cu = ma ? ds.find(x => x.ma === ma) : null;
    if (ma && !cu) throw Error('Không thấy bước ' + ma + '. Tải lại Cài đặt.');
    const kt = DomCaiDat.kiemTraBuoc(p.du || {}, ds, ma);
    if (!kt.ok) throw v3LoiDuLieu_(kt);
    let tinhLai = 0;
    if (!ma) {
      const m = DomCaiDat.maMoi('buoc', ds);
      dbThemK_(ss, 'DanhMuc', Object.assign({ id: 'buoc:' + m, loai: 'buoc', ma: m, thuTu: ds.length + 1, apDungTu: DomChung.isoTuNgay(new Date()) }, kt.sach), 'thêm bước');
      return { muc: v3DmCua_(ss, 'buoc').find(x => x.ma === m), tinhLai };
    }
    const goc = {};
    Object.keys(kt.sach).forEach(k => { if (p.goc && p.goc[k] !== undefined) goc[k] = p.goc[k]; });
    dbGhiK_(ss, 'DanhMuc', 'buoc:' + ma, kt.sach, { version: p.version, goc }, kt.sach.an !== undefined && kt.sach.an !== cu.an ? (kt.sach.an ? 'ẩn bước' : 'hiện bước') : 'sửa bước');
    if (kt.sach.an !== undefined && kt.sach.an !== cu.an) tinhLai = v3TinhLaiTienDoK_(ss);
    return { muc: v3DmCua_(ss, 'buoc').find(x => x.ma === ma), tinhLai };
  });
}

// Tính lại CongTrinh.buocHienTai + suCo của mọi công trình sau khi đổi quy trình (gọi trong khóa). Trả số công trình đổi.
function v3TinhLaiTienDoK_(ss) {
  const dm = v3DanhMucTuDong_(dbDocBang_(ss, 'DanhMuc')), dsBuoc = dm.buoc || [];
  const theoCT = new Map();
  dbDocBang_(ss, 'Buoc').forEach(b => { if (!theoCT.has(b.congTrinh)) theoCT.set(b.congTrinh, []); theoCT.get(b.congTrinh).push(b); });
  let n = 0;
  dbDocBang_(ss, 'CongTrinh').forEach(ct => {
    const td = DomTienDo.tomTat(dsBuoc, theoCT.get(ct.id) || [], ct);
    if (Number(ct.buocHienTai) === td.hienTai && !!ct.suCo === td.suCo) return;
    dbGhiK_(ss, 'CongTrinh', ct.id, { buocHienTai: td.hienTai, suCo: td.suCo }, {}, 'tính lại tiến độ (đổi quy trình)');
    n++;
  });
  return n;
}

// ---------- Công ty, mức trừ ----------
function v3LuuCongTy_(p) {
  const ss = v3Ss_(), kt = DomCaiDat.kiemTraCongTy(p.du || {});
  if (!kt.ok) throw v3LoiDuLieu_(kt);
  return dbGiaoDich_(() => {
    const truoc = v3CongTy_(ss);
    v3CauHinhGhi_(ss, 'congTy', kt.sach, 'Đầu trang bản in');
    dbNhatKyK_(ss, 'CauHinh', 'congTy', 'sua', truoc, kt.sach, 'thông tin công ty');
    dbDaGhi_('CauHinh');
    return { congTy: v3CongTy_(ss) };
  });
}
function v3LuuTruMacDinh_(p) {
  const r = DomChung.so(p.rong), c = DomChung.so(p.cao);
  if (r === null || c === null || r < 0 || c < 0 || r > 100 || c > 100) throw Error('Mức trừ là số mm từ 0 đến 100.');
  const ss = v3Ss_();
  return dbGiaoDich_(() => {
    const truoc = v3TruMacDinh_(ss), moi = { rong: r, cao: c };
    v3CauHinhGhi_(ss, 'truMacDinh', moi, 'Mức trừ mặc định (mm) cho kính lọt khung');
    dbNhatKyK_(ss, 'CauHinh', 'truMacDinh', 'sua', truoc, moi, 'mức trừ mặc định');
    dbDaGhi_('CauHinh');
    return { truMacDinh: v3TruMacDinh_(ss) };
  });
}

// ---------- Telegram (giữ cách V2: nhiều nhóm, một nhóm mặc định) ----------
// Lưu ở Script Properties chứ không ở sheet CauHinh: mọi nhân viên có quyền Sửa file Dữ liệu, để token trong sheet là lộ.
const V3_TG_KHOA = 'V3_TELEGRAM';
function v3TgDoc_() {
  let c = null;
  try { c = JSON.parse(PropertiesService.getScriptProperties().getProperty(V3_TG_KHOA) || 'null'); } catch (e) { c = null; }
  c = c && typeof c === 'object' ? c : {};
  const nhom = Array.isArray(c.nhom) ? c.nhom.filter(n => n && n.id && n.chatId && n.token) : [];
  // theoLoai = { bao_gia: <id nhóm> … }: nhóm chọn sẵn khi gửi từng loại giấy (như V2). Loại không có ở đây dùng nhóm mặc định.
  const theoLoai = {}, tl = c.theoLoai && typeof c.theoLoai === 'object' ? c.theoLoai : {};
  V3_LOAI_CHUNG_TU.forEach(l => { if (nhom.some(n => n.id === tl[l])) theoLoai[l] = tl[l]; });
  return { nhom, macDinh: nhom.some(n => n.id === c.macDinh) ? c.macDinh : (nhom[0] ? nhom[0].id : ''), theoLoai };
}
function v3TgGhi_(c) { PropertiesService.getScriptProperties().setProperty(V3_TG_KHOA, JSON.stringify(c)); }
// Bản gửi xuống trình duyệt: token che.
function v3TgXem_(c) { return { nhom: c.nhom.map(n => ({ id: n.id, ten: n.ten, chatId: n.chatId, token: DomCaiDat.cheToken(n.token) })), macDinh: c.macDinh, theoLoai: c.theoLoai }; }

/** p = { id (trống = thêm), du: { ten, chatId, token (trống khi sửa = giữ token cũ) } }. */
function v3LuuNhomTG_(p) {
  return v3Khoa_(() => {
    const c = v3TgDoc_(), id = p.id ? String(p.id) : null, cu = id ? c.nhom.find(n => n.id === id) : null;
    if (id && !cu) throw Error('Không thấy nhóm này.');
    const kt = DomCaiDat.kiemTraNhomTG(Object.assign({ ten: cu && cu.ten, chatId: cu && cu.chatId }, p.du || {}), c.nhom, id, !!cu);
    if (!kt.ok) throw v3LoiDuLieu_(kt);
    if (!cu && c.nhom.length >= 10) throw Error('Tối đa 10 nhóm.');
    const g = cu || { id: 'tg' + Date.now().toString(36) };
    Object.assign(g, { ten: kt.sach.ten, chatId: kt.sach.chatId, token: kt.sach.token || g.token });
    if (!cu) c.nhom.push(g);
    if (!c.macDinh) c.macDinh = g.id;
    v3TgGhi_(c);
    v3TgNhatKy_('lưu nhóm ' + g.ten + ' (' + g.chatId + '), token ' + DomCaiDat.cheToken(g.token));
    return { telegram: v3TgXem_(c) };
  });
}
function v3XoaNhomTG_(p) {
  return v3Khoa_(() => {
    const c = v3TgDoc_(), i = c.nhom.findIndex(n => n.id === String(p.id || ''));
    if (i < 0) throw Error('Không thấy nhóm này.');
    const ten = c.nhom[i].ten;
    c.nhom.splice(i, 1);
    if (c.macDinh === p.id) c.macDinh = c.nhom[0] ? c.nhom[0].id : '';
    Object.keys(c.theoLoai).forEach(l => { if (c.theoLoai[l] === String(p.id)) delete c.theoLoai[l]; }); // giấy đang trỏ tới nhóm này về nhóm mặc định
    v3TgGhi_(c);
    v3TgNhatKy_('xóa nhóm ' + ten);
    return { telegram: v3TgXem_(c) };
  });
}
function v3MacDinhTG_(p) {
  return v3Khoa_(() => {
    const c = v3TgDoc_();
    if (!c.nhom.some(n => n.id === String(p.id || ''))) throw Error('Không thấy nhóm này.');
    c.macDinh = String(p.id);
    v3TgGhi_(c);
    return { telegram: v3TgXem_(c) };
  });
}
/** Nhóm chọn sẵn cho một loại giấy. p = { loai, id ('' = dùng nhóm mặc định) }. */
function v3LoaiTG_(p) {
  return v3Khoa_(() => {
    const c = v3TgDoc_(), loai = v3LoaiCT_(p.loai), id = String(p.id || ''), g = c.nhom.find(n => n.id === id);
    if (id && !g) throw Error('Không thấy nhóm này.');
    if (id) c.theoLoai[loai] = id; else delete c.theoLoai[loai];
    v3TgGhi_(c);
    v3TgNhatKy_('nhóm nhận ' + DomChungTu.LOAI[loai] + ': ' + (g ? g.ten : 'theo nhóm mặc định'));
    return { telegram: v3TgXem_(c) };
  });
}
// Gửi một tin thử tới nhóm (gửi ra ngoài: trình duyệt đã hỏi xác nhận trước).
function v3ThuTG_(p) {
  const g = v3TgDoc_().nhom.find(n => n.id === String(p.id || ''));
  if (!g) throw Error('Không thấy nhóm này.');
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + g.token + '/sendMessage', {
    method: 'post', muteHttpExceptions: true,
    payload: { chat_id: g.chatId, text: 'Thành Kính V3: tin nhắn thử từ Cài đặt (' + (v3Email_() || 'quản trị') + ').' }
  });
  let j = null;
  try { j = JSON.parse(r.getContentText()); } catch (e) { j = null; }
  if (!j || !j.ok) throw Error('Telegram báo lỗi: ' + ((j && j.description) || ('mã ' + r.getResponseCode())) + '. Kiểm tra bot đã được thêm vào nhóm và chat ID đúng.');
  return { ok: true, nhom: g.ten };
}
function v3TgNhatKy_(cau) { try { dbNhatKyK_(v3Ss_(), 'CauHinh', 'telegram', 'sua', null, null, cau.slice(0, 200)); } catch (e) { /* nhật ký lỗi không chặn */ } }

// ---------- Nhập danh mục từ file khách cũ ----------
const V3_SHEET_BAO_GIA_CU = 'Bảng Chốt Báo Giá Khách Hàng';
const V3_NHAP_TOI_DA = 40;
/**
 * p = { links: chữ dán vào, mỗi dòng một link file khách V2 hoặc link thư mục chứa các file khách }.
 * Chỉ ĐỌC file cũ (không sửa). Trả { file: [{ id, ten, ok, loi, kq }], goiY: DomCaiDat.gopGoiY(…), conLai }.
 */
function v3NhapFileCu_(p) {
  const ss = v3Ss_(), dong = String(p.links || '').split(/[\n\s,]+/).filter(Boolean);
  const ids = [];
  let conLai = 0;
  dong.forEach(s => {
    const id = DomCaiDat.idFile(s);
    if (!id) return;
    if (DomCaiDat.laThuMuc(s)) {
      const it = DriveApp.getFolderById(id).getFilesByType(MimeType.GOOGLE_SHEETS);
      while (it.hasNext()) { const f = it.next(); if (ids.length < V3_NHAP_TOI_DA) ids.push(f.getId()); else conLai++; }
    } else if (ids.length < V3_NHAP_TOI_DA) ids.push(id); else conLai++;
  });
  if (!ids.length) throw Error('Không đọc được link nào. Dán link file Google Sheets của khách cũ (mỗi dòng một link) hoặc link thư mục chứa các file đó.');
  const file = [];
  ids.filter((x, i) => ids.indexOf(x) === i).forEach(id => {
    const f = { id, ten: '', ok: false, loi: '', kq: null };
    try {
      const x = SpreadsheetApp.openById(id);
      f.ten = x.getName();
      const sh = x.getSheetByName(V3_SHEET_BAO_GIA_CU) || x.getSheets().find(s => /bao gia/.test(DomChung.fold(s.getName())));
      if (!sh) throw Error('không có sheet "' + V3_SHEET_BAO_GIA_CU + '"');
      const n = Math.min(Math.max(sh.getLastRow(), 13), 600);
      f.kq = DomCaiDat.docBaoGiaCu(sh.getRange(1, 1, n, 9).getValues());
      f.ok = !!(f.kq.loaiKinh || f.kq.phuKien.length);
      if (!f.ok) f.loi = 'không thấy loại kính hay phụ kiện';
    } catch (e) { f.loi = v3Loi_(e); }
    file.push(f);
  });
  const dm = v3DmDayDu_(dbDocBang_(ss, 'DanhMuc'));
  return { file: file.map(f => ({ id: f.id, ten: f.ten, ok: f.ok, loi: f.loi, loaiKinh: f.kq ? f.kq.loaiKinh : '', donGia: f.kq ? f.kq.donGia : null })),
    goiY: DomCaiDat.gopGoiY(file.filter(f => f.ok).map(f => f.kq), dm), conLai };
}

// ---------- Thư mục tổng trên Drive (GĐ13f, 17/12/2026) ----------
/**
 * Quản trị dán link một thư mục Drive (tự tạo); mỗi công trình mới tạo thư mục con "<tên khách> – <mã>" trong đó.
 * Chưa đặt: dùng thư mục Hồ sơ V3 như cũ. Thư mục công trình đã có (ở Hồ sơ V3) giữ nguyên chỗ cũ.
 */
function v3ThongTinThuMucTong_(ss) {
  const ch = v3CauHinhDoc_(ss), id = String(ch.thuMucTongId || '');
  const out = { id, ten: '', url: '', loi: '', hoSoId: String(ch.thuMucHoSoId || '') };
  if (!id || typeof DriveApp === 'undefined') return out;
  try {
    const f = DriveApp.getFolderById(id);
    out.ten = f.getName(); out.url = DomTaiLieu.urlThuMuc(id);
    if (f.isTrashed()) out.loi = 'Thư mục này đang ở Thùng rác Drive. Lấy lại từ Thùng rác hoặc dán link thư mục khác.';
  } catch (e) { out.loi = 'Không mở được thư mục (đã xóa, hoặc tài khoản này chưa có quyền).'; }
  return out;
}
/**
 * p = { link } (trống = bỏ thư mục tổng, quay về Hồ sơ V3). Kiểm tra mở được và ghi được (tạo thư mục thử rồi bỏ vào thùng rác),
 * lưu CauHinh.thuMucTongId rồi chia sẻ cho mọi người đang dùng theo vai trò (như Hồ sơ V3). Chia sẻ dừng sau ~60 giây
 * (tránh quá giờ), người còn lại bấm "Chia sẻ lại". Trả { thuMucTong, chiaSe: { xong, con, loi: [] } }.
 */
function v3LuuThuMucTong_(p) {
  const ss = v3Ss_(), link = String((p && p.link) || '').trim(), truoc = String(v3CauHinhDoc_(ss).thuMucTongId || '');
  const ghi = (id, cau) => dbGiaoDich_(() => {
    v3CauHinhGhi_(ss, 'thuMucTongId', id, 'Thư mục tổng trên Drive chứa thư mục từng công trình (GĐ13f)');
    dbNhatKyK_(ss, 'CauHinh', 'thuMucTongId', 'sua', truoc || null, id || null, cau);
    dbDaGhi_('CauHinh');
  });
  if (!link) {
    if (truoc) ghi('', 'bỏ thư mục tổng, quay về Hồ sơ V3');
    return { thuMucTong: v3ThongTinThuMucTong_(ss), chiaSe: { xong: 0, con: 0, loi: [] } };
  }
  const id = DomTaiLieu.idThuMuc(link);
  if (!id) throw Error('Đây không phải link thư mục Drive. Mở thư mục trên drive.google.com, chép link trên thanh địa chỉ (có "/folders/…") rồi dán vào.');
  let f;
  try { f = DriveApp.getFolderById(id); f.getName(); } catch (e) { throw Error('Không mở được thư mục này. Kiểm tra link, và tài khoản ' + v3Email_() + ' phải có quyền Sửa thư mục.'); }
  if (f.isTrashed()) throw Error('Thư mục này đang ở Thùng rác Drive.');
  try { f.createFolder('Thành Kính – kiểm tra quyền ghi (xóa được)').setTrashed(true); }
  catch (e) { throw Error('Tài khoản ' + v3Email_() + ' chưa có quyền Sửa thư mục này (chỉ được xem). Nhờ chủ thư mục chia sẻ quyền Sửa rồi thử lại.'); }
  if (id !== truoc) ghi(id, 'đặt thư mục tổng "' + f.getName() + '"');
  // Chia sẻ cho mọi người đang dùng (có Gmail, không bị ẩn), quyền như thư mục Hồ sơ.
  const bd = Date.now(), cs = { xong: 0, con: 0, loi: [] };
  v3DsNguoiDay_(ss).filter(x => x.email && !x.an).forEach(x => {
    if (Date.now() - bd > 60000) { cs.con++; return; }
    const muon = DomCaiDat.quyenFile(x.vaiTro, x.an).hoSo;
    try {
      DomCaiDat.viecChiaSe(v3QuyenHienTai_(f, x.email), muon).forEach(v => {
        if (v === 'bo_sua') f.removeEditor(x.email); else if (v === 'bo_xem') f.removeViewer(x.email);
        else if (v === 'them_sua') f.addEditor(x.email); else if (v === 'them_xem') f.addViewer(x.email);
      });
      cs.xong++;
    } catch (e) { cs.loi.push(x.email + ': ' + v3Loi_(e)); }
  });
  return { thuMucTong: v3ThongTinThuMucTong_(ss), chiaSe: cs };
}
