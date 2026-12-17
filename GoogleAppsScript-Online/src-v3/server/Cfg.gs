/**
 * THÀNH KÍNH V3 — cấu hình chung.
 * Cấu trúc bảng: xem src-v3/DU-LIEU.md. App tìm cột theo TÊN, không theo vị trí:
 * thêm cột mới vào cuối mảng là an toàn; KHÔNG đổi tên hay xóa cột đã có dữ liệu.
 */
const V3 = Object.freeze({
  phienBan: 'V3 · GĐ13e: hình vẽ tải ở tab Số đo (dưới mỗi tầng), bản số đo gốc in kèm hình, xác nhận ghi hình (17/12/2026)',
  tenFileDuLieu: 'Thành Kính – Dữ liệu V3 (TEST)',
  tenFileMauIn: 'Thành Kính – Mẫu in V3 (TEST)',
  // Thư mục "Thành Kính V3 (TEST)" trong thư mục TEST. Bản thật sẽ có thư mục riêng (GĐ10).
  thuMucV3Id: '1d2L6brmiJIjkNpjOx-eeHtrChYXsoOCj',
  // Nguồn để dựng Mẫu in lần đầu: "File Mẫu TEST – V2" (chỉ đọc, không sửa file này).
  fileMauNguonId: '10XPeHmhslq61TX3LyBtTEsOPOcTz9uBQ2Sx1bmt41bo',
  tenThuMucHoSo: 'Hồ sơ V3',
  tenThuMucSaoLuu: 'Sao lưu V3',
  // Các sheet của File Mẫu được giữ làm Mẫu in (đổi công thức thành giá trị, bỏ các sheet khác).
  sheetIn: ['Bảng Đặt Hàng Nhà Máy', 'Bảng Chốt Báo Giá Khách Hàng', 'In Bảng Kê', 'Biên Bản', 'Tài chính'],
  ghiChuBaoVe: 'Thành Kính V3: chỉ sửa qua app. Sửa tay ở đây có thể làm lệch dữ liệu.'
});

const V3_META = ['id', 'version', 'taoLuc', 'taoBoi', 'capNhatLuc', 'capNhatBoi'];

