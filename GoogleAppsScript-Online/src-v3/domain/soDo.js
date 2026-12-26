/**
 * domain/soDo.js — số đo theo tầng/tấm (DU-LIEU.md, bảng SoDo).
 * Thay cho công thức của Bảng Số Liệu Gốc (E = Rộng×Cao/1e6, G = E×SL) và Bảng Đặt Hàng Nhà Máy (Rộng−15, Cao−15).
 *
 * soDo = { tang: [{ id, ten, viTri ('Trệt', 'Tum'…, có thể trống), kieuLap: 'lot_khung'|'phu_bi'|'khung_hem'|'tuy_chinh', truRong, truCao, loaiKinh,
 *                   tam: [{ id, kyHieu, rong, cao, sl, ghiChuNM, truRong, truCao, hinhVe, kieuLap }] }],
 *          (tam.kieuLap, GĐ13c 17/12/2026: kiểu lắp riêng của tấm; trống = theo tầng. Kiểu tầng là mặc định cho mọi tấm của tầng)
 *          (hinhVe '1' = tấm cần hình vẽ riêng khi đặt nhà máy, 15/12/2026: báo giá vẫn dùng số đo; đơn đặt kính bỏ số, kèm hình vẽ của tầng)
 *          (4 cạnh, GĐ15 23/12/2026: rong = rộng trên, rong2 = rộng dưới, cao = cao trái, cao2 = cao phải, cheo = đường chéo
 *           góc trên trái → góc dưới phải. rong2 / cao2 trống = bằng cạnh kia. Xem tinhCanh())
 *          phuKien: [{ id, ten, donVi, sl }],
 *          nghiemThu: { <id tấm>: { rong, cao, sl } } }
 */
