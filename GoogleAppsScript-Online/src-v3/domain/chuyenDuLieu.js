/**
 * domain/chuyenDuLieu.js — GĐ9: chuyển một file khách V2.3/V2.4 (Google Sheets) sang dữ liệu V3. Hàm thuần: chỉ đọc mảng ô.
 *
 * raw = { ten: tên file,
 *         goc: ô "Bảng Số Liệu Gốc" từ A1 (mảng hàng × cột, ô ngày đã đổi thành 'yyyy-mm-dd'),
 *         bg: "Bảng Chốt Báo Giá Khách Hàng" A:I, nm: "Bảng Đặt Hàng Nhà Máy" A:H, bb: "Biên Bản" A:L, tc: "Tài chính" A:C }
 * Mọi mảng bắt đầu từ hàng 1, nên hàng r của sheet là phần tử r − 1. Thiếu sheet phụ thì truyền [].
 *
 * Lấy gì từ đâu (KE-HOACH.md mục 5, GĐ9):
 *   Thông tin    C5 tên, C6 địa chỉ, C7 loại kính, hàng 8 loại sập (+ "Sơn ngoài màu:" G8 ở V2.4), C9 ngày lắp, C10 lưu ý,
 *                H4 "Ngày:…" = ngày đặt, N11 link Drive.
 *   11 bước      hàng 3 từ cột N ("Bước 1" … "[HẾT_QUY_TRÌNH]"), hàng 4 tên bước, hàng 5–9: ngày, tiền liên quan, người,
 *                trạng thái, ghi chú. Tiền liên quan là số → phiếu thu gắn bước.
 *   Số đo        Gốc từ hàng 13 tới dòng TỔNG: nhóm theo cột B (như TKLoi), Rộng C, Cao D, SL F. Chữ ở cột Rộng = phụ kiện.
 *                Ký hiệu, đơn giá (H), phụ kiện chỉ có ở Báo giá: lấy từ Báo giá cùng hàng (Báo giá sửa riêng, YC-016).
 *   Kiểu lắp     so Rộng/Cao của Nhà Máy với Gốc: trừ 0 → Phủ bì, trừ đúng mặc định (15) → Lọt khung, khác → Tùy chỉnh.
 *   Nhà máy      ghi chú cột H → ghiChuNM của tấm.
 *   Nghiệm thu   Biên Bản H/I/K (thực tế) khác số đặt → soDo.nghiemThu.
 *   Chi phí      Tài chính: "Tổng tiền nhập" → kính nhập, "chi phí công trình", "Chi phí ngoài" → chi phí khác.
 * Không bao giờ ghi vào file cũ.
 */
