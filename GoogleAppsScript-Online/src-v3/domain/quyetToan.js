/**
 * domain/quyetToan.js — Nghiệm thu khối lượng và Giá trị quyết toán (16/12/2026): hai phần phụ của tab Nghiệm thu,
 * theo file mẫu hồ sơ công trình (HSCT) khách gửi, đặt ở mau-excel/ (không đưa lên git), sheet "NT KLUONG" và "gt quyết toán".
 *
 * Nghiệm thu khối lượng (chứng từ nt_khoi_luong), bảng hai nửa:
 *   bên trái (xanh)  "Theo đơn đặt hàng"            = số đo (DomSoDo.tinh: rộng, cao, m²/bộ, SL, ∑ m²);
 *   bên phải (cam)   "Theo nghiệm thu thực tế"      = số thực tế của Biên bản (soDo.nghiemThu; ô trống = như theo đơn),
 *                    dùng chung ô nhập với Biên bản nghiệm thu;
 *   dưới bên phải: chi phí phát sinh, chỉ khi bật "Có chi phí phát sinh" (coPhatSinh).
 * Giá trị quyết toán (chứng từ quyet_toan): phần bên phải × đơn giá của báo giá, cộng phụ kiện của báo giá và chi phí phát sinh
 *   (đơn giá nhập ở quyết toán). Giá theo báo giá đã chốt mới nhất (phần điều chỉnh lưu cùng bản chốt), chưa chốt thì bản nháp;
 *   cùng quy tắc giá tấm → tầng → chung, chiết khấu, VAT và làm tròn của DomBaoGia.tinh.
 *   Phần thanh toán (đã tạm ứng, còn lại) tính theo phiếu thu lúc xem / in (DomChungTu.congNoIn), không lưu cứng trong bản chốt.
 * Kích thước tính bằng mm, diện tích bằng m² (file mẫu ghi Rộng×Cao/1000 và đơn giá nghìn đồng; app ghi m² và đồng).
 *
 * dieuChinh nt_khoi_luong (phần đầu bản in, quyết toán dùng lại):
 *   ngay, canCuHD, canCuPO, gioBatDau, gioKetThuc, benMua, daiDienMua, chucVuMua, ketLuan, ghiChuIn,
 *   coPhatSinh ('1' = có), psTen.<mã>, psDonVi.<mã>, psSL.<mã>   (mã dòng phát sinh: chữ + số, xếp theo mã = thứ tự thêm)
 * dieuChinh quyet_toan: ngay, psGia.<mã> (đơn giá phát sinh), ketLuan, ghiChuIn
 */
