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
        thucTe: { rong: r, cao: c, sl, m2Tam, m2 }, daNhap: !!nt[d.tamId],
        chenhM2: m2 === null || d.m2 === null ? null : K.gon(m2 - d.m2) };
    });
    const datM2 = K.cong(dong.map(d => d.dat.m2)), thucM2 = K.cong(dong.map(d => d.thucTe.m2));
    return { dong, datTam: K.cong(dong.map(d => d.dat.sl)), thucTam: K.cong(dong.map(d => d.thucTe.sl)), datM2, thucM2, chenhM2: K.gon(thucM2 - datM2) };
  }

  return { TRU_MAC_DINH, NGUONG, LY_DO, rong, chuan, muTru, tinh, donTamTrong, phanTichDan, nghiemThu };
})();
