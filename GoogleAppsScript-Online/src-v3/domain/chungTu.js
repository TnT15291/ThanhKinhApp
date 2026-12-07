/**
 * domain/chungTu.js — chứng từ (GĐ5): báo giá, đặt kính nhà máy, bảng kê, biên bản nghiệm thu.
 * Thay cho 4 sheet in của File Mẫu (Bảng Chốt Báo Giá, Bảng Đặt Hàng Nhà Máy, In Bảng Kê, Biên Bản).
 *
 * Bảng ChungTu (DU-LIEU.md):
 *   bản nháp  id "<công trình>:<loại>:nhap", phienBan 0, dieuChinh = phần người dùng chỉnh (giá, chiết khấu, ghi chú in…)
 *   bản chốt  id "<công trình>:<loại>:v<N>", phienBan N, anhChup = toàn bộ số liệu lúc chốt (in lại y nguyên, YC-056)
 * Bản in trên trình duyệt và ảnh chụp lúc chốt dùng CHUNG hàm anhChup() bên dưới, nên bản chốt in lại khớp từng số với lúc xem.
 *
 * dieuChinh theo loại:
 *   bao_gia  : xem DomBaoGia (donGia, giaTang, giaTam, giaPhuKien, chietKhau, vat, lamTron) + ngay, ghiChuIn
 *   dat_kinh : giaNhap (đ/m² nhà máy), giaNhapTang {id tầng: đ/m²}, nhaCungCap, ngay, ngayHenGiao, trangThai, ghiChuIn
 *   bang_ke, bien_ban : ngay, ghiChuIn
 */
