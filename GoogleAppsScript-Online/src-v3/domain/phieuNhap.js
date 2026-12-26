/**
 * domain/phieuNhap.js — GĐ11 · Phiếu nhập từ Sheets / Excel (DomPhieu). Hàm thuần: Node, máy chủ và trình duyệt đều chạy được.
 *
 * Người quen nhập trên bảng tính điền "phiếu nhập" (dựng theo bố cục File Mẫu: ô C5 tên khách…, số đo từ hàng 13),
 * rồi nhập vào app. Mỗi vai trò có một mẫu phiếu riêng (VAI): Thợ (số đo, nghiệm thu, tiến độ), Nhân viên (+ thông tin khách,
 * đơn giá, thu chi), Quản trị (+ danh mục). App đọc phiếu → so với dữ liệu đang có → người dùng duyệt → app ghi bằng đúng các
 * lệnh mà màn hình dùng (suaCongTrinh, luuSoDo, luuChungTu, ghiBuoc, ghiPhieu, themNhieuDanhMuc), nên phân quyền và chống
 * ghi đè vẫn do máy chủ kiểm như khi nhập tay.
 *
 *   doc(raw)                    raw = { ten, sheets: { 'Số đo': [[ô…]…], … } } (ô ngày đã đổi thành 'yyyy-mm-dd') → phiếu đã đọc
 *   keHoach(phieu, hienTai, o)  → các thay đổi sẽ ghi (để duyệt), theo quyền của người nhập
 *   docSo(wb) / taoSo(ExcelJS, vaiTro, duLieu)   đọc / dựng tệp .xlsx bằng ExcelJS (thư viện truyền vào)
 *
 * Quy tắc ô: ô trống = giữ nguyên trên app; gõ "-" = xóa ô đó trên app (thông tin khách, tiến độ).
 * Riêng bảng số đo: nếu phiếu có số đo thì bảng trong phiếu là TOÀN BỘ số đo (thiếu tấm nào thì tấm đó bị xóa); tấm được ghép
 * theo tầng (tên) và thứ tự trong tầng, nên giữ được mã tấm, số nghiệm thu và giá riêng. Bảng số đo trống thì không đụng số đo.
 */
