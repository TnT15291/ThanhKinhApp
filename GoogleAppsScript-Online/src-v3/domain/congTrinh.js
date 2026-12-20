/**
 * domain/congTrinh.js — thông tin công trình, dòng của màn Công trình (bảng tiến độ + danh sách), bộ lọc.
 */
const DomCongTrinh = (function () {
  'use strict';
  const C = () => DomChung;

  // Các trường người dùng sửa được (bảng CongTrinh). Thứ tự = thứ tự ô C5:C10 của file mẫu cho phần dán không có nhãn.
  const TRUONG = [
    ['tenKhach', 'Khách hàng'], ['diaChi', 'Địa chỉ thi công'], ['loaiKinh', 'Chủng loại kính'], ['loaiSap', 'Loại sập'],
    ['ngayLap', 'Ngày lắp đặt'], ['luuY', 'Lưu ý'], ['sdt', 'Số điện thoại'], ['mauSonNgoai', 'Màu sơn ngoài'],
    ['ngayDat', 'Ngày đặt'], ['linkDrive', 'Link thư mục ảnh/video']
  ];
  const TEN_TRUONG = {}; TRUONG.forEach(t => { TEN_TRUONG[t[0]] = t[1]; });
  // Màu keo (17/12/2026): chỉ ở form thông số đầu Số đo, không có trong Sửa thông tin / Dán thông tin. Trống = theo màu sập.
  TEN_TRUONG.mauKeo = 'Màu keo';
  const THU_TU_DAN = ['tenKhach', 'diaChi', 'loaiKinh', 'loaiSap', 'ngayLap', 'luuY'];
  // Nhãn (đã bỏ dấu) → trường. Nhãn dài đứng trước để "dia chi thi cong" không bị "dia chi" bắt nhầm phần còn lại.
  const NHAN = [
    ['so dien thoai', 'sdt'], ['dien thoai', 'sdt'], ['sdt', 'sdt'], ['dt', 'sdt'],
    ['khach hang', 'tenKhach'], ['ten khach', 'tenKhach'], ['khach', 'tenKhach'], ['chu nha', 'tenKhach'],
    ['dia chi thi cong', 'diaChi'], ['dia chi', 'diaChi'], ['cong trinh', 'diaChi'],
    ['chung loai kinh', 'loaiKinh'], ['loai kinh', 'loaiKinh'], ['kinh', 'loaiKinh'],
    ['loai sap', 'loaiSap'], ['sap', 'loaiSap'], ['mau son ngoai', 'mauSonNgoai'], ['mau son', 'mauSonNgoai'],
    ['ngay lap dat', 'ngayLap'], ['ngay lap', 'ngayLap'], ['ngay dat', 'ngayDat'],
    ['luu y', 'luuY'], ['ghi chu', 'luuY'], ['link', 'linkDrive'], ['drive', 'linkDrive']
  ];
  const laSdt = s => /^(\+?84|0)\d{8,10}$/.test(String(s).replace(/[\s.\-()]/g, ''));
  const chuanSdt = s => { let x = String(s || '').replace(/[\s.\-()]/g, ''); if (/^\+?84/.test(x)) x = '0' + x.replace(/^\+?84/, ''); return x; };

  /**
   * Đọc chữ dán vào ô "Dán thông tin": 6 dòng của file mẫu (có hoặc không có nhãn "Khách hàng:" …),
   * chép từ Zalo, hoặc hàng chép từ Sheets ("Khách hàng:<tab><tab>Đồng Hải Phát").
   * Trả { giaTri: {trường: chữ}, nhan: [trường đọc theo nhãn], canXem: [câu báo] }.
   */
  function phanTichThongTin(text) {
    const K = C(), giaTri = {}, nhan = [], canXem = [], khongNhan = [];
    String(text || '').replace(/\r/g, '').split('\n').forEach(raw => {
      const line = raw.replace(/\t+/g, '\t').trim();
      if (!line) return;
      if (/^https?:\/\//i.test(line)) { giaTri.linkDrive = line; return; }
      const m = /^([^:\t]{1,40}?)\s*[:\t]\s*([\s\S]*)$/.exec(line);
      if (m) {
        const f = K.fold(m[1]).replace(/[^a-z ]/g, '').trim(), hit = NHAN.find(n => f === n[0] || f.indexOf(n[0] + ' ') === 0 && n[0].length > 3);
        if (hit) {
          const v = m[2].replace(/^[\s:\t]+/, '').trim();
          if (v && !giaTri[hit[1]]) { giaTri[hit[1]] = v; nhan.push(hit[1]); }
          return;
        }
      }
      if (laSdt(line) && !giaTri.sdt) { giaTri.sdt = line; return; }
      khongNhan.push(line);
    });
    const trong = THU_TU_DAN.filter(k => !giaTri[k]);
    khongNhan.forEach((v, i) => {
      if (i < trong.length) giaTri[trong[i]] = v;
      else giaTri.luuY = (giaTri.luuY ? giaTri.luuY + '\n' : '') + v;
    });
    if (giaTri.sdt) giaTri.sdt = chuanSdt(giaTri.sdt);
    ['ngayLap', 'ngayDat'].forEach(k => {
      if (!giaTri[k]) return;
      const iso = K.isoNgay(giaTri[k]);
      if (iso) giaTri[k] = iso; else { canXem.push(TEN_TRUONG[k] + ' "' + giaTri[k] + '" không phải ngày, đã chuyển vào Lưu ý.'); giaTri.luuY = (giaTri.luuY ? giaTri.luuY + '\n' : '') + TEN_TRUONG[k] + ': ' + giaTri[k]; delete giaTri[k]; }
    });
    return { giaTri, nhan, canXem };
  }

  // Kiểm tra trước khi lưu. Trả { ok, loi: {trường: câu báo}, sach: bản đã chuẩn hóa (chỉ các trường có trong o) }.
  function kiemTra(o) {
    const K = C(), loi = {}, sach = {};
    Object.keys(o || {}).forEach(k => {
      if (!TEN_TRUONG[k]) return;
      let v = o[k] === null || o[k] === undefined ? '' : String(o[k]);
      v = k === 'luuY' ? v.replace(/\r/g, '').trim() : v.replace(/\s+/g, ' ').trim();
      if (k === 'sdt' && v) { v = chuanSdt(v); if (!/^0\d{8,10}$/.test(v)) loi.sdt = 'Số điện thoại cần 9–11 chữ số, bắt đầu bằng 0.'; }
      if ((k === 'ngayLap' || k === 'ngayDat') && v) { const iso = K.isoNgay(v); if (iso) v = iso; else loi[k] = 'Ngày không hợp lệ (gõ dạng 07/12/2026).'; }
      if (k === 'linkDrive' && v && !/^https?:\/\//i.test(v)) loi.linkDrive = 'Link phải bắt đầu bằng http.';
      if (v.length > 2000) loi[k] = 'Quá dài.';
      sach[k] = v;
    });
    if ('tenKhach' in sach && !sach.tenKhach) loi.tenKhach = 'Cần tên khách hàng.';
    return { ok: !Object.keys(loi).length, loi, sach };
  }

  // ---------- Màn Công trình ----------
  // 5 cột của bảng tiến độ theo mã bước mặc định (KE-HOACH 4.2). Bước lạ (thêm ở GĐ8) xếp theo vị trí.
  const GIAI_DOAN = [
    { ten: 'Tiếp nhận & đo', buoc: ['b01', 'b02'] }, { ten: 'Báo giá & cọc', buoc: ['b03'] },
    { ten: 'Sản xuất & vật tư', buoc: ['b04', 'b05'] }, { ten: 'Giao & thi công', buoc: ['b06', 'b07', 'b08'] },
    { ten: 'Thu tiền', buoc: ['b09', 'b10', 'b11'] }
  ];
  function giaiDoanCuaBuoc(ma, so, n) {
    const i = GIAI_DOAN.findIndex(g => g.buoc.indexOf(ma) >= 0);
    return i >= 0 ? i : Math.min(GIAI_DOAN.length - 1, Math.floor((so - 1) / Math.max(n, 1) * GIAI_DOAN.length));
  }
  const soNgay = (tu, den) => Math.round((Date.parse(den + 'T00:00:00Z') - Date.parse(tu + 'T00:00:00Z')) / 864e5);

  /**
   * Một dòng cho màn Công trình. du = { dsBuoc, buocTheoCT: Map(id → [Buoc]), thanhToan: [ThanhToan], homNay }.
   * cham: trạng thái từng bước để vẽ thanh 11 đoạn: xong | dang | su_co | qua_han | huy | chua.
   */
  function dong(ct, du) {
    const K = C(), buocCT = du.buocTheoCT.get(ct.id) || [];
    const td = DomTienDo.tomTat(du.dsBuoc, buocCT, ct), tien = DomCongNo.tinh(ct, du.thanhToan, []);
    let quaHan = 0;
    const cham = td.dong.map(b => {
      if (b.khoa === 'chua_lam' && b.ngay && b.ngay < du.homNay) { quaHan = Math.max(quaHan, soNgay(b.ngay, du.homNay)); return 'qua_han'; }
      return b.khoa === 'da_xong' ? 'xong' : b.khoa === 'su_co' ? 'su_co' : b.khoa === 'da_huy' ? 'huy' : b.khoa === 'chua_lam' ? 'chua' : 'dang';
    });
    const bh = td.buocHienTai;
    const nguoi = [];
    td.dong.forEach(b => { if (b.khoa !== 'da_xong' && b.khoa !== 'da_huy') DomTienDo.chiaNguoi(b.nguoi).forEach(n => { if (nguoi.indexOf(n) < 0) nguoi.push(n); }); });
    return {
      id: ct.id, tenKhach: ct.tenKhach || '', diaChi: ct.diaChi || '', sdt: ct.sdt || '', loaiKinh: ct.loaiKinh || '',
      trangThai: ct.trangThai || 'dang_lam', version: ct.version, capNhatLuc: ct.capNhatLuc || '',
      n: td.n, hienTai: td.hienTai, xongHet: td.xongHet, tenBuoc: bh ? bh.ten : 'Đã xong mọi bước', maBuoc: bh ? bh.ma : '',
      ngayBuoc: bh ? bh.ngay : '', trangThaiBuoc: bh ? bh.trangThai : '', nguoiBuoc: bh ? bh.nguoi : '', nguoi,
      giaiDoan: td.xongHet ? GIAI_DOAN.length : giaiDoanCuaBuoc(bh.ma, bh.so, td.n),
      cham, suCo: td.suCo, quaHan, giaTri: tien.giaTri, daThu: tien.daThu, conNo: tien.conNo
    };
  }

  // Gom dữ liệu khởi động (khoiDong) thành các dòng. du: { congTrinh, buoc, thanhToan, dsBuoc }.
  function dsDong(duLieu, homNay) {
    const buocTheoCT = new Map();
    (duLieu.buoc || []).forEach(b => { if (!buocTheoCT.has(b.congTrinh)) buocTheoCT.set(b.congTrinh, []); buocTheoCT.get(b.congTrinh).push(b); });
    const du = { dsBuoc: duLieu.dsBuoc || [], buocTheoCT, thanhToan: duLieu.thanhToan || [], homNay };
    return (duLieu.congTrinh || []).filter(c => c.trangThai !== 'da_xoa').map(c => dong(c, du));
  }

  /**
   * Lọc: chip = tat_ca | cua_toi | con_no | su_co (sự cố hoặc quá hạn) | da_xong | luu_tru; q = chữ tìm (tên, địa chỉ, số điện thoại, mã).
   * "Tất cả" và các chip khác (trừ da_xong/luu_tru) không hiện công trình đã xong hết bước hay đã lưu trữ.
   */
  function khop(d, q) {
    const K = C(), f = K.fold(q), so = String(q || '').replace(/\D/g, '');
    if (!f) return true;
    const hay = K.fold([d.id, d.tenKhach, d.diaChi, d.loaiKinh].join(' '));
    return f.split(' ').every(w => hay.indexOf(w) >= 0) || (so.length >= 3 && String(d.sdt || '').replace(/\D/g, '').indexOf(so) >= 0);
  }
  function loc(ds, chip, q, tenTho) {
    const K = C();
    return ds.filter(d => {
      if (chip === 'luu_tru') { if (d.trangThai !== 'luu_tru') return false; }
      else if (d.trangThai === 'luu_tru') return false;
      else if (chip === 'da_xong') { if (!d.xongHet && d.trangThai !== 'xong') return false; }
      else if (d.xongHet || d.trangThai === 'xong') return false;
      if (chip === 'cua_toi' && !(tenTho && d.nguoi.some(n => K.fold(n) === K.fold(tenTho)))) return false;
      if (chip === 'con_no' && !(d.conNo > 0)) return false;
      if (chip === 'su_co' && !(d.suCo || d.quaHan)) return false;
      return khop(d, q);
    });
  }

  // Tìm nhanh (Ctrl K): xếp khớp mã/tên đầu chữ lên trước.
  function timNhanh(ds, q, toiDa) {
    const K = C(), f = K.fold(q);
    if (!f) return [];
    const diem = d => { const ten = K.fold(d.tenKhach), id = K.fold(d.id); return id === f ? 0 : id.indexOf(f) >= 0 ? 1 : ten.indexOf(f) === 0 ? 2 : ten.indexOf(f) >= 0 ? 3 : 4; };
    return ds.filter(d => d.trangThai !== 'da_xoa' && khop(d, q)).sort((a, b) => diem(a) - diem(b) || a.tenKhach.localeCompare(b.tenKhach, 'vi')).slice(0, toiDa || 8);
  }

  /**
   * Gợi ý khách đã có khi tạo công trình mới. ds = bảng CongTrinh (hoặc dòng danh sách); o = { tenKhach, sdt } đang gõ.
   * Khớp khi đủ các chữ của tên (từ 2 ký tự) hoặc chuỗi số điện thoại (từ 3 số). Một khách nhiều công trình gộp một dòng: cùng số điện thoại,
   * hoặc cùng tên mà một bên chưa ghi số. Cùng tên khác số là hai khách. Trả [{ tenKhach, sdt, diaChi, ma: [mã mới nhất trước] }] theo công trình mới sửa nhất.
   */
  function goiYKhach(ds, o, toiDa) {
    const K = C(), ten = K.fold(o && o.tenKhach), so = chuanSdt(o && o.sdt).replace(/\D/g, '');
    if (ten.length < 2 && so.length < 3) return [];
    const nhom = [];
    (ds || []).filter(c => c.trangThai !== 'da_xoa' && c.tenKhach).sort((a, b) => String(b.capNhatLuc || '').localeCompare(String(a.capNhatLuc || '')))
      .forEach(c => {
        const f = K.fold(c.tenKhach), s = chuanSdt(c.sdt);
        const g = (s && nhom.find(x => x.sdt === s)) || nhom.find(x => x.f === f && (!s || !x.sdt));
        if (!g) { nhom.push({ f, tenKhach: c.tenKhach, sdt: s, diaChi: c.diaChi || '', ma: [c.id] }); return; }
        g.ma.push(c.id); if (!g.sdt) g.sdt = s; if (!g.diaChi) g.diaChi = c.diaChi || '';
      });
    return nhom.filter(g => (ten.length >= 2 && ten.split(' ').every(w => g.f.indexOf(w) >= 0)) || (so.length >= 3 && g.sdt.replace(/\D/g, '').indexOf(so) >= 0))
      .slice(0, toiDa || 5).map(g => ({ tenKhach: g.tenKhach, sdt: g.sdt, diaChi: g.diaChi, ma: g.ma }));
  }

  /**
   * Tên khách cho ô tự hoàn thành ở Tạo mới (17/12/2026): mỗi khách một tên, bỏ trùng không phân biệt hoa thường, dấu cách.
   * Cách viết lấy theo công trình mới sửa nhất. Sắp theo ABC tiếng Việt.
   */
  function dsTenKhach(ds) {
    const K = C(), da = new Map();
    (ds || []).filter(c => c.trangThai !== 'da_xoa' && String(c.tenKhach || '').trim())
      .sort((a, b) => String(b.capNhatLuc || '').localeCompare(String(a.capNhatLuc || '')))
      .forEach(c => { const t = String(c.tenKhach).replace(/\s+/g, ' ').trim(), f = K.fold(t); if (!da.has(f)) da.set(f, t); });
    return [...da.values()].sort((a, b) => a.localeCompare(b, 'vi'));
  }

  // ---------- Thông số công trình: loại kính, sập, sơn ngoài, bát / kẹp / V inox (GĐ13b, 17/12/2026) ----------
  // Ô chọn theo phiếu Drive của chủ (chuyển từ phieuNhap.js để Tạo mới, Sửa thông tin, form đầu Số đo và phiếu dùng chung).
  // Lưu vào các cột có sẵn của CongTrinh, đúng chữ phiếu nhập đang ghi: loaiKinh "Kính Cường Lực 8.38 mm Hải Long Màu Trà",
  // loaiSap "Sập 25mm, Màu sập: Màu ghi", mauSonNgoai "Không" / "CÓ" / tên màu, luuY mở đầu "Bát to = 3, Bát nhỏ = 0, …".
  const TS = Object.freeze({
    loaiKinh: ['Cường Lực', 'An Toàn'], doDay: ['8.38 mm', '10.38 mm', '10.0 mm', '6.38 mm', '8.00mm'], hang: ['Hải Long', 'Việt Nhật', 'Thành Đồng'],
    mauKinh: ['Màu Trắng trong', 'Màu ghi', 'Màu Trà', 'TFD', 'HL101', 'HL102', 'Màu fim'], sap: ['Sập 25mm', 'Sập 38mm', 'Khung hèm'],
    mauSap: ['Màu ghi', 'Màu Trắng', 'Màu Cà Phê', 'Màu đen', 'Khung hèm'], son: ['CÓ', 'Không'],
    mauKeo: ['Màu ghi', 'Màu Trắng', 'Màu Cà Phê', 'Màu đen', 'Ghi bạc']
  });
  const PHAN_KINH = ['loai', 'day', 'hang', 'mau'], DS_KINH = { loai: 'loaiKinh', day: 'doDay', hang: 'hang', mau: 'mauKinh' };
  const gonChu = s => String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim();
  /** Ghép 4 phần loại kính. Phần trống bỏ qua; cả 4 trống → ''. */
  function ghepKinh(o) {
    const p = PHAN_KINH.map(k => gonChu(o && o[k])).filter(Boolean);
    return p.length ? 'Kính ' + p.join(' ') : '';
  }
  /**
   * Tách chữ loại kính → { loai, day, hang, mau, khop, ca }.
   *  - khop: ghép lại ra đúng chữ cũ (phiếu điền sẵn chỉ chia ô khi khop, để đọc lại không báo đổi).
   *  - Chữ gõ tay kiểu cũ ("Kính 8.38 trà Thanh Đồng"): nhận theo từng chữ, không phân biệt dấu, "8.38" = "8.38 mm", "trà" = "Màu Trà".
   *    Còn chữ không nhận ra → ca = cả chữ (ô chọn để trống, giữ nguyên chữ cho tới khi người dùng chọn lại).
   */
  function tachKinh(s) {
    const K = C(), goc = gonChu(s), kq = { loai: '', day: '', hang: '', mau: '', khop: !goc, ca: '' };
    if (!goc) return kq;
    // Cách 1: đúng thứ tự phiếu "Kính <loại> <dày> <hãng> <màu>", màu là phần còn lại (có thể chữ khác danh sách).
    const theoThuTu = () => {
      let con = goc.replace(/^kính\s+/i, '');
      if (con === goc) return null;
      const o = {};
      ['loai', 'day', 'hang'].forEach(k => {
        const f = K.fold(con), x = TS[DS_KINH[k]].filter(v => f === K.fold(v) || f.indexOf(K.fold(v) + ' ') === 0).sort((a, b) => b.length - a.length)[0];
        o[k] = x ? con.slice(0, x.length) : '';
        if (x) con = con.slice(x.length).trim();
      });
      o.mau = con;
      if (ghepKinh(o) !== goc) return null;
      o.chac = o.mau === '' || TS.mauKinh.some(v => K.fold(v) === K.fold(o.mau)) || !!(o.loai && o.day && o.hang);
      o.duoc = o.chac || !!(o.loai || o.day || o.hang); // có ít nhất một phần trong danh sách, màu gõ ở "Khác…"
      return o.duoc ? o : null;
    };
    const tt = theoThuTu(), lay = o => { PHAN_KINH.forEach(k => { kq[k] = o[k] || ''; }); return kq; };
    if (tt && tt.chac) return Object.assign(lay(tt), { khop: true });
    // Cách 2: nhận từng chữ ở bất kỳ chỗ nào.
    let con = ' ' + K.fold(goc).replace(/[(),]/g, ' ').replace(/\s+/g, ' ') + ' ';
    const loi = v => K.fold(v).replace(/^mau /, '').replace(/ ?mm$/, '');
    const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const o = {};
    PHAN_KINH.forEach(k => {
      const ds = TS[DS_KINH[k]].map(v => ({ v, mau: [K.fold(v), loi(v)] })).sort((a, b) => b.mau[0].length - a.mau[0].length);
      for (const x of ds) {
        const m = x.mau.map(t => new RegExp(' ' + esc(t) + (k === 'day' ? '(?: ?mm)?' : '') + ' ').exec(con)).find(Boolean);
        if (m) { o[k] = x.v; con = con.slice(0, m.index) + ' ' + con.slice(m.index + m[0].length); break; }
      }
    });
    if (!con.replace(/\b(kinh|mau)\b/g, ' ').trim()) { lay(o); kq.khop = ghepKinh(kq) === goc; return kq; }
    // Cách 3: đúng thứ tự phiếu, màu gõ ở "Khác…" ("Kính Cường Lực 10.0 mm xanh lá").
    if (tt) return Object.assign(lay(tt), { khop: true });
    return Object.assign(kq, { ca: goc });
  }
  /** "Sập 25mm, Màu sập: Màu ghi" ↔ { sap, mau }. Chỉ có màu: "Màu sập: Màu ghi" (như phiếu đọc khi bỏ trống ô sập). */
  function tachSap(s) {
    const g = gonChu(s), m = /^(.*?), Màu sập: (.+)$/.exec(g) || /^()Màu sập: (.+)$/.exec(g);
    return m ? { sap: m[1], mau: m[2] } : { sap: g, mau: '' };
  }
  function ghepSap(o) {
    const sap = gonChu(o && o.sap), mau = gonChu(o && o.mau);
    return sap && mau ? sap + ', Màu sập: ' + mau : sap || (mau ? 'Màu sập: ' + mau : '');
  }
  /** Sơn ngoài: "" (chưa rõ) | "Không" | "CÓ" (chưa ghi màu) | tên màu (có sơn). → { co: '' | 'CÓ' | 'Không' (viết như ô), mau }. */
  function tachSon(s) {
    const g = gonChu(s), f = C().fold(g);
    if (!g) return { co: '', mau: '' };
    if (f === 'khong' || f === 'co') return { co: g, mau: '' }; // giữ cách viết cũ ("không") để phiếu đọc lại không báo đổi
    return { co: 'CÓ', mau: g };
  }
  function ghepSon(o) {
    const co = C().fold(o && o.co), mau = gonChu(o && o.mau);
    return co === 'khong' ? 'Không' : mau ? mau : co === 'co' ? 'CÓ' : '';
  }
  // Hàng Lưu ý theo phiếu Drive của chủ (17/12/2026): Bát to, Bát nhỏ, Kẹp định vị, V inox, rồi chữ ghi thêm.
  // Đọc được cả cách viết trên phiếu Drive ("Kẹp Định vị=", "Vinox =").
  const LUU_Y = [['to', 'Bát to = ', /^Bát to\s*=\s*/iu], ['nho', 'Bát nhỏ = ', /^Bát nhỏ\s*=\s*/iu],
    ['kep', 'Kẹp định vị = ', /^Kẹp định vị\s*=\s*/iu], ['vinox', 'V inox = ', /^V ?inox\s*=\s*/iu]];
  /** Lưu ý → { to, nho, kep, vinox, khac, noi (dấu ngăn trước khac) }. Chữ ghi thêm (khac) giữ nguyên, kể cả xuống dòng. */
  function tachLuuY(s) {
    let con = String(s === null || s === undefined ? '' : s);
    const kq = {};
    LUU_Y.forEach(([k, , re]) => {
      kq[k] = '';
      const m = re.exec(con); if (!m) return;
      const sau = con.slice(m[0].length), g = /^([^,\n]*)(, ?|\n|$)/.exec(sau);
      kq[k] = g[1].trim(); kq.noi = g[2]; con = sau.slice(g[0].length);
    });
    kq.khac = con;
    return kq;
  }
  /** Ngược của tachLuuY. Số trống bỏ qua; dấu phẩy, xuống dòng trong số bị bỏ (để đọc lại đúng). */
  function ghepLuuY(o) {
    const p = LUU_Y.map(([k, nhan]) => { const v = gonChu(o && o[k]).replace(/,/g, ''); return v ? nhan + v : ''; }).filter(Boolean);
    const khac = String((o && o.khac) || '').replace(/^\s+|\s+$/g, '');
    const noi = o && o.noi === '\n' ? '\n' : o && o.noi === ',' ? ',' : ', '; // giữ dấu ngăn cũ trước chữ ghi thêm
    return p.join(', ') + (p.length && khac ? noi : '') + khac;
  }

  // ---------- Màu keo (17/12/2026): lấy theo màu sập ngay khi nhập màu sập, vẫn sửa được ----------
  // Cột mauKeo chỉ ghi khi keo khác màu sập; trống = theo màu sập, nên đổi màu sập ở đâu (Sửa thông tin, phiếu nhập) keo cũng theo.
  /** Màu sập thật: sơn ngoài có ghi màu → màu sơn, không thì ô Màu sập (như vật tư tính). */
  function mauSapThat(ct) {
    const c = ct || {}, son = tachSon(c.mauSonNgoai);
    return (C().fold(son.co) === 'co' && son.mau) || tachSap(c.loaiSap).mau;
  }
  /** Màu keo đang dùng của công trình. */
  function mauKeo(ct) { return gonChu(ct && ct.mauKeo) || mauSapThat(ct); }
  /** Giá trị ghi vào cột mauKeo cho màu keo `keo`: trùng màu sập (không phân biệt hoa thường, dấu) → '' (theo màu sập). */
  function luuMauKeo(keo, ct) {
    const k = gonChu(keo);
    return C().fold(k) === C().fold(mauSapThat(ct)) ? '' : k;
  }
  /**
   * Máy chủ, trước khi ghi thay đổi td vào công trình cu: màu sập thật đổi mà td không có mauKeo → keo lấy màu sập mới
   * (xóa màu keo riêng). Trả td (có thể thêm mauKeo: '').
   */
  function keoTheoSap(cu, td) {
    if (!cu || !td || td.mauKeo !== undefined || !gonChu(cu.mauKeo)) return td;
    if (!('loaiSap' in td) && !('mauSonNgoai' in td)) return td;
    const moi = Object.assign({}, cu, td);
    if (C().fold(mauSapThat(moi)) !== C().fold(mauSapThat(cu))) td.mauKeo = '';
    return td;
  }

  return { TS, LUU_Y, mauSapThat, mauKeo, luuMauKeo, keoTheoSap, ghepKinh, tachKinh, tachSap, ghepSap, tachSon, ghepSon, tachLuuY, ghepLuuY, goiYKhach, dsTenKhach, TRUONG, TEN_TRUONG, GIAI_DOAN, phanTichThongTin, kiemTra, chuanSdt, giaiDoanCuaBuoc, dong, dsDong, loc, timNhanh };
})();