const DomChungTu = (function () {
  'use strict';
  const C = () => DomChung;
  const LOAI = { bao_gia: 'Báo giá', dat_kinh: 'Đặt kính nhà máy', bang_ke: 'Bảng kê', bien_ban: 'Biên bản nghiệm thu' };
  const TIEU_DE = { bao_gia: 'Bảng Chốt Báo Giá Khách Hàng', dat_kinh: 'Bảng Đặt Hàng Nhà Máy', bang_ke: 'Bảng Kê Khối Lượng', bien_ban: 'Biên Bản Nghiệm Thu – Bàn Giao' };
  const TRANG_THAI_DON = [['nhap', 'Nháp'], ['da_gui', 'Đã gửi nhà máy'], ['da_nhan', 'Đã nhận kính']];
  const GHI_CHU_MAC_DINH = { bao_gia: 'Giá trên chưa bao gồm VAT', dat_kinh: '', bang_ke: '', bien_ban: '' };

  const idNhap = (ct, loai) => ct + ':' + loai + ':nhap';
  const idBan = (ct, loai, n) => ct + ':' + loai + ':v' + n;

  // ---------- Sửa phần điều chỉnh theo "đường dẫn" (gộp được khi hai người cùng sửa) ----------
  /*
   * doi = { 'donGia': 665000, 'giaTang.t1': 700000, 'chietKhau.giaTri': 5, 'ghiChuIn': '…' }; giá trị '' hoặc null = xóa.
   * goc = giá trị của đúng các đường dẫn đó lúc người này bắt đầu sửa. Ô đã bị người khác đổi (khác goc, khác giá trị mới)
   * thì không ghi, trả về trong xungDot. Đường dẫn tối đa 2 cấp; khóa chỉ gồm chữ, số, _ và -.
   */
  const KHOA = /^[\w\-]{1,40}$/;
  const SO_DON = ['donGia', 'giaNhap', 'chietKhau.giaTri', 'vat.phanTram'], SO_NHOM = ['giaTang', 'giaTam', 'giaPhuKien', 'giaNhapTang'];
  const DAI = { ghiChuIn: 500, nhaCungCap: 80 };
  const laSo = duong => SO_DON.indexOf(duong) >= 0 || (duong.indexOf('.') > 0 && SO_NHOM.indexOf(duong.split('.')[0]) >= 0);
  function giaTri(duong, v) {
    if (v === null || v === undefined || (typeof v === 'string' && !v.trim())) return ''; // trống luôn là trống (kể cả ô chọn)
    if (laSo(duong)) {
      if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : '';
      const s = String(v).trim();
      if (!s) return '';
      const n = C().so(s);
      return n !== null && n >= 0 ? n : '';
    }
    if (duong === 'chietKhau.kieu') return v === 'tien' ? 'tien' : 'phan_tram';
    if (duong === 'lamTron') return v === 'dong' ? 'dong' : 'tong';
    if (duong === 'trangThai') return TRANG_THAI_DON.some(t => t[0] === v) ? v : 'nhap';
    if (duong === 'ngay' || duong === 'ngayHenGiao') return C().isoNgay(v);
    return String(v).replace(/\r/g, '').slice(0, DAI[duong] || 200);
  }
  const gion = (a, b) => String(a === null || a === undefined ? '' : a) === String(b === null || b === undefined ? '' : b);
  function lay(dc, duong) {
    const p = duong.split('.');
    let o = dc;
    for (const k of p) { if (!o || typeof o !== 'object') return ''; o = o[k]; }
    return o === undefined || o === null ? '' : o;
  }
  function apDieuChinh(dcVao, doi, goc) {
    const dc = JSON.parse(JSON.stringify(dcVao && typeof dcVao === 'object' && !dcVao._loiJson ? dcVao : {}));
    const xungDot = [];
    let daAp = 0;
    Object.keys(doi || {}).forEach(duong => {
      const p = duong.split('.');
      if (p.length > 2 || !p.every(k => KHOA.test(k))) return;
      const moi = giaTri(duong, doi[duong]), cu = lay(dc, duong);
      if (gion(cu, moi)) return;
      if (goc && Object.prototype.hasOwnProperty.call(goc, duong) && !gion(cu, giaTri(duong, goc[duong]))) {
        xungDot.push({ duong, cuaBan: moi, hienTai: cu });
        return;
      }
      if (p.length === 1) { if (moi === '') delete dc[p[0]]; else dc[p[0]] = moi; }
      else {
        const o = dc[p[0]] && typeof dc[p[0]] === 'object' ? dc[p[0]] : (dc[p[0]] = {});
        if (moi === '') delete o[p[1]]; else o[p[1]] = moi;
        if (!Object.keys(o).length) delete dc[p[0]];
      }
      daAp++;
    });
    return { dieuChinh: dc, xungDot, daAp };
  }

  // ---------- Đặt kính nhà máy ----------
  /** Kích thước nhà máy từ DomSoDo.tinh() + giá nhập → tiền hàng nhập (giá vốn kính). */
  function datKinh(kq, dcVao) {
    const K = C(), dc = dcVao || {};
    const giaTang = dc.giaNhapTang || {}, chung = K.so(dc.giaNhap);
    const dong = kq.dong.map(d => {
      const g = giaTang[d.tangId] !== undefined ? K.so(giaTang[d.tangId]) : chung;
      return { stt: d.stt, tangId: d.tangId, tangTen: d.tangTen, tamId: d.tamId, kyHieu: d.kyHieu, kieuLap: d.kieuLap,
        rong: d.nmRong, cao: d.nmCao, m2Tam: d.nmM2Tam, sl: d.sl, m2: d.nmM2, truRong: d.truRong, truCao: d.truCao,
        ghiChu: d.ghiChuNM || '', giaNhap: g, tienNhap: d.nmM2 === null || g === null ? null : K.gon(d.nmM2 * g) };
    });
    const thieuGia = dong.filter(d => d.m2 !== null && d.giaNhap === null).length;
    return { dong, tongTam: K.cong(dong.map(d => (d.m2 === null ? 0 : d.sl))), tongM2: K.cong(dong.map(d => d.m2)),
      tienNhap: K.lamTron(K.cong(dong.map(d => d.tienNhap))), thieuGia, coGia: chung !== null || Object.keys(giaTang).length > 0 };
  }

  /**
   * Cảnh báo trước khi đặt kính (YC-057). Trả [{ muc: 'chan'|'canh_bao'|'thong_tin', cau }].
   * 'chan' = nên sửa trước khi chốt đơn (vẫn chốt được nếu người dùng xác nhận).
   */
  function canhBaoDatKinh(o) {
    const kq = o.kq, out = [], LY = DomSoDo.LY_DO;
    if (!kq.dong.length) out.push({ muc: 'chan', cau: 'Chưa có số đo nào.' });
    const xem = kq.canXem.filter(c => c.lyDo.some(l => l !== 'trong'));
    if (xem.length) out.push({ muc: 'chan', cau: xem.length + ' tấm cần xem lại ở tab Số đo (' + xem.slice(0, 3).map(c => (c.stt ? 'tấm ' + c.stt : 'tấm') + ': ' + c.lyDo.map(l => LY[l]).join(', ')).join('; ') + (xem.length > 3 ? '…' : '') + ').' });
    const trong = kq.canXem.filter(c => c.lyDo[0] === 'trong').length;
    if (trong) out.push({ muc: 'thong_tin', cau: trong + ' tấm trống không được đặt (dọn ở tab Số đo).' });
    if (!o.chotBaoGia) out.push({ muc: 'canh_bao', cau: 'Báo giá chưa chốt: khách chưa xác nhận số đo và giá.' });
    else if (o.khacBaoGia && o.khacBaoGia.coKhac) out.push({ muc: 'chan', cau: 'Số đo hoặc giá đã đổi so với báo giá đã chốt v' + o.chotBaoGia.phienBan + ' (' + tomTatKhac(o.khacBaoGia) + '). Chốt lại báo giá hoặc xem lại số đo.' });
    const dk = o.dk;
    if (dk && !dk.coGia) out.push({ muc: 'canh_bao', cau: 'Chưa nhập giá nhập/m²: chưa tính được tiền hàng nhập (giá vốn).' });
    else if (dk && dk.thieuGia) out.push({ muc: 'canh_bao', cau: dk.thieuGia + ' tấm chưa có giá nhập.' });
    const tuyChinh = (o.soDo && o.soDo.tang || []).filter(t => t.kieuLap === 'tuy_chinh');
    if (tuyChinh.length) out.push({ muc: 'thong_tin', cau: 'Tầng có mức trừ tùy chỉnh: ' + tuyChinh.map(t => (t.ten || '?') + ' (' + (t.truRong === undefined ? '?' : t.truRong) + '×' + (t.truCao === undefined ? '?' : t.truCao) + ')').join(', ') + '.' });
    let rieng = 0;
    (o.soDo && o.soDo.tang || []).forEach(t => { if (t.kieuLap !== 'phu_bi') t.tam.forEach(x => { if (C().so(x.truRong) !== null || C().so(x.truCao) !== null) rieng++; }); });
    if (rieng) out.push({ muc: 'thong_tin', cau: rieng + ' tấm có mức trừ riêng (khác mức của tầng).' });
    return out;
  }

  // Câu ngắn mô tả khác biệt (DomBaoGia.soSanh).
  function tomTatKhac(k) {
    if (!k || !k.coKhac) return 'không đổi';
    const p = [];
    if (k.them.length) p.push('thêm ' + k.them.length + ' dòng');
    if (k.bot.length) p.push('bỏ ' + k.bot.length + ' dòng');
    if (k.doi.length) p.push(k.doi.length + ' dòng đổi số');
    if (k.chenh) p.push('tổng ' + (k.chenh > 0 ? '+' : '−') + Math.abs(Math.round(k.chenh)).toLocaleString('vi-VN') + ' đ');
    return p.join(', ') || 'đổi thứ tự';
  }

  // ---------- Ảnh chụp: số liệu đủ để in (dùng cho xem trước VÀ lưu lúc chốt) ----------
  // Dòng "Loại sập" ghép loại sập + màu sơn ngoài như In Bảng Kê / Biên Bản cũ ("Sập màu ghi – Sơn ngoài màu: Đen mờ").
  function thongTin(ct) {
    const c = ct || {}, sap = String(c.loaiSap || '').trim(), son = String(c.mauSonNgoai || '').trim();
    return { id: c.id || '', tenKhach: c.tenKhach || '', sdt: c.sdt || '', diaChi: c.diaChi || '', loaiKinh: c.loaiKinh || '',
      loaiSap: sap + (son ? (sap ? '  –  ' : '') + 'Sơn ngoài màu: ' + son : ''), ngayLap: C().isoNgay(c.ngayLap) || '', luuY: c.luuY || '' };
  }
  const gonDongBG = d => ({ stt: d.stt, tangId: d.tangId, tangTen: d.tangTen, tamId: d.tamId, kyHieu: d.kyHieu, rong: d.rong, cao: d.cao,
    m2Tam: d.m2Tam, sl: d.sl, m2: d.m2, donGia: d.donGia, thanhTien: d.thanhTien });
  function gonBaoGia(bg) {
    return { dong: bg.dong.map(gonDongBG), phuKien: bg.phuKien.map(p => ({ id: p.id, ten: p.ten, donVi: p.donVi, sl: p.sl, donGia: p.donGia, thanhTien: p.thanhTien })),
      tongTam: bg.tongTam, tongM2: bg.tongM2, tienKinh: bg.tienKinh, tienPhuKien: bg.tienPhuKien, tamTinh: bg.tamTinh, chietKhau: bg.chietKhau,
      truocThue: bg.truocThue, vatPhanTram: bg.vatPhanTram, vat: bg.vat, tong: bg.tong, bangChu: bg.bangChu };
  }

  /**
   * o = { loai, congTrinh, congTy, soDo, truMacDinh, dieuChinh (của loại này), dcBaoGia (bảng kê nháp dùng),
   *       chotBaoGia: anhChup báo giá đã chốt mới nhất (bảng kê lấy từ đây), homNay }
   * Trả ảnh chụp: { loai, tieuDe, ngay, thongTin, congTy, ghiChuIn, tong, … riêng từng loại }.
   */
  function anhChup(o) {
    const K = C(), dc = o.dieuChinh || {};
    const kq = DomSoDo.tinh(o.soDo, { truMacDinh: o.truMacDinh });
    const ghi = dc.ghiChuIn !== undefined ? dc.ghiChuIn : GHI_CHU_MAC_DINH[o.loai] || '';
    const s = { loai: o.loai, tieuDe: TIEU_DE[o.loai], ngay: K.isoNgay(dc.ngay) || o.homNay || '', thongTin: thongTin(o.congTrinh),
      congTy: o.congTy || {}, ghiChuIn: ghi };
    if (o.loai === 'bao_gia') {
      const bg = DomBaoGia.tinh(kq, dc);
      s.bg = gonBaoGia(bg); s.tong = bg.tong; s.duGia = bg.duGia; s.thieuGia = bg.canXem.length;
    } else if (o.loai === 'dat_kinh') {
      const dk = datKinh(kq, dc);
      s.dk = dk; s.tong = dk.tienNhap; s.nhaCungCap = dc.nhaCungCap || ''; s.ngayHenGiao = K.isoNgay(dc.ngayHenGiao) || ''; s.trangThai = dc.trangThai || 'nhap';
    } else if (o.loai === 'bang_ke') {
      if (o.chotBaoGia && o.chotBaoGia.bg) { s.bg = o.chotBaoGia.bg; s.nguon = 'v' + o.chotBaoGia.phienBan; }
      else { s.bg = gonBaoGia(DomBaoGia.tinh(kq, o.dcBaoGia || {})); s.nguon = 'nhap'; }
      s.tong = s.bg.tong;
    } else if (o.loai === 'bien_ban') {
      const nt = DomSoDo.nghiemThu(o.soDo, kq);
      s.nt = { dong: nt.dong.map(d => ({ stt: d.stt, tamId: d.tamId, kyHieu: d.kyHieu, dat: d.dat, thucTe: d.thucTe, daNhap: d.daNhap, chenhSL: d.chenhSL, chenhM2: d.chenhM2 })),
        datTam: nt.datTam, thucTam: nt.thucTam, datM2: nt.datM2, thucM2: nt.thucM2, chenhM2: nt.chenhM2, chenhSL: nt.chenhSL, soDaNhap: nt.soDaNhap };
      s.tong = null;
    } else throw Error('Không có loại chứng từ ' + o.loai);
    return s;
  }

  /** Khác biệt giữa ảnh chụp đã chốt và bản đang xem (cùng loại). Báo giá/bảng kê so từng dòng; đặt kính so kích thước nhà máy. */
  function soSanh(cu, moi) {
    if (!cu || !moi) return null;
    if (cu.bg && moi.bg) return DomBaoGia.soSanh(cu.bg, moi.bg);
    if (cu.dk && moi.dk) {
      const ma = x => x.dong.map(d => Object.assign({}, d, { rong: d.rong, cao: d.cao, donGia: d.giaNhap, thanhTien: d.tienNhap }));
      return DomBaoGia.soSanh({ dong: ma(cu.dk), phuKien: [], tong: cu.dk.tienNhap }, { dong: ma(moi.dk), phuKien: [], tong: moi.dk.tienNhap });
    }
    if (cu.nt && moi.nt) {
      const ma = x => x.dong.map(d => ({ tamId: d.tamId, stt: d.stt, kyHieu: d.kyHieu, rong: d.thucTe.rong, cao: d.thucTe.cao, sl: d.thucTe.sl, donGia: null, thanhTien: null }));
      return DomBaoGia.soSanh({ dong: ma(cu.nt), phuKien: [], tong: 0 }, { dong: ma(moi.nt), phuKien: [], tong: 0 });
    }
    return null;
  }

  return { LOAI, TIEU_DE, TRANG_THAI_DON, GHI_CHU_MAC_DINH, idNhap, idBan, giaTri, lay, apDieuChinh, datKinh, canhBaoDatKinh, tomTatKhac, thongTin, anhChup, soSanh };
})();
