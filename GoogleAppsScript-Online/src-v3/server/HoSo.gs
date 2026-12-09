/**
 * THÀNH KÍNH V3 — Hồ sơ & lịch sử (GĐ8, KE-HOACH.md mục 3.6). Quy tắc chụp phiên bản: domain/hoSo.js.
 * Bảng PhienBan (không có cột meta, không ghi nhật ký riêng): mỗi dòng = nội dung một bản ghi tại một lúc.
 *   luc / boi / banVersion: lúc, người, version của NỘI DUNG được chụp (lần sửa cuối trước khi chụp).
 *   chupLuc / chupBoi / lyDo: lúc chụp, người gây ra lần chụp, lý do ("tự lưu", "trước khi khôi phục").
 *   d1…d4: JSON nội dung chia 4 ô (tối đa 4 × 45.000 ký tự). tomTat: một câu cho danh sách.
 * Khôi phục = ghi nội dung bản cũ đè lên bản hiện tại (qua dbGhiK_, nên có version và nhật ký),
 * sau khi chụp bản hiện tại → hoàn tác được bằng cách khôi phục bản vừa chụp.
 */
const V3_PB = { phut: DomHoSo.PHUT, o: 4 }; // phut sửa được trong kiểm thử
const V3_NK_TOI_DA = 400;

function v3PbBang_(ss) { return ss.getSheetByName('PhienBan') ? dbBang_(ss, 'PhienBan') : null; }

/** Chụp nội dung bản ghi cur của bảng `bang`. Phải đang giữ khóa. Trả meta hoặc null (bảng chưa có / quá dài). */
function v3PbChupK_(ss, bang, cur, lyDo) {
  const b = v3PbBang_(ss);
  if (!b || !DomHoSo.coPhienBan(bang) || !cur) return null;
  const nd = DomHoSo.noiDung(bang, cur), s = JSON.stringify(nd);
  if (s.length > V3_PB.o * V3_O_TOI_DA) return null;
  const meta = {
    id: 'PB-' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), congTrinh: DomHoSo.congTrinhCua(bang, cur), bang, banGhi: String(cur.id),
    banVersion: String(cur.version || ''), luc: cur.capNhatLuc || cur.taoLuc || '', boi: cur.capNhatBoi || cur.taoBoi || '',
    lyDo: lyDo || '', chupLuc: dbBay_(), chupBoi: v3Email_(), tomTat: DomHoSo.tomTat(bang, nd)
  };
  const row = b.cot.map(c => (meta[c] !== undefined ? meta[c] : ''));
  for (let i = 0; i < V3_PB.o; i++) {
    const j = b.viTri['d' + (i + 1)];
    if (j !== undefined) row[j] = s.slice(i * V3_O_TOI_DA, (i + 1) * V3_O_TOI_DA);
    else if (s.length > i * V3_O_TOI_DA) return null; // thiếu cột chứa phần này
  }
  b.sh.getRange(b.sh.getLastRow() + 1, 1, 1, b.cot.length).setValues([row]);
  return meta;
}

/** Gọi từ dbGhiK_ trước khi ghi: chụp nếu là lần ghi đầu của một đợt sửa. Lỗi ở đây không được chặn việc ghi. */
function v3PbTuChupK_(ss, ten, cur, doi) {
  try {
    if (!DomHoSo.nenChup(ten, cur, doi, dbBay_(), V3_PB.phut)) return;
    v3PbChupK_(ss, ten, cur, 'tự lưu');
  } catch (e) { console.error('Chụp phiên bản lỗi: ' + v3Loi_(e)); }
}