const DomPhieu = (function () {
  'use strict';
  const C = () => DomChung;
  const MAU_SO = 1; // phiên bản mẫu phiếu (ghi ở hàng 2 mỗi sheet)
  const SHEET = { huongDan: 'Hướng dẫn', soDo: 'Số đo', tienDo: 'Tiến độ', thuChi: 'Thu chi', danhMuc: 'Danh mục' };
  const BAC = { xem: 1, tho: 2, nhan_vien: 3, quan_tri: 4 };
  const VAI = {
    tho: { ten: 'Thợ', tep: 'Tho', sheet: ['soDo', 'tienDo'] },
    nhan_vien: { ten: 'Nhân viên', tep: 'NhanVien', sheet: ['soDo', 'tienDo', 'thuChi'] },
    quan_tri: { ten: 'Quản trị', tep: 'QuanTri', sheet: ['soDo', 'tienDo', 'thuChi', 'danhMuc'] }
  };
  const coQuyen = (vai, can) => (BAC[vai] || 0) >= BAC[can];
  const DONG_DAU = 13, HANG_TIEU_DE = 12; // bảng số đo: tiêu đề hàng 12, số đo từ hàng 13 (như File Mẫu)
  const TOI_DA = { hang: 600, cot: 20 };

  const fold = s => C().fold(s);
  const chu = v => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
  const soO = v => (typeof v === 'number' ? (Number.isFinite(v) ? v : null) : C().so(v));
  const laXoa = v => chu(v) === '-';
  // Ô ngày: 'yyyy-mm-dd' / '07/12/2026' giữ nguyên; số sê-ri Excel (ô ngày chưa được đổi) → 'yyyy-mm-dd'.
  const ngayO = v => (typeof v === 'number' && v > 20000 && v < 80000 ? C().isoTuNgay(new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5), 0) : v);
  const tien = v => (typeof DomCongNo !== 'undefined' ? DomCongNo.docTien(v) : (soO(v) === null ? null : Math.round(soO(v))));
  const o = (m, r, c) => { const row = m && m[r - 1]; const v = row && c ? row[c - 1] : ''; return v === undefined || v === null ? '' : v; };
  const giong = (a, b) => String(a === null || a === undefined ? '' : a) === String(b === null || b === undefined ? '' : b);

  // ---------- Nhãn thông tin ("Khách hàng:" → ô bên phải) ----------
  const NHAN_TT = [
    [/^ma cong trinh/, 'ma'], [/^(khach hang|ten khach)/, 'tenKhach'], [/^(so )?dien thoai|^sdt/, 'sdt'],
    [/^dia chi/, 'diaChi'], [/^(chung )?loai kinh/, 'loaiKinh'], [/^loai sap/, 'loaiSap'],
    [/^(mau )?son ngoai|^mau son/, 'mauSonNgoai'], [/^ngay dat/, 'ngayDat'], [/^ngay lap/, 'ngayLap'],
    [/^luu y/, 'luuY'], [/^link/, 'linkDrive'], [/^tho (do|phu trach)/, 'thoDo']
  ];
  const TRUONG_TT = ['tenKhach', 'sdt', 'diaChi', 'loaiKinh', 'loaiSap', 'mauSonNgoai', 'ngayDat', 'ngayLap', 'luuY', 'linkDrive'];
  // Trường chữ được chia nhiều ô trên cùng hàng (phiếu tự làm: "Kính | An Toàn | 8.38 mm | Hải Long"): ghép lại.
  const GHEP_TT = ['tenKhach', 'diaChi', 'loaiKinh', 'loaiSap', 'mauSonNgoai', 'luuY'];
  const laNhan = v => typeof v === 'string' && /\S\s*:\s*$/.test(v);
  const khoaNhan = v => { if (!laNhan(v)) return ''; const f = fold(v).replace(/\s*:\s*$/, ''); return (NHAN_TT.find(x => x[0].test(f)) || [])[1] || ''; };
  const laGoiY = v => typeof v === 'string' && /\S\s*[:=]\s*$/.test(v); // "Màu sập:", "Bát to =": chỉ lấy khi có ô điền sau
  const laChuThich = v => /^\(.*\)$/.test(chu(v)); // "(lấy theo sheet Số đo)"
  function docNhan(m, denHang) {
    const out = {};
    for (let r = 1; r <= Math.min(denHang, (m || []).length); r++) {
      const row = m[r - 1] || [];
      for (let c = 1; c <= row.length; c++) {
        const k = khoaNhan(row[c - 1]);
        if (!k || out[k] !== undefined) continue;
        if (GHEP_TT.indexOf(k) < 0) { // một ô: số điện thoại, ngày, mã, link giữ nguyên kiểu
          let gt = '';
          for (let j = c + 1; j <= Math.min(row.length, c + 3); j++) { const x = row[j - 1]; if (laNhan(x)) break; if (chu(x) !== '' && !laChuThich(x)) { gt = x; break; } }
          out[k] = gt;
          continue;
        }
        // Ghép các ô tới nhãn kế tiếp. Ô gợi ý không có giá trị điền sau thì bỏ.
        // Ô gợi ý chỉ nhận giá trị ở ô liền bên phải (ô trống = chưa điền, không lấy ô xa hơn).
        const phan = [];
        let goiY = '', cotGoiY = 0;
        for (let j = c + 1; j <= row.length; j++) {
          const x = row[j - 1];
          if (khoaNhan(x)) break;
          if (chu(x) === '' || laChuThich(x)) continue;
          if (laGoiY(x)) { goiY = chu(x); cotGoiY = j; continue; }
          if (goiY && j === cotGoiY + 1) phan.push({ goiY, gt: x }); else phan.push({ gt: x });
          goiY = '';
        }
        // Mẫu có chữ cố định "Kính " ở ô đầu loại kính: chỉ có chữ đó = chưa điền. Sơn ngoài "CÓ | màu" → lấy màu.
        if (k === 'loaiKinh' && phan.length === 1 && fold(phan[0].gt) === 'kinh') { out[k] = ''; continue; }
        // Nhãn Lưu ý viết kiểu khác ("Kẹp Định vị=", "Vinox =") → chữ chuẩn, để phiếu điền sẵn đọc lại không báo đổi.
        if (k === 'luuY') phan.forEach(p => { const x = p.goiY && LUU_Y.find(l => l[2].test(p.goiY + ' ')); if (x) p.goiY = x[1].trim(); });
        if (k === 'mauSonNgoai' && phan.length > 1 && !phan[0].goiY && fold(phan[0].gt) === 'co') phan.shift();
        if (phan.length === 1 && !phan[0].goiY) { out[k] = phan[0].gt; continue; }
        out[k] = phan.map((p, i) => (i ? (p.goiY || phan[i - 1].goiY ? ', ' : ' ') : '') + (p.goiY ? p.goiY + ' ' : '') + chu(p.gt)).join('');
      }
    }
    return out;
  }

  // ---------- Hàng tiêu đề: tìm cột theo tên (chèn thêm cột không làm hỏng) ----------
  function mapCot(row, mau) {
    const cot = {};
    (row || []).forEach((v, i) => {
      const f = fold(v).replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim();
      if (!f) return;
      const k = (mau.find(x => !cot[x[0]] && x[1].test(f)) || [])[0];
      if (k) cot[k] = i + 1;
    });
    return cot;
  }
  function timTieuDe(m, mau, can, toiDa) {
    for (let r = 1; r <= Math.min(toiDa || 25, (m || []).length); r++) {
      const cot = mapCot(m[r - 1], mau);
      if (can.every(k => cot[k])) return { hang: r, cot };
    }
    return null;
  }

  // ---------- Bố cục từng sheet ----------
  // [khóa, tiêu đề hàng 12, nhóm hàng 11, độ rộng, vai trò tối thiểu, định dạng]
  const COT_SD = [
    ['tt', 'TT', '', 5], ['tang', 'Tầng / nhóm', '', 14], ['rong', 'Rộng', 'Kích thước (mm)', 9], ['cao', 'Cao', 'Kích thước (mm)', 9],
    ['m2Tam', 'm²/tấm', '', 9], ['sl', 'SL', '', 6], ['m2', '∑ m²', '', 10], ['donGia', 'Đơn giá (vnđ)', '', 13, 'nhan_vien'],
    ['kyHieu', 'Ký hiệu tấm', '', 11], ['kieuLap', 'Kiểu lắp', '', 15], ['ghiChuNM', 'Ghi chú nhà máy', '', 24], ['hinhVe', 'Cần hình vẽ', '', 9],
    // Tấm 4 cạnh (GĐ15): Rộng = rộng trên, Cao = cao trái; đặt sau các cột cũ để Rộng, Cao, SL giữ chỗ quen.
    ['rong2', 'Rộng dưới', 'Tấm lệch (trống = bằng)', 9], ['cao2', 'Cao phải', 'Tấm lệch (trống = bằng)', 9], ['cheo', 'Chéo', 'Tấm lệch (trống = bằng)', 9],
    ['ttRong', 'Rộng TT', 'Nghiệm thu thực tế', 9], ['ttCao', 'Cao TT', 'Nghiệm thu thực tế', 9], ['ttSl', 'SL TT', 'Nghiệm thu thực tế', 7]
  ];
  const NHAN_SD = [
    ['ttRong', /^rong (tt|thuc te)/], ['ttCao', /^cao (tt|thuc te)/], ['ttSl', /^(sl|so luong) (tt|thuc te)/],
    ['rong2', /^rong (duoi|2)$/], ['cao2', /^cao (phai|2)$/], ['cheo', /^(duong )?cheo/],
    ['tt', /^s?tt$/], ['tang', /^(tang|nhom)/], ['rong', /^rong( tren| 1)?$/], ['cao', /^cao( trai| 1)?$/], ['m2Tam', /\/ ?tam|dtich/],
    ['sl', /^(sl|so luong)$/], ['m2', /m²|m2|dien tich/], ['donGia', /don gia/], ['kyHieu', /ky hieu/], ['kieuLap', /kieu lap/], ['hinhVe', /hinh ve/], ['ghiChuNM', /ghi chu/]
  ];
  const COT_TD = [['buoc', 'Bước', 7], ['congViec', 'Công việc', 40], ['ngay', 'Ngày', 13], ['nguoi', 'Người phụ trách', 20], ['trangThai', 'Trạng thái', 14], ['ghiChu', 'Ghi chú', 40]];
  const NHAN_TD = [['buoc', /^buoc$/], ['congViec', /cong viec|ten buoc/], ['ngay', /^ngay/], ['nguoi', /nguoi/], ['trangThai', /trang thai/], ['ghiChu', /ghi chu/]];
  const COT_TC = [['ngay', 'Ngày', 13], ['loai', 'Loại', 14], ['soTien', 'Số tiền', 15], ['hinhThuc', 'Hình thức', 14], ['buoc', 'Bước', 7],
    ['nguoi', 'Người thu / Nhà cung cấp', 22], ['ghiChu', 'Ghi chú', 36], ['ma', 'Mã phiếu (app tự điền)', 22]];
  const NHAN_TC = [['ngay', /^ngay/], ['loai', /^loai/], ['soTien', /so tien/], ['hinhThuc', /hinh thuc/], ['buoc', /^buoc/],
    ['nguoi', /nguoi|nha cung cap/], ['ghiChu', /ghi chu/], ['ma', /^ma/]];
  const COT_DM = [['loai', 'Loại', 16], ['ten', 'Tên', 36], ['gia', 'Giá mặc định (vnđ)', 18], ['donVi', 'Đơn vị', 10]];
  const NHAN_DM = [['loai', /^loai/], ['ten', /^ten/], ['gia', /gia/], ['donVi', /don vi/]];
  const LOAI_TC = [['thu', 'Thu'], ['kinh_nhap', 'Kính nhập'], ['vat_tu', 'Vật tư'], ['nhan_cong', 'Nhân công'], ['khac', 'Chi phí khác']];
  const LOAI_DM = [['loai_kinh', 'Loại kính'], ['phu_kien', 'Phụ kiện'], ['loai_sap', 'Loại sập'], ['mau_son', 'Màu sơn'], ['nha_cung_cap', 'Nhà cung cấp']];

  function docLoaiTC(v) {
    const f = fold(v);
    if (!f || /^(thu|phieu thu|thu tien|khach tra)/.test(f)) return 'thu';
    if (/kinh/.test(f)) return 'kinh_nhap';
    if (/vat tu/.test(f)) return 'vat_tu';
    if (/nhan cong|tho|cong/.test(f)) return 'nhan_cong';
    if (/chi|khac/.test(f)) return 'khac';
    return '';
  }
  const docLoaiDM = v => { const f = fold(v); const l = LOAI_DM.find(x => fold(x[1]) === f || x[0] === f || f.indexOf(fold(x[1])) === 0); return l ? l[0] : ''; };
  const docHinhThuc = v => (/chuyen|ck|bank|tk/.test(fold(v)) ? 'chuyen_khoan' : 'tien_mat');
  function tenKieu(t) {
    if (!t || !t.kieuLap) return '';
    if (t.kieuLap === 'tuy_chinh') return 'Tùy chỉnh ' + (t.truRong === undefined || t.truRong === null ? '' : t.truRong) + '/' + (t.truCao === undefined || t.truCao === null ? '' : t.truCao);
    return DomSoDo.TEN_KIEU[t.kieuLap] || '';
  }
  // "Lọt khung" / "Phủ khung" / "Phủ bì" / "Không trừ" / "Tùy chỉnh 10/20" / "Trừ 10/20" → { kieuLap, truRong, truCao } ; không hiểu → { loi }
  function docKieu(v) {
    if (!fold(v)) return null;
    return DomSoDo.docKieu(v) || { loi: 'Kiểu lắp "' + chu(v) + '" không hiểu (chọn Lọt khung, Phủ khung, Khung hèm hoặc gõ Tùy chỉnh 10/20): giữ kiểu lắp cũ.' };
  }
  // Mã bước trong phiếu: "B3", "3", "b03" → { so, ma }
  function docBuoc(v) {
    if (typeof v === 'number') return { so: v, ma: '' };
    const s = chu(v);
    if (/^b\d{2,}$/.test(s)) return { so: null, ma: s };
    const m = /^(?:b|buoc)?\s*(\d{1,2})$/i.exec(fold(s));
    return m ? { so: Number(m[1]), ma: '' } : { so: null, ma: '' };
  }
  const tenSheet = ten => { const f = fold(ten); const k = Object.keys(SHEET).find(x => fold(SHEET[x]) === f); return k || ''; };
  const laSheet = ten => !!tenSheet(ten);

  // ---------- Đọc phiếu ----------
  function docSoDoSheet(m, cb) {
    const td = timTieuDe(m, NHAN_SD, ['rong', 'cao'], 20);
    if (!td) { cb.push('Sheet "' + SHEET.soDo + '": không thấy hàng tiêu đề có cột Rộng, Cao: bỏ qua số đo.'); return null; }
    // coHinhVe: phiếu có cột "Cần hình vẽ" (15/12/2026). Phiếu cũ không có cột này thì giữ nguyên đánh dấu trên app.
    // coCanh4 (GĐ15): phiếu có cột Rộng dưới / Cao phải / Chéo hoặc ô ghi hai số "1284 / 1310". Phiếu cũ không có thì giữ số 4 cạnh trên app.
    const c = td.cot, out = { tang: [], phuKien: [], coNT: false, coGia: false, coSoDo: false, thieuGia: 0, coHinhVe: !!c.hinhVe, coKieu: !!c.kieuLap, coCanh4: !!(c.rong2 || c.cao2 || c.cheo) };
    let tg = null, ngat = false; // ngat: vừa qua hàng trống sau một cụm số đo
    const nhomMoi = (ten, kieu, r) => { tg = { ten: ten.slice(0, 60), kieu, tam: [], dong: r }; out.tang.push(tg); return tg; };
    for (let r = td.hang + 1; r <= Math.min(m.length, TOI_DA.hang); r++) {
      const a = fold(o(m, r, c.tt || 1));
      if (/^tong/.test(a)) break;
      const ten = chu(o(m, r, c.tang)), vSL = o(m, r, c.sl), kieu = o(m, r, c.kieuLap);
      let vR = o(m, r, c.rong), vC = o(m, r, c.cao);
      const hR = DomSoDo.tachHai(vR), hC = DomSoDo.tachHai(vC); // "1284 / 1310": rộng trên / dưới
      if (hR) vR = hR[0]; if (hC) vC = hC[0];
      const gia = c.donGia ? o(m, r, c.donGia) : '';
      const coSo = x => chu(x) !== '' && soO(x) !== null;
      const laTam = (chu(vR) !== '' || chu(vC) !== '') && !(chu(vR) !== '' && soO(vR) === null && !coSo(vC));
      if (ten && /^phu kien/.test(fold(ten))) tg = null; // nhóm "Phụ kiện": chỉ là nhãn
      else if (ten) nhomMoi(ten, null, r);
      if (ten) ngat = false;
      // Kiểu lắp đọc theo TỪNG hàng (GĐ13c 17/12/2026): là kiểu của riêng tấm đó, đổi kiểu giữa một tầng vẫn chung tầng; kiểu tầng là kiểu
      // của hàng đầu tiên có ghi. Hàng trống ngăn hai cụm số đo, cụm sau không ghi tên tầng → nhóm mới (tên tiếp theo).
      // Phiếu cũ ghi kiểu lắp ở dòng đầu tầng vẫn đọc như trước (hàng không ghi = theo tầng).
      let k = chu(kieu) && tg ? docKieu(kieu) : null;
      if (k && k.loi) { if (laTam || ten) cb.push('Hàng ' + r + ': ' + k.loi); k = null; }
      if (laTam && tg && !ten) {
        if (ngat && tg.tam.length) {
          const moi = DomSoDo.tenTangMoi({ tang: out.tang }, k ? k.kieuLap : 'lot_khung');
          nhomMoi(moi, null, r);
          cb.push('Hàng ' + r + ': sau hàng trống, cột "Tầng / nhóm" chưa ghi tên → tách thành nhóm mới "' + moi + '". Muốn gộp với nhóm trên thì xóa hàng trống.');
        }
      }
      if (laTam || ten) ngat = false;
      else if (tg && tg.tam.length && chu(vR) === '' && chu(vC) === '') ngat = true; // hàng trống (có thể còn chữ kiểu lắp điền sẵn): không lấy kiểu lắp của hàng này
      if (k && tg && !tg.kieu && (laTam || ten || !tg.tam.length)) tg.kieu = k;
      // Phụ kiện: cột Rộng là chữ (như File Mẫu V2.4), cột Cao không phải số. Đơn vị gõ ở cột Cao.
      if (chu(vR) !== '' && soO(vR) === null && !coSo(vC)) {
        const pk = { ten: chu(vR).slice(0, 200), donVi: chu(vC).slice(0, 20), sl: soO(vSL), donGia: chu(gia) ? tien(gia) : null, dong: r };
        if (pk.sl === null) { pk.sl = 1; if (chu(vSL)) cb.push('Hàng ' + r + ': SL phụ kiện "' + chu(vSL) + '" không phải số → 1.'); }
        if (chu(gia) && pk.donGia === null) cb.push('Hàng ' + r + ': đơn giá "' + chu(gia) + '" không đọc được.');
        if (pk.donGia !== null) out.coGia = true;
        out.phuKien.push(pk); out.coSoDo = true;
        continue;
      }
      if (chu(vR) === '' && chu(vC) === '') continue;
      if (!tg) { tg = { ten: 'T1', kieu: null, tam: [], dong: r }; out.tang.push(tg); cb.push('Hàng ' + r + ': chưa ghi tầng ở cột "Tầng / nhóm" → xếp vào tầng T1.'); }
      const tam = { kyHieu: chu(o(m, r, c.kyHieu)).slice(0, 30), rong: coSo(vR) ? soO(vR) : chu(vR), cao: coSo(vC) ? soO(vC) : chu(vC),
        sl: soO(vSL), ghiChuNM: chu(o(m, r, c.ghiChuNM)).slice(0, 200), donGia: chu(gia) ? tien(gia) : null, tt: {}, dong: r, kieu: k || null };
      if (c.hinhVe) tam.hinhVe = DomSoDo.giaTriO('hinhVe', o(m, r, c.hinhVe));
      [['rong2', hR], ['cao2', hC], ['cheo', null]].forEach(([k, hai]) => {
        const v = c[k] ? o(m, r, c[k]) : '';
        if (chu(v) !== '') tam[k] = coSo(v) ? soO(v) : chu(v); // chữ sai giữ nguyên để app báo "Cần xem lại"
        else if (hai) tam[k] = hai[1];
      });
      if (hR || hC) out.coCanh4 = true;
      if (tam.sl === null) { if (chu(vSL)) cb.push('Hàng ' + r + ': SL "' + chu(vSL) + '" không phải số → 1.'); tam.sl = 1; }
      if (chu(gia) && tam.donGia === null) cb.push('Hàng ' + r + ': đơn giá "' + chu(gia) + '" không đọc được.');
      if (tam.donGia !== null) out.coGia = true; else out.thieuGia++;
      [['ttRong', 'rong'], ['ttCao', 'cao'], ['ttSl', 'sl']].forEach(([k, f]) => {
        const v = o(m, r, c[k]);
        if (chu(v) === '') return;
        if (soO(v) === null || soO(v) < 0) { cb.push('Hàng ' + r + ': số thực tế "' + chu(v) + '" không phải số, bỏ qua.'); return; }
        tam.tt[f] = soO(v); out.coNT = true;
      });
      tg.tam.push(tam); out.coSoDo = true;
    }
    out.tang = out.tang.filter(t => t.tam.length || t.kieu);
    return out;
  }

  function docTienDoSheet(m, cb) {
    const td = timTieuDe(m, NHAN_TD, ['trangThai'], 20);
    if (!td || !(td.cot.buoc || td.cot.congViec)) { cb.push('Sheet "' + SHEET.tienDo + '": không thấy hàng tiêu đề (Bước, Công việc, Ngày, Người phụ trách, Trạng thái, Ghi chú).'); return []; }
    const c = td.cot, out = [];
    for (let r = td.hang + 1; r <= Math.min(m.length, 200); r++) {
      const b = docBuoc(o(m, r, c.buoc)), ten = chu(o(m, r, c.congViec));
      const x = { so: b.so, ma: b.ma, ten, ngay: ngayO(o(m, r, c.ngay)), nguoi: chu(o(m, r, c.nguoi)), trangThai: chu(o(m, r, c.trangThai)),
        ghiChu: String(o(m, r, c.ghiChu)).replace(/\r\n?/g, '\n').trim(), dong: r };
      if (![x.ngay, x.nguoi, x.trangThai, x.ghiChu].some(v => chu(v) !== '')) continue;
      if (!x.so && !x.ma && !x.ten) { cb.push('Tiến độ hàng ' + r + ': không ghi bước nào, bỏ qua.'); continue; }
      out.push(x);
    }
    return out;
  }

  function docThuChiSheet(m, cb) {
    const td = timTieuDe(m, NHAN_TC, ['ngay', 'soTien'], 20);
    if (!td) { cb.push('Sheet "' + SHEET.thuChi + '": không thấy hàng tiêu đề (Ngày, Loại, Số tiền…).'); return []; }
    const c = td.cot, out = [];
    for (let r = td.hang + 1; r <= Math.min(m.length, TOI_DA.hang); r++) {
      const x = { ngay: ngayO(o(m, r, c.ngay)), loai: chu(o(m, r, c.loai)), soTien: o(m, r, c.soTien), hinhThuc: chu(o(m, r, c.hinhThuc)), buoc: o(m, r, c.buoc),
        nguoi: chu(o(m, r, c.nguoi)), ghiChu: String(o(m, r, c.ghiChu)).replace(/\r\n?/g, '\n').trim(), ma: chu(o(m, r, c.ma)), dong: r };
      if (chu(x.ngay) === '' && chu(x.soTien) === '') continue;
      out.push(x);
    }
    return out;
  }

  function docDanhMucSheet(m, cb) {
    const td = timTieuDe(m, NHAN_DM, ['loai', 'ten'], 20);
    if (!td) { cb.push('Sheet "' + SHEET.danhMuc + '": không thấy hàng tiêu đề (Loại, Tên, Giá mặc định, Đơn vị).'); return []; }
    const c = td.cot, out = [];
    for (let r = td.hang + 1; r <= Math.min(m.length, TOI_DA.hang); r++) {
      const ten = chu(o(m, r, c.ten));
      if (!ten) continue;
      const loai = docLoaiDM(o(m, r, c.loai));
      if (!loai) { cb.push('Danh mục hàng ' + r + ': loại "' + chu(o(m, r, c.loai)) + '" không có (Loại kính, Phụ kiện, Loại sập, Màu sơn, Nhà cung cấp).'); continue; }
      out.push({ loai, ten: ten.slice(0, 80), gia: c.gia ? o(m, r, c.gia) : '', donVi: c.donVi ? chu(o(m, r, c.donVi)).slice(0, 20) : '', dong: r });
    }
    return out;
  }

  /**
   * raw = { ten, sheets: { tên sheet: mảng hàng × cột } }. Trả { ok, loi, ten, ma, thongTin: {trường: giá trị thô}, soDo, tienDo,
   * thuChi, danhMuc, coSheet: {soDo,…}, canhBao }. Không biết công trình nào: ma = ''.
   */
  function doc(raw) {
    const cb = [], kq = { ok: false, loi: '', ten: (raw && raw.ten) || '', ma: '', thongTin: {}, soDo: null, tienDo: [], thuChi: [], danhMuc: [], coSheet: {}, canhBao: cb };
    try {
      const ds = (raw && raw.sheets) || {}, theo = {};
      Object.keys(ds).forEach(t => { const k = tenSheet(t); if (k && !theo[k]) theo[k] = ds[t] || []; });
      if (!theo.soDo && !theo.tienDo && !theo.thuChi && !theo.danhMuc)
        throw Error('Không phải phiếu nhập V3: cần ít nhất một sheet tên "' + SHEET.soDo + '", "' + SHEET.tienDo + '", "' + SHEET.thuChi + '" hoặc "' + SHEET.danhMuc + '". File khách cũ (V2) thì dùng Cài đặt → Dữ liệu cũ.');
      Object.keys(theo).forEach(k => { kq.coSheet[k] = true; });
      // Mã công trình + thông tin khách: ở đầu sheet Số đo (hàng 4–10); sheet khác cũng có thể ghi "Mã công trình:".
      const ma = [];
      ['soDo', 'tienDo', 'thuChi'].forEach(k => {
        if (!theo[k]) return;
        const tt = docNhan(theo[k], k === 'soDo' ? HANG_TIEU_DE - 1 : 6);
        if (chu(tt.ma) && typeof tt.ma !== 'number') ma.push(chu(tt.ma).toUpperCase()); // ô công thức trống có thể ra 0
        if (k === 'soDo') TRUONG_TT.forEach(f => { if (tt[f] !== undefined) kq.thongTin[f] = f === 'ngayDat' || f === 'ngayLap' ? ngayO(tt[f]) : tt[f]; });
      });
      const khac = ma.filter((x, i) => ma.indexOf(x) === i);
      if (khac.length > 1) throw Error('Các sheet ghi mã công trình khác nhau (' + khac.join(', ') + '). Sửa cho giống nhau rồi nhập lại.');
      kq.ma = khac[0] || '';
      if (theo.soDo) { kq.soDo = docSoDoSheet(theo.soDo, cb); const t2 = docNhan(theo.soDo, HANG_TIEU_DE - 1); if (chu(t2.thoDo)) kq.thoDo = chu(t2.thoDo).slice(0, 60); }
      if (theo.tienDo) kq.tienDo = docTienDoSheet(theo.tienDo, cb);
      if (theo.thuChi) kq.thuChi = docThuChiSheet(theo.thuChi, cb);
      if (theo.danhMuc) kq.danhMuc = docDanhMucSheet(theo.danhMuc, cb);
      kq.ok = true;
    } catch (e) { kq.loi = e && e.message ? e.message : String(e); }
    return kq;
  }
  // Phiếu có phần nào gắn với một công trình không (để biết có cần mã công trình).
  const coCongTrinh = p => !!((p.soDo && p.soDo.coSoDo) || p.tienDo.length || p.thuChi.length || TRUONG_TT.some(k => chu(p.thongTin[k]) !== ''));

  // ---------- So với dữ liệu đang có ----------
  const TRUONG_TAM_PHIEU = ['kyHieu', 'rong', 'cao', 'sl', 'ghiChuNM'];
  function soSanhSoDo(cuVao, f, idMoi) {
    const SD = DomSoDo, cu = SD.chuan(cuVao), ops = [], thuTu = [], dung = new Set(), dem = { them: 0, sua: 0, xoa: 0, tangMoi: 0, tangXoa: 0, pkThem: 0, pkSua: 0, pkXoa: 0, nt: 0 };
    const gt = (k, v) => SD.giaTriO(k, v);
    const TRUONG = TRUONG_TAM_PHIEU.concat(f.coHinhVe ? ['hinhVe'] : [], f.coCanh4 ? DomSoDo.CANH : []);
    const tamMoi = x => { const t = { id: idMoi() }; TRUONG.forEach(k => { const v = gt(k, x[k]); if (v !== '') t[k] = v; }); x.id = t.id; return t; };
    // Kiểu riêng của tấm (GĐ13c) so với kiểu tầng: chỉ khi phiếu ghi kiểu ở hàng đó; hàng không ghi = theo tầng.
    const rieng = (x, tang) => { const o = SD.kieuRieng(x.kieu, tang); x.kieuLap = o.kieuLap || ''; return o; };
    const tamMoiK = (x, tang) => { const o = rieng(x, tang), t = tamMoi(x); if (o.kieuLap) t.kieuLap = o.kieuLap; ['truRong', 'truCao'].forEach(k => { if (o[k] !== undefined) t[k] = o[k]; }); return t; };
    f.tang.forEach(ft => {
      const ct = cu.tang.find(t => !dung.has(t.id) && fold(t.ten) === fold(ft.ten));
      if (!ct) {
        const kl = ft.kieu || { kieuLap: DomSoDo.kieuTheoTen(ft.ten) }; // Tr1, Phủ khung → không trừ
        const tg = Object.assign({ id: idMoi(), ten: ft.ten }, kl, { tam: ft.tam.map(x => tamMoiK(x, kl)) });
        ops.push({ loai: 'themTang', sau: '', tang: tg });
        thuTu.push(tg.id); dem.tangMoi++; dem.them += ft.tam.length;
        return;
      }
      dung.add(ct.id); thuTu.push(ct.id);
      // Tầng đã có: giữ kiểu tầng nếu phiếu còn hàng ghi đúng kiểu đó (xuất phiếu ghi kiểu mọi hàng, tấm đầu có thể mang kiểu riêng).
      const kCu = { kieuLap: ct.kieuLap || 'lot_khung', truRong: ct.truRong, truCao: ct.truCao };
      if (ft.kieu && ft.tam.some(x => x.kieu && SD.khoaKieu(x.kieu) === SD.khoaKieu(kCu))) ft.kieu = null;
      const kTang = ft.kieu || kCu;
      if (ft.kieu) {
        const doi = {}, goc = {};
        ['kieuLap', 'truRong', 'truCao'].forEach(k => {
          const moi = k === 'kieuLap' ? ft.kieu.kieuLap : gt(k, ft.kieu[k]), cuV = k === 'kieuLap' ? (ct.kieuLap || 'lot_khung') : gt(k, ct[k]);
          if (!giong(moi, cuV)) { doi[k] = moi; goc[k] = ct[k] === undefined ? '' : ct[k]; }
        });
        if (Object.keys(doi).length) { ops.push({ loai: 'suaTang', tangId: ct.id, doi, goc }); ft.doiKieu = true; }
      }
      let truoc = '^';
      ft.tam.forEach((x, j) => {
        const c = ct.tam[j];
        if (!c) { const t = tamMoiK(x, kTang); ops.push({ loai: 'themTam', tangId: ct.id, sau: truoc, tam: t }); dem.them++; truoc = t.id; return; }
        x.id = c.id; truoc = c.id;
        const doi = {}, goc = {}, o = f.coKieu ? rieng(x, kTang) : null;
        const TR = o ? TRUONG.concat('kieuLap', Object.keys(o).filter(k => k !== 'kieuLap')) : TRUONG; // mức trừ riêng: chỉ ghi khi phiếu ghi Tùy chỉnh, không xóa
        if (o) Object.assign(x, o);
        TR.forEach(k => { const moi = gt(k, x[k]), cuV = gt(k, c[k]); if (!giong(moi, cuV)) { doi[k] = moi; goc[k] = c[k] === undefined ? '' : c[k]; } });
        if (Object.keys(doi).length) { ops.push({ loai: 'suaTam', tamId: c.id, doi, goc }); dem.sua++; }
      });
      ct.tam.slice(ft.tam.length).forEach(c => { ops.push({ loai: 'xoaTam', tamId: c.id }); dem.xoa++; });
    });
    cu.tang.filter(t => !dung.has(t.id)).forEach(t => { ops.push({ loai: 'xoaTang', tangId: t.id }); dem.tangXoa++; dem.xoa += t.tam.length; });
    // Thứ tự tầng như trong phiếu
    let sd = SD.apDung(cu, ops).soDo;
    thuTu.forEach((id, i) => {
      if (sd.tang[i] && sd.tang[i].id === id) return;
      const op = { loai: 'chuyenTang', tangId: id, sau: i ? thuTu[i - 1] : '^' };
      ops.push(op); sd = SD.apDung(sd, [op]).soDo;
    });
    // Phụ kiện: ghép theo tên
    const pkDung = new Set();
    f.phuKien.forEach(x => {
      const c = cu.phuKien.find(p => !pkDung.has(p.id) && fold(p.ten) === fold(x.ten));
      if (!c) { const pk = { id: idMoi(), ten: x.ten }; if (x.donVi) pk.donVi = x.donVi; if (x.sl !== null) pk.sl = x.sl; x.id = pk.id; ops.push({ loai: 'themPK', sau: '', pk }); dem.pkThem++; return; }
      pkDung.add(c.id); x.id = c.id;
      const doi = {}, goc = {};
      [['donVi', x.donVi], ['sl', x.sl]].forEach(([k, v]) => { const moi = gt(k, v), cuV = gt(k, c[k]); if (!giong(moi, cuV)) { doi[k] = moi; goc[k] = c[k] === undefined ? '' : c[k]; } });
      if (Object.keys(doi).length) { ops.push({ loai: 'suaPK', pkId: c.id, doi, goc }); dem.pkSua++; }
    });
    cu.phuKien.filter(p => !pkDung.has(p.id)).forEach(p => { ops.push({ loai: 'xoaPK', pkId: p.id }); dem.pkXoa++; });
    // Nghiệm thu: chỉ khi phiếu có số thực tế; khi đó cột thực tế trong phiếu là toàn bộ (ô trống = chưa đo thực tế).
    if (f.coNT) {
      f.tang.forEach(ft => ft.tam.forEach(x => {
        const nt = cu.nghiemThu[x.id] || {}, doi = {}, goc = {};
        ['rong', 'cao', 'sl'].forEach(k => { const moi = x.tt[k] === undefined ? '' : x.tt[k]; if (!giong(moi, nt[k])) { doi[k] = moi; goc[k] = nt[k] === undefined ? '' : nt[k]; } });
        if (!Object.keys(doi).length) return;
        if (!Object.keys(x.tt).length) ops.push({ loai: 'xoaNT', tamId: x.id }); else ops.push({ loai: 'suaNT', tamId: x.id, doi, goc });
        dem.nt++;
      }));
    }
    const kq = SD.apDung(cu, ops).soDo;
    return { ops, dem, soDoMoi: kq };
  }

  // Đơn giá → đường dẫn sửa bản nháp báo giá. Đã có đơn giá chung: chỉ ghi giá riêng của tấm khác giá đang tính (ít thay đổi nhất).
  // Chưa có: dựng như GĐ9 (giá gặp nhiều nhất làm đơn giá chung, rồi theo tầng, theo tấm).
  function soSanhGia(sdMoi, f, dcVao) {
    const pTam = {}, pPK = {};
    f.tang.forEach(t => t.tam.forEach(x => { if (x.donGia !== null && x.id) pTam[x.id] = x.donGia; }));
    f.phuKien.forEach(x => { if (x.donGia !== null && x.id) pPK[x.id] = x.donGia; });
    if (!Object.keys(pTam).length && !Object.keys(pPK).length) return null;
    const dc = dcVao && typeof dcVao === 'object' && !dcVao._loiJson ? dcVao : {}, doi = {}, goc = {}, g = soO;
    const dat = (duong, v, cuV) => { doi[duong] = v; goc[duong] = cuV === undefined || cuV === null ? '' : cuV; };
    if (g(dc.donGia) === null) {
      const moi = DomChuyen.dieuChinh(sdMoi, pTam, pPK) || {};
      if (moi.donGia !== undefined) dat('donGia', moi.donGia, dc.donGia);
      ['giaTang', 'giaTam', 'giaPhuKien'].forEach(n => Object.keys(moi[n] || {}).forEach(id => { if (!giong(moi[n][id], (dc[n] || {})[id])) dat(n + '.' + id, moi[n][id], (dc[n] || {})[id]); }));
    } else {
      sdMoi.tang.forEach(t => t.tam.forEach(x => {
        if (pTam[x.id] === undefined) return;
        const nen = g((dc.giaTang || {})[t.id]) !== null ? g((dc.giaTang || {})[t.id]) : g(dc.donGia);
        const rieng = g((dc.giaTam || {})[x.id]), dang = rieng !== null ? rieng : nen, muon = pTam[x.id];
        if (muon === dang) return;
        dat('giaTam.' + x.id, muon === nen ? '' : muon, (dc.giaTam || {})[x.id]);
      }));
      Object.keys(pPK).forEach(id => { if (g((dc.giaPhuKien || {})[id]) !== pPK[id]) dat('giaPhuKien.' + id, pPK[id], (dc.giaPhuKien || {})[id]); });
    }
    return Object.keys(doi).length ? { doi, goc } : { doi: {}, goc: {} };
  }

  // Mã phiếu thu/chi sinh từ nội dung: nhập lại cùng phiếu không sinh phiếu mới (máy chủ trả "đã có").
  function bam(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }

  /**
   * phieu = doc(raw). ht = { congTrinh (null = tạo mới), soDo, buoc: [dòng Buoc], thanhToan, chiPhi, dieuChinh (nháp báo giá) }.
   * o = { vaiTro, tenTho, dsBuoc (DanhMuc buoc), dsTrangThai, danhMuc: {loai: [{ten, giaMacDinh}]}, dsCongTrinh (để cảnh báo trùng),
   *       ngauNhien (test) }.
   * Trả { tao, thongTin, soDo, baoGia, buoc, phieu, danhMuc, boQua, canhBao, soViec, xoaTam }. Mỗi phần null/[] = không đổi gì.
   */
  function keHoach(p, ht, opts) {
    opts = opts || {};
    const K = C(), vai = opts.vaiTro, cb = p.canhBao.slice(), boQua = [], ct = ht.congTrinh || null;
    const kq = { tao: false, thongTin: null, soDo: null, baoGia: null, buoc: [], phieu: [], danhMuc: [], boQua, canhBao: cb, soViec: 0, xoaTam: 0 };
    const gan = coCongTrinh(p);
    if (!ct && gan) {
      if (!coQuyen(vai, 'nhan_vien')) throw Error('Phiếu chưa ghi mã công trình. Thợ chỉ nhập vào công trình đã có: ghi mã (vd TK-26-031) vào ô "Mã công trình:" ở đầu sheet "' + SHEET.soDo + '".');
      kq.tao = true;
    }

    // 1. Thông tin khách
    const vao = {};
    TRUONG_TT.forEach(k => { const v = p.thongTin[k]; if (v === undefined || chu(v) === '') return; vao[k] = laXoa(v) ? '' : (k === 'luuY' ? String(v).replace(/\r\n?/g, '\n').trim() : (k === 'sdt' && typeof v === 'number' ? (String(v).length === 9 ? '0' : '') + v : v)); });
    const kt = DomCongTrinh.kiemTra(vao);
    Object.keys(kt.loi).forEach(k => { cb.push(DomCongTrinh.TEN_TRUONG[k] + ': ' + kt.loi[k] + ' Không nhập ô này.'); delete kt.sach[k]; });
    if (kq.tao) {
      if (!kt.sach.tenKhach) throw Error('Phiếu chưa có mã công trình nên app sẽ tạo công trình mới, nhưng ô "Khách hàng:" đang trống.');
      kq.thongTin = { thayDoi: kt.sach, goc: {}, dong: Object.keys(kt.sach).filter(k => kt.sach[k] !== '').map(k => ({ truong: DomCongTrinh.TEN_TRUONG[k], cu: '', moi: kt.sach[k] })) };
      const trung = (opts.dsCongTrinh || []).filter(c => c.trangThai !== 'da_xoa' && fold(c.tenKhach) === fold(kt.sach.tenKhach) && (!kt.sach.sdt || !c.sdt || c.sdt === kt.sach.sdt));
      if (trung.length) cb.push('Đã có công trình cùng tên khách: ' + trung.slice(0, 3).map(c => c.id).join(', ') + '. Nếu là cùng công trình thì ghi mã vào ô "Mã công trình:" để nhập vào đó, đừng tạo mới.');
    } else if (ct) {
      const doi = {}, goc = {}, dong = [];
      Object.keys(kt.sach).forEach(k => {
        const cuV = k === 'ngayDat' || k === 'ngayLap' ? (K.isoNgay(ct[k]) || chu(ct[k])) : String(ct[k] === undefined || ct[k] === null ? '' : ct[k]);
        if (giong(kt.sach[k], cuV) || (k !== 'luuY' && giong(kt.sach[k], chu(cuV)))) return;
        doi[k] = kt.sach[k]; goc[k] = ct[k] === undefined ? '' : ct[k];
        dong.push({ truong: DomCongTrinh.TEN_TRUONG[k], cu: cuV, moi: kt.sach[k] });
      });
      if (dong.length) {
        if (!coQuyen(vai, 'nhan_vien')) boQua.push('Thông tin khách (' + dong.length + ' ô khác app): chỉ Nhân viên sửa được.');
        else kq.thongTin = { thayDoi: doi, goc, version: ct.version, dong };
      }
    }

    // 2. Số đo (+ nghiệm thu) và 3. đơn giá
    const f = p.soDo;
    if (f && f.coSoDo) {
      const co = new Set(), sd0 = DomSoDo.chuan(ht.soDo);
      sd0.tang.forEach(t => { co.add(t.id); t.tam.forEach(x => co.add(x.id)); }); sd0.phuKien.forEach(x => co.add(x.id));
      const idMoi = () => { for (;;) { const x = K.idNgan(null, opts.ngauNhien) + K.idNgan(null, opts.ngauNhien).slice(0, 2); if (!co.has(x)) { co.add(x); return x; } } };
      const s = soSanhSoDo(ht.soDo, f, idMoi);
      if (s.ops.length) {
        const t0 = DomSoDo.tinh(sd0, { truMacDinh: opts.truMacDinh }), t1 = DomSoDo.tinh(s.soDoMoi, { truMacDinh: opts.truMacDinh });
        const d = s.dem, dong = [];
        if (d.tangMoi) dong.push('Thêm ' + d.tangMoi + ' tầng');
        if (d.them) dong.push('thêm ' + d.them + ' tấm');
        if (d.sua) dong.push('sửa ' + d.sua + ' tấm');
        if (d.xoa) dong.push('xóa ' + d.xoa + ' tấm' + (d.tangXoa ? ' (' + d.tangXoa + ' tầng)' : ''));
        const kieu = f.tang.filter(t => t.doiKieu).map(t => t.ten + ' → ' + tenKieu(t.kieu));
        if (kieu.length) dong.push('kiểu lắp ' + kieu.join(', '));
        if (d.pkThem || d.pkSua || d.pkXoa) dong.push('phụ kiện: ' + [d.pkThem && 'thêm ' + d.pkThem, d.pkSua && 'sửa ' + d.pkSua, d.pkXoa && 'xóa ' + d.pkXoa].filter(Boolean).join(', '));
        if (d.nt) dong.push('nghiệm thu thực tế ' + d.nt + ' tấm');
        kq.soDo = { ops: s.ops, dem: d, dong, truoc: { tam: t0.tongTam, m2: t0.tongM2 }, sau: { tam: t1.tongTam, m2: t1.tongM2 }, canXem: t1.canXem.length };
        kq.xoaTam = d.xoa;
        if (d.xoa && sd0.tang.length) cb.push('Số đo trong phiếu thiếu ' + d.xoa + ' tấm so với app: các tấm đó sẽ bị XÓA. Nếu phiếu chỉ ghi phần mới đo, hãy tải "phiếu điền sẵn" của công trình rồi thêm vào đó.');
        if (t1.canXem.length) cb.push(t1.canXem.length + ' tấm cần xem lại sau khi nhập (thiếu chiều, kích thước lạ, SL sai…): xem ở tab Số đo.');
      }
      if (f.coGia) {
        if (!coQuyen(vai, 'nhan_vien')) boQua.push('Đơn giá: chỉ Nhân viên nhập được, bỏ qua cột Đơn giá.');
        else {
          const g = soSanhGia(s.soDoMoi, f, ht.dieuChinh);
          if (g && Object.keys(g.doi).length) {
            kq.baoGia = { doi: g.doi, goc: g.goc, dong: ['Sửa ' + Object.keys(g.doi).length + ' ô giá ở bản nháp báo giá'] };
            if (f.thieuGia && soO((ht.dieuChinh || {}).donGia) === null && g.doi.donGia !== undefined)
              cb.push(f.thieuGia + ' tấm để trống đơn giá → tính theo đơn giá chung ' + Number(g.doi.donGia).toLocaleString('vi-VN') + ' đ (giá gặp nhiều nhất trong phiếu).');
          }
        }
      }
    }

    // 4. Tiến độ
    const dsB = ct ? DomTienDo.buocCua(opts.dsBuoc || [], ct, ht.buoc) : DomTienDo.buocHien(opts.dsBuoc || []);
    const daGhi = new Set();
    p.tienDo.forEach(r => {
      let b = null;
      if (r.ma) b = dsB.find(x => x.ma === r.ma) || null;
      if (!b && r.ten) b = dsB.find(x => fold(x.ten) === fold(r.ten)) || null;
      if (!b && r.so) { b = dsB[r.so - 1] || null; if (b && r.ten) cb.push('Tiến độ hàng ' + r.dong + ': "' + r.ten + '" khác tên bước ' + r.so + ' trên app ("' + b.ten + '"): vẫn ghi vào bước ' + r.so + '.'); }
      if (!b) { boQua.push('Tiến độ hàng ' + r.dong + ': không có bước "' + (r.ten || r.so || r.ma) + '" trên app.'); return; }
      if (daGhi.has(b.ma)) { boQua.push('Tiến độ hàng ' + r.dong + ': bước "' + b.ten + '" ghi hai lần trong phiếu, chỉ lấy lần đầu.'); return; }
      daGhi.add(b.ma);
      const so = dsB.indexOf(b) + 1, cu = (ht.buoc || []).find(x => x.buoc === b.ma) || null, vaoB = {};
      ['ngay', 'nguoi', 'trangThai', 'ghiChu'].forEach(k => { const v = r[k]; if (chu(v) === '') return; vaoB[k] = laXoa(v) ? '' : v; });
      const kb = DomTienDo.sachBuoc(vaoB, opts.dsTrangThai || []);
      Object.keys(kb.loi).forEach(k => cb.push('Bước ' + so + ' (hàng ' + r.dong + '): ' + kb.loi[k] + ' Không nhập ô này.'));
      const doi = {}, goc = {};
      Object.keys(kb.sach).forEach(k => {
        const cuV = cu ? (k === 'ngay' ? (K.isoNgay(cu.ngay) || chu(cu.ngay)) : String(cu[k] === undefined || cu[k] === null ? '' : cu[k])) : '';
        if (k === 'nguoi' ? fold(kb.sach[k]) === fold(cuV) : giong(kb.sach[k], k === 'ghiChu' ? cuV.trim() : cuV)) return;
        doi[k] = kb.sach[k]; goc[k] = cu && cu[k] !== undefined && cu[k] !== null ? cu[k] : '';
      });
      if (!Object.keys(doi).length) return;
      if (vai === 'tho') {
        if (!cu || !DomTienDo.laNguoi(cu.nguoi, opts.tenTho)) { boQua.push('Bước ' + so + ' "' + b.ten + '": không phải bước bạn phụ trách.'); return; }
        if (doi.nguoi !== undefined) { boQua.push('Bước ' + so + ': thợ không đổi được người phụ trách.'); delete doi.nguoi; delete goc.nguoi; }
        if (!Object.keys(doi).length) return;
      }
      kq.buoc.push({ ma: b.ma, so, ten: b.ten, thayDoi: doi, version: cu ? cu.version : null, goc,
        dong: Object.keys(doi).map(k => ({ truong: { ngay: 'Ngày', nguoi: 'Người', trangThai: 'Trạng thái', ghiChu: 'Ghi chú' }[k], cu: goc[k] === '' ? '' : (k === 'ngay' ? K.ngayVN(K.isoNgay(goc[k])) || goc[k] : goc[k]), moi: k === 'ngay' ? K.ngayVN(doi[k]) : doi[k] })) });
    });

    // 4b. Ô "Thợ đo:" ở đầu sheet Số đo (15/12/2026) = người phụ trách bước đi đo, khi sheet Tiến độ không ghi người cho bước đó.
    const bDo = chu(p.thoDo) ? DomTienDo.buocDo(opts.dsBuoc || [], ct, ht.buoc) : null;
    if (bDo && !p.tienDo.some(r => chu(r.nguoi) && ((r.ma && r.ma === bDo.ma) || (r.ten && fold(r.ten) === fold(bDo.ten)) || (r.so && dsB[r.so - 1] && dsB[r.so - 1].ma === bDo.ma)))) {
      const moi = laXoa(p.thoDo) ? '' : chu(p.thoDo), cu = (ht.buoc || []).find(x => x.buoc === bDo.ma) || null;
      if (fold(moi) !== fold(bDo.nguoi)) {
        if (vai === 'tho') boQua.push('Thợ đo "' + moi + '": thợ không đổi được người phụ trách bước "' + bDo.ten + '".');
        else {
          const so = dsB.findIndex(x => x.ma === bDo.ma) + 1, co = kq.buoc.find(x => x.ma === bDo.ma);
          const dong1 = { truong: 'Người', cu: bDo.nguoi, moi };
          if (co) { co.thayDoi.nguoi = moi; co.goc.nguoi = cu && cu.nguoi ? cu.nguoi : ''; co.dong.push(dong1); }
          else kq.buoc.push({ ma: bDo.ma, so, ten: bDo.ten, thayDoi: { nguoi: moi }, version: cu ? cu.version : null, goc: { nguoi: cu && cu.nguoi ? cu.nguoi : '' }, dong: [dong1] });
        }
      }
    }

    // 5. Thu chi
    if (p.thuChi.length) {
      if (!coQuyen(vai, 'nhan_vien')) boQua.push('Thu chi (' + p.thuChi.length + ' dòng): chỉ Nhân viên nhập được.');
      else {
        const maB = dsB.map(b => b.ma), khoaCT = ct ? ct.id : 'moi-' + bam(String(Math.random()) + Date.now()), demKhoa = {};
        const conHL = r => r && r.trangThai !== 'da_xoa';
        p.thuChi.forEach(r => {
          const loai = docLoaiTC(r.loai);
          if (!loai) { boQua.push('Thu chi hàng ' + r.dong + ': loại "' + r.loai + '" không có (Thu, Kính nhập, Vật tư, Nhân công, Chi phí khác).'); return; }
          const thu = loai === 'thu', bang = thu ? 'ThanhToan' : 'ChiPhi', rows = (thu ? ht.thanhToan : ht.chiPhi) || [];
          let buoc = '';
          if (thu && chu(r.buoc)) { const bb = docBuoc(r.buoc); const x = bb.ma ? dsB.find(y => y.ma === bb.ma) : dsB[(bb.so || 0) - 1]; if (x) buoc = x.ma; else cb.push('Thu chi hàng ' + r.dong + ': không có bước "' + chu(r.buoc) + '", phiếu không gắn bước.'); }
          const du = thu ? { ngay: r.ngay, soTien: r.soTien, buoc, hinhThuc: docHinhThuc(r.hinhThuc), nguoiThu: r.nguoi, ghiChu: r.ghiChu }
            : { loai, ngay: r.ngay, soTien: r.soTien, nhaCungCap: r.nguoi, ghiChu: r.ghiChu };
          const kc = thu ? DomCongNo.sachPhieu(du, maB) : DomCongNo.sachChi(du);
          if (!kc.ok) { boQua.push('Thu chi hàng ' + r.dong + ': ' + Object.keys(kc.loi).map(k => kc.loi[k]).join(' ')); return; }
          const moTa = (thu ? 'Thu ' : DomCongNo.TEN_LOAI_CHI[loai] + ' ') + K.ngayVN(kc.sach.ngay) + ' · ' + kc.sach.soTien.toLocaleString('vi-VN') + ' đ' + (kc.sach.ghiChu ? ' · ' + kc.sach.ghiChu.slice(0, 40) : '');
          if (r.ma) {
            const cu = rows.find(x => x.id === r.ma);
            if (cu) {
              if (!conHL(cu)) { boQua.push('Thu chi hàng ' + r.dong + ': phiếu ' + r.ma + ' đã bị xóa trên app.'); return; }
              if (cu.tuDong) { boQua.push('Thu chi hàng ' + r.dong + ': khoản chi ' + r.ma + ' tự động từ Đặt kính/Vật tư, sửa ở tab đó.'); return; }
              const goc = {}, doiK = [];
              Object.keys(kc.sach).forEach(k => { goc[k] = cu[k] === undefined || cu[k] === null ? '' : cu[k]; if (!giong(kc.sach[k], k === 'ngay' ? K.isoNgay(cu[k]) || cu[k] : k === 'hinhThuc' ? goc[k] || 'tien_mat' : goc[k])) doiK.push(k); });
              if (doiK.length) kq.phieu.push({ bang, id: cu.id, du: kc.sach, version: cu.version, goc, sua: true, moTa: 'Sửa ' + moTa });
              return;
            }
            if (((thu ? ht.chiPhi : ht.thanhToan) || []).some(x => x.id === r.ma)) { boQua.push('Thu chi hàng ' + r.dong + ': mã ' + r.ma + ' là ' + (thu ? 'khoản chi' : 'phiếu thu') + ', không đổi loại được. Xóa mã để thêm phiếu mới.'); return; }
            cb.push('Thu chi hàng ' + r.dong + ': không thấy phiếu ' + r.ma + ' trên app → thêm phiếu mới.');
          }
          // Phiếu mới. Trùng ngày + số tiền (+ loại) với phiếu đang có → coi là đã nhập rồi (nhập lại cùng phiếu không sinh trùng).
          const khoa = [bang, kc.sach.ngay, kc.sach.soTien, thu ? '' : loai].join('|');
          const k = demKhoa[khoa] = (demKhoa[khoa] || 0) + 1;
          const daCo = rows.filter(x => conHL(x) && (K.isoNgay(x.ngay) || x.ngay) === kc.sach.ngay && Number(x.soTien) === kc.sach.soTien && (thu || x.loai === loai));
          if (daCo.length >= k) { boQua.push('Thu chi hàng ' + r.dong + ': ' + moTa + ' đã có trên app (' + daCo[k - 1].id + '), không thêm nữa.'); return; }
          const id = (thu ? 'PT-' : 'CP-') + 'S' + bam(khoaCT + '|' + khoa + '|' + (kc.sach.ghiChu || '')) + '-' + k;
          kq.phieu.push({ bang, id, du: kc.sach, moi: true, moTa: 'Thêm ' + moTa });
        });
      }
    }

    // 6. Danh mục (Quản trị)
    if (p.danhMuc.length) {
      if (!coQuyen(vai, 'quan_tri')) boQua.push('Danh mục (' + p.danhMuc.length + ' dòng): chỉ Quản trị nhập được.');
      else {
        const theo = {};
        p.danhMuc.forEach(r => {
          const cu = ((opts.danhMuc || {})[r.loai] || []).find(x => fold(x.ten) === fold(r.ten));
          const coGia = r.loai === 'loai_kinh' || r.loai === 'phu_kien', gia = coGia && chu(r.gia) ? tien(r.gia) : null;
          if (coGia && chu(r.gia) && gia === null) cb.push('Danh mục hàng ' + r.dong + ': giá "' + chu(r.gia) + '" không đọc được.');
          if (cu && (gia === null || soO(cu.giaMacDinh) === gia)) return; // đã có, không đổi
          const nhom = theo[r.loai] = theo[r.loai] || { loai: r.loai, ten: LOAI_DM.find(x => x[0] === r.loai)[1], muc: [], them: 0, gia: 0 };
          if (nhom.muc.some(x => fold(x.ten) === fold(r.ten))) return;
          const m = { ten: r.ten };
          if (gia !== null) m.giaMacDinh = gia;
          if (r.donVi && r.loai === 'phu_kien') m.donVi = r.donVi;
          nhom.muc.push(m);
          if (cu) nhom.gia++; else nhom.them++;
        });
        kq.danhMuc = Object.keys(theo).map(k => theo[k]);
      }
    }

    kq.soViec = (kq.tao ? 1 : 0) + (kq.thongTin && !kq.tao ? 1 : 0) + (kq.soDo ? 1 : 0) + (kq.baoGia ? 1 : 0) + kq.buoc.length + kq.phieu.length + kq.danhMuc.length;
    return kq;
  }

  // ---------- Đọc tệp .xlsx (ExcelJS) → raw ----------
  function giaTriExcel(v) {
    if (v === null || v === undefined) return '';
    if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : C().isoTuNgay(v, 0); // ExcelJS: ngày = 0 giờ UTC
    if (typeof v === 'object') {
      if (Object.prototype.hasOwnProperty.call(v, 'result') || v.formula || v.sharedFormula) return giaTriExcel(v.result);
      if (Array.isArray(v.richText)) return v.richText.map(t => t.text).join('');
      if (v.hyperlink !== undefined || v.text !== undefined) { const t = giaTriExcel(v.text); return /^https?:/i.test(String(v.hyperlink || '')) && !/^https?:/i.test(String(t)) ? v.hyperlink : t; }
      if (v.error) return '';
      return '';
    }
    return v;
  }
  /** wb = ExcelJS.Workbook đã nạp. Trả raw cho doc(): chỉ các sheet của phiếu. */
  function docSo(wb, ten) {
    const sheets = {};
    wb.eachSheet(ws => {
      if (!laSheet(ws.name)) return;
      const nr = Math.min(ws.rowCount || 0, TOI_DA.hang), nc = Math.min(ws.columnCount || 0, TOI_DA.cot), rows = [];
      // Ô gộp: chỉ ô đầu có giá trị (ExcelJS chép giá trị vào mọi ô con), giống Google Sheets, để không ghép / không tách tầng hai lần.
      const oCon = o2 => o2.isMerged && o2.master && o2.master.address !== o2.address;
      for (let r = 1; r <= nr; r++) { const row = ws.getRow(r), a = []; for (let c = 1; c <= nc; c++) { const o2 = row.getCell(c); a.push(oCon(o2) ? '' : giaTriExcel(o2.value)); } rows.push(a); }
      sheets[ws.name] = rows;
    });
    return { ten: ten || '', sheets };
  }

  // ---------- Dựng tệp mẫu .xlsx (ExcelJS) ----------
  const MAU = { nen: 'FFF1F5F9', vien: 'FFCBD5E1', dien: 'FFFFF7E6', goiY: 'FFFEF1CC', chi: 'FF64748B', cam: 'FFC2410C', tieuDe: 'FF0F172A' };
  // Ô chọn của mẫu Drive "Phiếu nhập V3 - Quản trị - mẫu trống" (13/12/2026). Chỉ gợi ý: gõ chữ khác vẫn được.
  const DS_PHIEU = {
    // Loại kính, độ dày, hãng, màu kính, sập, màu sập, sơn: dùng chung với Tạo mới và form đầu Số đo (DomCongTrinh.TS).
    loaiKinh: DomCongTrinh.TS.loaiKinh, doDay: DomCongTrinh.TS.doDay, hang: DomCongTrinh.TS.hang, mauKinh: DomCongTrinh.TS.mauKinh,
    sap: DomCongTrinh.TS.sap, mauSap: DomCongTrinh.TS.mauSap, son: DomCongTrinh.TS.son,
    kieuLap: ['Lọt khung', 'Phủ khung (phủ bì)', 'Khung hèm', 'Tùy chỉnh 10/10'],
    // Cột "Tầng / nhóm" (góp ý 13/12/2026: thợ bấm chọn). T… lọt khung, Tr… phủ khung như ký hiệu file cũ; chỗ lắp; nhãn Phụ kiện.
    tang: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'Tr1', 'Tr2', 'Tr3', 'Tr4', 'Phủ khung', 'Khung hèm', 'Hầm', 'Trệt', 'Lửng', 'Tum', 'Phụ kiện'],
    // Ô "Khách hàng:" theo phiếu Drive của chủ (17/12/2026), ghép thêm tên khách đã có trên app (dsKhachPhieu).
    khach: ['Hải Phát', 'Asahi', 'Minh Anh', 'Vĩnh Lương', 'Trường Thành', 'Thang HN', 'Fucasi', 'E Home']
  };
  const SHEET_DS_KHACH = 'Danh sách khách'; // sheet ẩn chứa ô chọn Khách hàng (dài quá 255 ký tự nên không ghi thẳng vào ô chọn). doc() bỏ qua sheet này.
  // Danh sách cho ô Khách hàng: mẫu cố định trước, rồi tên khách trên app theo ABC. Bỏ trùng (không phân biệt hoa thường, dấu cách).
  function dsKhachPhieu(dsTen) {
    const da = new Set(), kq = [];
    const them = t => { const s = chu(t).replace(/\s+/g, ' ').trim(), k = fold(s); if (s && !da.has(k)) { da.add(k); kq.push(s); } };
    DS_PHIEU.khach.forEach(them);
    (dsTen || []).map(chu).filter(Boolean).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true })).forEach(them);
    return kq;
  }
  // Chia chữ đã lưu trên app ra các ô của phiếu điền sẵn; đọc lại (docNhan) ghép ra đúng chữ cũ. Không chia được thì để cả chữ ở ô đầu.
  // Hàm tách / ghép và danh sách ô chọn dùng chung ở DomCongTrinh (GĐ13b). Phiếu chỉ chia ô khi ghép lại ra đúng chữ cũ (khop).
  function tachKinh(s) { const k = DomCongTrinh.tachKinh(s); return k.khop ? k : { ca: chu(s) }; }
  const tachSap = s => DomCongTrinh.tachSap(s), tachSon = s => DomCongTrinh.tachSon(s), tachLuuY = s => DomCongTrinh.tachLuuY(s);
  const LUU_Y = DomCongTrinh.LUU_Y;
  const chuCot = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  // Ngày ghi dạng số sê-ri của Excel (số ngày từ 30/12/1899) + định dạng dd/mm/yyyy: Excel và Google Sheets đều hiện là ngày.
  const ngayExcel = iso => { const n = C().isoNgay(iso); if (!n) return iso || ''; const p = n.split('-').map(Number); return Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(1899, 11, 30)) / 864e5); };
  const vien = () => ({ top: { style: 'thin', color: { argb: MAU.vien } }, left: { style: 'thin', color: { argb: MAU.vien } }, bottom: { style: 'thin', color: { argb: MAU.vien } }, right: { style: 'thin', color: { argb: MAU.vien } } });
  const nen = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
  function dauTrang(ws, tieuDe, vaiTro, soCot, ghi) {
    ws.mergeCells(1, 1, 1, soCot);
    Object.assign(ws.getCell(1, 1), { value: tieuDe });
    ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: MAU.tieuDe } };
    ws.mergeCells(2, 1, 2, soCot);
    ws.getCell(2, 1).value = 'Phiếu nhập V3 · ' + VAI[vaiTro].ten + ' · mẫu ' + MAU_SO;
    ws.getCell(2, 1).font = { italic: true, size: 9, color: { argb: MAU.chi } };
    if (ghi) { ws.mergeCells(3, 1, 3, soCot); ws.getCell(3, 1).value = ghi; ws.getCell(3, 1).font = { size: 10, color: { argb: MAU.cam } }; ws.getCell(3, 1).alignment = { wrapText: true, vertical: 'top' }; ws.getRow(3).height = 30; }
  }
  function hangTieuDe(ws, r, cot) {
    cot.forEach((c, i) => {
      const o2 = ws.getCell(r, i + 1);
      o2.value = c[1]; o2.font = { bold: true }; o2.fill = nen(MAU.nen); o2.border = vien(); o2.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      ws.getColumn(i + 1).width = c[c.length === 3 ? 2 : 3];
    });
    ws.getRow(r).height = 30;
  }
  const dsChon = (ws, o2, ds, chat) => { if (ds && ds.length) o2.dataValidation = { type: 'list', allowBlank: true, formulae: ['"' + ds.map(x => String(x).replace(/[",]/g, ' ')).join(',').slice(0, 250) + '"'], showErrorMessage: !!chat, errorStyle: 'warning' }; };

  /**
   * Dựng phiếu cho một vai trò. du (không bắt buộc, để "điền sẵn") = { congTrinh, soDo, dieuChinh, buoc, thanhToan, chiPhi,
   * dsBuoc, dsTrangThai, dsNguoi: [tên], danhMuc: {loai: [{ten, giaMacDinh, donVi}]}, homNay }. Trả ExcelJS.Workbook.
   */
  function taoSo(ExcelJS, vaiTro, du) {
    du = du || {};
    const K = C(), V = VAI[vaiTro];
    if (!V) throw Error('Không có mẫu phiếu cho vai trò này.');
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Thành Kính V3'; wb.created = new Date();
    const ct = du.congTrinh || null, nv = coQuyen(vaiTro, 'nhan_vien');
    const dsB = ct ? DomTienDo.buocCua(du.dsBuoc || [], ct, du.buoc) : DomTienDo.buocHien(du.dsBuoc || []);
    const dsBuocTen = dsB.length ? dsB.map(b => b.ten) : MAC_DINH_BUOC;

    // Hướng dẫn
    const hd = wb.addWorksheet(SHEET.huongDan);
    hd.getColumn(1).width = 110;
    const dongHD = [['PHIẾU NHẬP – THÀNH KÍNH V3 · ' + V.ten.toUpperCase(), { bold: true, size: 14 }],
      ['Điền phiếu trên Google Sheets hoặc Excel, rồi vào app: mở công trình → "Nhập từ Sheets" (hoặc Thêm → Nhập từ phiếu Sheets), chọn tệp .xlsx hoặc dán link Google Sheets. App cho xem trước mọi thay đổi, bấm Nhập thì mới ghi.', {}],
      ['', {}], ['Quy tắc chung', { bold: true }],
      ['• Ô vàng là ô để điền. Ô trống = giữ nguyên trên app. Gõ dấu "-" = xóa ô đó trên app (thông tin khách, tiến độ).', {}],
      ['• Không đổi tên các sheet và hàng tiêu đề. Được chèn thêm hàng, thêm cột ghi chú riêng.', {}],
      ['• Ô "Mã công trình:" (sheet Số đo) cho biết nhập vào công trình nào.' + (nv ? ' Để trống thì app TẠO công trình mới từ phiếu.' : ' Thợ phải ghi mã (vd TK-26-031): mở công trình trên app để xem mã.'), {}],
      ['• Ngày gõ dạng 07/12/2026. Tiền gõ 2000000, 2.000.000 hoặc 2tr.', {}],
      ['', {}], ['Sheet "Số đo" (giống Bảng Số Liệu Gốc của File Mẫu)', { bold: true }],
      ['• Mỗi hàng một tấm: Rộng, Cao (mm), SL. Chọn tên nhóm (T1, T2…, Tr1…, Trệt, Tum…) ở cột "Tầng / nhóm" tại hàng đầu của nhóm; các hàng dưới thuộc nhóm đó. Tên nhóm in ở cột Ký hiệu của báo giá, đơn đặt kính.', {}],
      ['• Để trống một hàng giữa hai cụm số = hai nhóm khác nhau. Cụm sau không ghi tên thì app tự đặt tên tiếp theo.', {}],
      ['• Kiểu lắp chọn ở từng hàng: Lọt khung (trừ ' + ((du.truMacDinh && du.truMacDinh.rong) || 15) + '/' + ((du.truMacDinh && du.truMacDinh.cao) || 15) + ' mm), Phủ khung (phủ bì, không trừ), Khung hèm (rộng giữ nguyên, cao trừ 25 mm) hoặc "Tùy chỉnh 10/20" (trừ rộng/cao). Trong một nhóm mà đổi kiểu lắp thì app tách thành nhóm riêng cùng tên. Hàng không chọn thì theo hàng trên.', {}],
      ['• Phụ kiện: gõ tên vào cột Rộng (vd "V inox cây 3m"), đơn vị vào cột Cao (cây, bộ…), số lượng vào SL.', {}],
      ['• Thông tin khách: Khách hàng chọn trong danh sách (các khách đã có trên app) hoặc gõ tên mới; loại kính chọn từng ô (Cường Lực / An Toàn, độ dày, hãng, màu), loại sập + màu sập, sơn ngoài (CÓ + màu), Lưu ý có ô Bát to, Bát nhỏ, Kẹp định vị, V inox và ô ghi thêm. Ô chọn chỉ là gợi ý, gõ chữ khác vẫn được. App ghép các ô trên cùng hàng lại.', {}],
      ['• Có số đo trong phiếu thì bảng này là TOÀN BỘ số đo của công trình: tấm có trên app mà không có trong phiếu sẽ bị xóa. Muốn sửa số đo đã có, tải "phiếu điền sẵn" của công trình rồi sửa trên đó.', {}],
      ['• Cột "Cần hình vẽ": chọn "Có" ở tấm cần hình vẽ riêng khi đặt nhà máy (tấm xéo, khoét…). Vẫn ghi đủ Rộng, Cao để báo giá; đơn đặt kính bỏ số của tấm này và kèm hình vẽ của tầng (tải ở tab Số đo trên app).', {}],
      ...(ct ? [['• Ô "Thợ đo:" = người đi đo, phụ trách số liệu (người của bước đi đo ở Tiến độ). Tên này in ở đầu bản số đo gốc để thợ xác nhận trên app.', {}]] : []),
      ['• Tấm lệch (đo 4 cạnh): cột Rộng là rộng trên, Cao là cao trái. Điền thêm "Rộng dưới", "Cao phải" (để trống nếu bằng cạnh kia) và "Chéo" (góc trên trái → góc dưới phải). Cũng gõ được "1284/1310" ngay trong ô Rộng, Cao. Lệch đến ' + DomSoDo.LECH_TOI_DA + ' mm app lấy trung bình; lệch hơn: báo giá lấy cạnh lớn, đơn nhà máy ghi 4 cạnh.', {}],
      ['• Cột "Nghiệm thu thực tế" (Rộng TT, Cao TT, SL TT): điền sau khi lắp, chỉ khi số thực tế khác số đặt.', {}]];
    if (nv) dongHD.push(['• Cột "Đơn giá": giá mỗi m² của tấm (phụ kiện: giá mỗi đơn vị). App ghi vào bản nháp báo giá; chốt báo giá vẫn làm trên app.', {}]);
    dongHD.push(['', {}], ['Sheet "Tiến độ"', { bold: true }],
      ['• Mỗi hàng một bước: Ngày, Người phụ trách, Trạng thái (Chưa làm, Đang làm, Đang chờ, Đã xong, Sự cố, Đã hủy), Ghi chú.', {}]);
    if (vaiTro === 'tho') dongHD.push(['• Thợ chỉ cập nhật được bước mình phụ trách, không đổi người phụ trách. Các bước khác app bỏ qua và báo lại.', {}]);
    if (nv) dongHD.push(['', {}], ['Sheet "Thu chi"', { bold: true }],
      ['• Mỗi hàng một phiếu thu hoặc khoản chi. Loại: Thu, Kính nhập, Vật tư, Nhân công, Chi phí khác. Bước (B1…B11) chỉ cho phiếu thu.', {}],
      ['• Cột "Mã phiếu" để trống với phiếu mới; phiếu có mã (từ phiếu điền sẵn) thì app sửa đúng phiếu đó. Phiếu cùng ngày, cùng số tiền với phiếu đã có thì app coi là đã nhập.', {}]);
    if (vaiTro === 'quan_tri') dongHD.push(['', {}], ['Sheet "Danh mục"', { bold: true }],
      ['• Thêm loại kính, phụ kiện, loại sập, màu sơn, nhà cung cấp. Tên đã có thì chỉ cập nhật giá mặc định (nếu ghi).', {}]);
    dongHD.forEach((d, i) => { const c2 = hd.getCell(i + 1, 1); c2.value = d[0]; c2.font = d[1]; c2.alignment = { wrapText: true, vertical: 'top' }; });

    // Số đo
    const cot = COT_SD.filter(c => !c[4] || coQuyen(vaiTro, c[4])), soCot = cot.length, ci = {};
    cot.forEach((c, i) => { ci[c[0]] = i + 1; });
    const ws = wb.addWorksheet(SHEET.soDo, { views: [{ state: 'frozen', ySplit: HANG_TIEU_DE }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    dauTrang(ws, 'BẢNG SỐ LIỆU GỐC – PHIẾU NHẬP V3', vaiTro, soCot, nv ? 'Ô vàng để điền. Ô trống = giữ nguyên trên app. Xem sheet "Hướng dẫn".'
      : 'Thợ điền: Mã công trình, số đo, nghiệm thu thực tế. Thông tin khách chỉ để xem (nhân viên sửa trên app). Xem sheet "Hướng dẫn".');
    const tt = ct || {}, sua = nv;
    const nhanO = (r, c, nhan, gt, rong, dinhDang) => {
      ws.getCell(r, c).value = nhan; ws.getCell(r, c).font = { bold: true };
      const o2 = ws.getCell(r, c + 2);
      if (rong > 1) ws.mergeCells(r, c + 2, r, c + 1 + rong);
      o2.value = gt === undefined || gt === null || gt === '' ? null : gt;
      if (dinhDang) o2.numFmt = dinhDang;
      o2.alignment = { vertical: 'top', wrapText: true };
      if (sua || nhan === 'Mã công trình:') { o2.fill = nen(MAU.dien); o2.border = vien(); }
    };
    const P2 = 8, rongP = soCot - P2 - 1; // cột nhãn bên phải (H) và số ô giá trị bên phải (J…)
    nhanO(4, 1, 'Mã công trình:', tt.id || '', 2, '@');
    nhanO(4, P2, 'Ngày đặt:', tt.ngayDat ? ngayExcel(tt.ngayDat) : '', rongP, 'dd/mm/yyyy');
    nhanO(5, 1, 'Khách hàng:', tt.tenKhach, 5);
    const dsK = sua ? dsKhachPhieu(du.dsKhach) : [];
    if (dsK.length) {
      ws.getCell(5, 3).dataValidation = { type: 'list', allowBlank: true, formulae: ["'" + SHEET_DS_KHACH + "'!$A$1:$A$" + dsK.length], showErrorMessage: false };
    }
    nhanO(5, P2, 'Điện thoại:', tt.sdt || '', rongP, '@');
    nhanO(6, 1, 'Địa chỉ thi công:', tt.diaChi, 5);
    nhanO(6, P2, 'Link Drive:', tt.linkDrive, rongP);
    // Hàng 7, 8, 10 theo mẫu Drive của chủ (13/12/2026): ô chọn chia nhiều cột, ô gợi ý; app ghép lại khi đọc (docNhan).
    const oDien = (r, c, gt, ds, den) => {
      if (den > c) ws.mergeCells(r, c, r, den);
      const o2 = ws.getCell(r, c);
      o2.value = gt === undefined || gt === null || gt === '' ? null : gt;
      o2.alignment = { vertical: 'top', wrapText: true };
      if (sua) { o2.fill = nen(MAU.dien); o2.border = vien(); dsChon(ws, o2, ds); }
    };
    const oGoiY = (r, c, chuGoiY) => { const o2 = ws.getCell(r, c); o2.value = chuGoiY; o2.font = { color: { argb: MAU.chi } }; if (sua) o2.fill = nen(MAU.goiY); };
    const nhan = (r, c, chuNhan) => { ws.getCell(r, c).value = chuNhan; ws.getCell(r, c).font = { bold: true }; };
    const kinh = tachKinh(tt.loaiKinh), sap = tachSap(tt.loaiSap), son = tachSon(tt.mauSonNgoai), ly = tachLuuY(tt.luuY);
    nhan(7, 1, 'Chủng loại kính:');
    if (kinh.ca) oDien(7, 3, kinh.ca, null, 7);
    else { ws.getCell(7, 3).value = 'Kính '; oDien(7, 4, kinh.loai, DS_PHIEU.loaiKinh); oDien(7, 5, kinh.day, DS_PHIEU.doDay); oDien(7, 6, kinh.hang, DS_PHIEU.hang); oDien(7, 7, kinh.mau, DS_PHIEU.mauKinh); }
    nhan(8, 1, 'Loại Sập:'); oDien(8, 2, sap.sap, DS_PHIEU.sap); oGoiY(8, 3, 'Màu sập: '); oDien(8, 4, sap.mau, DS_PHIEU.mauSap, 7);
    nhan(8, P2, 'Sơn ngoài màu:'); oDien(8, P2 + 1, son.co, DS_PHIEU.son); oDien(8, P2 + 2, son.mau, null, soCot);
    nhanO(9, 1, 'Ngày lắp đặt:', tt.ngayLap ? ngayExcel(tt.ngayLap) : '', 2, 'dd/mm/yyyy');
    // Ô "Thợ đo:" chỉ ở phiếu điền sẵn của một công trình (16/12/2026: mẫu trống chỉ là file mẫu; tên thợ hiện ở bản số đo gốc nháp).
    if (ct) {
      const bDo = DomTienDo.buocDo(du.dsBuoc || [], ct, du.buoc);
      nhanO(9, P2, 'Thợ đo:', bDo ? bDo.nguoi : '', rongP);
      if (sua && du.dsNguoi && du.dsNguoi.length) dsChon(ws, ws.getCell(9, P2 + 2), du.dsNguoi);
    }
    nhan(10, 1, 'Lưu ý:');
    LUU_Y.forEach(([k, chuGoiY], i) => { oGoiY(10, 2 + 2 * i, chuGoiY); ws.getCell(10, 2 + 2 * i).alignment = { vertical: 'top', wrapText: true }; oDien(10, 3 + 2 * i, ly[k]); });
    oDien(10, 2 + 2 * LUU_Y.length, ly.khac, null, soCot);
    ws.getRow(10).height = 32;
    // Hàng 11 (nhóm) + 12 (tên cột)
    hangTieuDe(ws, HANG_TIEU_DE, cot.map(c => [c[0], c[1], c[3]]));
    cot.forEach((c, i) => { if (c[2]) { const o2 = ws.getCell(HANG_TIEU_DE - 1, i + 1); o2.value = c[2]; o2.font = { bold: true, size: 9 }; o2.fill = nen(MAU.nen); o2.alignment = { horizontal: 'center' }; o2.border = vien(); } });
    [['rong', 'cao'], ['rong2', 'cheo'], ['ttRong', 'ttSl']].forEach(([a, b]) => { if (ci[a] && ci[b]) ws.mergeCells(HANG_TIEU_DE - 1, ci[a], HANG_TIEU_DE - 1, ci[b]); });
    // Dữ liệu
    const dong = [], sd = DomSoDo.chuan(du.soDo), dc = du.dieuChinh || {}, g = soO;
    sd.tang.forEach(t => {
      const giaNen = g((dc.giaTang || {})[t.id]) !== null ? g((dc.giaTang || {})[t.id]) : g(dc.donGia);
      (t.tam.length ? t.tam : [null]).forEach((x, j) => {
        const nt = x ? sd.nghiemThu[x.id] || {} : {};
        const gia = x ? (g((dc.giaTam || {})[x.id]) !== null ? g((dc.giaTam || {})[x.id]) : giaNen) : null;
        // Kiểu lắp ghi ở mọi hàng (GĐ13c: tấm có kiểu riêng); hàng đầu là kiểu tầng trừ khi tấm đầu mang kiểu riêng.
        const kieuX = x && DomSoDo.KIEU_LAP.indexOf(x.kieuLap) >= 0 ? { kieuLap: x.kieuLap, truRong: x.kieuLap === 'tuy_chinh' ? x.truRong : null, truCao: x.kieuLap === 'tuy_chinh' ? x.truCao : null } : null;
        const kieuTg = t.kieuLap === 'tuy_chinh' && x && x.kieuLap === undefined && (x.truRong !== undefined || x.truCao !== undefined)
          ? { kieuLap: 'tuy_chinh', truRong: x.truRong !== undefined ? x.truRong : t.truRong, truCao: x.truCao !== undefined ? x.truCao : t.truCao } : t;
        dong.push({ tang: j ? '' : t.ten, kieuLap: tenKieu(kieuX || kieuTg) || tenKieu({ kieuLap: 'lot_khung' }), rong: x ? x.rong : '', cao: x ? x.cao : '', sl: x ? x.sl : '', kyHieu: x ? x.kyHieu || '' : '',
          ghiChuNM: x ? x.ghiChuNM || '' : '', hinhVe: x && DomSoDo.laCo(x.hinhVe) ? 'Có' : '', donGia: gia === null ? '' : gia, ttRong: nt.rong, ttCao: nt.cao, ttSl: nt.sl,
          rong2: x ? x.rong2 : '', cao2: x ? x.cao2 : '', cheo: x ? x.cheo : '' });
      });
    });
    sd.phuKien.forEach((p2, j) => dong.push({ tang: j ? '' : 'Phụ kiện', rong: p2.ten, cao: p2.donVi || '', sl: p2.sl, donGia: g((dc.giaPhuKien || {})[p2.id]) === null ? '' : g((dc.giaPhuKien || {})[p2.id]) }));
    const soHang = Math.max(dong.length + 40, 120), cuoi = DONG_DAU + soHang - 1;
    const L = k => chuCot(ci[k]);
    // m²/tấm theo số báo giá (GĐ15): có cạnh thứ hai thì lệch ≤ 20 mm lấy trung bình làm tròn, lệch hơn lấy cạnh lớn (như DomSoDo.capCanh).
    const ktBao = (a, b, r) => { const A = L(a) + r, B = L(b) + r; return 'IF(ISNUMBER(' + B + '),IF(ABS(' + A + '-' + B + ')>' + DomSoDo.LECH_TOI_DA + ',MAX(' + A + ',' + B + '),ROUND((' + A + '+' + B + ')/2,0)),' + A + ')'; };
    const soN = v => (typeof v === 'number' ? v : null);
    const m2Bao = d => { if (soN(d.rong) === null || soN(d.cao) === null) return null; const R = DomSoDo.capCanh(d.rong, soN(d.rong2)).v, Cc = DomSoDo.capCanh(d.cao, soN(d.cao2)).v; return K.gon(R * Cc / 1e6); };
    for (let i = 0; i < soHang; i++) {
      const r = DONG_DAU + i, d = dong[i] || {};
      cot.forEach(c => {
        const o2 = ws.getCell(r, ci[c[0]]);
        o2.border = vien();
        if (c[0] === 'tt') { o2.value = { formula: 'IF(OR(ISNUMBER(' + L('rong') + r + '),ISTEXT(' + L('rong') + r + ')),ROW()-' + (DONG_DAU - 1) + ',"")', result: chu(d.rong) ? i + 1 : '' }; o2.font = { color: { argb: MAU.chi } }; return; }
        if (c[0] === 'm2Tam') { const v = m2Bao(d); o2.value = { formula: 'IF(AND(ISNUMBER(' + L('rong') + r + '),ISNUMBER(' + L('cao') + r + ')),' + ktBao('rong', 'rong2', r) + '*' + ktBao('cao', 'cao2', r) + '/1000000,"")', result: v === null ? '' : v }; o2.numFmt = '0.000'; o2.font = { color: { argb: MAU.chi } }; return; }
        if (c[0] === 'm2') { const v = m2Bao(d) !== null && typeof d.sl === 'number' ? K.gon(m2Bao(d) * d.sl) : ''; o2.value = { formula: 'IF(ISNUMBER(' + L('m2Tam') + r + '),' + L('m2Tam') + r + '*' + L('sl') + r + ',"")', result: v }; o2.numFmt = '0.000'; o2.font = { color: { argb: MAU.chi } }; return; }
        const v = d[c[0]];
        o2.value = v === undefined || v === null || v === '' ? null : v;
        o2.fill = nen(MAU.dien);
        if (c[0] === 'tang') o2.font = { bold: true };
        if (['rong', 'cao', 'ttRong', 'ttCao', 'rong2', 'cao2', 'cheo'].indexOf(c[0]) >= 0) o2.numFmt = '0';
        if (c[0] === 'donGia') o2.numFmt = '#,##0';
        if (c[0] === 'kieuLap') dsChon(ws, o2, DS_PHIEU.kieuLap);
        if (c[0] === 'tang') dsChon(ws, o2, DS_PHIEU.tang);
        if (c[0] === 'hinhVe') { dsChon(ws, o2, ['Có']); o2.alignment = { horizontal: 'center' }; }
      });
    }
    const rT = cuoi + 1;
    ws.getCell(rT, 1).value = 'TỔNG'; ws.getCell(rT, 1).font = { bold: true };
    if (ci.sl) ws.getCell(rT, ci.sl).value = { formula: 'SUMIF(' + L('m2') + DONG_DAU + ':' + L('m2') + cuoi + ',">0",' + L('sl') + DONG_DAU + ':' + L('sl') + cuoi + ')' };
    if (ci.m2) { ws.getCell(rT, ci.m2).value = { formula: 'SUM(' + L('m2') + DONG_DAU + ':' + L('m2') + cuoi + ')' }; ws.getCell(rT, ci.m2).numFmt = '0.000'; }
    for (let c = 1; c <= soCot; c++) { ws.getCell(rT, c).fill = nen(MAU.nen); ws.getCell(rT, c).font = { bold: true }; ws.getCell(rT, c).border = vien(); }

    // Tiến độ
    const ngang = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
    const td = wb.addWorksheet(SHEET.tienDo, { views: [{ state: 'frozen', ySplit: 5 }], pageSetup: ngang });
    dauTrang(td, 'TIẾN ĐỘ – PHIẾU NHẬP V3', vaiTro, COT_TD.length, vaiTro === 'tho' ? 'Thợ chỉ cập nhật được bước mình phụ trách. Ô trống = giữ nguyên.' : 'Ô trống = giữ nguyên trên app. Gõ "-" để xóa ô trên app.');
    td.getCell(4, 1).value = 'Mã công trình:'; td.getCell(4, 1).font = { bold: true };
    td.mergeCells(4, 3, 4, 4);
    td.getCell(4, 3).value = { formula: "IF('" + SHEET.soDo + "'!C4=\"\",\"\",'" + SHEET.soDo + "'!C4)", result: tt.id || '' };
    td.getCell(4, 5).value = '(lấy theo sheet Số đo)'; td.getCell(4, 5).font = { italic: true, size: 9, color: { argb: MAU.chi } };
    hangTieuDe(td, 5, COT_TD);
    const dsTT = du.dsTrangThai && du.dsTrangThai.length ? du.dsTrangThai : ['Chưa làm', 'Đang làm', 'Đang chờ', 'Đã xong', 'Sự cố', 'Đã hủy'];
    dsBuocTen.forEach((ten, i) => {
      const r = 6 + i, b = dsB[i], cu = b ? (du.buoc || []).find(x => x.buoc === b.ma) || {} : {};
      const gtri = { buoc: 'B' + (i + 1), congViec: ten, ngay: cu.ngay ? ngayExcel(cu.ngay) : '', nguoi: cu.nguoi || '', trangThai: cu.trangThai || '', ghiChu: cu.ghiChu || '' };
      COT_TD.forEach((c, j) => {
        const o2 = td.getCell(r, j + 1);
        o2.value = gtri[c[0]] === '' ? null : gtri[c[0]]; o2.border = vien();
        if (j >= 2) o2.fill = nen(MAU.dien);
        if (c[0] === 'ngay') o2.numFmt = 'dd/mm/yyyy';
        if (c[0] === 'ghiChu' || c[0] === 'congViec') o2.alignment = { wrapText: true, vertical: 'top' };
        if (c[0] === 'trangThai') dsChon(td, o2, dsTT);
        if (c[0] === 'nguoi' && du.dsNguoi) dsChon(td, o2, du.dsNguoi);
      });
    });

    // Thu chi
    if (nv) {
      const tc = wb.addWorksheet(SHEET.thuChi, { views: [{ state: 'frozen', ySplit: 5 }], pageSetup: ngang });
      dauTrang(tc, 'THU CHI – PHIẾU NHẬP V3', vaiTro, COT_TC.length, 'Mỗi hàng một phiếu thu hoặc khoản chi. Mã phiếu để trống với phiếu mới.');
      tc.getCell(4, 1).value = 'Mã công trình:'; tc.getCell(4, 1).font = { bold: true };
      tc.getCell(4, 3).value = { formula: "IF('" + SHEET.soDo + "'!C4=\"\",\"\",'" + SHEET.soDo + "'!C4)", result: tt.id || '' };
      hangTieuDe(tc, 5, COT_TC);
      const hl = r => r && r.trangThai !== 'da_xoa';
      const ds = (du.thanhToan || []).filter(hl).map(x => ({ ngay: x.ngay, loai: 'Thu', soTien: Number(x.soTien) || x.soTien, hinhThuc: DomCongNo.TEN_HINH_THUC[x.hinhThuc] || '',
        buoc: x.buoc && dsB.findIndex(b => b.ma === x.buoc) >= 0 ? 'B' + (dsB.findIndex(b => b.ma === x.buoc) + 1) : '', nguoi: x.nguoiThu || '', ghiChu: x.ghiChu || '', ma: x.id }))
        .concat((du.chiPhi || []).filter(x => hl(x) && !x.tuDong).map(x => ({ ngay: x.ngay, loai: (LOAI_TC.find(l => l[0] === x.loai) || LOAI_TC[4])[1], soTien: Number(x.soTien) || x.soTien,
          hinhThuc: '', buoc: '', nguoi: x.nhaCungCap || '', ghiChu: x.ghiChu || '', ma: x.id })))
        .sort((a, b) => String(a.ngay).localeCompare(String(b.ngay)));
      for (let i = 0; i < Math.max(ds.length + 30, 60); i++) {
        const r = 6 + i, d = ds[i] || {};
        COT_TC.forEach((c, j) => {
          const o2 = tc.getCell(r, j + 1);
          const v = c[0] === 'ngay' && d.ngay ? ngayExcel(d.ngay) : d[c[0]];
          o2.value = v === undefined || v === null || v === '' ? null : v; o2.border = vien();
          if (c[0] !== 'ma') o2.fill = nen(MAU.dien); else o2.font = { size: 9, color: { argb: MAU.chi } };
          if (c[0] === 'ngay') o2.numFmt = 'dd/mm/yyyy';
          if (c[0] === 'soTien') o2.numFmt = '#,##0';
          if (c[0] === 'loai') dsChon(tc, o2, LOAI_TC.map(l => l[1]), true);
          if (c[0] === 'hinhThuc') dsChon(tc, o2, ['Tiền mặt', 'Chuyển khoản']);
          if (c[0] === 'buoc') dsChon(tc, o2, dsBuocTen.map((x, k) => 'B' + (k + 1)));
        });
      }
    }

    // Danh mục
    if (vaiTro === 'quan_tri') {
      const dm = wb.addWorksheet(SHEET.danhMuc, { views: [{ state: 'frozen', ySplit: 4 }], pageSetup: ngang });
      dauTrang(dm, 'DANH MỤC – PHIẾU NHẬP V3', vaiTro, COT_DM.length, 'Tên đã có thì chỉ cập nhật giá (nếu ghi). Không xóa mục qua phiếu: ẩn mục ở Cài đặt.');
      hangTieuDe(dm, 4, COT_DM);
      const ds = [];
      LOAI_DM.forEach(([l, t]) => ((du.danhMuc || {})[l] || []).filter(x => !x.an).forEach(x => ds.push({ loai: t, ten: x.ten, gia: soO(x.giaMacDinh) === null ? '' : soO(x.giaMacDinh), donVi: x.donVi || '' })));
      for (let i = 0; i < Math.max(ds.length + 30, 60); i++) {
        const d = ds[i] || {};
        COT_DM.forEach((c, j) => {
          const o2 = dm.getCell(5 + i, j + 1);
          o2.value = d[c[0]] === undefined || d[c[0]] === '' ? null : d[c[0]]; o2.border = vien(); o2.fill = nen(MAU.dien);
          if (c[0] === 'gia') o2.numFmt = '#,##0';
          if (c[0] === 'loai') dsChon(dm, o2, LOAI_DM.map(x => x[1]), true);
        });
      }
    }
    if (dsK.length) {
      const wk = wb.addWorksheet(SHEET_DS_KHACH, { state: 'hidden' });
      dsK.forEach((t, i) => { wk.getCell(i + 1, 1).value = t; });
      wk.getColumn(1).width = 40;
    }
    wb.views = [{ activeTab: 1 }];
    return wb;
  }
  // ---------- Lấy dữ liệu đang có và ghi (goi = hàm gọi lệnh máy chủ: V3.goi trên trình duyệt, api giả lập khi kiểm thử) ----------
  /** Dữ liệu hiện tại của một công trình để so với phiếu. id trống = công trình mới. */
  async function layHienTai(goi, id, vai) {
    if (!id) return { congTrinh: null, soDo: DomSoDo.rong(), buoc: [], thanhToan: [], chiPhi: [], dieuChinh: null, truMacDinh: null };
    const ct = await goi('chiTiet', { id });
    if (ct.khongThay) throw Error(ct.khongGiao ? 'Công trình ' + id + ' chưa giao việc cho bạn: thợ chỉ nhập vào công trình mình phụ trách.'
      : 'Không thấy công trình ' + id + (ct.daXoa ? ' (đã bị xóa)' : '') + '. Kiểm tra ô "Mã công trình:" trong phiếu.');
    const sd = await goi('docSoDo', { id });
    const out = { congTrinh: ct.congTrinh, soDo: sd.soDo, truMacDinh: sd.truMacDinh, buoc: ct.buoc || [], thanhToan: ct.thanhToan || [], chiPhi: [], dieuChinh: null };
    if (coQuyen(vai, 'nhan_vien')) {
      const c = await goi('docChungTu', { congTrinh: id }), tc = await goi('docThuChi', { congTrinh: id });
      out.dieuChinh = c.nhap && c.nhap.bao_gia ? c.nhap.bao_gia.dieuChinh : null;
      out.thanhToan = tc.thanhToan || []; out.chiPhi = tc.chiPhi || [];
    }
    return out;
  }

  /**
   * Ghi kế hoạch (đã bỏ các phần người dùng bỏ tích) bằng các lệnh sẵn có, lần lượt. o = { ctId, tienDo(n, tong, viec) }.
   * Tạo công trình lỗi thì dừng; phần khác lỗi thì ghi lại và làm tiếp. Trả { id, tao, xong: [], loi: [], xungDot: [] }.
   */
  async function thucHien(kh, goi, o) {
    o = o || {};
    const kq = { id: o.ctId || '', tao: false, xong: [], loi: [], xungDot: [] }, bao = o.tienDo || (() => {});
    const tong = kh.soViec;
    let n = 0;
    const lam = async (ten, fn) => {
      bao(n, tong, ten);
      try { await fn(); kq.xong.push(ten); } catch (e) { kq.loi.push(ten + ': ' + ((e && e.message) || e)); }
      n++; bao(n, tong, ten);
    };
    if (kh.tao) {
      bao(0, tong, 'Tạo công trình');
      const r = await goi('taoCongTrinh', { thongTin: kh.thongTin.thayDoi });
      kq.id = r.id; kq.tao = true; kq.xong.push('Tạo công trình ' + r.id); n++;
    } else if (kh.thongTin) await lam('Thông tin khách', () => goi('suaCongTrinh', { id: kq.id, thayDoi: kh.thongTin.thayDoi, version: kh.thongTin.version, goc: kh.thongTin.goc }));
    const id = kq.id;
    if (kh.soDo) await lam('Số đo', async () => {
      for (let i = 0; i < kh.soDo.ops.length; i += 700) {
        const r = await goi('luuSoDo', { id, ops: kh.soDo.ops.slice(i, i + 700), lyDo: 'nhập phiếu Sheets' });
        (r.xungDot || []).forEach(x => kq.xungDot.push('Số đo: ' + (x.moTa || (x.truong + ' — người khác vừa sửa, giữ số của họ (' + x.hienTai + ')'))));
      }
    });
    if (kh.baoGia) await lam('Đơn giá (nháp báo giá)', async () => {
      const ks = Object.keys(kh.baoGia.doi);
      for (let i = 0; i < ks.length; i += 250) {
        const doi = {}, goc = {};
        ks.slice(i, i + 250).forEach(k => { doi[k] = kh.baoGia.doi[k]; goc[k] = kh.baoGia.goc[k]; });
        const r = await goi('luuChungTu', { congTrinh: id, loai: 'bao_gia', doi, goc });
        (r.xungDot || []).forEach(x => kq.xungDot.push('Báo giá: ô ' + x.duong + ' người khác vừa sửa, giữ số của họ (' + x.hienTai + ').'));
      }
    });
    for (const b of kh.buoc) await lam('Bước ' + b.so + ' ' + b.ten, () => goi('ghiBuoc', { congTrinh: id, buoc: b.ma, thayDoi: b.thayDoi, version: b.version, goc: b.goc, lyDo: 'nhập phiếu Sheets' }));
    for (const p of kh.phieu) await lam(p.moTa, () => goi('ghiPhieu', { bang: p.bang, id: p.id, congTrinh: id, du: p.du, version: p.version, goc: p.goc }));
    for (const d of kh.danhMuc) await lam('Danh mục ' + d.ten, () => goi('themNhieuDanhMuc', { loai: d.loai, muc: d.muc, capNhatGia: true }));
    return kq;
  }

  const MAC_DINH_BUOC = ['Nhận đơn từ KH, hẹn ngày đi đo', 'Đi đo và lấy số liệu', 'Làm báo giá và nhận cọc', 'Đặt kính nhà máy, hẹn ngày giao, báo thợ TC',
    'Đặt vật tư, báo thợ xuống hàng', 'Nhận giao hàng, thanh toán/ứng lần 2', 'Thi công và báo sự cố', 'Hoàn thiện và làm biên bản bàn giao',
    'Nhận thanh toán (hẹn ngày tất toán)', 'Nhắc khách ngày tất toán', 'Nhận tiền tất toán'];
  const tenTep = (vaiTro, ct) => ('Phiếu nhập V3 - ' + VAI[vaiTro].ten + (ct ? ' - ' + ct.id + ' - ' + (ct.tenKhach || '') : ' - mẫu trống'))
    .replace(/[\\/:*?"<>|\r\n\t]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) + '.xlsx';

  return { MAU_SO, SHEET, VAI, TRUONG_TT, DS_PHIEU, dsKhachPhieu, coQuyen, laSheet, tenSheet, docKieu, tenKieu, docBuoc, docLoaiTC, docNhan, doc, coCongTrinh, keHoach,
    soSanhSoDo, soSanhGia, giaTriExcel, docSo, taoSo, tenTep, layHienTai, thucHien };
})();
