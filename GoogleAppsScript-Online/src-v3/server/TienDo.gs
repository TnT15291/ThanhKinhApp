/**
 * THÀNH KÍNH V3 — tiến độ (GĐ3): ghi 4 trường của một bước (ngày, người, trạng thái, ghi chú).
 * Trường thứ năm của File Mẫu, "Tiền liên quan", là phiếu thu ở bảng ThanhToan (GĐ6).
 * Mỗi lần ghi bước: tính lại CongTrinh.buocHienTai và CongTrinh.suCo (để lọc nhanh, DU-LIEU.md).
 */

// Trạng thái hợp lệ = 6 trạng thái gốc + trạng thái thêm trong Cài đặt (DanhMuc loai trang_thai).
function v3DsTrangThai_(dm) {
  const ds = V3_TRANG_THAI.slice();
  ((dm && dm.trang_thai) || []).forEach(t => { if (!t.an && t.ten && ds.indexOf(t.ten) < 0) ds.push(t.ten); });
  return ds;
}

/**
 * p = { congTrinh, buoc: 'b06', thayDoi: {ngay, nguoi, trangThai, ghiChu}, version (null nếu bước chưa có dòng), goc: {trường: giá trị lúc mở}, lyDo }.
 * Trả { buoc, gop, khongDoi, congTrinh (chỉ khi bước hiện tại / sự cố của công trình đổi) }.
 * Thợ: chỉ sửa bước mình phụ trách, không đổi người phụ trách.
 */
function v3GhiBuoc_(p, nd) {
  const ss = v3Ss_(), ctId = String(p.congTrinh || ''), ma = String(p.buoc || '');
  const ghiChu = String(p.lyDo || 'sửa bước').slice(0, 60);
  return dbGiaoDich_(() => {
    const ct = dbTim_(ss, 'CongTrinh', ctId);
    if (!ct || ct.trangThai === 'da_xoa') throw Error('Không thấy công trình ' + ctId + ' (có thể đã bị xóa).');
    const dm = v3DanhMucTuDong_(dbDocBang_(ss, 'DanhMuc')), dsBuoc = dm.buoc || [];
    const muc = dsBuoc.find(b => b.ma === ma && !b.an);
    if (!muc) throw Error('Không có bước ' + ma + ' trong quy trình.');
    const kt = DomTienDo.sachBuoc(p.thayDoi || {}, v3DsTrangThai_(dm));
    if (!kt.ok) {
      const e = Error(Object.keys(kt.loi).map(k => kt.loi[k]).join(' '));
      e.ma = 'DU_LIEU'; e.chiTiet = kt.loi; throw e;
    }
    if (!Object.keys(kt.sach).length) throw Error('Không có gì để lưu.');

    const tatCa = dbDocBang_(ss, 'Buoc').filter(b => b.congTrinh === ctId);
    const id = ctId + ':' + ma, cu = tatCa.find(b => b.id === id) || null;
    if (nd && nd.vaiTro === 'tho') {
      if (!cu || !DomTienDo.laNguoi(cu.nguoi, nd.tenTho)) throw Error('Thợ chỉ cập nhật được bước mình phụ trách. Bước này: ' + ((cu && cu.nguoi) || 'chưa giao người') + '.');
      if (kt.sach.nguoi !== undefined && kt.sach.nguoi !== String(cu.nguoi || '')) throw Error('Thợ không đổi được người phụ trách. Nhờ nhân viên giao lại.');
    }

    let r;
    if (!cu) {
      // Bước chưa có dòng: thêm mới. Người kia vừa thêm trước (chạy chen) thì rơi vào nhánh dưới ở lần sau.
      r = { banGhi: dbThemK_(ss, 'Buoc', Object.assign({ id, congTrinh: ctId, buoc: ma }, kt.sach), ghiChu) };
    } else {
      // Không có version (trình duyệt tưởng bước còn trống) → coi như version 0: chỉ gộp được nếu ô đó vẫn đúng giá trị gốc.
      const version = p.version === null || p.version === undefined || p.version === '' ? 0 : p.version;
      r = dbGhiK_(ss, 'Buoc', id, kt.sach, { version, goc: p.goc || {} }, ghiChu);
    }
    const moi = dbSach_(r.banGhi);

    // Tính lại bước hiện tại + sự cố của công trình.
    const ds = tatCa.filter(b => b.id !== id).concat([moi]);
    const td = DomTienDo.tomTat(dsBuoc, ds, ct);
    let ctMoi = null;
    if (Number(ct.buocHienTai) !== td.hienTai || !!ct.suCo !== td.suCo) {
      ctMoi = v3CtGui_(dbGhiK_(ss, 'CongTrinh', ctId, { buocHienTai: td.hienTai, suCo: td.suCo }, {}, 'tính lại tiến độ').banGhi, nd);
    }
    return { buoc: moi, gop: !!r.gop, khongDoi: !!r.khongDoi, congTrinh: ctMoi };
  });
}