// Đọc dòng PhienBan → meta (+ nội dung nếu canNoiDung).
function v3PbDong_(b, row, canNoiDung) {
  const o = {};
  ['id', 'congTrinh', 'bang', 'banGhi', 'banVersion', 'luc', 'boi', 'lyDo', 'chupLuc', 'chupBoi', 'tomTat'].forEach(c => {
    const v = b.viTri[c] === undefined ? '' : row[b.viTri[c]];
    o[c] = Object.prototype.toString.call(v) === '[object Date]' ? v.toISOString() : String(v === null || v === undefined ? '' : v);
  });
  o.banVersion = Number(o.banVersion) || 0;
  if (canNoiDung) {
    let s = '';
    for (let i = 1; i <= V3_PB.o; i++) if (b.viTri['d' + i] !== undefined) s += String(row[b.viTri['d' + i]] || '');
    try { o.noiDung = JSON.parse(s); } catch (e) { throw Error('Phiên bản ' + o.id + ' bị hỏng, không đọc được.'); }
  }
  return o;
}
function v3PbTim_(ss, id) {
  const b = v3PbBang_(ss);
  if (!b) throw Error('Chưa có bảng PhienBan. Quản trị chạy menu THÀNH KÍNH V3 → 1. Cài đặt.');
  const hang = dbHangCuaId_(b, id);
  if (!hang) throw Error('Không thấy phiên bản ' + id + '.');
  return v3PbDong_(b, b.sh.getRange(hang, 1, 1, b.cot.length).getValues()[0], true);
}
function v3PbCuaCt_(ss, ct) {
  const b = v3PbBang_(ss);
  if (!b) return [];
  const n = b.sh.getLastRow();
  if (n < 2) return [];
  const ic = b.viTri.congTrinh, rows = b.sh.getRange(2, 1, n - 1, b.cot.length).getValues();
  return rows.filter(r => String(r[ic]) === ct).map(r => v3PbDong_(b, r, false));
}

// Phần đang có (để so với phiên bản): thông tin, số đo, vật tư, chứng từ nháp.
function v3HoSoHienTai_(ss, ct, chungTu) {
  const ra = (bang, r) => (r ? { bang, banGhi: String(r.id), phan: DomHoSo.nhanPhan(bang, r.id), version: r.version, capNhatLuc: r.capNhatLuc || '', capNhatBoi: r.capNhatBoi || '', tomTat: DomHoSo.tomTat(bang, DomHoSo.noiDung(bang, r)) } : null);
  return [ra('CongTrinh', ct), ra('SoDo', dbTim_(ss, 'SoDo', ct.id)), ra('VatTu', dbTim_(ss, 'VatTu', ct.id))]
    .concat(chungTu.filter(r => !r.chotLuc && r.trangThai !== 'da_xoa').map(r => ra('ChungTu', r))).filter(Boolean);
}

/** p = { congTrinh }. Trả { congTrinh, nhatKy, tongNhatKy, phienBan, hienTai, chungTuChot, coBangPhienBan }. Thợ không xem (có tiền). */
function v3DocHoSo_(p, nd) {
  v3CamTho_(nd);
  const ss = v3Ss_(), id = String((p && p.congTrinh) || '');
  const ct = dbTim_(ss, 'CongTrinh', id);
  if (!ct) return { khongThay: true, id };
  const coTL = !!ss.getSheetByName('TaiLieu'), bangCt = ['Buoc', 'ThanhToan', 'ChiPhi', 'ChungTu'].concat(coTL ? ['TaiLieu'] : []);
  const d = dbDocNhieu_(ss, bangCt, { caDaXoa: true });
  const ids = new Set([id]);
  bangCt.forEach(t => d[t].forEach(r => { if (r.congTrinh === id) ids.add(String(r.id)); }));
  // Nhật ký: đọc thô, chỉ giải JSON của các dòng thuộc công trình này.
  const nk = [];
  let tong = 0;
  const shNk = ss.getSheetByName('NhatKy');
  if (shNk && shNk.getLastRow() > 1) {
    const b = dbBang_(ss, 'NhatKy'), rows = shNk.getRange(2, 1, shNk.getLastRow() - 1, b.cot.length).getValues(), ib = b.viTri.banGhi;
    for (let i = rows.length - 1; i >= 0; i--) if (ids.has(String(rows[i][ib]))) nk.push(rows[i]);
    tong = nk.length;
    nk.splice(V3_NK_TOI_DA);
    for (let i = 0; i < nk.length; i++) nk[i] = DomHoSo.gonNhatKy(dbTuDong_(b, nk[i]));
  }
  const ctCuaMinh = d.ChungTu.filter(r => r.congTrinh === id);
  const pb = v3PbCuaCt_(ss, id).sort((a, b) => (a.luc < b.luc ? 1 : a.luc > b.luc ? -1 : 0));
  return {
    congTrinh: dbSach_(ct), nhatKy: nk, tongNhatKy: tong, phienBan: pb, hienTai: v3HoSoHienTai_(ss, ct, ctCuaMinh),
    chungTuChot: ctCuaMinh.filter(r => r.chotLuc && r.trangThai !== 'da_xoa').map(r => ({ id: r.id, loai: r.loai, phienBan: r.phienBan, tong: r.tong, chotLuc: r.chotLuc, chotBoi: r.chotBoi, daGui: !!r.daGui, pdfId: r.pdfId || '' }))
      .sort((a, b) => (a.chotLuc < b.chotLuc ? 1 : -1)),
    coBangPhienBan: !!ss.getSheetByName('PhienBan'), luc: dbBay_()
  };
}

