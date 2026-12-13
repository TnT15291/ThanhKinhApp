/**
 * domain/congNo.js — tiền của một công trình và của cả kỳ.
 * Thay cho Bảng Số Liệu Gốc Z6/AA6/AB6 và sheet Tài chính (Lợi nhuận gộp = Giá trị − Tiền nhập − Chi phí công trình).
 * Quy tắc YC-073: chưa có giá trị (chưa chốt báo giá) thì còn nợ và lợi nhuận là "chưa xác định" (null), khác với 0.
 */
const DomCongNo = (function () {
  'use strict';
  const C = () => DomChung;
  const LOAI_CHI = ['kinh_nhap', 'vat_tu', 'nhan_cong', 'khac'];
  const conHieuLuc = r => r && r.trangThai !== 'da_xoa';

  /**
   * ct: {id, giaTri}; thanhToan, chiPhi: dòng các bảng cùng tên (đã lọc theo công trình hay chưa đều được).
   * Trả { giaTri, daThu, conNo, tatToan, traThua, soPhieu, chiPhi: {kinh_nhap,…}, tongChi, loiNhuanGop }.
   */
  function tinh(ct, thanhToan, chiPhi) {
    const K = C(), id = ct.id;
    const tt = (thanhToan || []).filter(r => conHieuLuc(r) && (!id || r.congTrinh === id));
    const cp = (chiPhi || []).filter(r => conHieuLuc(r) && (!id || r.congTrinh === id));
    const giaTri = K.so(ct.giaTri);
    const daThu = K.lamTron(K.cong(tt.map(r => K.so(r.soTien))));
    const chi = {};
    LOAI_CHI.forEach(l => { chi[l] = 0; });
    cp.forEach(r => { const l = LOAI_CHI.indexOf(r.loai) >= 0 ? r.loai : 'khac'; chi[l] += K.so(r.soTien) || 0; });
    LOAI_CHI.forEach(l => { chi[l] = K.lamTron(chi[l]); });
    const tongChi = LOAI_CHI.reduce((a, l) => a + chi[l], 0);
    const conNo = giaTri === null ? null : K.lamTron(giaTri - daThu);
    return { giaTri, daThu, conNo, tatToan: conNo !== null && conNo <= 0, traThua: conNo !== null && conNo < 0 ? -conNo : 0,
      soPhieu: tt.length, chiPhi: chi, tongChi, loiNhuanGop: giaTri === null ? null : K.lamTron(giaTri - tongChi) };
  }

  // Tiền gắn theo từng bước, cho phiếu thu hoặc khoản chi (thay "Tiền liên quan" của 11 bước). → { b03: 20000000, … , '': không gắn bước }
  function theoBuoc(thanhToan, idCT) {
    const out = {};
    (thanhToan || []).filter(r => conHieuLuc(r) && (!idCT || r.congTrinh === idCT))
      .forEach(r => { const k = r.buoc || ''; out[k] = (out[k] || 0) + (C().so(r.soTien) || 0); });
    return out;
  }

  /**
   * Tổng hợp nhiều công trình trong kỳ [tu, den] (yyyy-mm-dd, bỏ trống = không giới hạn).
   *   daThuTrongKy: phiếu thu có ngày trong kỳ; phaiThu/chuaXacDinh: theo công trình còn hiệu lực (không đã xóa).
   */
  function tongHop(dsCT, thanhToan, chiPhi, tu, den) {
    const K = C(), trongKy = d => { const x = K.isoNgay(d); return (!tu || (x && x >= tu)) && (!den || (x && x <= den)); };
    const ct = dsCT.filter(c => c.trangThai !== 'da_xoa');
    let phaiThu = 0, chuaXacDinh = 0, conNo = 0, soNo = 0, giaTri = 0, tongChi = 0, loiNhuanGop = 0;
    ct.forEach(c => {
      const r = tinh(c, thanhToan, chiPhi);
      if (r.giaTri === null) { chuaXacDinh++; return; }
      giaTri += r.giaTri; tongChi += r.tongChi; loiNhuanGop += r.loiNhuanGop;
      if (r.conNo > 0) { conNo += r.conNo; soNo++; }
    });
    phaiThu = conNo;
    const idSet = new Set(ct.map(c => c.id));
    const daThuTrongKy = K.lamTron(K.cong((thanhToan || []).filter(r => conHieuLuc(r) && idSet.has(r.congTrinh) && trongKy(r.ngay)).map(r => K.so(r.soTien))));
    return { soCongTrinh: ct.length, giaTri, daThuTrongKy, phaiThu, soNo, chuaXacDinh, tongChi, loiNhuanGop };
  }

  // ================= GĐ6: phiếu thu, chi phí, bảng công nợ, sổ thu chi theo kỳ =================
  const TEN_LOAI_CHI = { kinh_nhap: 'Kính nhập', vat_tu: 'Vật tư', nhan_cong: 'Nhân công', khac: 'Chi phí khác' };
  const HINH_THUC = [['tien_mat', 'Tiền mặt'], ['chuyen_khoan', 'Chuyển khoản']];
  const TEN_HINH_THUC = { tien_mat: 'Tiền mặt', chuyen_khoan: 'Chuyển khoản' };

  /**
   * Đọc số tiền người dùng gõ → số nguyên đồng; sai hoặc trống → null.
   * Nhận: 2000000 · 2.000.000 · 2,000,000 · 2tr · 2,5tr · 2.5 triệu · 500k · 500 nghìn · 1 tỷ · "2.000.000 đ".
   */
  const DON_VI = { tr: 1e6, trieu: 1e6, m: 1e6, k: 1e3, nghin: 1e3, ngan: 1e3, ty: 1e9 };
  function docTien(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : null;
    let s = C().fold(v).replace(/\s+/g, '').replace(/(vnd|dong|d)$/, '');
    if (!s) return null;
    const m = /^(-?[\d.,]+)(tr|trieu|m|k|nghin|ngan|ty)?$/.exec(s);
    if (!m) return null;
    s = m[1];
    if (/^-?\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, ''); // 2,000,000 kiểu Excel tiếng Anh
    const n = C().so(s);
    if (n === null) return null;
    return Math.round(n * (m[2] ? DON_VI[m[2]] : 1));
  }

  const chu = (v, toiDa) => String(v === null || v === undefined ? '' : v).replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, toiDa);
  /** Kiểm tra phiếu thu trước khi lưu. dsMaBuoc: mã các bước có trong quy trình. Trả { ok, loi: {trường: câu}, sach }. */
  function sachPhieu(o, dsMaBuoc) {
    o = o || {};
    const loi = {}, s = {};
    s.ngay = C().isoNgay(o.ngay);
    if (!s.ngay) loi.ngay = 'Cần ngày thu (dạng 07/12/2026).';
    s.soTien = docTien(o.soTien);
    if (s.soTien === null || s.soTien <= 0) loi.soTien = 'Số tiền phải lớn hơn 0. Gõ 2000000, 2.000.000 hoặc 2tr.';
    s.buoc = chu(o.buoc, 10);
    if (s.buoc && dsMaBuoc && dsMaBuoc.indexOf(s.buoc) < 0) loi.buoc = 'Không có bước này trong quy trình.';
    s.hinhThuc = TEN_HINH_THUC[o.hinhThuc] ? o.hinhThuc : 'tien_mat';
    s.nguoiThu = chu(o.nguoiThu, 60);
    s.ghiChu = chu(o.ghiChu, 1000);
    return { ok: !Object.keys(loi).length, loi, sach: s };
  }
  /** Kiểm tra một khoản chi. dsMaBuoc như sachPhieu. Trả { ok, loi, sach }. */
  function sachChi(o, dsMaBuoc) {
    o = o || {};
    const loi = {}, s = {};
    s.loai = LOAI_CHI.indexOf(o.loai) >= 0 ? o.loai : '';
    if (!s.loai) loi.loai = 'Chọn loại chi phí.';
    s.ngay = C().isoNgay(o.ngay);
    if (!s.ngay) loi.ngay = 'Cần ngày chi (dạng 07/12/2026).';
    s.soTien = docTien(o.soTien);
    if (s.soTien === null || s.soTien <= 0) loi.soTien = 'Số tiền phải lớn hơn 0. Gõ 2000000, 2.000.000 hoặc 2tr.';
    s.nhaCungCap = chu(o.nhaCungCap, 80);
    // Phiếu Sheets/Excel và trang mở từ bản cũ không gửi ô này: để nguyên, không xóa tên đang có.
    if (o.nguoiChi !== undefined) s.nguoiChi = chu(o.nguoiChi, 60);
    if (o.buoc !== undefined) {
      s.buoc = chu(o.buoc, 10);
      if (s.buoc && dsMaBuoc && dsMaBuoc.indexOf(s.buoc) < 0) loi.buoc = 'Không có bước này trong quy trình.';
    }
    s.ghiChu = chu(o.ghiChu, 1000);
    return { ok: !Object.keys(loi).length, loi, sach: s };
  }

  /**
   * Bảng công nợ: một dòng cho mỗi công trình chưa xóa.
   * du = { congTrinh, thanhToan, chiPhi, buoc, dsBuoc, homNay }.
   * tinhTrang: chua_xac_dinh (chưa có giá trị, YC-073) | con_no | tat_toan | tra_thua.
   * quaHan: số ngày của bước thu tiền chưa xong đã quá hẹn lâu nhất (0 = không), chỉ tính khi còn nợ hoặc chưa xác định.
   */
  function bangCongNo(du) {
    const K = C(), hn = du.homNay || K.isoTuNgay(new Date());
    const ct = (du.congTrinh || []).filter(c => c.trangThai !== 'da_xoa');
    const tt = (du.thanhToan || []).filter(conHieuLuc), cp = (du.chiPhi || []).filter(conHieuLuc);
    const ttTheo = nhom(tt), cpTheo = nhom(cp);
    const viec = typeof DomTienDo !== 'undefined' && du.dsBuoc ? DomTienDo.viec(ct, du.buoc || [], du.dsBuoc, hn) : [];
    const buocThu = new Map();
    viec.forEach(v => {
      if (!v.thuTien || v.loai === 'xong' || !v.ngay) return;
      const cu = buocThu.get(v.congTrinh);
      if (!cu || v.ngay < cu.ngay) buocThu.set(v.congTrinh, { so: v.so, ma: v.ma, ten: v.ten, ngay: v.ngay });
    });
    return ct.map(c => {
      const ds = ttTheo.get(c.id) || [];
      const r = tinh(c, ds, cpTheo.get(c.id) || []);
      const tinhTrang = r.giaTri === null ? 'chua_xac_dinh' : r.conNo > 0 ? 'con_no' : r.conNo < 0 ? 'tra_thua' : 'tat_toan';
      const bt = buocThu.get(c.id) || null;
      const quaHan = bt && bt.ngay < hn && tinhTrang !== 'tat_toan' && tinhTrang !== 'tra_thua' ? soNgay(bt.ngay, hn) : 0;
      const thuCuoi = ds.reduce((m, x) => { const d = K.isoNgay(x.ngay); return d > m ? d : m; }, '');
      return { id: c.id, tenKhach: c.tenKhach || '', diaChi: c.diaChi || '', sdt: c.sdt || '', trangThai: c.trangThai || 'dang_lam',
        giaTri: r.giaTri, daThu: r.daThu, conNo: r.conNo, traThua: r.traThua, chiPhi: r.chiPhi, tongChi: r.tongChi, loiNhuanGop: r.loiNhuanGop,
        soPhieu: r.soPhieu, thuCuoi, tinhTrang, buocThu: bt, quaHan };
    });
  }
  function nhom(ds) { const m = new Map(); ds.forEach(r => { if (!m.has(r.congTrinh)) m.set(r.congTrinh, []); m.get(r.congTrinh).push(r); }); return m; }
  function soNgay(tu, den) { const p = s => { const a = s.split('-').map(Number); return Date.UTC(a[0], a[1] - 1, a[2]); }; return Math.round((p(den) - p(tu)) / 864e5); }

  /**
   * Lọc bảng công nợ. chip = con_no (mặc định: còn nợ) | qua_han | chua_xac_dinh | tat_toan (gồm trả thừa) | tat_ca.
   * q: chữ tìm theo mã, tên, địa chỉ, số điện thoại. YC-083: khách đã tất toán chỉ ẩn khỏi danh sách nợ, vẫn tìm thấy ở "Đã tất toán"/"Tất cả".
   */
  function locCongNo(ds, chip, q) {
    const K = C(), f = K.fold(q), so = String(q || '').replace(/\D/g, '');
    return ds.filter(d => {
      if (chip === 'con_no' && d.tinhTrang !== 'con_no') return false;
      if (chip === 'qua_han' && !(d.quaHan > 0 && d.tinhTrang === 'con_no')) return false;
      if (chip === 'chua_xac_dinh' && d.tinhTrang !== 'chua_xac_dinh') return false;
      if (chip === 'tat_toan' && d.tinhTrang !== 'tat_toan' && d.tinhTrang !== 'tra_thua') return false;
      if (!f) return true;
      const hay = K.fold([d.id, d.tenKhach, d.diaChi].join(' '));
      return f.split(' ').every(w => hay.indexOf(w) >= 0) || (so.length >= 3 && String(d.sdt).replace(/\D/g, '').indexOf(so) >= 0);
    });
  }
  /**
   * Tổng của đúng các dòng đang hiện (như SUBTOTAL khi lọc, YC-074).
   * Giá trị, lãi gộp chỉ cộng công trình đã có giá trị; số công trình chưa xác định đếm riêng, không coi là 0 (YC-073).
   */
  function tongDong(ds) {
    const K = C(), coGia = ds.filter(d => d.giaTri !== null);
    return { soCongTrinh: ds.length, soChuaXacDinh: ds.length - coGia.length,
      giaTri: K.lamTron(K.cong(coGia.map(d => d.giaTri))), daThu: K.lamTron(K.cong(ds.map(d => d.daThu))),
      conNo: K.lamTron(K.cong(ds.map(d => (d.conNo > 0 ? d.conNo : 0)))), soNo: ds.filter(d => d.conNo > 0).length,
      quaHan: K.lamTron(K.cong(ds.map(d => (d.quaHan > 0 && d.conNo > 0 ? d.conNo : 0)))), soQuaHan: ds.filter(d => d.quaHan > 0 && d.conNo > 0).length,
      tongChi: K.lamTron(K.cong(ds.map(d => d.tongChi))), loiNhuanGop: K.lamTron(K.cong(coGia.map(d => d.loiNhuanGop))) };
  }

  /**
   * Phần thu chi một thợ được xem: phiếu thu có mình ở "Người thu", khoản chi có mình ở "Người chi" (so tên không dấu, ô nhiều tên khớp từng tên).
   * "Trả cho" không tính: đó là người nhận tiền. Tài khoản chưa có tên → không có dòng nào.
   */
  function cuaNguoi(du, ten) {
    const la = v => DomTienDo.laNguoi(v, ten);
    return { thanhToan: (du.thanhToan || []).filter(r => conHieuLuc(r) && la(r.nguoiThu)), chiPhi: (du.chiPhi || []).filter(r => conHieuLuc(r) && la(r.nguoiChi)) };
  }

  /** Kỳ báo cáo: ma = thang_nay | thang_truoc | quy_nay | nam_nay | tat_ca. Trả { tu, den } (yyyy-mm-dd, '' = không giới hạn). */
  function ky(ma, homNay) {
    const K = C(), hn = homNay || K.isoTuNgay(new Date()), y = Number(hn.slice(0, 4)), m = Number(hn.slice(5, 7));
    const dau = (yy, mm) => yy + '-' + K.pad2(mm) + '-01';
    const cuoi = (yy, mm) => K.isoCong(mm === 12 ? dau(yy + 1, 1) : dau(yy, mm + 1), -1);
    if (ma === 'thang_nay') return { tu: dau(y, m), den: cuoi(y, m) };
    if (ma === 'thang_truoc') { const yy = m === 1 ? y - 1 : y, mm = m === 1 ? 12 : m - 1; return { tu: dau(yy, mm), den: cuoi(yy, mm) }; }
    if (ma === 'quy_nay') { const q = Math.floor((m - 1) / 3) * 3 + 1; return { tu: dau(y, q), den: cuoi(y, q + 2) }; }
    if (ma === 'nam_nay') return { tu: y + '-01-01', den: y + '-12-31' };
    return { tu: '', den: '' };
  }

  /**
   * Sổ thu chi trong kỳ [tu, den] (YC-071, 072, 075): các phiếu thu và khoản chi có ngày trong kỳ, của công trình chưa xóa.
   * Trả { thu, chi, chenh, soThu, soChi, dong: [{kieu: 'thu'|'chi', id, congTrinh, tenKhach, ngay, soTien, loai, buoc, hinhThuc, nguoi, nguoiChi, ghiChu, tuDong}],
   *       theoThang: [{thang: 'yyyy-mm', thu, chi}], theoLoaiChi: {kinh_nhap,…} }. Dòng xếp ngày mới trước.
   */
  function soKy(du, tu, den) {
    const K = C(), ten = new Map((du.congTrinh || []).filter(c => c.trangThai !== 'da_xoa').map(c => [c.id, c.tenKhach || '']));
    const trong = r => { if (!conHieuLuc(r) || !ten.has(r.congTrinh)) return false; const d = K.isoNgay(r.ngay); return !!d && (!tu || d >= tu) && (!den || d <= den); };
    const dong = [];
    (du.thanhToan || []).filter(trong).forEach(r => dong.push({ kieu: 'thu', id: r.id, congTrinh: r.congTrinh, tenKhach: ten.get(r.congTrinh), ngay: K.isoNgay(r.ngay),
      soTien: K.so(r.soTien) || 0, loai: '', buoc: r.buoc || '', hinhThuc: r.hinhThuc || '', nguoi: r.nguoiThu || '', ghiChu: r.ghiChu || '', tuDong: false }));
    (du.chiPhi || []).filter(trong).forEach(r => dong.push({ kieu: 'chi', id: r.id, congTrinh: r.congTrinh, tenKhach: ten.get(r.congTrinh), ngay: K.isoNgay(r.ngay),
      soTien: K.so(r.soTien) || 0, loai: LOAI_CHI.indexOf(r.loai) >= 0 ? r.loai : 'khac', buoc: r.buoc || '', hinhThuc: '', nguoi: r.nhaCungCap || '', nguoiChi: r.nguoiChi || '', ghiChu: r.ghiChu || '', tuDong: !!r.tuDong }));
    dong.sort((a, b) => b.ngay.localeCompare(a.ngay) || (a.kieu === b.kieu ? 0 : a.kieu === 'thu' ? -1 : 1) || String(a.id).localeCompare(String(b.id)));
    const thang = new Map(), theoLoaiChi = {};
    LOAI_CHI.forEach(l => { theoLoaiChi[l] = 0; });
    dong.forEach(d => {
      const k = d.ngay.slice(0, 7);
      if (!thang.has(k)) thang.set(k, { thang: k, thu: 0, chi: 0 });
      thang.get(k)[d.kieu] += d.soTien;
      if (d.kieu === 'chi') theoLoaiChi[d.loai] += d.soTien;
    });
    const thu = K.lamTron(K.cong(dong.filter(d => d.kieu === 'thu').map(d => d.soTien))), chi = K.lamTron(K.cong(dong.filter(d => d.kieu === 'chi').map(d => d.soTien)));
    return { thu, chi, chenh: thu - chi, soThu: dong.filter(d => d.kieu === 'thu').length, soChi: dong.filter(d => d.kieu === 'chi').length, dong,
      theoThang: [...thang.values()].sort((a, b) => b.thang.localeCompare(a.thang)), theoLoaiChi };
  }

  /** Dòng CSV (dấu ; cho Excel tiếng Việt, có BOM ở client). Ô có ; " hoặc xuống dòng thì bọc ngoặc kép. */
  function csv(hang) {
    const o = v => { const s = String(v === null || v === undefined ? '' : v); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return hang.map(r => r.map(o).join(';')).join('\r\n');
  }

  return { LOAI_CHI, TEN_LOAI_CHI, HINH_THUC, TEN_HINH_THUC, tinh, theoBuoc, tongHop, docTien, sachPhieu, sachChi,
    bangCongNo, locCongNo, tongDong, cuaNguoi, ky, soKy, csv };
})();
