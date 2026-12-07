/**
 * [TKLoi] VatTu.gs – TÍNH VẬT TƯ & BẢNG CẮT SẬP cho file khách | bản 05-12-2026, chuyển vào thư viện 07-12-2026
 * Dựa trên đặc tả MS-1.1 (src-v2/tai-lieu/2-vat-tu/ban_giao_ky_thuat_tinh_toi_uu_vat_tu.txt).
 *
 * Một bộ tính dùng chung cho ba cửa (cùng kết quả):
 *   - Web App: mục Vật tư trong trang khách → nút "Tính vật tư" (xác nhận các mục ngay trên web).
 *   - Máy tính: menu QUẢN LÝ ĐẶT KÍNH → Tính vật tư (vỏ file-mau/VatTu.gs gọi TKLoi.tinhVatTu).
 *   - Điện thoại: tab Thao tác điện thoại → B2 chọn "Tính vật tư" → tích B6 (LoiDienThoai.gs).
 * Hàm công khai: tinhVatTu(ss, tuyChon), docVatTu(ss). Người gọi tự giữ khóa file (khoaFile / khoaMenu).
 * Lệnh làm:
 *   1. CHỈ ĐỌC "Bảng Chốt Báo Giá Khách Hàng" từ hàng 13 đến dòng TỔNG (không ghi gì vào báo giá).
 *   2. Ghi lại 3 sheet (tự tạo nếu file chưa có):
 *      - Kiểm Tra Vật Tư: mục cần người xác nhận (cột E nền xanh), các cờ chặn, dữ liệu đã đọc.
 *      - Đơn Đặt Vật Tư : đơn sửa được (tồn, SL đặt, đơn giá, nhà cung cấp, dòng tự thêm);
 *                         tính lại vẫn giữ các số đã sửa tay.
 *      - Cắt Sập        : nhóm cây cùng sơ đồ, cắt hết từng loại số đo, chi tiết từng cây.
 *   Còn mục chặn → đơn ghi DỰ THẢO, không đặt hàng chính thức.
 *   3. Lưu bản tóm tắt (JSON) vào bộ nhớ trong file (sheet ẩn __QLDK_BO_NHO__, khóa TKVT_KET_QUA) để Web
 *      hiện kết quả lần tính gần nhất mà không phải tính lại.
 * Gửi Telegram: dùng Xuất file của Web App (đã liệt kê mọi sheet đang hiện của file khách).
 * Không đụng 5 sheet đồng bộ hàng và hàng 1–12 Bảng Số Liệu Gốc.
 *
 * Quy tắc (MS-1.1):
 *  - Kích thước lấy đúng Rộng/Cao/m² trên báo giá (không trừ 15 mm).
 *  - Loại kính theo nhóm ký hiệu cột B: Tr… = mặt trước phủ khung (thắng mọi dấu hiệu khác, MS-01);
 *    "phủ bì"/"phủ khung" = phủ khung; T… = phủ khung nếu hàng 8/10 ghi phủ khung 3 mặt (thắng hèm, MS-01),
 *    hèm âm nếu ghi Hèm âm/Khung Hèm, còn lại lọt khung. Ký hiệu lạ (M…) → chờ người chọn.
 *  - Lọt khung: 4 đoạn sập liền {Rộng, Rộng, Cao, Cao} × SL; không nối đoạn.
 *  - Sập: cây 6.000 mm, xếp cắt theo 5.950 mm (chừa 50 mm/cây, MS-03); chỉ báo phần dư (MS-05).
 *  - Bát: phủ khung 4 vị trí/tấm; mặt trước theo vai trò: trán Cao ≤ 500 → 2, > 500 → 4 (MS-02), sườn 2.
 *    Mỗi kẹp thay 1 bát. Hèm âm, lọt khung: không bát.
 *  - Keo: mọi tấm kính (trừ nhóm chọn "Bỏ qua"), CEILING(m² / 5).
 *  - V inox: đúng số cây trên báo giá; chọn "Mài góc" thì không đặt.
 *  - Sơn ngoài: chặn đơn chính thức tới khi chốt quy trình phôi sơn (MS-04, VT.chanSonNgoai).
 */
const VT = Object.freeze({
  baoGia: 'Bảng Chốt Báo Giá Khách Hàng',
  shKiemTra: 'Kiểm Tra Vật Tư',
  shDon: 'Đơn Đặt Vật Tư',
  shCat: 'Cắt Sập',
  dongDau: 13,
  cay: 6000, duPhong: 50, kho: 5950, keoM2: 5,
  chanSonNgoai: true,        // MS-04: đổi thành false khi đã chốt quy trình phôi sơn ngoài
  thoiGianToiUu: 4000,       // ms tối đa cho phần xếp cắt
  loai: Object.freeze({LOT: 'Lọt khung', TR: 'Mặt trước (Tr)', PHU: 'Phủ khung', HEM: 'Hèm âm', BO: 'Bỏ qua (không tính vật tư)'}),
  vaiTro: ['Trán', 'Sườn', 'Tấm phủ (4 bát)'],
  mau: ['Ghi', 'Ghi bạc', 'Cà phê', 'Trắng', 'Đen'],
  kieuSap: ['Màu có sẵn', 'Sơn ngoài'],
  vOpt: ['V inox', 'Mài góc (không V)'],
  psOpt: ['Đặt theo báo giá', 'Không đặt'],
  dongOpt: ['Bỏ qua dòng này'],
  // màu
  cDam: '#15354A', cMuc: '#DCECF2', cNhap: '#E5F1FA', cDo: '#FDECEC', cChuDo: '#B91C1C',
  cXanh: '#E7F6EC', cChuXanh: '#166534', cXam: '#6B7280', cTrang: '#FFFFFF', cChu: '#1F2937',
  cNgang: '#D5EAF8', cDoc: '#DDF3E2'
});

// ===== 1. LỆNH =====
const VT_KHOA_KQ = 'TKVT_KET_QUA'; // khóa bộ nhớ trong file (boNho_) giữ bản tóm tắt lần tính gần nhất
const VT_PHIEN_BAN = 1;            // đổi khi đổi cấu trúc bản tóm tắt

/**
 * [TKLoi] Tính vật tư cho file ss. Người gọi giữ khóa file.
 * tuyChon.xacNhan: {khóa mục: giá trị} người dùng chọn trên Web ('' = bỏ chọn, dùng đề xuất);
 * tuyChon.cu: {khóa mục: giá trị lúc Web mở} – lệch với cột E hiện tại → XUNG ĐỘT, không ghi gì.
 * Trả bản tóm tắt (xem vtTomTat_), có thêm .thongBao, .chan (số mục chặn), .sheet (tên sheet nên mở).
 */
function tinhVatTu(ss, tuyChon) { return vtChay_(ss, tuyChon); }
/** [TKLoi] Bản tóm tắt lần tính gần nhất (null nếu file chưa tính bằng bản thư viện). Chỉ đọc. */
function docVatTu(ss) {
  const s = boNho_(ss).getProperty(VT_KHOA_KQ);
  if (!s) return null;
  try { const x = JSON.parse(s); return x && x.phienBan === VT_PHIEN_BAN ? x : null; } catch (e) { return null; }
}

