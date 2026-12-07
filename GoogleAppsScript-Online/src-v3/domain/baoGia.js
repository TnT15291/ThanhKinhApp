/**
 * domain/baoGia.js — báo giá từ kết quả DomSoDo.tinh() + phần điều chỉnh của chứng từ (bảng ChungTu, cột dieuChinh).
 * Thay cho Bảng Chốt Báo Giá (I = G×H, TỔNG = SUM(I)) và "Tổng tiền =" ở I9.
 *
 * dieuChinh = { donGia,                      đơn giá chung (đ/m²)
 *               giaTang: { <id tầng>: đ/m² },  ghi đè theo tầng   (câu hỏi 2, KE-HOACH mục 7)
 *               giaTam:  { <id tấm>: đ/m² },   ghi đè theo tấm
 *               giaPhuKien: { <id phụ kiện>: đ/đơn vị },
 *               chietKhau: { kieu: 'phan_tram'|'tien', giaTri },
 *               vat: { phanTram },             trống = giá chưa gồm VAT (như file mẫu)
 *               lamTron: 'tong'|'dong' }       câu hỏi 1: mặc định chỉ làm tròn tổng
 */
const DomBaoGia = (function () {
  'use strict';
  const C = () => DomChung;

  function giaCuaDong(d, dc) {
    const so = C().so, g = x => (x === undefined ? null : so(x));
    const tam = g((dc.giaTam || {})[d.tamId]); if (tam !== null) return { gia: tam, nguon: 'tam' };
    const tang = g((dc.giaTang || {})[d.tangId]); if (tang !== null) return { gia: tang, nguon: 'tang' };
    const chung = g(dc.donGia); return { gia: chung, nguon: chung === null ? '' : 'chung' };
  }

  function tinh(kq, dcVao) {
    const K = C(), dc = dcVao || {}, tronDong = dc.lamTron === 'dong';
    const tien = n => (n === null ? null : tronDong ? K.lamTron(n) : K.gon(n));
    const canXem = [];
    const dong = kq.dong.map(d => {
      const g = giaCuaDong(d, dc);
      if (g.gia === null) canXem.push({ tamId: d.tamId, stt: d.stt, lyDo: 'thieu_gia' });
      return { stt: d.stt, tangId: d.tangId, tangTen: d.tangTen, tamId: d.tamId, kyHieu: d.kyHieu, rong: d.rong, cao: d.cao,
        m2Tam: d.m2Tam, sl: d.sl, m2: d.m2, donGia: g.gia, nguonGia: g.nguon,
        thanhTien: d.m2 === null || g.gia === null ? null : tien(d.m2 * g.gia) };
    });
    const phuKien = kq.phuKien.map(p => {
      const gia = (dc.giaPhuKien || {})[p.id] === undefined ? null : K.so(dc.giaPhuKien[p.id]);
      if (gia === null) canXem.push({ phuKienId: p.id, lyDo: 'thieu_gia' });
      return { id: p.id, ten: p.ten, donVi: p.donVi, sl: p.sl, donGia: gia, thanhTien: p.sl === null || gia === null ? null : tien(p.sl * gia) };
    });
    const tienKinh = K.cong(dong.map(d => d.thanhTien)), tienPhuKien = K.cong(phuKien.map(p => p.thanhTien));
    const tamTinh = K.gon(tienKinh + tienPhuKien);
    const ck = dc.chietKhau || {}, ckGiaTri = K.so(ck.giaTri);
    const chietKhau = ckGiaTri === null || ckGiaTri <= 0 ? 0
      : K.lamTron(ck.kieu === 'phan_tram' ? tamTinh * Math.min(ckGiaTri, 100) / 100 : Math.min(ckGiaTri, tamTinh));
    const truocThue = K.lamTron(tamTinh - chietKhau);
    const vatPt = dc.vat ? K.so(dc.vat.phanTram) : null;
    const vat = vatPt === null || vatPt <= 0 ? 0 : K.lamTron(truocThue * vatPt / 100);
    const tong = truocThue + vat;
    return { dong, phuKien, tongTam: kq.tongTam, tongM2: kq.tongM2, tienKinh, tienPhuKien, tamTinh, chietKhau, truocThue,
      vatPhanTram: vat ? vatPt : null, vat, tong, bangChu: bangChu(tong), canXem, duGia: canXem.length === 0 };
  }

  // ---------- Bằng chữ ----------
  const SO = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  function baSo(n, du) { // du: nhóm không đứng đầu → đọc đủ "không trăm", "linh"
    const tr = Math.floor(n / 100), ch = Math.floor(n / 10) % 10, dv = n % 10, w = [];
    if (du || tr) w.push(SO[tr], 'trăm');
    if (ch === 0) { if (dv && (du || tr)) w.push('linh'); }
    else if (ch === 1) w.push('mười');
    else w.push(SO[ch], 'mươi');
    if (dv === 1) w.push(ch > 1 ? 'mốt' : 'một');
    else if (dv === 4) w.push(ch > 1 ? 'tư' : 'bốn');
    else if (dv === 5) w.push(ch >= 1 ? 'lăm' : 'năm');
    else if (dv) w.push(SO[dv]);
    return w.join(' ');
  }
  function docSo(n) { // n nguyên ≥ 0
    if (n === 0) return 'không';
    const TEN = ['', 'nghìn', 'triệu'];
    if (n >= 1e9) {
      const ty = Math.floor(n / 1e9), du = n % 1e9;
      return docSo(ty) + ' tỷ' + (du ? ' ' + docNhom(du, true) : '');
    }
    return docNhom(n, false);
    function docNhom(x, dauDu) {
      const nhom = [x % 1000, Math.floor(x / 1000) % 1000, Math.floor(x / 1e6) % 1000];
      let cao = 2; while (cao > 0 && !nhom[cao]) cao--;
      const w = [];
      for (let i = cao; i >= 0; i--) {
        if (!nhom[i]) continue;
        w.push(baSo(nhom[i], dauDu || i < cao) + (TEN[i] ? ' ' + TEN[i] : ''));
      }
      return w.join(' ');
    }
  }
  function bangChu(tien) {
    const n = Math.round(Number(tien) || 0), s = (n < 0 ? 'âm ' : '') + docSo(Math.abs(n)) + ' đồng';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  /**
   * So báo giá mới với ảnh chụp lúc chốt (cùng dạng kết quả tinh()). Dùng cho "sửa số đo sau khi chốt → báo khác biệt".
   * Trả { coKhac, them: [dòng], bot: [dòng], doi: [{tamId|id, stt, kyHieu, truong: [{ten, cu, moi}]}], tongCu, tongMoi, chenh }.
   */
  function soSanh(cu, moi) {
    const them = [], bot = [], doi = [];
    const so1 = (a, b, keyId, truong) => {
      const ma = new Map(a.map(x => [x[keyId], x])), mb = new Map(b.map(x => [x[keyId], x]));
      b.forEach(x => { if (!ma.has(x[keyId])) them.push(x); });
      a.forEach(x => {
        if (!mb.has(x[keyId])) { bot.push(x); return; }
        const y = mb.get(x[keyId]), khac = truong.filter(t => x[t] !== y[t]).map(t => ({ ten: t, cu: x[t], moi: y[t] }));
        if (khac.length) doi.push({ id: x[keyId], stt: y.stt, kyHieu: y.kyHieu || y.ten || '', truong: khac });
      });
    };
    so1(cu.dong || [], moi.dong || [], 'tamId', ['kyHieu', 'rong', 'cao', 'sl', 'donGia', 'thanhTien']);
    so1(cu.phuKien || [], moi.phuKien || [], 'id', ['ten', 'sl', 'donGia', 'thanhTien']);
    const chenh = (moi.tong || 0) - (cu.tong || 0);
    return { coKhac: !!(them.length || bot.length || doi.length || chenh), them, bot, doi, tongCu: cu.tong, tongMoi: moi.tong, chenh };
  }

  return { giaCuaDong, tinh, bangChu, soSanh };
})();
