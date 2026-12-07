/**
 * domain/chung.js — hàm thuần dùng chung (server Apps Script + trình duyệt + test Node).
 * Không gọi dịch vụ Google, không đụng DOM. build.js đặt file này đầu tiên khi ghép.
 */
const DomChung = (function () {
  'use strict';

  // Chuẩn hóa chữ để so sánh: bỏ dấu, viết thường, gộp khoảng trắng. "Đã xong " → "da xong".
  function fold(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  // Đọc số người dùng gõ: "1284", " 1.284 " (dấu chấm ngăn nghìn), "1,5", "2.5". Trống hoặc sai → null.
  // Quy tắc: có cả "." và "," thì "." là ngăn nghìn; chỉ có "." mà sau nó đúng 3 chữ số (1.284) cũng coi là ngăn nghìn.
  function so(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (v === null || v === undefined || typeof v === 'boolean') return null;
    let s = String(v).trim().replace(/\s+/g, '');
    if (!s) return null;
    if (s.indexOf('.') >= 0 && s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    else s = s.replace(',', '.');
    if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  const soDuong = v => { const n = so(v); return n !== null && n > 0 ? n : null; };

  // Cộng dãy số, bỏ null. Dùng sửa sai số dấu phẩy động ở mức 1e-9 để 108.67118800000001 hiện thành 108.671188.
  function cong(arr) { return gon(arr.reduce((a, x) => a + (typeof x === 'number' && Number.isFinite(x) ? x : 0), 0)); }
  function gon(n) { return typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 1e9) / 1e9 : n; }
  const lamTron = n => Math.round(n); // tiền: số nguyên đồng

  // ---------- Ngày (chuỗi yyyy-mm-dd, theo giờ Việt Nam) ----------
  const pad2 = n => String(n).padStart(2, '0');
  function isoTuNgay(d, lechPhut) { // lechPhut: chênh so với UTC, mặc định +7 giờ
    const t = new Date(d.getTime() + (lechPhut === undefined ? 420 : lechPhut) * 60000);
    return t.getUTCFullYear() + '-' + pad2(t.getUTCMonth() + 1) + '-' + pad2(t.getUTCDate());
  }
  function isoCong(iso, ngay) {
    const p = String(iso).split('-').map(Number);
    const t = new Date(Date.UTC(p[0], p[1] - 1, p[2] + ngay));
    return t.getUTCFullYear() + '-' + pad2(t.getUTCMonth() + 1) + '-' + pad2(t.getUTCDate());
  }
  // Nhận "2026-12-07", "7/12/2026", "07.12.2026" → "2026-12-07"; sai → ''.
  function isoNgay(v) {
    const s = String(v == null ? '' : v).trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (m) return hop(+m[1], +m[2], +m[3]);
    m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s);
    if (m) return hop(+m[3], +m[2], +m[1]);
    return '';
  }
  function hop(y, mo, d) {
    const t = new Date(Date.UTC(y, mo - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? y + '-' + pad2(mo) + '-' + pad2(d) : '';
  }
  const ngayVN = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';

  // Mã công trình: TK-26-031 (câu hỏi 4 ở KE-HOACH mục 7 có thể đổi tiền tố/độ dài).
  function maCongTrinh(nam, soThuTu, tienTo) {
    return (tienTo || 'TK') + '-' + pad2(Number(nam) % 100) + '-' + String(soThuTu).padStart(3, '0');
  }

  // id ngắn cho tầng/tấm/phụ kiện: 4 ký tự, không trùng các id đã có. ngauNhien() trả [0,1) (test truyền vào để cố định).
  function idNgan(daCo, ngauNhien) {
    const r = ngauNhien || Math.random, chu = 'abcdefghijkmnpqrstuvwxyz23456789';
    for (let lan = 0; lan < 1000; lan++) {
      let s = '';
      for (let i = 0; i < 4; i++) s += chu[Math.floor(r() * chu.length)];
      if (!daCo || !daCo.has(s)) { if (daCo) daCo.add(s); return s; }
    }
    throw Error('Không tạo được id mới.');
  }

  return { fold, so, soDuong, cong, gon, lamTron, pad2, isoTuNgay, isoCong, isoNgay, ngayVN, maCongTrinh, idNgan };
})();