/** Dùng chung cho Web, menu và điện thoại. */
function vtChay_(ss, tuyChon) {
  tuyChon = tuyChon || {};
  const q = vtDocBaoGia_(ss);
  const shK = vtSheet_(ss, VT.shKiemTra), shD = vtSheet_(ss, VT.shDon), shC = vtSheet_(ss, VT.shCat);
  const inp = vtGopXacNhan_(vtDocXacNhan_(shK), tuyChon.xacNhan, tuyChon.cu);
  const kq = vtTinh_(q, inp);
  const plan = vtToiUuCat_(kq.pieces, VT.kho, VT.thoiGianToiUu);
  const luc = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'dd/MM/yyyy HH:mm');
  const lines = vtDongDon_(kq, plan);
  vtGhiKiemTra_(shK, q, kq, luc);
  const don = vtGhiDon_(shD, q, kq, lines, vtDocDon_(shD), luc);
  vtGhiCat_(shC, q, kq, plan, luc);
  const n = kq.chan.length;
  const tom = kq.kinh.reduce((s, k) => s + k.sl, 0) + ' tấm • ' + (kq.dem.lot ? plan.bars.length + ' cây sập • ' : '') + kq.keo + ' chai keo';
  const thongBao = (n ? 'DỰ THẢO – còn ' + n + ' mục chặn, xem ' + VT.shKiemTra + '. ' : 'Đã tính vật tư. ') + tom;
  const out = vtTomTat_(q, kq, plan, don, luc, thongBao, {kiemTra: shK.getSheetId(), don: shD.getSheetId(), cat: shC.getSheetId()});
  try { boNho_(ss).setProperty(VT_KHOA_KQ, JSON.stringify(out)); }
  catch (e) { console.warn('Không lưu được bản tóm tắt vật tư: ' + e.message); } // sheet đã ghi xong; chỉ Web thiếu bản xem nhanh
  return Object.assign({}, out, {chan: n, sheet: n ? VT.shKiemTra : VT.shDon});
}

/**
 * Gộp lựa chọn từ Web vào cột E đã đọc. Chỉ nhận khóa đúng dạng; số kẹp/bát nhỏ đổi thành số.
 * Kiểm tra chống ghi đè: giá trị lúc Web mở (cu) phải bằng cột E hiện tại.
 */
function vtGopXacNhan_(sheet, web, cu) {
  const out = Object.assign({}, sheet);
  if (!web || typeof web !== 'object') return out;
  const keys = Object.keys(web);
  if (keys.length > 300) throw new Error('Quá nhiều mục xác nhận trong một lần lưu.');
  const lech = [];
  keys.forEach(k => {
    if (!VT_KHOA_MUC.test(k) || k.length > 200) throw new Error('Mục xác nhận không hợp lệ: ' + k);
    if (cu && Object.prototype.hasOwnProperty.call(cu, k) && vtStr_(cu[k]) !== vtStr_(sheet[k])) lech.push(k);
  });
  if (lech.length) throw new Error('XUNG ĐỘT: cột Xác nhận ở sheet ' + VT.shKiemTra + ' vừa được sửa (' +
    lech.slice(0, 5).map(k => k.replace(/^[A-Z_]+:/, '')).join(', ') + '). Đã tải lại; kiểm tra rồi lưu lại.');
  keys.forEach(k => {
    let v = vtStr_(web[k]);
    if (v.length > 200) throw new Error('Giá trị xác nhận quá dài.');
    if (v === '') { delete out[k]; return; }
    if (/^(KEP|BAT_NHO)$/.test(k)) {
      const so = vtNguyen_(v);
      if (!(so >= 0)) throw new Error((k === 'KEP' ? 'Số kẹp' : 'Số bát nhỏ') + ': nhập số nguyên ≥ 0.');
      v = so;
    } else if (v.charAt(0) === '=') v = "'" + v; // chữ, không thành công thức
    out[k] = v;
  });
  return out;
}

/** Bản tóm tắt gọn (JSON) cho Web: tổng quan, mục xác nhận, mục chặn, đơn (sau khi giữ số sửa tay), nhóm cắt. */
function vtTomTat_(q, kq, plan, don, luc, thongBao, gid) {
  const d = kq.dem;
  const muc = kq.items.map(it => it.tieuDe ? {tieuDe: it.tieuDe} : {
    key: it.key, ten: it.ten, chiTiet: it.chiTiet, deXuat: vtStr_(it.deXuat), chon: vtStr_(it.chon), dung: vtStr_(it.dung),
    ds: it.ds || null, tuDo: !!it.dsTuDo, so: /^(KEP|BAT_NHO)$/.test(it.key), tt: it.tt
  });
  const nhan = p => (p.kind === 'N' ? 'N ' : 'D ') + p.len;
  return {
    phienBan: VT_PHIEN_BAN, luc, thongBao, chinhThuc: !kq.chan.length, sonNgoai: kq.sonNgoai,
    khach: q.khach, diaChi: q.diaChi, gid,
    tong: {tam: kq.kinh.reduce((s, k) => s + k.sl, 0), m2: q.congM2, lot: d.lot, tr: d.tr, phu: d.phu, hem: d.hem, bo: d.bo, chua: d.chua,
      doan: kq.pieces.length, mm: plan.total, cay: kq.coLot ? plan.bars.length : 0, toiThieu: plan.lb, phac: plan.phac, keo: kq.keo, m2Keo: kq.m2Keo},
    chanDs: kq.chan.map(f => ({noiDung: f.noiDung, nguon: f.nguon, cach: f.cach})),
    muc,
    don: don.slice(0, 150),
    cat: plan.groups.slice(0, 80).map(g => ({ten: g.ten, cay: g.tu === g.den ? String(g.tu) : g.tu + '–' + g.den, n: g.n,
      mau: g.mau.map(nhan).join(' → '), dung: g.dung, du: g.du}))
  };
}

function vtSheet_(ss, name) {
  return ss.getSheetByName(name) || ss.insertSheet(name, ss.getNumSheets());
}

// ===== 2. HỖ TRỢ =====
function vtStr_(x) { return x === null || x === undefined ? '' : (x instanceof Date ? x.toISOString() : String(x)).trim(); }
function vtTxt_(x) {
  return vtStr_(x).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/\s+/g, ' ');
}
function vtNum_(x) {
  if (typeof x === 'number') return isFinite(x) ? x : NaN;
  let t = vtStr_(x).replace(/\s/g, '');
  if (!t) return NaN;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else if (t.indexOf(',') >= 0 && t.indexOf('.') < 0) t = t.replace(',', '.');
  const n = Number(t);
  return isFinite(n) ? n : NaN;
}
function vtDuong_(x) { const n = vtNum_(x); return n > 0 ? n : NaN; }
function vtNguyen_(x) { const n = vtNum_(x); return n >= 0 && Math.floor(n) === n ? n : NaN; }
function vtTron_(x) { return Math.round(x * 1e6) / 1e6; }
/** 253620 → "253.620"; 108.671188 → "108,671188" (không dựa vào toLocaleString của Apps Script). */
function vtSo_(x) {
  const [n, t] = String(vtTron_(Number(x) || 0)).split('.');
  return n.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (t ? ',' + t : '');
}

// ===== 3. ĐỌC BÁO GIÁ (THUẦN, KIỂM THỬ ĐƯỢC) =====
function vtDocBaoGia_(ss) {
  const sh = ss.getSheetByName(VT.baoGia);
  if (!sh) throw new Error('Thiếu sheet ' + VT.baoGia + '.');
  const last = sh.getLastRow();
  if (last < VT.dongDau) throw new Error(VT.baoGia + ': không có dữ liệu từ hàng ' + VT.dongDau + '.');
  const n = last - VT.dongDau + 1;
  const merges = sh.getRange(VT.dongDau, 2, n, 1).getMergedRanges().map(m => ({r: m.getRow(), n: m.getNumRows()}));
  return vtPhanTichBaoGia_({
    head: sh.getRange(1, 1, 12, 9).getDisplayValues(),
    vals: sh.getRange(VT.dongDau, 1, n, 9).getValues(),
    merges
  });
}

