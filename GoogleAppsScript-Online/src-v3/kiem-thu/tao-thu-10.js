// Tạo 10 công trình thử TK-26-009…018, mỗi công trình đứng ở một bước khác nhau (b01 → hoàn tất),
// có số đo, báo giá (nháp/chốt), đặt kính, phiếu thu, khoản chi tùy bước.
// Mọi dữ liệu đi qua api() thật (taoCongTrinh, luuSoDo, luuChungTu, chotChungTu, ghiBuoc, ghiPhieu) trong Google giả lập,
// nên các cột tính sẵn (buocHienTai, suCo, giaTri, ChiPhi kính nhập tự động, NhatKy) đúng như app tự ghi.
// Chạy: node kiem-thu/tao-thu-10.js → in bảng tóm tắt + ghi kiem-thu/tao-thu-10.json (các dòng theo thứ tự cột của file Dữ liệu V3 thật).
// Đã chạy 2026-12-08 và ghi lên file Dữ liệu V3 (TEST), nối sau TK-26-001…008. Ngày trong dữ liệu tính quanh hôm nay = 2026-12-08.
// Ghi qua Sheets connector: CongTrinh/SoDo hàng 10–19, Buoc 2–58, ThanhToan 2–13, ChiPhi 2–13, ChungTu 5–32, CauHinh soThuTu_26 = 18.
// NhatKy đầy đủ (191 dòng, ~99 KB) quá lớn để gửi qua connector: chỉ ghi 10 dòng "tạo công trình (dữ liệu thử)" ở hàng 21–30.
'use strict';
const path = require('path'), fs = require('fs');
const { moTruong } = require(path.join(__dirname, 'gia-lap.js'));
const D = moTruong();
const g = D.g, ss = D.ss, EMAIL = 'nhattan15291@gmail.com';

// Dựng giống file thật: danh mục, cấu hình, bộ đếm đang ở 8 (TK-26-001…008 đã có).
g('v3GieoDanhMuc_')(ss);
g('dbThem_')(ss, 'NguoiDung', { id: EMAIL, email: EMAIL, vaiTro: 'quan_tri', tenTho: 'Tân' });
g('v3CauHinhGhi_')(ss, 'truMacDinh', { rong: 15, cao: 15 }, '');
g('v3CauHinhGhi_')(ss, 'congTy', { ten: 'Công ty TNHH Kính Thành Tín PV', diaChi: 'Đại Hạnh - Yên Mỹ - Hưng Yên', dienThoai: '0969595923' }, '');
g('v3CauHinhGhi_')(ss, 'soThuTu_26', '8', '');
const nhatKyTruoc = ss.getSheetByName('NhatKy').getLastRow();
D.env.email = EMAIL;

function goi(lenh, p) {
  const r = g('api')(lenh, JSON.stringify(p));
  if (!r.ok) throw Error(lenh + ': ' + r.error);
  return r.data;
}
let soPhieu = 0;
const maPhieu = (tienTo, ct) => tienTo + '-' + ct.slice(3).replace('-', '') + '-' + String(++soPhieu).padStart(3, '0');

