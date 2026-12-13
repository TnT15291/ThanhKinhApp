/**
 * domain/caiDat.js — quy tắc của màn Cài đặt (GĐ8, KE-HOACH 7.1): người dùng và vai trò, quyền chia sẻ file theo vai trò,
 * danh mục, quy trình bước, thông tin công ty trên bản in, nhóm Telegram, đọc Báo giá file khách cũ, giữ bản sao lưu.
 * Hàm thuần: không gọi dịch vụ Google.
 */
const DomCaiDat = (function () {
  'use strict';
  const C = () => DomChung;

  // ---------- Người dùng ----------
  const VAI_TRO = [
    ['quan_tri', 'Quản trị', 'Mọi việc, cả Cài đặt. Mặc định xem việc cả đội.'],
    ['nhan_vien', 'Nhân viên', 'Công trình, số đo, báo giá, thu chi. Mặc định xem Việc của tôi, chuyển sang Cả đội được.'],
    ['tho', 'Thợ', 'Chỉ thấy công trình và việc mình phụ trách; cập nhật bước, nhập số đo. Không thấy báo giá, giá nhập. Thu chi: chỉ thấy khoản mình đã thu / chi.'],
    ['xem', 'Xem', 'Chỉ xem, không sửa gì.']
  ];
  const TEN_VAI_TRO = {}; VAI_TRO.forEach(v => { TEN_VAI_TRO[v[0]] = v[1]; });
  const laEmail = s => /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i.test(String(s || '').trim());

  /**
   * Kiểm tra một người. o = { email, tenTho (tên), vaiTro, an, sdt }. ds = mọi người hiện có (để kiểm trùng), id = người đang sửa.
   * Gmail bắt buộc với mọi vai trò trừ Thợ (thợ không dùng app vẫn cần tên để giao việc). Tên bắt buộc trừ vai trò Xem.
   * Trả { ok, loi: {trường: câu}, sach }.
   */
  function kiemTraNguoi(o, ds, id) {
    const K = C(), loi = {}, sach = {};
    o = o || {};
    sach.email = String(o.email || '').trim().toLowerCase();
    sach.tenTho = String(o.tenTho || '').replace(/\s+/g, ' ').trim();
    sach.vaiTro = String(o.vaiTro || '').trim();
    sach.sdt = String(o.sdt || '').replace(/[^\d+]/g, '');
    sach.an = !!o.an;
    if (!TEN_VAI_TRO[sach.vaiTro]) loi.vaiTro = 'Chọn vai trò.';
    if (sach.email && !laEmail(sach.email)) loi.email = 'Gmail không đúng dạng (vd: ten@gmail.com).';
    if (!sach.email && sach.vaiTro && sach.vaiTro !== 'tho') loi.email = 'Cần Gmail để đăng nhập app.';
    if (!sach.tenTho && sach.vaiTro !== 'xem') loi.tenTho = 'Cần tên (tên này điền vào ô Người phụ trách của bước).';
    if (sach.tenTho.length > 40) loi.tenTho = 'Tên tối đa 40 ký tự.';
    if (/[,;\/+&]/.test(sach.tenTho) || /\svà\s/i.test(sach.tenTho)) loi.tenTho = 'Tên không chứa dấu , ; / + & hay chữ "và" (dùng để ghi nhiều người một bước).';
    const khac = (ds || []).filter(x => x.id !== id);
    if (sach.email && khac.some(x => String(x.email || '').toLowerCase() === sach.email)) loi.email = 'Gmail này đã có trong danh sách.';
    if (sach.tenTho && khac.some(x => !x.an && K.fold(x.tenTho) === K.fold(sach.tenTho))) loi.tenTho = 'Đã có người tên "' + sach.tenTho + '". Thêm họ hoặc chữ phân biệt (vd: Tuấn A).';
    return { ok: !Object.keys(loi).length, loi, sach };
  }

  /**
   * Không để app mất quản trị: sau thay đổi phải còn ít nhất 1 quản trị đang dùng có Gmail; quản trị không tự hạ quyền / ẩn chính mình.
   * Trả câu lỗi hoặc ''.
   */
  function kiemTraQuanTri(ds, id, moi, emailToi) {
    const sau = (ds || []).map(x => (x.id === id ? Object.assign({}, x, moi) : x));
    if (id === null || id === undefined) sau.push(moi);
    if (!sau.some(x => !x.an && x.vaiTro === 'quan_tri' && x.email)) return 'Phải còn ít nhất một Quản trị đang dùng.';
    const cu = (ds || []).find(x => x.id === id);
    if (cu && emailToi && String(cu.email || '').toLowerCase() === emailToi && (moi.an || moi.vaiTro !== 'quan_tri')) return 'Không tự hạ quyền hay ẩn chính tài khoản đang dùng. Nhờ một quản trị khác làm.';
    return '';
  }

  /**
   * Quyền trên các file Drive theo vai trò (KE-HOACH 3.4, 7.1). Web App chạy dưới quyền người dùng nên ai ghi dữ liệu phải có quyền Sửa file Dữ liệu.
   * Trả { duLieu, mauIn, hoSo, saoLuu }: 'sua' | 'xem' | null (không có quyền). Người bị ẩn: mọi mục null.
   */
  function quyenFile(vaiTro, an) {
    if (an || !TEN_VAI_TRO[vaiTro]) return { duLieu: null, mauIn: null, hoSo: null, saoLuu: null };
    if (vaiTro === 'xem') return { duLieu: 'xem', mauIn: 'xem', hoSo: 'xem', saoLuu: null };
    if (vaiTro === 'tho') return { duLieu: 'sua', mauIn: 'xem', hoSo: 'sua', saoLuu: null }; // hoSo Sửa: thợ tải ảnh lên (GĐ12)
    if (vaiTro === 'nhan_vien') return { duLieu: 'sua', mauIn: 'xem', hoSo: 'sua', saoLuu: null };
    return { duLieu: 'sua', mauIn: 'sua', hoSo: 'sua', saoLuu: 'sua' };
  }
  // Việc cần làm để quyền hiện tại (hienTai: 'sua'|'xem'|null|'chu') thành quyền muốn: [] hoặc ['bo_sua'|'bo_xem'|'them_sua'|'them_xem'].
  function viecChiaSe(hienTai, muon) {
    if (hienTai === 'chu' || hienTai === muon) return [];
    const v = [];
    if (hienTai === 'sua') v.push('bo_sua');
    if (hienTai === 'xem' && muon !== 'sua') v.push('bo_xem');
    if (muon === 'sua') v.push('them_sua');
    else if (muon === 'xem') v.push('them_xem');
    return v;
  }

  // ---------- Danh mục ----------
  // [loai, tên, có giá mặc định, có đơn vị]
  const LOAI_DM = [
    ['loai_kinh', 'Loại kính', true, false],
    ['phu_kien', 'Phụ kiện', true, true],
    ['loai_sap', 'Loại sập', false, false],
    ['mau_son', 'Màu sơn', false, false],
    ['nha_cung_cap', 'Nhà cung cấp', false, false],
    ['vi_tri_tang', 'Vị trí tầng', false, false],
    ['vat_tu', 'Vật tư', true, true],
    ['trang_thai', 'Trạng thái thêm của bước', false, false]
  ];
  // Ô thêm theo loại (câu 12, chốt 11/12/2026): [cột DanhMuc, nhãn, dài tối đa].
  const TRUONG_THEM = {
    nha_cung_cap: [['sdt', 'Số điện thoại', 20], ['ghiChu', 'Vật tư cung cấp', 200]],
    vat_tu: [['nhaCungCap', 'Nhà cung cấp mặc định', 120]]
  };
  const LOAI = {}; LOAI_DM.forEach(l => { LOAI[l[0]] = { ten: l[1], gia: l[2], donVi: l[3], them: TRUONG_THEM[l[0]] || [] }; });
  /**
   * Vật tư cố định của đơn vật tư (mã = khóa dòng tự tính của DomVatTu.dongDon): luôn hiện trong danh mục Vật tư, đặt giá / nhà cung cấp
   * mặc định cho từng mục. Vật tư khác (hộp 40×40, vít…) thêm như mục thường, đơn khớp theo tên.
   */
  const VAT_TU_CO_DINH = [['SAP', 'Sập nhôm (cây 6 m)', 'cây'], ['SON', 'Sơn sập (cắt phôi + sơn)', 'cây'], ['KEO', 'Keo silicone', 'chai'],
    ['BAT_TO', 'Bát to', 'cái'], ['BAT_NHO', 'Bát nhỏ', 'cái'], ['KEP', 'Kẹp thay bát', 'cái'], ['DINH_VI', 'Cặp định vị', 'cặp'],
    ['V_INOX', 'V inox', 'cây'], ['THANH_GIANG', 'Thanh giằng', 'cái']];
  const laVatTuCoDinh = ma => VAT_TU_CO_DINH.some(v => v[0] === ma);
  /** Danh mục Vật tư để hiện: mục cố định chưa lưu thì thêm chỗ trống (chuaLuu) theo đúng thứ tự, rồi các mục tự thêm. */
  function dsVatTu(ds) {
    const co = new Map((ds || []).map(x => [x.ma, x]));
    return VAT_TU_CO_DINH.map(v => co.get(v[0]) || { ma: v[0], ten: v[1], donVi: v[2], giaMacDinh: null, nhaCungCap: '', chuaLuu: true, coDinh: true })
      .map(x => Object.assign({ coDinh: true }, x)).concat((ds || []).filter(x => !laVatTuCoDinh(x.ma)));
  }

  // Đọc tiền gõ tay: "850000", "850.000", "850k", "1,2tr". Có DomCongNo.docTien thì dùng (cùng cách với phiếu thu).
  function docGia(v) {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    if (typeof DomCongNo !== 'undefined' && DomCongNo.docTien) return DomCongNo.docTien(v);
    const n = C().so(v); return n === null ? null : Math.round(n);
  }

  /** Một mục danh mục. o = { ten, giaMacDinh, donVi, an }. ds = các mục cùng loại. Trả { ok, loi, sach }. */
  function kiemTraMuc(loai, o, ds, ma) {
    const K = C(), loi = {}, sach = {}, L = LOAI[loai];
    if (!L) return { ok: false, loi: { loai: 'Không có loại danh mục ' + loai + '.' }, sach };
    o = o || {};
    sach.ten = String(o.ten || '').replace(/\s+/g, ' ').trim();
    if (!sach.ten) loi.ten = 'Cần tên.';
    else if (sach.ten.length > 120) loi.ten = 'Tên tối đa 120 ký tự.';
    else if ((ds || []).some(x => x.ma !== ma && K.fold(x.ten) === K.fold(sach.ten))) loi.ten = 'Đã có "' + sach.ten + '" trong ' + L.ten.toLowerCase() + '.';
    if (L.gia) {
      const g = docGia(o.giaMacDinh);
      if (o.giaMacDinh !== undefined && String(o.giaMacDinh).trim() !== '' && (g === null || g < 0)) loi.giaMacDinh = 'Giá không đúng (vd: 850000, 850k).';
      else sach.giaMacDinh = g;
    }
    if (L.donVi) sach.donVi = String(o.donVi || '').trim().slice(0, 20);
    L.them.forEach(([k, , dai]) => {
      if (o[k] === undefined) return;
      const v = String(o[k] === null ? '' : o[k]).replace(/\s+/g, ' ').trim();
      if (k === 'sdt' && v && !/^[\d+][\d .\-]{5,19}$/.test(v)) loi.sdt = 'Số điện thoại chưa đúng.';
      sach[k] = v.slice(0, dai);
    });
    if (o.an !== undefined) sach.an = !!o.an;
    return { ok: !Object.keys(loi).length, loi, sach };
  }

  // Mã mới không trùng: bước "b12", "b13"…; danh mục khác "m001"… (mã không đổi khi đổi tên hay sắp xếp).
  function maMoi(loai, ds) {
    const tien = loai === 'buoc' ? 'b' : 'm', w = loai === 'buoc' ? 2 : 3;
    let max = 0;
    (ds || []).forEach(x => { const m = new RegExp('^' + tien + '(\\d+)$').exec(String(x.ma || '')); if (m) max = Math.max(max, Number(m[1])); });
    return tien + String(max + 1).padStart(w, '0');
  }

  /**
   * Dán nhiều dòng vào danh mục: "Kính cường lực 10mm<TAB>850000" hoặc "Kính 8.38 trà - 665.000". Trả [{ ten, giaMacDinh, donVi }].
   * Phụ kiện có thể có đơn vị ở cột giữa: "V inox<TAB>cây<TAB>270000".
   */
  function phanTichDan(text, loai) {
    const out = [];
    String(text || '').replace(/\r/g, '').split('\n').forEach(raw => {
      const line = raw.trim();
      if (!line) return;
      // Nhà cung cấp: "Tên<TAB>SĐT<TAB>vật tư cung cấp" (hoặc cách nhau dấu phẩy khi không có TAB: "Nhôm Việt, 0912 345 678, sập").
      if (loai === 'nha_cung_cap') {
        const c = (line.indexOf('\t') >= 0 ? line.split('\t') : line.split(/\s*[,;|]\s*/)).map(x => x.trim()).filter(x => x !== '');
        const i = c.findIndex((x, j) => j > 0 && /^[\d+][\d .\-]{5,19}$/.test(x));
        out.push({ ten: c[0], sdt: i > 0 ? c[i] : '', ghiChu: c.filter((x, j) => j > 0 && j !== i).join(', ') });
        return;
      }
      let cot = line.split('\t').map(x => x.trim()).filter(x => x !== '');
      if (cot.length === 1) { const m = /^(.*?)\s*(?:[-–:=|]\s*)?(\d[\d.,]*\s*(?:k|tr|triệu|nghìn|đ|vnđ)?)\s*$/i.exec(line); if (m && m[1]) cot = [m[1].replace(/[-–:=|]\s*$/, '').trim(), m[2]]; }
      const giaO = cot.length > 1 ? cot[cot.length - 1] : '', gia = giaO ? docGia(giaO) : null;
      if (cot.length > 1 && gia === null) { out.push({ ten: cot.join(' ').trim() }); return; }
      out.push({ ten: cot[0], giaMacDinh: gia, donVi: cot.length > 2 ? cot[1] : '' });
    });
    return out;
  }

  // ---------- Quy trình bước ----------
  /** Kiểm tra một bước: o = { ten, thuTien, lich, an }. ds = danh mục bước. */
  function kiemTraBuoc(o, ds, ma) {
    const K = C(), loi = {}, sach = {};
    o = o || {};
    if (o.ten !== undefined || !ma) {
      sach.ten = String(o.ten || '').replace(/\s+/g, ' ').trim();
      if (!sach.ten) loi.ten = 'Cần tên bước.';
      else if (sach.ten.length > 120) loi.ten = 'Tên bước tối đa 120 ký tự.';
      else if ((ds || []).some(x => x.ma !== ma && !x.an && K.fold(x.ten) === K.fold(sach.ten))) loi.ten = 'Đã có bước "' + sach.ten + '".';
    }
    if (o.thuTien !== undefined) sach.thuTien = !!o.thuTien;
    if (o.lich !== undefined) {
      const l = String(o.lich || '');
      if (l && (typeof DomLich === 'undefined' ? ['do', 'giao', 'lap', 'thu', 'khac', 'khong'] : DomLich.HOP_LE).indexOf(l) < 0) loi.lich = 'Nhóm lịch không hợp lệ.';
      else sach.lich = l;
    }
    if (o.an !== undefined) sach.an = !!o.an;
    if (sach.an && ds && ds.filter(x => !x.an && x.ma !== ma).length < 1) loi.an = 'Quy trình phải còn ít nhất một bước.';
    return { ok: !Object.keys(loi).length, loi, sach };
  }

  // Sắp xếp: maTheoThuTu = mã theo thứ tự mới (mục không nêu giữ sau cùng, theo thứ tự cũ). Trả [{ma, thuTu}] chỉ mục đổi.
  function datThuTu(ds, maTheoThuTu) {
    const cu = (ds || []).slice().sort((a, b) => (Number(a.thuTu) || 0) - (Number(b.thuTu) || 0));
    const daNeu = new Set(maTheoThuTu || []);
    const moi = (maTheoThuTu || []).filter(ma => cu.some(x => x.ma === ma)).concat(cu.filter(x => !daNeu.has(x.ma)).map(x => x.ma));
    const out = [];
    moi.forEach((ma, i) => { const x = cu.find(y => y.ma === ma); if (Number(x.thuTu) !== i + 1) out.push({ ma, thuTu: i + 1 }); });
    return out;
  }

  // ---------- Thông tin công ty (đầu trang bản in) ----------
  const TRUONG_CTY = [
    ['ten', 'Tên công ty', 120], ['diaChi', 'Địa chỉ', 200], ['dienThoai', 'Điện thoại / hotline', 60], ['maSoThue', 'Mã số thuế', 20],
    ['email', 'Email', 80], ['website', 'Website', 80],
    ['soTaiKhoan', 'Số tài khoản', 30], ['nganHang', 'Ngân hàng', 80], ['chuTaiKhoan', 'Chủ tài khoản', 80],
    ['nguoiDaiDien', 'Người đại diện ký', 60], ['chucVu', 'Chức vụ', 40], ['logo', 'Logo (link ảnh)', 300]
  ];
  function kiemTraCongTy(o) {
    const loi = {}, sach = {};
    o = o || {};
    TRUONG_CTY.forEach(([k, t, max]) => {
      const v = String(o[k] === undefined || o[k] === null ? '' : o[k]).replace(/\s+/g, ' ').trim();
      if (v.length > max) loi[k] = t + ' tối đa ' + max + ' ký tự.';
      sach[k] = v;
    });
    if (!sach.ten) loi.ten = 'Cần tên công ty.';
    if (sach.email && !laEmail(sach.email)) loi.email = 'Email không đúng dạng.';
    if (sach.logo && !/^https:\/\/\S+$/i.test(sach.logo)) loi.logo = 'Logo cần là link ảnh bắt đầu bằng https://';
    if (sach.soTaiKhoan && !/^[\d\s.-]{4,30}$/.test(sach.soTaiKhoan)) loi.soTaiKhoan = 'Số tài khoản chỉ gồm chữ số.';
    return { ok: !Object.keys(loi).length, loi, sach };
  }
  /** Các dòng đầu trang bản in, bỏ ô trống. Trả { ten, dong: [chữ], taiKhoan: chữ | '', logo }. */
  function dongCongTy(c) {
    c = c || {};
    const noi = a => a.filter(Boolean).join(' · ');
    const dong = [
      c.diaChi ? 'Địa chỉ: ' + c.diaChi : '',
      noi([c.dienThoai ? 'Điện thoại: ' + c.dienThoai : '', c.maSoThue ? 'MST: ' + c.maSoThue : '']),
      noi([c.email ? 'Email: ' + c.email : '', c.website || ''])
    ].filter(Boolean);
    const taiKhoan = c.soTaiKhoan ? 'Số TK ' + c.soTaiKhoan + (c.nganHang ? ' – ' + c.nganHang : '') + (c.chuTaiKhoan ? ' – Chủ TK: ' + c.chuTaiKhoan : '') : '';
    return { ten: c.ten || '', dong, taiKhoan, logo: c.logo || '', nguoiDaiDien: c.nguoiDaiDien || '', chucVu: c.chucVu || '' };
  }

  // ---------- Telegram (giữ cách của V2: nhiều nhóm, mỗi nhóm tên + chat id + bot token; một nhóm mặc định) ----------
  const laToken = t => /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(String(t || '').trim());
  const cheToken = t => { const s = String(t || ''); return s ? s.split(':')[0] + ':…' + s.slice(-4) : ''; };
  /** o = { ten, chatId, token }. token trống khi sửa = giữ token cũ (coToken). ds = các nhóm hiện có. */
  function kiemTraNhomTG(o, ds, id, coToken) {
    const K = C(), loi = {}, sach = {};
    o = o || {};
    sach.ten = String(o.ten || '').trim().slice(0, 60);
    sach.chatId = String(o.chatId || '').trim();
    sach.token = String(o.token || '').trim();
    if (!sach.ten) loi.ten = 'Cần tên nhóm.';
    else if ((ds || []).some(x => x.id !== id && K.fold(x.ten) === K.fold(sach.ten))) loi.ten = 'Đã có nhóm tên "' + sach.ten + '".';
    if (!/^-?\d{5,20}$/.test(sach.chatId) && !/^@[A-Za-z0-9_]{4,}$/.test(sach.chatId)) loi.chatId = 'Chat ID là số (nhóm thường có dấu trừ, vd -1001234567890) hoặc @tenkenh.';
    if (!sach.token && !coToken) loi.token = 'Nhập bot token (lấy từ @BotFather).';
    else if (sach.token && !laToken(sach.token)) loi.token = 'Bot token không đúng dạng (vd 123456789:AAH…).';
    return { ok: !Object.keys(loi).length, loi, sach };
  }

  // ---------- Đọc Báo giá file khách cũ (V2.3/V2.4, sheet "Bảng Chốt Báo Giá Khách Hàng") ----------
  /**
   * rows = giá trị sheet (hàng 1 = dòng 1). Bố cục file mẫu: A1 tên công ty, A2 "Địa chỉ: …", A3 "Điện Thoại: …"; C5 khách, C7 loại kính,
   * C8 loại sập; từ hàng 13: tấm (C rộng, D cao là số, H đơn giá) và phụ kiện (C là chữ, H đơn giá); dừng ở hàng "TỔNG".
   * Trả { khach, loaiKinh, loaiSap, donGia (giá tấm dùng nhiều nhất), phuKien: [{ten, gia}], congTy: {ten, diaChi, dienThoai} }.
   */
  function docBaoGiaCu(rows) {
    const K = C(), o = (r, c) => { const x = rows[r - 1] && rows[r - 1][c - 1]; return x === null || x === undefined ? '' : x; };
    const chu = v => String(v).replace(/\s+/g, ' ').trim();
    const sau = (v, nhan) => chu(v).replace(new RegExp('^' + nhan + '\\s*:?\\s*', 'i'), '').replace(/[.\s]+$/, '');
    const kq = { khach: chu(o(5, 3)), loaiKinh: chu(o(7, 3)), loaiSap: chu(o(8, 3)), donGia: null, phuKien: [],
      congTy: { ten: chu(o(1, 1)), diaChi: sau(o(2, 1), 'Địa chỉ'), dienThoai: sau(o(3, 1), 'Điện thoại') } };
    const dem = new Map();
    for (let r = 13; r <= rows.length; r++) {
      if (/^t[oổ]ng/i.test(K.fold(o(r, 1)))) break;
      const rong = K.so(o(r, 3)), cao = K.so(o(r, 4)), gia = K.so(o(r, 8));
      if (rong !== null && cao !== null) { if (gia > 0) dem.set(gia, (dem.get(gia) || 0) + 1); continue; }
      const ten = chu(o(r, 3));
      if (ten && rong === null && gia !== null && gia >= 0 && !kq.phuKien.some(p => K.fold(p.ten) === K.fold(ten))) kq.phuKien.push({ ten, gia: Math.round(gia) });
    }
    let max = 0;
    dem.forEach((n, g) => { if (n > max) { max = n; kq.donGia = Math.round(g); } });
    return kq;
  }
  /**
   * Gộp kết quả nhiều file thành gợi ý cho danh mục. dm = danh mục hiện có { loai_kinh: [...], phu_kien: [...], loai_sap: [...] }.
   * Giá gợi ý = giá gặp nhiều nhất (bằng nhau thì lấy của file sau). Trả { loai_kinh: [{ten, gia, soFile, giaKhac: [..], daCo, giaHienTai}], phu_kien, loai_sap }.
   */
  function gopGoiY(ds, dm) {
    const K = C(), out = { loai_kinh: [], phu_kien: [], loai_sap: [] };
    const them = (loai, ten, gia) => {
      if (!ten) return;
      let x = out[loai].find(y => K.fold(y.ten) === K.fold(ten));
      if (!x) { x = { ten, dem: new Map(), soFile: 0 }; out[loai].push(x); }
      x.soFile++;
      if (gia !== null && gia !== undefined) x.dem.set(gia, (x.dem.get(gia) || 0) + 1);
    };
    (ds || []).forEach(f => {
      them('loai_kinh', f.loaiKinh, f.donGia);
      them('loai_sap', f.loaiSap, null);
      (f.phuKien || []).forEach(p => them('phu_kien', p.ten, p.gia));
    });
    Object.keys(out).forEach(loai => {
      const coSan = (dm && dm[loai]) || [];
      out[loai] = out[loai].map(x => {
        let gia = null, n = 0;
        x.dem.forEach((c, g) => { if (c >= n) { n = c; gia = g; } });
        const cu = coSan.find(y => K.fold(y.ten) === K.fold(x.ten));
        return { ten: x.ten, gia, soFile: x.soFile, giaKhac: Array.from(x.dem.keys()).filter(g => g !== gia).sort((a, b) => a - b),
          daCo: !!cu, ma: cu ? cu.ma : '', giaHienTai: cu && cu.giaMacDinh !== undefined ? cu.giaMacDinh : null };
      }).sort((a, b) => b.soFile - a.soFile || a.ten.localeCompare(b.ten, 'vi'));
    });
    return out;
  }
  // Lấy id file Google từ link hoặc id dán vào (mỗi dòng một file).
  function idFile(s) { const m = /\/d\/([-\w]{20,})/.exec(String(s || '')) || /\/folders\/([-\w]{20,})/.exec(String(s || '')) || /[?&]id=([-\w]{20,})/.exec(String(s || '')) || /^\s*([-\w]{25,})\s*$/.exec(String(s || '')); return m ? m[1] : ''; }
  const laThuMuc = s => /\/folders\//.test(String(s || ''));

  // ---------- Sao lưu: giữ 30 bản ngày + 12 bản tháng (KE-HOACH 3.6) ----------
  /**
   * ds = [{ id, ngay: 'yyyy-mm-dd', luc (ISO, để chọn bản mới nhất trong ngày) }]. homNay = 'yyyy-mm-dd'.
   * Giữ: bản mới nhất của mỗi ngày trong 30 ngày gần nhất; bản mới nhất của mỗi tháng trong 12 tháng gần nhất (tính cả tháng này).
   * Trả { giu: [id], xoa: [id] }.
   */
  function chonXoaSaoLuu(ds, homNay, soNgay, soThang) {
    const K = C(), nNgay = soNgay || 30, nThang = soThang || 12;
    const tuNgay = K.isoCong(homNay, -(nNgay - 1));
    const thangDau = (() => { const y = Number(homNay.slice(0, 4)), m = Number(homNay.slice(5, 7)) - 1 - (nThang - 1); const yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12; return yy + '-' + String(mm + 1).padStart(2, '0'); })();
    const xep = (ds || []).slice().sort((a, b) => String(b.luc || b.ngay).localeCompare(String(a.luc || a.ngay)));
    const giu = new Set(), ngayDaCo = new Set(), thangDaCo = new Set();
    xep.forEach(x => {
      if (x.ngay >= tuNgay && x.ngay <= homNay && !ngayDaCo.has(x.ngay)) { ngayDaCo.add(x.ngay); giu.add(x.id); }
      const th = x.ngay.slice(0, 7);
      if (th >= thangDau && !thangDaCo.has(th)) { thangDaCo.add(th); giu.add(x.id); }
      if (x.ngay > homNay) giu.add(x.id); // ngày trong tương lai (đồng hồ lệch): không xóa
    });
    return { giu: xep.filter(x => giu.has(x.id)).map(x => x.id), xoa: xep.filter(x => !giu.has(x.id)).map(x => x.id) };
  }

  return { VAI_TRO, TEN_VAI_TRO, laEmail, kiemTraNguoi, kiemTraQuanTri, quyenFile, viecChiaSe,
    LOAI_DM, LOAI, TRUONG_THEM, VAT_TU_CO_DINH, laVatTuCoDinh, dsVatTu, docGia, kiemTraMuc, maMoi, phanTichDan, kiemTraBuoc, datThuTu,
    TRUONG_CTY, kiemTraCongTy, dongCongTy, laToken, cheToken, kiemTraNhomTG, docBaoGiaCu, gopGoiY, idFile, laThuMuc, chonXoaSaoLuu };
})();
