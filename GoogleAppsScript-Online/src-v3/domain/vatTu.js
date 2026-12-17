/**
 * domain/vatTu.js — tính vật tư và bảng cắt sập (GĐ7). Chuyển từ src-v2/loi/VatTu.gs (đặc tả MS-1.1), GIỮ NGUYÊN QUY TẮC:
 *  - Kích thước lấy đúng Rộng/Cao/m² của số đo (không trừ 15 mm).
 *  - Loại kính theo nhóm ký hiệu: Tr… = mặt trước phủ khung (thắng mọi dấu hiệu khác, MS-01); "phủ bì"/"phủ khung" = phủ khung;
 *    T… = phủ khung nếu Loại sập / Lưu ý ghi phủ khung 3 mặt (thắng hèm), hèm âm nếu ghi Hèm âm/Khung Hèm, còn lại lọt khung.
 *    Ký hiệu lạ (M…) → chờ người chọn.
 *  - Lọt khung: 4 đoạn sập liền {Rộng, Rộng, Cao, Cao} × SL; không nối đoạn.
 *  - Sập: cây 6.000 mm, xếp cắt theo 5.950 mm (chừa 50 mm/cây, MS-03); chỉ báo phần dư (MS-05).
 *  - Bát: phủ khung 4 vị trí/tấm; mặt trước theo vai trò: trán Cao ≤ 500 → 2, > 500 → 4 (MS-02), sườn 2. Mỗi kẹp thay 1 bát.
 *    Vai trò tấm mặt trước tự đoán theo quy ước sếp chốt 11/12/2026 (câu 11, doanVai), người dùng vẫn sửa được:
 *    sườn = rộng 250–800, cao > 2000; trán = rộng bằng / gần bằng mặt sau (≤ 10 %) và cao ≤ 2000, hoặc cao 300–1200 và rộng > 800.
 *    Mặt sau tìm từ các tầng lọt khung: rộng nào có ít nhất 4 tấm là 2 cạnh trái/phải, rộng còn lại là mặt sau.
 *  - Keo: mọi tấm kính (trừ nhóm chọn "Bỏ qua"), CEILING(m² / 5).
 *  - V inox: đúng số cây trên phụ kiện; chọn "Mài góc" thì không đặt.
 *  - Sơn ngoài (câu 10, chốt 11/12/2026, thay MS-04): cây 6 m gửi xưởng sơn cắt thành PHÔI rồi sơn. Mỗi đoạn sập một phôi,
 *    phôi = đoạn thật + ít nhất 10 mm (làm tròn lên 10 mm, chưa phải mực hệt tại công trình), dài tối đa 3.000 mm (xưởng sơn
 *    không chứa được), tối đa 5 loại chiều dài (thợ sơn không cắt nhiều loại). Chia phôi: chiaPhoi (ít hao nhất), xếp phôi vào
 *    cây 5.950 mm như sập màu có sẵn. Tại công trình thợ cắt phôi về đúng số đo.
 *  - Giá và nhà cung cấp mặc định của từng vật tư: danh mục "Vật tư" ở Cài đặt (câu 12); ô sửa tay ở đơn thắng mặc định.
 *
 * Khác V2 (chỉ ở phần đọc dữ liệu, phần tính giữ nguyên):
 *  - Đọc số đo V3 (tầng/tấm/phụ kiện) thay cho "Bảng Chốt Báo Giá" hàng 13 → TỔNG.
 *    "Nhóm ký hiệu" = ký hiệu tấm; tấm để trống ký hiệu theo tấm trước trong cùng tầng (như ô gộp cột B),
 *    tấm đầu tầng không có ký hiệu thì theo tên tầng. "Hàng" của V2 là số thứ tự tấm (STT trên báo giá).
 *  - Nhóm ký hiệu lạ nằm ở tầng ghi rõ kiểu lắp "Lọt khung" / "Tùy chỉnh" được đề xuất như nhóm T… (vẫn sửa được).
 *  - Tấm có số nhưng thiếu chiều / SL sai (V2: "dòng chưa nhận diện") có khóa theo mã tấm: DONG:<id tấm>.
 *  - Xác nhận và các ô sửa tay của đơn lưu ở bảng VatTu (xacNhan, donVatTu) bằng thao tác (apDung), không còn sheet.
 *    SL đặt sửa tay được giữ tới khi xóa ô (V2 so với "tự tính lần trước").
 */