/** Loại dòng: TRONG | KINH | PHU_KIEN | DICH_VU | LA. */
function vtLoaiDong_(r) {
  if (!r.some(v => vtStr_(v) !== '')) return 'TRONG';
  const t = vtTxt_([r[1], r[2], r[3]].join(' '));
  if (/v\s*inox|vinox|son\s*sap|tien\s*son|hop\s*(thep|40)|thanh\s*giang|cap\s*dinh\s*vi|silicon|keo\s*(dan|silicon)|\bbat\s*(to|nho|do)|\bkep\s*kinh/.test(t)) return 'PHU_KIEN';
  if (/phi\s*(thi\s*cong|van\s*chuyen|lap\s*dat)|dich\s*vu|nhan\s*cong|van\s*chuyen/.test(t)) return 'DICH_VU';
  const R = vtDuong_(r[2]), C = vtDuong_(r[3]), sl = vtNum_(r[5]);
  if (R > 0 && C > 0 && sl > 0 && Math.floor(sl) === sl) return 'KINH';
  return 'LA';
}

/**
 * raw = {head: hàng 1–12 (giá trị hiển thị, 9 cột), vals: từ hàng 13 tới hàng cuối (9 cột),
 *        merges: [{r, n}] các ô gộp cột B}.
 */
function vtPhanTichBaoGia_(raw) {
  const h = i => raw.head[i - 1] || [];
  const noi = a => a.map(vtStr_).filter(Boolean).join(' ');
  const q = {
    khach: vtStr_(h(5)[2]), diaChi: vtStr_(h(6)[2]), loaiKinh: vtStr_(h(7)[2]),
    sapText: noi(h(8).slice(2)), luuY: noi(h(10).slice(2)),
    kinh: [], vInox: 0, vSpec: '', phatSinh: [], boQua: [], dichVu: [], dongLa: [], loi: [], dong: [],
    tongDong: 0, tongM2: NaN, congM2: 0
  };
  const t810 = vtTxt_(q.sapText + ' ' + q.luuY);
  q.hem = /hem\s*am|khung\s*hem/.test(t810);
  q.phu3 = /phu\s*(khung|bi)\s*(toan\s*bo|3\s*mat|ba\s*mat)|toan\s*bo\s*(la\s*)?(3\s*mat\s*)?phu\s*(khung|bi)|(3|ba)\s*mat\s*phu\s*(khung|bi)/.test(t810);

  const vals = raw.vals;
  let tong = vals.findIndex(r => /tong/.test(vtTxt_(r[0])) && !(vtNum_(r[0]) > 0));
  if (tong < 0) { q.loi.push({noiDung: 'Không thấy dòng TỔNG ở cột A', nguon: 'Báo giá từ hàng ' + VT.dongDau, cach: 'Sửa báo giá'}); tong = vals.length; }
  q.tongDong = VT.dongDau + tong;

  const nhan = {}; // số hàng → nhãn nhóm của ô gộp cột B
  (raw.merges || []).forEach(m => {
    if (m.r < VT.dongDau || m.r - VT.dongDau >= vals.length) return;
    const lab = vtStr_(vals[m.r - VT.dongDau][1]);
    for (let k = m.r; k < m.r + m.n; k++) nhan[k] = lab;
  });

  let nhom = '';
  for (let i = 0; i < tong; i++) {
    const r = vals[i], so = VT.dongDau + i, loai = vtLoaiDong_(r), b = vtStr_(r[1]);
    if (nhan[so] !== undefined) nhom = nhan[so]; else if (b) nhom = b;
    if (loai === 'TRONG') continue;
    const text = noi(r.slice(1, 4));
    const d = {so, kieu: loai, nhom: loai === 'KINH' ? (nhom || '(trống)') : '', text};
    if (loai === 'KINH') {
      d.R = vtDuong_(r[2]); d.C = vtDuong_(r[3]); d.sl = vtNum_(r[5]); d.m2 = vtNum_(r[6]);
      if (!(d.m2 > 0)) { q.loi.push({noiDung: 'Dòng kính thiếu diện tích cột G', nguon: 'Hàng ' + so, cach: 'Sửa báo giá'}); d.m2 = 0; }
      q.congM2 += d.m2;
      q.kinh.push(d);
    } else if (loai === 'PHU_KIEN') {
      const t = vtTxt_(text), sl = vtNum_(r[5]);
      if (/v\s*inox|vinox/.test(t)) {
        if (vtNguyen_(sl) > 0) q.vInox += sl;
        else q.phatSinh.push({ten: 'V inox', sl: '', nguon: 'Hàng ' + so + ' (SL không rõ)'});
        q.vSpec = vtStr_(r[2]) || vtStr_(r[1]);
      } else if (/son\s*sap|tien\s*son/.test(t)) {
        q.boQua.push({so, text}); // phí sơn: giá bán cho khách, không phải vật tư mua
      } else {
        q.phatSinh.push({ten: text, sl: isFinite(sl) ? sl : '', nguon: 'Hàng ' + so});
      }
    } else if (loai === 'DICH_VU') q.dichVu.push({so, text});
    else q.dongLa.push({so, text: noi(r)});
    q.dong.push(d);
  }
  q.congM2 = vtTron_(q.congM2);
  if (tong < vals.length) {
    q.tongM2 = vtNum_(vals[tong][6]);
    if (!isFinite(q.tongM2)) q.loi.push({noiDung: 'Dòng TỔNG thiếu tổng diện tích cột G', nguon: 'Hàng ' + q.tongDong, cach: 'Sửa báo giá'});
    else if (Math.abs(q.tongM2 - q.congM2) > 0.001)
      q.loi.push({noiDung: 'Tổng m² (' + q.tongM2 + ') khác cộng các dòng kính (' + q.congM2 + ')', nguon: 'Hàng ' + q.tongDong + ' cột G', cach: 'Sửa báo giá'});
  }
  // Hộp 40×40 ghi ở Lưu ý hàng 10 (nếu báo giá chưa có dòng riêng).
  const hop = vtTxt_(q.luuY).match(/hop\s*40\s*[x×*]\s*40.*?(\d+)\s*doan/);
  if (hop && !q.phatSinh.some(p => /hop\s*40/.test(vtTxt_(p.ten))))
    q.phatSinh.push({ten: 'Hộp 40×40 (sơn)', sl: Number(hop[1]), nguon: 'Lưu ý hàng 10: ' + q.luuY});
  if (!q.kinh.length) q.loi.push({noiDung: 'Báo giá chưa có dòng kính nào', nguon: 'Báo giá từ hàng ' + VT.dongDau, cach: 'Nhập báo giá'});
  return q;
}

function vtMauTu_(text) {
  const t = vtTxt_(text);
  if (/ghi\s*bac/.test(t)) return 'Ghi bạc';
  if (/ca\s*phe/.test(t)) return 'Cà phê';
  if (/\btrang\b/.test(t)) return 'Trắng';
  if (/\bden\b/.test(t)) return 'Đen';
  if (/\bghi\b/.test(t)) return 'Ghi';
  return '';
}
function vtKieuSapTu_(text) {
  const t = vtTxt_(text);
  if (/\(son\)|son\s*ngoai|phai\s*son|son\s*tinh\s*dien|\bson\b/.test(t)) return 'Sơn ngoài';
  return vtMauTu_(text) ? 'Màu có sẵn' : '';
}
function vtDeXuatLoai_(nhom, q) {
  const t = vtTxt_(nhom).replace(/[\s.\-_]/g, '');
  if (/^tr\d*$/.test(t)) return VT.loai.TR;                 // MS-01: Tr thắng mọi dấu hiệu
  if (/phubi|phukhung/.test(t)) return VT.loai.PHU;
  if (/^t\d+$/.test(t)) return q.phu3 ? VT.loai.PHU : q.hem ? VT.loai.HEM : VT.loai.LOT; // phủ 3 mặt thắng hèm
  return '';
}