// Tên sheet → danh sách cột. Bảng có META thì 6 cột META đứng sau các cột riêng (trừ id đứng đầu).
const V3_BANG = Object.freeze({
  CongTrinh: ['id', 'tenKhach', 'sdt', 'diaChi', 'loaiKinh', 'loaiSap', 'mauSonNgoai', 'ngayDat', 'ngayLap', 'luuY',
    'linkDrive', 'thuMucHoSo', 'trangThai', 'giaTri', 'suCo', 'buocHienTai', 'nguon', 'fileCuId', 'mauKeo'],
  // mauKeo (17/12/2026): màu keo ở form thông số đầu Số đo, chỉ ghi khi khác màu sập (trống = theo màu sập). Tự thêm cột khi lưu lần đầu.
  SoDo: ['id', 'json', 'json2', 'tongTam', 'tongM2', 'soTang'],
  Buoc: ['id', 'congTrinh', 'buoc', 'ngay', 'nguoi', 'trangThai', 'ghiChu'],
  ThanhToan: ['id', 'congTrinh', 'ngay', 'soTien', 'buoc', 'hinhThuc', 'nguoiThu', 'ghiChu', 'trangThai'],
  // nguoiChi (13/12/2026): người đứng ra chi; thợ chỉ xem được khoản có tên mình. Tự thêm cột khi lưu khoản chi đầu tiên.
  // buoc (13/12/2026): bước phát sinh khoản chi, trống = không gắn bước. Cột tự thêm như nguoiChi.
  ChiPhi: ['id', 'congTrinh', 'loai', 'ngay', 'soTien', 'nhaCungCap', 'ghiChu', 'tuDong', 'trangThai', 'nguoiChi', 'buoc'],
  // anhChup2: phần sau của ảnh chụp dài (> 45.000 ký tự, khoảng trên 250 tấm). Thêm ở GĐ5; chạy lại menu Cài đặt để có cột này.
  ChungTu: ['id', 'congTrinh', 'loai', 'phienBan', 'dieuChinh', 'anhChup', 'tong', 'pdfId', 'chotLuc', 'chotBoi', 'daGui', 'anhChup2'],
  // ketQua2: phần sau của bản tóm tắt dài (GĐ7, công trình rất lớn). Chạy lại menu Cài đặt để có cột này.
  VatTu: ['id', 'ketQua', 'xacNhan', 'donVatTu', 'tinhLuc', 'ketQua2'],
  // GĐ8: lich = nhóm trên Lịch thi công (bước); apDungTu = bước mới chỉ áp cho công trình tạo từ ngày này; donVi của phụ kiện.
  // 11/12/2026 (câu 12): sdt + ghiChu (vật tư cung cấp) của nhà cung cấp; nhaCungCap mặc định của vật tư. Tự thêm cột khi lưu lần đầu.
  DanhMuc: ['id', 'loai', 'ma', 'ten', 'thuTu', 'giaMacDinh', 'thuTien', 'an', 'lich', 'apDungTu', 'donVi', 'sdt', 'nhaCungCap', 'ghiChu'],
  // tenTho = TÊN của người (mọi vai trò, không riêng thợ; giữ tên cột cũ). id = Gmail, hoặc ND-… với thợ không có Gmail (GĐ8).
  NguoiDung: ['id', 'email', 'vaiTro', 'tenTho', 'an', 'sdt', 'thuTu', 'chiaSe'],
  NhatKy: ['luc', 'boi', 'bang', 'banGhi', 'hanhDong', 'truoc', 'sau', 'ghiChu'],
  CauHinh: ['khoa', 'giaTri', 'ghiChu'],
  // GĐ8 · Hồ sơ & lịch sử: bản chụp nội dung một bản ghi (HoSo.gs). d1…d4 = JSON chia 4 ô. Không có cột meta.
  PhienBan: ['id', 'congTrinh', 'bang', 'banGhi', 'banVersion', 'luc', 'boi', 'lyDo', 'chupLuc', 'chupBoi', 'tomTat', 'd1', 'd2', 'd3', 'd4'],
  // GĐ10 · góp ý / báo lỗi khi chạy thử (VanHanh.gs). Tự tạo khi có người gửi góp ý đầu tiên. nguoi = tên người gửi.
  GopY: ['id', 'loai', 'noiDung', 'man', 'nguoi', 'trangThai', 'traLoi'],
  // GĐ12 · ảnh, video, tệp của công trình (TaiLieu.gs). Tệp nằm trong Drive (fileId); tự tạo bảng khi tải tệp đầu tiên.
  // tamId (13/12/2026): ảnh / hình vẽ gắn với một tấm kính (mã tấm trong SoDo.json), in kèm đơn đặt kính. Tự thêm cột khi gắn ảnh đầu tiên.
  // tangId (15/12/2026): hình vẽ đính kèm đơn đặt kính, mỗi tầng một hình (mã tầng trong SoDo.json). Tự thêm cột khi gắn hình đầu tiên.
  TaiLieu: ['id', 'congTrinh', 'fileId', 'ten', 'mime', 'kichThuoc', 'nhom', 'buoc', 'ghiChu', 'trangThai', 'tamId', 'tangId']
});
const V3_KHONG_META = ['NhatKy', 'CauHinh', 'PhienBan'];

function v3Cot_(ten) {
  const cot = V3_BANG[ten];
  if (!cot) throw Error('Không có bảng ' + ten);
  if (V3_KHONG_META.indexOf(ten) >= 0) return cot.slice();
  return cot.concat(V3_META.filter(c => cot.indexOf(c) < 0));
}

// 11 bước của File Mẫu (DU-LIEU.md, DanhMuc). thuTien = bước có thu tiền.
const V3_BUOC_MAC_DINH = [
  ['b01', 'Nhận đơn từ KH, hẹn ngày đi đo', false],
  ['b02', 'Đi đo và lấy số liệu', false],
  ['b03', 'Làm báo giá và nhận cọc', true],
  ['b04', 'Đặt kính nhà máy, hẹn ngày giao, báo thợ TC', false],
  ['b05', 'Đặt vật tư, báo thợ xuống hàng', false],
  ['b06', 'Nhận giao hàng, thanh toán/ứng lần 2', true],
  ['b07', 'Thi công và báo sự cố', false],
  ['b08', 'Hoàn thiện và làm biên bản bàn giao', false],
  ['b09', 'Nhận thanh toán (hẹn ngày tất toán)', true],
  ['b10', 'Nhắc khách ngày tất toán', false],
  ['b11', 'Nhận tiền tất toán', true]
];
const V3_TRANG_THAI = ['Chưa làm', 'Đang làm', 'Đang chờ', 'Đã xong', 'Sự cố', 'Đã hủy'];
const V3_THO = ['Tuấn', 'Phú', 'Tuyền', 'Hải', 'Hoàng'];

function v3Email_() {
  try { return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase(); } catch (e) { return ''; }
}
function v3Loi_(e) { return e && e.message ? e.message : String(e); }
function v3Ss_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw Error('Không mở được file Dữ liệu V3 (script phải gắn vào file này).');
  return ss;
}