const DomVatTu = (function () {
  'use strict';
  const C = () => DomChung;
  const VT = Object.freeze({
    cay: 6000, duPhong: 50, kho: 5950, keoM2: 5,
    chanSonNgoai: false,       // MS-04 đã chốt 11/12/2026: sơn ngoài theo phôi (phoi bên dưới)
    phoi: Object.freeze({ dai: 3000, du: 10, buoc: 10, loai: 5 }), // phôi sơn: dài tối đa, dư tối thiểu, làm tròn lên, số loại tối đa
    vai: Object.freeze({ suonRong: [250, 800], suonCao: 2000, tranCao: [300, 1200], tranLech: 0.1, tranCaoMax: 2000, canhTrai: 4 }),
    thoiGianToiUu: 4000,       // ms tối đa cho phần xếp cắt (chặn an toàn; thường dừng trước, theo khoiLuongToiUu)
    // Khối lượng tìm tối đa (số bước liệt kê mẫu cắt, cộng dồn mọi phương án). Dừng theo khối lượng chứ không theo giờ
    // nên máy tính, điện thoại và máy chủ cho cùng một sơ đồ cắt. Đồng HP cần ~0,18 triệu, 38 tấm lệch vài mm ~2,1 triệu.
    khoiLuongToiUu: 3000000,
    loai: Object.freeze({ LOT: 'Lọt khung', TR: 'Mặt trước (Tr)', PHU: 'Phủ khung', HEM: 'Hèm âm', BO: 'Bỏ qua (không tính vật tư)' }),
    vaiTro: ['Trán', 'Sườn', 'Tấm phủ (4 bát)'],
    mau: ['Ghi', 'Ghi bạc', 'Cà phê', 'Trắng', 'Đen'],
    kieuSap: ['Màu có sẵn', 'Sơn ngoài'],
    vOpt: ['V inox', 'Mài góc (không V)'],
    psOpt: ['Đặt theo báo giá', 'Không đặt'],
    dongOpt: ['Bỏ qua tấm này']
  });
  const KHOA_MUC = /^(KIEU_SAP|MAU_SAP|MAU_KEO|V_OPT|KEP|BAT_NHO|LOAI:|VAI:|PS:|DONG:)/;
  const LA_SO_MUC = /^(KEP|BAT_NHO)$/;

  // ===== Hỗ trợ (giống V2) =====
  function str(x) { return x === null || x === undefined ? '' : String(x).trim(); }
  function txt(x) {
    return str(x).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
      .toLowerCase().replace(/\s+/g, ' ');
  }
  function num(x) {
    if (typeof x === 'number') return isFinite(x) ? x : NaN;
    let t = str(x).replace(/\s/g, '');
    if (!t) return NaN;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    else if (t.indexOf(',') >= 0 && t.indexOf('.') < 0) t = t.replace(',', '.');
    const n = Number(t);
    return isFinite(n) ? n : NaN;
  }
  function duong(x) { const n = num(x); return n > 0 ? n : NaN; }
  function nguyen(x) { const n = num(x); return n >= 0 && Math.floor(n) === n ? n : NaN; }
  function tron(x) { return Math.round(x * 1e6) / 1e6; }
  /** 253620 → "253.620"; 108.671188 → "108,671188". */
  function soVN(x) {
    const p = String(tron(Number(x) || 0)).split('.');
    return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (p[1] ? ',' + p[1] : '');
  }

  // ===== 1. ĐỌC SỐ ĐO V3 (thay vtDocBaoGia_ / vtPhanTichBaoGia_) =====
  const RE_PHU_KIEN = /v\s*inox|vinox|son\s*sap|tien\s*son|hop\s*(thep|40)|thanh\s*giang|cap\s*dinh\s*vi|silicon|keo\s*(dan|silicon)|\bbat\s*(to|nho|do)|\bkep\s*kinh/;
  const RE_DICH_VU = /phi\s*(thi\s*cong|van\s*chuyen|lap\s*dat)|dich\s*vu|nhan\s*cong|van\s*chuyen/;
  /**
   * o = { congTrinh, soDo, truMacDinh }. Trả q như V2: { khach, diaChi, loaiKinh, sapText, luuY, hem, phu3,
   *   kinh: [{so (STT tấm), tamId, nhom, kieuLap, R, C, sl, m2}], vInox, vSpec, phatSinh, boQua, dichVu, dongLa, loi, dong, congM2 }.
   */
  function docDuLieu(o) {
    const ct = o.congTrinh || {}, tt = DomChungTu.thongTin(ct);
    const q = {
      khach: tt.tenKhach, diaChi: tt.diaChi, loaiKinh: tt.loaiKinh, sapText: tt.loaiSap, luuY: str(ct.luuY).replace(/\s*\n\s*/g, ' '),
      kinh: [], vInox: 0, vSpec: '', phatSinh: [], boQua: [], dichVu: [], dongLa: [], loi: [], dong: [], congM2: 0
    };
    const t810 = txt(q.sapText + ' ' + q.luuY);
    q.hem = /hem\s*am|khung\s*hem/.test(t810);
    q.phu3 = /phu\s*(khung|bi)\s*(toan\s*bo|3\s*mat|ba\s*mat)|toan\s*bo\s*(la\s*)?(3\s*mat\s*)?phu\s*(khung|bi)|(3|ba)\s*mat\s*phu\s*(khung|bi)/.test(t810);

    const kq = DomSoDo.tinh(o.soDo, { truMacDinh: o.truMacDinh });
    let tangTruoc = null, nhom = '', kieuLap = '';
    kq.dong.forEach(d => {
      if (d.tangId !== tangTruoc) { tangTruoc = d.tangId; nhom = ''; kieuLap = d.kieuTang || d.kieuLap; } // GĐ13d sẽ đọc kiểu từng tấm
      if (str(d.kyHieu)) nhom = str(d.kyHieu);
      const ten = nhom || str(d.tangTen) || '(trống)';
      const kinh = d.rong !== null && d.cao !== null && d.sl > 0 && Math.floor(d.sl) === d.sl && d.lyDo.indexOf('sl_sai') < 0;
      if (kinh) {
        const x = { so: d.stt, tamId: d.tamId, kieu: 'KINH', nhom: ten, tang: DomSoDo.tenTang({ ten: d.tangTen, viTri: d.tangViTri }), kieuLap, text: ten, R: d.rong, C: d.cao, sl: d.sl, m2: d.m2 };
        q.congM2 += x.m2;
        q.kinh.push(x); q.dong.push(x);
      } else {
        const x = { so: d.stt, tamId: d.tamId, kieu: 'LA', nhom: '', text: 'Tấm ' + d.stt + (ten ? ' (' + ten + ')' : '') + ': ' +
          (d.rong === null ? '?' : d.rong) + ' × ' + (d.cao === null ? '?' : d.cao) + ' mm, SL ' + (str(d.sl) || '?') };
        q.dongLa.push(x); q.dong.push(x);
      }
    });
    kq.phuKien.forEach((p, i) => {
      const ten = str(p.ten), t = txt(ten), sl = num(p.sl), nguon = 'Phụ kiện ' + (i + 1) + ': ' + ten;
      if (!ten && !isFinite(sl)) return;
      const d = { so: 'PK' + (i + 1), kieu: RE_PHU_KIEN.test(t) ? 'PHU_KIEN' : RE_DICH_VU.test(t) ? 'DICH_VU' : 'PHU_KIEN', nhom: '', text: ten };
      if (d.kieu === 'DICH_VU') q.dichVu.push({ so: d.so, text: ten });
      else if (/v\s*inox|vinox/.test(t)) {
        if (nguyen(sl) > 0) q.vInox += sl;
        else q.phatSinh.push({ ten: 'V inox', sl: '', nguon: nguon + ' (SL không rõ)' });
        q.vSpec = ten;
      } else if (/son\s*sap|tien\s*son/.test(t)) q.boQua.push({ so: d.so, text: ten }); // phí sơn: giá bán cho khách, không phải vật tư mua
      else q.phatSinh.push({ ten, sl: isFinite(sl) ? sl : '', nguon });
      q.dong.push(d);
    });
    q.congM2 = tron(q.congM2);
    // Hộp 40×40 ghi ở Lưu ý (nếu phụ kiện chưa có dòng riêng).
    const hop = txt(q.luuY).match(/hop\s*40\s*[x×*]\s*40.*?(\d+)\s*doan/);
    if (hop && !q.phatSinh.some(p => /hop\s*40/.test(txt(p.ten))))
      q.phatSinh.push({ ten: 'Hộp 40×40 (sơn)', sl: Number(hop[1]), nguon: 'Lưu ý: ' + q.luuY });
    if (!q.kinh.length) q.loi.push({ noiDung: 'Chưa có tấm kính nào đủ rộng × cao', nguon: 'Tab Số đo', cach: 'Nhập số đo' });
    return q;
  }

  function mauTu(text) {
    const t = txt(text);
    if (/ghi\s*bac/.test(t)) return 'Ghi bạc';
    if (/ca\s*phe/.test(t)) return 'Cà phê';
    if (/\btrang\b/.test(t)) return 'Trắng';
    if (/\bden\b/.test(t)) return 'Đen';
    if (/\bghi\b/.test(t)) return 'Ghi';
    return '';
  }
  function kieuSapTu(text) {
    const t = txt(text);
    if (/\(son\)|son\s*ngoai|phai\s*son|son\s*tinh\s*dien|\bson\b/.test(t)) return 'Sơn ngoài';
    return mauTu(text) ? 'Màu có sẵn' : '';
  }
  function deXuatLoai(nhom, q, kieuLap) {
    const t = txt(nhom).replace(/[\s.\-_]/g, ''), L = VT.loai;
    if (/^tr\d*$/.test(t)) return L.TR;                 // MS-01: Tr thắng mọi dấu hiệu
    if (/phubi|phukhung/.test(t)) return L.PHU;
    if (kieuLap === 'khung_hem') return L.HEM;          // V3: tầng chọn kiểu lắp Khung hèm
    const theoT = q.phu3 ? L.PHU : q.hem ? L.HEM : L.LOT; // phủ 3 mặt thắng hèm
    if (/^t\d+$/.test(t)) return theoT;
    if (kieuLap === 'lot_khung' || kieuLap === 'tuy_chinh') return theoT; // V3: tầng ghi rõ kiểu lắp
    return '';
  }

  // ===== 2. TÍNH (giữ nguyên vtTinh_) =====
  /** q: docDuLieu(); inp: { khóa mục: giá trị người xác nhận }. */
  function tinh(q, inp) {
    inp = inp || {};
    const chan = q.loi.slice();
    const sec = { A: [], B: [], C: [], D: [], E: [] };
    const trongDs = ds => v => ds.indexOf(str(v)) >= 0 ? '' : 'chọn trong danh sách';
    const soNguyen = v => nguyen(v) >= 0 ? '' : 'nhập số nguyên ≥ 0';
    function muc(s, key, ten, chiTiet, deXuat, ds, batBuoc, kiemTra, tuDo) {
      const chon = inp[key], coChon = str(chon) !== '';
      const loi = coChon && kiemTra ? kiemTra(chon) : '';
      const dung = loi ? '' : coChon ? chon : deXuat;
      const it = { key, ten, chiTiet, deXuat, chon: coChon ? chon : '', ds, dsTuDo: !!tuDo, dung, tt: 'OK' };
      if (loi) it.tt = 'SAI: ' + loi;
      else if (batBuoc && str(dung) === '') it.tt = 'CHỜ XÁC NHẬN';
      if (it.tt !== 'OK') chan.push({ noiDung: ten + (chiTiet ? ' – ' + chiTiet : ''), nguon: 'Mục xác nhận', cach: loi ? 'Sửa: ' + loi : 'Chọn ở mục Cần xác nhận', key });
      sec[s].push(it);
      return dung;
    }
    const L = VT.loai, dsLoai = [L.LOT, L.TR, L.PHU, L.HEM, L.BO];

    // B. Loại kính theo nhóm ký hiệu
    const nhomMap = new Map();
    q.kinh.forEach(k => { if (!nhomMap.has(k.nhom)) nhomMap.set(k.nhom, []); nhomMap.get(k.nhom).push(k); });
    const nhom = [];
    nhomMap.forEach((rows, ten) => {
      const sl = rows.reduce((s, k) => s + k.sl, 0);
      const ct = rows.length + ' dòng, ' + sl + ' tấm, tấm ' + rows[0].so + (rows.length > 1 ? '–' + rows[rows.length - 1].so : '');
      const loai = muc('B', 'LOAI:' + ten, 'Nhóm ' + ten, ct, deXuatLoai(ten, q, rows[0].kieuLap), dsLoai, true, trongDs(dsLoai));
      rows.forEach(k => { k.loai = str(loai); k.vai = ''; });
      nhom.push({ ten, loai, sl, rows });
    });

    // C. Vai trò từng tấm mặt trước (tự đoán theo quy ước câu 11; không đoán được thì chờ người chọn)
    const sau = rongMatSau(nhom.filter(g => g.loai === L.LOT || g.loai === L.HEM).map(g => g.rows));
    nhom.filter(g => g.loai === L.TR).forEach(g => g.rows.forEach((k, j) => {
      const dv = doanVai(k.R, k.C, sau);
      k.vai = muc('C', 'VAI:' + g.ten + '#' + (j + 1), 'Vai trò tấm ' + g.ten + (g.rows.length > 1 ? ' #' + (j + 1) : ''),
        'Tấm ' + k.so + ': ' + k.R + ' × ' + k.C + ' mm, SL ' + k.sl + (dv.vai ? ' · tự đoán: ' + dv.lyDo : ''), dv.vai, VT.vaiTro, true, trongDs(VT.vaiTro));
    }));

    const dem = { lot: 0, tr: 0, phu: 0, hem: 0, bo: 0, chua: 0 };
    q.kinh.forEach(k => {
      const x = k.loai === L.LOT ? 'lot' : k.loai === L.TR ? 'tr' : k.loai === L.PHU ? 'phu' : k.loai === L.HEM ? 'hem' : k.loai === L.BO ? 'bo' : 'chua';
      dem[x] += k.sl;
    });
    const coLot = dem.lot > 0, coPhu = dem.tr + dem.phu > 0;

    // A. Thông tin chung
    const mauDx = mauTu(q.sapText);
    const kieuSap = muc('A', 'KIEU_SAP', 'Sập: màu có sẵn hay sơn ngoài', 'Loại sập: ' + (q.sapText || '(trống)'),
      kieuSapTu(q.sapText), VT.kieuSap, coLot, trongDs(VT.kieuSap));
    const mauSap = muc('A', 'MAU_SAP', 'Màu sập', 'Theo Loại sập của công trình', mauDx, VT.mau, coLot, null, true);
    const mauKeo = muc('A', 'MAU_KEO', 'Màu keo silicone', 'Mặc định theo màu sập', str(mauSap) || mauDx, VT.mau, q.kinh.length > 0, null, true);
    let vOpt = '', kepNhap = '', batNhoNhap = 0;
    if (coPhu) {
      vOpt = muc('A', 'V_OPT', 'Góc phủ khung: V inox hay mài góc', q.vInox ? 'Phụ kiện có ' + q.vInox + ' cây V inox' : 'Phụ kiện không có V inox',
        q.vInox ? 'V inox' : '', VT.vOpt, true, trongDs(VT.vOpt));
      kepNhap = muc('A', 'KEP', 'Số kẹp thay bát (0 nếu không dùng kẹp)', 'Theo bản vẽ / khảo sát', '', null, true, soNguyen);
      batNhoNhap = muc('A', 'BAT_NHO', 'Số bát nhỏ (Ø12/Ø14) trong tổng số bát', 'Không có thì để 0', 0, null, false, soNguyen);
    }

    // D. Vật tư phát sinh; E. Tấm chưa đủ số đo
    const daCo = {};
    const psDat = [];
    q.phatSinh.forEach(p => {
      let key = 'PS:' + txt(p.ten).slice(0, 60);
      daCo[key] = (daCo[key] || 0) + 1;
      if (daCo[key] > 1) key += '#' + daCo[key];
      const chon = muc('D', key, 'Vật tư phát sinh: ' + p.ten, p.nguon + (p.sl !== '' ? ' • SL ' + p.sl : ''), '', VT.psOpt, true, trongDs(VT.psOpt));
      if (chon !== 'Không đặt') psDat.push({ key: 'EXTRA:' + key.slice(3), ten: p.ten, sl: p.sl, nguon: p.nguon });
    });
    q.dongLa.forEach(d => muc('E', 'DONG:' + d.tamId, 'Tấm chưa đủ số đo (tấm ' + d.so + ')', d.text, '',
      VT.dongOpt, true, trongDs(VT.dongOpt)));

    // Vật tư
    const pieces = [], quaKho = [];
    let viTri = 0, duViTri = true, m2Keo = 0;
    q.kinh.forEach(k => {
      k.doan = 0; k.bat = '';
      if (k.loai === L.LOT) {
        for (let n = 0; n < k.sl; n++) [['N', k.R], ['N', k.R], ['D', k.C], ['D', k.C]].forEach((p, j) => {
          const pc = { kind: p[0], len: p[1], row: k.so, nhom: k.nhom, tang: k.tang, idx: n * 4 + j };
          if (pc.len > VT.kho) quaKho.push(pc); else pieces.push(pc);
          k.doan++;
        });
      } else if (k.loai === L.PHU) { k.bat = 4 * k.sl; viTri += k.bat; }
      else if (k.loai === L.TR) {
        if (!k.vai) duViTri = false;
        else { k.bat = (k.vai === 'Trán' ? (k.C <= 500 ? 2 : 4) : k.vai === 'Sườn' ? 2 : 4) * k.sl; viTri += k.bat; }
      }
      if (k.loai !== L.BO) m2Keo += k.m2;
    });
    m2Keo = tron(m2Keo);
    if (quaKho.length) {
      const ds = [...new Set(quaKho.map(p => p.len + ' mm (tấm ' + p.row + ')'))];
      chan.push({ noiDung: 'Đoạn sập dài hơn ' + VT.kho + ' mm, không cắt được từ 1 cây: ' + ds.join(', '), nguon: 'Số đo', cach: 'Kiểm tra kích thước / xử lý riêng' });
    }
    const sonNgoai = coLot && kieuSap === 'Sơn ngoài';
    if (sonNgoai && VT.chanSonNgoai)
      chan.push({ noiDung: 'MS-04: sập sơn ngoài – chưa chốt quy trình cắt phôi sơn', nguon: 'Quy tắc', cach: 'Số cây sập và bảng cắt hiện chỉ để tham khảo' });
    let phoi = null;
    if (sonNgoai) {
      phoi = chiaPhoi(pieces);
      if (phoi.quaDai.length) {
        const ds = [...new Set(phoi.quaDai.map(p => p.len + ' mm (tấm ' + p.row + ')'))];
        chan.push({ noiDung: 'Sập sơn ngoài: đoạn cần phôi dài hơn ' + VT.phoi.dai + ' mm, xưởng sơn không nhận: ' + ds.join(', '), nguon: 'Số đo', cach: 'Nối sập hoặc xử lý riêng (bỏ qua tấm / đổi màu có sẵn)' });
      }
    }

    let kep = 0, batTo = 0, batNho = 0;
    if (coPhu) {
      kep = nguyen(kepNhap); if (!(kep >= 0)) kep = null;
      batTo = batNho = null;
      if (duViTri && kep !== null) {
        const bat = viTri - kep;
        const nho = nguyen(batNhoNhap) >= 0 ? nguyen(batNhoNhap) : 0;
        if (bat < 0) chan.push({ noiDung: 'Số kẹp (' + kep + ') nhiều hơn số vị trí bát (' + viTri + ')', nguon: 'Mục xác nhận', cach: 'Sửa số kẹp' });
        else if (nho > bat) chan.push({ noiDung: 'Số bát nhỏ (' + nho + ') nhiều hơn tổng bát (' + bat + ')', nguon: 'Mục xác nhận', cach: 'Sửa số bát nhỏ' });
        else { batNho = nho; batTo = bat - nho; }
      }
    }
    const keo = m2Keo > 0 ? Math.ceil(m2Keo / VT.keoM2 - 1e-9) : 0;
    const vInox = vOpt === 'Mài góc (không V)' ? 0 : q.vInox ? q.vInox : coPhu ? null : 0;

    const items = [];
    const tieuDe = { A: 'A. Thông tin chung', B: 'B. Loại kính theo nhóm ký hiệu', C: 'C. Vai trò tấm mặt trước (bát: trán Cao ≤ 500 → 2, > 500 → 4; sườn 2)',
      D: 'D. Vật tư phát sinh trong phụ kiện / lưu ý', E: 'E. Tấm chưa đủ số đo' };
    Object.keys(sec).forEach(s => { if (sec[s].length) { items.push({ tieuDe: tieuDe[s] }); sec[s].forEach(x => items.push(x)); } });

    return { items, chan, nhom, kinh: q.kinh, pieces, quaKho, dem, m2Keo, keo, mauSap: str(mauSap), mauKeo: str(mauKeo),
      kieuSap: str(kieuSap), sonNgoai, phoi, viTri, duViTri, kep, batTo, batNho, coPhu, coLot, vInox, vSpec: q.vSpec, psDat };
  }

  // ===== 2a. VAI TRÒ TẤM MẶT TRƯỚC (câu 11) =====
  /**
   * Rộng mặt sau từ các tầng lọt khung: trong mỗi nhóm, rộng nào có ≥ 4 tấm (tính SL) là 2 cạnh trái/phải bằng nhau,
   * các rộng còn lại là mặt sau. Nhóm không có rộng nào đủ 4 tấm thì không suy được. Trả mảng rộng (mm), không trùng.
   */
  function rongMatSau(nhomRows) {
    const out = new Set();
    nhomRows.forEach(rows => {
      const dem = new Map();
      rows.forEach(k => dem.set(k.R, (dem.get(k.R) || 0) + k.sl));
      const canh = [...dem].filter(e => e[1] >= VT.vai.canhTrai).map(e => e[0]);
      if (!canh.length) return;
      dem.forEach((n, r) => { if (canh.indexOf(r) < 0) out.add(r); });
    });
    return [...out].sort((a, b) => a - b);
  }
  /** Đoán vai trò một tấm mặt trước: { vai: 'Trán'|'Sườn'|'', lyDo }. */
  function doanVai(R, Cao, sau) {
    const V = VT.vai;
    if (Cao > V.suonCao && R >= V.suonRong[0] && R <= V.suonRong[1]) return { vai: 'Sườn', lyDo: 'Sườn (rộng ' + V.suonRong.join('–') + ', cao > ' + V.suonCao + ')' };
    const gan = Cao <= V.tranCaoMax ? (sau || []).find(b => Math.abs(R - b) <= b * V.tranLech) : undefined;
    if (gan !== undefined) return { vai: 'Trán', lyDo: 'Trán (rộng ≈ mặt sau ' + gan + ')' };
    // Chỉ theo chiều cao khi tấm rộng hơn khổ sườn (tấm hẹp cao 300–1200 có thể là tấm phủ khác: để người chọn).
    if (Cao >= V.tranCao[0] && Cao <= V.tranCao[1] && R > V.suonRong[1]) return { vai: 'Trán', lyDo: 'Trán (cao ' + V.tranCao.join('–') + ', rộng > ' + V.suonRong[1] + ')' };
    return { vai: '', lyDo: '' };
  }

  // ===== 2b. PHÔI SƠN NGOÀI (câu 10) =====
  /**
   * pieces (đoạn sập thật) → { loai: [{ len: dài phôi, n, doan: [đoạn thật] }], phoi: [phôi để xếp vào cây], quaDai: [đoạn không làm phôi được], hao }.
   * Mỗi đoạn một phôi; phôi ≥ đoạn + 10 mm, làm tròn lên 10 mm, ≤ 3.000 mm. Gộp các chiều dài cần thành tối đa 5 loại sao cho
   * tổng phần cắt bỏ tại công trình ít nhất (quy hoạch động trên các chiều dài đã sắp xếp; mỗi loại = chiều dài lớn nhất của nhóm).
   */
  function chiaPhoi(pieces) {
    const P = VT.phoi, can = p => Math.ceil((p.len + P.du) / P.buoc - 1e-9) * P.buoc;
    const quaDai = pieces.filter(p => can(p) > P.dai), dung = pieces.filter(p => can(p) <= P.dai);
    const out = { loai: [], phoi: [], quaDai, hao: 0 };
    if (!dung.length) return out;
    const dem = new Map();
    dung.forEach(p => dem.set(can(p), (dem.get(can(p)) || 0) + 1));
    const v = [...dem.keys()].sort((a, b) => a - b), c = v.map(x => dem.get(x)), m = v.length, K = Math.min(P.loai, m);
    // hao(i, j): gộp v[i..j] vào phôi dài v[j]
    const hao = (i, j) => { let s = 0; for (let t = i; t <= j; t++) s += c[t] * (v[j] - v[t]); return s; };
    const INF = Infinity, f = [], tr = [];
    for (let k = 0; k <= K; k++) { f.push(new Array(m + 1).fill(INF)); tr.push(new Array(m + 1).fill(-1)); }
    f[0][0] = 0;
    for (let k = 1; k <= K; k++) for (let j = 1; j <= m; j++) for (let i = k - 1; i < j; i++) {
      if (f[k - 1][i] === INF) continue;
      const x = f[k - 1][i] + hao(i, j - 1);
      if (x < f[k][j]) { f[k][j] = x; tr[k][j] = i; }
    }
    let kBest = 1;
    for (let k = 1; k <= K; k++) if (f[k][m] < f[kBest][m]) kBest = k; // cùng hao thì ít loại hơn
    const moc = [];
    for (let k = kBest, j = m; k > 0; k--) { const i = tr[k][j]; moc.unshift([i, j - 1]); j = i; }
    const daiCua = new Map();
    moc.forEach(([i, j]) => { for (let t = i; t <= j; t++) daiCua.set(v[t], v[j]); out.loai.push({ len: v[j], n: 0, doan: [] }); });
    dung.slice().sort((a, b) => a.row - b.row || a.idx - b.idx).forEach(p => {
      const len = daiCua.get(can(p)), l = out.loai.find(x => x.len === len);
      l.n++; l.doan.push(p);
      out.phoi.push({ kind: 'P', len, row: p.row, nhom: p.nhom, tang: p.tang, idx: p.idx, that: p.len, thatKind: p.kind });
      out.hao += len - p.len;
    });
    return out;
  }
  /** Phôi dài P cắt về những đoạn nào: [{ len: phôi, n, cat: [{ kind, len, n }] }] (bảng cắt tại công trình). */
  function catPhoi(phoi) {
    return (phoi ? phoi.loai : []).map(l => {
      const m = new Map();
      l.doan.forEach(p => { const k = p.kind + ':' + p.len; if (!m.has(k)) m.set(k, { kind: p.kind, len: p.len, n: 0 }); m.get(k).n++; });
      return { len: l.len, n: l.n, cat: [...m.values()].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'N' ? -1 : 1) || b.len - a.len) };
    });
  }

  /** Các dòng tự tính của đơn vật tư (giữ nguyên vtDongDon_). need = null: chưa tính được. */
  function dongDon(kq, plan) {
    const rows = [];
    const add = (key, ten, quyCach, mau, dvt, need) => rows.push({ key, ten, quyCach, mau, dvt, need });
    add('SAP', 'Sập nhôm', 'Cây 6.000 mm, xếp cắt 5.950 mm' + (kq.sonNgoai ? ' • sơn ngoài: gửi xưởng sơn cắt phôi' : ''),
      kq.sonNgoai ? 'Chưa sơn' : kq.mauSap, 'cây', kq.coLot ? plan.bars.length : 0);
    if (kq.sonNgoai) {
      const ph = kq.phoi || { loai: [], phoi: [] };
      add('SON', 'Sơn sập (cắt phôi + sơn)', ph.phoi.length + ' phôi, ' + ph.loai.length + ' loại: ' + ph.loai.map(l => l.len + '×' + l.n).join(', ') + ' (mm × phôi)',
        kq.mauSap, 'cây', kq.coLot ? plan.bars.length : 0);
    }
    // Số chai tính từ m² đủ lẻ (kq.keo); chữ quy cách chỉ ghi 2 chữ số lẻ: 108,671188 → 108,67.
    add('KEO', 'Keo silicone', 'Định mức 5 m²/chai • ' + soVN(Math.round(kq.m2Keo * 100) / 100) + ' m²', kq.mauKeo, 'chai', kq.keo);
    add('BAT_TO', 'Bát to', kq.coPhu ? 'Phủ khung / mặt trước: ' + (kq.duViTri ? kq.viTri : '?') + ' vị trí' : 'Không có kính phủ khung', kq.mauSap, 'cái', kq.batTo);
    add('BAT_NHO', 'Bát nhỏ', 'Ø12/Ø14 theo xác nhận', kq.mauSap, 'cái', kq.batNho);
    add('KEP', 'Kẹp thay bát', 'Mỗi kẹp bớt 1 bát', kq.mauSap, 'cái', kq.kep);
    add('DINH_VI', 'Cặp định vị', 'Theo thực tế', '', 'cặp', null);
    add('V_INOX', 'V inox', kq.vSpec || 'Số cây theo phụ kiện / thợ báo', '', 'cây', kq.vInox);
    add('THANH_GIANG', 'Thanh giằng', 'Theo xác nhận', '', 'cái', null);
    kq.psDat.forEach(p => add(p.key, p.ten, p.nguon, '', /hop/.test(txt(p.ten)) ? 'đoạn' : '', p.sl === '' ? null : p.sl));
    return rows;
  }

  // ===== 3. XẾP CẮT SẬP 1 CHIỀU (giữ nguyên vtToiUuCat_) =====
  /**
   * pieces: [{kind:'N'|'D', len, row, nhom, idx}] → {bars, groups, total, lb, phac, cap}.
   * Thử FFD, BFD và xếp theo mẫu lặp; lấy phương án ít cây nhất, cùng số cây thì ít sơ đồ khác nhau nhất.
   * Kiểm tra lại: mỗi đoạn đúng 1 lần, cây ≤ cap. msMax: thời gian tối đa (ms).
   */
  // Bộ đệm sơ đồ theo các loại đoạn (dài + số lượng): đổi lựa chọn không làm đổi chiều dài đoạn (đơn giá, NCC, tồn…) thì khỏi xếp lại.
  const DEM_CAT = new Map();
  function toiUuCat(pieces, cap, msMax) {
    const total = pieces.reduce((s, p) => s + p.len, 0);
    const out = { bars: [], groups: [], total, cap, lb: Math.ceil(total / cap - 1e-9), phac: Math.ceil(total / VT.cay - 1e-9) };
    if (!pieces.length) return out;
    const map = new Map();
    pieces.forEach(p => {
      if (!(p.len > 0 && p.len <= cap)) throw new Error('Đoạn ' + p.len + ' mm không cắt được từ cây ' + cap + ' mm.');
      const k = p.kind + ':' + p.len;
      if (!map.has(k)) map.set(k, { kind: p.kind, len: p.len, list: [] });
      map.get(k).list.push(p);
    });
    const items = [...map.values()].sort((a, b) => b.len - a.len || (a.kind === b.kind ? 0 : a.kind === 'N' ? -1 : 1));
    items.forEach(it => it.list.sort((a, b) => a.row - b.row || a.idx - b.idx));
    const demand = items.map(it => it.list.length);
    const sig = b => b.slice().sort((x, y) => x - y).join(',');
    const khoaDem = cap + '|' + items.map((it, i) => it.kind + it.len + 'x' + demand[i]).join(',');
    let best = DEM_CAT.get(khoaDem);
    if (!best) {
      const het = Date.now() + (msMax || VT.thoiGianToiUu), han = { het, con: VT.khoiLuongToiUu };
      const cands = [xepLan(items, demand, cap, false), xepLan(items, demand, cap, true)];
      for (const T of [-1, 0, 25, 50, 100, 200, 350, 600, 1000]) {
        if (Date.now() > het || han.con <= 0) break;
        const r = xepMau(items, demand, cap, T, han);
        if (r) cands.push(r);
      }
      const diem = bars => bars.length * 1e6 + new Set(bars.map(sig)).size;
      best = cands.reduce((a, b) => diem(b) < diem(a) ? b : a);
      if (DEM_CAT.size >= 20) DEM_CAT.delete(DEM_CAT.keys().next().value);
      DEM_CAT.set(khoaDem, best);
    }

    // Gom nhóm cây cùng sơ đồ, đánh số cây liên tục, gán đoạn thật (theo thứ tự tấm).
    const gmap = new Map();
    best.forEach(b => { const s = sig(b); if (!gmap.has(s)) gmap.set(s, { idx: b.slice().sort((x, y) => x - y), n: 0 }); gmap.get(s).n++; });
    const groups = [...gmap.values()].sort((a, b) => b.n - a.n || a.idx.join(',').localeCompare(b.idx.join(',')));
    const ptr = items.map(() => 0);
    const thuTu = (a, b) => (a.kind === b.kind ? 0 : a.kind === 'N' ? -1 : 1) || b.len - a.len;
    let so = 1;
    groups.forEach((g, gi) => {
      g.ten = 'G' + (gi + 1 < 10 ? '0' : '') + (gi + 1);
      g.tu = so; g.bars = [];
      for (let n = 0; n < g.n; n++) {
        const bar = g.idx.map(i => items[i].list[ptr[i]++]).sort(thuTu);
        g.bars.push({ so: so++, pieces: bar });
      }
      g.den = so - 1;
      g.mau = g.bars[0].pieces.map(p => ({ kind: p.kind, len: p.len }));
      g.dung = g.mau.reduce((s, p) => s + p.len, 0);
      g.du = cap - g.dung;
      delete g.idx;
    });
    const used = new Set();
    groups.forEach(g => g.bars.forEach(b => {
      const s = b.pieces.reduce((t, p) => { if (!p || used.has(p)) throw new Error('Lỗi xếp cắt: đoạn bị trùng/thiếu.'); used.add(p); return t + p.len; }, 0);
      if (s > cap) throw new Error('Lỗi xếp cắt: cây ' + b.so + ' dài ' + s + ' > ' + cap + ' mm.');
    }));
    if (used.size !== pieces.length) throw new Error('Lỗi xếp cắt: thiếu đoạn (' + used.size + '/' + pieces.length + ').');
    out.groups = groups;
    out.bars = [].concat(...groups.map(g => g.bars));
    return out;
  }
  /** FFD (bestFit=false) hoặc BFD; trả mảng cây, mỗi cây là mảng chỉ số loại đoạn. */
  function xepLan(items, demand, cap, bestFit) {
    const bins = [];
    items.forEach((it, i) => {
      for (let n = 0; n < demand[i]; n++) {
        let k = -1, du = Infinity;
        for (let j = 0; j < bins.length; j++) {
          const r = cap - bins[j].used - it.len;
          if (r < 0) continue;
          if (!bestFit) { k = j; break; }
          if (r < du) { du = r; k = j; }
        }
        if (k < 0) bins.push({ used: it.len, idx: [i] }); else { bins[k].used += it.len; bins[k].idx.push(i); }
      }
    });
    return bins.map(b => b.idx);
  }
  /**
   * Xếp theo mẫu lặp (vtXepMau_). han = { het, con }: hết khối lượng tìm (con) hoặc quá giờ (het) giữa chừng thì bỏ phương án này
   * (V3 thêm, để trình duyệt không treo với công trình có nhiều kích thước khác nhau).
   */
  function xepMau(items, demand, cap, T, han) {
    const rem = demand.slice(), bars = [];
    for (let guard = 0; rem.some(x => x > 0); guard++) {
      if (guard > 5000 || (han && (han.con <= 0 || Date.now() > han.het))) return null;
      const pats = lietKeMau(items, rem, cap, 6000, 200000, han);
      if (!pats.length) return null;
      let best = null, bk = null;
      pats.forEach(p => {
        let n = Infinity;
        p.c.forEach((k, i) => { if (k) n = Math.min(n, Math.floor(rem[i] / k)); });
        const ok = T >= 0 && cap - p.used <= T;
        const key = T < 0 ? [p.used, n] : [ok ? 1 : 0, ok ? n : p.used, ok ? p.used : n];
        if (!bk || key.some((v, j) => key.slice(0, j).every((w, m) => w === bk[m]) && v > bk[j])) { bk = key; best = { p, n }; }
      });
      const idx = [];
      best.p.c.forEach((k, i) => { for (let m = 0; m < k; m++) idx.push(i); rem[i] -= k * best.n; });
      for (let m = 0; m < best.n; m++) bars.push(idx.slice());
    }
    return bars;
  }
  /** Liệt kê mẫu cắt đầy theo số đoạn còn lại (DFS, đoạn dài trước; có giới hạn). */
  function lietKeMau(items, rem, cap, maxOut, maxNode, han) {
    const out = [], c = items.map(() => 0);
    const con = items.map((_, i) => i).filter(i => rem[i] > 0);
    if (!con.length) return out;
    const minLen = Math.min(...con.map(i => items[i].len));
    let node = 0;
    const day = used => cap - used < minLen || con.every(i => rem[i] - c[i] <= 0 || items[i].len > cap - used);
    (function dfs(j, used) {
      if (out.length >= maxOut || ++node > maxNode) return;
      if (j === con.length) { if (used > 0 && day(used)) out.push({ c: c.slice(), used }); return; }
      const i = con[j], kMax = Math.min(rem[i], Math.floor((cap - used) / items[i].len));
      for (let k = kMax; k >= 0; k--) { c[i] = k; dfs(j + 1, used + k * items[i].len); }
      c[i] = 0;
    })(0, 0);
    if (han) han.con -= Math.min(node, maxNode);
    return out;
  }

  // ===== 4. LỰA CHỌN VÀ ĐƠN LƯU Ở BẢNG VatTu =====
  /*
   * vt = { xacNhan: { khóa mục: giá trị }, don: { dau: { ngay, phuTrach, ncc, ghiChu },
   *        dong: { khóa dòng tự tính: { ton, dat, gia, ncc } }, them: [{ id, ten, quyCach, mau, dvt, can, ton, dat, gia, ncc }] } }
   * Thao tác (giống số đo: áp lên bản mới nhất trong khóa, "goc" = giá trị lúc người này bắt đầu sửa):
   *   { loai: 'xn', khoa, giaTri, goc }                    xác nhận một mục ('' = bỏ chọn, dùng đề xuất)
   *   { loai: 'dau', truong, giaTri, goc }                 ngày đặt, người phụ trách, nhà cung cấp, ghi chú
   *   { loai: 'dong', khoa, truong, giaTri, goc }          tồn / SL đặt / đơn giá / NCC của dòng tự tính
   *   { loai: 'themDong', sau, dong }  { loai: 'suaThem', id, truong, giaTri, goc }  { loai: 'xoaThem', id }
   */
  const DAU = ['ngay', 'phuTrach', 'ncc', 'ghiChu'];
  const O_DONG = ['ton', 'dat', 'gia', 'ncc'];
  const O_THEM = ['ten', 'quyCach', 'mau', 'dvt', 'can', 'ton', 'dat', 'gia', 'ncc'];
  const O_SO = ['ton', 'dat', 'gia', 'can'];
  const DAI = { ten: 120, quyCach: 200, mau: 40, dvt: 20, ncc: 120, phuTrach: 60, ghiChu: 500 };
  const KHOA_DONG = /^(SAP|SON|KEO|BAT_TO|BAT_NHO|KEP|DINH_VI|V_INOX|THANH_GIANG|EXTRA:.{1,200})$/;

  function rongVT() { return { xacNhan: {}, don: { dau: {}, dong: {}, them: [] } }; }
  function chuanVT(x) {
    const o = x && typeof x === 'object' && !x._loiJson ? x : {};
    const d = o.don && typeof o.don === 'object' ? o.don : {};
    return { xacNhan: o.xacNhan && typeof o.xacNhan === 'object' ? o.xacNhan : {},
      don: { dau: d.dau && typeof d.dau === 'object' ? d.dau : {}, dong: d.dong && typeof d.dong === 'object' ? d.dong : {}, them: Array.isArray(d.them) ? d.them : [] } };
  }
  // Giá trị một ô: số (tồn, SL, giá) đọc như người gõ ("85.000", "2tr"); số sai → null (bỏ qua thao tác); trống → ''.
  function giaTriO(truong, v) {
    if (v === null || v === undefined || (typeof v === 'string' && !v.trim())) return '';
    if (O_SO.indexOf(truong) >= 0) {
      const n = truong === 'gia' ? DomCongNo.docTien(v) : typeof v === 'number' ? v : C().so(v);
      return n !== null && isFinite(n) && n >= 0 ? n : null;
    }
    if (truong === 'ngay') return C().isoNgay(v) || null;
    const s = String(v).replace(/\r/g, '');
    return (truong === 'ghiChu' ? s : s.replace(/\s+/g, ' ')).trim().slice(0, DAI[truong] || 200);
  }
  function giaTriXN(khoa, v) {
    const s = str(v);
    if (!s) return '';
    if (LA_SO_MUC.test(khoa)) { const n = nguyen(s); return n >= 0 ? n : s.slice(0, 20); } // sai thì giữ chữ: tinh() báo "SAI"
    return s.slice(0, 200);
  }
  const giong = (a, b) => String(a === null || a === undefined ? '' : a) === String(b === null || b === undefined ? '' : b);
  const idSach = v => String(v || '').replace(/[^\w\-]/g, '').slice(0, 24);
  function sachThem(d) {
    const o = { id: idSach(d && d.id) || C().idNgan() };
    O_THEM.forEach(k => { const v = giaTriO(k, d ? d[k] : ''); if (v !== '' && v !== null) o[k] = v; });
    return o;
  }

  /** Áp thao tác. Trả { vt, xungDot: [{truong/khoa, cuaBan, hienTai, moTa}], loi: [câu], daAp }. */
  function apDung(vtVao, ops) {
    const vt = JSON.parse(JSON.stringify(chuanVT(vtVao)));
    const xungDot = [], loi = [];
    let daAp = 0;
    // Sửa một ô của obj; ô người khác vừa đổi (khác goc và khác giá trị mới) → không ghi.
    function ghi(obj, k, moi, op, moTa) {
      const cu = obj[k];
      if (giong(cu, moi)) return false;
      if (op && Object.prototype.hasOwnProperty.call(op, 'goc') && !giong(cu, op.goc)) {
        xungDot.push(Object.assign({ cuaBan: moi, hienTai: cu === undefined ? '' : cu }, moTa)); return false;
      }
      if (moi === '') delete obj[k]; else obj[k] = moi;
      return true;
    }
    (ops || []).forEach(op => {
      if (!op || typeof op !== 'object') return;
      switch (op.loai) {
        case 'xn': {
          const k = String(op.khoa || '');
          if (!KHOA_MUC.test(k) || k.length > 200) { loi.push('Mục xác nhận không hợp lệ: ' + k.slice(0, 40)); return; }
          if (ghi(vt.xacNhan, k, giaTriXN(k, op.giaTri), op.goc === undefined ? undefined : { goc: giaTriXN(k, op.goc) }, { khoa: k, moTa: 'Mục xác nhận' })) daAp++;
          return;
        }
        case 'dau': {
          if (DAU.indexOf(op.truong) < 0) return;
          const v = giaTriO(op.truong, op.giaTri);
          if (v === null) { loi.push('Ngày đặt không hợp lệ.'); return; }
          if (ghi(vt.don.dau, op.truong, v, op.goc === undefined ? undefined : { goc: giaTriO(op.truong, op.goc) }, { truong: op.truong })) daAp++;
          return;
        }
        case 'dong': {
          const k = String(op.khoa || '');
          if (!KHOA_DONG.test(k) || O_DONG.indexOf(op.truong) < 0) { loi.push('Dòng đơn không hợp lệ: ' + k.slice(0, 40)); return; }
          const v = giaTriO(op.truong, op.giaTri);
          if (v === null) { loi.push('Số không hợp lệ ở cột ' + op.truong + '.'); return; }
          const d = Object.assign({}, vt.don.dong[k] || {});
          if (ghi(d, op.truong, v, op.goc === undefined ? undefined : { goc: giaTriO(op.truong, op.goc) }, { khoa: k, truong: op.truong })) daAp++;
          if (Object.keys(d).length) vt.don.dong[k] = d; else delete vt.don.dong[k];
          return;
        }
        case 'themDong': {
          const d = sachThem(op.dong);
          if (vt.don.them.some(x => x.id === d.id)) return; // gửi lại: đã có
          if (vt.don.them.length >= 100) { loi.push('Đơn tối đa 100 dòng tự thêm.'); return; }
          const i = op.sau ? vt.don.them.findIndex(x => x.id === op.sau) : -1;
          if (op.sau === '^') vt.don.them.unshift(d); else if (i >= 0) vt.don.them.splice(i + 1, 0, d); else vt.don.them.push(d);
          daAp++; return;
        }
        case 'suaThem': {
          const d = vt.don.them.find(x => x.id === op.id);
          if (!d) { xungDot.push({ id: op.id, moTa: 'Dòng này vừa bị người khác xóa.' }); return; }
          if (O_THEM.indexOf(op.truong) < 0) return;
          const v = giaTriO(op.truong, op.giaTri);
          if (v === null) { loi.push('Số không hợp lệ ở cột ' + op.truong + '.'); return; }
          if (ghi(d, op.truong, v, op.goc === undefined ? undefined : { goc: giaTriO(op.truong, op.goc) }, { id: op.id, truong: op.truong })) daAp++;
          return;
        }
        case 'xoaThem': { const i = vt.don.them.findIndex(x => x.id === op.id); if (i >= 0) { vt.don.them.splice(i, 1); daAp++; } return; }
        default: return;
      }
    });
    return { vt, xungDot, loi, daAp };
  }
  /** Thao tác ngược để Hoàn tác (tính trên bản TRƯỚC khi áp op). */
  function nguoc(vtVao, op) {
    const vt = chuanVT(vtVao);
    switch (op.loai) {
      case 'xn': return [{ loai: 'xn', khoa: op.khoa, giaTri: vt.xacNhan[op.khoa] === undefined ? '' : vt.xacNhan[op.khoa], goc: giaTriXN(op.khoa, op.giaTri) }];
      case 'dau': return [{ loai: 'dau', truong: op.truong, giaTri: vt.don.dau[op.truong] === undefined ? '' : vt.don.dau[op.truong], goc: giaTriO(op.truong, op.giaTri) }];
      case 'dong': { const d = vt.don.dong[op.khoa] || {}; return [{ loai: 'dong', khoa: op.khoa, truong: op.truong, giaTri: d[op.truong] === undefined ? '' : d[op.truong], goc: giaTriO(op.truong, op.giaTri) }]; }
      case 'themDong': return [{ loai: 'xoaThem', id: sachThem(op.dong).id }];
      case 'xoaThem': { const i = vt.don.them.findIndex(x => x.id === op.id); return i >= 0 ? [{ loai: 'themDong', sau: i ? vt.don.them[i - 1].id : '^', dong: vt.don.them[i] }] : []; }
      case 'suaThem': { const d = vt.don.them.find(x => x.id === op.id); return d ? [{ loai: 'suaThem', id: op.id, truong: op.truong, giaTri: d[op.truong] === undefined ? '' : d[op.truong], goc: giaTriO(op.truong, op.giaTri) }] : []; }
      default: return [];
    }
  }

  // ===== 5. ĐƠN VẬT TƯ (thay vtGhiDon_): dòng tự tính + số sửa tay + dòng tự thêm =====
  function soHoacNull(v) { const n = typeof v === 'number' ? v : num(v); return isFinite(n) ? n : null; }
  /**
   * Giá / nhà cung cấp mặc định (danh mục "Vật tư" ở Cài đặt, câu 12): ds = [{ ma, ten, giaMacDinh, nhaCungCap, an }].
   * Dòng tự tính khớp theo mã (SAP, KEO…); dòng phát sinh và dòng tự thêm khớp theo tên. Trả hàm (key, ten) → { gia, ncc } | null.
   */
  const MA_DON = ['SAP', 'SON', 'KEO', 'BAT_TO', 'BAT_NHO', 'KEP', 'DINH_VI', 'V_INOX', 'THANH_GIANG'];
  function timMacDinh(ds) {
    const theoMa = new Map(), theoTen = new Map();
    (ds || []).filter(x => x && !x.an).forEach(x => { if (MA_DON.indexOf(x.ma) >= 0) theoMa.set(x.ma, x); if (str(x.ten)) theoTen.set(txt(x.ten), x); });
    return (key, ten) => {
      const x = theoMa.get(key) || theoTen.get(txt(ten));
      if (!x) return null;
      const gia = soHoacNull(x.giaMacDinh);
      return { gia: gia !== null && gia >= 0 ? gia : null, ncc: str(x.nhaCungCap) };
    };
  }
  function don(lines, dvVao, macDinhDs) {
    const dv = chuanVT({ don: dvVao }).don, out = [], md = timMacDinh(macDinhDs);
    // Ô sửa tay thắng; trống thì theo mặc định (đánh dấu giaMD / nccMD để màn hình hiện chữ xám).
    const giaNcc = (o, key, ten) => {
      const m = md(key, ten) || {}, g = soHoacNull(o.gia), coGia = o.gia !== undefined && str(o.gia) !== '' && g !== null;
      return { gia: coGia ? g : m.gia === undefined ? null : m.gia, giaMD: !coGia && m.gia !== null && m.gia !== undefined,
        ncc: str(o.ncc) || m.ncc || '', nccMD: !str(o.ncc) && !!m.ncc };
    };
    lines.forEach(x => {
      const p = dv.dong[x.key] || {};
      const ton = soHoacNull(p.ton);
      const tu = x.need === null || x.need === undefined ? null : Math.max(0, x.need - (ton > 0 ? ton : 0));
      const suaTay = p.dat !== undefined && str(p.dat) !== '';
      const dat = suaTay ? soHoacNull(p.dat) : tu, g = giaNcc(p, x.key, x.ten);
      out.push({ key: x.key, ten: x.ten, quyCach: x.quyCach, mau: x.mau, dvt: x.dvt, can: x.need === undefined ? null : x.need, ton, tuTinh: tu, dat, suaTay,
        gia: g.gia, giaMD: g.giaMD, tien: dat !== null && g.gia !== null ? Math.round(dat * g.gia) : null, ncc: g.ncc, nccMD: g.nccMD, tay: false });
    });
    dv.them.forEach(t => {
      const dat = soHoacNull(t.dat), g = giaNcc(t, '', t.ten);
      out.push({ key: 'THEM:' + t.id, id: t.id, ten: str(t.ten), quyCach: str(t.quyCach), mau: str(t.mau), dvt: str(t.dvt), can: soHoacNull(t.can), ton: soHoacNull(t.ton),
        tuTinh: null, dat, suaTay: false, gia: g.gia, giaMD: g.giaMD, tien: dat !== null && g.gia !== null ? Math.round(dat * g.gia) : null, ncc: g.ncc, nccMD: g.nccMD, tay: true });
    });
    const coTien = out.filter(d => d.tien !== null);
    return { dong: out, tong: coTien.length ? coTien.reduce((s, d) => s + d.tien, 0) : null, thieuGia: out.filter(d => d.dat > 0 && d.gia === null).length, dau: dv.dau };
  }

  // ===== 6. MỘT LẦN TÍNH ĐỦ (trình duyệt và máy chủ dùng chung) =====
  /**
   * o = { congTrinh, soDo, truMacDinh, vt (xacNhan + don), msMax, vatTuMD (danh mục Vật tư: giá + NCC mặc định) }.
   * Trả { q, kq, plan, don, chinhThuc, tom } — tom: số tổng gọn (tấm, m², cây, keo, …) để hiện ô số và so với lần chốt.
   */
  function tatCa(o) {
    const vt = chuanVT(o.vt);
    const q = docDuLieu(o), kq = tinh(q, vt.xacNhan);
    // Sơn ngoài: xếp PHÔI (đã cộng dư) vào cây; màu có sẵn: xếp đoạn thật.
    const plan = toiUuCat(kq.sonNgoai && kq.phoi ? kq.phoi.phoi : kq.pieces, VT.kho, o.msMax || VT.thoiGianToiUu);
    const d = don(dongDon(kq, plan), vt.don, o.vatTuMD), dm = kq.dem;
    const tom = { tam: kq.kinh.reduce((s, k) => s + k.sl, 0), m2: q.congM2, lot: dm.lot, tr: dm.tr, phu: dm.phu, hem: dm.hem, bo: dm.bo, chua: dm.chua,
      doan: kq.pieces.length, mm: plan.total, cay: kq.coLot ? plan.bars.length : 0, toiThieu: plan.lb, phac: plan.phac, nhomCat: plan.groups.length,
      keo: kq.keo, m2Keo: kq.m2Keo, batTo: kq.batTo, batNho: kq.batNho, kep: kq.kep, vInox: kq.vInox, viTri: kq.viTri };
    if (kq.sonNgoai && kq.phoi) Object.assign(tom, { phoi: kq.phoi.phoi.length, loaiPhoi: kq.phoi.loai.length, haoPhoi: kq.phoi.hao });
    return { q, kq, plan, don: d, chinhThuc: !kq.chan.length, tom };
  }
  const nhanDoan = p => (p.kind === 'N' ? 'N ' : p.kind === 'P' ? 'P ' : 'D ') + p.len;
  // Tầng của các đoạn trên một cây (theo thứ tự cắt, không lặp), vd "T1, T2" — cột Tầng cạnh cột Nhóm như file cũ.
  const tangCay = b => [...new Set(b.pieces.map(p => str(p.tang)).filter(Boolean))].join(', ');
  // "Cắt hết từng loại số đo": mỗi số đo nằm ở nhóm nào.
  function loaiDoan(plan) {
    const loai = new Map();
    plan.groups.forEach(g => g.mau.forEach(p => {
      const k = p.kind + ':' + p.len;
      if (!loai.has(k)) loai.set(k, { kind: p.kind, len: p.len, n: 0, o: new Map() });
      const x = loai.get(k); x.n += g.n; x.o.set(g.ten, (x.o.get(g.ten) || 0) + g.n);
    }));
    return [...loai.values()].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'N' ? -1 : 1) || b.len - a.len)
      .map(x => ({ kind: x.kind, len: x.len, n: x.n, nhom: [...x.o].map(e => e[0] + ': ' + e[1]).join(' • ') }));
  }
  /**
   * Bản tóm tắt lưu lúc chốt (cột ketQua) — đủ để in lại đơn và bảng nhóm cắt y như lúc chốt, và so khác biệt về sau.
   * Chi tiết từng cây (đoạn → tấm) không lưu: tính lại từ số đo khi cần.
   */
  function tomTat(r, them) {
    const kq = r.kq;
    return Object.assign({
      phienBan: 1, chinhThuc: r.chinhThuc, sonNgoai: kq.sonNgoai, mauSap: kq.mauSap, mauKeo: kq.mauKeo, khach: r.q.khach, diaChi: r.q.diaChi,
      tong: r.tom,
      chanDs: kq.chan.map(f => ({ noiDung: f.noiDung, nguon: f.nguon, cach: f.cach })),
      muc: kq.items.filter(it => !it.tieuDe).map(it => ({ key: it.key, ten: it.ten, dung: str(it.dung), tt: it.tt })),
      don: r.don.dong.slice(0, 150).map(d => ({ key: d.key, ten: d.ten, quyCach: d.quyCach, mau: d.mau, dvt: d.dvt, can: d.can, ton: d.ton, dat: d.dat, gia: d.gia, tien: d.tien, ncc: d.ncc, tay: d.tay })),
      dau: r.don.dau, tongTien: r.don.tong,
      cat: r.plan.groups.slice(0, 120).map(g => ({ ten: g.ten, tu: g.tu, den: g.den, n: g.n, mau: g.mau.map(nhanDoan).join(' → '), dung: g.dung, du: g.du })),
      loaiDoan: loaiDoan(r.plan),
      catPhoi: kq.sonNgoai ? catPhoi(kq.phoi) : undefined
    }, them || {});
  }
  /**
   * Vật tư lưu trong bản số đo gốc khi xác nhận (15/12/2026: thợ xác nhận cả số đo lẫn vật tư). Như tomTat nhưng KHÔNG có giá
   * (thợ đọc được bản số đo gốc) và gọn hơn để ảnh chụp không quá dài: bỏ mục xác nhận, chỉ giữ dòng đơn có SL đặt.
   * So với số đang tính: soSanh(vt, r, { khongGia: true }).
   */
  function banXacNhan(r, them) {
    const t = tomTat(r, them);
    delete t.muc; delete t.tongTien; delete t.phienBan;
    t.don = t.don.filter(d => d.dat > 0 || (d.tay && d.ten))
      .map(d => ({ key: d.key, ten: d.ten, quyCach: d.quyCach, mau: d.mau, dvt: d.dvt, can: d.can, ton: d.ton, dat: d.dat, ncc: d.ncc, tay: d.tay }));
    t.soChan = t.chanDs.length; t.chanDs = t.chanDs.slice(0, 20);
    return t;
  }
  /** Khác biệt giữa bản đã chốt (tomTat) và kết quả đang tính. Trả [câu]; rỗng = không khác. o.khongGia: bỏ qua đơn giá (bản xác nhận không có giá). */
  function soSanh(cu, r, o) {
    if (!cu) return [];
    const out = [], moi = r.tom, a = cu.tong || {};
    const so = (ten, x, y, dv) => { if (!giong(x, y)) out.push(ten + ': ' + (x === null || x === undefined ? '—' : x) + ' → ' + (y === null || y === undefined ? '—' : y) + (dv ? ' ' + dv : '')); };
    so('Số tấm', a.tam, moi.tam); so('Cây sập', a.cay, moi.cay); so('Keo', a.keo, moi.keo, 'chai');
    if (a.phoi !== undefined || moi.phoi !== undefined) so('Phôi sơn', a.phoi, moi.phoi);
    so('Bát to', a.batTo, moi.batTo); so('Bát nhỏ', a.batNho, moi.batNho); so('Kẹp', a.kep, moi.kep); so('V inox', a.vInox, moi.vInox, 'cây');
    const mCu = new Map((cu.don || []).map(d => [d.key, d]));
    r.don.dong.forEach(d => {
      const x = mCu.get(d.key);
      if (!x) { if (d.dat) out.push('Thêm dòng ' + d.ten + ' (' + d.dat + ' ' + (d.dvt || '') + ')'); return; }
      // Dòng chính (sập, keo, bát…): số tự tính đổi thì đã báo ở trên; chỉ báo SL đặt khi số tự tính giữ nguyên (sửa tay, đổi tồn).
      const chinh = ['SAP', 'KEO', 'BAT_TO', 'BAT_NHO', 'KEP', 'V_INOX'].indexOf(d.key) >= 0;
      if ((!chinh || giong(x.can, d.can)) && !giong(x.dat, d.dat)) out.push(d.ten + ': SL đặt ' + (x.dat === null ? '—' : x.dat) + ' → ' + (d.dat === null ? '—' : d.dat));
      else if (!(o && o.khongGia) && !giong(x.gia, d.gia)) out.push(d.ten + ': đơn giá ' + (x.gia === null ? '—' : x.gia) + ' → ' + (d.gia === null ? '—' : d.gia));
      mCu.delete(d.key);
    });
    mCu.forEach(x => out.push('Bỏ dòng ' + x.ten));
    if (!!cu.chinhThuc !== !!r.chinhThuc) out.push(r.chinhThuc ? 'Đã đủ xác nhận (trước là dự thảo)' : 'Còn mục chặn (trước là đủ dữ liệu)');
    return out;
  }

  return { VT, KHOA_MUC, KHOA_DONG, LA_SO_MUC, DAU, O_DONG, O_THEM, MA_DON, str, txt, num, nguyen, soVN, docDuLieu, deXuatLoai, mauTu, kieuSapTu, tinh, dongDon,
    rongMatSau, doanVai, chiaPhoi, catPhoi, timMacDinh, toiUuCat, rongVT, chuanVT, giaTriO, giaTriXN, apDung, nguoc, don, tatCa, nhanDoan, tangCay, loaiDoan, tomTat, banXacNhan, soSanh };
})();