// ===== 4. TÍNH (THUẦN) =====
/** q: báo giá đã đọc; inp: {key: giá trị người nhập ở cột E Kiểm Tra Vật Tư}. */
function vtTinh_(q, inp) {
  inp = inp || {};
  const chan = q.loi.slice();
  const sec = {A: [], B: [], C: [], D: [], E: []};
  const trongDs = ds => v => ds.indexOf(vtStr_(v)) >= 0 ? '' : 'chọn trong danh sách';
  const soNguyen = v => vtNguyen_(v) >= 0 ? '' : 'nhập số nguyên ≥ 0';
  function muc(s, key, ten, chiTiet, deXuat, ds, batBuoc, kiemTra, tuDo) {
    const chon = inp[key], coChon = vtStr_(chon) !== '';
    const loi = coChon && kiemTra ? kiemTra(chon) : '';
    const dung = loi ? '' : coChon ? chon : deXuat;
    const it = {key, ten, chiTiet, deXuat, chon: coChon ? chon : '', ds, dsTuDo: !!tuDo, dung, tt: 'OK'};
    if (loi) it.tt = 'SAI: ' + loi;
    else if (batBuoc && vtStr_(dung) === '') it.tt = 'CHỜ XÁC NHẬN';
    if (it.tt !== 'OK') chan.push({noiDung: ten + (chiTiet ? ' – ' + chiTiet : ''), nguon: VT.shKiemTra + ' cột E', cach: loi ? 'Sửa: ' + loi : 'Điền cột Xác nhận'});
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
    const ct = rows.length + ' dòng, ' + sl + ' tấm, hàng ' + rows[0].so + (rows.length > 1 ? '–' + rows[rows.length - 1].so : '');
    const loai = muc('B', 'LOAI:' + ten, 'Nhóm ' + ten, ct, vtDeXuatLoai_(ten, q), dsLoai, true, trongDs(dsLoai));
    rows.forEach(k => { k.loai = vtStr_(loai); k.vai = ''; });
    nhom.push({ten, loai, sl, rows});
  });

  // C. Vai trò từng tấm mặt trước
  nhom.filter(g => g.loai === L.TR).forEach(g => g.rows.forEach((k, j) => {
    k.vai = muc('C', 'VAI:' + g.ten + '#' + (j + 1), 'Vai trò tấm ' + g.ten + (g.rows.length > 1 ? ' #' + (j + 1) : ''),
      'Hàng ' + k.so + ': ' + k.R + ' × ' + k.C + ' mm, SL ' + k.sl, '', VT.vaiTro, true, trongDs(VT.vaiTro));
  }));

  const dem = {lot: 0, tr: 0, phu: 0, hem: 0, bo: 0, chua: 0};
  q.kinh.forEach(k => {
    const x = k.loai === L.LOT ? 'lot' : k.loai === L.TR ? 'tr' : k.loai === L.PHU ? 'phu' : k.loai === L.HEM ? 'hem' : k.loai === L.BO ? 'bo' : 'chua';
    dem[x] += k.sl;
  });
  const coLot = dem.lot > 0, coPhu = dem.tr + dem.phu > 0;

  // A. Thông tin chung
  const mauDx = vtMauTu_(q.sapText);
  const kieuSap = muc('A', 'KIEU_SAP', 'Sập: màu có sẵn hay sơn ngoài', 'Hàng 8: ' + (q.sapText || '(trống)'),
    vtKieuSapTu_(q.sapText), VT.kieuSap, coLot, trongDs(VT.kieuSap));
  const mauSap = muc('A', 'MAU_SAP', 'Màu sập', 'Hàng 8', mauDx, VT.mau, coLot, null, true);
  const mauKeo = muc('A', 'MAU_KEO', 'Màu keo silicone', 'Mặc định theo màu sập', vtStr_(mauSap) || mauDx, VT.mau, q.kinh.length > 0, null, true);
  let vOpt = '', kepNhap = '', batNhoNhap = 0;
  if (coPhu) {
    vOpt = muc('A', 'V_OPT', 'Góc phủ khung: V inox hay mài góc', q.vInox ? 'Báo giá có ' + q.vInox + ' cây V inox' : 'Báo giá không có V inox',
      q.vInox ? 'V inox' : '', VT.vOpt, true, trongDs(VT.vOpt));
    kepNhap = muc('A', 'KEP', 'Số kẹp thay bát (0 nếu không dùng kẹp)', 'Theo bản vẽ / khảo sát', '', null, true, soNguyen);
    batNhoNhap = muc('A', 'BAT_NHO', 'Số bát nhỏ (Ø12/Ø14) trong tổng số bát', 'Không có thì để 0', 0, null, false, soNguyen);
  }

  // D. Vật tư phát sinh; E. Dòng chưa nhận diện
  const daCo = {};
  const psDat = [];
  q.phatSinh.forEach(p => {
    let key = 'PS:' + vtTxt_(p.ten).slice(0, 60);
    daCo[key] = (daCo[key] || 0) + 1;
    if (daCo[key] > 1) key += '#' + daCo[key];
    const chon = muc('D', key, 'Vật tư phát sinh: ' + p.ten, p.nguon + (p.sl !== '' ? ' • SL ' + p.sl : ''), '', VT.psOpt, true, trongDs(VT.psOpt));
    if (chon !== 'Không đặt') psDat.push({key: 'EXTRA:' + key.slice(3), ten: p.ten, sl: p.sl, nguon: p.nguon});
  });
  q.dongLa.forEach(d => muc('E', 'DONG:' + vtTxt_(d.text).slice(0, 80), 'Dòng chưa nhận diện (hàng ' + d.so + ')', d.text, '',
    VT.dongOpt, true, trongDs(VT.dongOpt)));

  // Vật tư
  const pieces = [], quaKho = [];
  let viTri = 0, duViTri = true, m2Keo = 0;
  q.kinh.forEach(k => {
    k.doan = 0; k.bat = '';
    if (k.loai === L.LOT) {
      for (let n = 0; n < k.sl; n++) [['N', k.R], ['N', k.R], ['D', k.C], ['D', k.C]].forEach((p, j) => {
        const pc = {kind: p[0], len: p[1], row: k.so, nhom: k.nhom, idx: n * 4 + j};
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
  m2Keo = vtTron_(m2Keo);
  if (quaKho.length) {
    const ds = [...new Set(quaKho.map(p => p.len + ' mm (hàng ' + p.row + ')'))];
    chan.push({noiDung: 'Đoạn sập dài hơn ' + VT.kho + ' mm, không cắt được từ 1 cây: ' + ds.join(', '), nguon: 'Báo giá', cach: 'Kiểm tra kích thước / xử lý riêng'});
  }
  const sonNgoai = coLot && kieuSap === 'Sơn ngoài';
  if (sonNgoai && VT.chanSonNgoai)
    chan.push({noiDung: 'MS-04: sập sơn ngoài – chưa chốt quy trình cắt phôi sơn', nguon: 'Quy tắc', cach: 'Số cây sập và bảng cắt hiện chỉ để tham khảo'});

  let kep = 0, batTo = 0, batNho = 0;
  if (coPhu) {
    kep = vtNguyen_(kepNhap); if (!(kep >= 0)) kep = null;
    batTo = batNho = null;
    if (duViTri && kep !== null) {
      const bat = viTri - kep;
      const nho = vtNguyen_(batNhoNhap) >= 0 ? vtNguyen_(batNhoNhap) : 0;
      if (bat < 0) chan.push({noiDung: 'Số kẹp (' + kep + ') nhiều hơn số vị trí bát (' + viTri + ')', nguon: VT.shKiemTra, cach: 'Sửa số kẹp'});
      else if (nho > bat) chan.push({noiDung: 'Số bát nhỏ (' + nho + ') nhiều hơn tổng bát (' + bat + ')', nguon: VT.shKiemTra, cach: 'Sửa số bát nhỏ'});
      else { batNho = nho; batTo = bat - nho; }
    }
  }
  const keo = m2Keo > 0 ? Math.ceil(m2Keo / VT.keoM2 - 1e-9) : 0;
  const vInox = vOpt === 'Mài góc (không V)' ? 0 : q.vInox ? q.vInox : coPhu ? null : 0;

  const items = [];
  const tieuDe = {A: 'A. THÔNG TIN CHUNG', B: 'B. LOẠI KÍNH THEO NHÓM KÝ HIỆU', C: 'C. VAI TRÒ TẤM MẶT TRƯỚC (bát: trán Cao ≤ 500 → 2, > 500 → 4; sườn 2)',
    D: 'D. VẬT TƯ PHÁT SINH TRÊN BÁO GIÁ', E: 'E. DÒNG CHƯA NHẬN DIỆN (giữa hàng 13 và dòng TỔNG)'};
  Object.keys(sec).forEach(s => { if (sec[s].length) { items.push({tieuDe: tieuDe[s]}); sec[s].forEach(x => items.push(x)); } });

  return {items, chan, nhom, kinh: q.kinh, pieces, quaKho, dem, m2Keo, keo, mauSap: vtStr_(mauSap), mauKeo: vtStr_(mauKeo),
    kieuSap: vtStr_(kieuSap), sonNgoai, viTri, duViTri, kep, batTo, batNho, coPhu, coLot, vInox, vSpec: q.vSpec, psDat};
}

/** Các dòng tự tính của đơn vật tư. need = null: chưa tính được (để trống). */
function vtDongDon_(kq, plan) {
  const rows = [];
  const add = (key, ten, quyCach, mau, dvt, need) => rows.push({key, ten, quyCach, mau, dvt, need});
  add('SAP', 'Sập nhôm', 'Cây 6.000 mm, xếp cắt 5.950 mm' + (kq.sonNgoai ? ' • SƠN NGOÀI: số cây tham khảo (MS-04)' : ''),
    kq.mauSap, 'cây', kq.coLot ? plan.bars.length : 0);
  if (kq.sonNgoai) add('SON', 'Gia công / sơn sập', 'MS-04 chưa chốt quy trình phôi sơn', kq.mauSap, 'phôi', null);
  add('KEO', 'Keo silicone', 'Định mức 5 m²/chai • ' + vtSo_(kq.m2Keo) + ' m²', kq.mauKeo, 'chai', kq.keo);
  add('BAT_TO', 'Bát to', kq.coPhu ? 'Phủ khung / mặt trước: ' + (kq.duViTri ? kq.viTri : '?') + ' vị trí' : 'Không có kính phủ khung', kq.mauSap, 'cái', kq.batTo);
  add('BAT_NHO', 'Bát nhỏ', 'Ø12/Ø14 theo xác nhận', kq.mauSap, 'cái', kq.batNho);
  add('KEP', 'Kẹp thay bát', 'Mỗi kẹp bớt 1 bát', kq.mauSap, 'cái', kq.kep);
  add('DINH_VI', 'Cặp định vị', 'Theo thực tế', '', 'cặp', null);
  add('V_INOX', 'V inox', kq.vSpec || 'Số cây theo báo giá / thợ báo', '', 'cây', kq.vInox);
  add('THANH_GIANG', 'Thanh giằng', 'Theo xác nhận', '', 'cái', null);
  kq.psDat.forEach(p => add(p.key, p.ten, p.nguon, '', /hop/.test(vtTxt_(p.ten)) ? 'đoạn' : '', p.sl === '' ? null : p.sl));
  return rows;
}

// ===== 5. XẾP CẮT SẬP 1 CHIỀU (THUẦN) =====
/**
 * pieces: [{kind:'N'|'D', len, row, nhom, idx}] → {bars, groups, total, lb, phac, cap}.
 * Thử FFD, BFD và xếp theo mẫu lặp (chọn mẫu ít dư, dùng được nhiều cây nhất); lấy phương án ít cây nhất,
 * cùng số cây thì ít sơ đồ khác nhau nhất (thợ cắt hàng loạt). Kiểm tra lại: mỗi đoạn đúng 1 lần, cây ≤ cap.
 */
function vtToiUuCat_(pieces, cap, msMax) {
  const total = pieces.reduce((s, p) => s + p.len, 0);
  const out = {bars: [], groups: [], total, cap, lb: Math.ceil(total / cap - 1e-9), phac: Math.ceil(total / VT.cay - 1e-9)};
  if (!pieces.length) return out;
  const map = new Map();
  pieces.forEach(p => {
    if (!(p.len > 0 && p.len <= cap)) throw new Error('Đoạn ' + p.len + ' mm không cắt được từ cây ' + cap + ' mm.');
    const k = p.kind + ':' + p.len;
    if (!map.has(k)) map.set(k, {kind: p.kind, len: p.len, list: []});
    map.get(k).list.push(p);
  });
  const items = [...map.values()].sort((a, b) => b.len - a.len || (a.kind === b.kind ? 0 : a.kind === 'N' ? -1 : 1));
  items.forEach(it => it.list.sort((a, b) => a.row - b.row || a.idx - b.idx));
  const demand = items.map(it => it.list.length);
  const het = Date.now() + (msMax || VT.thoiGianToiUu);

  const cands = [vtXepLan_(items, demand, cap, false), vtXepLan_(items, demand, cap, true)];
  for (const T of [-1, 0, 25, 50, 100, 200, 350, 600, 1000]) {
    if (Date.now() > het) break;
    const r = vtXepMau_(items, demand, cap, T);
    if (r) cands.push(r);
  }
  const sig = b => b.slice().sort((x, y) => x - y).join(',');
  const diem = bars => bars.length * 1e6 + new Set(bars.map(sig)).size;
  const best = cands.reduce((a, b) => diem(b) < diem(a) ? b : a);

  // Gom nhóm cây cùng sơ đồ, đánh số cây liên tục, gán đoạn thật (theo thứ tự hàng báo giá).
  const gmap = new Map();
  best.forEach(b => { const s = sig(b); if (!gmap.has(s)) gmap.set(s, {idx: b.slice().sort((x, y) => x - y), n: 0}); gmap.get(s).n++; });
  const groups = [...gmap.values()].sort((a, b) => b.n - a.n || a.idx.join(',').localeCompare(b.idx.join(',')));
  const ptr = items.map(() => 0);
  const thuTu = (a, b) => (a.kind === b.kind ? 0 : a.kind === 'N' ? -1 : 1) || b.len - a.len;
  let so = 1;
  groups.forEach((g, gi) => {
    g.ten = 'G' + (gi + 1 < 10 ? '0' : '') + (gi + 1);
    g.tu = so; g.bars = [];
    for (let n = 0; n < g.n; n++) {
      const bar = g.idx.map(i => items[i].list[ptr[i]++]).sort(thuTu);
      g.bars.push({so: so++, pieces: bar});
    }
    g.den = so - 1;
    g.mau = g.bars[0].pieces.map(p => ({kind: p.kind, len: p.len}));
    g.dung = g.mau.reduce((s, p) => s + p.len, 0);
    g.du = cap - g.dung;
    delete g.idx;
  });
  // Kiểm tra cuối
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
function vtXepLan_(items, demand, cap, bestFit) {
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
      if (k < 0) bins.push({used: it.len, idx: [i]}); else { bins[k].used += it.len; bins[k].idx.push(i); }
    }
  });
  return bins.map(b => b.idx);
}

/**
 * Xếp theo mẫu lặp: mỗi bước liệt kê các mẫu "đầy" (không nhét thêm được đoạn nào còn lại),
 * T < 0: chọn mẫu dùng nhiều mm nhất rồi lặp nhiều nhất; T ≥ 0: ưu tiên mẫu dư ≤ T lặp được nhiều cây nhất.
 * Áp dụng mẫu đó cho hết số cây có thể.
 */
function vtXepMau_(items, demand, cap, T) {
  const rem = demand.slice(), bars = [];
  for (let guard = 0; rem.some(x => x > 0); guard++) {
    if (guard > 5000) return null;
    const pats = vtLietKeMau_(items, rem, cap, 6000, 200000);
    if (!pats.length) return null;
    let best = null, bk = null;
    pats.forEach(p => {
      let n = Infinity;
      p.c.forEach((k, i) => { if (k) n = Math.min(n, Math.floor(rem[i] / k)); });
      const ok = T >= 0 && cap - p.used <= T;
      const key = T < 0 ? [p.used, n] : [ok ? 1 : 0, ok ? n : p.used, ok ? p.used : n];
      if (!bk || key.some((v, j) => key.slice(0, j).every((w, m) => w === bk[m]) && v > bk[j])) { bk = key; best = {p, n}; }
    });
    const idx = [];
    best.p.c.forEach((k, i) => { for (let m = 0; m < k; m++) idx.push(i); rem[i] -= k * best.n; });
    for (let m = 0; m < best.n; m++) bars.push(idx.slice());
  }
  return bars;
}

/** Liệt kê mẫu cắt đầy theo số đoạn còn lại (DFS, đoạn dài trước; có giới hạn để không chạy quá lâu). */
function vtLietKeMau_(items, rem, cap, maxOut, maxNode) {
  const out = [], c = items.map(() => 0);
  const con = items.map((_, i) => i).filter(i => rem[i] > 0);
  if (!con.length) return out;
  const minLen = Math.min(...con.map(i => items[i].len));
  let node = 0;
  const day = used => cap - used < minLen || con.every(i => rem[i] - c[i] <= 0 || items[i].len > cap - used);
  (function dfs(j, used) {
    if (out.length >= maxOut || ++node > maxNode) return;
    if (j === con.length) { if (used > 0 && day(used)) out.push({c: c.slice(), used}); return; }
    const i = con[j], kMax = Math.min(rem[i], Math.floor((cap - used) / items[i].len));
    for (let k = kMax; k >= 0; k--) { c[i] = k; dfs(j + 1, used + k * items[i].len); }
    c[i] = 0;
  })(0, 0);
  return out;
}

// ===== 6. GHI SHEET =====
/** Ô: giá trị hoặc {v, bg, fc, b, nw (không xuống dòng)}. Hàng: {c:[ô], bg, fc, b, nw}. */
function vtVe_(sh, rows, W, widths) {
  const H = Math.max(rows.length, 1);
  const vals = [], bgs = [], fcs = [], bold = [], wraps = [];
  for (let r = 0; r < H; r++) {
    const row = rows[r] || {c: []};
    const v = [], bg = [], fc = [], b = [], w = [];
    for (let c = 0; c < W; c++) {
      let x = row.c[c];
      const o = x !== null && typeof x === 'object' && !(x instanceof Date) ? x : {v: x};
      v.push(o.v === undefined || o.v === null ? '' : o.v);
      bg.push(o.bg || row.bg || VT.cTrang);
      fc.push(o.fc || row.fc || VT.cChu);
      b.push(o.b || row.b ? 'bold' : 'normal');
      w.push(!(o.nw || row.nw));
    }
    vals.push(v); bgs.push(bg); fcs.push(fc); bold.push(b); wraps.push(w);
  }
  const maxR = sh.getMaxRows(), maxC = sh.getMaxColumns();
  sh.getRange(1, 1, maxR, maxC).clear();
  sh.getRange(1, 1, maxR, maxC).clearDataValidations();
  if (maxR < H) sh.insertRowsAfter(maxR, H - maxR);
  if (maxC < W) sh.insertColumnsAfter(maxC, W - maxC);
  const rg = sh.getRange(1, 1, H, W);
  rg.setValues(vals);
  rg.setBackgrounds(bgs);
  rg.setFontColors(fcs);
  rg.setFontWeights(bold);
  rg.setWraps(wraps);
  rg.setVerticalAlignment('middle');
  (widths || []).forEach((px, i) => { if (px) sh.setColumnWidth(i + 1, px); });
  sh.getRange(1, 1).setFontSize(14);
}
/**
 * [06-12] Đổi dấu phân cách đối số theo ngôn ngữ file. Công thức viết bằng dấu phẩy;
 * file vi_VN (dấu thập phân là phẩy) cần ';', nếu không sẽ báo #ERROR!. Bỏ qua phần trong ngoặc kép.
 */
function vtLocal_(ss) {
  const loc = String(ss.getSpreadsheetLocale() || 'en_US');
  if (!/^(vi|de|fr|it|es|pt|ru|pl|nl|id|tr|da|fi|sv|no|cs|sk|hu|ro|bg|uk|el)(_|-|$)/i.test(loc)) return f => f;
  return f => String(f).split('"').map((s, i) => i % 2 ? s : s.replace(/,/g, ';')).join('"');
}
function vtDsRule_(ds, tuDo) {
  return SpreadsheetApp.newDataValidation().requireValueInList(ds, true).setAllowInvalid(!!tuDo).build();
}
function vtCoTrang_(chan, luc) {
  return chan.length
    ? {c: ['DỰ THẢO – CÒN ' + chan.length + ' MỤC CHẶN – KHÔNG ĐẶT HÀNG / GIAO THỢ CHÍNH THỨC • tính lúc ' + luc], bg: VT.cDo, fc: VT.cChuDo, b: true, nw: true}
    : {c: ['ĐỦ DỮ LIỆU – kiểm tra đơn giá & nhà cung cấp trước khi gửi • tính lúc ' + luc], bg: VT.cXanh, fc: VT.cChuXanh, b: true, nw: true};
}

// --- 6a. Kiểm Tra Vật Tư ---
const VT_KT_KEY = 12; // cột L (ẩn): khóa của mục xác nhận
const VT_KHOA_MUC = /^(KIEU_SAP|MAU_SAP|MAU_KEO|V_OPT|KEP|BAT_NHO|LOAI:|VAI:|PS:|DONG:)/;
function vtDocXacNhan_(sh) {
  const out = {};
  const last = sh.getLastRow();
  if (last < 1 || sh.getMaxColumns() < VT_KT_KEY) return out;
  sh.getRange(1, 1, last, VT_KT_KEY).getValues().forEach(r => {
    const k = vtStr_(r[VT_KT_KEY - 1]);
    if (VT_KHOA_MUC.test(k) && vtStr_(r[4]) !== '') out[k] = r[4];
  });
  return out;
}
function vtGhiKiemTra_(sh, q, kq, luc) {
  const W = VT_KT_KEY, rows = [], rules = [];
  const d = kq.dem;
  rows.push({c: ['KIỂM TRA VẬT TƯ – DỮ LIỆU ĐẦU VÀO'], b: true, nw: true, fc: VT.cDam});
  rows.push({c: ['Công trình', '', q.khach + (q.diaChi ? ' – ' + q.diaChi : '')], nw: true});
  rows.push({c: ['Tổng quan', '', kq.kinh.reduce((s, k) => s + k.sl, 0) + ' tấm • ' + vtSo_(q.congM2) + ' m² • lọt khung ' + d.lot + ' • mặt trước ' + d.tr +
    ' • phủ khung ' + d.phu + ' • hèm âm ' + d.hem + ' • bỏ qua ' + d.bo + ' • chưa phân loại ' + d.chua], nw: true});
  rows.push(vtCoTrang_(kq.chan, luc));
  rows.push({c: ['Điền cột E (nền xanh); để trống = dùng cột Đề xuất. Điền xong chạy lại "Tính vật tư" (Web App mục Vật tư, menu QUẢN LÝ ĐẶT KÍNH hoặc tab Thao tác điện thoại). Trên Web chọn thẳng ở mục Vật tư.'], fc: VT.cXam, nw: true});
  rows.push({c: []});
  rows.push({c: ['STT', 'Mục', 'Chi tiết', 'Đề xuất', 'XÁC NHẬN', 'Đang dùng', 'Trạng thái'], bg: VT.cDam, fc: VT.cTrang, b: true});
  let stt = 0;
  kq.items.forEach(it => {
    if (it.tieuDe) { rows.push({c: [it.tieuDe], bg: VT.cMuc, b: true, nw: true}); return; }
    const ok = it.tt === 'OK';
    const c = [++stt, it.ten, it.chiTiet, it.deXuat, {v: it.chon, bg: VT.cNhap}, it.dung,
      {v: ok ? 'OK' : it.tt, fc: ok ? VT.cChuXanh : VT.cChuDo, b: !ok}];
    c[W - 1] = it.key;
    rows.push({c});
    if (it.ds) rules.push({r: rows.length, rule: vtDsRule_(it.ds, it.dsTuDo)});
    else if (/^(KEP|BAT_NHO)$/.test(it.key)) rules.push({r: rows.length, rule: SpreadsheetApp.newDataValidation().requireNumberBetween(0, 100000).setAllowInvalid(false).build()});
  });
  rows.push({c: []});
  rows.push({c: ['CÁC MỤC CHẶN (' + kq.chan.length + ')'], bg: VT.cMuc, b: true, nw: true});
  if (!kq.chan.length) rows.push({c: ['', 'Không có. Đơn và bảng cắt được dùng chính thức.'], fc: VT.cChuXanh});
  else {
    rows.push({c: ['STT', 'Nội dung', 'Nguồn', 'Cách xử lý'], bg: VT.cDam, fc: VT.cTrang, b: true});
    kq.chan.forEach((f, i) => rows.push({c: [i + 1, f.noiDung, f.nguon, f.cach], fc: VT.cChuDo}));
  }
  rows.push({c: []});
  rows.push({c: ['DỮ LIỆU ĐỌC TỪ BÁO GIÁ (hàng ' + VT.dongDau + ' → dòng TỔNG hàng ' + q.tongDong + ')'], bg: VT.cMuc, b: true, nw: true});
  rows.push({c: ['Hàng', 'Nhóm', 'Loại dòng', 'Rộng', 'Cao', 'SL', 'm²', 'Loại kính', 'Đoạn sập', 'Vị trí bát', 'Ghi chú'], bg: VT.cDam, fc: VT.cTrang, b: true});
  const tenLoai = {KINH: 'Kính', PHU_KIEN: 'Vật tư đi kèm', DICH_VU: 'Dịch vụ', LA: 'Chưa nhận diện'};
  q.dong.forEach(x => {
    if (x.kieu === 'KINH') rows.push({c: [x.so, x.nhom, 'Kính', x.R, x.C, x.sl, x.m2, x.loai || 'CHƯA PHÂN LOẠI',
      x.doan || '', x.bat, x.vai || ''], fc: x.loai ? VT.cChu : VT.cChuDo});
    else rows.push({c: [x.so, '', tenLoai[x.kieu], '', '', '', '', '', '', '', x.text +
      (q.boQua.some(b => b.so === x.so) ? ' → giá bán, không tính vật tư' : '')], fc: VT.cXam});
  });
  rows.push({c: ['TỔNG', '', '', '', '', kq.kinh.reduce((s, k) => s + k.sl, 0), q.congM2, '', kq.pieces.length + kq.quaKho.length, kq.viTri], b: true});
  vtVe_(sh, rows, W, [45, 230, 250, 130, 160, 140, 140, 110, 80, 80, 200, 60]);
  if (rules.length) { // một lệnh cho cả cột E vùng mục xác nhận
    const r0 = rules[0].r, r1 = rules[rules.length - 1].r, dv = Array.from({length: r1 - r0 + 1}, () => [null]);
    rules.forEach(x => { dv[x.r - r0][0] = x.rule; });
    sh.getRange(r0, 5, dv.length, 1).setDataValidations(dv);
  }
  sh.hideColumns(VT_KT_KEY);
}

// --- 6b. Đơn Đặt Vật Tư ---
// Cột: A STT, B Tên, C Quy cách, D Màu, E ĐVT, F Nhu cầu, G Tồn, H SL đặt, I Đơn giá, J Thành tiền, K NCC, L khóa (ẩn), M SL tự tính lần trước (ẩn)
const VT_DON_W = 13;
function vtDocDon_(sh) {
  const out = {ngay: '', phuTrach: '', ncc: '', ghiChu: '', auto: {}, tay: []};
  const last = sh.getLastRow();
  if (last < 1) return out;
  let bang = false;
  sh.getRange(1, 1, last, Math.min(VT_DON_W, sh.getMaxColumns())).getValues().forEach(r => {
    const a = vtTxt_(r[0]), b = vtTxt_(r[1]);
    if (a === 'ngay dat') out.ngay = r[2];
    else if (a === 'nguoi phu trach') out.phuTrach = r[2];
    else if (a === 'danh sach nha cung cap') out.ncc = r[2];
    else if (a === 'ghi chu dat hang') out.ghiChu = r[2];
    if (a === 'stt' && b.indexOf('ten vat tu') === 0) { bang = true; return; }
    if (!bang) return;
    if (b === 'tong cong') { bang = false; return; }
    const key = vtStr_(r[11]);
    if (key) out.auto[key] = {G: r[6], H: r[7], I: r[8], K: r[10], M: r[12]};
    else if ([1, 2, 3, 4, 5, 6, 7, 8, 10].some(c => vtStr_(r[c]) !== '')) out.tay.push(r.slice(0, 11));
  });
  return out;
}
function vtGhiDon_(sh, q, kq, lines, cu, luc) {
  const W = VT_DON_W, rows = [];
  const nhap = v => ({v, bg: VT.cNhap});
  rows.push({c: ['ĐƠN ĐẶT VẬT TƯ'], b: true, nw: true, fc: VT.cDam});
  rows.push({c: ['Công trình', '', q.khach], nw: true});
  rows.push({c: ['Địa chỉ thi công', '', q.diaChi], nw: true});
  rows.push({c: ['Ngày đặt', '', nhap(cu.ngay)], nw: true});
  rows.push({c: ['Người phụ trách', '', nhap(cu.phuTrach)], nw: true});
  rows.push({c: ['Danh sách nhà cung cấp', '', nhap(cu.ncc), 'cách nhau dấu phẩy – dùng cho cột Nhà cung cấp'], nw: true});
  rows.push(vtCoTrang_(kq.chan, luc));
  rows.push({c: ['Nền xanh = được sửa. Tính lại vẫn giữ: tồn, SL đặt đã sửa, đơn giá, nhà cung cấp và các dòng tự thêm (điền vào dòng trống).'], fc: VT.cXam, nw: true});
  rows.push({c: ['STT', 'Tên vật tư', 'Quy cách', 'Màu', 'ĐVT', 'Nhu cầu tính', 'Tồn dùng được', 'SL đặt', 'Đơn giá nhập', 'Thành tiền', 'Nhà cung cấp', 'khóa', 'tự tính'],
    bg: VT.cDam, fc: VT.cTrang, b: true});
  const dau = rows.length + 1;
  let stt = 0;
  const L = vtLocal_(sh.getParent()); // [06-12] file vi_VN cần dấu ';' trong công thức
  const tt = r => L('=IF(OR(H' + r + '="",I' + r + '=""),"",H' + r + '*I' + r + ')');
  const tom = []; // [TKLoi] các dòng đơn cho Web (đúng số đang ghi trên sheet)
  const ghiTom = (ten, quyCach, mau, dvt, can, ton, dat, gia, ncc, tay) => {
    const a = vtNum_(dat), b = vtNum_(gia);
    tom.push({ten: vtStr_(ten), quyCach: vtStr_(quyCach), mau: vtStr_(mau), dvt: vtStr_(dvt), can: can === null || can === '' ? null : can,
      ton: vtStr_(ton), dat: vtStr_(dat), gia: isFinite(b) ? b : null, tien: isFinite(a) && isFinite(b) && vtStr_(dat) !== '' && vtStr_(gia) !== '' ? a * b : null,
      ncc: vtStr_(ncc), tay: !!tay});
  };
  lines.forEach(x => {
    const p = cu.auto[x.key] || {};
    const ton = p.G === undefined ? '' : p.G;
    const tu = x.need === null || x.need === undefined ? '' : Math.max(0, x.need - (vtNum_(ton) > 0 ? vtNum_(ton) : 0));
    const suaTay = p.H !== undefined && vtStr_(p.H) !== '' && vtStr_(p.H) !== vtStr_(p.M);
    const r = rows.length + 1;
    rows.push({c: [++stt, x.ten, x.quyCach, x.mau, x.dvt, x.need === null ? '' : x.need, nhap(ton), nhap(suaTay ? p.H : tu),
      nhap(p.I === undefined ? '' : p.I), tt(r), nhap(p.K === undefined ? '' : p.K), x.key, tu]});
    ghiTom(x.ten, x.quyCach, x.mau, x.dvt, x.need === undefined ? null : x.need, ton, suaTay ? p.H : tu, p.I, p.K, false);
  });
  const tay = cu.tay.concat(Array.from({length: 5}, () => []));
  tay.forEach(t => {
    const r = rows.length + 1, c = [++stt];
    for (let i = 1; i <= 10; i++) c.push(i === 9 ? tt(r) : nhap(t[i] === undefined ? '' : t[i]));
    rows.push({c});
    if (t.length) ghiTom(t[1], t[2], t[3], t[4], vtStr_(t[5]) === '' ? null : t[5], t[6], t[7], t[8], t[10], true);
  });
  const cuoi = rows.length;
  rows.push({c: ['', 'TỔNG CỘNG', '', '', '', '', '', '', '', '=SUM(J' + dau + ':J' + cuoi + ')'], b: true, bg: VT.cMuc});
  rows.push({c: []});
  rows.push({c: ['Ghi chú đặt hàng', '', nhap(cu.ghiChu)]});
  rows.push({c: ['Giá trên báo giá khách là giá BÁN, không dùng làm đơn giá nhập. Sập/keo/bát tính theo quy tắc MS-1.1; xem sheet ' + VT.shKiemTra + ' để biết nguồn số liệu.'], fc: VT.cXam, nw: true});
  vtVe_(sh, rows, W, [45, 170, 260, 80, 55, 90, 90, 80, 110, 120, 150, 60, 60]);
  sh.getRange(dau, 6, cuoi - dau + 2, 5).setNumberFormat('#,##0.##');
  const ds = vtStr_(cu.ncc).split(/[,;\n]/).map(vtStr_).filter(Boolean);
  if (ds.length) sh.getRange(dau, 11, cuoi - dau + 1, 1).setDataValidation(vtDsRule_(ds, true));
  sh.hideColumns(12, 2);
  return tom;
}

// --- 6c. Cắt Sập ---
function vtGhiCat_(sh, q, kq, plan, luc) {
  const rows = [];
  const maxP = Math.max(4, ...plan.groups.map(g => g.mau.length));
  const W = Math.max(7, maxP + 4);
  const nhan = p => (p.kind === 'N' ? 'N ' : 'D ') + p.len;
  rows.push({c: ['CẮT SẬP CHI TIẾT – PHIẾU GIAO THỢ'], b: true, nw: true, fc: VT.cDam});
  rows.push({c: ['Công trình', '', q.khach + (q.diaChi ? ' – ' + q.diaChi : '') + (kq.mauSap ? ' • sập ' + kq.mauSap : '')], nw: true});
  if (kq.sonNgoai) rows.push({c: ['SẬP SƠN NGOÀI: BẢNG NÀY CHỈ ĐỂ THAM KHẢO, CHƯA GIAO THỢ (MS-04 chưa chốt quy trình phôi sơn)'], bg: VT.cDo, fc: VT.cChuDo, b: true, nw: true});
  rows.push(vtCoTrang_(kq.chan, luc));
  if (!kq.coLot) {
    rows.push({c: ['Không có kính lọt khung → không cần cắt sập.'], nw: true});
    vtVe_(sh, rows, W, [70, 80]);
    return;
  }
  rows.push({c: ['Tổng quan', '', kq.dem.lot + ' tấm lọt khung • ' + kq.pieces.length + ' đoạn • ' + vtSo_(plan.total) + ' mm • ' + plan.bars.length +
    ' cây 6 m (xếp ' + vtSo_(VT.kho) + ' mm, chừa ' + VT.duPhong + ' mm/cây) • tối thiểu theo lý thuyết ' + plan.lb + ' cây • ước tính phác (6.000 mm) ' + plan.phac +
    ' cây • ' + plan.groups.length + ' nhóm sơ đồ'], nw: true});
  rows.push({c: ['Cách cắt', '', 'Cắt hết từng nhóm cây cùng sơ đồ; mỗi cây cắt NGANG (N) trước, DỌC (D) sau; không nối đoạn. Phần dư chỉ để báo, không tự bỏ.'], nw: true});
  rows.push({c: []});
  rows.push({c: ['A. BẢNG NHÓM CẮT'], bg: VT.cMuc, b: true, nw: true});
  rows.push({c: ['Nhóm', 'Cây số', 'Số cây', 'Trình tự cắt trên 1 cây', 'Vết cắt (mm từ đầu cây)', 'Dùng (mm)', 'Dư (mm)'], bg: VT.cDam, fc: VT.cTrang, b: true});
  plan.groups.forEach(g => {
    let cum = 0;
    const vet = g.mau.map(p => (cum += p.len));
    rows.push({c: [g.ten, g.tu === g.den ? g.tu : g.tu + '–' + g.den, g.n, g.mau.map(nhan).join(' → '), vet.join(' • '), g.dung, g.du]});
  });
  rows.push({c: ['', 'TỔNG', plan.bars.length, '', '', plan.total, plan.groups.reduce((s, g) => s + g.du * g.n, 0)], b: true});
  rows.push({c: []});
  rows.push({c: ['B. CẮT HẾT TỪNG LOẠI SỐ ĐO'], bg: VT.cMuc, b: true, nw: true});
  rows.push({c: ['Loại', 'Số đo (mm)', 'Số đoạn', 'Nằm ở nhóm'], bg: VT.cDam, fc: VT.cTrang, b: true});
  const loai = new Map();
  plan.groups.forEach(g => g.mau.forEach(p => {
    const k = p.kind + ':' + p.len;
    if (!loai.has(k)) loai.set(k, {kind: p.kind, len: p.len, n: 0, o: new Map()});
    const x = loai.get(k); x.n += g.n; x.o.set(g.ten, (x.o.get(g.ten) || 0) + g.n);
  }));
  [...loai.values()].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'N' ? -1 : 1) || b.len - a.len).forEach(x => {
    rows.push({c: [x.kind === 'N' ? 'Ngang' : 'Dọc', x.len, x.n, [...x.o].map(e => e[0] + ': ' + e[1]).join(' • ')], bg: x.kind === 'N' ? VT.cNgang : VT.cDoc});
  });
  rows.push({c: []});
  rows.push({c: ['C. CHI TIẾT TỪNG CÂY (đoạn → nhóm kính / hàng báo giá)'], bg: VT.cMuc, b: true, nw: true});
  const hd = ['Cây', 'Nhóm'];
  for (let i = 1; i <= maxP; i++) hd.push('Đoạn ' + i);
  hd.push('Dùng', 'Dư');
  rows.push({c: hd, bg: VT.cDam, fc: VT.cTrang, b: true});
  plan.groups.forEach(g => g.bars.forEach(b => {
    const c = [b.so, g.ten];
    for (let i = 0; i < maxP; i++) {
      const p = b.pieces[i];
      c.push(p ? {v: nhan(p) + ' · ' + p.nhom + ' h' + p.row, bg: p.kind === 'N' ? VT.cNgang : VT.cDoc} : '');
    }
    c.push(g.dung, g.du);
    rows.push({c});
  }));
  const widths = [70, 80, 70];
  for (let i = 3; i < W; i++) widths.push(i === 3 ? 230 : 130);
  vtVe_(sh, rows, W, widths);
}
