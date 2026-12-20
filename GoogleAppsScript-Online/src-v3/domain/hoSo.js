/**
 * THÀNH KÍNH V3 — Hồ sơ & lịch sử (GĐ8, KE-HOACH.md mục 3.6). Dùng chung máy chủ + trình duyệt.
 *
 * Phiên bản: bảng PhienBan giữ bản chụp NỘI DUNG của một bản ghi (không có cột meta).
 *   Chụp TRƯỚC lần ghi đầu tiên của một "đợt sửa": bản ghi đứng yên quá PHUT phút rồi mới bị sửa → bản đang có là một phiên bản đã dùng.
 *   Chụp thêm ngay trước khi khôi phục, nên khôi phục cũng hoàn tác được.
 *   Chỉ chụp phần nội dung sửa tay: thông tin công trình, số đo, lựa chọn + đơn vật tư, điều chỉnh chứng từ.
 *   KHÔNG chụp tiền và bước (phiếu thu, chi phí, tiến độ là việc đã xảy ra, sửa / xóa / khôi phục riêng ở chỗ của nó).
 * Nhật ký: gọn từng dòng NhatKy (bỏ JSON lớn) để gửi xuống trình duyệt, rồi đổi thành câu dễ đọc.
 */
var DomHoSo = (function () {
  'use strict';
  const PHUT = 30;
  // Bảng có phiên bản → cột nội dung được chụp / khôi phục.
  const COT = {
    CongTrinh: ['tenKhach', 'sdt', 'diaChi', 'loaiKinh', 'loaiSap', 'mauSonNgoai', 'ngayDat', 'ngayLap', 'luuY', 'linkDrive'],
    SoDo: ['json', 'tongTam', 'tongM2', 'soTang'],
    VatTu: ['xacNhan', 'donVatTu'],
    ChungTu: ['dieuChinh']
  };
  const BANG = { CongTrinh: 'Thông tin', SoDo: 'Số đo', VatTu: 'Vật tư', ChungTu: 'Chứng từ', Buoc: 'Tiến độ', ThanhToan: 'Phiếu thu', ChiPhi: 'Chi phí', PhienBan: 'Phiên bản', TaiLieu: 'Ảnh & tệp' };
  const LOAI_CT = { bao_gia: 'Báo giá', dat_kinh: 'Đặt kính', bien_ban: 'Biên bản', bang_ke: 'Bảng kê', nt_khoi_luong: 'NT khối lượng', quyet_toan: 'Quyết toán' };
  const NHAN = {
    tenKhach: 'Tên khách', sdt: 'Điện thoại', diaChi: 'Địa chỉ', loaiKinh: 'Loại kính', loaiSap: 'Loại sập', mauSonNgoai: 'Màu sơn ngoài', mauKeo: 'Màu keo',
    ngayDat: 'Ngày đặt', ngayLap: 'Ngày lập', luuY: 'Lưu ý', linkDrive: 'Link Drive', thuMucHoSo: 'Thư mục hồ sơ', trangThai: 'Trạng thái',
    giaTri: 'Giá trị', suCo: 'Sự cố', buocHienTai: 'Bước hiện tại', ngay: 'Ngày', nguoi: 'Người phụ trách', ghiChu: 'Ghi chú',
    soTien: 'Số tiền', hinhThuc: 'Hình thức', nguoiThu: 'Người thu', nguoiChi: 'Người chi', nhaCungCap: 'Nhà cung cấp', loai: 'Loại', buoc: 'Bước',
    tongTam: 'Số tấm', tongM2: 'Diện tích', soTang: 'Số tầng', json: 'Số đo', xacNhan: 'Lựa chọn vật tư', donVatTu: 'Đơn vật tư',
    dieuChinh: 'Điều chỉnh', ketQua: 'Kết quả chốt', tinhLuc: 'Lúc chốt', anhChup: 'Ảnh chụp chốt', tong: 'Tổng', phienBan: 'Phiên bản',
    chotLuc: 'Lúc chốt', chotBoi: 'Người chốt', daGui: 'Đã gửi', pdfId: 'PDF', tuDong: 'Tự động', ten: 'Tệp', nhom: 'Nhóm'
  };
  const TIEN = ['soTien', 'giaTri', 'tong'];
  const META = ['id', 'version', 'taoLuc', 'taoBoi', 'capNhatLuc', 'capNhatBoi', '_hang'];

  const laObj = v => v !== null && typeof v === 'object';
  const coPhienBan = bang => !!COT[bang];
  function noiDung(bang, r) {
    const o = {};
    (COT[bang] || []).forEach(c => { o[c] = r && r[c] !== undefined ? r[c] : null; });
    return o;
  }
  function congTrinhCua(bang, r) { return bang === 'ChungTu' ? String((r && r.congTrinh) || '') : String((r && r.id) || ''); }
  // Chụp trước lần ghi này? doi = các cột sắp đổi. ChungTu: chỉ bản nháp (có dieuChinh, chưa chốt).
  function nenChup(bang, cur, doi, bayGio, phut) {
    if (!COT[bang] || !cur) return false;
    if (!doi.some(c => COT[bang].indexOf(c) >= 0)) return false;
    if (bang === 'ChungTu' && cur.chotLuc) return false;
    const t = Date.parse(cur.capNhatLuc || cur.taoLuc || '');
    if (!isFinite(t)) return true;
    return (Date.parse(bayGio) - t) >= (phut === undefined ? PHUT : phut) * 60000;
  }

  // ---------- Hiển thị giá trị ----------
  const soVN = n => { const s = String(Math.round(n * 1e6) / 1e6).split('.'); return s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (s[1] ? ',' + s[1] : ''); };
  // Mốc giờ ISO (UTC) → "10:30 08/12/2026" giờ Việt Nam (UTC+7, không đổi giờ theo mùa).
  function lucVN(iso) {
    const t = Date.parse(iso);
    if (!isFinite(t)) return String(iso || '');
    const x = new Date(t + 7 * 3600e3).toISOString();
    return x.slice(11, 16) + ' ' + x.slice(8, 10) + '/' + x.slice(5, 7) + '/' + x.slice(0, 4);
  }
  function giaTri(k, v) {
    if (v === null || v === undefined || v === '') return '(trống)';
    if (typeof v === 'boolean') return v ? 'có' : 'không';
    if (TIEN.indexOf(k) >= 0 && typeof v === 'number') return soVN(v) + ' đ';
    if (k === 'tongM2' && typeof v === 'number') return soVN(v) + ' m²';
    if (k === 'trangThai' && v === 'da_xoa') return 'đã xóa';
    if (k === 'nhom' && typeof DomTaiLieu !== 'undefined' && DomTaiLieu.TEN_NHOM[v]) return DomTaiLieu.TEN_NHOM[v];
    if (laObj(v)) return v._json ? 'đã đổi' : '…';
    const s = String(v);
    return /^\d{4}-\d{2}-\d{2}T/.test(s) ? lucVN(s) : s.length > 80 ? s.slice(0, 79) + '…' : s;
  }

  // ---------- Nhật ký ----------
  // Gọn một dòng NhatKy trước khi gửi: giữ giá trị đơn, đổi JSON lớn thành {_json, n}.
  function gonGiaTri(v) {
    if (!laObj(v)) return typeof v === 'string' && v.length > 300 ? v.slice(0, 300) + '…' : v;
    const s = JSON.stringify(v);
    return s.length <= 300 ? v : { _json: true, n: s.length };
  }
  function gonMuc(x) {
    if (!laObj(x)) return gonGiaTri(x);
    const o = {};
    Object.keys(x).forEach(k => { if (k !== '_hang') o[k] = gonGiaTri(x[k]); });
    return o;
  }
  function gonNhatKy(e) {
    return { luc: e.luc, boi: e.boi, bang: e.bang, banGhi: String(e.banGhi), hanhDong: e.hanhDong, truoc: gonMuc(e.truoc), sau: gonMuc(e.sau), ghiChu: e.ghiChu || '' };
  }
  function tenBanGhi(bang, id, tenBuoc) {
    const s = String(id || '');
    if (bang === 'Buoc') { const m = /:(b\d+)$/.exec(s); const ma = m ? m[1] : s; return 'B' + Number(ma.slice(1)) + (tenBuoc && tenBuoc[ma] ? ' ' + tenBuoc[ma] : ''); }
    if (bang === 'ChungTu') { const m = /:([a-z_]+):(nhap|v(\d+))$/.exec(s); return m ? (LOAI_CT[m[1]] || m[1]) + (m[3] ? ' v' + m[3] : ' (bản nháp)') : s; }
    if (bang === 'ChiPhi') { const m = /:([a-z_]+)$/.exec(s); return m ? ({ kinh_nhap: 'kính nhập', vat_tu: 'vật tư' }[m[1]] || m[1]) : s; }
    return '';
  }
  /** Một dòng nhật ký (đã gọn) → { nhom, tieuDe, chiTiet[] }. tenBuoc = {b01: 'Nhận đơn…'}. */
  function dongNhatKy(e, tenBuoc) {
    const nhom = BANG[e.bang] || e.bang, ten = tenBanGhi(e.bang, e.banGhi, tenBuoc);
    const hd = { them: 'Tạo', sua: 'Sửa', xoa: 'Xóa', khoi_phuc: 'Khôi phục' }[e.hanhDong] || e.hanhDong;
    const tieuDe = (e.ghiChu ? e.ghiChu.charAt(0).toUpperCase() + e.ghiChu.slice(1) : hd + ' ' + nhom.toLowerCase()) + (ten ? ' · ' + ten : '');
    const chiTiet = [], tr = laObj(e.truoc) ? e.truoc : {}, sa = laObj(e.sau) ? e.sau : {};
    if (sa.ops !== undefined || sa.soOps !== undefined) {
      const n = typeof sa.ops === 'number' ? sa.ops : sa.soOps !== undefined ? sa.soOps : (Array.isArray(sa.ops) ? sa.ops.length : 0);
      chiTiet.push(n + ' thay đổi');
    } else if (sa.doi !== undefined) {
      chiTiet.push((Array.isArray(sa.doi) ? sa.doi.length : sa.doi) + ' ô điều chỉnh');
    } else if (sa.lanChot !== undefined) {
      chiTiet.push('Lần ' + sa.lanChot + (sa.chinhThuc ? ' · chính thức' : ' · dự thảo') + (sa.tongTien !== undefined && sa.tongTien !== null ? ' · ' + giaTri('soTien', sa.tongTien) : ''));
    } else if (sa.tuPhienBan) {
      chiTiet.push('Về bản lúc ' + giaTri('', sa.tuPhienBan.luc) + (sa.tuPhienBan.boi ? ' (' + sa.tuPhienBan.boi + ')' : ''));
    } else if (e.hanhDong === 'them') {
      Object.keys(sa).filter(k => META.indexOf(k) < 0 && k !== 'congTrinh' && NHAN[k] && sa[k] !== '' && sa[k] !== null && !(laObj(sa[k]))).slice(0, 4)
        .forEach(k => chiTiet.push(NHAN[k] + ': ' + giaTri(k, sa[k])));
    } else {
      Object.keys(sa).filter(k => META.indexOf(k) < 0).forEach(k => {
        if (laObj(sa[k]) || laObj(tr[k])) chiTiet.push((NHAN[k] || k) + ': đã đổi');
        else chiTiet.push((NHAN[k] || k) + ': ' + giaTri(k, tr[k]) + ' → ' + giaTri(k, sa[k]));
      });
    }
    return { nhom, tieuDe, chiTiet };
  }

  // ---------- Phiên bản: tóm tắt và so khác ----------
  function demTam(sd) {
    const tang = (sd && Array.isArray(sd.tang)) ? sd.tang : [];
    return tang.map(t => ({ ten: String(t.ten || ''), viTri: String(t.viTri || ''), n: (t.tam || []).length }));
  }
  /** Một câu ngắn mô tả nội dung một phiên bản. */
  function tomTat(bang, nd) {
    nd = nd || {};
    if (bang === 'CongTrinh') return [nd.tenKhach, nd.diaChi].filter(Boolean).join(' · ') || '(trống)';
    if (bang === 'SoDo') return (nd.tongTam || 0) + ' tấm · ' + giaTri('tongM2', nd.tongM2 || 0) + ' · ' + (nd.soTang || 0) + ' tầng';
    if (bang === 'VatTu') {
      const xn = laObj(nd.xacNhan) ? Object.keys(nd.xacNhan).length : 0, dv = laObj(nd.donVatTu) ? nd.donVatTu : {};
      return xn + ' lựa chọn · ' + Object.keys(dv.dong || {}).length + ' dòng sửa · ' + (dv.them || []).length + ' dòng thêm';
    }
    if (bang === 'ChungTu') { const dc = laObj(nd.dieuChinh) ? nd.dieuChinh : {}; return Object.keys(dc).length + ' mục điều chỉnh'; }
    return '';
  }
  // So hai giá trị bất kỳ theo JSON.
  const giong = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
  /** Khác nhau giữa bản cũ (phiên bản) và bản hiện tại: danh sách câu "cũ → hiện tại". */
  function soSanh(bang, cu, nay) {
    cu = cu || {}; nay = nay || {};
    const out = [];
    if (bang === 'CongTrinh') {
      COT.CongTrinh.forEach(k => { if (!giong(cu[k] || '', nay[k] || '')) out.push(NHAN[k] + ': ' + giaTri(k, cu[k]) + ' → ' + giaTri(k, nay[k])); });
    } else if (bang === 'SoDo') {
      if (!giong(cu.tongTam, nay.tongTam)) out.push('Số tấm: ' + (cu.tongTam || 0) + ' → ' + (nay.tongTam || 0));
      if (!giong(cu.tongM2, nay.tongM2)) out.push('Diện tích: ' + giaTri('tongM2', cu.tongM2 || 0) + ' → ' + giaTri('tongM2', nay.tongM2 || 0));
      const a = demTam(cu.json), b = demTam(nay.json);
      a.forEach(t => { const x = b.find(y => y.ten === t.ten); if (!x) out.push('Tầng ' + t.ten + ': có ở bản cũ, hiện không còn'); else if (x.n !== t.n) out.push('Tầng ' + t.ten + ': ' + t.n + ' → ' + x.n + ' tấm'); });
      b.forEach(t => { if (!a.some(y => y.ten === t.ten)) out.push('Tầng ' + t.ten + ': mới thêm (' + t.n + ' tấm)'); });
      a.forEach(t => { const x = b.find(y => y.ten === t.ten); if (x && x.viTri !== t.viTri) out.push('Vị trí tầng ' + t.ten + ': ' + giaTri('', t.viTri) + ' → ' + giaTri('', x.viTri)); });
      if (!out.length && !giong(cu.json, nay.json)) out.push('Kích thước / ký hiệu một số tấm khác nhau');
    } else if (bang === 'VatTu') {
      const xa = (cu.xacNhan || {}), xb = (nay.xacNhan || {});
      const k = Object.keys(xa).concat(Object.keys(xb)).filter((x, i, s) => s.indexOf(x) === i && !giong(xa[x], xb[x]));
      if (k.length) out.push(k.length + ' lựa chọn khác: ' + k.slice(0, 4).map(x => x + ' ' + giaTri('', xa[x]) + ' → ' + giaTri('', xb[x])).join('; ') + (k.length > 4 ? '…' : ''));
      if (!giong(cu.donVatTu, nay.donVatTu)) out.push('Đơn vật tư khác (số lượng / giá / dòng thêm)');
    } else if (bang === 'ChungTu') {
      if (!giong(cu.dieuChinh, nay.dieuChinh)) out.push('Điều chỉnh: ' + tomTat('ChungTu', cu) + ' → ' + tomTat('ChungTu', nay));
    }
    return out;
  }
  function nhanPhan(bang, banGhi) {
    if (bang === 'ChungTu') return tenBanGhi(bang, banGhi) || 'Chứng từ';
    return BANG[bang] || bang;
  }

  return { PHUT, COT, BANG, NHAN, lucVN, coPhienBan, noiDung, congTrinhCua, nenChup, giaTri, gonNhatKy, tenBanGhi, dongNhatKy, tomTat, soSanh, nhanPhan, giong };
})();