// ---- Số đo mẫu: [tên tầng, kiểu lắp, [[rộng, cao, sl], …]] ----
const SD = {
  nho: [['T1', 'lot_khung', [[1215, 2000, 2], [650, 2000, 1]]], ['T2', 'lot_khung', [[1215, 2000, 2]]]],
  vua: [['T1', 'lot_khung', [[1100, 2100, 3]]], ['T2', 'lot_khung', [[1100, 2100, 3]]], ['T3', 'lot_khung', [[1100, 1950, 2], [560, 1950, 1]]]],
  lon: [['T1', 'lot_khung', [[1500, 2400, 4]]], ['T2', 'lot_khung', [[1500, 2300, 4]]], ['T3', 'lot_khung', [[1500, 2300, 4]]], ['Phủ bì', 'phu_bi', [[1550, 2450, 2]]]],
  cauThang: [['T1', 'lot_khung', [[900, 1000, 4], [900, 1150, 2]]], ['T2', 'lot_khung', [[900, 1000, 4]]], ['T3', 'lot_khung', [[900, 1000, 3], [450, 1000, 1]]]],
  vanPhong: [['T1', 'lot_khung', [[1200, 2200, 6]]], ['M1', 'lot_khung', [[800, 600, 3]]], ['Phủ bì', 'phu_bi', [[1250, 2250, 2]]]]
};
function nhapSoDo(id, mau, phuKien) {
  let n = 0;
  const ops = SD[mau].map(([ten, kieuLap, tam], i) => ({ loai: 'themTang', tang: { id: 'tg' + (i + 1), ten, kieuLap,
    tam: tam.map(([rong, cao, sl]) => ({ id: 'a' + (++n), kyHieu: ten === 'Phủ bì' ? 'Tr1' : ten, rong, cao, sl })) } }));
  (phuKien || []).forEach(([ten, donVi, sl], i) => ops.push({ loai: 'themPK', pk: { id: 'pk' + (i + 1), ten, donVi, sl } }));
  return goi('luuSoDo', { id, ops, lyDo: 'đi đo' });
}
const buoc = (id, ma, ngay, nguoi, trangThai, ghiChu) =>
  goi('ghiBuoc', { congTrinh: id, buoc: ma, thayDoi: Object.assign({ ngay, nguoi, trangThai }, ghiChu ? { ghiChu } : {}), lyDo: 'dữ liệu thử' });
// Các bước đã xong theo lịch: [[ma, ngay, nguoi, ghiChu?], …]
const xong = (id, ds) => ds.forEach(([ma, ngay, nguoi, gc]) => buoc(id, ma, ngay, nguoi, 'Đã xong', gc));
const thu = (id, ngay, soTien, b, hinhThuc, ghiChu) =>
  goi('ghiPhieu', { bang: 'ThanhToan', id: maPhieu('PT', id), congTrinh: id, du: { ngay, soTien, buoc: b, hinhThuc, nguoiThu: 'Tân', ghiChu } });
const chi = (id, loai, ngay, soTien, nhaCungCap, ghiChu) =>
  goi('ghiPhieu', { bang: 'ChiPhi', id: maPhieu('CP', id), congTrinh: id, du: { loai, ngay, soTien, nhaCungCap, ghiChu } });
function baoGia(id, doi, chot) {
  goi('luuChungTu', { congTrinh: id, loai: 'bao_gia', doi, goc: {} });
  return chot ? goi('chotChungTu', { congTrinh: id, loai: 'bao_gia' }).ban.tong : null;
}
function datKinh(id, doi, chot) {
  goi('luuChungTu', { congTrinh: id, loai: 'dat_kinh', doi, goc: {} });
  return chot ? goi('chotChungTu', { congTrinh: id, loai: 'dat_kinh' }).ban.tong : null;
}
const tao = (tt) => goi('taoCongTrinh', { thongTin: tt }).id;
const lamTron = x => Math.round(x / 100000) * 100000;

const KQ = [];
function ghiNhan(id, giaiDoan) { KQ.push([id, giaiDoan]); }

