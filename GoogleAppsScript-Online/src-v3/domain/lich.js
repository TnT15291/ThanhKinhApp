/**
 * domain/lich.js — Lịch thi công (GĐ8, KE-HOACH 4.2 và 7.1).
 * Mỗi bước có ngày là một việc trên lịch, xếp vào một nhóm:
 *   Đo (B1–B2) · Giao kính (B6) · Lắp (B7) · Thu tiền (B9–B11 và bước đánh dấu thu tiền) · Việc khác (các bước còn lại, ẩn mặc định).
 * Quản trị đổi nhóm của từng bước ở Cài đặt → Quy trình (cột DanhMuc.lich): do | giao | lap | thu | khac | khong (không hiện).
 * Ngày dạng chuỗi yyyy-mm-dd (giờ Việt Nam), tuần bắt đầu thứ Hai.
 */
const DomLich = (function () {
  'use strict';
  const C = () => DomChung;
  const NHOM = [['do', 'Đo'], ['giao', 'Giao kính'], ['lap', 'Lắp'], ['thu', 'Thu tiền'], ['khac', 'Việc khác']];
  const TEN_NHOM = {}; NHOM.forEach(n => { TEN_NHOM[n[0]] = n[1]; });
  const MAC_DINH = { b01: 'do', b02: 'do', b06: 'giao', b07: 'lap', b09: 'thu', b10: 'thu', b11: 'thu' };
  const HOP_LE = ['do', 'giao', 'lap', 'thu', 'khac', 'khong'];

  // Nhóm lịch của một bước trong danh mục: chọn tay (lich) → mặc định theo mã → bước thu tiền → việc khác.
  function nhomCua(b) {
    if (!b) return 'khac';
    if (b.lich && HOP_LE.indexOf(b.lich) >= 0) return b.lich;
    if (MAC_DINH[b.ma]) return MAC_DINH[b.ma];
    return b.thuTien ? 'thu' : 'khac';
  }

  /**
   * Việc trên lịch từ danh sách việc (DomTienDo.viec). o = { tu, den (gồm cả hai đầu), nguoi: tên lọc (không dấu, '' = mọi người),
   * nhom: [nhóm được hiện] (mặc định 4 nhóm chính), xong: có hiện việc đã xong không (mặc định có) }.
   * Trả [{…việc, nhom}] sắp theo ngày, nhóm, bước.
   */
  function suKien(dsViec, dsBuoc, o) {
    o = o || {};
    const theoMa = new Map((dsBuoc || []).map(b => [b.ma, b]));
    const hien = new Set(o.nhom || ['do', 'giao', 'lap', 'thu']);
    let ds = dsViec.filter(v => v.ngay && (!o.tu || v.ngay >= o.tu) && (!o.den || v.ngay <= o.den) && (o.xong !== false || v.loai !== 'xong'))
      .map(v => Object.assign({}, v, { nhom: nhomCua(theoMa.get(v.ma)) }))
      .filter(v => hien.has(v.nhom));
    if (o.nguoi) ds = DomTienDo.cuaNguoi(ds, o.nguoi);
    const thu = new Map(NHOM.map((n, i) => [n[0], i]));
    return ds.sort((a, b) => a.ngay.localeCompare(b.ngay) || thu.get(a.nhom) - thu.get(b.nhom) || a.so - b.so || a.congTrinh.localeCompare(b.congTrinh));
  }

  // Việc chưa hẹn ngày của các nhóm đang hiện (chưa xong): để nhắc "còn 3 công trình chưa hẹn ngày lắp".
  function chuaHen(dsViec, dsBuoc, o) {
    o = o || {};
    const theoMa = new Map((dsBuoc || []).map(b => [b.ma, b])), hien = new Set(o.nhom || ['do', 'giao', 'lap', 'thu']);
    let ds = dsViec.filter(v => !v.ngay && v.loai !== 'xong').map(v => Object.assign({}, v, { nhom: nhomCua(theoMa.get(v.ma)) })).filter(v => hien.has(v.nhom));
    if (o.nguoi) ds = DomTienDo.cuaNguoi(ds, o.nguoi);
    return ds;
  }

  // Gom theo ngày: { 'yyyy-mm-dd': [việc] }.
  function theoNgay(ds) { const m = {}; ds.forEach(v => { (m[v.ngay] = m[v.ngay] || []).push(v); }); return m; }

  // Thứ trong tuần, 0 = thứ Hai … 6 = Chủ nhật.
  const thuCua = iso => (new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const dauTuan = iso => C().isoCong(iso, -thuCua(iso));
  function tuan(iso) { const d = dauTuan(iso); return Array.from({ length: 7 }, (_, i) => C().isoCong(d, i)); }

  // Lưới tháng: các tuần (mỗi tuần 7 ngày, thứ Hai trước) phủ trọn tháng chứa iso. Ngày ngoài tháng vẫn có (để vẽ mờ).
  function thang(iso) {
    const dau = iso.slice(0, 8) + '01', out = [];
    let d = dauTuan(dau);
    const thangNay = iso.slice(0, 7);
    while (out.length < 6) {
      const t = Array.from({ length: 7 }, (_, i) => C().isoCong(d, i));
      if (out.length && t[0].slice(0, 7) !== thangNay) break;
      out.push(t);
      d = C().isoCong(d, 7);
    }
    return out;
  }
  function congThang(iso, n) {
    const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7)) - 1 + n;
    const yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12;
    return yy + '-' + String(mm + 1).padStart(2, '0') + '-01';
  }

  return { NHOM, TEN_NHOM, MAC_DINH, HOP_LE, nhomCua, suKien, chuaHen, theoNgay, thuCua, dauTuan, tuan, thang, congThang };
})();
