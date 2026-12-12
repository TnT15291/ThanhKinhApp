/**
 * domain/anTen.js — ẩn tên khách hàng. Hai lớp dùng chung file này:
 *  - Quản trị bật cho vai trò Thợ / Nhân viên / Xem (CauHinh "anTenKhach"): MÁY CHỦ bỏ tên khỏi mọi câu trả lời (Api.gs → traLoi),
 *    trình duyệt của vai trò đó không nhận được tên.
 *  - Nút "Ẩn tên khách" của từng người (App.html): dữ liệu vẫn có tên, màn hình hiện mã công trình thay tên.
 * CHỈ ẩn trên màn hình (chốt 12/12/2026): bản in, PDF, Excel, CSV, phiếu điền sẵn, tệp lưu Drive / gửi Telegram luôn có tên thật.
 * Vai trò bị ẩn lấy tên lúc xuất bằng lệnh tenKhachIn (CongTrinh.gs), lệnh duy nhất trả tên cho vai trò này.
 * Chữ gõ tay có nhắc tên khách (ghi chú, lưu ý, góp ý, thông báo) không bị đổi: đó là nội dung người dùng sửa được, đổi sẽ làm hỏng khi lưu.
 */
const DomAnTen = (function () {
  'use strict';
  const VAI = [['tho', 'Thợ'], ['nhan_vien', 'Nhân viên'], ['xem', 'Xem']]; // Quản trị không bị ẩn theo vai trò
  const DA_AN = '(đã ẩn)';
  const laObj = v => Object.prototype.toString.call(v) === '[object Object]';

  // CauHinh "anTenKhach" (chữ JSON hoặc object) → { tho, nhan_vien, xem } đúng/sai.
  function chuan(v) {
    let o = v;
    if (typeof v === 'string') { try { o = v ? JSON.parse(v) : null; } catch (e) { o = null; } }
    const out = {};
    VAI.forEach(x => { out[x[0]] = !!(laObj(o) && o[x[0]] === true); });
    return out;
  }
  const biAn = (cauHinh, vaiTro) => chuan(cauHinh)[vaiTro] === true;

  /**
   * Tên tệp chứng từ do app đặt: "… Báo giá - <tên khách> - TK-26-031 - v1.pdf" (XuatFile.tenTep) → bỏ phần tên khách.
   * Tên khách dài làm mất phần mã ở cuối → thay cả đoạn sau loại chứng từ. ten: tên khách nếu biết, để bỏ cả trong tên tệp người dùng đặt.
   */
  function tep(s, ten) {
    let t = String(s || '');
    const loai = Object.keys(DomChungTu.LOAI).map(k => DomChungTu.LOAI[k]).join('|');
    const m = new RegExp('^(|.*· )((?:' + loai + ') - )(.+)$').exec(t);
    if (m) {
      const i = m[3].search(/TK-\d{2}-\d+/), duoi = /\.[a-z0-9]{1,5}$/i.exec(m[3]);
      t = m[1] + m[2] + (i >= 0 ? m[3].slice(i) : DA_AN + (duoi ? duoi[0] : ''));
    }
    const k = String(ten || '').trim();
    if (k.length >= 3) t = t.split(k).join(DA_AN);
    return t;
  }

  // Bản sao của một câu trả lời, mọi trường tên khách để trống (khach: tên trong bản tóm tắt vật tư). Không sửa bản gốc.
  function an(o) {
    if (Array.isArray(o)) return o.map(an);
    if (!laObj(o)) return o;
    const x = {};
    Object.keys(o).forEach(k => { x[k] = (k === 'tenKhach' || k === 'khach') && typeof o[k] === 'string' ? '' : an(o[k]); });
    if (x.fileId && typeof x.ten === 'string') x.ten = tep(x.ten); // dòng TaiLieu
    return x;
  }

  // Câu tóm tắt phiên bản Thông tin: "tên khách · địa chỉ" (DomHoSo.tomTat).
  function tomTat(bang, s) {
    if (bang !== 'CongTrinh' || !s || s === '(trống)') return s;
    const i = String(s).indexOf(' · ');
    return 'Tên khách ' + DA_AN + (i >= 0 ? String(s).slice(i) : '');
  }
  function nhatKyMuc(x) {
    if (!laObj(x)) return x;
    const o = an(x);
    if (x.tenKhach) o.tenKhach = DA_AN; // để dòng nhật ký không đọc thành "(trống)"
    if (typeof x.ten === 'string') o.ten = tep(x.ten);
    if (Array.isArray(x.tep)) o.tep = x.tep.map(t => (typeof t === 'string' ? tep(t) : t)); // gửi Telegram: tên các tệp
    return o;
  }
  const coTomTat = x => Object.assign(an(x), { tomTat: tomTat(x.bang, x.tomTat) });
  // docHoSo / docPhienBan / docTaiLieu
  function hoSo(r) {
    if (!r || !r.nhatKy) return an(r);
    const o = an(Object.assign({}, r, { nhatKy: [], phienBan: [], hienTai: [] }));
    o.nhatKy = r.nhatKy.map(e => Object.assign({}, e, { truoc: nhatKyMuc(e.truoc), sau: nhatKyMuc(e.sau) }));
    o.phienBan = (r.phienBan || []).map(coTomTat);
    o.hienTai = (r.hienTai || []).map(coTomTat);
    return o;
  }
  function phienBan(r) {
    if (!r || !r.phienBan) return an(r);
    const bang = r.phienBan.bang, dau = DomHoSo.NHAN.tenKhach + ': ', o = an(r);
    o.phienBan.tomTat = tomTat(bang, r.phienBan.tomTat);
    o.tomTatNay = tomTat(bang, r.tomTatNay);
    if (bang === 'CongTrinh') o.khac = (r.khac || []).map(s => (String(s).indexOf(dau) === 0 ? dau + 'khác nhau ' + DA_AN : s));
    return o;
  }
  function taiLieu(r) {
    const o = an(r);
    if (o && Array.isArray(o.ds)) o.ds.forEach((x, i) => { x.ten = tep(r.ds[i].ten, r.tenKhach); });
    return o;
  }
  const RIENG = { docHoSo: hoSo, docPhienBan: phienBan, docTaiLieu: taiLieu };
  /** Câu trả lời của lệnh `lenh` đã bỏ tên khách (dùng ở máy chủ cho vai trò bị ẩn). */
  function traLoi(lenh, data) { return (RIENG[lenh] || an)(data); }

  return { VAI, DA_AN, chuan, biAn, tep, an, tomTat, hoSo, phienBan, traLoi };
})();