const DomSoDo = (function () {
  'use strict';
  const C = () => DomChung;
  const TRU_MAC_DINH = { rong: 15, cao: 15 };
  // Ngưỡng "Cần xem lại" (mm). Tấm 1×1 hay 10×10 thường là dòng phụ kiện gõ nhầm vào bảng kính.
  const NGUONG = { nho: 100, lon: 6000 };
  const LY_DO = {
    trong: 'Tấm trống (chưa có rộng, cao)',
    thieu_chieu: 'Thiếu rộng hoặc cao',
    so_sai: 'Rộng/cao không phải số dương',
    kich_thuoc_nho: 'Kích thước nhỏ bất thường (dưới ' + NGUONG.nho + ' mm)',
    kich_thuoc_lon: 'Kích thước lớn bất thường (trên ' + NGUONG.lon + ' mm)',
    sl_sai: 'Số lượng trống, âm hoặc lẻ',
    nm_am: 'Trừ xong kích thước nhà máy ≤ 0',
    trung_id: 'Trùng mã tấm (lỗi dữ liệu)',
    cheo_sai: 'Đường chéo không khớp 4 cạnh (diện tích nhà máy tạm tính theo cạnh trung bình)',
    cheo_la: 'Đường chéo khác nhiều so với tấm vuông cùng cỡ, kiểm tra lại'
  };
  // Hai rộng (hoặc hai cao) lệch nhau tới mức này (mm) vẫn coi là bằng, lấy trung bình (sếp chốt 23/12/2026). Hơn mức này = tấm lệch.
  const LECH_TOI_DA = 20;

  const TEN_KIEU = { lot_khung: 'Lọt khung', phu_bi: 'Phủ khung (phủ bì)', khung_hem: 'Khung hèm', tuy_chinh: 'Tùy chỉnh' };
  // Mức trừ cố định theo kiểu lắp (khi tầng / tấm không ghi mức trừ riêng). Phủ khung: không trừ.
  // Khung hèm: rộng giữ nguyên, cao trừ 25 mm (góp ý khách 13/12/2026, thay cho "không trừ").
  const TRU_THEO_KIEU = { phu_bi: { rong: 0, cao: 0 }, khung_hem: { rong: 0, cao: 25 } };
  /**
   * Chữ kiểu lắp → { kieuLap, truRong, truCao }: "Lọt khung", "Phủ khung (phủ bì)", "Phủ bì", "Không trừ", "Khung hèm", "Tùy chỉnh 10/20", "Trừ 10/20".
   * Không hiểu → null. chat = true: cả ô phải bắt đầu bằng chữ kiểu lắp (dò trong hàng dán không có tiêu đề, để "Mài xiết" không bị đọc nhầm).
   */
  function docKieu(v, chat) {
    const f = C().fold(v);
    if (!f) return null;
    if (chat && !/^(lot ?khung|phu ?(bi|khung)|khung ?hem|khong tru|tuy chinh|tru \d)/.test(f)) return null;
    if (/khung ?hem/.test(f)) return { kieuLap: 'khung_hem' };
    if (/phu ?(bi|khung)|khong tru/.test(f)) return { kieuLap: 'phu_bi' };
    const m = /(\d+(?:[.,]\d+)?)\s*[\/x×*\-]\s*(\d+(?:[.,]\d+)?)/.exec(f);
    if (m) return { kieuLap: 'tuy_chinh', truRong: C().so(m[1]), truCao: C().so(m[2]) };
    if (/^lot/.test(f)) return { kieuLap: 'lot_khung' };
    return null;
  }
  // Kiểu lắp đoán theo tên nhóm khi không ghi: "Tr1", "PB", "Phủ khung" → phủ khung; "Khung hèm" → khung hèm; còn lại lọt khung.
  const kieuTheoTen = ten => (/khung ?hem/.test(C().fold(ten)) ? 'khung_hem' : laPhu(ten) ? 'phu_bi' : 'lot_khung');
  // Khóa so sánh hai kiểu lắp (Tùy chỉnh khác mức trừ là khác kiểu).
  const khoaKieu = k => (!k ? '' : k.kieuLap === 'tuy_chinh' ? 'tuy_chinh:' + k.truRong + '/' + k.truCao : k.kieuLap || 'lot_khung');
  // Vị trí tầng có sẵn trong ô gợi ý; quản trị thêm chỗ khác ở Cài đặt → Danh mục → Vị trí tầng (loại "vi_tri_tang").
  const VI_TRI = ['Hầm', 'Trệt', 'Lửng', 'Tầng 1', 'Tầng 2', 'Tầng 3', 'Tầng 4', 'Tầng 5', 'Tum'];
  function dsViTri(them) {
    const co = new Set(VI_TRI.map(v => C().fold(v)));
    return VI_TRI.concat((them || []).filter(t => { const f = C().fold(t); if (!f || co.has(f)) return false; co.add(f); return true; }));
  }
  // Tên tầng để thợ phân biệt: "Trệt · T1" (vị trí trước, tên sau; trùng nhau thì ghi một lần).
  function tenTang(t) {
    const vt = String((t && t.viTri) || '').trim(), ten = String((t && t.ten) || '').trim();
    return vt && ten && C().fold(vt) !== C().fold(ten) ? vt + ' · ' + ten : vt || ten;
  }
  // Dòng tiêu đề tầng trên bản in: "Trệt · T1 · Lọt khung". Tên tầng đã là kiểu lắp ("Phủ bì") thì không ghi hai lần. Tùy chỉnh là cách trừ nội bộ: không in.
  function tieuDeTang(t) {
    const kieu = (t && t.kieuLap) || 'lot_khung', f = C().fold(t && t.ten), nhan = kieu === 'tuy_chinh' ? '' : TEN_KIEU[kieu];
    const RE = kieu === 'phu_bi' ? /^phu ?(bi|khung)/ : kieu === 'khung_hem' ? /^khung ?hem/ : /^lot ?khung/;
    if (!nhan || !RE.test(f)) return [tenTang(t), nhan].filter(Boolean).join(' · ');
    return /^(phu ?(bi|khung)|lot ?khung|khung ?hem)( \(phu bi\))?$/.test(f) ? [String(t.viTri || '').trim(), nhan].filter(Boolean).join(' · ') : tenTang(t);
  }

  function rong() { return { tang: [], phuKien: [], nghiemThu: {} }; }
  function chuan(sd) {
    const o = sd && typeof sd === 'object' ? sd : {};
    return { tang: Array.isArray(o.tang) ? o.tang.map(t => Object.assign({}, t, { tam: Array.isArray(t.tam) ? t.tam : [] })) : [],
      phuKien: Array.isArray(o.phuKien) ? o.phuKien : [], nghiemThu: o.nghiemThu && typeof o.nghiemThu === 'object' ? o.nghiemThu : {} };
  }

  // Kiểu lắp của một tấm: kiểu riêng của tấm (GĐ13c) → kiểu tầng → Lọt khung.
  const kieuTam = (tam, tang) => (tam && KIEU_LAP.indexOf(tam.kieuLap) >= 0 ? tam.kieuLap : (tang && tang.kieuLap) || 'lot_khung');
  // Mức trừ của một tấm: tấm (nếu ghi) → tầng → theo kiểu lắp (TRU_THEO_KIEU) → mặc định Lọt khung.
  // Tấm khác kiểu tầng (GĐ13c): Phủ khung / Khung hèm trừ theo kiểu, Lọt khung trừ mặc định, Tùy chỉnh lấy mức ghi ở tấm
  // (chưa ghi thì mức của tầng nếu tầng là Lọt khung, không thì mặc định). Mức trừ của tầng chỉ áp cho tấm cùng kiểu tầng.
  function muTru(tam, tang, md) {
    const so = C().so, m = md || TRU_MAC_DINH, kieu = kieuTam(tam, tang), kTang = tang.kieuLap || 'lot_khung';
    const dungTang = kieu === kTang || (kieu === 'tuy_chinh' && kTang === 'lot_khung');
    const tuTang = k => {
      const v = dungTang ? so(tang[k]) : null;
      if (v !== null) return v;
      const ck = k === 'truRong' ? 'rong' : 'cao', co = TRU_THEO_KIEU[kieu];
      return co ? co[ck] : so(m[ck]) || 0;
    };
    const r = so(tam.truRong), c = so(tam.truCao);
    return { rong: r !== null ? r : tuTang('truRong'), cao: c !== null ? c : tuTang('truCao') };
  }

  const coGo = v => v !== null && v !== undefined && String(v).trim() !== '';
  // Ô đánh dấu (tấm cần hình vẽ): '1', true, ô tích của Sheets (TRUE), "x", "Có", "✓" → có.
  const laCo = v => v === true || v === 1 || /^(1|x|v|co|true|yes|y|ok|\u2713|\u2714|\u2611)$/.test(C().fold(v));
  const laTrong = t => !coGo(t.rong) && !coGo(t.cao) && !coGo(t.rong2) && !coGo(t.cao2);

  // ---------- 4 cạnh (GĐ15) ----------
  const CANH = ['rong2', 'cao2', 'cheo'];
  // Các ô 4 cạnh có số của một tấm (bỏ ô trống): { rong2, cao2, cheo } để chép sang tấm mới.
  // Ô ghi hai cạnh "1284 / 1310" (hoặc "1.284/1.310") → [1284, 1310]; ô khác → null.
  function tachHai(v) {
    const m = /^\s*(\d[\d.,]*)\s*\/\s*(\d[\d.,]*)\s*$/.exec(String(v === null || v === undefined ? '' : v));
    const a = m && C().soDuong(m[1]), b = m && C().soDuong(m[2]);
    return m && a !== null && b !== null && a >= NGUONG.nho && b >= NGUONG.nho ? [a, b] : null;
  }
  const canhCua = t => { const o = {}; CANH.forEach(k => { const v = t ? t[k] : null; if (v !== null && v !== undefined && v !== '') o[k] = v; }); return o; };
  /**
   * Một cặp cạnh đối nhau (rộng trên / dưới hoặc cao trái / phải). Chỉ có một số thì cạnh kia bằng nó.
   * Lệch ≤ LECH_TOI_DA: coi bằng nhau, lấy trung bình làm tròn đến mm (0,5 lên). Lệch hơn: giữ hai số, báo giá lấy số lớn.
   * → { v (số báo giá), hai: [cạnh 1, cạnh 2] dùng cho nhà máy, lech (mm), laLech } ; v = null khi chưa có số nào.
   */
  function capCanh(a, b) {
    if (a === null && b === null) return { v: null, hai: [null, null], lech: 0, laLech: false };
    if (a === null || b === null) { const x = a === null ? b : a; return { v: x, hai: [x, x], lech: 0, laLech: false }; }
    const lech = C().gon(Math.abs(a - b));
    if (lech > LECH_TOI_DA) return { v: Math.max(a, b), hai: [a, b], lech, laLech: true };
    const tb = Math.round((a + b) / 2);
    return { v: tb, hai: [tb, tb], lech, laLech: false };
  }
  // Diện tích tam giác theo 3 cạnh (Heron); 3 cạnh không thành tam giác → null.
  function heron(a, b, c) {
    const s = (a + b + c) / 2, x = s * (s - a) * (s - b) * (s - c);
    return x > 0 ? Math.sqrt(x) : null;
  }
  /**
   * Diện tích tứ giác (mm²) theo 4 cạnh và đường chéo góc trên trái → góc dưới phải: hai tam giác
   * (rộng trên, cao phải, chéo) và (rộng dưới, cao trái, chéo). Không khớp → null.
   */
  function dienTich4(rTren, rDuoi, cTrai, cPhai, cheo) {
    const a = heron(rTren, cPhai, cheo), b = heron(rDuoi, cTrai, cheo);
    return a === null || b === null ? null : a + b;
  }
  /**
   * Kích thước nhà máy của tấm lệch: trừ từng cạnh (rộng trừ truRong, cao trừ truCao).
   * Đường chéo nhà máy: tấm thu nhỏ đều nên chéo² giảm đúng bằng phần giảm của (rộng TB² + cao TB²).
   * Diện tích: có đường chéo khớp thì theo đúng hình (Heron), không thì rộng TB × cao TB.
   * → { rTren, rDuoi, cTrai, cPhai, cheo, dienTich (mm²), cheoSai } hoặc null khi trừ xong ≤ 0.
   */
  function nhaMay4(pr, pc, cheo, tru) {
    const rT = pr.hai[0] - tru.rong, rD = pr.hai[1] - tru.rong, cT = pc.hai[0] - tru.cao, cP = pc.hai[1] - tru.cao;
    if (Math.min(rT, rD, cT, cP) <= 0) return null;
    const tb = (x, y) => (x + y) / 2, rTB = tb(rT, rD), cTB = tb(cT, cP);
    let ch = null, dt = null, cheoSai = false;
    if (cheo !== null) {
      const goc = tb(pr.hai[0], pr.hai[1]) ** 2 + tb(pc.hai[0], pc.hai[1]) ** 2, x = cheo * cheo - goc + rTB * rTB + cTB * cTB;
      if (dienTich4(pr.hai[0], pr.hai[1], pc.hai[0], pc.hai[1], cheo) === null || x <= 0) cheoSai = true;
      else { ch = Math.round(Math.sqrt(x)); dt = dienTich4(rT, rD, cT, cP, ch); if (dt === null) { ch = null; cheoSai = true; } }
    }
    return { rTren: rT, rDuoi: rD, cTrai: cT, cPhai: cP, cheo: ch, dienTich: dt !== null ? dt : rTB * cTB, cheoSai };
  }

  /**
   * Tính toàn bộ: từng dòng tấm, theo tầng, tổng. opts.truMacDinh = {rong, cao} (CauHinh).
   * Tấm trống không được đánh số, không vào tổng. Phụ kiện không vào SL, không vào m² (giống TỔNG của file mẫu).
   */
  function tinh(sdVao, opts) {
    const K = C(), sd = chuan(sdVao), md = (opts && opts.truMacDinh) || TRU_MAC_DINH;
    const dong = [], tang = [], canXem = [], ids = new Set();
    let stt = 0;
    sd.tang.forEach(tg => {
      const cuaTang = [];
      tg.tam.forEach(tam => {
        const lyDo = [];
        if (ids.has(tam.id)) lyDo.push('trung_id'); ids.add(tam.id);
        if (laTrong(tam)) { canXem.push({ tangId: tg.id, tamId: tam.id, stt: null, lyDo: ['trong'] }); return; }
        // 4 cạnh (GĐ15): r, c là số báo giá (bằng nhau / lệch ≤ 20 mm: trung bình; lệch hơn: cạnh lớn).
        const KHOA_SO = ['rong', 'rong2', 'cao', 'cao2', 'cheo'], so = {};
        KHOA_SO.forEach(k => { so[k] = K.soDuong(tam[k]); });
        const pr = capCanh(so.rong, so.rong2), pc = capCanh(so.cao, so.cao2), r = pr.v, c = pc.v, lech = pr.laLech || pc.laLech;
        const cacSo = KHOA_SO.filter(k => k !== 'cheo').map(k => so[k]).filter(v => v !== null);
        if (KHOA_SO.some(k => coGo(tam[k]) && so[k] === null)) lyDo.push('so_sai');
        else if (r === null || c === null) lyDo.push('thieu_chieu');
        if (cacSo.some(v => v < NGUONG.nho)) lyDo.push('kich_thuoc_nho');
        if (cacSo.some(v => v > NGUONG.lon)) lyDo.push('kich_thuoc_lon');
        let sl = K.so(tam.sl);
        if (sl === null || sl <= 0 || Math.floor(sl) !== sl) { lyDo.push('sl_sai'); if (sl === null || sl < 0) sl = 0; }
        const m2Tam = r !== null && c !== null ? K.gon(r * c / 1e6) : null; // không bao giờ âm (YC-019)
        const tru = muTru(tam, tg, md);
        let nmRong = null, nmCao = null, nmM2Tam = null, nmCanh = null;
        if (r !== null && c !== null && lech) {
          const n = nhaMay4(pr, pc, so.cheo, tru);
          if (!n) lyDo.push('nm_am');
          else {
            nmCanh = { rTren: K.gon(n.rTren), rDuoi: K.gon(n.rDuoi), cTrai: K.gon(n.cTrai), cPhai: K.gon(n.cPhai), cheo: n.cheo };
            nmRong = Math.max(nmCanh.rTren, nmCanh.rDuoi); nmCao = Math.max(nmCanh.cTrai, nmCanh.cPhai); nmM2Tam = K.gon(n.dienTich / 1e6);
            if (n.cheoSai) lyDo.push('cheo_sai');
            else if (so.cheo !== null) {
              const vuong = Math.hypot((pr.hai[0] + pr.hai[1]) / 2, (pc.hai[0] + pc.hai[1]) / 2);
              if (Math.abs(so.cheo - vuong) > vuong * 0.05) lyDo.push('cheo_la');
            }
          }
        } else if (r !== null && c !== null) {
          nmRong = K.gon(r - tru.rong); nmCao = K.gon(c - tru.cao);
          if (nmRong <= 0 || nmCao <= 0) { lyDo.push('nm_am'); nmRong = nmCao = null; }
          nmM2Tam = nmRong !== null ? K.gon(nmRong * nmCao / 1e6) : null;
        }
        // Số đo 4 cạnh như thợ nhập (cạnh trống = bằng cạnh kia); null khi tấm chỉ có rộng, cao.
        const canh = coGo(tam.rong2) || coGo(tam.cao2) ? { rTren: so.rong !== null ? so.rong : pr.v, rDuoi: so.rong2 !== null ? so.rong2 : pr.v,
          cTrai: so.cao !== null ? so.cao : pc.v, cPhai: so.cao2 !== null ? so.cao2 : pc.v, cheo: lech ? so.cheo : null, lechRong: pr.lech, lechCao: pc.lech, laLechRong: pr.laLech, laLechCao: pc.laLech } : null;
        stt++;
        const kieu = kieuTam(tam, tg);
        const d = { stt, tangId: tg.id, tangTen: tg.ten || '', tangViTri: tg.viTri || '', kieuLap: kieu, kieuTang: tg.kieuLap || 'lot_khung', kieuRieng: kieu !== (tg.kieuLap || 'lot_khung'), tamId: tam.id,
          kyHieu: tam.kyHieu || '', rong: r, cao: c, sl, m2Tam, m2: m2Tam === null ? null : K.gon(m2Tam * sl),
          truRong: tru.rong, truCao: tru.cao, nmRong, nmCao, nmM2Tam, nmM2: nmM2Tam === null ? null : K.gon(nmM2Tam * sl),
          ghiChuNM: tam.ghiChuNM || '', hinhVe: laCo(tam.hinhVe), lech, canh, nmCanh, lyDo };
        dong.push(d); cuaTang.push(d);
        if (lyDo.length) canXem.push({ tangId: tg.id, tamId: tam.id, stt, lyDo });
      });
      tang.push({ id: tg.id, ten: tg.ten || '', viTri: tg.viTri || '', kieuLap: tg.kieuLap || 'lot_khung', honHop: cuaTang.some(d => d.kieuRieng), soTam: K.cong(cuaTang.map(d => d.sl)),
        m2: K.cong(cuaTang.map(d => d.m2)), nmM2: K.cong(cuaTang.map(d => d.nmM2)) });
    });
    const phuKien = sd.phuKien.map(p => ({ id: p.id, ten: String(p.ten || '').trim(), donVi: p.donVi || '', sl: K.so(p.sl) }));
    return { dong, tang, phuKien, canXem,
      tongTam: K.cong(dong.map(d => d.sl)), tongM2: K.cong(dong.map(d => d.m2)), nmTongM2: K.cong(dong.map(d => d.nmM2)),
      soTang: sd.tang.length, soHinhVe: dong.filter(d => d.hinhVe).length, soLech: dong.filter(d => d.lech).length };
  }
  // Hai cạnh đối nhau thành chữ: bằng nhau → "1284", khác → "1284 / 1290" (trên / dưới, trái / phải).
  const chuCap = (a, b) => (a === null || a === undefined ? null : b === null || b === undefined || a === b ? a : a + ' / ' + b);

  // Bỏ các tấm trống (cả rộng và cao đều trống). Trả {soDo, soXoa}.
  function donTamTrong(sdVao) {
    const sd = chuan(sdVao);
    let soXoa = 0;
    sd.tang.forEach(t => { const n = t.tam.length; t.tam = t.tam.filter(x => !laTrong(x)); soXoa += n - t.tam.length; });
    return { soDo: sd, soXoa };
  }

  // ---------- Dán số đo: đọc tấm và tầng ----------
  const laPhu = v => /^(tr(?![a-z])|pb|phu ?(bi|khung))/.test(C().fold(v)); // ký hiệu Tr…, PB… = phủ khung, không trừ
  const RE_MA_TANG = /^(t\s?\d{1,2}|(tr|pb)\s?\d{0,2})$/i; // tên tầng kiểu mã: T1, Tr, PB2
  const RE_VI_TRI = /^(?:(?:tang|lau)\s*\d{1,2}(?:\s*[-+,&]\s*\d{1,2}(?![\d.,]*\s*x|\d))*|(?:tang\s*)?(?:ham|tret|lung|tum)|san thuong|(?:tang\s*)?ap mai|gac(?: lung| xep)?)(?![a-z0-9])/;
  // Dòng kết thúc bằng ":" nhưng là thông tin chung, không phải tên chỗ lắp.
  const RE_THONG_TIN = /^(ngay|khach|anh |chi |co |chu |dia chi|sdt|dt|dien thoai|so do|so lieu|kich thuoc|kt|tong|cong trinh|ghi chu|luu y|note|kinh|sap|mau|phu kien|gui|nguoi)/;
  const gotDau = s => s.replace(/^[\s:;.,|·•*#+()\[\]\/\-–—]+|[\s:;.,|·•*#+()\[\]\/\-–—]+$/g, '');
  const gonChu = s => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim(); // NFC: fold() giữ nguyên độ dài, cắt đúng chỗ

  // "Tầng 1 - T1" → { viTri: 'Tầng 1', con: ' - T1' }; không bắt đầu bằng vị trí tầng → null. them = vị trí thêm ở danh mục.
  function docViTri(chu, them) {
    const f = C().fold(chu);
    const rieng = (them || []).map(gonChu).filter(v => { const k = C().fold(v); return k && f.indexOf(k) === 0 && !/[a-z0-9]/.test(f.charAt(k.length)); }).sort((a, b) => b.length - a.length)[0];
    if (rieng) return { viTri: rieng, con: chu.slice(rieng.length) };
    const m = RE_VI_TRI.exec(f);
    if (!m) return null;
    const ten = m[0].replace(/^tang\s*(?=ham|tret|lung|tum)/, '').replace(/^([a-z]+)\s*(\d)/, '$1 $2');
    const goc = chu.slice(0, m[0].length).replace(/^(\D+?)\s*(\d)/, '$1 $2');
    return { viTri: VI_TRI.find(v => C().fold(v) === ten) || goc.charAt(0).toUpperCase() + goc.slice(1), con: chu.slice(m[0].length) };
  }
  // "Trệt · T1 · Lọt khung (12 tấm)" → { viTri: 'Trệt', ten: 'T1', kieu: 'lot_khung' }
  function tachDauTang(chuVao, them) {
    const chu = gonChu(chuVao), v = docViTri(chu, them);
    let con = v ? v.con : chu, kieu = '';
    for (let m; (m = /phu ?(?:bi|khung)|lot ?khung|khung ?hem/.exec(C().fold('|' + con)));) { // '|' giữ khoảng trắng đầu khỏi bị fold() cắt
      kieu = kieu || { p: 'phu_bi', l: 'lot_khung', k: 'khung_hem' }[m[0].charAt(0)];
      con = con.slice(0, m.index - 1) + '|' + con.slice(m.index - 1 + m[0].length);
    }
    const ten = con.split(/[·|;]/).map(gotDau).filter(t => t && !/^\d+ ?(tam|m2|m²)/.test(C().fold(t)))[0] || '';
    return { viTri: v ? v.viTri : '', ten: ten.replace(/\s*\(?\d+ ?tấm\)?$/i, ''), kieu };
  }
  // Một dòng không có kích thước có phải tiêu đề tầng không: "Tầng 1", "Trệt:", "T2:", "Phủ bì", "Ban công:". Không phải → null.
  function docTieuDe(line, them) {
    const o = line.split('\t').map(gonChu).filter(Boolean), dau = (o[0] || '').replace(/^[\s*#•+\-–]+/, '').replace(/^(\d+|[ivx]+)\s*[.)]\s*/i, '');
    if (!dau || o.slice(1).some(x => C().so(x) === null)) return null;
    const d = tachDauTang(dau, them);
    if (d.viTri) { if (d.ten.length > 25) d.ten = ''; return d; }
    if (o.length > 1) return null;
    if (d.kieu ? !d.ten || RE_MA_TANG.test(d.ten) : RE_MA_TANG.test(d.ten)) return d;
    if (/:$/.test(dau) && d.ten && d.ten.length <= 40 && !RE_THONG_TIN.test(C().fold(dau)) && !/\d\s*[\/]\s*\d/.test(dau)) return { viTri: d.ten, ten: '', kieu: d.kieu };
    return null;
  }

  /**
   * Phân tích chữ dán vào (Excel, Zalo, ghi tay). Nhận:
   *   "1284x1823x2", "1284 × 1823", "T1 1284*1823 sl 2", "T1<tab>1284<tab>1823<tab>1", nhiều tấm trên một dòng "1284x1823, 1290x1823x2",
   *   tấm 4 cạnh (GĐ15): "1284/1310x1823/1830x2 chéo 2240" (rộng trên / dưới × cao trái / phải); bảng có cột Rộng dưới, Cao phải, Chéo,
   *   hoặc ô ghi hai số "1284 / 1310" (chép từ đơn đặt kính, bản số đo gốc) và ghi chú "… chéo … 2.240",
   *   và hàng chép từ bảng có cột TT/DTích: "1<tab>T1<tab>1284<tab>1823<tab>2,34<tab>1" (SL: theo cột SL nếu dán cả hàng tiêu đề, không thì số nguyên đầu tiên sau Cao).
   * Tầng: dòng tiêu đề riêng ("Tầng 1", "Trệt:", "T2:", "Phủ bì"), đầu dòng ("Tầng 1: 1284x1823"), hoặc cột Tầng của bảng (ô gộp: hàng dưới để trống).
   * Bảng chép từ phiếu nhập / Excel: cột Kiểu lắp đọc theo từng hàng, là kiểu của riêng tấm đó (GĐ13c: đổi kiểu lắp giữa chừng vẫn chung tầng);
   *   hàng trống ngăn giữa hai cụm số (thợ để trống một hàng) = nhóm mới nếu hàng sau không ghi tầng / ký hiệu.
   * Trả { tam: [{kyHieu, rong, cao, sl, kyNhom, dau, kieu, doan, [rong2, cao2, cheo]}], loi: [{dong, noiDung, lyDo}], boQua, dongBo: [{dong, noiDung}], haiCap: [số dòng], coTang }.
   *   dau = { viTri, ten, kieu } của tầng đang đọc (null nếu chữ dán không ghi tầng); kyNhom = ký hiệu của tấm hoặc của tấm ngay trên.
   *   kieu = { kieuLap, truRong, truCao } theo ô Kiểu lắp của hàng, hoặc của hàng tên tầng (null = không ghi); doan = số thứ tự cụm (tách nhóm).
   *   Dòng không có chữ số mà không phải tên tầng thì bỏ qua, nội dung ở dongBo để người dán kiểm tra.
   */
  function phanTichDan(text, opts) {
    const K = C(), them = (opts && opts.viTri) || [], tam = [], loi = [], dongBo = [], haiCap = [];
    const SO1 = '(\\d{1,3}(?:[.,]\\d{3})+(?!\\d)|\\d+(?:[.,]\\d{1,2})?(?!\\d))';
    let boQua = 0, dau = null, coTam = false, kyTruoc = '', cot = { tang: -1, ky: -1, sl: -1, kieu: -1, rong: -1, cao: -1, rong2: -1, cao2: -1, cheo: -1 };
    let kieuDong = null, kieuHang = null, doan = 0, coTamDoan = false, ngat = false; // kiểu lắp ghi ở hàng tên tầng / ở hàng tấm; cụm hiện tại; vừa qua hàng trống
    function datDau(d) {
      let m;
      if (d.viTri) m = { viTri: d.viTri, ten: d.ten, kieu: d.kieu };
      // "Phủ bì", "Tr" dưới "Tầng 1" vẫn thuộc Tầng 1. "T2" thì chỉ khi đứng ngay dưới dòng vị trí, nếu không là tầng khác chưa rõ vị trí.
      else m = { viTri: dau && (!d.ten || laPhu(d.ten) || !coTam) ? dau.viTri : '', ten: d.ten, kieu: d.kieu };
      if (dau && JSON.stringify(dau) === JSON.stringify(m)) return;
      dau = m; coTam = false; kyTruoc = ''; kieuDong = null; coTamDoan = false; ngat = false;
    }
    // Cụm mới: sau hàng trống thì không còn thuộc tầng / ký hiệu phía trên (xoaTen); đổi kiểu lắp thì giữ tên.
    function moiDoan(xoaTen) {
      doan++; coTamDoan = false; kieuDong = null;
      if (xoaTen) { if (dau) dau = { viTri: '', ten: '', kieu: '' }; kyTruoc = ''; coTam = false; }
    }
    function themTam(ky, rong, cao, sl, i, line, canh) {
      if (rong === null || cao === null) { loi.push({ dong: i + 1, noiDung: line, lyDo: 'Không đọc được rộng × cao' }); return; }
      if (ky) kyTruoc = ky;
      coTam = true; coTamDoan = true;
      tam.push(Object.assign({ kyHieu: ky, rong, cao, sl, kyNhom: kyTruoc, dau, kieu: kieuHang || kieuDong, doan }, canhCua(canh)));
    }
    // "chéo 2240", "đường chéo: 2.240", "… chéo góc trên trái → dưới phải 2.240" → { cheo, con: chữ còn lại } (chéo dưới 100 mm: không phải chéo).
    function tachCheo(s0) {
      const s = String(s0 || '').normalize('NFC'), m = /(?:đường\s*|duong\s*)?ch[eé]o\b[^\d\n]{0,40}?(\d{1,3}(?:[.,]\d{3})+(?!\d)|\d{3,5}(?!\d))/iu.exec(s);
      return m ? { cheo: K.soDuong(m[1]), con: s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length) } : { cheo: null, con: s };
    }
    // Chữ đứng trước kích thước: có vị trí tầng thì đổi tầng, phần còn lại là ký hiệu. Bỏ số thứ tự "1." đầu dòng.
    function docKy(chu) {
      const s = gonChu(String(chu).replace(/^\s*\d+\s*(?:[.):\/\-–\t]+\s*|$)/, '')).replace(/^[\s*#•+\-–,;|\/]+|[\s:\-–|,;\/]+$/g, '');
      if (!s || !docViTri(s, them)) return s;
      const d = tachDauTang(s, them);
      if (!dau || K.fold(dau.viTri) !== K.fold(d.viTri) || d.kieu) datDau({ viTri: d.viTri, ten: '', kieu: d.kieu });
      return d.ten;
    }
    String(text || '').replace(/\r/g, '').split('\n').forEach((raw, i) => {
      const line = raw.trim();
      kieuHang = null;
      if (!line) return;
      const bang = raw.indexOf('\t') >= 0; // hàng của bảng (trim() làm mất tab đầu của hàng chỉ có ô cuối, nên xét dòng gốc)
      const o = bang ? raw.split('\t').map(s => s.trim()) : line.split(/[\s;]+/);
      if (bang) { // hàng tiêu đề của bảng: nhớ cột Tầng, Ký hiệu, SL, Kiểu lắp
        const f = o.map(K.fold), tim = re => f.findIndex(x => re.test(x));
        if (tim(/^rong/) >= 0 && tim(/^cao/) >= 0) {
          cot = { tang: tim(/^(tang|vi tri|lau|khu vuc|nhom)/), ky: tim(/^(ky hieu|ma tam)/), sl: tim(/^(sl|so luong)/), kieu: tim(/^kieu lap/),
            rong: tim(/^rong(?! (duoi|2|tt|thuc))/), cao: tim(/^cao(?! (phai|2|tt|thuc))/), rong2: tim(/^rong (duoi|2)\b/), cao2: tim(/^cao (phai|2)\b/), cheo: tim(/^(duong )?cheo/) };
          boQua++; return;
        }
      }
      const x = line.replace(/[×*✕]/g, 'x');
      // Nhóm: 1 rộng (trên), 2 rộng dưới, 3 cao (trái), 4 cao phải, 5 SL. "1284/1310x1823/1830x2".
      const HAI = (a) => a + '(?:\\s*\\/\\s*' + a + ')?';
      const cap = [...x.matchAll(new RegExp(HAI(SO1) + '\\s*x\\s*' + HAI(SO1) + '(?:\\s*x\\s*(\\d+))?', 'gi'))];
      if (cap.length) {
        let truoc = x.slice(0, cap[0].index);
        cap.forEach((m, j) => {
          const ky = docKy(truoc), het = j === cap.length - 1;
          let sau = x.slice(m.index + m[0].length, het ? undefined : cap[j + 1].index), sl = m[5] ? Number(m[5]) : null;
          const ch = tachCheo(sau); sau = ch.con; // chéo không bị đọc nhầm thành SL
          if (sl === null) {
            const n = het ? /(\d+)/.exec(sau) : /^[\s(\[=:\-–]*(?:sl|số lượng|so luong)?[\s.:=]*(\d+)\s*(?:tấm|tam|cái|cai)?(?![\p{L}\d])/iu.exec(sau);
            if (n) { sl = Number(n[1]); if (!het) sau = sau.slice(n[0].length); }
          }
          truoc = gotDau(sau);
          themTam(ky, K.soDuong(m[1]), K.soDuong(m[3]), sl === null ? 1 : sl, i, line, { rong2: m[2] ? K.soDuong(m[2]) : null, cao2: m[4] ? K.soDuong(m[4]) : null, cheo: ch.cheo });
        });
        return;
      }
      const laSo = s => K.so(s) !== null, lon = s => laSo(s) && K.so(s) >= NGUONG.nho;
      // Ô hai số "1284 / 1310" (chép từ đơn đặt kính, bản số đo gốc): giữ số đầu, số sau là cạnh dưới / phải.
      const haiO = {};
      if (bang) o.forEach((s, k) => { const p = new RegExp('^' + SO1 + '\\s*\\/\\s*' + SO1 + '$').exec(s); if (p && lon(p[1]) && lon(p[2])) { o[k] = p[1]; haiO[k] = K.so(p[2]); } });
      // Bảng có cột Rộng dưới / Cao phải: Rộng, Cao lấy đúng cột (có thể không đứng cạnh nhau).
      const coCot4 = bang && cot.rong >= 0 && cot.cao >= 0 && (cot.rong2 >= 0 || cot.cao2 >= 0) && lon(o[cot.rong]) && lon(o[cot.cao]);
      const iR = coCot4 ? cot.rong : o.findIndex((s, k) => k + 1 < o.length && lon(s) && lon(o[k + 1])), iC = coCot4 ? cot.cao : iR + 1;
      const tangO = s => { const tg = gonChu(s); if (!tg) return; const d = laSo(tg) ? { viTri: 'Tầng ' + tg, ten: '', kieu: '' } : tachDauTang(tg, them); datDau(d.viTri || d.ten || d.kieu ? d : { viTri: tg, ten: '', kieu: '' }); };
      if (iR >= 0) {
        const nguyen = s => { const n = K.so(s); return n !== null && Number.isInteger(n) && n > 0 ? n : null; };
        let ky = '', coTen = false;
        if (bang) {
          const tg = cot.tang >= 0 && cot.tang !== iR ? gonChu(o[cot.tang]) : '';
          if (tg) { tangO(tg); coTen = true; }
          o.slice(0, iR).forEach((s, k) => { if (s && !laSo(s) && k !== cot.tang && k !== cot.ky) ky = docKy(s) || ky; });
          if (cot.ky >= 0 && o[cot.ky]) ky = gonChu(o[cot.ky]);
          // Kiểu lắp của hàng: theo cột Kiểu lắp; bảng không có hàng tiêu đề thì tìm ô ghi đúng chữ kiểu lắp.
          const kr = cot.kieu >= 0 ? docKieu(o[cot.kieu]) : o.slice(iC + 1).map(s => docKieu(s, true)).find(Boolean) || null;
          if (ky && K.fold(ky) !== K.fold(kyTruoc)) { coTen = true; kieuDong = null; coTamDoan = false; } // ký hiệu mới = nhóm mới
          if (ngat && coTamDoan && !coTen) moiDoan(true);
          ngat = false;
          kieuHang = kr;
        } else {
          const truoc = o.slice(0, iR).join(' ');
          ky = docViTri(gonChu(truoc), them) ? docKy(truoc) : docKy(o.slice(0, iR).filter(s => s && !laSo(s)).pop() || '');
        }
        let sl = null;
        if (bang && cot.sl > iC) sl = nguyen(o[cot.sl]); // có cột SL: ô trống = 1, không lấy nhầm cột khác (đơn giá "1.000")
        else if (coCot4) sl = null; // bảng 4 cạnh không có cột SL: 1
        else if (bang) { for (let k = iC + 1; k < Math.min(o.length, iC + 3) && o[k]; k++) if ((sl = nguyen(o[k])) !== null) break; } // ô sau Cao: m²/tấm rồi SL
        else for (let k = iC + 1; sl === null && k < o.length; k++) sl = nguyen(o[k]);
        const cot4 = [cot.rong2, cot.cao2, cot.cheo].filter(k => k >= 0);
        if (o.some((s, k) => k > iC && k + 1 < o.length && cot4.indexOf(k) < 0 && cot4.indexOf(k + 1) < 0 && [s, o[k + 1]].every(v => nguyen(v) >= 300 && nguyen(v) <= NGUONG.lon))) haiCap.push(i + 1);
        // 4 cạnh: cột riêng (bảng có tiêu đề) hoặc ô hai số; chéo theo cột Chéo, không thì tìm chữ "chéo …" trong các ô (ghi chú đơn đặt kính).
        const soCot = k => (k >= 0 && lon(o[k]) ? K.so(o[k]) : null);
        const canh = { rong2: soCot(cot.rong2) !== null ? soCot(cot.rong2) : haiO[iR], cao2: soCot(cot.cao2) !== null ? soCot(cot.cao2) : haiO[iC],
          cheo: cot.cheo >= 0 ? soCot(cot.cheo) : bang ? (o.map(s => tachCheo(s).cheo).find(v => v !== null) || null) : tachCheo(line).cheo };
        themTam(ky, K.so(o[iR]), K.so(o[iC]), sl === null ? 1 : sl, i, line, canh);
        return;
      }
      if (bang && !o.some(lon)) {
        // Hàng của bảng không có kích thước: ô Tầng có tên = tầng mới (chưa có tấm); hàng trống (chỉ có TT, số 0, chữ kiểu lắp) = ngăn cụm.
        if (cot.tang >= 0 && gonChu(o[cot.tang])) { tangO(o[cot.tang]); if (cot.kieu >= 0) kieuDong = docKieu(o[cot.kieu]); return; }
        if (o.every(s => !s || (laSo(s) && K.so(s) < NGUONG.nho) || docKieu(s, true))) { if (coTamDoan) ngat = true; return; }
      }
      const td = docTieuDe(line, them);
      if (td) { datDau(td); return; }
      if (!/\d/.test(line)) { boQua++; dongBo.push({ dong: i + 1, noiDung: line }); return; }
      themTam('', null, null, 0, i, line);
    });
    return { tam, loi, boQua, dongBo, haiCap, coTang: tam.some(t => t.dau || t.kieu || t.doan) };
  }

  /**
   * Chia các tấm vừa đọc về đúng tầng: khớp tầng đã có (theo vị trí, tên), chưa có thì tầng mới.
   * Chữ dán không ghi tầng thì chia theo ký hiệu (T1 vào tầng T1…). Trong một tầng, tấm Tr…/PB… tách thành tầng phủ khung vì không trừ.
   * Bảng có cột Kiểu lắp (GĐ13c): các tấm khác kiểu vẫn chung tầng; kiểu tầng là kiểu ghi ở hàng đầu tiên của nhóm (như phiếu nhập),
   *   tấm khác kiểu tầng mang kiểu riêng (kieuLap, Tùy chỉnh thêm truRong / truCao). Cụm sau hàng trống là nhóm riêng.
   * Trả [{ tangId (null = tầng mới), viTri, ten, kieuLap, truRong, truCao (Tùy chỉnh), datViTri, tam }] theo thứ tự dán.
   */
  function chiaTangDan(sdVao, dsTam) {
    const K = C(), f = K.fold, sd = chuan(sdVao), nhom = new Map();
    (dsTam || []).forEach(t => {
      const d = t.dau || { viTri: '', ten: t.kyNhom, kieu: '' };
      const theoTen = { kieuLap: d.kieu || (laPhu(d.ten) || laPhu(t.kyNhom) ? 'phu_bi' : 'lot_khung') };
      const khoa = [f(d.viTri), f(d.ten), khoaKieu(theoTen), t.doan || 0].join('|');
      if (!nhom.has(khoa)) nhom.set(khoa, { viTri: d.viTri, ten: d.ten, kieu: theoTen, ro: !!d.kieu, tam: [] });
      const g = nhom.get(khoa);
      if (t.kieu && !g.tam.some(x => x.kieu)) { g.kieu = t.kieu; g.ro = true; }
      g.tam.push(Object.assign({ kyHieu: t.kyHieu || t.kyNhom || (RE_MA_TANG.test(d.ten) ? d.ten : ''), rong: t.rong, cao: t.cao, sl: t.sl, kieu: t.kieu || null }, canhCua(t)));
    });
    const tang = sd.tang.slice();
    const cungKieu = (t, g) => khoaKieu({ kieuLap: t.kieuLap || 'lot_khung', truRong: t.truRong, truCao: t.truCao }) === khoaKieu(g.kieu);
    return [...nhom.values()].map(g => {
      const ky0 = g.tam[0].kyHieu, chung = ky0 && g.tam.every(t => f(t.kyHieu) === f(ky0)) && (g.tam.length > 1 || RE_MA_TANG.test(ky0)) ? ky0 : '';
      const ten = f(g.ten || chung), vt = f(g.viTri), kieuLap = g.kieu.kieuLap;
      // Trùng tên: ưu tiên tầng cùng kiểu lắp khi chữ dán ghi rõ kiểu lắp (số đo cũ có "T4" và "T4 · Phủ khung"), không có thì tầng cùng tên
      // (GĐ13c: tầng chứa được tấm khác kiểu).
      const tim = dk => ds => (g.ro && ds.find(t => dk(t) && cungKieu(t, g))) || ds.find(dk);
      let co = null;
      if (vt) {
        const cung = sd.tang.filter(t => f(t.viTri) === vt || (!f(t.viTri) && f(t.ten) === vt));
        co = (ten && (tim(t => f(t.ten) === ten)(cung) || tim(t => !f(t.viTri) && f(t.ten) === ten)(sd.tang))) || (!g.ten && cung.find(t => cungKieu(t, g))) || null;
      } else if (ten) co = tim(t => f(t.ten) === ten)(sd.tang) || null;
      if (co) return { tangId: co.id, viTri: co.viTri || g.viTri, ten: co.ten || '', kieuLap: co.kieuLap || 'lot_khung', datViTri: !!vt && !f(co.viTri) && f(co.ten) !== vt, tam: tamTheo(g.tam, co) };
      // Tên tầng mới: tên ghi trong chữ dán; cùng tên với nhóm vừa tạo nhưng khác kiểu lắp thì vẫn giữ tên (dòng in: "T4 · Phủ khung").
      const moi = { tangId: null, viTri: g.viTri, ten: g.ten || chung || (g.viTri && kieuLap === 'lot_khung' ? g.viTri : tenTangMoi({ tang }, kieuLap)), kieuLap, datViTri: false,
        tam: tamTheo(g.tam, g.kieu) };
      if (kieuLap === 'tuy_chinh') { moi.truRong = g.kieu.truRong; moi.truCao = g.kieu.truCao; }
      tang.push({ ten: moi.ten, tam: [] });
      return moi;
    });
  }
  // Kiểu riêng của một tấm so với tầng nó vào: { kieuLap[, truRong, truCao] }, hoặc {} khi cùng kiểu tầng (kieu null = theo tầng).
  function kieuRieng(kieu, tang) {
    if (!kieu || !kieu.kieuLap) return {};
    const kt = { kieuLap: (tang && tang.kieuLap) || 'lot_khung', truRong: tang && tang.truRong, truCao: tang && tang.truCao };
    if (khoaKieu(kieu) === khoaKieu(kt)) return {};
    const o = kieu.kieuLap === kt.kieuLap ? {} : { kieuLap: kieu.kieuLap };
    if (kieu.kieuLap === 'tuy_chinh') ['truRong', 'truCao'].forEach(k => { if (C().so(kieu[k]) !== null) o[k] = C().so(kieu[k]); });
    return o;
  }
  const tamTheo = (ds, tang) => ds.map(t => Object.assign({ kyHieu: t.kyHieu, rong: t.rong, cao: t.cao, sl: t.sl }, canhCua(t), kieuRieng(t.kieu, tang)));
  // Thao tác lưu cho kết quả chiaTangDan(): một lần Hoàn tác là gỡ hết phần vừa dán.
  function opsDanTang(sdVao, nhom) {
    const co = new Set(), ma = () => { for (;;) { const x = idMoi(sdVao); if (!co.has(x)) { co.add(x); return x; } } }, ops = [];
    nhom.forEach(g => {
      const tam = g.tam.map(t => Object.assign({ id: ma() }, t));
      if (!g.tangId) {
        const tg = { id: ma(), ten: g.ten, viTri: g.viTri, kieuLap: g.kieuLap, tam };
        if (g.kieuLap === 'tuy_chinh') { tg.truRong = g.truRong; tg.truCao = g.truCao; }
        ops.push({ loai: 'themTang', tang: tg }); return;
      }
      if (g.datViTri) ops.push({ loai: 'suaTang', tangId: g.tangId, doi: { viTri: g.viTri }, goc: { viTri: '' } });
      tam.forEach(t => ops.push({ loai: 'themTam', tangId: g.tangId, tam: t }));
    });
    return ops;
  }

  /**
   * Biên bản nghiệm thu: so số đặt (từ tinh()) với số thực tế (soDo.nghiemThu theo id tấm).
   * Tấm chưa nhập thực tế thì lấy bằng số đặt (giống Biên Bản: H = C, I = D).
   */
  function nghiemThu(sdVao, kq) {
    const K = C(), sd = chuan(sdVao), nt = sd.nghiemThu;
    const dong = kq.dong.map(d => {
      const t = nt[d.tamId] || {};
      const r = K.soDuong(t.rong) !== null ? K.soDuong(t.rong) : d.rong;
      const c = K.soDuong(t.cao) !== null ? K.soDuong(t.cao) : d.cao;
      const sl = K.so(t.sl) !== null ? K.so(t.sl) : d.sl;
      const m2Tam = r !== null && c !== null ? K.gon(r * c / 1e6) : null, m2 = m2Tam === null ? null : K.gon(m2Tam * sl);
      return { stt: d.stt, tangId: d.tangId, tangTen: d.tangTen, tamId: d.tamId, kyHieu: d.kyHieu, kieuLap: d.kieuLap, dat: { rong: d.rong, cao: d.cao, m2Tam: d.m2Tam, sl: d.sl, m2: d.m2 },
        thucTe: { rong: r, cao: c, sl, m2Tam, m2 }, daNhap: !!nt[d.tamId] && Object.keys(nt[d.tamId]).length > 0,
        chenhSL: K.gon((sl || 0) - (d.sl || 0)), chenhM2: m2 === null || d.m2 === null ? null : K.gon(m2 - d.m2) };
    });
    const datM2 = K.cong(dong.map(d => d.dat.m2)), thucM2 = K.cong(dong.map(d => d.thucTe.m2));
    const datTam = K.cong(dong.map(d => d.dat.sl)), thucTam = K.cong(dong.map(d => d.thucTe.sl));
    return { dong, datTam, thucTam, chenhSL: K.gon(thucTam - datTam), datM2, thucM2, chenhM2: K.gon(thucM2 - datM2), soDaNhap: dong.filter(d => d.daNhap).length };
  }

  // ---------- Thao tác (GĐ4) ----------
  /*
   * Số đo được lưu bằng danh sách thao tác, áp lên bản mới nhất trong khóa (máy chủ) hoặc lên bản trên máy (trình duyệt):
   *   { loai: 'suaTam', tangId, tamId, doi: {rong, cao, sl, kyHieu, ghiChuNM, truRong, truCao}, goc: {…} }
   *   { loai: 'themTam', tangId, sau: tamId | null (cuối) | '^' (đầu), tam: {id, …} }
   *   { loai: 'xoaTam', tamId }
   *   { loai: 'suaTang', tangId, doi: {ten, viTri, kieuLap, truRong, truCao, loaiKinh}, goc }
   *   { loai: 'themTang', sau: tangId | null | '^', tang: {id, ten, kieuLap, …, tam: […]} }
   *   { loai: 'xoaTang', tangId }   { loai: 'chuyenTang', tangId, sau }
   *   { loai: 'suaPK', pkId, doi: {ten, donVi, sl}, goc }   { loai: 'themPK', sau, pk }   { loai: 'xoaPK', pkId }
   *   { loai: 'donTrong' }
   *   { loai: 'suaNT', tamId, doi: {rong, cao, sl}, goc }   { loai: 'xoaNT', tamId }   số nghiệm thu thực tế (Biên bản, GĐ5)
   * "goc" = giá trị lúc người này bắt đầu sửa. Ô đã bị người khác đổi (khác goc và khác giá trị mới) → không ghi, báo xungDot.
   * Thêm trùng id / xóa cái đã mất: bỏ qua (gửi lại hàng đợi nhiều lần vẫn an toàn).
   */
  const TRUONG_TAM = ['kyHieu', 'rong', 'cao', 'sl', 'ghiChuNM', 'truRong', 'truCao', 'hinhVe', 'kieuLap', 'rong2', 'cao2', 'cheo'];
  const TRUONG_TANG = ['ten', 'kieuLap', 'truRong', 'truCao', 'loaiKinh', 'viTri'];
  const TRUONG_PK = ['ten', 'donVi', 'sl'];
  const TRUONG_NT = ['rong', 'cao', 'sl'];
  const KIEU_LAP = ['lot_khung', 'phu_bi', 'khung_hem', 'tuy_chinh'];
  const SO = ['rong', 'cao', 'sl', 'truRong', 'truCao', 'rong2', 'cao2', 'cheo'];
  const DAI = { kyHieu: 30, ghiChuNM: 200, ten: 60, viTri: 40, loaiKinh: 80, donVi: 20 };

  // Ô số: giữ số nếu đọc được ("1.284" mm → 1284), còn lại giữ nguyên chữ (để "Cần xem lại" chỉ ra). Trống → ''.
  function giaTriO(k, v) {
    if (k === 'kieuLap') return KIEU_LAP.indexOf(v) >= 0 ? v : ''; // tấm: trống = theo tầng; tầng: sachTang đặt Lọt khung
    if (k === 'hinhVe') return laCo(v) ? '1' : '';
    if (v === null || v === undefined) return '';
    if (SO.indexOf(k) >= 0) {
      if (typeof v === 'number') return Number.isFinite(v) ? v : '';
      const s = String(v).trim();
      if (!s) return '';
      const n = C().so(s);
      return n !== null ? n : s.slice(0, 20);
    }
    return String(v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, DAI[k] || 60);
  }
  const giong = (a, b) => String(a === null || a === undefined ? '' : a) === String(b === null || b === undefined ? '' : b);
  const idSach = v => String(v || '').replace(/[^\w\-]/g, '').slice(0, 24);
  function sachTam(t) { const o = { id: idSach(t && t.id) || C().idNgan() }; TRUONG_TAM.forEach(k => { const v = giaTriO(k, t ? t[k] : ''); if (v !== '') o[k] = v; }); return o; }
  function sachTang(t) {
    const o = { id: idSach(t && t.id) || C().idNgan(), ten: giaTriO('ten', t && t.ten), kieuLap: giaTriO('kieuLap', t && t.kieuLap) || 'lot_khung' };
    ['truRong', 'truCao', 'loaiKinh', 'viTri'].forEach(k => { const v = giaTriO(k, t ? t[k] : ''); if (v !== '') o[k] = v; });
    o.tam = ((t && t.tam) || []).map(sachTam);
    return o;
  }
  function sachPK(p) { const o = { id: idSach(p && p.id) || C().idNgan() }; TRUONG_PK.forEach(k => { const v = k === 'sl' ? giaTriO('sl', p && p.sl) : giaTriO(k, p && p[k]); if (v !== '') o[k] = v; }); return o; }

  // Mã mới không trùng trong bảng (6 ký tự: nhiều người cùng thêm tấm vẫn khó trùng).
  function idMoi(sd) {
    const co = new Set(); chuan(sd).tang.forEach(t => { co.add(t.id); t.tam.forEach(x => co.add(x.id)); }); chuan(sd).phuKien.forEach(p => co.add(p.id));
    const chu = 'abcdefghijkmnpqrstuvwxyz23456789';
    for (;;) { let x = ''; for (let i = 0; i < 6; i++) x += chu[Math.floor(Math.random() * chu.length)]; if (!co.has(x)) return x; }
  }
  function timTam(sd, tamId) {
    for (const tg of sd.tang) { const i = tg.tam.findIndex(x => x.id === tamId); if (i >= 0) return { tang: tg, i, tam: tg.tam[i] }; }
    return null;
  }
  function chen(ds, phanTu, sau) {
    if (sau === '^') ds.unshift(phanTu);
    else { const i = sau ? ds.findIndex(x => x.id === sau) : -1; if (i >= 0) ds.splice(i + 1, 0, phanTu); else ds.push(phanTu); }
  }
  // Sửa từng trường có kiểm tra goc. Trả danh sách xung đột.
  function suaTruong(obj, doi, goc, truongHopLe, moTa) {
    const xd = [];
    Object.keys(doi || {}).forEach(k => {
      if (truongHopLe.indexOf(k) < 0) return;
      const moi = giaTriO(k, doi[k]), cu = obj[k];
      if (giong(cu, moi)) return;
      if (goc && Object.prototype.hasOwnProperty.call(goc, k) && !giong(cu, giaTriO(k, goc[k]))) { xd.push(Object.assign({ truong: k, cuaBan: moi, hienTai: cu === undefined ? '' : cu }, moTa)); return; }
      if (moi === '') delete obj[k]; else obj[k] = moi;
    });
    return xd;
  }

  function apDung(sdVao, ops) {
    const sd = JSON.parse(JSON.stringify(chuan(sdVao)));
    const xungDot = [];
    let daAp = 0;
    (ops || []).forEach(op => {
      if (!op || typeof op !== 'object') return;
      const tangOf = id => sd.tang.find(t => t.id === id);
      switch (op.loai) {
        case 'suaTam': {
          const f = timTam(sd, op.tamId);
          if (!f) { xungDot.push({ loai: 'mat', tamId: op.tamId, moTa: 'Tấm này vừa bị người khác xóa.' }); return; }
          const xd = suaTruong(f.tam, op.doi, op.goc, TRUONG_TAM, { tamId: op.tamId, tangId: f.tang.id });
          xungDot.push(...xd); daAp++; return;
        }
        case 'themTam': {
          const tg = tangOf(op.tangId);
          if (!tg) { xungDot.push({ loai: 'mat', tangId: op.tangId, moTa: 'Tầng này vừa bị người khác xóa.' }); return; }
          const tam = sachTam(op.tam), cu = timTam(sd, tam.id);
          if (cu && JSON.stringify(sachTam(cu.tam)) === JSON.stringify(tam)) return; // gửi lại lần nữa: đã có rồi
          if (cu) tam.id = idMoi(sd); // trùng mã ngẫu nhiên với tấm khác: cấp mã mới, không mất tấm
          chen(tg.tam, tam, op.sau); daAp++; return;
        }
        case 'xoaTam': { const f = timTam(sd, op.tamId); if (f) { f.tang.tam.splice(f.i, 1); daAp++; } return; }
        case 'suaTang': {
          const tg = tangOf(op.tangId);
          if (!tg) { xungDot.push({ loai: 'mat', tangId: op.tangId, moTa: 'Tầng này vừa bị người khác xóa.' }); return; }
          xungDot.push(...suaTruong(tg, op.doi, op.goc, TRUONG_TANG, { tangId: op.tangId })); daAp++; return;
        }
        case 'themTang': {
          const tg = sachTang(op.tang);
          if (tangOf(tg.id)) return;
          tg.tam = tg.tam.filter(t => !timTam(sd, t.id));
          chen(sd.tang, tg, op.sau); daAp++; return;
        }
        case 'xoaTang': { const i = sd.tang.findIndex(t => t.id === op.tangId); if (i >= 0) { sd.tang.splice(i, 1); daAp++; } return; }
        case 'chuyenTang': {
          const i = sd.tang.findIndex(t => t.id === op.tangId);
          if (i < 0 || op.sau === op.tangId) return;
          const [tg] = sd.tang.splice(i, 1); chen(sd.tang, tg, op.sau); daAp++; return;
        }
        case 'suaPK': {
          const pk = sd.phuKien.find(p => p.id === op.pkId);
          if (!pk) { xungDot.push({ loai: 'mat', pkId: op.pkId, moTa: 'Phụ kiện này vừa bị người khác xóa.' }); return; }
          xungDot.push(...suaTruong(pk, op.doi, op.goc, TRUONG_PK, { pkId: op.pkId })); daAp++; return;
        }
        case 'themPK': { const pk = sachPK(op.pk); if (sd.phuKien.some(p => p.id === pk.id)) return; chen(sd.phuKien, pk, op.sau); daAp++; return; }
        case 'xoaPK': { const i = sd.phuKien.findIndex(p => p.id === op.pkId); if (i >= 0) { sd.phuKien.splice(i, 1); daAp++; } return; }
        case 'donTrong': { const r = donTamTrong(sd); sd.tang = r.soDo.tang; daAp++; return; }
        case 'suaNT': {
          if (!timTam(sd, op.tamId)) { xungDot.push({ loai: 'mat', tamId: op.tamId, moTa: 'Tấm này vừa bị người khác xóa.' }); return; }
          const nt = Object.assign({}, sd.nghiemThu[op.tamId] || {});
          xungDot.push(...suaTruong(nt, op.doi, op.goc, TRUONG_NT, { tamId: op.tamId, nghiemThu: true }));
          if (Object.keys(nt).length) sd.nghiemThu[op.tamId] = nt; else delete sd.nghiemThu[op.tamId];
          daAp++; return;
        }
        case 'xoaNT': { if (sd.nghiemThu[op.tamId]) { delete sd.nghiemThu[op.tamId]; daAp++; } return; }
        default: return;
      }
    });
    // Số thực tế của tấm đã xóa được giữ lại (Hoàn tác xóa tấm lấy lại đủ); nghiemThu() chỉ đọc tấm còn trong số đo.
    return { soDo: sd, xungDot, daAp };
  }

  // Thao tác ngược để Hoàn tác (tính trên bản TRƯỚC khi áp op).
  function nguoc(sdVao, op) {
    const sd = chuan(sdVao);
    switch (op.loai) {
      case 'suaTam': case 'suaTang': case 'suaPK': {
        const ds = op.loai === 'suaTam' ? TRUONG_TAM : op.loai === 'suaTang' ? TRUONG_TANG : TRUONG_PK;
        const obj = op.loai === 'suaTam' ? (timTam(sd, op.tamId) || {}).tam : op.loai === 'suaTang' ? sd.tang.find(t => t.id === op.tangId) : sd.phuKien.find(p => p.id === op.pkId);
        if (!obj) return [];
        const doi = {}, goc = {};
        Object.keys(op.doi || {}).filter(k => ds.indexOf(k) >= 0).forEach(k => { doi[k] = obj[k] === undefined ? '' : obj[k]; goc[k] = giaTriO(k, op.doi[k]); });
        return [Object.assign({}, op, { doi, goc })];
      }
      case 'themTam': return [{ loai: 'xoaTam', tamId: sachTam(op.tam).id }];
      case 'xoaTam': { const f = timTam(sd, op.tamId); return f ? [{ loai: 'themTam', tangId: f.tang.id, sau: f.i ? f.tang.tam[f.i - 1].id : '^', tam: f.tam }] : []; }
      case 'themTang': return [{ loai: 'xoaTang', tangId: sachTang(op.tang).id }];
      case 'xoaTang': { const i = sd.tang.findIndex(t => t.id === op.tangId); return i >= 0 ? [{ loai: 'themTang', sau: i ? sd.tang[i - 1].id : '^', tang: sd.tang[i] }] : []; }
      case 'chuyenTang': { const i = sd.tang.findIndex(t => t.id === op.tangId); return i >= 0 ? [{ loai: 'chuyenTang', tangId: op.tangId, sau: i ? sd.tang[i - 1].id : '^' }] : []; }
      case 'themPK': return [{ loai: 'xoaPK', pkId: sachPK(op.pk).id }];
      case 'xoaPK': { const i = sd.phuKien.findIndex(p => p.id === op.pkId); return i >= 0 ? [{ loai: 'themPK', sau: i ? sd.phuKien[i - 1].id : '^', pk: sd.phuKien[i] }] : []; }
      case 'suaNT': case 'xoaNT': {
        const cu = sd.nghiemThu[op.tamId] || {}, doi = {}, goc = {};
        const ks = op.loai === 'xoaNT' ? TRUONG_NT : Object.keys(op.doi || {}).filter(k => TRUONG_NT.indexOf(k) >= 0);
        ks.forEach(k => { doi[k] = cu[k] === undefined ? '' : cu[k]; goc[k] = op.loai === 'xoaNT' ? '' : giaTriO(k, op.doi[k]); });
        return [{ loai: 'suaNT', tamId: op.tamId, doi, goc }];
      }
      case 'donTrong': {
        const out = [];
        sd.tang.forEach(tg => tg.tam.forEach((t, i) => { if (laTrong(t)) out.push({ loai: 'themTam', tangId: tg.id, sau: i ? tg.tam[i - 1].id : '^', tam: t }); }));
        return out;
      }
      default: return [];
    }
  }
  // Ngược của cả một nhóm thao tác (áp lần lượt, ngược thứ tự).
  function nguocNhom(sdVao, ops) {
    let sd = chuan(sdVao); const out = [];
    ops.forEach(op => { out.unshift(...nguoc(sd, op)); sd = apDung(sd, [op]).soDo; });
    return out;
  }

  // Tên tầng kế tiếp: T1, T2… (bỏ qua tên đã có, kể cả "2", "Tầng 2"). Các tầng đang đặt tên bằng số (1, 2, 3) thì tiếp số: 4.
  // Phủ khung: "Phủ khung", "Phủ khung 2"… (tên cũ "Phủ bì" tính là đã có). Khung hèm: "Khung hèm", "Khung hèm 2"…
  function tenTangMoi(sdVao, kieuLap) {
    const ds = chuan(sdVao).tang.map(t => C().fold(t.ten)), ten = new Set(ds);
    let n = 1;
    const duoi = () => (n === 1 ? '' : ' ' + n);
    if (kieuLap === 'phu_bi') { while (ten.has('phu khung' + duoi()) || ten.has('phu bi' + duoi())) n++; return 'Phủ khung' + duoi(); }
    if (kieuLap === 'khung_hem') { while (ten.has('khung hem' + duoi())) n++; return 'Khung hèm' + duoi(); }
    const so = ds.filter(t => /^\d{1,3}$/.test(t));
    if (so.length && so.length === ds.filter(t => t && !/^(phu (khung|bi)|khung hem)( \d+)?$/.test(t)).length) return String(Math.max(...so.map(Number)) + 1);
    while (ten.has('t' + n) || ten.has(String(n)) || ten.has('tang ' + n)) n++;
    return 'T' + n;
  }

  return { LECH_TOI_DA, CANH, canhCua, tachHai, capCanh, dienTich4, chuCap, laCo, kieuRieng, kieuTam, TEN_KIEU, VI_TRI, dsViTri, tenTang, tieuDeTang, docKieu, khoaKieu, kieuTheoTen, TRU_MAC_DINH, NGUONG, LY_DO, KIEU_LAP, TRUONG_TAM, rong, chuan, muTru, tinh, donTamTrong, phanTichDan, chiaTangDan, opsDanTang, nghiemThu,
    giaTriO, sachTam, sachTang, timTam, idMoi, apDung, nguoc, nguocNhom, tenTangMoi };
})();
