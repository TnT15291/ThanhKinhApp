
/**
 * QUẢN LÝ ĐẶT KÍNH – VỎ FILE KHÁCH (Cách A, 06-12-2026, bản V2)
 * Toàn bộ xử lý thêm/xóa hàng 5 sheet nằm ở thư viện TKLoi (src-v2/loi/), dùng chung cho mọi file khách
 * và Web App: sửa thư viện một lần là mọi file dùng bản mới (thư viện gắn ở chế độ HEAD/developmentMode).
 * Tệp này chỉ còn: menu, chuyển lệnh sang TKLoi, và các hàm tên cũ mà NangCapCongThuc.gs / VatTu.gs gọi.
 *
 * Cần: dự án có thư viện TKLoi (appsscript.json → dependencies.libraries, userSymbol "TKLoi").
 * Bộ nhớ mẫu công thức nằm ở sheet ẩn __QLDK_BO_NHO__ trong file; bộ nhớ cũ (Document Properties)
 * được TKLoi tự chép sang ở lần chạy đầu, qua hàm boNhoCu_ bên dưới.
 */
// Hằng số cho NangCapCongThuc.gs (dongDau, cotRong). PHẢI KHỚP KINH trong thư viện TKLoi.
const KINH = Object.freeze({
  goc: 'Bảng Số Liệu Gốc',
  batBuoc: ['Bảng Số Liệu Gốc','Bảng Đặt Hàng Nhà Máy','Bảng Chốt Báo Giá Khách Hàng'],
  tuyChon: ['In Bảng Kê','Biên Bản'],
  dongDau: 13,
  cotNhom: 2,
  cotRong: 3,
  cotCao: 4,
  maxThem: 200
});

function onOpen() {
  const menu = SpreadsheetApp.getUi().createMenu('QUẢN LÝ ĐẶT KÍNH')
    .addItem('Thêm Hàng', 'themHang')
    .addItem('Xóa Hàng', 'xoaHang')
    .addItem('Xóa Hàng Thừa', 'xoaHangThua')
    .addSeparator()
    .addItem('Thiết lập mức trừ K5/K6', 'thietLapMucTru')
    .addItem('Lưu mẫu công thức dự phòng', 'luuMauDuPhong')
    .addSeparator()
    .addItem('Cài điều khiển điện thoại (mỗi file 1 lần)', 'caiTabDieuKhienDienThoai'); // [05-12]
  // [06-12] Chỉ hiện lệnh khi tệp tương ứng đã được dán vào dự án.
  if (typeof nangCapCongThucFileMau === 'function')
    menu.addItem('Nâng cấp công thức File Mẫu (V2.4)', 'nangCapCongThucFileMau'); // NangCapCongThuc.gs
  if (typeof vtTinhVatTu === 'function')
    menu.addSeparator().addItem('Tính vật tư (Kiểm tra → Đơn → Cắt sập)', 'vtTinhVatTu'); // [05-12] VatTu.gs
  menu.addToUi();
}

/** Bộ nhớ cũ của file (Document Properties): chỉ script của chính file đọc được, nên đưa cho TKLoi chép sang. */
function boNhoCu_() { return PropertiesService.getDocumentProperties().getProperties(); }

// Lệnh menu
function themHang() { TKLoi.menuThemHang(boNhoCu_); }
function xoaHang() { TKLoi.menuXoaHang(boNhoCu_); }
function xoaHangThua() { TKLoi.menuXoaHangThua(boNhoCu_); }
function thietLapMucTru() { TKLoi.menuThietLapMucTru(boNhoCu_); }
function luuMauDuPhong() { TKLoi.menuLuuMauDuPhong(boNhoCu_); }

// Tên hàm cũ, dùng bởi NangCapCongThuc.gs, VatTu.gs, DieuKhienDienThoai_BoSung.gs
function khoa_(fn) { TKLoi.khoaMenu(boNhoCu_, fn); }
function baoLoi_(err) { TKLoi.baoLoi(err); }
function props_() { return TKLoi.boNho(SpreadsheetApp.getActiveSpreadsheet()); }
function moBan_(batBuoc) { return TKLoi.moBan(SpreadsheetApp.getActiveSpreadsheet(), batBuoc); }
function kiemTraBang_(ban) { return TKLoi.kiemTraBang(ban); }
function timDongTong_(sh) { return TKLoi.timDongTong(sh); }
function nhomGoc_(goc, tong) { return TKLoi.nhomGoc(goc, tong); }
function loaiTai_(groups, r, tong) { return TKLoi.loaiTai(groups, r, tong); }
function luuMauTuBang_(ban, info) { return TKLoi.luuMauTuBang(ban, info); }
function nhoDongTong_(sh, tong) { return TKLoi.nhoDongTong(sh, tong); }
function capNhatDongTong_(sh, tong) { return TKLoi.capNhatDongTong(sh, tong); }
