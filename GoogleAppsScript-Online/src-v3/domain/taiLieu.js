/**
 * domain/taiLieu.js — GĐ12 · Ảnh & tài liệu của công trình (YC-090; ảnh sự cố YC-066; ảnh nghiệm thu YC-092).
 * Tệp nằm trong Google Drive: thư mục tổng (Cài đặt, GĐ13f) hoặc Hồ sơ V3 / "<tên khách> – <mã>". Bảng TaiLieu giữ danh sách (nhóm, bước, ghi chú, ai tải).
 * Dùng chung máy chủ (server/TaiLieu.gs) và trình duyệt (client/Anh.html).
 */
const DomTaiLieu = (function () {
  'use strict';
  const C = () => DomChung;

  // so_do (19/12/2026): ảnh bản số đo viết tay, phiếu số đo trống, video lúc đo, đưa lên từ tab Số đo.
  const NHOM = [['so_do', 'Số đo'], ['khao_sat', 'Khảo sát, đo'], ['thi_cong', 'Thi công'], ['su_co', 'Sự cố'], ['nghiem_thu', 'Nghiệm thu'], ['giay_to', 'Giấy tờ'], ['khac', 'Khác']];
  const TEN_NHOM = {};
  NHOM.forEach(([k, t]) => { TEN_NHOM[k] = t; });

  const MB = 1024 * 1024;
  // Tệp ≤ MOT_LAN gửi một lần (DriveApp). Lớn hơn: tải từng PHAN qua Drive "resumable upload" (bội số của 256 KiB),
  // mỗi phần là một lần gọi máy chủ ngắn (tránh lỗi hết giờ của Google như phép thử d ở GĐ0).
  const MOT_LAN = 4 * MB;
  const PHAN = 4 * MB;
  const TOI_DA = 300 * MB;
  const GHI_CHU_TOI_DA = 500;
  // Nén ảnh trên máy trước khi gửi: cạnh dài tối đa (2480 px = bề ngang A4 ở 300 dpi, 19/12/2026), chất lượng JPEG, chỉ nén khi ảnh lớn hơn ngưỡng.
  // PNG và hình vẽ của tầng không nén: gửi nguyên tệp gốc.
  const ANH = { canh: 2480, chatLuong: 0.85, nguong: 700 * 1024 };

  const DUOI_MIME = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif',
    mp4: 'video/mp4', mov: 'video/quicktime', m4v: 'video/x-m4v', '3gp': 'video/3gpp', webm: 'video/webm', avi: 'video/x-msvideo',
    m4a: 'audio/mp4', mp3: 'audio/mpeg', aac: 'audio/aac', ogg: 'audio/ogg', wav: 'audio/wav',
    pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword',
    dwg: 'image/vnd.dwg', dxf: 'image/vnd.dxf', zip: 'application/zip'
  };
  const MIME_KHAC = new Set(Object.keys(DUOI_MIME).map(k => DUOI_MIME[k]).filter(m => !/^(image|video|audio)\//.test(m)));
  const DUOI_CAM = /\.(exe|bat|cmd|com|msi|js|jse|vbs|vbe|wsf|scr|ps1|sh|apk|jar|lnk|reg|hta|dll)$/i;

  const duoi = ten => { const m = /\.([a-z0-9]{1,5})$/i.exec(String(ten || '')); return m ? m[1].toLowerCase() : ''; };
  function doanMime(ten, mime) {
    const m = String(mime || '').trim().toLowerCase();
    if (m && m !== 'application/octet-stream') return m;
    return DUOI_MIME[duoi(ten)] || m || '';
  }
  // 'anh' | 'video' | 'am_thanh' | 'tep'
  function loai(mime) {
    const m = String(mime || '').toLowerCase();
    return /^image\//.test(m) && !/dwg|dxf/.test(m) ? 'anh' : /^video\//.test(m) ? 'video' : /^audio\//.test(m) ? 'am_thanh' : 'tep';
  }
  // Ảnh trình duyệt vẽ được vào bản in / PDF (HEIC, TIFF, DWG thì không).
  const inDuoc = m => /^image\/(jpe?g|png|webp|gif|bmp)$/i.test(String(m || ''));
  const mimeDuoc = m => /^(image|video|audio)\//.test(m) || MIME_KHAC.has(m);

  // Tên tệp an toàn cho Drive: bỏ ký tự cấm, gộp khoảng trắng, tối đa 120 ký tự (giữ đuôi).
  function sachTen(s) {
    let t = String(s == null ? '' : s).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (t.length > 120) { const d = duoi(t); t = t.slice(0, d ? 119 - d.length : 120).trim() + (d ? '.' + d : ''); }
    return t || 'tep';
  }

  /**
   * Kiểm tra một tệp trước khi tải lên. p = { ten, mime, kichThuoc, nhom, buoc, ghiChu }; maBuoc = mã bước hợp lệ.
   * Trả { ok, loi: {truong: câu}, sach }.
   */
  function kiemTra(p, maBuoc) {
    p = p || {};
    const loi = {}, ten = sachTen(p.ten), mime = doanMime(ten, p.mime), kt = Number(p.kichThuoc);
    if (!String(p.ten || '').trim()) loi.ten = 'Thiếu tên tệp.';
    else if (DUOI_CAM.test(String(p.ten))) loi.ten = 'Không tải lên được tệp chạy chương trình (' + duoi(p.ten) + ').';
    if (!loi.ten && !mimeDuoc(mime)) loi.mime = 'Loại tệp ' + (duoi(ten) ? '.' + duoi(ten) : mime || 'này') + ' chưa hỗ trợ. Được: ảnh, video, ghi âm, PDF, Excel, Word.';
    if (!(kt > 0) || Math.floor(kt) !== kt) loi.kichThuoc = 'Tệp rỗng hoặc không đọc được.';
    else if (kt > TOI_DA) loi.kichThuoc = 'Tệp ' + docCo(kt) + ' quá lớn (tối đa ' + docCo(TOI_DA) + '). Video dài: cắt ngắn hoặc gửi link Drive.';
    const nhom = TEN_NHOM[p.nhom] ? p.nhom : 'khac';
    const buoc = String(p.buoc || '').trim();
    if (buoc && maBuoc && maBuoc.indexOf(buoc) < 0) loi.buoc = 'Bước ' + buoc + ' không có trong quy trình.';
    const ghiChu = String(p.ghiChu == null ? '' : p.ghiChu).replace(/\r\n/g, '\n').trim().slice(0, GHI_CHU_TOI_DA);
    const tamId = String(p.tamId || '').trim(), tangId = String(p.tangId || '').trim();
    if (tamId && !MA_TAM.test(tamId)) loi.tamId = 'Mã tấm kính không hợp lệ.';
    if (tangId && !MA_TAM.test(tangId)) loi.tangId = 'Mã tầng không hợp lệ.';
    if (tangId && !loi.ten && !loi.mime && !inDuoc(mime)) loi.mime = 'Hình vẽ của tầng phải là ảnh JPG hoặc PNG' + (/hei[cf]/.test(mime) ? ' (ảnh HEIC của iPhone không in được vào PDF, hãy đổi sang JPG rồi tải lại).' : ' (chụp hình vẽ hoặc ảnh JPG, PNG).');
    return { ok: !Object.keys(loi).length, loi, sach: { ten, mime, kichThuoc: kt, nhom, buoc, ghiChu, tamId, tangId } };
  }

  // Sửa thông tin một tệp: chỉ nhóm, bước, ghi chú (có gì sửa nấy). Trả { ok, loi, sach }.
  function sachSua(p, maBuoc) {
    p = p || {};
    const loi = {}, sach = {};
    if ('nhom' in p) { if (TEN_NHOM[p.nhom]) sach.nhom = p.nhom; else loi.nhom = 'Nhóm không hợp lệ.'; }
    if ('buoc' in p) {
      const b = String(p.buoc || '').trim();
      if (b && maBuoc && maBuoc.indexOf(b) < 0) loi.buoc = 'Bước ' + b + ' không có trong quy trình.'; else sach.buoc = b;
    }
    if ('ghiChu' in p) sach.ghiChu = String(p.ghiChu == null ? '' : p.ghiChu).replace(/\r\n/g, '\n').trim().slice(0, GHI_CHU_TOI_DA);
    if ('tamId' in p) { const t = String(p.tamId || '').trim(); if (t && !MA_TAM.test(t)) loi.tamId = 'Mã tấm kính không hợp lệ.'; else sach.tamId = t; } // '' = gỡ khỏi tấm
    if ('tangId' in p) { const t = String(p.tangId || '').trim(); if (t && !MA_TAM.test(t)) loi.tangId = 'Mã tầng không hợp lệ.'; else sach.tangId = t; } // '' = gỡ khỏi tầng
    return { ok: !Object.keys(loi).length, loi, sach };
  }

  const MA = /^AN-[A-Za-z0-9]{8,40}$/;
  const MA_TAM = /^[\w\-]{1,40}$/; // mã tấm trong SoDo.json (DomSoDo.idMoi)
  /** Ảnh gắn với tấm kính (13/12/2026): { tamId: [tệp ảnh, cũ trước] }. Bỏ tệp đã xóa và tệp không phải ảnh. */
  function anhTheoTam(ds) {
    const out = {};
    (ds || []).filter(r => r && r.tamId && r.trangThai !== 'da_xoa' && loai(r.mime) === 'anh').slice()
      .sort((a, b) => String(a.taoLuc).localeCompare(String(b.taoLuc))).forEach(r => { (out[r.tamId] = out[r.tamId] || []).push(r); });
    return out;
  }
  /** Hình vẽ của tầng (15/12/2026): { tangId: tệp ảnh mới nhất }. Mỗi tầng một hình; bỏ tệp đã xóa và tệp không phải ảnh. */
  function hinhTheoTang(ds) {
    const out = {};
    (ds || []).filter(r => r && r.tangId && r.trangThai !== 'da_xoa' && loai(r.mime) === 'anh').slice()
      .sort((a, b) => String(a.taoLuc).localeCompare(String(b.taoLuc))).forEach(r => { out[r.tangId] = r; });
    return out;
  }
  const laMa = id => MA.test(String(id || ''));

  // Giờ Việt Nam dạng "2026-12-09 0930" (tên tệp sắp theo thời gian trong Drive).
  function nhanGio(d) {
    const t = new Date(d.getTime() + 7 * 3600e3);
    return C().isoTuNgay(d) + ' ' + C().pad2(t.getUTCHours()) + C().pad2(t.getUTCMinutes());
  }
  // Tên trong Drive: "TK-26-031 · Sự cố · 2026-12-09 0930 · IMG_1234.jpg"
  function tenTep(ctId, nhom, tenGoc, luc) {
    return sachTen([ctId, TEN_NHOM[nhom] || TEN_NHOM.khac, nhanGio(luc || new Date()), sachTen(tenGoc)].join(' · '));
  }
  // Thư mục của công trình (trong thư mục tổng ở Cài đặt, chưa đặt thì Hồ sơ V3).
  // GĐ13f (17/12/2026): "<tên khách> – <mã>" (dễ tìm theo tên khách trong thư mục tổng). Thư mục đã tạo trước đó giữ tên cũ "<mã> – <tên>".
  function tenThuMuc(ct) { return sachTen((ct.tenKhach ? String(ct.tenKhach).trim().slice(0, 80) + ' – ' : '') + String(ct.id)); }
  // Ô thuMucHoSo có thể là mã thư mục hoặc link Drive → mã.
  function idThuMuc(v) {
    const s = String(v || '').trim(), m = /\/folders\/([\w-]{10,})/.exec(s) || /[?&]id=([\w-]{10,})/.exec(s);
    return m ? m[1] : /^[\w-]{10,}$/.test(s) ? s : '';
  }

  // Các phần [đầu, cuối) khi tải từng phần.
  function cacPhan(kichThuoc, co) {
    const n = Number(kichThuoc) || 0, c = co || PHAN, out = [];
    for (let a = 0; a < n; a += c) out.push([a, Math.min(a + c, n)]);
    return out;
  }
  // Header Range của Drive sau mỗi phần ("bytes=0-4194303") → số byte đã nhận.
  function daNhan(range) {
    const m = /bytes=(\d+)-(\d+)/.exec(String(range || ''));
    return m ? Number(m[2]) + 1 : 0;
  }

  // Ảnh có cần nén trước khi gửi không, và kích thước mới (giữ tỉ lệ). PNG giữ nguyên PNG (nét chữ, đường kẻ không bị nhòe như JPEG).
  function canNen(mime, kichThuoc, rong, cao) {
    if (!/^image\/(jpeg|webp)$/i.test(String(mime || ''))) return false;
    return Number(kichThuoc) > ANH.nguong || Math.max(Number(rong) || 0, Number(cao) || 0) > ANH.canh;
  }
  function kichThuocMoi(rong, cao, toiDa) {
    const m = toiDa || ANH.canh, r = Number(rong) || 0, c = Number(cao) || 0, lon = Math.max(r, c);
    if (!lon || lon <= m) return { rong: r, cao: c };
    const k = m / lon;
    return { rong: Math.max(1, Math.round(r * k)), cao: Math.max(1, Math.round(c * k)) };
  }
  // Đổi đuôi tên sau khi nén sang JPEG.
  const tenJpg = ten => String(ten || 'anh').replace(/\.[a-z0-9]{1,5}$/i, '') + '.jpg';

  /** Ai sửa / xóa được một tệp: Nhân viên, Quản trị: mọi tệp. Thợ: tệp mình tải. Xem: không. */
  function duocSua(row, email, vaiTro) {
    if (vaiTro === 'nhan_vien' || vaiTro === 'quan_tri') return true;
    return vaiTro === 'tho' && !!email && String(row && row.taoBoi || '').toLowerCase() === String(email).toLowerCase();
  }

  /**
   * Tệp chứng từ có tiền do app lưu vào Drive (XuatFile.luuDrive): Báo giá, Bảng kê, Biên bản (in kèm công nợ), Giá trị quyết toán. Không gửi cho Thợ.
   * Nhận theo ghi chú ("Báo giá – bản chốt v2 · …") hoặc tên tệp ("… · Báo giá - <khách> - TK-26-031 - v2.pdf"). Tệp người dùng tự chụp, tự đặt tên thì không nhận ra được.
   */
  const CO_GIA = '(?:' + ['bao_gia', 'bang_ke', 'bien_ban', 'quyet_toan'].map(k => DomChungTu.LOAI[k]).join('|') + ')';
  const GHI_CO_GIA = new RegExp('^' + CO_GIA + ' – bản (?:chốt|nháp)'), TEN_CO_GIA = new RegExp('(?:^|· )' + CO_GIA + ' - .*(?:TK-\\d{2}-\\d+|\\.(?:pdf|xlsx)$)', 'i');
  const coGia = row => GHI_CO_GIA.test(String((row && row.ghiChu) || '')) || TEN_CO_GIA.test(String((row && row.ten) || ''));

  // Đếm theo nhóm: { tatCa, khao_sat: n, … }
  function demNhom(ds) {
    const o = { tatCa: 0 };
    NHOM.forEach(([k]) => { o[k] = 0; });
    (ds || []).forEach(r => { o.tatCa++; o[TEN_NHOM[r.nhom] ? r.nhom : 'khac']++; });
    return o;
  }

  // "850 KB", "12,4 MB"
  function docCo(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < MB) return Math.round(n / 1024) + ' KB';
    return (Math.round(n / MB * 10) / 10).toString().replace('.', ',') + ' MB';
  }

  const urlAnhNho = (fileId, rong) => 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fileId) + '&sz=w' + (rong || 480);
  const urlXem = fileId => 'https://drive.google.com/file/d/' + encodeURIComponent(fileId) + '/view';
  const urlThuMuc = id => 'https://drive.google.com/drive/folders/' + encodeURIComponent(id);

  return { NHOM, TEN_NHOM, MOT_LAN, PHAN, TOI_DA, ANH, doanMime, loai, inDuoc, sachTen, kiemTra, sachSua, laMa, anhTheoTam, hinhTheoTang, nhanGio, tenTep, tenThuMuc, idThuMuc,
    cacPhan, daNhan, canNen, kichThuocMoi, tenJpg, duocSua, coGia, demNhom, docCo, urlAnhNho, urlXem, urlThuMuc };
})();
