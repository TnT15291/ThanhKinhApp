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

  // Tiền đã thu gắn theo từng bước (thay "Tiền liên quan" của 11 bước). → { b03: 20000000, … , '': phiếu không gắn bước }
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

  return { LOAI_CHI, tinh, theoBuoc, tongHop };
})();
