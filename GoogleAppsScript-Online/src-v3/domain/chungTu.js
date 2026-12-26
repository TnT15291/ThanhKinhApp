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
 *   bang_ke, bien_ban : ngay, ghiChuIn, noiDung (phần chữ tự do trên bản in), anCongNo ('1' = không in khối công nợ)
 *   nt_khoi_luong, quyet_toan (16/12/2026): xem domain/quyetToan.js (phần đầu kiểu hợp đồng, chi phí phát sinh, kết luận).
 *   so_do    : ngay, ghiChuIn. Bản số đo gốc (15/12/2026): nháp tính từ số đo, có tên thợ đo ở đầu trang; "Xác nhận" = chốt,
 *              lưu người xác nhận (anhChup.xacNhan) để chịu trách nhiệm số liệu. Không có giá.
 * Câu 1 (chốt 11/12/2026): bản in giữ y bố cục 5 sheet cũ; Bảng kê và Biên bản thêm phần đánh chữ (noiDung, lưu trong bản chốt)
 * và khối công nợ tính THEO LÚC XEM / IN (congNoIn: giá trị, các lần đã thu kèm ngày, còn nợ), không lưu cứng trong bản chốt.
 */
const DomChungTu = (function () {
  'use strict';
  const C = () => DomChung;
  const LOAI = { bao_gia: 'Báo giá', dat_kinh: 'Đặt kính nhà máy', bang_ke: 'Bảng kê', bien_ban: 'Biên bản nghiệm thu', so_do: 'Số đo gốc',
    nt_khoi_luong: 'Nghiệm thu khối lượng', quyet_toan: 'Giá trị quyết toán' };
  const TIEU_DE = { bao_gia: 'Bảng Chốt Báo Giá Khách Hàng', dat_kinh: 'Bảng Đặt Hàng Nhà Máy', bang_ke: 'Bảng Kê Khối Lượng', bien_ban: 'Biên Bản Nghiệm Thu – Bàn Giao', so_do: 'Bảng Số Liệu Gốc',
    nt_khoi_luong: 'Biên bản nghiệm thu khối lượng hoàn thành và bàn giao đưa vào sử dụng', quyet_toan: 'Bảng giá trị quyết toán đơn hàng' };
  const TRANG_THAI_DON = [['nhap', 'Nháp'], ['da_gui', 'Đã gửi nhà máy'], ['da_nhan', 'Đã nhận kính']];
  const GHI_CHU_MAC_DINH = { bao_gia: 'Giá trên chưa bao gồm VAT', dat_kinh: '', bang_ke: '', bien_ban: '', so_do: '', nt_khoi_luong: '', quyet_toan: '' };

  const idNhap = (ct, loai) => ct + ':' + loai + ':nhap';
  const idBan = (ct, loai, n) => ct + ':' + loai + ':v' + n;

  // ---------- Sửa phần điều chỉnh theo "đường dẫn" (gộp được khi hai người cùng sửa) ----------
  /*
   * doi = { 'donGia': 665000, 'giaTang.t1': 700000, 'chietKhau.giaTri': 5, 'ghiChuIn': '…' }; giá trị '' hoặc null = xóa.
   * goc = giá trị của đúng các đường dẫn đó lúc người này bắt đầu sửa. Ô đã bị người khác đổi (khác goc, khác giá trị mới)
   * thì không ghi, trả về trong xungDot. Đường dẫn tối đa 2 cấp; khóa chỉ gồm chữ, số, _ và -.
   */
  const KHOA = /^[\w\-]{1,40}$/;
  const SO_DON = ['donGia', 'giaNhap', 'chietKhau.giaTri', 'vat.phanTram'], SO_NHOM = ['giaTang', 'giaTam', 'giaPhuKien', 'giaNhapTang', 'psSL', 'psGia'];
  const DAI = { ghiChuIn: 500, nhaCungCap: 80, noiDung: 3000, ketLuan: 2000 };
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
    if (duong === 'ngay' || duong === 'ngayHenGiao' || duong === 'ngayHD' || duong === 'ngayPO') return C().isoNgay(v);
    if (duong === 'anCongNo' || duong === 'coPhatSinh') return v === true || v === '1' || v === 'true' ? '1' : '';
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
  // Cách mài xiết ghi cho nhà máy gia công (góp ý khách 13/12/2026): Phủ khung mài xiết 4 cạnh; Khung hèm mài xiết 2 cạnh
  // chiều cao, kèm số chiều cao đặt. Tấm đã tự ghi chữ "xiết" trong ghi chú nhà máy thì theo ghi chú của tấm.
  // 16/12/2026: khung hèm ghi rõ "Mài xiết 2 cạnh chiều cao" (ở bản số đo gốc và đơn đặt nhà máy).
  // 16/12/2026: tấm cần hình vẽ thì KHÔNG ghi mài xiết (nhà máy làm theo hình vẽ), ở cả đơn đặt nhà máy và bản số đo gốc.
  const XIET_MAC_DINH = { khung_hem: 'Mài xiết 2 cạnh chiều cao', phu_bi: 'Mài xiết 4 cạnh' };
  /**
   * Bản chốt cũ ghi chữ mài xiết cũ (16/12/2026, user: "sửa luôn vào đơn đã chốt"): khi ĐỌC bản chốt, đổi "Mài xiết 2 cạnh" (khung hèm)
   * → "Mài xiết 2 cạnh chiều cao". Không ghi lại bảng ChungTu; số, tấm, chiều cao đặt giữ nguyên. Trả bản sao (không sửa đối tượng trong bộ đệm).
   * Cũng vậy (16/12/2026): dòng "Theo hình vẽ" của bản chốt cũ bỏ chữ mài xiết.
   */
  const XIET_CU = { 'Mài xiết 2 cạnh': XIET_MAC_DINH.khung_hem };
  const canNang = d => d && d.xiet && (d.theoHinh || XIET_CU[d.xiet.chu]);
  function nangCapAnh(a) {
    if (!a || !a.dk || !Array.isArray(a.dk.dong) || !a.dk.dong.some(canNang)) return a;
    const dong = a.dk.dong.map(d => (!canNang(d) ? d : Object.assign({}, d, { xiet: d.theoHinh ? null : Object.assign({}, d.xiet, { chu: XIET_CU[d.xiet.chu] }) })));
    return Object.assign({}, a, { dk: Object.assign({}, a.dk, { dong }) });
  }
  /** → { chu, so } hoặc null. so = chiều cao đặt (chỉ Khung hèm, khi đã tính được). hinhVe: tấm cần hình vẽ → null. */
  function xietNhaMay(kieuLap, ghiChuNM, caoDat, hinhVe) {
    const chu = XIET_MAC_DINH[kieuLap];
    if (!chu || hinhVe || /xiet/.test(C().fold(ghiChuNM))) return null;
    const so = kieuLap === 'khung_hem' ? C().so(caoDat) : null;
    return { chu, so };
  }
  /**
   * Kiểu lắp in ở bản số đo gốc (16/12/2026, góp ý: số liệu gốc phải ghi lọt khung hay phủ bì): "Lọt khung", "Phủ khung (phủ bì)",
   * "Khung hèm", "Tùy chỉnh trừ 10/20". Bản cũ không có kieuLap → ''.
   */
  function chuKieuLap(d) {
    const k = d && d.kieuLap, co = v => v !== null && v !== undefined && v !== '';
    if (!k) return '';
    if (k === 'tuy_chinh') return 'Tùy chỉnh' + (co(d.truRong) && co(d.truCao) ? ' trừ ' + d.truRong + '/' + d.truCao : '');
    return DomSoDo.TEN_KIEU[k] || '';
  }
  // Ô Kiểu lắp gộp theo đoạn tấm liền nhau cùng kiểu (GĐ13c: tấm có kiểu riêng): [{ chu, gop }] ở hàng đầu đoạn, null ở hàng được gộp.
  function gopKieuLap(dong) {
    const out = [];
    let dau = -1;
    (dong || []).forEach((d, i) => {
      const chu = chuKieuLap(d);
      if (dau >= 0 && out[dau].chu === chu) { out[dau].gop++; out.push(null); return; }
      out.push({ chu, gop: 1 }); dau = i;
    });
    return out;
  }
  const soCham = n => { const [nguyen, le] = String(n).split('.'); return nguyen.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (le ? ',' + le : ''); }; // 1790 → "1.790" như file cũ
  const CHU_THEO_HINH = 'Theo hình vẽ';
  /** Ghi chú nhà máy của một dòng đặt kính thành một chuỗi: "Theo hình vẽ, Mài xiết 2 cạnh chiều cao 1.790, mài bóng". */
  function chuGhiChu(d) {
    const x = d && d.xiet, dau = x ? x.chu + (x.so !== null && x.so !== undefined ? ' ' + soCham(x.so) : '') : '';
    return [d && d.theoHinh ? CHU_THEO_HINH : '', d && d.lech ? d.lech : '', dau, String((d && d.ghiChu) || '').trim()].filter(Boolean).join(', ');
  }
  /**
   * Ghi chú tấm lệch (GĐ15). Đơn đặt kính: c = nmCanh → "Tấm lệch: rộng trên / dưới, cao trái / phải; chéo góc trên trái → dưới phải 2.230".
   * Bản số đo gốc: c = canh (số thợ đo); lệch ≤ 20 mm thì ghi số đã lấy trung bình: "4 cạnh lệch ≤ 20 mm, tính 1.287 × 1.826".
   */
  function chuLech(c, d) {
    if (!c) return '';
    if (d && !c.laLechRong && !c.laLechCao) return '4 cạnh lệch ≤ ' + DomSoDo.LECH_TOI_DA + ' mm, tính ' + soCham(d.rong) + ' × ' + soCham(d.cao);
    const phan = [c.rTren !== c.rDuoi ? 'rộng trên / dưới' : '', c.cTrai !== c.cPhai ? 'cao trái / phải' : ''].filter(Boolean);
    return 'Tấm lệch: ' + phan.join(', ') + (c.cheo ? '; chéo góc trên trái → dưới phải ' + soCham(c.cheo) : '');
  }

  /**
   * Kích thước nhà máy từ DomSoDo.tinh() + giá nhập → tiền hàng nhập (giá vốn kính).
   * Tấm cần hình vẽ (15/12/2026): bỏ số đo (rộng, cao, m² để trống), theoHinh = true, ghi "Theo hình vẽ"; nhà máy cắt theo hình vẽ
   * của tầng. Vẫn tính vào số tấm; chưa tính m² và tiền nhập.
   */
  function datKinh(kq, dcVao) {
    const K = C(), dc = dcVao || {};
    const giaTang = dc.giaNhapTang || {}, chung = K.so(dc.giaNhap);
    const dong = kq.dong.map(d => {
      const g = giaTang[d.tangId] !== undefined ? K.so(giaTang[d.tangId]) : chung, hinh = !!d.hinhVe, n = !hinh && d.nmCanh;
      // Tấm lệch (GĐ15): ô Rộng "1269 / 1275" (trên / dưới), ô Cao "1808 / 1830" (trái / phải), m² theo đúng hình.
      const o = { stt: d.stt, tangId: d.tangId, tangTen: d.tangTen, tamId: d.tamId, kyHieu: d.kyHieu, kieuLap: d.kieuLap,
        rong: hinh ? null : n ? DomSoDo.chuCap(n.rTren, n.rDuoi) : d.nmRong, cao: hinh ? null : n ? DomSoDo.chuCap(n.cTrai, n.cPhai) : d.nmCao, m2Tam: hinh ? null : d.nmM2Tam, sl: d.sl, m2: hinh ? null : d.nmM2, truRong: d.truRong, truCao: d.truCao,
        ghiChu: d.ghiChuNM || '', xiet: xietNhaMay(d.kieuLap, d.ghiChuNM, d.nmCao, hinh), giaNhap: g, tienNhap: hinh || d.nmM2 === null || g === null ? null : K.gon(d.nmM2 * g) };
      if (hinh) o.theoHinh = true;
      if (n) { o.canh = n; o.lech = chuLech(n); }
      return o;
    });
    const thieuGia = dong.filter(d => d.m2 !== null && d.giaNhap === null).length;
    return { dong, tongTam: K.cong(dong.map(d => (d.m2 === null && !d.theoHinh ? 0 : d.sl))), tongM2: K.cong(dong.map(d => d.m2)),
      tienNhap: K.lamTron(K.cong(dong.map(d => d.tienNhap))), thieuGia, coGia: chung !== null || Object.keys(giaTang).length > 0,
      soTheoHinh: dong.filter(d => d.theoHinh).length };
  }
  /**
   * Tầng có tấm cần hình vẽ (15/12/2026): [{ tangId, tangTen, tam: [stt], ky: [ký hiệu] }] theo thứ tự tầng. dong = dk.dong (hoặc ảnh chụp đã chốt).
   * Mỗi tầng một hình vẽ (có thể gồm nhiều tấm). GĐ13e: tải hình ở tab Số đo & vật tư; in ở cuối đơn đặt kính và bản số đo gốc, mỗi tầng một trang.
   * truong: cờ của dòng ('theoHinh' với đơn đặt kính, 'hinhVe' với bản số đo gốc).
   */
  function tangHinhVe(dong, truong) {
    const out = [], theo = {}, k = truong || 'theoHinh';
    (dong || []).forEach(d => {
      if (!d[k]) return;
      if (!theo[d.tangId]) { theo[d.tangId] = { tangId: d.tangId, tangTen: d.tangTen || '', tam: [], ky: [] }; out.push(theo[d.tangId]); }
      theo[d.tangId].tam.push(d.stt);
      if (d.kyHieu && theo[d.tangId].ky.indexOf(d.kyHieu) < 0) theo[d.tangId].ky.push(d.kyHieu);
    });
    return out;
  }

  /**
   * Hình vẽ của bản số đo gốc (GĐ13e): { tangId: mã tệp } của các tầng có tấm cần hình vẽ và đã có hình.
   * theo = { tangId: dòng TaiLieu } (DomTaiLieu.hinhTheoTang). Lưu vào bản xác nhận để biết hình nào thợ đã xác nhận.
   */
  function hinhSoDo(sd, theo) {
    const out = {};
    tangHinhVe(sd && sd.dong, 'hinhVe').forEach(t => { const r = theo && theo[t.tangId]; if (r && r.id) out[t.tangId] = String(r.id); });
    return out;
  }
  /**
   * Hình vẽ đổi sau lần xác nhận: ['Hình vẽ T3: mới thêm' | 'đã thay' | 'đã gỡ']. cu = anhChup.hinh của bản xác nhận
   * (bản cũ chưa ghi hình → không so). Chỉ xét tầng hiện có tấm cần hình vẽ, hoặc tầng đã có hình lúc xác nhận.
   */
  function khacHinh(cu, sd, theo) {
    if (!cu || typeof cu !== 'object') return [];
    const nay = hinhSoDo(sd, theo), ten = {}, out = [];
    tangHinhVe(sd && sd.dong, 'hinhVe').forEach(t => { ten[t.tangId] = t.ky.length ? t.ky.join(', ') : t.tangTen || 'tầng'; });
    const ds = Object.keys(ten).concat(Object.keys(cu).filter(t => !ten[t]));
    ds.forEach(t => {
      const a = cu[t] || '', b = nay[t] || '', nhan = 'Hình vẽ ' + (ten[t] || 'tầng đã bỏ');
      if (a === b) return;
      out.push(nhan + ': ' + (!a ? 'mới thêm' : !b ? (ten[t] ? 'đã gỡ' : 'không còn tấm cần hình') : 'đã thay'));
    });
    return out;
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
    const kieuKhac = [];
    (o.soDo && o.soDo.tang || []).forEach(t => t.tam.forEach(x => {
      const k = DomSoDo.kieuTam(x, t);
      if (k !== (t.kieuLap || 'lot_khung')) kieuKhac.push((x.kyHieu || t.ten || '?') + ' ' + (DomSoDo.TEN_KIEU[k] || k));
      if (k !== 'phu_bi' && k !== 'khung_hem' && (C().so(x.truRong) !== null || C().so(x.truCao) !== null)) rieng++;
    }));
    if (rieng) out.push({ muc: 'thong_tin', cau: rieng + ' tấm có mức trừ riêng (khác mức của tầng).' });
    // GĐ13c: tấm chọn kiểu lắp khác kiểu tầng (mức trừ, mài xiết theo kiểu của tấm).
    if (kieuKhac.length) out.push({ muc: 'thong_tin', cau: kieuKhac.length + ' tấm có kiểu lắp riêng khác tầng: ' + kieuKhac.slice(0, 5).join(', ') + (kieuKhac.length > 5 ? '…' : '') + '.' });
    // Câu 9 (chốt 11/12/2026): chỉ tấm thuộc nhóm "Tr" (Phủ bì) hoặc tùy chỉnh mới không trừ; mọi tấm khác trừ theo mức mặc định.
    // Tấm cần hình vẽ (15/12/2026): mỗi tầng có tấm đánh dấu phải có hình vẽ đính kèm. o.coHinh(tangId) = tầng đã có hình (không truyền: không kiểm).
    if (dk && dk.soTheoHinh) {
      const tg = tangHinhVe(dk.dong), thieu = typeof o.coHinh === 'function' ? tg.filter(t => !o.coHinh(t.tangId)) : [];
      if (thieu.length) out.push({ muc: 'chan', cau: 'Chưa đính kèm hình vẽ cho ' + thieu.map(t => (t.tangTen || '?') + ' (tấm ' + t.tam.join(', ') + ')').join('; ') + '. Thêm hình ở mục "Hình vẽ đính kèm".' });
      out.push({ muc: 'thong_tin', cau: dk.soTheoHinh + ' tấm theo hình vẽ: đơn không ghi số đo, chưa tính m² và tiền nhập của các tấm này.' });
    }
    // Bản số đo gốc (15/12/2026): thợ đo xác nhận trước khi đặt.
    if (o.kiemSoDo) {
      if (!o.chotSoDo) out.push({ muc: 'canh_bao', cau: 'Số đo chưa được xác nhận (tab Số đo → Bản số đo gốc → Xác nhận).' });
      else if (o.khacSoDo && o.khacSoDo.coKhac) out.push({ muc: 'canh_bao', cau: 'Số đo đã đổi sau lần xác nhận v' + o.chotSoDo.phienBan + ' (' + tomTatKhac(o.khacSoDo) + '). Nhờ thợ đo xác nhận lại.' });
    }
    const lech = kiemTraNhomTr(o.soDo);
    if (lech.trTru.length) out.push({ muc: 'canh_bao', cau: 'Tấm ký hiệu Tr nằm ở tầng Lọt khung nên đang bị trừ: ' + lech.trTru.slice(0, 5).join(', ') + (lech.trTru.length > 5 ? '…' : '') + '. Nhóm Tr không trừ: chuyển sang tầng Phủ khung (phủ bì) hoặc đặt mức trừ tấm 0.' });
    if (lech.khongTr.length) out.push({ muc: 'canh_bao', cau: 'Tấm ký hiệu lọt khung nằm ở tầng Phủ khung (phủ bì) nên không bị trừ: ' + lech.khongTr.slice(0, 5).join(', ') + (lech.khongTr.length > 5 ? '…' : '') + '. Theo quy tắc chỉ nhóm Tr không trừ: chuyển sang tầng Lọt khung, hoặc giữ nếu đây là trường hợp tùy chỉnh.' });
    return out;
  }
  /**
   * Quy tắc trừ kích thước nhà máy (câu 9): ký hiệu tấm (để trống = theo tấm trước cùng tầng, như ô gộp cột B) so với kiểu lắp tầng.
   * Trả { trTru: ['Tr3 (tấm 12)'], khongTr: ['T8 (tấm 50)'] }. Tầng Tùy chỉnh và tấm có mức trừ riêng là "tùy chỉnh": không báo.
   * Tấm đã chọn kiểu lắp riêng (GĐ13c) là người dùng chọn rõ: không báo.
   * Tầng Phủ bì = ô gộp "Tr" của file cũ: tấm ký hiệu khác (vd "M" của Đồng HP, nằm trong ô gộp Tr ở Bảng Đặt Hàng Nhà Máy) vẫn không trừ;
   * chỉ báo khi ký hiệu rõ là nhóm lọt khung (T1, T2…, "Mặt…", "Lọt khung…").
   */
  function kiemTraNhomTr(soDo) {
    const K = C(), out = { trTru: [], khongTr: [] };
    let stt = 0;
    const laTr = ky => /^tr\s*\d*\b|phu ?bi|phu ?khung/.test(K.fold(ky));
    const laLot = ky => /^t\s*\d+$|^mat\b|lot ?khung/.test(K.fold(ky));
    (soDo && soDo.tang || []).forEach(t => {
      let ky = '';
      (t.tam || []).forEach(x => {
        const go = v => v !== null && v !== undefined && String(v).trim() !== '';
        if (!go(x.rong) && !go(x.cao)) return; // tấm trống: không đánh số (như DomSoDo.tinh)
        stt++;
        if (String(x.kyHieu || '').trim()) ky = String(x.kyHieu).trim();
        if (!ky || x.kieuLap || t.kieuLap === 'tuy_chinh' || t.kieuLap === 'khung_hem' || K.so(x.truRong) !== null || K.so(x.truCao) !== null) return;
        const nhan = ky + ' (tấm ' + stt + ')';
        if ((t.kieuLap || 'lot_khung') === 'lot_khung' && laTr(ky)) out.trTru.push(nhan);
        else if (t.kieuLap === 'phu_bi' && laLot(ky)) out.khongTr.push(nhan);
      });
    });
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

  // Số điện thoại khách in ở đầu các bản gửi khách (17/12/2026). Không in ở đặt kính, bản số đo gốc, đơn vật tư, phiếu cắt
  // (bản gửi nhà máy / thợ / nhà cung cấp). NT khối lượng, quyết toán in trong phần căn cứ (DomQuyetToan.chuBan).
  const IN_SDT = ['bao_gia', 'bang_ke', 'bien_ban', 'nt_khoi_luong', 'quyet_toan'];
  const inSdt = a => !!(a && IN_SDT.indexOf(a.loai) >= 0 && a.thongTin && String(a.thongTin.sdt || '').trim());

  // ---------- Ảnh chụp: số liệu đủ để in (dùng cho xem trước VÀ lưu lúc chốt) ----------
  // Dòng "Loại sập" ghép loại sập + màu sơn ngoài như In Bảng Kê / Biên Bản cũ ("Sập màu ghi – Sơn ngoài màu: Đen mờ").
  function thongTin(ct) {
    const c = ct || {}, sap = String(c.loaiSap || '').trim(), ts = DomCongTrinh.tachSon(c.mauSonNgoai);
    // Ô sơn ngoài "Không" → không ghi gì; "CÓ" chưa có màu → "Sơn ngoài"; có màu → "Sơn ngoài màu: …" (GĐ13b, ô chọn Có / Không).
    const son = ts.mau ? 'Sơn ngoài màu: ' + ts.mau : C().fold(ts.co) === 'co' ? 'Sơn ngoài' : '';
    return { id: c.id || '', tenKhach: c.tenKhach || '', sdt: c.sdt || '', diaChi: c.diaChi || '', loaiKinh: c.loaiKinh || '',
      loaiSap: sap + (son ? (sap ? '  –  ' : '') + son : ''), ngayLap: C().isoNgay(c.ngayLap) || '', luuY: c.luuY || '' };
  }
  const gonDongBG = d => ({ stt: d.stt, tangId: d.tangId, tangTen: d.tangTen, tamId: d.tamId, kyHieu: d.kyHieu, rong: d.rong, cao: d.cao,
    m2Tam: d.m2Tam, sl: d.sl, m2: d.m2, donGia: d.donGia, thanhTien: d.thanhTien });
  function gonBaoGia(bg) {
    return { dong: bg.dong.map(gonDongBG), phuKien: bg.phuKien.map(p => ({ id: p.id, ten: p.ten, donVi: p.donVi, sl: p.sl, donGia: p.donGia, thanhTien: p.thanhTien })),
      tongTam: bg.tongTam, tongM2: bg.tongM2, tienKinh: bg.tienKinh, tienPhuKien: bg.tienPhuKien, tamTinh: bg.tamTinh, chietKhau: bg.chietKhau,
      truocThue: bg.truocThue, vatPhanTram: bg.vatPhanTram, vat: bg.vat, tong: bg.tong, bangChu: bg.bangChu };
  }

  /**
   * Tiêu đề tầng trên bản in: [{ id, nhan }] theo thứ tự tầng, chỉ tầng có tấm. Chỉ có một tầng, chưa đặt tên riêng (T1) và chưa ghi vị trí → [] (không in).
   * Ảnh chụp chốt trước 13/12/2026 không có "tang": in lại y như cũ, không có tiêu đề.
   */
  function tangIn(kq) {
    const co = new Set(kq.dong.map(d => d.tangId)), ds = kq.tang.filter(t => co.has(t.id));
    if (ds.length === 1 && !ds[0].viTri && ds[0].kieuLap === 'lot_khung' && /^(t ?1)?$/.test(C().fold(ds[0].ten))) return [];
    return ds.map(t => ({ id: t.id, nhan: DomSoDo.tieuDeTang(t) }));
  }
  /**
   * Chia các dòng của ảnh chụp theo tầng để in: [{ dong, ky }]. Bản in / PDF / Excel không có dòng tiêu đề tầng
   * ("T1 · Lọt khung", "Phủ khung"…): góp ý khách 13/12/2026, chỉ cần cột Ký hiệu T1, T2… như file cũ.
   * ky = gopKyHieu(dong): cột Ký hiệu gộp ô theo nhóm như file cũ (T1 gộp 6 hàng, Tr1 gộp 4 hàng…).
   */
  function theoTang(a, dong) {
    const out = [];
    let truoc = null;
    (dong || []).forEach(d => {
      if (!out.length || d.tangId !== truoc) { out.push({ dong: [] }); truoc = d.tangId; }
      out[out.length - 1].dong.push(d);
    });
    out.forEach(t => { t.ky = gopKyHieu(t.dong); });
    return out;
  }
  /**
   * Cột Ký hiệu của một tầng (góp ý 13/12/2026: nhóm tầng phải hiện như file cũ). Hàng có ký hiệu khác nhóm đang gộp → nhóm mới;
   * hàng trống ký hiệu hoặc cùng ký hiệu → thuộc nhóm trên. Hàng đầu tầng chưa ghi ký hiệu → lấy tên tầng (tangTen; bản chốt cũ không có thì để trống).
   * Trả [{ ky, gop, phu }] theo từng dòng: gop = số hàng gộp ở hàng đầu nhóm, 0 ở các hàng còn lại (không vẽ ô);
   * phu = nhóm Phủ khung (ô Ký hiệu tô nền như file cũ; ảnh chụp không có kieuLap thì không tô).
   */
  function gopKyHieu(dong) {
    const f = C().fold, out = [];
    let dau = -1;
    (dong || []).forEach((d, i) => {
      const k = String(d.kyHieu || '').trim();
      if (dau < 0 || (k && f(k) !== f(out[dau].ky))) { out.push({ ky: k || String(d.tangTen || '').trim(), gop: 1, phu: d.kieuLap === 'phu_bi' }); dau = i; }
      else { out.push({ ky: out[dau].ky, gop: 0 }); out[dau].gop++; }
    });
    return out;
  }

  /**
   * o = { loai, congTrinh, congTy, soDo, truMacDinh, dieuChinh (của loại này), dcBaoGia (bảng kê nháp dùng),
   *       chotBaoGia: anhChup báo giá đã chốt mới nhất (bảng kê lấy từ đây), homNay,
   *       dcKL: nháp nghiệm thu khối lượng, dcGiaChot: điều chỉnh lưu cùng báo giá đã chốt mới nhất, chotKL: ảnh chụp NT khối lượng đã chốt (quyết toán dùng) }
   * Trả ảnh chụp: { loai, tieuDe, ngay, thongTin, congTy, ghiChuIn, tong, … riêng từng loại }.
   */
  function anhChup(o) {
    const K = C(), dc = o.dieuChinh || {};
    const kq = DomSoDo.tinh(o.soDo, { truMacDinh: o.truMacDinh });
    const ghi = dc.ghiChuIn !== undefined ? dc.ghiChuIn : GHI_CHU_MAC_DINH[o.loai] || '';
    const s = { loai: o.loai, tieuDe: TIEU_DE[o.loai], ngay: K.isoNgay(dc.ngay) || o.homNay || '', thongTin: thongTin(o.congTrinh),
      congTy: o.congTy || {}, ghiChuIn: ghi, tang: tangIn(kq) };
    if (o.loai === 'bao_gia') {
      const bg = DomBaoGia.tinh(kq, dc);
      s.bg = gonBaoGia(bg); s.tong = bg.tong; s.duGia = bg.duGia; s.thieuGia = bg.canXem.length;
    } else if (o.loai === 'dat_kinh') {
      const dk = datKinh(kq, dc);
      s.dk = dk; s.tong = dk.tienNhap; s.nhaCungCap = dc.nhaCungCap || ''; s.ngayHenGiao = K.isoNgay(dc.ngayHenGiao) || ''; s.trangThai = dc.trangThai || 'nhap';
    } else if (o.loai === 'bang_ke') {
      // Bảng kê in đúng báo giá đã chốt, kể cả tiêu đề tầng (bản chốt cũ không có thì bỏ).
      if (o.chotBaoGia && o.chotBaoGia.bg) { s.bg = o.chotBaoGia.bg; s.nguon = 'v' + o.chotBaoGia.phienBan; if (o.chotBaoGia.tang) s.tang = o.chotBaoGia.tang; else delete s.tang; }
      else { s.bg = gonBaoGia(DomBaoGia.tinh(kq, o.dcBaoGia || {})); s.nguon = 'nhap'; }
      s.tong = s.bg.tong;
      s.noiDung = String(dc.noiDung || ''); s.anCongNo = dc.anCongNo === '1';
    } else if (o.loai === 'bien_ban') {
      const nt = DomSoDo.nghiemThu(o.soDo, kq);
      s.nt = { dong: nt.dong.map(d => ({ stt: d.stt, tangId: d.tangId, tangTen: d.tangTen, tamId: d.tamId, kyHieu: d.kyHieu, dat: d.dat, thucTe: d.thucTe, daNhap: d.daNhap, chenhSL: d.chenhSL, chenhM2: d.chenhM2 })),
        datTam: nt.datTam, thucTam: nt.thucTam, datM2: nt.datM2, thucM2: nt.thucM2, chenhM2: nt.chenhM2, chenhSL: nt.chenhSL, soDaNhap: nt.soDaNhap };
      s.tong = null;
      s.noiDung = String(dc.noiDung || ''); s.anCongNo = dc.anCongNo === '1';
    } else if (o.loai === 'nt_khoi_luong' || o.loai === 'quyet_toan') {
      DomQuyetToan.ganAnh(s, o, kq);
    } else if (o.loai === 'so_do') {
      s.sd = soDoGoc(kq); s.tong = null; s.thoDo = String(o.thoDo || '').trim();
    } else throw Error('Không có loại chứng từ ' + o.loai);
    return s;
  }
  // Bảng số liệu gốc (15/12/2026): số đo như thợ đo, không giá; cột Hình vẽ = tấm cần hình vẽ riêng khi đặt nhà máy.
  function soDoGoc(kq) {
    const K = C();
    // Tấm đo 4 cạnh (GĐ15): ô Rộng / Cao ghi hai số thợ đo, ghi chú nói rõ; m² là m² báo giá.
    const dong = kq.dong.map(d => ({ stt: d.stt, tangId: d.tangId, tangTen: d.tangTen, tamId: d.tamId, kyHieu: d.kyHieu, kieuLap: d.kieuLap,
      rong: d.canh ? DomSoDo.chuCap(d.canh.rTren, d.canh.rDuoi) : d.rong, cao: d.canh ? DomSoDo.chuCap(d.canh.cTrai, d.canh.cPhai) : d.cao,
      m2Tam: d.m2Tam, sl: d.sl, m2: d.m2, ghiChu: d.ghiChuNM || '', hinhVe: !!d.hinhVe,
      ...(d.canh ? { lech: chuLech(d.canh, d) } : {}),
      ...(d.kieuLap === 'tuy_chinh' ? { truRong: d.truRong, truCao: d.truCao } : {}) }));
    const phuKien = kq.phuKien.filter(p => p.ten).map(p => ({ id: p.id, ten: p.ten, donVi: p.donVi, sl: p.sl }));
    return { dong, phuKien, tongTam: kq.tongTam, tongM2: kq.tongM2, soHinhVe: dong.filter(d => d.hinhVe).length };
  }
  // Khác biệt hai bảng số liệu gốc: thêm / bỏ / đổi (rộng, cao, SL, ký hiệu, ghi chú, hình vẽ, kiểu lắp) theo mã tấm, phụ kiện theo mã.
  function soSanhSoDoGoc(cu, moi) {
    const ma = sd => { const m = new Map(); (sd.dong || []).forEach(d => m.set('t' + d.tamId, d)); (sd.phuKien || []).forEach(p => m.set('p' + p.id, p)); return m; };
    const a = ma(cu), b = ma(moi), them = [], bot = [], doi = [];
    const KHOA = ['rong', 'cao', 'sl', 'kyHieu', 'ghiChu', 'hinhVe', 'kieuLap', 'truRong', 'truCao', 'ten', 'donVi', 'lech']; // mức trừ: chỉ dòng Tùy chỉnh có (in "Tùy chỉnh trừ 10/20")
    const gt = v => (v === undefined || v === null || v === false ? '' : String(v));
    b.forEach((d, k) => { const c = a.get(k); if (!c) them.push(d); else if (KHOA.some(x => gt(c[x]) !== gt(d[x]))) doi.push({ cu: c, moi: d }); });
    a.forEach((d, k) => { if (!b.has(k)) bot.push(d); });
    const thuTu = sd => (sd.dong || []).map(d => d.tamId).concat((sd.phuKien || []).map(p => p.id)).join('|');
    return { coKhac: !!(them.length || bot.length || doi.length || thuTu(cu) !== thuTu(moi)), them, bot, doi, chenh: 0 };
  }

  /**
   * Khối công nợ in kèm Bảng kê / Biên bản (câu 1), mục II "Tình hình thanh toán" của Giá trị quyết toán, tính từ phiếu thu ĐANG CÓ lúc xem / in.
   * ct = { id, giaTri } (giá trị công trình, = báo giá đã chốt); thanhToan: phiếu thu (lọc theo công trình ở đây);
   * duPhong: giá trị dùng khi công trình chưa có giá trị (bảng kê: tổng bảng kê). Trả null nếu ẩn / không áp dụng.
   * → { tinhDen, giaTri, daThu, conNo, tatToan, traThua, phieu: [{ ngay, soTien, hinhThuc }] (theo ngày), bangChuConNo }.
   */
  function congNoIn(a, ct, thanhToan, homNay) {
    if (!a || (a.loai !== 'bang_ke' && a.loai !== 'bien_ban' && a.loai !== 'quyet_toan') || a.anCongNo) return null;
    const K = C(), id = (ct && ct.id) || (a.thongTin && a.thongTin.id) || '';
    // Quyết toán (16/12/2026): còn lại = giá trị quyết toán − đã thu, không theo giá trị công trình (báo giá).
    const giaTriCT = a.loai === 'quyet_toan' ? null : K.so(ct && ct.giaTri), giaTri = giaTriCT !== null ? giaTriCT : a.loai !== 'bien_ban' ? K.so(a.tong) : null;
    const tt = (thanhToan || []).filter(r => r && r.congTrinh === id && r.trangThai !== 'da_xoa' && K.so(r.soTien) !== null);
    const tinh = DomCongNo.tinh({ id, giaTri }, tt, []);
    const phieu = tt.map(r => ({ ngay: K.isoNgay(r.ngay) || '', soTien: K.lamTron(K.so(r.soTien)), hinhThuc: r.hinhThuc || '' }))
      .sort((x, y) => (x.ngay || '9').localeCompare(y.ngay || '9'));
    return { tinhDen: homNay || '', giaTri: tinh.giaTri, daThu: tinh.daThu, conNo: tinh.conNo, tatToan: tinh.tatToan, traThua: tinh.traThua, phieu,
      bangChuConNo: tinh.conNo !== null && tinh.conNo > 0 ? DomBaoGia.bangChu(tinh.conNo) : '' };
  }

  /** Khác biệt giữa ảnh chụp đã chốt và bản đang xem (cùng loại). Báo giá/bảng kê so từng dòng; đặt kính so kích thước nhà máy. */
  function soSanh(cu, moi) {
    const k = soSanhDong(cu, moi);
    // Đổi tên / vị trí / kiểu lắp của tầng: báo riêng (doiTang), không tính là đổi số đo hay giá. Bản chốt cũ chưa có tiêu đề tầng thì không so.
    if (k) k.doiTang = !!(cu.tang && moi.tang) && !k.coKhac && JSON.stringify(cu.tang) !== JSON.stringify(moi.tang);
    return k;
  }
  function soSanhDong(cu, moi) {
    if (!cu || !moi) return null;
    if (cu.bg && moi.bg) return DomBaoGia.soSanh(cu.bg, moi.bg);
    if (cu.dk && moi.dk) {
      const ma = x => x.dong.map(d => Object.assign({}, d, { rong: d.rong, cao: d.cao, donGia: d.giaNhap, thanhTien: d.tienNhap }));
      return DomBaoGia.soSanh({ dong: ma(cu.dk), phuKien: [], tong: cu.dk.tienNhap }, { dong: ma(moi.dk), phuKien: [], tong: moi.dk.tienNhap });
    }
    if (cu.sd && moi.sd) return soSanhSoDoGoc(cu.sd, moi.sd);
    if (cu.kl && moi.kl) {
      const ma = x => x.dong.map(d => ({ tamId: d.tamId, stt: d.stt, kyHieu: d.kyHieu, rong: d.thucTe.rong, cao: d.thucTe.cao, sl: d.thucTe.sl, donGia: null, thanhTien: null }));
      const pk = x => x.phatSinh.map(p => ({ id: p.id, ten: p.noiDung + '|' + p.donVi, sl: p.sl, donGia: null, thanhTien: null }));
      return DomBaoGia.soSanh({ dong: ma(cu.kl), phuKien: pk(cu.kl), tong: 0 }, { dong: ma(moi.kl), phuKien: pk(moi.kl), tong: 0 });
    }
    if (cu.qt && moi.qt) {
      const pk = x => x.phuKien.concat(x.phatSinh.map(p => ({ id: 'ps_' + p.id, ten: p.noiDung + '|' + p.donVi, sl: p.sl, donGia: p.donGia, thanhTien: p.thanhTien })));
      return DomBaoGia.soSanh({ dong: cu.qt.dong, phuKien: pk(cu.qt), tong: cu.qt.tong }, { dong: moi.qt.dong, phuKien: pk(moi.qt), tong: moi.qt.tong });
    }
    if (cu.nt && moi.nt) {
      const ma = x => x.dong.map(d => ({ tamId: d.tamId, stt: d.stt, kyHieu: d.kyHieu, rong: d.thucTe.rong, cao: d.thucTe.cao, sl: d.thucTe.sl, donGia: null, thanhTien: null }));
      return DomBaoGia.soSanh({ dong: ma(cu.nt), phuKien: [], tong: 0 }, { dong: ma(moi.nt), phuKien: [], tong: 0 });
    }
    return null;
  }

  // ---------- Bản cho Thợ: không có giá (chốt 13/12/2026) ----------
  // Báo giá, Bảng kê: cả tờ là giá nên không gửi. Đặt kính, Biên bản: bỏ giá nhập, giữ kích thước, ghi chú nhà máy, số thực tế.
  const LOAI_THO = ['dat_kinh', 'bien_ban', 'so_do'];
  const thoXem = loai => LOAI_THO.indexOf(loai) >= 0;
  function nhapChoTho(dc) { const o = Object.assign({}, dc || {}); delete o.giaNhap; delete o.giaNhapTang; return o; }
  // Ảnh chụp bỏ giá = đúng như ảnh chụp của đơn chưa nhập giá (datKinh), nên so với bản đang xem của thợ không báo khác.
  function anhChoTho(a) {
    if (!a || !thoXem(a.loai)) return null;
    const s = Object.assign({}, a, { tong: null });
    if (a.dk) s.dk = Object.assign({}, a.dk, { dong: a.dk.dong.map(d => Object.assign({}, d, { giaNhap: null, tienNhap: null })), tienNhap: 0, coGia: false,
      thieuGia: a.dk.dong.filter(d => d.m2 !== null).length });
    if (a.loai === 'dat_kinh') s.tong = 0;
    return s;
  }

  return { thoXem, nhapChoTho, anhChoTho, LOAI, TIEU_DE, TRANG_THAI_DON, GHI_CHU_MAC_DINH, XIET_MAC_DINH, CHU_THEO_HINH, xietNhaMay, nangCapAnh, chuGhiChu, chuLech, chuKieuLap, gopKieuLap, tangHinhVe, hinhSoDo, khacHinh, soDoGoc, soCham, IN_SDT, inSdt, idNhap, idBan, giaTri, lay, apDieuChinh, datKinh, canhBaoDatKinh, tomTatKhac, thongTin, anhChup, theoTang, gopKyHieu, congNoIn, kiemTraNhomTr, soSanh };
})();
