/**
 * domain/tienDo.js — tiến độ 11 bước và danh sách việc cho màn Hôm nay.
 * Chuyển từ Web V2 (WebData.gs: bước hiện tại; App.html: workKind/workItems), giữ nguyên quy tắc:
 *  - Bước hiện tại = bước đầu tiên chưa "Đã xong" (bỏ qua "Đã hủy"); hết bước thì = n + 1.
 *  - Một "việc" = một bước có ít nhất một ô dữ liệu; bước "Đã hủy" bỏ qua.
 *  - Quá hạn = bước "Chưa làm" có ngày trước hôm nay.
 * dsBuoc: danh mục bước [{ma, ten, thuTu, thuTien, an}]; buoc: dòng bảng Buoc [{congTrinh, buoc, ngay, nguoi, trangThai, ghiChu}].
 */
const DomTienDo = (function () {
  'use strict';
  const C = () => DomChung;
  const KHOA = { 'chua lam': 'chua_lam', 'dang lam': 'dang_lam', 'dang cho': 'dang_cho', 'da xong': 'da_xong', 'su co': 'su_co', 'da huy': 'da_huy' };

  // Chữ trạng thái → khóa. Trống = chưa làm; chữ lạ gõ tay = đang làm (như V2).
  function trangThai(s) { const f = C().fold(s); return f === '' ? 'chua_lam' : KHOA[f] || 'dang_lam'; }
  function loaiViec(s) { const k = trangThai(s); return k === 'da_huy' ? null : k === 'da_xong' ? 'xong' : k === 'chua_lam' ? 'sap' : 'dang'; }

  const coDuLieu = b => !!b && ['ngay', 'nguoi', 'trangThai', 'ghiChu'].some(k => b[k] !== null && b[k] !== undefined && String(b[k]).trim() !== '');
  const chiaNguoi = s => String(s || '').split(/[,;\/+&]|\svà\s/i).map(x => x.trim()).filter(Boolean);

  function buocHien(dsBuoc) { return dsBuoc.filter(b => !b.an).slice().sort((a, b) => (Number(a.thuTu) || 0) - (Number(b.thuTu) || 0)); }

  /**
   * Bước áp cho một công trình (GĐ8). Bước thêm vào quy trình có apDungTu = ngày thêm: công trình tạo TRƯỚC ngày đó
   * không có bước này (trừ khi bước đã có dữ liệu), nên thêm bước không làm công trình cũ, kể cả công trình đã xong, bị lệch.
   * ct = { taoLuc } (ISO); không có ct/taoLuc thì coi như công trình mới (áp mọi bước).
   */
  // taoLuc là mốc giờ UTC (…T23:00:00Z) → ngày theo giờ Việt Nam, cùng hệ với apDungTu (0h–7h sáng không bị lệch một ngày).
  function ngayTao(v) {
    if (!v) return '';
    const d = v instanceof Date ? v : /T\d/.test(String(v)) ? new Date(String(v)) : null;
    return d && !isNaN(d.getTime()) ? C().isoTuNgay(d) : String(v).slice(0, 10);
  }

  function buocCua(dsBuoc, ct, buocCT) {
    const tao = ngayTao(ct && ct.taoLuc);
    const coDl = new Set((buocCT || []).filter(coDuLieu).map(b => b.buoc));
    return buocHien(dsBuoc).filter(b => !b.apDungTu || !tao || tao >= String(b.apDungTu).slice(0, 10) || coDl.has(b.ma));
  }

  /**
   * Thợ đo của công trình (15/12/2026, in ở đầu bản số đo gốc): người phụ trách bước đi đo.
   * Bước đi đo = bước có tên bắt đầu bằng "đi đo", hoặc có "số liệu" / "khảo sát" trong quy trình, không có thì bước mã b02 (File Mẫu: "Đi đo và lấy số liệu").
   * Trả { ma, ten: tên bước, nguoi: chữ trong ô Người ('' = chưa giao) }; quy trình không có bước nào hợp → null.
   */
  function buocDo(dsBuoc, ct, buocCT) {
    const ds = buocCua(dsBuoc || [], ct, buocCT);
    // "Nhận đơn …, hẹn ngày đi đo" (b01) không phải bước đi đo: chỉ nhận tên BẮT ĐẦU bằng "đi đo".
    const b = ds.find(x => /^di do\b|so lieu|khao sat/.test(C().fold(x.ten))) || ds.find(x => x.ma === 'b02');
    if (!b) return null;
    const r = (buocCT || []).find(x => x.buoc === b.ma);
    return { ma: b.ma, ten: b.ten, nguoi: String((r && r.nguoi) || '').trim() };
  }

  // Tóm tắt tiến độ của một công trình: dòng từng bước, bước hiện tại, có sự cố không. ct (không bắt buộc): xem buocCua.
  function tomTat(dsBuoc, buocCT, ct) {
    const ds = buocCua(dsBuoc, ct, buocCT), theoMa = new Map((buocCT || []).map(b => [b.buoc, b]));
    let hienTai = 0, suCo = false, soXong = 0;
    const dong = ds.map((b, i) => {
      const r = theoMa.get(b.ma) || {}, k = trangThai(r.trangThai);
      if (k === 'su_co') suCo = true;
      if (k === 'da_xong') soXong++;
      if (!hienTai && k !== 'da_xong' && k !== 'da_huy') hienTai = i + 1;
      return { so: i + 1, ma: b.ma, ten: b.ten, thuTien: !!b.thuTien, ngay: C().isoNgay(r.ngay), nguoi: r.nguoi || '', trangThai: r.trangThai || '', khoa: k, ghiChu: r.ghiChu || '' };
    });
    if (!hienTai) hienTai = ds.length + 1;
    return { n: ds.length, hienTai, xongHet: hienTai > ds.length, buocHienTai: dong[hienTai - 1] || null, suCo, soXong, dong };
  }

  /**
   * Danh sách việc từ mọi công trình. congTrinh: [{id, tenKhach, trangThai}] (bỏ công trình đã xóa/lưu trữ).
   * Trả [{congTrinh, tenKhach, ma, so, ten, thuTien, ngay, nguoi: [tên], nguoiGoc, trangThai, khoa, loai: 'xong'|'dang'|'sap', quaHan}].
   */
  function viec(congTrinh, buoc, dsBuoc, homNay) {
    const ds = buocHien(dsBuoc), viTri = new Map(ds.map((b, i) => [b.ma, i])), ct = new Map();
    congTrinh.forEach(c => { if (c.trangThai !== 'da_xoa' && c.trangThai !== 'luu_tru') ct.set(c.id, c); });
    const out = [];
    buoc.forEach(b => {
      const c = ct.get(b.congTrinh), i = viTri.get(b.buoc);
      if (!c || i === undefined || !coDuLieu(b)) return;
      const loai = loaiViec(b.trangThai);
      if (!loai) return;
      const ngay = C().isoNgay(b.ngay), d = ds[i];
      out.push({ congTrinh: c.id, tenKhach: c.tenKhach || '', ma: d.ma, so: i + 1, ten: d.ten, thuTien: !!d.thuTien, ngay,
        nguoi: chiaNguoi(b.nguoi), nguoiGoc: b.nguoi || '', trangThai: b.trangThai || '', khoa: trangThai(b.trangThai), loai,
        quaHan: loai === 'sap' && !!ngay && ngay < homNay, ghiChu: b.ghiChu || '' });
    });
    return out;
  }

  // Lọc theo người phụ trách (so không dấu, ô ghi nhiều người thì khớp từng người).
  function cuaNguoi(ds, ten) { const f = C().fold(ten); return f ? ds.filter(v => v.nguoi.some(n => C().fold(n) === f)) : ds; }

  /**
   * Nhóm cho màn Hôm nay (chỉ việc chưa xong):
   *   quaHan, homNay, bayNgay (ngày mai → 7 ngày tới), suCo, canThu (bước thu tiền đến hạn trong 7 ngày hoặc quá hạn).
   * Trong mỗi nhóm: sắp theo ngày rồi theo bước.
   */
  function homNay(ds, ngayHomNay) {
    const K = C(), den = K.isoCong(ngayHomNay, 7), chuaXong = ds.filter(v => v.loai !== 'xong');
    const xep = a => a.sort((x, y) => (x.ngay || '9999').localeCompare(y.ngay || '9999') || x.so - y.so || x.congTrinh.localeCompare(y.congTrinh));
    return {
      quaHan: xep(chuaXong.filter(v => v.quaHan)),
      homNay: xep(chuaXong.filter(v => !v.quaHan && v.ngay === ngayHomNay)),
      bayNgay: xep(chuaXong.filter(v => v.ngay > ngayHomNay && v.ngay <= den)),
      suCo: xep(chuaXong.filter(v => v.khoa === 'su_co')),
      canThu: xep(chuaXong.filter(v => v.thuTien && v.ngay && v.ngay <= den))
    };
  }

  const soNgay = (tu, den) => Math.round((Date.parse(den + 'T00:00:00Z') - Date.parse(tu + 'T00:00:00Z')) / 864e5);

  /**
   * Nhóm cho màn Hôm nay, mỗi việc chỉ vào MỘT nhóm, theo thứ tự ưu tiên:
   *   suCo → quaHan → homNay → bayNgay (ngày mai đến 7 ngày tới) → dangLam (đang làm/đang chờ còn lại).
   * Việc "Chưa làm" không có ngày hoặc ngày xa hơn 7 ngày: không hiện (chưa đến lúc).
   * Mỗi việc thêm quaNgay (số ngày quá hạn, 0 nếu không quá).
   */
  function nhomHomNay(ds, ngay) {
    const K = C(), den = K.isoCong(ngay, 7);
    const g = { suCo: [], quaHan: [], homNay: [], bayNgay: [], dangLam: [] };
    ds.forEach(v0 => {
      if (v0.loai === 'xong') return;
      const v = Object.assign({}, v0, { quaNgay: v0.quaHan ? soNgay(v0.ngay, ngay) : 0 });
      if (v.khoa === 'su_co') g.suCo.push(v);
      else if (v.quaHan) g.quaHan.push(v);
      else if (v.ngay && v.ngay === ngay) g.homNay.push(v);
      else if (v.ngay && v.ngay > ngay && v.ngay <= den) g.bayNgay.push(v);
      else if (v.loai === 'dang') g.dangLam.push(v);
    });
    const xep = a => a.sort((x, y) => (x.ngay || '9999').localeCompare(y.ngay || '9999') || x.so - y.so || x.congTrinh.localeCompare(y.congTrinh));
    Object.keys(g).forEach(k => xep(g[k]));
    return g;
  }

  /**
   * Kiểm tra và chuẩn hóa các trường sửa của một bước: { ngay, nguoi, trangThai, ghiChu } (chỉ trường có gửi).
   * dsTrangThai: danh sách chữ trạng thái hợp lệ (Cài đặt). Trả { ok, loi: {truong: câu}, sach }.
   */
  function sachBuoc(o, dsTrangThai) {
    const K = C(), loi = {}, sach = {};
    o = o || {};
    if (o.ngay !== undefined) {
      const s = String(o.ngay == null ? '' : o.ngay).trim();
      if (!s) sach.ngay = '';
      else { const iso = K.isoNgay(s); if (iso) sach.ngay = iso; else loi.ngay = 'Ngày không hợp lệ.'; }
    }
    if (o.nguoi !== undefined) {
      const ds = chiaNguoi(o.nguoi), gap = [];
      ds.forEach(n => { if (!gap.some(x => K.fold(x) === K.fold(n))) gap.push(n); });
      sach.nguoi = gap.join(', ');
      if (sach.nguoi.length > 200) loi.nguoi = 'Quá dài.';
    }
    if (o.trangThai !== undefined) {
      const f = K.fold(o.trangThai), tim = (dsTrangThai || []).find(t => K.fold(t) === f);
      if (f === '') sach.trangThai = '';
      else if (tim) sach.trangThai = tim;
      else loi.trangThai = 'Trạng thái "' + o.trangThai + '" không có trong danh sách.';
    }
    if (o.ghiChu !== undefined) {
      sach.ghiChu = String(o.ghiChu == null ? '' : o.ghiChu).replace(/\r\n?/g, '\n').trim();
      if (sach.ghiChu.length > 3000) loi.ghiChu = 'Ghi chú quá dài (tối đa 3.000 ký tự).';
    }
    return { ok: !Object.keys(loi).length, loi, sach };
  }

  // Thêm một dòng vào ghi chú của bước: "08/12 Tuấn: kính giao thiếu 1 tấm" (giữ nội dung cũ ở trên).
  function themGhiChu(cu, cau, ngay, ten) {
    const dong = (ngay ? ngay.slice(8, 10) + '/' + ngay.slice(5, 7) + ' ' : '') + (ten ? ten + ': ' : '') + String(cau || '').trim();
    const c = String(cu || '').trim();
    return c ? c + '\n' + dong : dong;
  }

  // Người này có phụ trách bước không (so không dấu, ô ghi nhiều người thì khớp từng người).
  function laNguoi(nguoi, ten) { const f = C().fold(ten); return !!f && chiaNguoi(nguoi).some(n => C().fold(n) === f); }

  return { buocDo, trangThai, loaiViec, chiaNguoi, buocHien, buocCua, tomTat, viec, cuaNguoi, homNay, nhomHomNay, sachBuoc, themGhiChu, laNguoi, soNgay };
})();