/** p = { id } (phiên bản). Trả { phienBan, tomTatNay, khac[], versionNay } — so với bản hiện tại. */
function v3DocPhienBan_(p, nd) {
  v3CamTho_(nd);
  const ss = v3Ss_(), pb = v3PbTim_(ss, String((p && p.id) || ''));
  const cur = dbTim_(ss, pb.bang, pb.banGhi);
  const nay = cur ? DomHoSo.noiDung(pb.bang, cur) : null;
  const ra = Object.assign({}, pb); delete ra.noiDung;
  return { phienBan: ra, tomTatNay: nay ? DomHoSo.tomTat(pb.bang, nay) : '', khac: nay ? DomHoSo.soSanh(pb.bang, pb.noiDung, nay) : [], versionNay: cur ? cur.version : null, conKhong: !!cur && cur.trangThai !== 'da_xoa' };
}

/**
 * Khôi phục một phần của công trình về phiên bản p.id. p.version = version hiện tại người dùng đang thấy (khác → DA_DOI).
 * Trả { bang, banGhi, phan, version, hoanTac (id bản vừa chụp trước khi khôi phục), khongDoi }.
 */
function v3KhoiPhucBan_(p) {
  const ss = v3Ss_();
  return dbGiaoDich_(() => {
    const pb = v3PbTim_(ss, String((p && p.id) || ''));
    const cur = dbTim_(ss, pb.bang, pb.banGhi), phan = DomHoSo.nhanPhan(pb.bang, pb.banGhi);
    if (!cur || cur.trangThai === 'da_xoa') throw Error(phan + ' không còn (đã bị xóa), không khôi phục được.');
    if (pb.bang === 'ChungTu' && cur.chotLuc) throw Error('Chứng từ đã chốt không sửa được.');
    if (p.version !== undefined && p.version !== null && Number(p.version) !== Number(cur.version)) {
      const e = Error(phan + ' vừa được người khác sửa. Xem lại rồi khôi phục lại.'); e.ma = 'DA_DOI'; throw e;
    }
    if (DomHoSo.giong(DomHoSo.noiDung(pb.bang, cur), pb.noiDung)) return { bang: pb.bang, banGhi: pb.banGhi, phan, version: cur.version, hoanTac: null, khongDoi: true };
    const truoc = v3PbChupK_(ss, pb.bang, cur, 'trước khi khôi phục');
    const moi = dbGhiK_(ss, pb.bang, pb.banGhi, pb.noiDung, {
      khongChup: true,
      nhatKy: { truoc: { phienBan: truoc ? truoc.id : null, version: cur.version }, sau: { tuPhienBan: { id: pb.id, luc: pb.luc, boi: pb.boi, version: pb.banVersion } } }
    }, 'khôi phục ' + phan.toLowerCase()).banGhi;
    return { bang: pb.bang, banGhi: pb.banGhi, phan, version: moi.version, hoanTac: truoc ? truoc.id : null, congTrinh: pb.bang === 'CongTrinh' ? dbSach_(moi) : null };
  });
}
