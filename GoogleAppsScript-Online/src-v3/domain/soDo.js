/**
 * domain/soDo.js — số đo theo tầng/tấm (DU-LIEU.md, bảng SoDo).
 * Thay cho công thức của Bảng Số Liệu Gốc (E = Rộng×Cao/1e6, G = E×SL) và Bảng Đặt Hàng Nhà Máy (Rộng−15, Cao−15).
 *
 * soDo = { tang: [{ id, ten, kieuLap: 'lot_khung'|'phu_bi'|'tuy_chinh', truRong, truCao, loaiKinh,
 *                   tam: [{ id, kyHieu, rong, cao, sl, ghiChuNM, truRong, truCao }] }],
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
    trung_id: 'Trùng mã tấm (lỗi dữ liệu)'
  };

  function rong() { return { tang: [], phuKien: [], nghiemThu: {} }; }
  function chuan(sd) {
    const o = sd && typeof sd === 'object' ? sd : {};
    return { tang: Array.isArray(o.tang) ? o.tang.map(t => Object.assign({}, t, { tam: Array.isArray(t.tam) ? t.tam : [] })) : [],
      phuKien: Array.isArray(o.phuKien) ? o.phuKien : [], nghiemThu: o.nghiemThu && typeof o.nghiemThu === 'object' ? o.nghiemThu : {} };
  }

  // Mức trừ của một tấm: tấm (nếu ghi) → tầng → mặc định. Tầng Phủ bì luôn 0 nếu tầng không ghi.
  function muTru(tam, tang, md) {
    const so = C().so, m = md || TRU_MAC_DINH;
    const tuTang = k => {
      const v = so(tang[k]);
      if (v !== null) return v;
      return tang.kieuLap === 'phu_bi' ? 0 : so(m[k === 'truRong' ? 'rong' : 'cao']) || 0;
    };
    const r = so(tam.truRong), c = so(tam.truCao);
    return { rong: r !== null ? r : tuTang('truRong'), cao: c !== null ? c : tuTang('truCao') };
  }

  const coGo = v => v !== null && v !== undefined && String(v).trim() !== '';
  const laTrong = t => !coGo(t.rong) && !coGo(t.cao);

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
        const r = K.soDuong(tam.rong), c = K.soDuong(tam.cao);
        if ((coGo(tam.rong) && r === null) || (coGo(tam.cao) && c === null)) lyDo.push('so_sai');
        else if (r === null || c === null) lyDo.push('thieu_chieu');
        if ((r !== null && r < NGUONG.nho) || (c !== null && c < NGUONG.nho)) lyDo.push('kich_thuoc_nho');
        if ((r !== null && r > NGUONG.lon) || (c !== null && c > NGUONG.lon)) lyDo.push('kich_thuoc_lon');
        let sl = K.so(tam.sl);
        if (sl === null || sl <= 0 || Math.floor(sl) !== sl) { lyDo.push('sl_sai'); if (sl === null || sl < 0) sl = 0; }
        const m2Tam = r !== null && c !== null ? K.gon(r * c / 1e6) : null; // không bao giờ âm (YC-019)
        const tru = muTru(tam, tg, md);
        let nmRong = null, nmCao = null;
        if (r !== null && c !== null) {
          nmRong = K.gon(r - tru.rong); nmCao = K.gon(c - tru.cao);
          if (nmRong <= 0 || nmCao <= 0) { lyDo.push('nm_am'); nmRong = nmCao = null; }
        }
        const nmM2Tam = nmRong !== null ? K.gon(nmRong * nmCao / 1e6) : null;
        stt++;
        const d = { stt, tangId: tg.id, tangTen: tg.ten || '', kieuLap: tg.kieuLap || 'lot_khung', tamId: tam.id,
          kyHieu: tam.kyHieu || '', rong: r, cao: c, sl, m2Tam, m2: m2Tam === null ? null : K.gon(m2Tam * sl),
          truRong: tru.rong, truCao: tru.cao, nmRong, nmCao, nmM2Tam, nmM2: nmM2Tam === null ? null : K.gon(nmM2Tam * sl),
          ghiChuNM: tam.ghiChuNM || '', lyDo };
        dong.push(d); cuaTang.push(d);
        if (lyDo.length) canXem.push({ tangId: tg.id, tamId: tam.id, stt, lyDo });
      });
      tang.push({ id: tg.id, ten: tg.ten || '', kieuLap: tg.kieuLap || 'lot_khung', soTam: K.cong(cuaTang.map(d => d.sl)),
        m2: K.cong(cuaTang.map(d => d.m2)), nmM2: K.cong(cuaTang.map(d => d.nmM2)) });
    });
    const phuKien = sd.phuKien.map(p => ({ id: p.id, ten: String(p.ten || '').trim(), donVi: p.donVi || '', sl: K.so(p.sl) }));
    return { dong, tang, phuKien, canXem,
      tongTam: K.cong(dong.map(d => d.sl)), tongM2: K.cong(dong.map(d => d.m2)), nmTongM2: K.cong(dong.map(d => d.nmM2)),
      soTang: sd.tang.length };
  }

  // Bỏ các tấm trống (cả rộng và cao đều trống). Trả {soDo, soXoa}.
  function donTamTrong(sdVao) {
    const sd = chuan(sdVao);
    let soXoa = 0;
    sd.tang.forEach(t => { const n = t.tam.length; t.tam = t.tam.filter(x => !laTrong(x)); soXoa += n - t.tam.length; });
    return { soDo: sd, soXoa };
  }

  /**
   * Phân tích chữ dán vào (Excel, Zalo, ghi tay). Mỗi dòng một tấm. Nhận:
   *   "1284x1823x2", "1284 × 1823", "T1 1284*1823 sl 2", "T1<tab>1284<tab>1823<tab>1", và hàng chép từ bảng
   *   có cột TT/DTích: "1<tab>T1<tab>1284<tab>1823<tab>2,34<tab>1" (lấy SL là số nguyên đầu tiên sau Cao).
   * Trả { tam: [{kyHieu, rong, cao, sl}], loi: [{dong, noiDung, lyDo}], boQua } — dòng không có chữ số (tiêu đề) bị bỏ qua.
   */
  function phanTichDan(text) {
    const K = C(), tam = [], loi = [];
    let boQua = 0;
    String(text || '').replace(/\r/g, '').split('\n').forEach((raw, i) => {
      const line = raw.trim();
      if (!line) return;
      if (!/\d/.test(line)) { boQua++; return; }
      let kq = null;
      const x = line.replace(/[×*✕]/g, 'x');
      const m = /(\d[\d.,]*)\s*x\s*(\d[\d.,]*)(?:\s*x\s*(\d+))?/i.exec(x);
      if (m) {
        const truoc = x.slice(0, m.index).replace(/[\s:\-–|]+$/, '').trim();
        const sau = x.slice(m.index + m[0].length);
        const slSau = /(\d+)/.exec(sau);
        kq = { kyHieu: truoc, rong: K.soDuong(m[1]), cao: K.soDuong(m[2]), sl: m[3] ? Number(m[3]) : slSau ? Number(slSau[1]) : 1 };
      } else {
        const o = line.indexOf('\t') >= 0 ? line.split('\t').map(s => s.trim()) : line.split(/[\s;]+/);
        const laSo = s => K.so(s) !== null;
        let iR = -1;
        for (let k = 0; k + 1 < o.length; k++) if (laSo(o[k]) && laSo(o[k + 1]) && K.so(o[k]) >= NGUONG.nho && K.so(o[k + 1]) >= NGUONG.nho) { iR = k; break; }
        if (iR >= 0) {
          let sl = 1;
          for (let k = iR + 2; k < o.length; k++) { const n = K.so(o[k]); if (n !== null && Number.isInteger(n) && n > 0) { sl = n; break; } }
          const ky = o.slice(0, iR).filter(s => s && !laSo(s));
          kq = { kyHieu: ky.length ? ky[ky.length - 1] : '', rong: K.so(o[iR]), cao: K.so(o[iR + 1]), sl };
        }
      }
      if (!kq || kq.rong === null || kq.cao === null) { loi.push({ dong: i + 1, noiDung: line, lyDo: 'Không đọc được rộng × cao' }); return; }
      tam.push(kq);
    });
    return { tam, loi, boQua };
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
      return { stt: d.stt, tamId: d.tamId, kyHieu: d.kyHieu, dat: { rong: d.rong, cao: d.cao, sl: d.sl, m2: d.m2 },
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
   *   { loai: 'suaTang', tangId, doi: {ten, kieuLap, truRong, truCao, loaiKinh}, goc }
   *   { loai: 'themTang', sau: tangId | null | '^', tang: {id, ten, kieuLap, …, tam: […]} }
   *   { loai: 'xoaTang', tangId }   { loai: 'chuyenTang', tangId, sau }
   *   { loai: 'suaPK', pkId, doi: {ten, donVi, sl}, goc }   { loai: 'themPK', sau, pk }   { loai: 'xoaPK', pkId }
   *   { loai: 'donTrong' }
   *   { loai: 'suaNT', tamId, doi: {rong, cao, sl}, goc }   { loai: 'xoaNT', tamId }   số nghiệm thu thực tế (Biên bản, GĐ5)
   * "goc" = giá trị lúc người này bắt đầu sửa. Ô đã bị người khác đổi (khác goc và khác giá trị mới) → không ghi, báo xungDot.
   * Thêm trùng id / xóa cái đã mất: bỏ qua (gửi lại hàng đợi nhiều lần vẫn an toàn).
   */
  const TRUONG_TAM = ['kyHieu', 'rong', 'cao', 'sl', 'ghiChuNM', 'truRong', 'truCao'];
  const TRUONG_TANG = ['ten', 'kieuLap', 'truRong', 'truCao', 'loaiKinh'];
  const TRUONG_PK = ['ten', 'donVi', 'sl'];
  const TRUONG_NT = ['rong', 'cao', 'sl'];
  const KIEU_LAP = ['lot_khung', 'phu_bi', 'tuy_chinh'];
  const SO = ['rong', 'cao', 'sl', 'truRong', 'truCao'];
  const DAI = { kyHieu: 30, ghiChuNM: 200, ten: 60, loaiKinh: 80, donVi: 20 };

  // Ô số: giữ số nếu đọc được ("1.284" mm → 1284), còn lại giữ nguyên chữ (để "Cần xem lại" chỉ ra). Trống → ''.
  function giaTriO(k, v) {
    if (k === 'kieuLap') return KIEU_LAP.indexOf(v) >= 0 ? v : 'lot_khung';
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
    const o = { id: idSach(t && t.id) || C().idNgan(), ten: giaTriO('ten', t && t.ten), kieuLap: giaTriO('kieuLap', t && t.kieuLap) };
    ['truRong', 'truCao', 'loaiKinh'].forEach(k => { const v = giaTriO(k, t ? t[k] : ''); if (v !== '') o[k] = v; });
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

  // Tên tầng kế tiếp: T1, T2… (bỏ qua tên đã có). Phủ bì: "Phủ bì", "Phủ bì 2"…
  function tenTangMoi(sdVao, kieuLap) {
    const ten = new Set(chuan(sdVao).tang.map(t => C().fold(t.ten)));
    if (kieuLap === 'phu_bi') { let n = 1; while (ten.has(C().fold(n === 1 ? 'Phủ bì' : 'Phủ bì ' + n))) n++; return n === 1 ? 'Phủ bì' : 'Phủ bì ' + n; }
    let n = 1; while (ten.has('t' + n)) n++; return 'T' + n;
  }

  return { TRU_MAC_DINH, NGUONG, LY_DO, KIEU_LAP, TRUONG_TAM, rong, chuan, muTru, tinh, donTamTrong, phanTichDan, nghiemThu,
    giaTriO, sachTam, sachTang, timTam, idMoi, apDung, nguoc, nguocNhom, tenTangMoi };
})();