// 1. TK-26-009 — Bước 1: vừa nhận đơn, đang hẹn ngày đi đo (hiện ở "Hôm nay").
{
  const id = tao({ tenKhach: 'TEST09 Chị Ngọc', sdt: '0912000009', diaChi: 'Thị trấn Yên Mỹ – Hưng Yên', loaiKinh: 'Cường lực 10 ly', loaiSap: 'Sập 25mm: Màu ghi', ngayDat: '2026-12-08', luuY: 'Khách hỏi qua Zalo, muốn lan can kính cầu thang' });
  buoc(id, 'b01', '2026-12-08', 'Tân', 'Đang làm', '08/12 Tân: gọi lại chiều nay chốt ngày đi đo');
  ghiNhan(id, 'B1 đang làm – hẹn đi đo (Hôm nay)');
}
// 2. TK-26-010 — Bước 2: hẹn đi đo 05/12 nhưng chưa đi → quá hạn 3 ngày.
{
  const id = tao({ tenKhach: 'TEST10 Anh Khoa', sdt: '0912000010', diaChi: 'Xuân Quan – Văn Giang – Hưng Yên', loaiKinh: 'Cường lực 8 ly', loaiSap: 'Sập 25mm: Màu đen', ngayDat: '2026-12-03', luuY: 'Vách tắm + cửa lùa phòng khách' });
  xong(id, [['b01', '2026-12-03', 'Tân']]);
  buoc(id, 'b02', '2026-12-05', 'Phú', 'Chưa làm');
  ghiNhan(id, 'B2 quá hạn 3 ngày – chưa đi đo');
}
// 3. TK-26-011 — Bước 3: đã đo, báo giá nháp, hẹn nhận cọc 10/12 (cần thu trong 7 ngày).
{
  const id = tao({ tenKhach: 'TEST11 Chị Thu', sdt: '0912000011', diaChi: 'Bần Yên Nhân – Mỹ Hào – Hưng Yên', loaiKinh: 'Cường lực 10 ly', loaiSap: 'Sập 25mm: Màu Trắng', mauSonNgoai: 'Trắng sứ', ngayDat: '2026-11-30', ngayLap: '2026-12-22', luuY: 'Nhà 3 tầng, T3 có ô nhỏ cạnh cột' });
  xong(id, [['b01', '2026-11-30', 'Tân'], ['b02', '2026-12-04', 'Tuấn']]);
  nhapSoDo(id, 'vua', [['Tay nắm inox', 'bộ', 4]]);
  baoGia(id, { donGia: 680000, 'giaPhuKien.pk1': 120000, ngay: '2026-12-06' }, false);
  buoc(id, 'b03', '2026-12-10', 'Tuấn', 'Đang làm', '06/12 Tuấn: đã gửi báo giá qua Zalo, khách hẹn 10/12 đặt cọc');
  ghiNhan(id, 'B3 báo giá nháp, hẹn cọc 10/12');
}
// 4. TK-26-012 — Bước 4: báo giá đã chốt + đã cọc, đặt kính nháp, đang chờ nhà máy báo ngày giao.
{
  const id = tao({ tenKhach: 'TEST12 Anh Bình', sdt: '0912000012', diaChi: 'Như Quỳnh – Văn Lâm – Hưng Yên', loaiKinh: 'Cường lực 8 ly', loaiSap: 'Sập 25mm: Màu ghi', mauSonNgoai: 'Ghi sần', ngayDat: '2026-11-25', ngayLap: '2026-12-18', luuY: 'Lan can cầu thang 3 tầng' });
  xong(id, [['b01', '2026-11-25', 'Tân'], ['b02', '2026-11-27', 'Phú'], ['b03', '2026-12-02', 'Tân', '02/12 Tân: khách cọc 30%']]);
  nhapSoDo(id, 'cauThang', [['Trụ inox 304', 'cây', 14], ['Tay vịn gỗ', 'm', 18]]);
  const tong = baoGia(id, { donGia: 720000, 'giaPhuKien.pk1': 350000, 'giaPhuKien.pk2': 280000, ngay: '2026-12-01' }, true);
  thu(id, '2026-12-02', lamTron(tong * 0.3), 'b03', 'chuyen_khoan', 'Cọc 30%');
  datKinh(id, { giaNhap: 410000, nhaCungCap: 'Kính Hải Long', ngay: '2026-12-03' }, false);
  buoc(id, 'b04', '2026-12-12', 'Tuấn', 'Đang chờ', '03/12 Tuấn: đã gửi đơn, chờ nhà máy báo ngày giao');
  ghiNhan(id, 'B4 đang chờ nhà máy – BG chốt, đã cọc');
}
// 5. TK-26-013 — Bước 5: đặt kính đã chốt (khoản chi kính tự động), đang xuống vật tư hôm nay.
{
  const id = tao({ tenKhach: 'TEST13 Công ty Phúc An', sdt: '0912000013', diaChi: 'KCN Phố Nối A – Yên Mỹ – Hưng Yên', loaiKinh: 'Dán an toàn 6.38', loaiSap: 'Sập 25mm: Màu đen', mauSonNgoai: 'Đen mờ', ngayDat: '2026-11-20', ngayLap: '2026-12-15', luuY: 'Văn phòng tầng 1, có ô mặt và phủ bì' });
  xong(id, [['b01', '2026-11-20', 'Tân'], ['b02', '2026-11-22', 'Tuấn'], ['b03', '2026-11-26', 'Tân'], ['b04', '2026-11-28', 'Tuấn', '28/11 Tuấn: nhà máy hẹn giao 09/12']]);
  nhapSoDo(id, 'vanPhong');
  const tong = baoGia(id, { donGia: 650000, 'giaTang.tg3': 700000, ngay: '2026-11-25' }, true);
  thu(id, '2026-11-26', lamTron(tong * 0.4), 'b03', 'chuyen_khoan', 'Cọc 40% (chuyển khoản công ty)');
  datKinh(id, { giaNhap: 380000, 'giaNhapTang.tg3': 420000, nhaCungCap: 'Kính Việt Nhật', ngay: '2026-11-28', ngayHenGiao: '2026-12-09', trangThai: 'da_gui' }, true);
  chi(id, 'vat_tu', '2026-12-08', 3200000, 'Nhôm Đức Thành', 'Nẹp, silicon, vít');
  buoc(id, 'b05', '2026-12-08', 'Phú', 'Đang làm', '08/12 Phú: xuống vật tư tại công trình');
  ghiNhan(id, 'B5 đang làm hôm nay – đặt kính đã chốt');
}
// 6. TK-26-014 — Bước 6: kính về ngày mai 09/12, thu ứng lần 2 (cần thu).
{
  const id = tao({ tenKhach: 'TEST14 Anh Hùng', sdt: '0912000014', diaChi: 'Trưng Trắc – Văn Lâm – Hưng Yên', loaiKinh: 'Cường lực 12 ly', loaiSap: 'Sập 25mm: Màu đen', mauSonNgoai: 'Đen bóng', ngayDat: '2026-11-15', ngayLap: '2026-12-11', luuY: 'Mặt tiền kính lớn, cần 4 người khiêng' });
  xong(id, [['b01', '2026-11-15', 'Tân'], ['b02', '2026-11-17', 'Phú'], ['b03', '2026-11-21', 'Tân'], ['b04', '2026-11-24', 'Tuấn'], ['b05', '2026-12-05', 'Phú']]);
  nhapSoDo(id, 'lon', [['Nẹp nhôm', 'cây', 6]]);
  const tong = baoGia(id, { donGia: 900000, 'giaTang.tg4': 950000, 'giaPhuKien.pk1': 45000, ngay: '2026-11-20' }, true);
  thu(id, '2026-11-21', lamTron(tong * 0.3), 'b03', 'tien_mat', 'Cọc 30%');
  datKinh(id, { giaNhap: 520000, nhaCungCap: 'Kính Hải Long', ngay: '2026-11-24', ngayHenGiao: '2026-12-09', trangThai: 'da_gui' }, true);
  chi(id, 'vat_tu', '2026-12-05', 2450000, 'Nhôm Đức Thành', 'Sập, keo');
  buoc(id, 'b06', '2026-12-09', 'Tuấn', 'Chưa làm', 'Kính về sáng 09/12, thu ứng lần 2 khi giao');
  ghiNhan(id, 'B6 ngày mai – nhận kính, thu ứng lần 2');
}
// 7. TK-26-015 — Bước 7: SỰ CỐ khi thi công (kính vỡ góc).
{
  const id = tao({ tenKhach: 'TEST15 Chị Hạnh', sdt: '0912000015', diaChi: 'Lạc Hồng – Văn Lâm – Hưng Yên', loaiKinh: 'Cường lực 10 ly', loaiSap: 'Sập 25mm: Màu ghi', mauSonNgoai: 'Ghi đậm', ngayDat: '2026-11-10', ngayLap: '2026-12-06', luuY: 'Nhà ống 3 tầng' });
  xong(id, [['b01', '2026-11-10', 'Tân'], ['b02', '2026-11-12', 'Tuấn'], ['b03', '2026-11-15', 'Tân'], ['b04', '2026-11-17', 'Tuấn'], ['b05', '2026-12-01', 'Phú'], ['b06', '2026-12-04', 'Tuấn', '04/12 Tuấn: nhận đủ kính, khách ứng lần 2']]);
  nhapSoDo(id, 'vua');
  const tong = baoGia(id, { donGia: 700000, ngay: '2026-11-14' }, true);
  thu(id, '2026-11-15', lamTron(tong * 0.3), 'b03', 'tien_mat', 'Cọc 30%');
  thu(id, '2026-12-04', lamTron(tong * 0.4), 'b06', 'chuyen_khoan', 'Ứng lần 2');
  datKinh(id, { giaNhap: 430000, nhaCungCap: 'Kính Việt Nhật', ngay: '2026-11-17', ngayHenGiao: '2026-12-04', trangThai: 'da_nhan' }, true);
  buoc(id, 'b07', '2026-12-07', 'Hải, Hoàng', 'Sự cố', '07/12 Hải: tấm T2 thứ 2 bị vỡ góc khi lắp, đã báo nhà máy làm lại');
  ghiNhan(id, 'B7 SỰ CỐ – kính vỡ góc');
}
// 8. TK-26-016 — Bước 8: đang hoàn thiện, làm biên bản bàn giao (khách tự lo vật tư → b05 đã hủy).
{
  const id = tao({ tenKhach: 'TEST16 Anh Quân', sdt: '0912000016', diaChi: 'Tân Quang – Văn Lâm – Hưng Yên', loaiKinh: 'Cường lực 8 ly', loaiSap: 'Sập 25mm: Màu Cà Phê', mauSonNgoai: 'Nâu', ngayDat: '2026-11-05', ngayLap: '2026-12-03', luuY: 'Khách tự mua vật tư phụ' });
  xong(id, [['b01', '2026-11-05', 'Tân'], ['b02', '2026-11-07', 'Phú'], ['b03', '2026-11-10', 'Tân'], ['b04', '2026-11-12', 'Tuấn'], ['b06', '2026-11-28', 'Tuấn'], ['b07', '2026-12-05', 'Tuyền, Hải']]);
  buoc(id, 'b05', '2026-11-12', 'Tân', 'Đã hủy', 'Khách tự lo vật tư');
  nhapSoDo(id, 'nho');
  const tong = baoGia(id, { donGia: 620000, ngay: '2026-11-09' }, true);
  thu(id, '2026-11-10', lamTron(tong * 0.3), 'b03', 'tien_mat', 'Cọc 30%');
  thu(id, '2026-11-28', lamTron(tong * 0.4), 'b06', 'tien_mat', 'Ứng lần 2');
  datKinh(id, { giaNhap: 360000, nhaCungCap: 'Kính Hải Long', ngay: '2026-11-12', trangThai: 'da_nhan' }, true);
  chi(id, 'nhan_cong', '2026-12-05', 1500000, '', 'Công lắp 2 thợ × 1 ngày');
  buoc(id, 'b08', '2026-12-08', 'Tuyền', 'Đang làm', '08/12 Tuyền: bắn silicon, làm biên bản bàn giao');
  ghiNhan(id, 'B8 đang hoàn thiện – b05 đã hủy');
}
// 9. TK-26-017 — Bước 10: hẹn tất toán 05/12, chưa nhắc → quá hạn; còn nợ.
{
  const id = tao({ tenKhach: 'TEST17 Cô Liên', sdt: '0912000017', diaChi: 'Đình Dù – Văn Lâm – Hưng Yên', loaiKinh: 'Cường lực 10 ly', loaiSap: 'Sập 25mm: Màu ghi', mauSonNgoai: 'Ghi sần', ngayDat: '2026-10-28', ngayLap: '2026-11-20', luuY: 'Đã bàn giao, còn nợ 30%' });
  xong(id, [['b01', '2026-10-28', 'Tân'], ['b02', '2026-10-30', 'Tuấn'], ['b03', '2026-11-02', 'Tân'], ['b04', '2026-11-04', 'Tuấn'], ['b05', '2026-11-16', 'Phú'], ['b06', '2026-11-18', 'Tuấn'], ['b07', '2026-11-21', 'Hải, Hoàng'], ['b08', '2026-11-22', 'Tuyền'], ['b09', '2026-11-28', 'Tân', '28/11 Tân: khách hẹn tất toán 05/12']]);
  nhapSoDo(id, 'nho', [['Bản lề sàn', 'bộ', 2]]);
  const tong = baoGia(id, { donGia: 660000, 'giaPhuKien.pk1': 850000, ngay: '2026-11-01' }, true);
  thu(id, '2026-11-02', lamTron(tong * 0.3), 'b03', 'tien_mat', 'Cọc 30%');
  thu(id, '2026-11-18', lamTron(tong * 0.4), 'b06', 'chuyen_khoan', 'Ứng lần 2');
  datKinh(id, { giaNhap: 400000, nhaCungCap: 'Kính Việt Nhật', ngay: '2026-11-04', trangThai: 'da_nhan' }, true);
  chi(id, 'vat_tu', '2026-11-16', 1800000, 'Nhôm Đức Thành', '');
  buoc(id, 'b10', '2026-12-05', 'Tân', 'Chưa làm', 'Nhắc khách tất toán phần còn lại');
  ghiNhan(id, 'B10 quá hạn – còn nợ');
}
// 10. TK-26-018 — Hoàn tất cả 11 bước, đã thu đủ (tất toán).
{
  const id = tao({ tenKhach: 'TEST18 Anh Đức', sdt: '0912000018', diaChi: 'Minh Hải – Văn Lâm – Hưng Yên', loaiKinh: 'Cường lực 8 ly', loaiSap: 'Sập 25mm: Màu đen', mauSonNgoai: 'Đen mờ', ngayDat: '2026-10-15', ngayLap: '2026-11-05', luuY: 'Đã xong, khách hài lòng' });
  xong(id, [['b01', '2026-10-15', 'Tân'], ['b02', '2026-10-17', 'Phú'], ['b03', '2026-10-20', 'Tân'], ['b04', '2026-10-22', 'Tuấn'], ['b05', '2026-11-01', 'Phú'], ['b06', '2026-11-03', 'Tuấn'], ['b07', '2026-11-05', 'Hải, Hoàng'], ['b08', '2026-11-06', 'Tuyền'], ['b09', '2026-11-06', 'Tân'], ['b10', '2026-11-14', 'Tân'], ['b11', '2026-11-15', 'Tân']]);
  nhapSoDo(id, 'cauThang');
  const tong = baoGia(id, { donGia: 690000, ngay: '2026-10-19' }, true);
  const coc = lamTron(tong * 0.3), ung = lamTron(tong * 0.4);
  thu(id, '2026-10-20', coc, 'b03', 'tien_mat', 'Cọc 30%');
  thu(id, '2026-11-03', ung, 'b06', 'chuyen_khoan', 'Ứng lần 2');
  thu(id, '2026-11-15', tong - coc - ung, 'b11', 'chuyen_khoan', 'Tất toán');
  datKinh(id, { giaNhap: 390000, nhaCungCap: 'Kính Hải Long', ngay: '2026-10-22', trangThai: 'da_nhan' }, true);
  chi(id, 'vat_tu', '2026-11-01', 2100000, 'Nhôm Đức Thành', '');
  chi(id, 'nhan_cong', '2026-11-05', 2000000, '', 'Công lắp');
  ghiNhan(id, 'Hoàn tất 11/11 bước – tất toán');
}

