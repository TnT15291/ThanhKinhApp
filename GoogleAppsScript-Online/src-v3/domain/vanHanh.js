/**
 * domain/vanHanh.js — GĐ10 · chạy song song & chuyển hẳn: kiểm tra dữ liệu, góp ý / báo lỗi, thông báo chung.
 * Hàm thuần (không gọi Google), dùng chung cho máy chủ và trình duyệt.
 */
var DomVanHanh = (function () {
  'use strict';
  const C = () => DomChung;
  const LOAI_GOP_Y = { loi: 'Báo lỗi', gop_y: 'Góp ý', hoi: 'Câu hỏi' };
  const TT_GOP_Y = { moi: 'Mới', dang_xem: 'Đang xem', da_xong: 'Đã xử lý', bo_qua: 'Không sửa' };

  /** Góp ý / báo lỗi: { loai, noiDung, man } → { ok, sach, loi }. */
  function kiemTraGopY(o) {
    o = o || {};
    const loi = {}, noiDung = String(o.noiDung || '').replace(/\r\n/g, '\n').trim().slice(0, 2000);
    if (noiDung.length < 3) loi.noiDung = 'Viết vài chữ mô tả.';
    const loai = LOAI_GOP_Y[o.loai] ? o.loai : 'gop_y';
    const man = String(o.man || '').slice(0, 200);
    return { ok: !Object.keys(loi).length, loi, sach: { loai, noiDung, man } };
  }
  /** Quản trị cập nhật: { trangThai, traLoi } → { ok, sach, loi }. */
  function kiemTraXuLyGopY(o) {
    o = o || {};
    const loi = {};
    if (!TT_GOP_Y[o.trangThai]) loi.trangThai = 'Trạng thái không hợp lệ.';
    return { ok: !Object.keys(loi).length, loi, sach: { trangThai: o.trangThai, traLoi: String(o.traLoi || '').trim().slice(0, 1000) } };
  }

  /** Thông báo chung trên màn Hôm nay: { noiDung, den: 'yyyy-mm-dd' | '' }. Trống = tắt. */
  function sachThongBao(o) {
    o = o || {};
    const noiDung = String(o.noiDung || '').replace(/\r\n/g, '\n').trim().slice(0, 600);
    const den = C().isoNgay(o.den) || '';
    if (o.den && !den) return { ok: false, loi: { den: 'Ngày không hợp lệ.' } };
    return { ok: true, sach: noiDung ? { noiDung, den } : null };
  }
  /** Còn hiện không (hết hạn sau ngày "den"). */
  function thongBaoHien(tb, homNay) { return !!(tb && tb.noiDung && (!tb.den || tb.den >= homNay)); }

  /**
   * Kiểm tra dữ liệu (Cài đặt → Vận hành). o = {
   *   bang: { TênBảng: { cot: [tên cột có trong sheet], dong: [bản ghi, kể cả đã xóa] } },
   *   cotCan: { TênBảng: [cột cần có] }, saoLuu: { ds: [{ ngay }], tuDong: { bat } | null, loi }, homNay }
   * Trả { muc: [{ muc: 'loi'|'canh_bao'|'ok', nhom, cau, chiTiet? }], dem: { loi, canh_bao, ok }, tongSo: {...} }.
   */
  function kiemTra(o) {
    const out = [], them = (muc, nhom, cau, chiTiet) => out.push({ muc, nhom, cau, chiTiet: chiTiet || null });
    const bang = o.bang || {}, dong = t => ((bang[t] && bang[t].dong) || []), con = t => dong(t).filter(r => r.trangThai !== 'da_xoa');
    const lietKe = (ds, n) => ds.slice(0, n || 8).join(', ') + (ds.length > (n || 8) ? ' … (+' + (ds.length - (n || 8)) + ')' : '');

    // 1. Cấu trúc bảng
    let thieuBang = 0;
    Object.keys(o.cotCan || {}).forEach(t => {
      if (!bang[t]) { if (t === 'GopY') return; thieuBang++; them('loi', 'Cấu trúc', 'Thiếu bảng ' + t + '. Chạy menu THÀNH KÍNH V3 → 1. Cài đặt.'); return; }
      const thieu = o.cotCan[t].filter(c => bang[t].cot.indexOf(c) < 0);
      if (thieu.length) them(t === 'GopY' ? 'canh_bao' : 'loi', 'Cấu trúc', 'Bảng ' + t + ' thiếu cột ' + thieu.join(', ') + '. Chạy menu THÀNH KÍNH V3 → 1. Cài đặt.');
    });
    if (!thieuBang && !out.length) them('ok', 'Cấu trúc', 'Đủ ' + Object.keys(o.cotCan || {}).length + ' bảng và các cột cần có.');

    // 2. Mã trùng
    let coTrung = false;
    ['CongTrinh', 'SoDo', 'Buoc', 'ThanhToan', 'ChiPhi', 'ChungTu', 'VatTu', 'NguoiDung', 'DanhMuc', 'TaiLieu'].forEach(t => {
      const dem = {};
      dong(t).forEach(r => { const id = String(r.id || ''); if (id) dem[id] = (dem[id] || 0) + 1; });
      const trung = Object.keys(dem).filter(k => dem[k] > 1);
      if (trung.length) { coTrung = true; them('loi', 'Mã trùng', 'Bảng ' + t + ' có ' + trung.length + ' mã lặp: ' + lietKe(trung) + '. Không xóa tay: báo người làm app.', trung); }
    });
    if (!coTrung) them('ok', 'Mã trùng', 'Không có mã lặp.');

    // 3. Liên kết với công trình
    const ctTatCa = new Set(dong('CongTrinh').map(c => String(c.id))), ctCon = con('CongTrinh');
    let coMoCoi = false;
    [['SoDo', 'id'], ['Buoc', 'congTrinh'], ['ThanhToan', 'congTrinh'], ['ChiPhi', 'congTrinh'], ['ChungTu', 'congTrinh'], ['VatTu', 'id'], ['TaiLieu', 'congTrinh']].forEach(([t, k]) => {
      const mo = dong(t).filter(r => r[k] && !ctTatCa.has(String(r[k]))).map(r => String(r.id));
      if (mo.length) { coMoCoi = true; them('canh_bao', 'Liên kết', mo.length + ' dòng ' + t + ' không thuộc công trình nào: ' + lietKe(mo) + '.', mo); }
    });
    const soDoIds = new Set(dong('SoDo').map(s => String(s.id)));
    const thieuSoDo = ctCon.filter(c => !soDoIds.has(String(c.id))).map(c => c.id);
    if (thieuSoDo.length) { coMoCoi = true; them('loi', 'Liên kết', thieuSoDo.length + ' công trình chưa có dòng Số đo: ' + lietKe(thieuSoDo) + '. Mở tab Số đo của công trình đó sẽ báo lỗi.', thieuSoDo); }
    const sai = dong('Buoc').filter(b => b.congTrinh && b.buoc && String(b.id) !== b.congTrinh + ':' + b.buoc).map(b => String(b.id));
    if (sai.length) { coMoCoi = true; them('canh_bao', 'Liên kết', sai.length + ' dòng Bước có mã không khớp công trình + bước: ' + lietKe(sai) + '.', sai); }
    if (!coMoCoi) them('ok', 'Liên kết', 'Mọi số đo, bước, phiếu thu, chi phí, chứng từ đều thuộc một công trình.');

    // 4. Dữ liệu đọc được
    const hong = [];
    dong('SoDo').forEach(s => { const j = s.json; if (!j || typeof j !== 'object' || j._loiJson || !Array.isArray(j.tang)) hong.push(String(s.id)); });
    dong('ChungTu').forEach(r => { if (Number(r.phienBan) > 0 && (!r.anhChup || typeof r.anhChup !== 'object' || r.anhChup._loiJson)) hong.push(String(r.id)); });
    if (hong.length) them('loi', 'Đọc dữ liệu', hong.length + ' dòng không đọc được (số đo / bản chốt): ' + lietKe(hong) + '. Khôi phục từ Hồ sơ & lịch sử hoặc bản sao lưu.', hong);
    else them('ok', 'Đọc dữ liệu', 'Số đo và bản chốt đều đọc được.');

    // 5. Giá trị công trình ↔ báo giá đã chốt mới nhất
    const moi = {};
    dong('ChungTu').forEach(r => { if (r.loai === 'bao_gia' && Number(r.phienBan) > 0 && (!moi[r.congTrinh] || Number(r.phienBan) > Number(moi[r.congTrinh].phienBan))) moi[r.congTrinh] = r; });
    const lech = ctCon.filter(c => moi[c.id] && moi[c.id].tong !== null && moi[c.id].tong !== undefined && Number(c.giaTri) !== Number(moi[c.id].tong))
      .map(c => c.id + ' (' + c.giaTri + ' ≠ báo giá v' + moi[c.id].phienBan + ' ' + moi[c.id].tong + ')');
    if (lech.length) them('canh_bao', 'Tiền', lech.length + ' công trình có giá trị khác báo giá đã chốt mới nhất: ' + lietKe(lech, 5) + '. Có thể do sửa tay hoặc nhập từ file cũ; xem lại rồi chốt lại báo giá.', lech);
    const am = con('ThanhToan').filter(t => t.soTien !== null && t.soTien !== undefined && Number(t.soTien) < 0).map(t => String(t.id));
    if (am.length) them('canh_bao', 'Tiền', am.length + ' phiếu thu số âm: ' + lietKe(am) + '.', am);
    if (!lech.length && !am.length) them('ok', 'Tiền', 'Giá trị công trình khớp báo giá đã chốt; không có phiếu thu âm.');

    // 6. Sao lưu
    const sl = o.saoLuu || {}, ds = (sl.ds || []).map(x => x.ngay).filter(Boolean).sort().reverse();
    if (sl.loi) them('loi', 'Sao lưu', 'Không đọc được thư mục sao lưu: ' + sl.loi);
    else if (!ds.length) them('loi', 'Sao lưu', 'Chưa có bản sao lưu nào. Cài đặt → Sao lưu → Sao lưu ngay, và bật sao lưu tự động.');
    else {
      const cach = Math.round((Date.parse(o.homNay) - Date.parse(ds[0])) / 864e5);
      if (cach > 2) them('loi', 'Sao lưu', 'Bản sao lưu mới nhất đã ' + cach + ' ngày (' + C().ngayVN(ds[0]) + '). Kiểm tra sao lưu tự động.');
      else them('ok', 'Sao lưu', 'Bản mới nhất ' + C().ngayVN(ds[0]) + '; đang giữ ' + ds.length + ' bản.');
    }
    if (!sl.loi && !(sl.tuDong && sl.tuDong.bat)) them('canh_bao', 'Sao lưu', 'Sao lưu tự động đang tắt. Bật ở Cài đặt → Sao lưu.');

    const dem = { loi: 0, canh_bao: 0, ok: 0 };
    out.forEach(x => { dem[x.muc]++; });
    const tongSo = { congTrinh: ctCon.length, daXoa: dong('CongTrinh').length - ctCon.length, phieuThu: con('ThanhToan').length, chungTuChot: dong('ChungTu').filter(r => Number(r.phienBan) > 0).length,
      tam: con('SoDo').reduce((s, r) => s + (Number(r.tongTam) || 0), 0), nhatKy: dong('NhatKy').length };
    const thuTu = { loi: 0, canh_bao: 1, ok: 2 };
    return { muc: out.sort((a, b) => thuTu[a.muc] - thuTu[b.muc]), dem, tongSo };
  }

  /**
   * Nhân bản công trình (YC-008 "Tạo mới từ đơn cũ"). ct = công trình gốc; o = { soDo, dcBaoGia, chepSoDo, chepBaoGia, thongTin }.
   * Chép thông tin khách + loại kính/sập/màu + lưu ý (không chép ngày đặt/lắp, link Drive, tiến độ, tiền).
   * Số đo: chép tầng + tấm + phụ kiện, bỏ phần nghiệm thu (số đo thực tế của công trình cũ).
   * Báo giá: chép phần điều chỉnh (đơn giá, chiết khấu, VAT, ghi chú in), bỏ ngày; không chép số đo thì bỏ giá riêng từng tầng/tấm/phụ kiện.
   * Trả { thongTin, soDo, dieuChinh (null = không chép) }.
   */
  const TRUONG_CHEP = ['tenKhach', 'sdt', 'diaChi', 'loaiKinh', 'loaiSap', 'mauSonNgoai', 'luuY'];
  function nhanBan(ct, o) {
    o = o || {};
    const thongTin = {};
    TRUONG_CHEP.forEach(k => { if (ct && ct[k] !== undefined && ct[k] !== null && ct[k] !== '') thongTin[k] = ct[k]; });
    Object.keys(o.thongTin || {}).forEach(k => { if (TRUONG_CHEP.concat(['ngayDat', 'ngayLap']).indexOf(k) >= 0) thongTin[k] = o.thongTin[k]; });
    const hopLe = v => v && typeof v === 'object' && !v._loiJson;
    const coSoDo = !!o.chepSoDo && hopLe(o.soDo) && Array.isArray(o.soDo.tang);
    const soDo = coSoDo ? Object.assign(JSON.parse(JSON.stringify(o.soDo)), { nghiemThu: {} }) : DomSoDo.rong();
    let dieuChinh = null;
    if (o.chepBaoGia && hopLe(o.dcBaoGia)) {
      dieuChinh = JSON.parse(JSON.stringify(o.dcBaoGia));
      delete dieuChinh.ngay;
      if (!coSoDo) ['giaTang', 'giaTam', 'giaPhuKien'].forEach(k => { delete dieuChinh[k]; });
      if (!Object.keys(dieuChinh).length) dieuChinh = null;
    }
    return { thongTin, soDo, dieuChinh, coSoDo };
  }

  return { LOAI_GOP_Y, TT_GOP_Y, kiemTraGopY, kiemTraXuLyGopY, sachThongBao, thongBaoHien, kiemTra, TRUONG_CHEP, nhanBan };
})();