const DomChuyen = (function () {
  'use strict';
  const C = () => DomChung;
  const DONG_DAU = 13, COT_BUOC = 14; // hàng số đo đầu tiên; cột N = Bước 1
  const TRANG_THAI = ['Chưa làm', 'Đang làm', 'Đang chờ', 'Đã xong', 'Sự cố', 'Đã hủy'];
  const SHEET = { goc: 'Bảng Số Liệu Gốc', bg: 'Bảng Chốt Báo Giá Khách Hàng', nm: 'Bảng Đặt Hàng Nhà Máy', bb: 'Biên Bản', tc: 'Tài chính', tongHop: 'Tổng Hợp Tháng' };

  const o = (m, r, c) => { const row = m && m[r - 1]; const v = row ? row[c - 1] : ''; return v === undefined || v === null ? '' : v; };
  const chu = v => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
  const soO = v => (typeof v === 'number' ? (Number.isFinite(v) ? v : null) : C().so(v));
  const laChu = v => typeof v === 'string' && v.trim() !== '' && soO(v) === null && !/^#[A-Z/0!?]+/.test(v.trim()); // tên phụ kiện, không phải #VALUE!
  const fold = s => C().fold(s);
  const mm = n => (n === null ? '—' : String(n));

  // Dòng TỔNG ở cột A, từ hàng 13 (giống TKLoi.timDongTong).
  function timTong(m) {
    for (let r = DONG_DAU; r <= (m || []).length; r++) if (/tong/.test(fold(o(m, r, 1))) && !/bang chu/.test(fold(o(m, r, 1)))) return r;
    return 0;
  }

  // ---------- Thông tin khách ----------
  function thongTin(goc, cb) {
    const tt = { tenKhach: chu(o(goc, 5, 3)), diaChi: chu(o(goc, 6, 3)), loaiKinh: chu(o(goc, 7, 3)), loaiSap: '', mauSonNgoai: '',
      ngayDat: '', ngayLap: '', luuY: String(o(goc, 10, 3)).replace(/\r\n/g, '\n').trim(), linkDrive: '', sdt: '' };
    // Hàng 8: V2.4 tách nhiều cặp "nhãn: giá trị" trong C..I (C8 "Sập 25mm:" → D8; "Sơn ngoài màu:" → G8). Bản cũ: C8 là giá trị.
    const c8 = chu(o(goc, 8, 3));
    if (/:$/.test(c8)) {
      const sap = [];
      for (let c = 3; c <= 9; c++) {
        const nhan = chu(o(goc, 8, c));
        if (!/:$/.test(nhan)) continue;
        let gt = '';
        for (let k = c + 1; k <= 9; k++) { const x = chu(o(goc, 8, k)); if (/:$/.test(x)) break; if (x) { gt = x; break; } }
        const ten = nhan.replace(/\s*:$/, '');
        if (/son/.test(fold(ten))) tt.mauSonNgoai = gt;
        else if (gt) sap.push(ten + ': ' + gt);
      }
      tt.loaiSap = sap.join('; ');
    } else tt.loaiSap = c8;
    const ngayLap = o(goc, 9, 3);
    if (chu(ngayLap)) {
      tt.ngayLap = C().isoNgay(ngayLap);
      if (!tt.ngayLap) { cb.push('Ngày lắp đặt "' + chu(ngayLap) + '" không đọc được: ghi vào Lưu ý.'); tt.luuY = (tt.luuY ? tt.luuY + '\n' : '') + 'Ngày lắp đặt: ' + chu(ngayLap); }
    }
    const h4 = chu(o(goc, 4, 8)), md = /(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{4}|\d{4}-\d{2}-\d{2})/.exec(h4);
    if (md) tt.ngayDat = C().isoNgay(md[1]);
    const link = chu(o(goc, 11, 14));
    if (/^https?:\/\/\S+$/i.test(link)) tt.linkDrive = link;
    // Số điện thoại: V2 không có ô riêng, thường gõ kèm tên/địa chỉ/lưu ý.
    const dt = /(?:\+84|0)(?:[\s.]?\d){9,10}/.exec([tt.tenKhach, tt.diaChi, tt.luuY].join(' '));
    if (dt) {
      tt.sdt = dt[0].replace(/\D/g, '').replace(/^84/, '0');
      // Số gõ kèm tên khách ("Anh Bình 0912 345 678") → bỏ khỏi tên, đã có ô Điện thoại.
      const bo = tt.tenKhach.replace(dt[0], '').replace(/\(\s*\)/g, '').replace(/[\s,–\-:]+$/, '').trim();
      if (bo) tt.tenKhach = bo;
    }
    return tt;
  }

  // ---------- Quy trình (11 bước) và tổng tiền ----------
  function chuanTrangThai(v) {
    const f = fold(v);
    if (!f) return '';
    return TRANG_THAI.find(t => fold(t) === f) || '';
  }
  function quyTrinh(goc, dsBuoc, ngayDuPhong, cb) {
    const ten = [];
    for (let c = COT_BUOC; c <= ((goc[2] || []).length || 0); c++) {
      const f = fold(o(goc, 3, c));
      if (!/^buoc/.test(f)) break;
      ten.push(chu(o(goc, 4, c)));
    }
    const tong = {};
    for (let c = COT_BUOC; c <= ((goc[2] || []).length || 0); c++) {
      const f = fold(o(goc, 3, c));
      if (/tong gia tri/.test(f)) tong.giaTri = c;
      else if (/tong da thanh toan/.test(f)) tong.daThu = c;
      else if (/tong con no/.test(f)) tong.conNo = c;
    }
    const tien = { coCot: !!tong.giaTri, giaTri: tong.giaTri ? o(goc, 6, tong.giaTri) : '', daThu: tong.daThu ? o(goc, 6, tong.daThu) : '', conNo: tong.conNo ? o(goc, 6, tong.conNo) : '' };
    if (!ten.length) { cb.push('Không thấy quy trình bước (hàng 3 từ cột N): không chuyển tiến độ.'); return { buoc: [], phieuThu: [], tien, soBuoc: 0 }; }
    const ds = (dsBuoc || []).filter(b => !b.an), daDung = new Set(), buoc = [], phieuThu = [];
    ten.forEach((tb, j) => {
      const c = COT_BUOC + j;
      // Ghép bước: cùng vị trí và cùng tên → giữ; không thì tìm theo tên; vẫn không thấy thì theo vị trí (báo lại).
      let b = ds[j] && fold(ds[j].ten) === fold(tb) ? ds[j] : null;
      if (!b) b = ds.find(x => !daDung.has(x.ma) && fold(x.ten) === fold(tb)) || null;
      if (!b && ds[j] && !daDung.has(ds[j].ma)) { b = ds[j]; if (tb) cb.push('Bước ' + (j + 1) + ' "' + tb + '" khác tên bước V3 "' + b.ten + '": vẫn ghép theo thứ tự.'); }
      const nd = { ngay: o(goc, 5, c), tien: o(goc, 6, c), nguoi: chu(o(goc, 7, c)), tt: chu(o(goc, 8, c)), ghiChu: String(o(goc, 9, c)).trim() };
      const coDl = [nd.ngay, nd.tien, nd.nguoi, nd.tt, nd.ghiChu].some(x => chu(x) !== '');
      if (!b) { if (coDl) cb.push('Bước ' + (j + 1) + ' "' + tb + '" không có bước tương ứng ở V3: bỏ qua dữ liệu của bước này.'); return; }
      daDung.add(b.ma);
      if (!coDl) return;
      const ghi = [];
      const ngay = chu(nd.ngay) ? C().isoNgay(nd.ngay) : '';
      if (chu(nd.ngay) && !ngay) ghi.push('Ngày: ' + chu(nd.ngay));
      let trangThai = chuanTrangThai(nd.tt);
      if (nd.tt && !trangThai) { ghi.push('Trạng thái cũ: ' + nd.tt); cb.push('Bước ' + (j + 1) + ': trạng thái "' + nd.tt + '" không có trong danh sách, ghi vào ghi chú.'); }
      const soTien = chu(nd.tien) ? soO(nd.tien) : null;
      if (chu(nd.tien) && soTien === null) { ghi.push('Tiền liên quan: ' + chu(nd.tien)); cb.push('Bước ' + (j + 1) + ': tiền liên quan "' + chu(nd.tien) + '" không phải số, ghi vào ghi chú.'); }
      if (soTien) phieuThu.push({ ngay: ngay || ngayDuPhong, soTien: C().lamTron(soTien), buoc: b.ma, hinhThuc: '', ghiChu: 'Tiền liên quan bước ' + (j + 1) + ' (file cũ)' });
      if (nd.ghiChu) ghi.push(nd.ghiChu);
      const r = { buoc: b.ma, ngay, nguoi: nd.nguoi, trangThai, ghiChu: ghi.join('\n') };
      if (r.ngay || r.nguoi || r.trangThai || r.ghiChu) buoc.push(r);
    });
    return { buoc, phieuThu, tien, soBuoc: ten.length };
  }

  // ---------- Số đo ----------
  function nhomCua(ten) {
    const f = fold(ten);
    if (/phu ?bi/.test(f)) return 'pb';
    if (/^mat\b/.test(f)) return 'mat';
    return 'thuong';
  }
  function soDo(raw, md, cb) {
    const goc = raw.goc;
    const tong = timTong(goc);
    if (!tong) throw Error('Không thấy dòng TỔNG ở cột A của "' + SHEET.goc + '" (từ hàng 13).');
    // Sheet phụ đã thêm/xóa hàng riêng (dòng TỔNG khác hàng với Gốc): không đọc theo cùng hàng được nữa.
    // Báo giá → ghép đơn giá theo rộng × cao (bên dưới); Nhà máy, Biên bản → bỏ qua sheet đó.
    const lechHang = (k, viec) => {
      const m = raw[k] || [], t = m.length ? timTong(m) : 0;
      if (!t || t === tong) return false;
      cb.push('Sheet "' + SHEET[k] + '" đã thêm/xóa hàng riêng (dòng TỔNG ở hàng ' + t + ', Gốc ở hàng ' + tong + '): ' + viec + '.');
      return true;
    };
    const bgLech = lechHang('bg', 'ghép đơn giá và ký hiệu theo rộng × cao');
    const nmLech = lechHang('nm', 'không suy được kiểu lắp và ghi chú nhà máy, kiểu lắp theo tên nhóm');
    const bbLech = lechHang('bb', 'không lấy số nghiệm thu thực tế');
    const bgGoc = raw.bg || [], bg = bgLech ? [] : bgGoc, nm = nmLech ? [] : raw.nm || [], bb = bbLech ? [] : raw.bb || [];
    // Nhóm theo cột B
    const nhom = [];
    for (let r = DONG_DAU; r < tong; r++) { const b = chu(o(goc, r, 2)); if (b) nhom.push({ start: r, ten: b }); }
    if (tong > DONG_DAU && (!nhom.length || nhom[0].start !== DONG_DAU)) {
      nhom.unshift({ start: DONG_DAU, ten: 'T1' });
      cb.push('Cột B hàng 13 trống: các hàng đầu xếp vào tầng "T1".');
    }
    nhom.forEach((g, i) => { g.end = i + 1 < nhom.length ? nhom[i + 1].start - 1 : tong - 1; g.ho = nhomCua(g.ten); });

    const sd = { tang: [], phuKien: [], nghiemThu: {} }, giaTam = {}, giaPK = {}, tru = {}, thuTu = [];
    let nTam = 0, nPK = 0, tg = null;
    nhom.forEach(g => {
      const so = (/(\d+)\s*$/.exec(g.ten) || [])[1] || '';
      if (!tg || g.ho === 'thuong' || tg._ho !== g.ho) {
        const ten = g.ho === 'pb' ? 'Phủ bì' : g.ho === 'mat' ? 'Mặt' : g.ten.slice(0, 60);
        tg = { id: 't' + (sd.tang.length + 1), ten, kieuLap: g.ho === 'pb' ? 'phu_bi' : 'lot_khung', tam: [], _ho: g.ho };
        sd.tang.push(tg);
      }
      const kyMacDinh = g.ho === 'pb' ? 'Tr' + so : g.ho === 'mat' ? 'M' + so : g.ten.slice(0, 30);
      for (let r = g.start; r <= g.end; r++) {
        const gR = o(goc, r, 3), gC = o(goc, r, 4), gSL = o(goc, r, 6), bR = o(bg, r, 3), bC = o(bg, r, 4), bSL = o(bg, r, 6), bGia = soO(o(bg, r, 8));
        const stt = chu(o(goc, r, 1)) || String(r - DONG_DAU + 1);
        if (laChu(gR)) { // phụ kiện ghi ở Gốc (File Mẫu V2.4)
          const id = 'p' + (++nPK);
          sd.phuKien.push({ id, ten: chu(gR).slice(0, 200), donVi: '', sl: soO(gSL) });
          if (bGia !== null) giaPK[id] = bGia;
          continue;
        }
        const rong = C().soDuong(gR), cao = C().soDuong(gC);
        if (laChu(bR)) { // phụ kiện chỉ gõ ở Báo giá (sửa riêng)
          const id = 'p' + (++nPK);
          sd.phuKien.push({ id, ten: chu(bR).slice(0, 200), donVi: '', sl: soO(bSL) });
          if (bGia !== null) giaPK[id] = bGia;
          if (rong || cao) cb.push('Hàng ' + r + ': Báo giá ghi phụ kiện "' + chu(bR) + '", số đo ghi ' + mm(rong) + '×' + mm(cao) + ' → lấy theo Báo giá, bỏ số ở Gốc.');
          continue;
        }
        if (!rong && !cao) continue; // hàng trống / hàng 0 của file mẫu
        const id = 'a' + (++nTam), gocB = chu(o(goc, r, 2));
        let ky = chu(o(bg, r, 2));
        if (!ky || (gocB && fold(ky) === fold(gocB))) ky = gocB ? kyMacDinh : '';
        const tam = { id, kyHieu: ky.slice(0, 30), sl: soO(gSL) === null ? '' : soO(gSL) };
        if (rong) tam.rong = rong;
        if (cao) tam.cao = cao;
        if (soO(gSL) === null && chu(gSL)) cb.push('Hàng ' + r + ' (STT ' + stt + '): SL "' + chu(gSL) + '" không phải số.');
        const ghiNM = chu(o(nm, r, 8));
        if (ghiNM) tam.ghiChuNM = ghiNM.slice(0, 200);
        tg.tam.push(tam);
        thuTu.push({ tam, gocB, kyMacDinh });
        if (bGia !== null) giaTam[id] = bGia;
        // Thành tiền (I) gõ tay khác m² × đơn giá: tổng V3 sẽ lệch file cũ, báo hàng nào.
        const bI = soO(o(bg, r, 9)), slT = soO(gSL);
        if (bGia !== null && bI !== null && rong && cao && slT !== null && Math.abs(bI - rong * cao / 1e6 * slT * bGia) > 1)
          cb.push('Hàng ' + r + ' (STT ' + stt + '): thành tiền trên Báo giá (' + C().lamTron(bI).toLocaleString('vi-VN') + ' đ) đã sửa tay, khác m² × đơn giá.');
        // Báo giá sửa riêng kích thước/SL: V3 lấy theo số đo, báo để người duyệt biết.
        const bRo = soO(bR), bCa = soO(bC), bS = soO(bSL);
        if (bg.length >= r && ((bRo !== null && bRo !== (rong || 0)) || (bCa !== null && bCa !== (cao || 0))))
          cb.push('Hàng ' + r + ' (STT ' + stt + '): Báo giá ghi ' + mm(bRo) + '×' + mm(bCa) + ', số đo ghi ' + mm(rong) + '×' + mm(cao) + ' → V3 lấy theo số đo.');
        else if (bg.length >= r && bS !== null && tam.sl !== '' && bS !== tam.sl)
          cb.push('Hàng ' + r + ' (STT ' + stt + '): Báo giá ghi SL ' + bS + ', số đo ghi ' + tam.sl + ' → V3 lấy theo số đo.');
        // Nhà máy: mức trừ thực tế
        const nR = soO(o(nm, r, 3)), nC = soO(o(nm, r, 4));
        if (rong && cao && nR !== null && nC !== null && (nR > 0 || nC > 0)) tru[id] = { r: C().gon(rong - nR), c: C().gon(cao - nC) };
        // Biên bản: số thực tế khác số đặt
        if (bb.length >= r) {
          const tR = soO(o(bb, r, 8)), tC = soO(o(bb, r, 9)), tS = soO(o(bb, r, 11)), nt = {};
          if (tR !== null && tR > 0 && tR !== (rong || 0)) nt.rong = tR;
          if (tC !== null && tC > 0 && tC !== (cao || 0)) nt.cao = tC;
          if (tS !== null && tam.sl !== '' && tS !== tam.sl) nt.sl = tS;
          if (Object.keys(nt).length) sd.nghiemThu[id] = nt;
        }
      }
    });
    if (bgLech) ghepBaoGia(bgGoc, thuTu, sd, giaTam, giaPK, cb);
    sd.tang = sd.tang.filter(t => t.tam.length);

    // Kiểu lắp của từng tầng theo mức trừ ở Nhà Máy
    const coNM = Object.keys(tru).length > 0;
    sd.tang.forEach(t => {
      const ds = t.tam.filter(x => tru[x.id]);
      if (ds.length) {
        const dem = {};
        ds.forEach(x => { const k = tru[x.id].r + '|' + tru[x.id].c; dem[k] = (dem[k] || 0) + 1; });
        const chinh = Object.keys(dem).sort((a, b) => dem[b] - dem[a])[0].split('|').map(Number);
        if (chinh[0] === 0 && chinh[1] === 0) t.kieuLap = 'phu_bi';
        else if (chinh[0] === Number(md.rong) && chinh[1] === Number(md.cao)) t.kieuLap = 'lot_khung';
        else { t.kieuLap = 'tuy_chinh'; t.truRong = chinh[0]; t.truCao = chinh[1]; cb.push('Tầng ' + t.ten + ': Nhà máy trừ ' + chinh[0] + '/' + chinh[1] + ' mm → kiểu lắp Tùy chỉnh.'); }
        const le = ds.filter(x => tru[x.id].r !== chinh[0] || tru[x.id].c !== chinh[1]);
        le.forEach(x => { x.truRong = tru[x.id].r; x.truCao = tru[x.id].c; });
        if (le.length) cb.push('Tầng ' + t.ten + ': ' + le.length + ' tấm có mức trừ riêng ở Nhà máy (' + [...new Set(le.map(x => tru[x.id].r + '/' + tru[x.id].c))].join(', ') + ' mm), giữ theo từng tấm.');
        if (t._ho === 'pb' && t.kieuLap !== 'phu_bi') cb.push('Tầng ' + t.ten + ': nhóm Phủ khung (phủ bì) nhưng Nhà máy có trừ: theo số Nhà máy.');
      } else if (coNM || nm.length) {
        if (t.tam.some(x => x.rong && x.cao)) cb.push('Tầng ' + t.ten + ': Nhà máy không có số → kiểu lắp theo tên nhóm (' + DomSoDo.TEN_KIEU[t.kieuLap === 'phu_bi' ? 'phu_bi' : 'lot_khung'] + ').');
      }
      delete t._ho;
    });
    if (!raw.nm || !raw.nm.length) cb.push('Không có sheet "' + SHEET.nm + '": kiểu lắp theo tên nhóm.');
    return { sd, giaTam, giaPK, tong };
  }

  // Báo giá đã thêm/xóa hàng riêng: ghép từng tấm của Gốc (theo thứ tự) với hàng Báo giá kế tiếp cùng rộng × cao.
  // Dòng chữ chỉ có trên Báo giá (phí vận chuyển…) có giá hoặc SL → phụ kiện; không có cả hai → dòng ghi chú, bỏ.
  function ghepBaoGia(bg, thuTu, sd, giaTam, giaPK, cb) {
    const tBG = timTong(bg), hang = [];
    for (let r = DONG_DAU; r < tBG; r++) hang.push({ r, B: chu(o(bg, r, 2)), C: o(bg, r, 3), D: soO(o(bg, r, 4)), F: soO(o(bg, r, 6)), H: soO(o(bg, r, 8)), dung: false });
    let p = 0, n = 0;
    thuTu.forEach(x => {
      const t = x.tam;
      for (let k = p; k < hang.length; k++) {
        const b = hang[k];
        if (b.dung || soO(b.C) !== (t.rong || null) || b.D !== (t.cao || null)) continue;
        b.dung = true; p = k + 1; n++;
        if (b.H !== null) giaTam[t.id] = b.H;
        if (b.B && !(x.gocB && fold(b.B) === fold(x.gocB))) t.kyHieu = b.B.slice(0, 30);
        return;
      }
    });
    hang.filter(b => !b.dung && laChu(b.C)).forEach(b => {
      const co = sd.phuKien.find(x => fold(x.ten) === fold(b.C));
      if (co) { if (b.H !== null && giaPK[co.id] === undefined) giaPK[co.id] = b.H; return; }
      if (b.H === null && b.F === null) { cb.push('Báo giá hàng ' + b.r + ': dòng ghi chú "' + chu(b.C) + '" không chuyển.'); return; }
      const id = 'p' + (sd.phuKien.length + 1) + 'q' + b.r;
      sd.phuKien.push({ id, ten: chu(b.C).slice(0, 200), donVi: '', sl: b.F });
      if (b.H !== null) giaPK[id] = b.H;
      cb.push('Báo giá hàng ' + b.r + ': "' + chu(b.C) + '" chỉ có trên Báo giá → thêm thành phụ kiện.');
    });
    cb.push('Đã ghép đơn giá theo rộng × cao: ' + n + '/' + thuTu.length + ' tấm' + (n < thuTu.length ? ' (' + (thuTu.length - n) + ' tấm không thấy trên Báo giá, dùng đơn giá chung)' : '') + '.');
  }

  // Đơn giá: giá gặp nhiều nhất làm đơn giá chung; tầng cùng một giá khác thì ghi đè theo tầng; còn lại theo tấm.
  function dieuChinh(sd, giaTam, giaPK) {
    const ds = Object.keys(giaTam).map(k => giaTam[k]);
    if (!ds.length && !Object.keys(giaPK).length) return null;
    const dem = {};
    ds.forEach(x => { dem[x] = (dem[x] || 0) + 1; });
    const ks = Object.keys(dem).sort((a, b) => dem[b] - dem[a] || Number(a) - Number(b));
    const dc = {};
    if (ks.length) dc.donGia = Number(ks[0]);
    const giaTang = {}, gTam = {};
    sd.tang.forEach(t => {
      const gt = t.tam.map(x => (giaTam[x.id] === undefined ? null : giaTam[x.id]));
      if (gt.every(x => x === dc.donGia)) return;
      if (gt.every(x => x !== null && x === gt[0])) { giaTang[t.id] = gt[0]; return; }
      t.tam.forEach(x => { if (giaTam[x.id] !== undefined && giaTam[x.id] !== dc.donGia) gTam[x.id] = giaTam[x.id]; });
    });
    if (Object.keys(giaTang).length) dc.giaTang = giaTang;
    if (Object.keys(gTam).length) dc.giaTam = gTam;
    if (Object.keys(giaPK).length) dc.giaPhuKien = Object.assign({}, giaPK);
    return dc;
  }

  // Chi phí ở sheet Tài chính (A nhãn, C số).
  function chiPhi(tc) {
    const out = [];
    for (let r = 1; r <= (tc || []).length; r++) {
      const f = fold(o(tc, r, 1)), v = soO(o(tc, r, 3));
      if (!v) continue;
      if (/tong tien nhap/.test(f)) out.push({ loai: 'kinh_nhap', soTien: C().lamTron(v), ghiChu: 'Tổng tiền nhập (file cũ)' });
      else if (/chi phi cong trinh/.test(f)) out.push({ loai: 'khac', soTien: C().lamTron(v), ghiChu: 'Chi phí công trình (file cũ)' });
      else if (/chi phi ngoai/.test(f)) out.push({ loai: 'khac', soTien: C().lamTron(v), ghiChu: 'Chi phí ngoài (file cũ)' });
    }
    return out;
  }

  // Dấu của dữ liệu đọc được (FNV-1a 32 bit): file đổi sau lúc duyệt thì nhập sẽ dừng, bắt duyệt lại.
  function dau(raw) {
    const s = JSON.stringify([raw.goc, raw.bg, raw.nm, raw.bb, raw.tc]);
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8) + '-' + s.length;
  }

  /**
   * Đọc một file khách. opts = { dsBuoc: [{ma, ten, an}] (DanhMuc), truMacDinh: {rong, cao}, homNay: 'yyyy-mm-dd' }.
   * Trả { ok, loi, canhBao, congTrinh, soDo, dieuChinh, buoc, phieuThu, chiPhi, tienDo, tang, tomTat, doiChieu, khop, goiYChot, dau }.
   * Lỗi cấu trúc (không phải file khách V2) → { ok: false, loi }.
   */
  function doc(raw, opts) {
    opts = opts || {};
    const K = C(), md = opts.truMacDinh || DomSoDo.TRU_MAC_DINH, cb = [];
    const kq = { ok: false, loi: '', ten: raw && raw.ten || '', canhBao: cb, dau: raw ? dau(raw) : '' };
    try {
      const goc = raw && raw.goc;
      if (!goc || !goc.length) throw Error('Không có sheet "' + SHEET.goc + '".');
      if (!/khach hang/.test(fold(o(goc, 5, 1)))) throw Error('Ô A5 của "' + SHEET.goc + '" không phải "Khách hàng:": không phải file khách V2.');
      if (!raw.bg || !raw.bg.length) cb.push('Không có sheet "' + SHEET.bg + '": không có đơn giá.');
      const ct = thongTin(goc, cb);
      if (!ct.tenKhach) throw Error('Ô C5 (tên khách) đang trống.');
      const s = soDo(raw, md, cb);
      const dc = dieuChinh(s.sd, s.giaTam, s.giaPK);
      if (dc && ct.ngayDat) dc.ngay = ct.ngayDat;
      const qt = quyTrinh(goc, opts.dsBuoc || [], ct.ngayDat || opts.homNay || '', cb);
      const tinh = DomSoDo.tinh(s.sd, { truMacDinh: md });
      const bgT = dc ? DomBaoGia.tinh(tinh, dc) : null;
      if (bgT && !bgT.duGia) cb.push(bgT.canXem.length + ' dòng chưa có đơn giá ở Báo giá.');
      const td = DomTienDo.tomTat(opts.dsBuoc || [], qt.buoc);
      const daThu = K.cong(qt.phieuThu.map(p => p.soTien));

      // Đối chiếu với số của file cũ (TỔNG của Báo giá; Z6/AA6/AB6 của Gốc)
      const tongBG = timTong(raw.bg || []), soCu = (m, r, c) => (r ? soO(o(m, r, c)) : null);
      const slDu = K.cong(tinh.dong.filter(d => d.m2 !== null).map(d => d.sl));
      // Z6 (Tổng giá trị đơn hàng); file không có cột này thì lấy "Tổng tiền =" I9 của Báo giá.
      const giaTriCu = qt.tien.coCot ? soO(qt.tien.giaTri) : soCu(raw.bg, 9, 9);
      const giaTriMoi = bgT && bgT.duGia ? bgT.tong : null;
      const conNoCu = soO(qt.tien.conNo);
      // File cũ ghi 0 khi chưa có giá (SUM của ô trống), V3 để trống ("chưa xác định", YC-073): coi là khớp.
      const ss = (ten, cu, moi, sai, donVi) => ({ ten, cu, moi, donVi: donVi || '',
        khop: cu === null ? null : moi === null ? cu === 0 && /giá trị|nợ/.test(ten) : Math.abs(cu - moi) <= sai });
      const doiChieu = [
        ss('Số tấm (đủ kích thước)', soCu(raw.bg, tongBG, 6), slDu, 0, 'tấm'),
        ss('Tổng m²', soCu(raw.bg, tongBG, 7) !== null ? soCu(raw.bg, tongBG, 7) : soCu(goc, s.tong, 7), tinh.tongM2, 0.001, 'm²'),
        ss('Tổng giá trị', giaTriCu, giaTriMoi, 1, 'đ'),
        ss('Đã thanh toán', soO(qt.tien.daThu), daThu, 1, 'đ'),
        ss('Còn nợ', conNoCu, giaTriMoi === null ? null : giaTriMoi - daThu, 1, 'đ')
      ];
      // Tổng m² ở Gốc có tính cả hàng 1×1 / phụ kiện gõ nhầm: báo riêng nếu lệch Báo giá.
      const m2Goc = soCu(goc, s.tong, 7);
      if (m2Goc !== null && Math.abs(m2Goc - tinh.tongM2) > 0.001 && doiChieu[1].khop) cb.push('Tổng m² ở Gốc (' + m2Goc + ') khác Báo giá: Gốc còn hàng không phải kính (vd 1×1), V3 không tính các hàng này.');

      Object.assign(kq, {
        ok: true,
        congTrinh: Object.assign(ct, { trangThai: td.xongHet && qt.buoc.length ? 'xong' : 'dang_lam', buocHienTai: td.hienTai, suCo: td.suCo }),
        soDo: s.sd, dieuChinh: dc, buoc: qt.buoc, phieuThu: qt.phieuThu, chiPhi: chiPhi(raw.tc),
        tienDo: { hienTai: td.hienTai, n: td.n, xongHet: td.xongHet, suCo: td.suCo, soBuocCu: qt.soBuoc },
        tang: tinh.tang.map(t => { const g = s.sd.tang.find(x => x.id === t.id) || {}; return { ten: t.ten, kieuLap: t.kieuLap, truRong: g.truRong, truCao: g.truCao, soTam: t.soTam, m2: t.m2 }; }),
        tomTat: { tongTam: tinh.tongTam, tongM2: tinh.tongM2, soTang: tinh.soTang, soPhuKien: s.sd.phuKien.length, soNghiemThu: Object.keys(s.sd.nghiemThu).length,
          canXem: tinh.canXem.length, giaTri: giaTriMoi, daThu },
        doiChieu, khop: doiChieu.every(d => d.khop !== false),
        // Gợi ý chốt báo giá v1: đủ đơn giá, tổng không lệch file cũ, và file cũ đã có giá trị (Z6) hoặc bước báo giá đã xong.
        goiYChot: !!(bgT && bgT.duGia && doiChieu[2].khop !== false && (giaTriCu !== null || qt.buoc.some(b => b.buoc === 'b03' && b.trangThai === 'Đã xong')))
      });
    } catch (e) { kq.loi = e && e.message ? e.message : String(e); }
    return kq;
  }

  // ---------- Đồng bộ lại công trình đã chuyển (khách còn làm trên file cũ) ----------
  // Phiếu thu / chi phí do lần chuyển tạo ra (ghi chú kết thúc bằng "(file cũ)"): đồng bộ lại thì sửa/xóa các dòng này,
  // dòng người dùng tự ghi trên V3 giữ nguyên.
  const laTuFileCu = ghiChu => /\(file cũ\)$/.test(String(ghiChu || '').trim());
  // Các trường thông tin đồng bộ từ file cũ. sdt: file cũ không có ô riêng, trống thì giữ số đã có trên V3.
  const TRUONG_CT = { tenKhach: 'Khách hàng', sdt: 'Điện thoại', diaChi: 'Địa chỉ', loaiKinh: 'Loại kính', loaiSap: 'Loại sập', mauSonNgoai: 'Sơn ngoài',
    ngayDat: 'Ngày đặt', ngayLap: 'Ngày lắp', luuY: 'Lưu ý', linkDrive: 'Link Drive', trangThai: 'Trạng thái', buocHienTai: 'Bước hiện tại', suCo: 'Sự cố' };

  /**
   * Giá trị công trình khi nhập/đồng bộ: theo file cũ (Z6) để công nợ khớp Tổng Hợp. Bản chốt báo giá mới nhất trên V3
   * bằng đúng tổng V3 tính từ file cũ thì giữ theo bản chốt (lệch Z6 tối đa 1 đ do làm tròn), khỏi đổi qua đổi lại.
   */
  function giaTriNhap(kq, tongChot) {
    const cu = kq.doiChieu[2].cu, moi = kq.tomTat.giaTri;
    if (tongChot !== null && tongChot !== undefined && moi !== null && Number(tongChot) === moi) return moi;
    return cu === null ? null : C().lamTron(cu);
  }

  /** Các thay đổi đồng bộ sẽ ghi vào V3. Ghi theo file cũ: mỗi trường khác nhau thành một thay đổi. */
  function capNhatCT(ctCu, kq, giaTri) {
    const td = {};
    Object.keys(TRUONG_CT).forEach(k => {
      let v = kq.congTrinh[k];
      if (k === 'sdt' && !v) return;
      if (v === undefined) return;
      if (String(ctCu[k] === null || ctCu[k] === undefined ? '' : ctCu[k]) !== String(v === null ? '' : v)) td[k] = v;
    });
    const gCu = ctCu.giaTri === '' || ctCu.giaTri === undefined ? null : ctCu.giaTri;
    if ((gCu === null ? null : Number(gCu)) !== giaTri) td.giaTri = giaTri;
    return td;
  }

  // File cũ không có vị trí tầng: đồng bộ lại thì giữ vị trí đã ghi trên V3 (khớp theo tên tầng). Trả số đo mới, không sửa soDoMoi.
  function giuViTri(soDoCu, soDoMoi) {
    const vt = new Map(((soDoCu && soDoCu.tang) || []).filter(t => t.viTri).map(t => [fold(t.ten), t.viTri]));
    if (!vt.size || !soDoMoi) return soDoMoi;
    return Object.assign({}, soDoMoi, { tang: soDoMoi.tang.map(t => (vt.has(fold(t.ten)) ? Object.assign({}, t, { viTri: vt.get(fold(t.ten)) }) : t)) });
  }

  /**
   * So bản V3 đang có với bản mới đọc từ file cũ. hienCo = { congTrinh, soDo (json), buoc: [hàng Buoc], phieu, chiPhi: [chỉ dòng từ file cũ],
   * dieuChinh (nháp báo giá) }. Trả [{ phan, ten, cu, moi }] để hiện trong hộp Duyệt; rỗng = đã giống file cũ.
   */
  function khacBiet(hienCo, kq, giaTri) {
    const out = [], s = v => (v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 'có' : 'không') : String(v));
    const tien = v => (v === null || v === undefined || v === '' ? '' : C().lamTron(Number(v)).toLocaleString('vi-VN') + ' đ');
    const td = capNhatCT(hienCo.congTrinh || {}, kq, giaTri);
    Object.keys(td).forEach(k => out.push({ phan: 'Thông tin', ten: k === 'giaTri' ? 'Giá trị' : TRUONG_CT[k], cu: k === 'giaTri' ? tien(hienCo.congTrinh.giaTri) : s(hienCo.congTrinh[k]), moi: k === 'giaTri' ? tien(td[k]) : s(td[k]) }));
    const soDoMoi = giuViTri(hienCo.soDo, kq.soDo);
    if (JSON.stringify(hienCo.soDo || null) !== JSON.stringify(soDoMoi)) {
      const a = DomSoDo.tinh(hienCo.soDo || { tang: [] }), b = DomSoDo.tinh(soDoMoi);
      out.push({ phan: 'Số đo', ten: 'Số đo', cu: a.tongTam + ' tấm · ' + a.tongM2 + ' m²', moi: b.tongTam + ' tấm · ' + b.tongM2 + ' m²' + (a.tongTam === b.tongTam && a.tongM2 === b.tongM2 ? ' (sửa ký hiệu / kiểu lắp / ghi chú)' : '') });
    }
    if (JSON.stringify(hienCo.dieuChinh || null) !== JSON.stringify(kq.dieuChinh || null))
      out.push({ phan: 'Báo giá', ten: 'Đơn giá / phụ kiện', cu: hienCo.dieuChinh ? 'đơn giá chung ' + tien(hienCo.dieuChinh.donGia) : 'chưa có', moi: kq.dieuChinh ? 'đơn giá chung ' + tien(kq.dieuChinh.donGia) : 'không có giá' });
    const TEN_B = { trangThai: 'trạng thái', ngay: 'ngày', nguoi: 'người', ghiChu: 'ghi chú' };
    const bCu = new Map((hienCo.buoc || []).map(b => [b.buoc, b]));
    kq.buoc.forEach(b => {
      const a = bCu.get(b.buoc) || {};
      Object.keys(TEN_B).forEach(k => { if (s(a[k]) !== s(b[k])) out.push({ phan: 'Tiến độ', ten: b.buoc + ' · ' + TEN_B[k], cu: s(a[k]), moi: s(b[k]) }); });
      bCu.delete(b.buoc);
    });
    bCu.forEach((a, ma) => { if (a.ngay || a.nguoi || a.trangThai || a.ghiChu) out.push({ phan: 'Tiến độ', ten: ma + ' (file cũ không còn dữ liệu)', cu: [a.trangThai, a.ngay, a.nguoi].filter(Boolean).join(' · '), moi: 'xóa trống' }); });
    const pCu = new Map((hienCo.phieu || []).map(p => [p.buoc, p]));
    kq.phieuThu.forEach(p => {
      const a = pCu.get(p.buoc);
      if (!a || Number(a.soTien) !== p.soTien || s(a.ngay) !== s(p.ngay)) out.push({ phan: 'Thu tiền', ten: 'Phiếu thu ' + p.buoc, cu: a ? tien(a.soTien) + ' · ' + s(a.ngay) : '', moi: tien(p.soTien) + ' · ' + s(p.ngay) });
      pCu.delete(p.buoc);
    });
    pCu.forEach(a => out.push({ phan: 'Thu tiền', ten: 'Phiếu thu ' + (a.buoc || a.id), cu: tien(a.soTien), moi: 'xóa (file cũ không còn khoản này)' }));
    const cCu = new Map((hienCo.chiPhi || []).map(c => [c.ghiChu, c]));
    kq.chiPhi.forEach(c => {
      const a = cCu.get(c.ghiChu);
      if (!a || Number(a.soTien) !== c.soTien) out.push({ phan: 'Chi phí', ten: c.ghiChu.replace(/ \(file cũ\)$/, ''), cu: a ? tien(a.soTien) : '', moi: tien(c.soTien) });
      cCu.delete(c.ghiChu);
    });
    cCu.forEach(a => out.push({ phan: 'Chi phí', ten: String(a.ghiChu).replace(/ \(file cũ\)$/, ''), cu: tien(a.soTien), moi: 'xóa (file cũ không còn khoản này)' }));
    return out;
  }

  // ---------- Bảng Tổng Hợp V2 (sheet "Tổng Hợp Tháng") làm nguồn danh sách ----------
  /**
   * rows: giá trị sheet từ hàng 1. Mỗi khách một khối 5 hàng (cột C: Ngày / Tiền liên quan / Người / Trạng thái / Ghi chú),
   * link file khách ở cột "Link gốc" hàng đầu khối; Tổng giá trị / đã thanh toán / còn nợ ở hàng thứ 2 của khối.
   * Trả { ds: [{ id, ten, giaTri, daThu, conNo }], loi: [..] }.
   */
  function docTongHop(rows) {
    const loi = [];
    const tim = (nhan, hang) => { for (const r of hang) { const a = rows[r - 1] || []; for (let c = 0; c < a.length; c++) if (nhan.indexOf(fold(a[c])) >= 0) return c + 1; } return 0; };
    const cLink = tim(['link goc'], [2, 3]), cGt = tim(['tong gia tri don hang', 'tong gia tri'], [3, 2]), cThu = tim(['tong da thanh toan', 'tong thanh toan'], [3, 2]), cNo = tim(['tong con no', 'con no'], [3, 2]);
    if (!cLink) return { ds: [], loi: ['Không thấy cột "Link gốc" ở hàng 2–3: đây không phải sheet "' + SHEET.tongHop + '" của V2.'] };
    const ds = [], da = new Set();
    for (let r = 4; r <= rows.length; r++) {
      if (fold(o(rows, r, 3)) !== 'ngay') continue;
      const ten = chu(o(rows, r, 2)), id = DomCaiDat.idFile(o(rows, r, cLink));
      if (!id) { if (ten) loi.push('Hàng ' + r + ' (' + ten + '): không có link file khách.'); continue; }
      if (da.has(id)) { loi.push('Hàng ' + r + ' (' + ten + '): trùng file với khách phía trên, bỏ qua.'); continue; }
      da.add(id);
      const so = c => (c ? soO(o(rows, r + 1, c)) : null);
      ds.push({ id, ten, giaTri: so(cGt), daThu: so(cThu), conNo: so(cNo) });
    }
    return { ds, loi };
  }

  return { SHEET, DONG_DAU, timTong, thongTin, quyTrinh, soDo, dieuChinh, chiPhi, dau, doc, laTuFileCu, giaTriNhap, capNhatCT, giuViTri, khacBiet, docTongHop };
})();