// ---- Tóm tắt + kiểm tra bằng chính dữ liệu app sẽ đọc ----
const kd = goi('khoiDong', {});
const tc = goi('docThuChi', {});
const DomCongNo = g('DomCongNo'), DomTienDo = g('DomTienDo');
const cn = DomCongNo.bangCongNo({ congTrinh: kd.congTrinh, thanhToan: tc.thanhToan, chiPhi: tc.chiPhi, buoc: kd.buoc, dsBuoc: kd.danhMuc.buoc, homNay: '2026-12-08' });
const nhom = DomTienDo.nhomHomNay(DomTienDo.viec(kd.congTrinh, kd.buoc, kd.danhMuc.buoc, '2026-12-08'), '2026-12-08');
KQ.forEach(([id, gd]) => {
  const c = kd.congTrinh.find(x => x.id === id), n = (cn.dong || cn).find ? (cn.dong || cn).find(x => x.id === id || x.congTrinh === id) : null;
  console.log([id, c.tenKhach.padEnd(24), 'bước ' + c.buocHienTai, c.suCo ? 'SỰ CỐ' : '', 'giá trị ' + (c.giaTri === null || c.giaTri === '' ? '—' : Number(c.giaTri).toLocaleString('vi-VN')), n ? 'còn ' + (n.conNo === null ? '?' : Number(n.conNo).toLocaleString('vi-VN')) : '', gd].join(' | '));
});
console.log('Hôm nay: ' + Object.keys(nhom).map(k => k + ' ' + nhom[k].length).join(', '));

