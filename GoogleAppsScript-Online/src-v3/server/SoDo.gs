/**
 * THÀNH KÍNH V3 — số đo (GĐ4). Một dòng SoDo mỗi công trình, cột json (+ json2 khi dài) theo DU-LIEU.md.
 * Lưu bằng danh sách thao tác (DomSoDo.apDung) áp lên bản mới nhất trong khóa: hai người nhập cùng lúc vẫn gộp được,
 * hàng đợi khi mất mạng gửi lại nhiều lần cũng không nhân đôi tấm. Ô bị người khác vừa đổi → không ghi, trả xungDot.
 */
const V3_SODO_TOI_DA_OP = 800;

// Mức trừ mặc định (mm) cho tầng lọt khung: CauHinh "truMacDinh" = {"rong":15,"cao":15}. Sửa ở Cài đặt (GĐ8).
function v3TruMacDinh_(ss) {
  const v = v3CauHinhDoc_(ss).truMacDinh;
  try { const o = typeof v === 'string' && v ? JSON.parse(v) : v; if (o && o.rong !== undefined && o.cao !== undefined) return { rong: Number(o.rong) || 0, cao: Number(o.cao) || 0 }; } catch (e) { /* dùng mặc định */ }
  return { rong: DomSoDo.TRU_MAC_DINH.rong, cao: DomSoDo.TRU_MAC_DINH.cao };
}

function v3DocSoDo_(p, nd) {
  const ss = v3Ss_(), id = String(p.id || '');
  const ct = dbTim_(ss, 'CongTrinh', id);
  if (!ct || ct.trangThai === 'da_xoa') return { khongThay: true, id };
  v3ChanThoNgoai_(ss, nd, id); // GĐ8: thợ chỉ xem số đo công trình được giao
  const r = dbTim_(ss, 'SoDo', id);
  return { id, soDo: DomSoDo.chuan(r ? r.json : null), version: r ? r.version : 0, capNhatLuc: r ? r.capNhatLuc : '', capNhatBoi: r ? r.capNhatBoi : '', truMacDinh: v3TruMacDinh_(ss) };
}

/**
 * p = { id, ops: [...], lyDo }. Trả { soDo, version, xungDot, daAp, tongTam, tongM2, soTang }.
 * Thợ (người đi đo) nhập được số đo của công trình có bước mình phụ trách.
 */
function v3LuuSoDo_(p, nd) {
  const ss = v3Ss_(), id = String(p.id || '');
  const ops = Array.isArray(p.ops) ? p.ops : [];
  if (!ops.length) throw Error('Không có gì để lưu.');
  if (ops.length > V3_SODO_TOI_DA_OP) throw Error('Một lần lưu tối đa ' + V3_SODO_TOI_DA_OP + ' thao tác. Chia nhỏ phần dán.');
  return dbGiaoDich_(() => {
    const ct = dbTim_(ss, 'CongTrinh', id);
    if (!ct || ct.trangThai === 'da_xoa') throw Error('Không thấy công trình ' + id + ' (có thể đã bị xóa).');
    if (nd && nd.vaiTro === 'tho' && !dbDocBang_(ss, 'Buoc').some(b => b.congTrinh === id && DomTienDo.laNguoi(b.nguoi, nd.tenTho)))
      throw Error('Thợ chỉ nhập số đo của công trình có bước mình phụ trách.');
    const r = dbTim_(ss, 'SoDo', id);
    const kq = DomSoDo.apDung(r ? r.json : null, ops);
    const t = DomSoDo.tinh(kq.soDo, { truMacDinh: v3TruMacDinh_(ss) });
    const banGhi = { json: kq.soDo, tongTam: t.tongTam, tongM2: t.tongM2, soTang: t.soTang };
    const tomTat = { ops: ops.length, loai: ops.map(o => o && o.loai).filter((x, i, a) => a.indexOf(x) === i), mau: ops.slice(0, 20) };
    const ghiChu = String(p.lyDo || 'số đo').slice(0, 60);
    let moi;
    if (!r) moi = dbThemK_(ss, 'SoDo', Object.assign({ id }, banGhi), ghiChu);
    else moi = dbGhiK_(ss, 'SoDo', id, banGhi, { nhatKy: { sau: tomTat } }, ghiChu).banGhi;
    return { soDo: kq.soDo, version: moi.version, capNhatLuc: moi.capNhatLuc, xungDot: kq.xungDot, daAp: kq.daAp, tongTam: t.tongTam, tongM2: t.tongM2, soTang: t.soTang };
  });
}