const DomQuyetToan = (function () {
  'use strict';
  const C = () => DomChung;
  const TRUONG_DAU = ['canCuHD', 'canCuPO', 'gioBatDau', 'gioKetThuc', 'benMua', 'daiDienMua', 'chucVuMua'];
  // Phần kết luận mặc định (ô "Kết luận" để trống = dùng chữ này), theo file mẫu bỏ phần riêng của khách công ty (PO, hợp đồng nguyên tắc).
  const KET_LUAN = {
    nt_khoi_luong: '- Về số lượng & chất lượng: Đúng chủng loại, kích thước yêu cầu. Kính bề mặt phẳng đẹp, không trầy xước, lắp đặt chắc chắn, đường keo silicone đạt yêu cầu kỹ thuật.\n'
      + '- Kết luận chung: Đồng ý nghiệm thu toàn bộ khối lượng nêu trên để làm cơ sở thực hiện các thủ tục thanh toán theo quy định của Hợp đồng.\n'
      + '- Biên bản được lập thành 02 bản có giá trị pháp lý như nhau, mỗi bên giữ 01 bản.',
    quyet_toan: '- Bên Bán có trách nhiệm xuất hóa đơn tài chính hợp lệ theo đúng giá trị quyết toán thực tế nêu trên.\n'
      + '- Bên Mua có trách nhiệm thanh toán số tiền còn lại tại Mục II.3 cho Bên Bán trong vòng 05 ngày kể từ ngày hai bên ký duyệt bảng quyết toán này.'
  };
  const MA_PS = /^[\w-]{1,40}$/;
  const PS = 'ps_'; // mã phụ kiện tạm của dòng phát sinh khi tính tiền bằng DomBaoGia.tinh

  /** Các dòng chi phí phát sinh đã nhập (kể cả khi đang tắt): [{ id, noiDung, donVi, sl }] theo mã. */
  function phatSinh(dc) {
    const d = dc || {}, ma = {};
    ['psTen', 'psDonVi', 'psSL'].forEach(k => Object.keys(d[k] && typeof d[k] === 'object' ? d[k] : {}).forEach(x => { if (MA_PS.test(x)) ma[x] = true; }));
    return Object.keys(ma).sort().map(id => ({ id, noiDung: String((d.psTen || {})[id] || '').trim(), donVi: String((d.psDonVi || {})[id] || '').trim(), sl: C().so((d.psSL || {})[id]) }));
  }
  const batPhatSinh = dc => !!dc && (dc.coPhatSinh === '1' || dc.coPhatSinh === true);

  // Phần đầu bản in (căn cứ, thời gian, thành phần): chữ đã cắt khoảng trắng, ô trống là ''.
  function dauBan(dc) {
    const o = {};
    TRUONG_DAU.forEach(k => { o[k] = String((dc || {})[k] || '').trim(); });
    return o;
  }
  /** "9:30", "9h30", "9 giờ 30" → "9 giờ 30 phút"; "14h" → "14 giờ"; chữ khác giữ nguyên. Thêm " ngày dd/mm/yyyy" nếu có ngày. */
  function gioChu(gio, ngay) {
    const s = String(gio || '').trim();
    if (!s) return '';
    const m = /^(\d{1,2})\s*(?::|h|g|gio)\s*(\d{1,2})?\s*(?:p|phut)?$/.exec(C().fold(s));
    const chu = m && Number(m[1]) < 24 && (!m[2] || Number(m[2]) < 60) ? Number(m[1]) + ' giờ' + (m[2] && Number(m[2]) ? ' ' + Number(m[2]) + ' phút' : '') : s;
    return chu + (C().isoNgay(ngay) ? ' ngày ' + C().ngayVN(C().isoNgay(ngay)) : '');
  }

  /**
   * Bảng nghiệm thu khối lượng. sd = số đo (có nghiemThu), kq = DomSoDo.tinh(sd), dc = điều chỉnh nt_khoi_luong.
   * → { dong: [{ stt, tangId, tangTen, tamId, kyHieu, kieuLap, dat: {rong, cao, m2Tam, sl, m2}, thucTe: {…}, daNhap }],
   *     datTam, datM2, thucTam, thucM2, phatSinh: [{ id, noiDung, donVi, sl }] (trống khi tắt) }
   */
  function khoiLuong(sd, kq, dc) {
    const nt = DomSoDo.nghiemThu(sd, kq);
    const dong = nt.dong.map(d => ({ stt: d.stt, tangId: d.tangId, tangTen: d.tangTen, tamId: d.tamId, kyHieu: d.kyHieu, kieuLap: d.kieuLap,
      dat: { rong: d.dat.rong, cao: d.dat.cao, m2Tam: d.dat.m2Tam, sl: d.dat.sl, m2: d.dat.m2 },
      thucTe: { rong: d.thucTe.rong, cao: d.thucTe.cao, m2Tam: d.thucTe.m2Tam, sl: d.thucTe.sl, m2: d.thucTe.m2 }, daNhap: d.daNhap }));
    return { dong, datTam: nt.datTam, datM2: nt.datM2, thucTam: nt.thucTam, thucM2: nt.thucM2, soDaNhap: nt.soDaNhap,
      phatSinh: batPhatSinh(dc) ? phatSinh(dc) : [] };
  }

  /**
   * Giá trị quyết toán. o = { sd, kq, dcKL (điều chỉnh nt_khoi_luong: phát sinh), dc (điều chỉnh quyet_toan), dcGia (điều chỉnh của báo giá) }.
   * → { dong (như báo giá, số thực tế), phuKien, phatSinh, tongTam, tongM2, tienKinh, tienPhuKien, tienPhatSinh, tamTinh, chietKhau,
   *     truocThue, vatPhanTram, vat, tong, bangChu, thieuGia (số dòng chưa có đơn giá), duGia }
   */
  function quyetToan(o) {
    const K = C(), kl = khoiLuong(o.sd, o.kq, o.dcKL), dc = o.dc || {}, dcGia = o.dcGia || {};
    const giaPS = dc.psGia && typeof dc.psGia === 'object' ? dc.psGia : {};
    const kqTT = {
      dong: kl.dong.map(d => ({ stt: d.stt, tangId: d.tangId, tangTen: d.tangTen, tamId: d.tamId, kyHieu: d.kyHieu,
        rong: d.thucTe.rong, cao: d.thucTe.cao, m2Tam: d.thucTe.m2Tam, sl: d.thucTe.sl, m2: d.thucTe.m2 })),
      phuKien: (o.kq.phuKien || []).concat(kl.phatSinh.map(p => ({ id: PS + p.id, ten: p.noiDung, donVi: p.donVi, sl: p.sl }))),
      tongTam: kl.thucTam, tongM2: kl.thucM2
    };
    const giaPK = Object.assign({}, dcGia.giaPhuKien || {});
    kl.phatSinh.forEach(p => { if (giaPS[p.id] !== undefined) giaPK[PS + p.id] = giaPS[p.id]; else delete giaPK[PS + p.id]; });
    const bg = DomBaoGia.tinh(kqTT, Object.assign({}, dcGia, { giaPhuKien: giaPK }));
    const laPS = p => String(p.id).indexOf(PS) === 0;
    const phuKien = bg.phuKien.filter(p => !laPS(p)).map(p => ({ id: p.id, ten: p.ten, donVi: p.donVi, sl: p.sl, donGia: p.donGia, thanhTien: p.thanhTien }));
    const ps = bg.phuKien.filter(laPS).map(p => ({ id: String(p.id).slice(PS.length), noiDung: p.ten, donVi: p.donVi, sl: p.sl, donGia: p.donGia, thanhTien: p.thanhTien }));
    return {
      dong: bg.dong.map(d => ({ stt: d.stt, tangId: d.tangId, tangTen: d.tangTen, tamId: d.tamId, kyHieu: d.kyHieu, rong: d.rong, cao: d.cao,
        m2Tam: d.m2Tam, sl: d.sl, m2: d.m2, donGia: d.donGia, thanhTien: d.thanhTien })),
      phuKien, phatSinh: ps, tongTam: kl.thucTam, tongM2: kl.thucM2,
      tienKinh: bg.tienKinh, tienPhuKien: K.cong(phuKien.map(p => p.thanhTien)), tienPhatSinh: K.cong(ps.map(p => p.thanhTien)),
      tamTinh: bg.tamTinh, chietKhau: bg.chietKhau, truocThue: bg.truocThue, vatPhanTram: bg.vatPhanTram, vat: bg.vat, tong: bg.tong, bangChu: bg.bangChu,
      thieuGia: bg.canXem.length, duGia: bg.duGia
    };
  }

  /**
   * Phần riêng của ảnh chụp (DomChungTu.anhChup gọi). o như anhChup: { loai, soDo, dieuChinh, dcKL, dcBaoGia, dcGiaChot, chotKL }, kq = DomSoDo.tinh.
   * Gắn vào s: hd (phần đầu), ketLuan, kl hoặc qt, tong.
   */
  function ganAnh(s, o, kq) {
    const dc = o.dieuChinh || {}, dcKL = o.loai === 'nt_khoi_luong' ? dc : o.dcKL || {};
    s.hd = dauBan(dcKL);
    s.ketLuan = String(dc.ketLuan || '').trim() || KET_LUAN[o.loai];
    if (o.loai === 'nt_khoi_luong') {
      s.kl = khoiLuong(o.soDo, kq, dc);
      s.tong = null;
      return s;
    }
    s.qt = quyetToan({ sd: o.soDo, kq, dcKL, dc, dcGia: o.dcGiaChot || o.dcBaoGia || {} });
    s.nguonGia = o.dcGiaChot ? 'chot' : 'nhap';
    // Ngày của biên bản nghiệm thu khối lượng (dòng "Căn cứ Biên bản…"): ngày ghi ở bản nháp, chưa ghi thì ngày của bản đã chốt mới nhất,
    // chưa chốt thì hôm nay (như bản NT khối lượng đang in).
    s.ngayKL = C().isoNgay(dcKL.ngay) || (o.chotKL && C().isoNgay(o.chotKL.ngay)) || o.homNay || '';
    s.tong = s.qt.tong;
    return s;
  }

  // 66064478 → "66.064.478" (cách viết tiền của app).
  const tien = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const hoa = s => String(s || '').toLocaleUpperCase('vi-VN');
  /** "Ngày 31 tháng 10 năm 2026" (dòng ngày dưới tiêu đề, như file mẫu). */
  const ngayDai = iso => { const d = C().isoNgay(iso); return d ? 'Ngày ' + d.slice(8, 10) + ' tháng ' + d.slice(5, 7) + ' năm ' + d.slice(0, 4) : 'Ngày …… tháng …… năm ……'; };

  /**
   * Các dòng chữ của bản in, dùng chung cho bản in A4 (QuyetToan.html) và Excel (XuatFile.html) để hai bản khớp nhau.
   * a = ảnh chụp (đã ẩn tên khách nếu là bản xem trên màn hình); cn = DomChungTu.congNoIn(a, …) (quyết toán), null nếu không có.
   * → { canCu: [], thoiGian, thanhPhan: [] (NT khối lượng), noiDung: [] (đầu mục II / I), kinh: [], thanhToan: [] (quyết toán), ketLuan: [] }
   */
  function chuBan(a, cn) {
    const K = C(), hd = a.hd || {}, t = a.thongTin || {}, ct = a.congTy || {}, kl = a.loai === 'nt_khoi_luong';
    const canCu = [];
    if (hd.canCuHD) canCu.push('• Căn cứ vào Hợp đồng số: ' + hd.canCuHD);
    if (hd.canCuPO) canCu.push('• Căn cứ Đơn đặt hàng (PO) số: ' + hd.canCuPO);
    if (!kl) canCu.push('• Căn cứ Biên bản nghiệm thu khối lượng hoàn thành và bàn giao đưa vào sử dụng ngày: ' + (a.ngayKL ? K.ngayVN(a.ngayKL) : '……'));
    canCu.push('• Địa điểm công trình (Nơi lắp đặt): ' + (t.diaChi || '……'));
    const bd = gioChu(hd.gioBatDau, a.ngay), kt = gioChu(hd.gioKetThuc, a.ngay);
    const thoiGian = kl && (bd || kt) ? '- Thời gian tiến hành nghiệm thu: ' + [bd ? 'Bắt đầu: ' + bd : '', kt ? 'Kết thúc: ' + kt : ''].filter(Boolean).join('; ') + '.' : '';
    const nguoi = (ten, cv) => '+ Ông/Bà: ' + (ten || '…………………………') + '          Chức vụ: ' + (cv || '……………');
    const thanhPhan = kl ? ['I. THÀNH PHẦN THAM GIA NGHIỆM THU:',
      '1. ĐẠI DIỆN BÊN MUA (BÊN ĐẶT HÀNG): ' + hoa(hd.benMua || t.tenKhach), nguoi(hd.daiDienMua, hd.chucVuMua),
      '2. ĐẠI DIỆN BÊN BÁN (BÊN CUNG CẤP & LẮP ĐẶT): ' + hoa(ct.ten || 'Thành Kính'), nguoi(ct.nguoiDaiDien, ct.chucVu)] : [];
    const noiDung = kl ? ['II. NỘI DUNG NGHIỆM THU KHỐI LƯỢNG:', 'Các bên tiến hành kiểm tra, đo đạc khối lượng kính đã cung ứng và lắp đặt thực tế tại công trình như sau:',
      '(Lưu ý: Kích thước kính tính theo đơn vị milimet (mm), diện tích theo mét vuông (m²).)']
      : ['I. BẢNG ĐỐI CHIẾU GIÁ TRỊ ĐẶT HÀNG VÀ QUYẾT TOÁN THỰC TẾ'];
    const kinh = [t.loaiKinh ? 'Chủng loại kính: ' + t.loaiKinh : '', t.loaiSap ? 'Chủng loại sập và màu sập: ' + t.loaiSap : ''].filter(Boolean);
    const thanhToan = [], ketLuan = [];
    if (!kl && a.qt) {
      const q = a.qt, coVat = !!q.vat;
      thanhToan.push('II. TÌNH HÌNH THANH TOÁN VÀ CÔNG NỢ SAU QUYẾT TOÁN',
        '1. Tổng giá trị quyết toán thực tế' + (coVat ? ' (Đã bao gồm VAT)' : '') + ': ' + tien(q.tong) + ' VNĐ', '   (Bằng chữ: ' + q.bangChu + '.)');
      if (cn) {
        const lan = cn.phieu.map((p, i) => 'lần ' + (i + 1) + (p.ngay ? ' ngày ' + K.ngayVN(p.ngay) : '') + ': ' + tien(p.soTien) + ' VNĐ');
        thanhToan.push('2. Số tiền Bên Mua đã tạm ứng/thanh toán' + (cn.tinhDen ? ' (tính đến ngày ' + K.ngayVN(cn.tinhDen) + ')' : '') + ': '
          + (cn.phieu.length ? tien(cn.daThu) + ' VNĐ' + (cn.phieu.length > 1 || cn.phieu[0].ngay ? ' (' + lan.join('; ') + ')' : '') + '.' : 'chưa có.'));
        if (cn.traThua) thanhToan.push('3. Bên Mua đã thanh toán thừa, Bên Bán trả lại Bên Mua: ' + tien(cn.traThua) + ' VNĐ (Bằng chữ: ' + DomBaoGia.bangChu(cn.traThua) + ').');
        else if (cn.tatToan) thanhToan.push('3. Số tiền còn lại Bên Mua phải thanh toán cho Bên Bán: 0 VNĐ (đã thanh toán đủ).');
        else thanhToan.push('3. Số tiền còn lại Bên Mua phải thanh toán cho Bên Bán đợt này: ' + tien(cn.conNo) + ' VNĐ (Bằng chữ: ' + cn.bangChuConNo + ').');
      }
      ketLuan.push('- Hai bên thống nhất nghiệm thu giá trị quyết toán' + (hd.canCuPO ? ' của Đơn đặt hàng (PO) số ' + hd.canCuPO : '') + ' với số tiền là: '
        + tien(q.tong) + ' VNĐ' + (coVat ? ' (Đã bao gồm VAT)' : '') + '.');
    }
    String(a.ketLuan || '').split('\n').map(x => x.trim()).filter(Boolean).forEach(x => ketLuan.push(x));
    return { canCu, thoiGian, thanhPhan, noiDung, kinh, thanhToan, ketLuan, ngay: ngayDai(a.ngay),
      tieuKetLuan: kl ? 'III. KẾT LUẬN NGHIỆM THU:' : 'III. KẾT LUẬN', phuDe: kl && hd.canCuPO ? '(Theo từng đơn đặt hàng - PO)' : kl ? '' : '(GIÁ TRỊ HOÀN THÀNH THỰC TẾ)' };
  }

  return { KET_LUAN, TRUONG_DAU, phatSinh, batPhatSinh, dauBan, gioChu, khoiLuong, quyetToan, ganAnh, chuBan, ngayDai };
})();