// ---- Xuất các dòng theo đúng thứ tự cột của file thật (ChungTu trên file thật chưa có cột anhChup2) ----
const LIVE = {
  CongTrinh: ['id', 'tenKhach', 'sdt', 'diaChi', 'loaiKinh', 'loaiSap', 'mauSonNgoai', 'ngayDat', 'ngayLap', 'luuY', 'linkDrive', 'thuMucHoSo', 'trangThai', 'giaTri', 'suCo', 'buocHienTai', 'nguon', 'fileCuId', 'version', 'taoLuc', 'taoBoi', 'capNhatLuc', 'capNhatBoi'],
  SoDo: ['id', 'json', 'json2', 'tongTam', 'tongM2', 'soTang', 'version', 'taoLuc', 'taoBoi', 'capNhatLuc', 'capNhatBoi'],
  Buoc: ['id', 'congTrinh', 'buoc', 'ngay', 'nguoi', 'trangThai', 'ghiChu', 'version', 'taoLuc', 'taoBoi', 'capNhatLuc', 'capNhatBoi'],
  ThanhToan: ['id', 'congTrinh', 'ngay', 'soTien', 'buoc', 'hinhThuc', 'nguoiThu', 'ghiChu', 'trangThai', 'version', 'taoLuc', 'taoBoi', 'capNhatLuc', 'capNhatBoi'],
  ChiPhi: ['id', 'congTrinh', 'loai', 'ngay', 'soTien', 'nhaCungCap', 'ghiChu', 'tuDong', 'trangThai', 'version', 'taoLuc', 'taoBoi', 'capNhatLuc', 'capNhatBoi'],
  ChungTu: ['id', 'congTrinh', 'loai', 'phienBan', 'dieuChinh', 'anhChup', 'tong', 'pdfId', 'chotLuc', 'chotBoi', 'daGui', 'version', 'taoLuc', 'taoBoi', 'capNhatLuc', 'capNhatBoi'],
  NhatKy: ['luc', 'boi', 'bang', 'banGhi', 'hanhDong', 'truoc', 'sau', 'ghiChu']
};
const out = {};
Object.keys(LIVE).forEach(t => {
  const sh = ss.getSheetByName(t), hd = sh.data[0], tu = t === 'NhatKy' ? nhatKyTruoc : 1;
  out[t] = sh.data.slice(tu, sh.getLastRow()).map(r => LIVE[t].map(c => { const i = hd.indexOf(c); if (i < 0) throw Error(t + ' thiếu cột ' + c); const v = r[i]; return v === undefined || v === null ? '' : v; }));
  if (t === 'ChungTu') { const i = hd.indexOf('anhChup2'); if (sh.data.slice(1).some(r => r[i])) throw Error('Có ảnh chụp dài cần cột anhChup2'); }
  if (t === 'SoDo') { const i = hd.indexOf('json2'); if (sh.data.slice(1).some(r => r[i])) throw Error('Có số đo dài cần json2'); }
});
out.soThuTu_26 = g('v3CauHinhDoc_')(ss).soThuTu_26;
fs.writeFileSync(path.join(__dirname, 'tao-thu-10.json'), JSON.stringify(out));
Object.keys(LIVE).forEach(t => console.log(t, out[t].length, 'dòng'));
console.log('soThuTu_26 =', out.soThuTu_26, '| ô dài nhất:', Math.max(...Object.keys(LIVE).flatMap(t => out[t].flat().map(x => String(x).length))));
